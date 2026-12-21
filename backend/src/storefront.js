// A cart revision can be checked out once. Product prices, discounts and stock are authoritative here.
module.exports = ({ one, q, tx, user, origin, uuid, str, num, fail, access }) => {
  const customer = (req) => user(req, ['customer']);
  const cart = async (db, id) => {
    await db.query('INSERT INTO carts(uid) VALUES($1) ON CONFLICT DO NOTHING', [id]);
    return one('SELECT revision,items FROM carts WHERE uid=$1 FOR UPDATE', [id], db);
  };
  function current(c, b) {
    if (c.revision !== b.revision) fail(409, 'Сагс өөрчлөгдсөн байна. Шинэчилж дахин шалгана уу.');
  }
  async function reserve(db, id, count) {
    const item = await one(
      "UPDATE listings SET details=jsonb_set(details,'{stock}',to_jsonb((details->>'stock')::int-$2::int)) WHERE id=$1 AND (details->>'stock')::int>=$2 RETURNING id",
      [id, count],
      db,
    );
    if (!item) fail(409, 'Үлдэгдэл хүрэлцэхгүй байна.');
  }
  async function checkout(req, commit) {
    origin(req);
    const u = await customer(req),
      b = req.body;
    return tx(async (db) => {
      const c = await cart(db, u.id);
      if (typeof b.pickup !== 'boolean') fail(400, 'Хүлээн авах хэлбэр сонгоно уу');
      current(c, b);
      if (!c.items.length) fail(400, 'Сагс хоосон байна.');
      const code = str(b.code ?? '', 'Купон', 40, 0).toUpperCase();
      const ids = [...new Set(c.items.map((i) => i.id))].sort();
      const { rows } = await db.query(
        `SELECT l.*,u.name provider FROM listings l JOIN users u ON u.id=l.owner_id
   WHERE l.id=ANY($1::uuid[]) AND l.active AND NOT l.hidden AND NOT u.disabled AND l.kind='Бүтээгдэхүүн'
   ORDER BY l.id FOR UPDATE OF l`,
        [ids],
      );
      if (rows.length !== ids.length) fail(409, 'Идэвхгүй барааг сагснаас хасна уу.');
      const lines = [];
      for (const l of rows) {
        const variants = c.items.filter((i) => i.id === l.id);
        const qty = variants.reduce((s, i) => s + i.qty, 0);
        if (l.details.stock != null && l.details.stock < qty)
          fail(409, l.title + ' · Үлдэгдэл хүрэлцэхгүй.');
        if (variants.reduce((n, i) => n + i.options.length + 20, 0) > 5900)
          fail(400, 'Сонголтын тайлбар хэт урт байна.');
        const discount = code
          ? (await one('SELECT discount FROM coupons WHERE listing_id=$1 AND code=$2', [l.id, code], db))
              ?.discount || 0
          : 0;
        const subtotal = num(qty * l.price, 'Дүн');
        const saving = Math.round((subtotal * discount) / 100);
        if (!b.pickup && l.details.deliveryFee == null)
          fail(400, l.title + ' · Хүргэлт тохируулаагүй. Өөрөө авахыг сонгоно уу.');
        const fee = b.pickup ? 0 : l.details.deliveryFee;
        const days = b.pickup ? 0 : l.details.deliveryDays;
        lines.push({
          id: l.id,
          title: l.title,
          provider: l.provider,
          qty,
          price: l.price,
          subtotal,
          saving,
          fee,
          days,
          total: num(subtotal - saving + fee, 'Нийт дүн'),
          variants,
        });
      }
      if (code && !lines.some((x) => x.saving)) fail(400, 'Энэ сагсанд тохирох купон олдсонгүй.');
      const summary = { lines, total: lines.reduce((n, x) => n + x.total, 0) };
      if (!commit) return summary;
      if (JSON.stringify(b.quote) !== JSON.stringify(summary))
        fail(409, 'Үнэ өөрчлөгдлөө. Дүнгээ дахин шалгана уу.');
      const phone = str(b.phone, 'Утас', 12);
      if (!/^(?:\+976)?[0-9]{8}$/.test(phone)) fail(400, 'Утасны дугаараа шалгана уу.');
      const orders = [];
      for (const [idx, l] of rows.entries()) {
        const line = lines[idx],
          limited = l.details.stock != null;
        if (limited) await reserve(db, l.id, line.qty);
        const address = b.pickup ? l.loc : str(b.address, 'Хаяг', 300, 5);
        const shipment = { ...line, phone, address, pickup: !!b.pickup, step: 0, times: [new Date()] };
        const description =
          line.variants.map((i) => i.qty + ' ш · ' + (i.options || l.title)).join('\n') +
          '\n' +
          (b.pickup ? 'Өөрөө авна' : 'Хүргэлт ' + line.fee + '₮');
        const order = await one(
          `INSERT INTO orders(owner_id,target_id,listing_id,type,title,cat,budget,loc,description,shipment,reserved_qty)
     VALUES($1,$2,$3,'direct',$4,$5,$6,$7,$8,$9,$10) RETURNING id,title`,
          [
            u.id,
            l.owner_id,
            l.id,
            l.title,
            l.cat,
            line.total,
            address,
            description,
            shipment,
            limited ? line.qty : null,
          ],
          db,
        );
        orders.push(order);
        await db.query("INSERT INTO notices(uid,body,href) VALUES($1,'Барааны захиалга ирлээ',$2)", [
          l.owner_id,
          '/orders/' + order.id,
        ]);
      }
      await db.query("UPDATE carts SET items='[]',revision=revision+1 WHERE uid=$1", [u.id]);
      return { orders, revision: c.revision + 1 };
    });
  }
  async function progress(req) {
    origin(req);
    const u = await user(req);
    return tx(async (db) => {
      const o = await access(req.params.id, u, db, true),
        s = o.shipment;
      if (!s || !['open', 'selected'].includes(o.status) || s.step !== req.body.step || s.step >= 3)
        fail(409, 'Захиалгын төлөв өөрчлөгдсөн.');
      if ((s.step === 2 ? o.owner_id : o.target_id) !== u.id) fail(403, 'Эрх хүрэлцэхгүй');
      if (s.step === 1) s.tracking = str(req.body.tracking ?? '', 'Хүргэлтийн мэдээлэл', 150, 0);
      s.step++;
      s.times.push(new Date());
      await db.query(
        "UPDATE orders SET shipment=$2,status='selected',selected_id=target_id,agreed_price=budget WHERE id=$1",
        [o.id, s],
      );
      const label = [
        '',
        'Захиалга батлагдлаа',
        s.pickup ? 'Бараа бэлэн боллоо' : 'Хүргэлтэд гарлаа',
        'Барааг хүлээн авлаа',
      ][s.step];
      await db.query('INSERT INTO notices(uid,body,href) VALUES($1,$2,$3)', [
        u.id === o.owner_id ? o.target_id : o.owner_id,
        label,
        '/orders/' + o.id,
      ]);
      return s;
    });
  }
  return {
    'GET credential': async (req) =>
      (await one('SELECT * FROM credentials_review WHERE provider=$1', [
        (await user(req, ['org', 'free'])).id,
      ])) || {},
    'POST credential': async (req) => {
      origin(req);
      const u = await user(req, ['org', 'free']);
      const doc = uuid(req.body.document);
      if (!(await one('SELECT id FROM uploads WHERE id=$1 AND owner_id=$2 AND NOT public', [doc, u.id])))
        fail(403, 'Өөрийн баримтыг хавсаргана уу');
      await q(
        'INSERT INTO credentials_review(provider,document,label) VALUES($1,$2,$3) ON CONFLICT(provider) DO UPDATE SET document=$2,label=$3,approved=false',
        [u.id, doc, str(req.body.label, 'Баримтын нэр', 160)],
      );
      return { ok: true };
    },
    'POST credential/review': async (req) => {
      origin(req);
      const admin = await user(req, ['admin']),
        b = req.body;
      return tx(async (db) => {
        const profile = await one('SELECT name FROM users WHERE id=$1 FOR UPDATE', [uuid(b.id)], db);
        if (profile?.name !== b.name) fail(409, 'Нэр өөрчлөгдсөн');
        const result = await db.query(
          'UPDATE credentials_review SET approved=$3 WHERE provider=$1 AND document=$2 AND label=$4',
          [b.id, uuid(b.document), b.approved === true, b.label],
        );
        if (!result.rowCount) fail(409, 'Баримт өөрчлөгдсөн');
        await db.query('INSERT INTO admin_log(actor,action,subject) VALUES($1,$2,$3)', [
          admin.id,
          b.approved ? 'approve_document' : 'revoke_document',
          b.id,
        ]);
        return { ok: true };
      });
    },
    'GET cart': async (req) => {
      const u = await customer(req);
      return tx((db) => cart(db, u.id));
    },
    'POST cart': async (req) => {
      origin(req);
      const u = await customer(req),
        b = req.body;
      if (!Array.isArray(b.items) || b.items.length > 60) fail(400, 'Сагсанд 60 хүртэл сонголт хийнэ.');
      const items = b.items.map((i) => ({
        id: uuid(i?.id),
        qty: num(i.qty, 'Тоо', 1, 1000000),
        options: str(i.options ?? '', 'Сонголт', 1000, 0),
      }));
      return tx(async (db) => {
        current(await cart(db, u.id), b);
        return one(
          'UPDATE carts SET items=$2,revision=revision+1 WHERE uid=$1 RETURNING revision,items',
          [u.id, JSON.stringify(items)],
          db,
        );
      });
    },
    'POST cart/quote': (req) => checkout(req, false),
    'POST cart/checkout': (req) => checkout(req, true),
    'POST shipments/:id': progress,
    'POST coupons/:id': async (req) => {
      origin(req);
      const u = await user(req, ['org', 'free']),
        id = uuid(req.params.id);
      return tx(async (db) => {
        if (
          !(await one(
            "SELECT id FROM listings WHERE id=$1 AND owner_id=$2 AND kind='Бүтээгдэхүүн' FOR UPDATE",
            [id, u.id],
            db,
          ))
        )
          fail(403, 'Эрх хүрэлцэхгүй');
        if (req.body.remove) await db.query('DELETE FROM coupons WHERE listing_id=$1', [id]);
        else
          await db.query(
            'INSERT INTO coupons VALUES($1,$2,$3) ON CONFLICT(listing_id) DO UPDATE SET code=$2,discount=$3',
            [id, str(req.body.code, 'Код', 40, 2).toUpperCase(), num(req.body.discount, 'Хувь', 1, 100)],
          );
        return { ok: true };
      });
    },
    'POST product-reviews/:id': async (req) => {
      origin(req);
      const u = await customer(req);
      const o = await access(req.params.id, u);
      if (o.owner_id !== u.id || o.shipment?.step !== 3) fail(403, 'Хүлээн авсан бараанд үнэлгээ өгнө.');
      await q(
        'INSERT INTO product_reviews VALUES($1,$2,$3,$4) ON CONFLICT(listing_id,uid) DO UPDATE SET stars=$3,body=$4,created_at=now()',
        [o.listing_id, u.id, num(req.body.stars, 'Оноо', 1, 5), str(req.body.body, 'Сэтгэгдэл', 800)],
      );
      return { ok: true };
    },
    'GET products/:id': async (req) => {
      const id = uuid(req.params.id);
      const reviews = (
        await q(
          'SELECT r.body,r.stars,u.name FROM product_reviews r JOIN users u ON u.id=r.uid WHERE r.listing_id=$1 AND NOT u.disabled ORDER BY r.created_at DESC LIMIT 50',
          [id],
        )
      ).rows;
      const similar = (
        await q(
          `SELECT l.*,u.name provider FROM listings src JOIN listings l ON l.cat=src.cat AND l.id<>src.id
   JOIN users u ON u.id=l.owner_id WHERE src.id=$1 AND l.active AND NOT l.hidden AND NOT u.disabled AND coalesce(l.details->>'stock','1')<>'0'
   ORDER BY (l.kind=src.kind) DESC,abs(l.price-src.price),l.id LIMIT 3`,
          [id],
        )
      ).rows;
      return { reviews, similar };
    },
    'GET following': async (req) =>
      (await q('SELECT provider FROM follows WHERE uid=$1', [(await user(req)).id])).rows.map(
        (x) => x.provider,
      ),
    'POST following': async (req) => {
      origin(req);
      const u = await user(req),
        id = uuid(req.body.id);
      if (
        !(await one(
          "SELECT 1 FROM users WHERE id=$1 AND role IN ('org','free') AND NOT disabled AND id<>$2",
          [id, u.id],
        ))
      )
        fail(400, 'Гүйцэтгэгч сонгоно уу');
      await q(
        req.body.enable
          ? 'INSERT INTO follows VALUES($1,$2) ON CONFLICT DO NOTHING'
          : 'DELETE FROM follows WHERE uid=$1 AND provider=$2',
        [u.id, id],
      );
      return { ok: true };
    },
    'GET watches': async (req) =>
      (await q('SELECT job FROM watches WHERE uid=$1', [(await user(req)).id])).rows.map((x) => x.job),
    'POST watches': async (req) => {
      origin(req);
      const u = await user(req),
        id = uuid(req.body.id);
      if (!(await one("SELECT id FROM orders WHERE id=$1 AND type<>'direct'", [id])))
        fail(404, 'Ажил олдсонгүй');
      await q(
        req.body.enable
          ? 'INSERT INTO watches VALUES($1,$2) ON CONFLICT DO NOTHING'
          : 'DELETE FROM watches WHERE uid=$1 AND job=$2',
        [u.id, id],
      );
      return { ok: true };
    },
    'GET public-jobs/:id': async (req) => {
      const job = await one(
        `SELECT id,type,title,cat,loc,description,budget,area_m2,plan_id,status,deadline,tender_rules FROM orders WHERE id=$1 AND type<>'direct' AND status='open' AND (deadline IS NULL OR deadline>now())`,
        [uuid(req.params.id)],
      );
      if (!job) fail(404, 'Нээлттэй ажил олдсонгүй');
      return job;
    },
  };
};
