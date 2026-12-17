const { createHash } = require('node:crypto');
const gateway = require('./gateways');
const { plans } = require('./business');
module.exports = ({ user, origin, one, q, tx, fail, num, str, uuid }) => {
  const need = (ok, msg = 'Үйлдэл боломжгүй') => {
    if (!ok) fail(409, msg);
  };
  async function project(id, db) {
    const o = await one(
      `SELECT o.*,w.data FROM orders o JOIN project_workspaces w ON w.order_id=o.id WHERE o.id=$1 AND o.status='selected' FOR UPDATE OF o,w`,
      [uuid(id)],
      db,
    );
    need(o && o.data.status !== 'planning', 'Эхлээд нөхцөлөө хоёр талаас батална уу');
    const document = {
      id: o.id,
      title: o.title,
      customer: o.owner_id,
      provider: o.selected_id,
      amount: o.agreed_price,
      terms: o.data.terms,
      stages: o.data.milestones.map(({ id, title, start, due, weight }) => ({
        id,
        title,
        start,
        due,
        weight,
      })),
    };
    const digest = createHash('sha256').update(JSON.stringify(document)).digest('hex');
    return { o, document, digest };
  }
  function party(o, u) {
    if (![o.owner_id, o.selected_id].includes(u.id)) fail(403, 'Төслийн эрхгүй');
  }
  const notify = (db, uid, body) =>
    db.query("INSERT INTO notices(uid,body,href) VALUES($1,$2,'/payments')", [uid, body]);
  async function contract(req) {
    const u = await user(req);
    return tx(async (db) => {
      const { o, document, digest } = await project(req.params.id, db);
      party(o, u);
      const signatures = (
        await db.query('SELECT * FROM signatures WHERE order_id=$1 AND digest=$2', [o.id, digest])
      ).rows;
      return { document, digest, signatures, me: u.id };
    });
  }
  async function sign(req) {
    origin(req);
    const u = await user(req);
    return tx(async (db) => {
      const { o, digest } = await project(req.params.id, db);
      party(o, u);
      need(
        req.body.digest === digest && req.body.consent === true && req.body.signer === u.name,
        'Нэр болон гэрээний хувилбараа шалгана уу',
      );
      await db.query(
        'INSERT INTO signatures(order_id,uid,digest,signer) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [o.id, u.id, digest, u.name],
      );
      return { ok: true };
    });
  }
  async function history(req) {
    const u = await user(req);
    const invoices = (
      await q('SELECT * FROM invoices WHERE payer=$1 OR seller=$1 ORDER BY created_at DESC', [u.id])
    ).rows;
    const pricing = (await q('SELECT * FROM settings WHERE key=ANY($1)', [plans])).rows;
    const promotions = (await q('SELECT * FROM promotions WHERE uid=$1 AND expires>now()', [u.id])).rows;
    const performance = promotions.some((p) => p.kind === 'analytics')
      ? (
          await q(
            `SELECT l.title,count(distinct f.uid) saves,count(distinct o.id) requests FROM listings l LEFT JOIN favorites f ON f.item=l.id LEFT JOIN orders o ON o.listing_id=l.id WHERE l.owner_id=$1 GROUP BY l.id`,
            [u.id],
          )
        ).rows
      : [];
    return { invoices, pricing, promotions, performance, options: gateway.options(), uid: u.id };
  }
  async function create(req) {
    origin(req);
    const u = await user(req, ['org', 'free']),
      b = req.body;
    return tx(async (db) => {
      if (b.order) {
        const { o } = await project(b.order, db);
        if (o.selected_id !== u.id) fail(403, 'Эрхгүй');
        const stage = o.data.milestones.find((m) => m.id === b.stage);
        need(stage || b.stage === 'advance', 'Үе шатаа сонгоно уу');
        const amount = num(b.amount, 'Дүн', 10);
        const reserved = await one(
          "SELECT coalesce(sum(amount),0)::int total FROM invoices WHERE order_id=$1 AND status IN ('issued','pending')",
          [o.id],
          db,
        );
        const paid = o.data.payments
          .filter((m) => !['rejected', 'refunded'].includes(m.status))
          .reduce((s, m) => s + m.amount, 0);
        need(reserved.total + paid + amount <= o.agreed_price, 'Гэрээний дүнгээс хэтэрсэн');
        const label = o.title + ' · ' + (stage?.title || 'Урьдчилгаа');
        await notify(db, o.owner_id, 'Шинэ нэхэмжлэх ирлээ');
        return one(
          'INSERT INTO invoices(order_id,payer,seller,purpose,label,item,amount) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
          [o.id, o.owner_id, u.id, stage ? 'stage' : 'advance', label, stage?.id, amount],
          db,
        );
      }
      need(plans.includes(b.plan) && (!['lead', 'premium'].includes(b.plan) || u.role === 'org'));
      const amount = Number((await one('SELECT value FROM settings WHERE key=$1', [b.plan], db))?.value);
      need(amount >= 10, 'Багцын үнэ тохируулаагүй');
      let item = null;
      if (['banner', 'featured'].includes(b.plan)) {
        item = uuid(b.item);
        need(
          await one(
            'SELECT id FROM listings WHERE id=$1 AND owner_id=$2 AND active AND NOT hidden',
            [item, u.id],
            db,
          ),
        );
      }
      if (b.plan === 'sponsor') {
        const p = await one('SELECT portfolio FROM provider_profiles WHERE user_id=$1', [u.id], db);
        need(p?.portfolio.length, 'Эхлээд портфолио оруулна уу');
      }
      return one(
        'INSERT INTO invoices(payer,purpose,label,item,amount) VALUES($1,$2,$3,$4,$5) RETURNING id',
        [u.id, b.plan, b.plan, item, amount],
        db,
      );
    });
  }
  async function update(req, callback = false) {
    if (!callback) origin(req);
    const u = callback ? null : await user(req),
      b = callback ? { action: 'check' } : req.body;
    return tx(async (db) => {
      const i = await one('SELECT * FROM invoices WHERE id=$1 FOR UPDATE', [uuid(req.params.id)], db);
      if (
        !i ||
        (!callback && u.id !== i.payer && u.id !== i.seller && !(u.role === 'admin' && b.action === 'refund'))
      )
        fail(403, 'Эрхгүй');
      if (callback && (i.status !== 'pending' || i.gateway !== 'qpay')) return { ok: true };
      const payer = u?.id === i.payer;
      const run = async (fn) => {
        try {
          return await fn();
        } catch {
          fail(502, 'Үйлчилгээний хариуг баталгаажуулж чадсангүй. Гүйлгээний төлөв шалгана уу.');
        }
      };
      switch (b.action) {
        case 'cancel':
          need(i.status === 'issued');
          await db.query("UPDATE invoices SET status='cancelled' WHERE id=$1", [i.id]);
          break;
        case 'pay': {
          need(
            payer &&
              i.status === 'issued' &&
              ['qpay', 'socialpay'].includes(b.gateway) &&
              gateway.options()[b.gateway],
            'Төлбөрийн үйлчилгээ идэвхгүй',
          );
          const result = await run(() => gateway.checkout({ ...i, gateway: b.gateway }));
          await db.query(
            "UPDATE invoices SET gateway=$2,status='pending',external_id=$3,checkout=$4 WHERE id=$1",
            [i.id, b.gateway, result.id, result],
          );
          break;
        }
        case 'check': {
          if (i.status === 'paid') break;
          need(i.status === 'pending');
          const payment = await run(() => gateway.check(i));
          if (!payment) return { waiting: true };
          await db.query("UPDATE invoices SET status='paid',payment_id=$2,paid_at=now() WHERE id=$1", [
            i.id,
            payment,
          ]);
          if (i.order_id) {
            const { o } = await project(i.order_id, db);
            o.data.payments.push({
              id: i.id,
              amount: i.amount,
              status: 'confirmed',
              note: i.label + ' · ' + i.gateway,
              at: new Date(),
            });
            o.data.version++;
            await db.query('UPDATE project_workspaces SET data=$2,updated_at=now() WHERE order_id=$1', [
              o.id,
              o.data,
            ]);
            await db.query(
              "INSERT INTO commissions SELECT $1,round(value::numeric*$2::int/100) FROM settings WHERE key='commission'",
              [i.id, i.amount],
            );
            await notify(db, i.seller, 'Төлбөр баталгаажлаа');
          } else
            await db.query("INSERT INTO promotions VALUES($1,$2,$3,$4,now()+interval '30 days')", [
              i.id,
              i.payer,
              i.purpose,
              i.item,
            ]);
          await notify(db, i.payer, 'Төлбөр баталгаажлаа');
          break;
        }
        case 'receipt': {
          need(payer && i.gateway === 'qpay' && i.status === 'paid' && !i.receipt && /^\d{8}$/.test(b.phone));
          const receipt = await run(() => gateway.receipt(i, b.phone));
          await db.query('UPDATE invoices SET receipt=$2 WHERE id=$1', [i.id, receipt]);
          break;
        }
        case 'request':
          need(payer && i.status === 'paid');
          await db.query("UPDATE invoices SET status='refund_requested' WHERE id=$1", [i.id]);
          break;
        case 'refund': {
          need(
            u.role === 'admin' && i.status === 'refund_requested' && i.gateway === 'qpay' && !i.receipt,
            'И-баримттай эсвэл SocialPay гүйлгээг банкны системд тулгана уу',
          );
          await run(() => gateway.refund(i));
          await db.query("UPDATE invoices SET status='refunded',refunded_at=now() WHERE id=$1", [i.id]);
          await db.query('DELETE FROM promotions WHERE invoice_id=$1', [i.id]);
          await db.query('DELETE FROM commissions WHERE invoice_id=$1', [i.id]);
          if (i.order_id) {
            const { o } = await project(i.order_id, db);
            const m = o.data.payments.find((m) => m.id === i.id);
            need(m);
            m.status = 'refunded';
            o.data.version++;
            await db.query('UPDATE project_workspaces SET data=$2,updated_at=now() WHERE order_id=$1', [
              i.order_id,
              o.data,
            ]);
          }
          await db.query("INSERT INTO admin_log(actor,action,subject) VALUES($1,'refund',$2)", [u.id, i.id]);
          await notify(db, i.payer, 'Буцаан олголт баталгаажлаа');
          break;
        }
        default:
          fail(400, 'Үйлдэл буруу');
      }
      return { ok: true };
    });
  }
  return {
    'GET billing': history,
    'POST billing': create,
    'POST billing/:id': (req) => update(req),
    'POST settle/:id': (req) => update(req, true),
    'GET settle/:id': (req) => update(req, true),
    'GET contracts/:id': contract,
    'POST contracts/:id': sign,
  };
};
