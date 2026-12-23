const rights = ['branch', 'client', 'template', 'sales'];
const plans = ['featured', 'premium', 'banner', 'lead', 'tender', 'analytics', 'sponsor'];
module.exports = ({ q, one, user, origin, fail, str, num, uuid, tx }) => {
  async function organization(req) {
    const u = await user(req),
      id = uuid(req.params.id);
    const permissions =
      id === u.id && u.role === 'org'
        ? rights
        : (await one('SELECT permissions FROM memberships WHERE org=$1 AND uid=$2', [id, u.id]))?.permissions;
    if (!permissions) fail(403, 'Байгууллагын эрхгүй');
    return { owner: id === u.id, permissions, id, u };
  }
  async function office(req) {
    const { owner, permissions, id } = await organization(req);
    const rows = async (sql) => (await q(sql, [id])).rows;
    const resources = (
      await q('SELECT * FROM resources WHERE org=$1 AND kind=ANY($2) ORDER BY created_at DESC', [
        id,
        permissions,
      ])
    ).rows;
    const members = owner
      ? await rows(
          'SELECT m.uid,m.permissions,u.name FROM memberships m JOIN users u ON u.id=m.uid WHERE m.org=$1',
        )
      : [];
    const sales = permissions.includes('sales')
      ? await rows(`SELECT o.title,o.id,o.agreed_price,o.created_at,w.data->>'status' status,
   (SELECT coalesce(sum((p->>'amount')::int),0)::int FROM jsonb_array_elements(w.data->'payments') p WHERE p->>'status'='confirmed') received
   FROM orders o LEFT JOIN project_workspaces w ON w.order_id=o.id WHERE o.selected_id=$1 ORDER BY o.created_at DESC`)
      : [];
    const leads = permissions.includes('client')
      ? await rows(
          'SELECT u.name,u.contact,l.note FROM leads l JOIN users u ON u.id=l.customer WHERE l.org=$1 ORDER BY l.created_at DESC',
        )
      : [];
    const analytics = permissions.includes('sales')
      ? await one(
          `SELECT (SELECT count(*) FROM quotes WHERE provider_id=$1) quotes,
    (SELECT count(*) FROM orders WHERE target_id=$1) requests,(SELECT count(*) FROM favorites WHERE item=$1) favorites`,
          [id],
        )
      : null;
    return { owner, permissions, members, resources, sales, analytics, leads };
  }
  async function edit(req) {
    origin(req);
    const { owner, permissions, id } = await organization(req),
      b = req.body;
    if (b.kind === 'member') {
      if (!owner) fail(403, 'Эрхгүй');
      const uid = uuid(b.uid);
      if (
        uid === id ||
        !(await one("SELECT id FROM users WHERE id=$1 AND NOT disabled AND role<>'admin'", [uid]))
      )
        fail(400, 'Ажилтны дугаарыг шалгана уу');
      if (!b.remove && !Array.isArray(b.permissions)) fail(400, 'Эрх сонгоно уу');
      const values = rights.filter((x) => b.permissions?.includes(x));
      if (b.remove) await q('DELETE FROM memberships WHERE org=$1 AND uid=$2', [id, uid]);
      else if (values.length)
        await q(
          'INSERT INTO memberships VALUES($1,$2,$3) ON CONFLICT(org,uid) DO UPDATE SET permissions=excluded.permissions',
          [id, uid, values],
        );
      else fail(400, 'Эрх сонгоно уу');
    } else {
      if (!permissions.includes(b.kind) || b.kind === 'sales') fail(403, 'Эрхгүй');
      if (b.remove)
        await q('DELETE FROM resources WHERE id=$1 AND org=$2 AND kind=$3', [uuid(b.id), id, b.kind]);
      else {
        const args = [id, b.kind, str(b.name, 'Нэр'), str(b.detail, 'Тайлбар', 4000)];
        if (b.id)
          await q('UPDATE resources SET name=$3,detail=$4 WHERE org=$1 AND kind=$2 AND id=$5', [
            ...args,
            uuid(b.id),
          ]);
        else await q('INSERT INTO resources(org,kind,name,detail) VALUES($1,$2,$3,$4)', args);
      }
    }
    return office(req);
  }
  const views = {
    dashboard: `SELECT (SELECT count(*) FROM users WHERE NOT disabled) users,(SELECT count(*) FROM listings WHERE active) products,(SELECT count(*) FROM orders) orders,(SELECT count(*) FROM complaints WHERE response IS NULL) reports,(SELECT coalesce(sum(amount),0) FROM commissions) commission`,
    users:
      'SELECT id,name,email,role,disabled,verified_email FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC',
    companies:
      "SELECT u.id,u.name,u.role,coalesce(o.verified,u.freelancer_verified) verified FROM users u LEFT JOIN organizations o ON o.owner_id=u.id WHERE role IN ('org','free') AND NOT disabled",
    products: 'SELECT id,title,price,hidden FROM listings WHERE active ORDER BY created_at DESC',
    categories: 'SELECT * FROM categories ORDER BY id',
    projects: `SELECT o.id,o.title,o.status AS order_state,coalesce(w.data->>'status','planning') status,
       jsonb_array_length(coalesce(w.data->'disputes','[]')) disputes,
       (o.status='selected' AND o.cancellation_by IS NOT NULL AND NOT requester.disabled AND other.disabled) AS assist,
       o.reserved_qty, o.cancellation_by,
       (SELECT reason FROM cancellation_events e WHERE e.order_id=o.id AND reason IS NOT NULL ORDER BY e.id DESC LIMIT 1) AS resolution
       FROM orders o LEFT JOIN project_workspaces w ON o.id=w.order_id
       LEFT JOIN users requester ON requester.id=o.cancellation_by
       LEFT JOIN users other ON other.id=CASE WHEN o.cancellation_by=o.owner_id THEN o.selected_id ELSE o.owner_id END
       WHERE o.selected_id IS NOT NULL ORDER BY assist DESC NULLS LAST,o.created_at DESC,o.id`,
    tenders: "SELECT id,title,status,deadline FROM orders WHERE type='tender' ORDER BY created_at DESC",
    payments: "SELECT id,label,amount,gateway,status,created_at,review_requested_at,external_id,payment_id,reconciliation_ref,void_reference,reconciled_at,(receipt IS NOT NULL) AS has_receipt FROM invoices ORDER BY (status='refund_requested' OR status='pending' AND review_requested_at IS NOT NULL) DESC,created_at DESC",
    reviews: `SELECT order_id id,data->'review'->>'comment' AS comment,data->'review'->>'rating' rating,coalesce((data->>'hidden')::boolean,false) hidden FROM project_workspaces WHERE jsonb_typeof(data->'review')='object'`,
    reports:
      'SELECT c.id,c.reason,c.response,c.order_id,m.body FROM complaints c LEFT JOIN messages m ON m.id=c.message_id ORDER BY c.created_at DESC',
    analytics: 'SELECT day,page,hits FROM metrics ORDER BY day DESC,hits DESC',
    audit: 'SELECT actor,action,subject,created_at FROM admin_log ORDER BY id DESC',
    banner:
      'SELECT id,title,(SELECT listing_id FROM market_banner)=id featured FROM listings WHERE active AND NOT hidden ORDER BY created_at DESC',
    settings: "SELECT * FROM settings WHERE key<>'headline'",
    cms: "SELECT * FROM settings WHERE key='headline'",
  };
  async function admin(req) {
    await user(req, ['admin']);
    const view = req.params.view;
    if(view==='integrations'){
      const queue=await one("SELECT count(*) FILTER(WHERE status='pending' AND created_at<now()-interval '24 hours') stale,count(*) FILTER(WHERE status='refund_requested') refunds,count(*) FILTER(WHERE status='pending' AND review_requested_at IS NOT NULL) reviews FROM invoices");
      const ops=await one("SELECT (SELECT count(*) FROM delivery_queue WHERE attempts>=4) failed,(SELECT count(*) FROM invoices WHERE status='cancelled' AND reconciled_at IS NOT NULL AND gateway='socialpay') closed");
      return [...require('./serviceStatus')(),...(await require('./readiness')(one)).rows,{name:'Хүргэгдээгүй мэдэгдэл',status:ops.failed},{name:'Хаасан SocialPay нэхэмжлэх',status:ops.closed},{name:'24 цаг давсан нэхэмжлэх',status:queue.stale},{name:'Шалгуулах хүсэлт',status:queue.reviews},{name:'Хүлээгдэж буй буцаалт',status:queue.refunds}];
    }
    if (!Object.hasOwn(views, view)) fail(404, 'Модуль олдсонгүй');
    return (await q(views[view] + ' LIMIT 50 OFFSET $1', [num(req.query.offset || 0, 'Эхлэл')])).rows;
  }
  async function manage(req) {
    origin(req);
    const actor = await user(req, ['admin']),
      b = req.body,
      { view } = req.params;
    await tx(async (db) => {
      const flag = b.value === true;
      const update = async (sql, args) => {
        if (!(await db.query(sql, args)).rowCount) fail(409, 'Өөрчлөлт хийгдсэнгүй');
      };
      switch (view) {
        case 'users':
          await update("UPDATE users SET disabled=$2 WHERE id=$1 AND role<>'admin' AND deleted_at IS NULL", [
            uuid(b.id),
            flag,
          ]);
          if (flag) await db.query('DELETE FROM sessions WHERE user_id=$1', [b.id]);
          break;
        case 'products':
          await update('UPDATE listings SET hidden=$2 WHERE id=$1', [uuid(b.id), flag]);
          break;
        case 'categories':
          await update('UPDATE categories SET name=$2 WHERE id=$1', [
            num(b.id, 'ID', 0, 5),
            str(b.value, 'Нэр', 70),
          ]);
          break;
        case 'companies': {
          const acct = await one('SELECT role,name FROM users WHERE id=$1 FOR UPDATE', [uuid(b.id)], db);
          if (acct?.name !== b.name) fail(409, 'Нэр өөрчлөгдсөн');
          await update(
            acct.role === 'org'
              ? 'UPDATE organizations SET verified=$2 WHERE owner_id=$1'
              : "UPDATE users SET freelancer_verified=$2 WHERE id=$1 AND role='free'",
            [b.id, flag],
          );
          break;
        }
        case 'reviews':
          await update(
            "UPDATE project_workspaces SET data=jsonb_set(data,'{hidden}',to_jsonb($2::boolean)) WHERE order_id=$1",
            [uuid(b.id), flag],
          );
          break;
        case 'reports': {
          const report = await one(
            'UPDATE complaints SET response=$2 WHERE id=$1 AND response IS NULL RETURNING reporter',
            [uuid(b.id), str(b.value, 'Шийдвэр', 1500)],
            db,
          );
          if (!report) fail(409, 'Гомдол шийдвэрлэгдсэн');
          await db.query("INSERT INTO notices(uid,body,href) VALUES($1,$2,'/notifications')", [
            report.reporter,
            'Гомдлын хариу · ' + b.value,
          ]);
          break;
        }
        case 'banner':
          await db.query(
            'INSERT INTO market_banner(singleton,listing_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET listing_id=excluded.listing_id',
            [flag ? uuid(b.id) : null],
          );
          break;
        case 'cms':
        case 'settings': {
          if (!['headline', 'commission', ...plans].includes(b.id)) fail(400, 'Тохиргоо буруу');
          const v =
            b.id === 'headline'
              ? str(b.value, 'Гарчиг', 58, 0)
              : String(num(b.value, 'Дүн', 0, b.id === 'commission' ? 100 : 2000000000));
          await db.query(
            'INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
            [b.id, v],
          );
          break;
        }
        default:
          fail(400, 'Үйлдэл буруу');
      }
      await db.query('INSERT INTO admin_log(actor,action,subject) VALUES($1,$2,$3)', [
        actor.id,
        view,
        String(b.id) + ' → ' + String(b.value).slice(0, 100),
      ]);
    });
    return { ok: true };
  }
  return {
    'GET offices': async (req) => {
      const u = await user(req);
      return (
        await q(
          'SELECT o.owner_id id,o.name FROM organizations o LEFT JOIN memberships m ON o.owner_id=m.org AND m.uid=$1 WHERE o.owner_id=$1 OR m.uid IS NOT NULL',
          [u.id],
        )
      ).rows;
    },
    'GET offices/:id': office,
    'POST offices/:id': edit,
    'GET console/:view': admin,
    'POST console/:view': manage,
    'GET site': async () => ({
      services:require('./publicServices')(),
      headline: (await one("SELECT value FROM settings WHERE key='headline'"))?.value,
      categories: (await q('SELECT name FROM categories ORDER BY id')).rows.map((x) => x.name),
    }),
    'POST metrics': async (req) => {
      origin(req);
      const page = str(req.body.page, 'Хуудас', 32);
      if (
        ![
          'home',
          'marketplace',
          'providers',
          'tenders',
          'planner',
          'orders',
          'register',
          'login',
          'projects',
          'compare',
          'services',
          'messages',
        ].includes(page)
      )
        fail(400, 'Хуудас буруу');
      await q(
        'INSERT INTO metrics(page) VALUES($1) ON CONFLICT(day,page) DO UPDATE SET hits=metrics.hits+1',
        [page],
      );
      return { ok: true };
    },
    'POST leads': async (req) => {
      origin(req);
      const u = await user(req, ['customer']),
        org = uuid(req.body.org);
      const r = await q(
        "INSERT INTO leads(org,customer,note) SELECT $1,$2,$3 WHERE EXISTS(SELECT 1 FROM promotions WHERE uid=$1 AND kind='lead' AND expires>now()) AND EXISTS(SELECT 1 FROM users WHERE id=$1 AND NOT is_demo AND NOT disabled)",
        [org, u.id, str(req.body.note, 'Хүсэлт', 1000)],
      );
      if (!r.rowCount) fail(409, 'Үйлчилгээ идэвхгүй');
      await q("INSERT INTO notices(uid,body,href) VALUES($1,'Холбогдох хүсэлт ирлээ','/office')", [org]);
      return { ok: true };
    },
  };
};
module.exports.plans = plans;
