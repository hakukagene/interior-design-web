const { WebSocketServer } = require('ws');
const webpush = require('web-push');
const { randomUUID } = require('node:crypto');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const env = process.env;
const s3 =
  env.S3_BUCKET &&
  new S3Client({
    region: env.AWS_REGION || 'us-east-1',
    endpoint: env.S3_ENDPOINT || undefined,
    forcePathStyle: !!env.S3_ENDPOINT,
  });
const sockets = new Set();
const disconnect = (id) => {
  for (const s of sockets) if (s.uid === id) s.close(1008);
};
module.exports = ({ q, one, user, origin, fail, str, uuid, access, peers }) => {
  const blocked = async (a, b) =>
    one('SELECT uid FROM blocks WHERE (uid=$1 AND peer=$2) OR (uid=$2 AND peer=$1)', [a, b]);
  async function room(req, id, peer) {
    const u = await user(req),
      o = await access(id, u);
    if (!(await peers(o, u)).some((x) => x.id === uuid(peer))) fail(403, 'Чатын эрхгүй');
    return { u, o };
  }
  function signal(id, from, to, event) {
    for (const s of sockets)
      if (s.uid === to && s.peer === from && s.order === id && s.readyState === 1) s.send(event);
  }
  function install(server) {
    const ws = new WebSocketServer({ noServer: true, maxPayload: 128, perMessageDeflate: false });
    server.on('upgrade', async (req, socket, head) => {
      try {
        origin(req);
        const url = new URL(req.url, 'http://localhost'),
          id = url.searchParams.get('order'),
          peer = url.searchParams.get('peer');
        if (url.pathname !== '/api/live') return socket.destroy();
        const { u } = await room(req, id, peer);
        if ((await blocked(u.id, peer)) || [...sockets].filter((s) => s.uid === u.id).length >= 10)
          return socket.destroy();
        ws.handleUpgrade(req, socket, head, (s) => {
          Object.assign(s, { uid: u.id, peer, order: id });
          sockets.add(s);
          const online = () => [...sockets].some((x) => x.uid === peer && x.peer === u.id && x.order === id);
          signal(id, u.id, peer, 'online');
          s.send(online() ? 'online' : 'offline');
          let last = 0;
          s.on('error', () => s.terminate());
          s.on('message', (data) => {
            if (String(data) === 'typing' && Date.now() - last > 600) {
              last = Date.now();
              signal(id, u.id, peer, 'typing');
            }
          });
          const timer = setInterval(async () => {
            try {
              await user(req);
              s.ping();
            } catch {
              s.close(1008);
            }
          }, 30000);
          s.on('close', () => {
            clearInterval(timer);
            sockets.delete(s);
            if (![...sockets].some((x) => x.uid === u.id && x.peer === peer && x.order === id))
              signal(id, u.id, peer, 'offline');
          });
        });
      } catch {
        socket.destroy();
      }
    });
    // Delivery is opt-in. Never forward message contents or OTPs to push services.
    let running = false;
    setInterval(async () => {
      if (running) return;
      running = true;
      try {
        const job =
          await one(`UPDATE delivery_queue SET due=now()+interval '5 minutes', attempts=attempts+1 WHERE id=(
     SELECT id FROM delivery_queue WHERE due<=now() AND attempts<4 ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`);
        if (!job) return;
        const u = await one('SELECT * FROM users WHERE id=$1 AND NOT disabled', [job.uid]);
        if (u?.prefs.push && env.VAPID_PRIVATE_KEY) {
          for (const sub of (await q('SELECT endpoint,keys FROM subscriptions WHERE uid=$1', [u.id])).rows) {
            try {
              await webpush.sendNotification(
                sub,
                JSON.stringify({ title: 'Interior Connection', body: 'Шинэ мэдэгдэл ирлээ' }),
                {
                  timeout: 8000,
                  vapidDetails: {
                    subject: env.VAPID_SUBJECT,
                    publicKey: env.VAPID_PUBLIC_KEY,
                    privateKey: env.VAPID_PRIVATE_KEY,
                  },
                },
              );
            } catch (e) {
              if ([404, 410].includes(e.statusCode))
                await q('DELETE FROM subscriptions WHERE endpoint=$1', [sub.endpoint]);
              else throw e;
            }
          }
        }
        if (u?.prefs.email && u.verified_email && env.SMTP_URL)
          await require('./identity').deliver(u.email, job.body);
        await q('DELETE FROM delivery_queue WHERE id=$1', [job.id]);
      } catch {
        console.warn('Notification delivery deferred');
      } finally {
        running = false;
      }
    }, 1500).unref();
  }
  async function upload(req) {
    origin(req);
    const u = await user(req);
    const bytes = Buffer.from(str(req.body.data, 'Файл', 5700000), 'base64'),
      name = str(req.body.name, 'Нэр', 180);
    const sig = bytes.toString('hex', 0, 8);
    const mime = sig.startsWith('ffd8ff')
      ? 'image/jpeg'
      : sig === '89504e470d0a1a0a'
        ? 'image/png'
        : sig.startsWith('255044462d')
          ? 'application/pdf'
          : null;
    const pub = req.body.public === true;
    if (!mime || !bytes.length || bytes.length > 4194304 || (pub && !mime.startsWith('image')))
      fail(400, '4 МБ хүртэлх PNG, JPG зураг эсвэл чатын PDF файл сонгоно уу');
    const id = randomUUID();
    if (s3)
      await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: id, Body: bytes, ContentType: mime }));
    await q(
      'INSERT INTO uploads(id,owner_id,name,mime,bytes,object_key,public) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [id, u.id, name, mime, s3 ? null : bytes, s3 ? id : null, pub],
    );
    return { id, name, mime, url: '/api/media/' + id };
  }
  async function media(req, res) {
    const id = uuid(req.params.id);
    const f = await one('SELECT * FROM uploads WHERE id=$1', [id]);
    if (!f) fail(404, 'Файл олдсонгүй');
    if (!f.public) {
      const u = await user(req);
      if (
        u.id !== f.owner_id &&
        !(await one("SELECT 1 FROM messages WHERE attachment->>'id'=$1 AND recipient_id=$2", [id, u.id]))
      )
        fail(403, 'Эрхгүй');
    }
    const bytes =
      f.bytes ||
      Buffer.from(
        await (
          await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: f.object_key }))
        ).Body.transformToByteArray(),
      );
    res.setHeader('Content-Type', f.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    if (f.mime === 'application/pdf')
      res.setHeader('Content-Disposition', 'attachment; filename="attachment.pdf"');
    res.end(bytes);
  }
  async function chat(req) {
    const peer = req.query.peer,
      { u, o } = await room(req, req.params.id, peer);
    const args = [o.id, u.id, peer];
    const seen = await q(
      'UPDATE messages SET read_at=now() WHERE order_id=$1 AND recipient_id=$2 AND sender_id=$3 AND read_at IS NULL',
      args,
    );
    if (seen.rowCount) signal(o.id, u.id, peer, 'read');
    const rows = await q(
      `SELECT m.*,u.name sender FROM messages m JOIN users u ON u.id=m.sender_id WHERE order_id=$1 AND
   ((sender_id=$2 AND recipient_id=$3) OR(sender_id=$3 AND recipient_id=$2)) ORDER BY m.created_at`,
      args,
    );
    return {
      items: rows.rows,
      blocked: !!(await one('SELECT 1 FROM blocks WHERE uid=$1 AND peer=$2', [u.id, peer])),
    };
  }
  async function send(req) {
    origin(req);
    const b = req.body,
      peer = b.peer,
      { u, o } = await room(req, req.params.id, peer);
    if (await blocked(u.id, peer)) fail(403, 'Мессеж илгээх боломжгүй');
    const attachment = b.file
      ? await one('SELECT id,name,mime FROM uploads WHERE id=$1 AND owner_id=$2 AND NOT public', [
          uuid(b.file),
          u.id,
        ])
      : null;
    const body = str(b.body || attachment?.name, 'Мессеж', 4000);
    const m = await one(
      'INSERT INTO messages(order_id,sender_id,recipient_id,body,attachment) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [o.id, u.id, peer, body, attachment],
    );
    await q("INSERT INTO notices(uid,body,href) VALUES($1,'Шинэ мессеж ирлээ',$2)", [
      peer,
      '/orders/' + o.id + '?peer=' + u.id,
    ]);
    signal(o.id, u.id, peer, 'message');
    return m;
  }
  async function moderate(req) {
    origin(req);
    const u = await user(req),
      b = req.body;
    if (b.message) {
      const m = await one('SELECT * FROM messages WHERE id=$1 AND recipient_id=$2', [uuid(b.message), u.id]);
      if (!m) fail(403, 'Эрхгүй');
      await q('INSERT INTO complaints(reporter,message_id,order_id,reason) VALUES($1,$2,$3,$4)', [
        u.id,
        m.id,
        m.order_id,
        str(b.reason, 'Шалтгаан', 1000),
      ]);
    } else {
      const peer = uuid(b.peer);
      await q(
        b.block
          ? 'INSERT INTO blocks VALUES($1,$2) ON CONFLICT DO NOTHING'
          : 'DELETE FROM blocks WHERE uid=$1 AND peer=$2',
        [u.id, peer],
      );
      for (const s of sockets)
        if ((s.uid === peer && s.peer === u.id) || (s.uid === u.id && s.peer === peer)) s.close(1008);
    }
    return { ok: true };
  }
  return {
    install,
    routes: {
      'POST media': upload,
      'GET media/:id': media,
      'GET orders/:id/messages': chat,
      'POST orders/:id/messages': send,
      'POST moderation': moderate,
      'GET notices': async (req) =>
        (
          await q(`SELECT * FROM notices WHERE uid=$1 ${process.env.NODE_ENV==='production'?"AND NOT EXISTS(SELECT 1 FROM orders o JOIN users u ON u.id=o.owner_id WHERE (u.is_demo OR u.email LIKE '%@demo.invalid') AND split_part(notices.href,'?',1)='/orders/'||o.id)":""} ORDER BY created_at DESC LIMIT 100`, [
            (await user(req)).id,
          ])
        ).rows,
      'POST notices': async (req) => {
        origin(req);
        const u = await user(req),
          sub = req.body.subscription;
        if (sub) {
          if (
            !/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]*\.push\.apple\.com|web\.push\.apple\.com)\//.test(
              sub.endpoint,
            ) ||
            !sub.keys?.auth ||
            !sub.keys?.p256dh
          )
            fail(400, 'Push хаяг дэмжигдэхгүй');
          await q(
            'INSERT INTO subscriptions VALUES($1,$2,$3) ON CONFLICT(endpoint) DO UPDATE SET uid=excluded.uid,keys=excluded.keys',
            [sub.endpoint, u.id, sub.keys],
          );
        } else await q('UPDATE notices SET seen=true WHERE uid=$1', [u.id]);
        return { ok: true };
      },
    },
  };
};
module.exports.disconnect = disconnect;
