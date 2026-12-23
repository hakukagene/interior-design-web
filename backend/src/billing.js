const {contractData}=require('./projectState');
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
    const {document,digest}=contractData(o);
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
      need(!o.cancellation_by,'Эхлээд цуцлах хүсэлтийг шийдвэрлэнэ үү.');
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
    return tx(async db=>{
      const key=b.request_key==null?null:uuid(b.request_key);
      const payload=JSON.stringify(b.order?{order:b.order,stage:b.stage,amount:Number(b.amount)}:{plan:b.plan,item:b.item||null});
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",['invoice:'+u.id]);
      const previous=await one(`SELECT t.invoice_id AS id,t.payload=$3::jsonb AS same
        FROM invoice_intents t JOIN invoices i ON i.id=t.invoice_id
        WHERE t.actor=$1 AND (t.request_key=$2 OR ($2 IS NULL AND t.payload=$3::jsonb
          AND t.created_at>now()-interval '60 seconds' AND i.status IN ('issued','pending')))
        ORDER BY t.created_at DESC LIMIT 1`,[u.id,key,payload],db);
      if(previous){
        need(previous.same,'Илгээлтийн мэдээлэл өөрчлөгдсөн байна.');
        return {id:previous.id};
      }
      const created=await issue(db,u,b);
      await db.query('INSERT INTO invoice_intents(actor,request_key,payload,invoice_id) VALUES($1,COALESCE($2,gen_random_uuid()),$3,$4)',[u.id,key,payload,created.id]);
      return created;
    });
  }
  async function issue(db,u,b){
      if (b.order) {
        const { o } = await project(b.order, db);
        need(!o.cancellation_by,'Эхлээд цуцлах хүсэлтийг шийдвэрлэнэ үү.');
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
  }
  async function update(req, callback = false) {
    if (!callback) origin(req);
    const u = callback ? null : await user(req),
      b = callback ? { action: 'check' } : req.body;
    return tx(async (db) => {
      const i = await one('SELECT * FROM invoices WHERE id=$1 FOR UPDATE', [uuid(req.params.id)], db);
      if (
        !i ||
        (!callback && u.id !== i.payer && u.id !== i.seller && !(u.role === 'admin' && ['refund','resolve','manualRefund','recheck'].includes(b.action)))
      )
        fail(403, 'Эрхгүй');
      if(callback&&i.gateway!=='qpay')return {ok:true};

      const payer = u?.id === i.payer;
      const run = async (fn) => {
        try {
          return await fn();
        } catch {
          fail(502, 'Үйлчилгээний хариуг баталгаажуулж чадсангүй. Гүйлгээний төлөв шалгана уу.');
        }
      };
      if(i.status==='cancelled'&&i.reconciled_at&&['check','recheck'].includes(b.action)){
        const late=await run(()=>gateway.check(i));
        if(!late)return {waiting:true};
        if(!i.payment_id){
          await db.query("UPDATE invoices SET payment_id=$2,status='refund_requested',paid_at=now(),void_reference=reconciliation_ref WHERE id=$1",[i.id,late]);
          await db.query("INSERT INTO admin_log(actor,action,subject) VALUES($1,'late_payment',$2)",[u?.id||null,i.id]);
          await notify(db,i.payer,'Хаасан нэхэмжлэхэд төлбөр орсон тул буцаалт шалгаж байна.');
          if(i.seller&&i.seller!==i.payer)await notify(db,i.seller,'Хаасан нэхэмжлэхэд төлбөр орсон тул буцаалт шалгаж байна.');
        }
        return {ok:true};
      }
      if(callback&&i.status!=='pending')return {ok:true};
      if(['refund_requested','refunded'].includes(i.status)&&i.void_reference&&['check','recheck'].includes(b.action))return {ok:true};
      const reconcile=async()=>{
        need(u.role==='admin' && b.verified===true && typeof b.reference==='string' && b.reference.trim().length>=4 && b.reference.length<=100,'Банкны баталгааны дугаар шаардлагатай');
        const reserved=await db.query(
          'INSERT INTO bank_references(gateway,reference,invoice_id,operation,actor) VALUES($1,upper($2),$3,$4,$5) ON CONFLICT DO NOTHING RETURNING invoice_id',
          [i.gateway,b.reference.trim(),i.id,b.action,u.id]);
        need(reserved.rowCount,'Энэ банкны лавлагаа өмнө бүртгэгдсэн. Хаалт эсвэл буцаалтын дугаарыг шалгана уу.');
        await db.query('UPDATE invoices SET reconciliation_ref=$2,reconciled_at=now(),reconciled_by=$3 WHERE id=$1',[i.id,b.reference.trim(),u.id]);
        await db.query('INSERT INTO admin_log(actor,action,subject) VALUES($1,$2,$3)',[u.id,b.action,i.id]);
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
        case 'review':
          need(i.status==='pending');
          await db.query('UPDATE invoices SET review_requested_at=coalesce(review_requested_at,now()) WHERE id=$1',[i.id]);
          break;
        case 'resolve':
          need(u.role==='admin' && i.status==='pending' && i.review_requested_at);
          // A payment received during review takes precedence over cancellation.
        case 'check': {
          if (i.status === 'paid') break;
          need(i.status === 'pending');
          const payment = await run(() => gateway.check(i,b.action==='resolve'));
          if (!payment) {
            need(b.action!=='resolve','Банк нэхэмжлэхийг хүчингүй эсвэл хугацаа дууссан гэж батлаагүй байна.');
            return {waiting:true};
          }
          if(payment===gateway.VOIDED){
            need(b.action==='resolve');
            await reconcile();
            await db.query("UPDATE invoices SET status='cancelled',checkout=NULL WHERE id=$1",[i.id]);
            for(const id of new Set([i.payer,i.seller].filter(Boolean)))await notify(db,id,'Төлөгдөөгүй нэхэмжлэх хаагдлаа. Шинээр үүсгэх боломжтой.');
            break;
          }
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
        case 'manualRefund':
        case 'refund': {
          need(u.role==='admin' && i.status==='refund_requested');
          if(i.gateway==='qpay'&&!i.receipt){
            need(b.action==='refund');
            await run(()=>gateway.refund(i));
          }else{
            need(b.action==='manualRefund' && (i.gateway==='socialpay'||i.receipt));
            await reconcile();
          }
          await db.query("UPDATE invoices SET status='refunded',refunded_at=now() WHERE id=$1", [i.id]);
          await db.query('DELETE FROM promotions WHERE invoice_id=$1', [i.id]);
          await db.query('DELETE FROM commissions WHERE invoice_id=$1', [i.id]);
          if (i.order_id && !i.reconciled_at) {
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
          if(i.seller&&i.seller!==i.payer)await notify(db,i.seller,'Буцаан олголт баталгаажлаа');
          if(b.action==='refund')await db.query("INSERT INTO admin_log(actor,action,subject) VALUES($1,'refund',$2)", [u.id, i.id]);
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
