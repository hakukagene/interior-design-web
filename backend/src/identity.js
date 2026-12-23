const { randomInt, randomBytes, createHmac } = require('node:crypto');
const { OAuth2Client } = require('google-auth-library');
const { passwordHash, verifyPassword } = require('./db');
const env = process.env;
const mail = env.SMTP_URL && require('nodemailer').createTransport(env.SMTP_URL);
const google =
  env.GOOGLE_CLIENT_ID &&
  env.GOOGLE_CLIENT_SECRET &&
  env.PUBLIC_ORIGIN &&
  new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.PUBLIC_ORIGIN + '/api/auth/google/callback',
  );
const sms = env.SMS_URL?.startsWith('https://') && env.SMS_TOKEN;
const digest = (target, purpose, code) =>
  createHmac('sha256', env.OTP_SECRET)
    .update(JSON.stringify([target, purpose, code]))
    .digest('hex');
const deliver = async (to, text) =>
  mail.sendMail({ from: env.MAIL_FROM, to: { address: to, name: '' }, subject: 'Interior Connection', text });
module.exports = ({ q, one, tx, user, origin, fail, str, uuid, loginSession, publicUser, disconnect }) => {
  const available = () => ({
    google: !!google && (env.NODE_ENV!=='production'||env.PUBLIC_ORIGIN.startsWith('https://')),
    support:require('./publicServices')().support,
    sms: !!(sms && env.OTP_SECRET),
    email: !!(mail && env.MAIL_FROM && env.OTP_SECRET),
    push: (env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT && env.VAPID_PUBLIC_KEY) || null,
  });
  async function challenge(req) {
    origin(req);
    const { purpose, address } = req.body;
    if (!['phone', 'reset', 'verify'].includes(purpose)) fail(400, 'Үйлдэл буруу');
    const u = purpose === 'verify' ? await user(req) : null;
    const target = u?.email || str(address, 'Хаяг', 254).toLowerCase();
    const phone = /^\+976\d{8}$/.test(target);
    if (
      (purpose === 'phone' && !phone) ||
      (!phone &&
        (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(target) || target.endsWith('@phone.invalid')))
    )
      fail(400, 'Утас эсвэл имэйлээ шалгана уу');
    if (!(phone ? available().sms : available().email)) fail(503, 'Илгээх үйлчилгээ тохируулаагүй');
    return { target, purpose, phone, u };
  }
  async function issue(req) {
    const { target, purpose, phone } = await challenge(req);
    const code = String(randomInt(100000, 1000000));
    const saved = await one(
      `INSERT INTO challenges(target,purpose,digest,expires) VALUES($1,$2,$3,now()+interval '10 minutes')
   ON CONFLICT(target,purpose) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,attempts=0,sent=now()
   WHERE challenges.sent<now()-interval '60 seconds' RETURNING sent`,
      [target, purpose, digest(target, purpose, code)],
    );
    if (!saved) fail(429, 'Нэг минут хүлээнэ үү');
    const text =
      'Interior Connection · Баталгаажуулах код ' +
      code +
      ' · 10 минут хүчинтэй. Кодоо бусдад бүү дамжуулаарай.';
    try {
      if (phone) {
        const r = await fetch(env.SMS_URL, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + sms, 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: target, text }),
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) throw Error();
        if(r.headers.get('content-type')?.includes('application/json')){
          const result=await r.json();
          if(result?.ok===false||result?.success===false||result?.error)throw Error();
        }
      } else {
        const result=await deliver(target,text);
        if(result?.rejected?.length||result?.accepted?.length===0)throw Error();
      }
    } catch {
      await q('DELETE FROM challenges WHERE target=$1 AND purpose=$2 AND digest=$3',[target,purpose,digest(target,purpose,code)]);
      fail(503, 'Код илгээж чадсангүй. Дахин оролдоно уу.');
    }
    return { ok: true };
  }
  async function redeem(req, res) {
    const { target, purpose, phone, u } = await challenge(req);
    const code = str(req.body.code, 'Код', 6, 6);
    const pw = purpose === 'reset' ? passwordHash(str(req.body.password, 'Нууц үг', 128, 10)) : null;
    const result = await tx(async (db) => {
      const c = await one(
        'UPDATE challenges SET attempts=attempts+1 WHERE target=$1 AND purpose=$2 AND attempts<5 AND expires>now() RETURNING digest',
        [target, purpose],
        db,
      );
      if (!c || c.digest !== digest(target, purpose, code)) return null;
      await db.query('DELETE FROM challenges WHERE target=$1 AND purpose=$2', [target, purpose]);
      if (purpose === 'verify')
        return one(
          'UPDATE users SET verified_email=true WHERE id=$1 AND email=$2 RETURNING *',
          [u.id, target],
          db,
        );
      if (purpose === 'reset') {
        const found = await one(
          'UPDATE users SET password_hash=$2 WHERE ' +
            (phone ? 'phone' : 'email') +
            '=$1 AND NOT disabled RETURNING id',
          [target, pw],
          db,
        );
        if (found) await db.query('DELETE FROM sessions WHERE user_id=$1', [found.id]);
        return found;
      }
      return one(
        `INSERT INTO users(phone,email,password_hash,name,role) VALUES($1,$2,'!',$3,'customer')
    ON CONFLICT(phone) DO UPDATE SET phone=excluded.phone WHERE NOT users.disabled RETURNING *`,
        [target, target.slice(1) + '@phone.invalid', str(req.body.name || 'Захиалагч', 'Нэр')],
        db,
      );
    });
    if (!result) fail(400, 'Код эсвэл бүртгэл буруу, эсвэл хугацаа дууссан');
    if (purpose === 'reset') {
      disconnect(result.id);
      return { ok: true };
    }
    return purpose === 'verify' ? publicUser(result) : loginSession(result, req, res);
  }
  function start(req, res) {
    if (!available().google) fail(503, 'Google тохируулаагүй');
    const state = randomBytes(32).toString('hex');
    res.cookie('ic_state', state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.COOKIE_SECURE === 'true',
      maxAge: 300000,
      path: '/api/auth/google',
    });
    res.redirect(google.generateAuthUrl({ state, scope: ['openid', 'email', 'profile'] }));
  }
  async function callback(req, res) {
    const state = req.headers.cookie
      ?.split(/;\s*/)
      .find((x) => x.startsWith('ic_state='))
      ?.slice(9);
    res.clearCookie('ic_state', { path: '/api/auth/google' });
    if (!available().google || !state || state !== req.query.state || typeof req.query.code !== 'string')
      fail(400, 'Google хүсэлт буруу');
    let data;
    try {
      const { tokens } = await google.getToken(req.query.code);
      data = (
        await google.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_CLIENT_ID })
      ).getPayload();
    } catch {
      fail(401, 'Google баталгаажуулалт амжилтгүй');
    }
    if (!data.email_verified || !data.sub || !data.email) fail(401, 'Имэйл баталгаажаагүй');
    const u =
      (await one('SELECT * FROM users WHERE google_id=$1', [data.sub])) ||
      (await one(
        `INSERT INTO users(google_id,email,name,password_hash,role,verified_email) VALUES($1,$2,$3,'!','customer',true) ON CONFLICT DO NOTHING RETURNING *`,
        [data.sub, data.email.toLowerCase(), data.name || 'Захиалагч'],
      ));
    if (!u || u.disabled) fail(409, 'Бүртгэлтэй имэйл бол нууц үгээрээ нэвтэрнэ үү');
    await loginSession(u, req, res);
    res.redirect(env.PUBLIC_ORIGIN + '/profile');
  }
  async function settings(req) {
    origin(req);
    const u = await user(req),
      b = req.body;
    if (b.action === 'remove') {
      if (
        u.role === 'admin' ||
        b.confirm !== 'УСТГАХ' ||
        !verifyPassword(str(b.password, 'Нууц үг', 128), u.password_hash)
      )
        fail(403, 'Нууц үг, баталгаажуулалтаа шалгана уу');
      await tx(async (db) => {
        if (
          await one(
            "SELECT 1 FROM invoices WHERE $1 IN(payer,seller) AND status IN ('issued','pending','refund_requested')",
            [u.id],
            db,
          )
        )
          fail(409, 'Нэхэмжлэхээ эхлээд шийдвэрлэнэ үү');
        if (
          await one(
            `SELECT 1 FROM orders o LEFT JOIN project_workspaces w ON w.order_id=o.id
     WHERE $1 IN(o.owner_id,o.selected_id,o.target_id) AND (o.status IN ('open','closed') OR o.status='selected' AND w.data->>'status' IS DISTINCT FROM 'completed')`,
            [u.id],
            db,
          )
        )
          fail(409, 'Эхлээд нээлттэй захиалга, төслөө шийдвэрлэнэ үү');
        await db.query(
          `UPDATE users SET disabled=true,deleted_at=now(),name='Устгасан хэрэглэгч',email=id::text||'@deleted.invalid',contact='',avatar='',phone=null,google_id=null,password_hash='!',prefs='{}' WHERE id=$1`,
          [u.id],
        );
        for (const [table, col] of Object.entries({
          sessions: 'user_id',
          customer_plans: 'user_id',
          room_plans: 'user_id',
          favorites: 'uid',
          subscriptions: 'uid',
          provider_profiles: 'user_id',
          resources: 'org',
          memberships: 'org=$1 OR uid',
        }))
          await db.query('DELETE FROM ' + table + ' WHERE ' + col + '=$1', [u.id]);
        await db.query('UPDATE listings SET active=false WHERE owner_id=$1', [u.id]);
        await db.query("UPDATE organizations SET name='Устгасан',verified=false WHERE owner_id=$1", [u.id]);
        await db.query('UPDATE uploads SET public=false WHERE owner_id=$1', [u.id]);
        await db.query('DELETE FROM leads WHERE customer=$1 OR org=$1', [u.id]);
        await db.query('DELETE FROM challenges WHERE target=$1 OR target=$2', [u.email, u.phone]);
      });
      disconnect(u.id);
      return { ok: true };
    }
    if (b.action === 'avatar') {
      const url = b.id ? '/api/media/' + uuid(b.id) : '';
      if (url && !(await one('SELECT id FROM uploads WHERE id=$1 AND owner_id=$2 AND public', [b.id, u.id])))
        fail(403, 'Зураг олдсонгүй');
      return publicUser(await one('UPDATE users SET avatar=$2 WHERE id=$1 RETURNING *', [u.id, url]));
    }
    return publicUser(
      await one('UPDATE users SET prefs=$2 WHERE id=$1 RETURNING *', [
        u.id,
        { email: b.email === true, push: b.push === true },
      ]),
    );
  }
  async function saved(req) {
    const u = await user(req);
    return (
      await q(
        `SELECT f.*,CASE WHEN f.kind='company' THEN p.name ELSE l.title END title FROM favorites f
   LEFT JOIN users p ON p.id=f.item AND NOT p.disabled LEFT JOIN listings l ON l.id=f.item AND l.active AND NOT l.hidden WHERE f.uid=$1`,
        [u.id],
      )
    ).rows;
  }
  async function favorite(req) {
    origin(req);
    const u = await user(req),
      { kind, item, remove } = req.body;
    uuid(item);
    if (remove) await q('DELETE FROM favorites WHERE uid=$1 AND kind=$2 AND item=$3', [u.id, kind, item]);
    else {
      const ok =
        kind === 'company'
          ? "SELECT 1 FROM users WHERE id=$1 AND role IN ('org','free') AND NOT disabled"
          : kind === 'product'
            ? 'SELECT 1 FROM listings WHERE id=$1 AND active AND NOT hidden'
            : null;
      if (!ok || !(await one(ok, [item]))) fail(404, 'Олдсонгүй');
      await q('INSERT INTO favorites VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [u.id, kind, item]);
    }
    return saved(req);
  }
  return {
    'GET auth/options': available,
    'POST auth/code': issue,
    'POST auth/redeem': redeem,
    'GET auth/google': start,
    'GET auth/google/callback': callback,
    'PATCH account': settings,
    'GET favorites': saved,
    'POST favorites': favorite,
  };
};
module.exports.deliver = deliver;
