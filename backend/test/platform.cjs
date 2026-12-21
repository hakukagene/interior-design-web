// Run against an isolated database only. This process supplies in-memory test transports.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const WebSocket = require('ws');
const { randomUUID } = require('node:crypto');
if (
  process.env.NODE_ENV !== 'test' ||
  !process.env.DATABASE_URL ||
  new URL(process.env.DATABASE_URL).pathname !== '/platform_test'
)
  throw Error('Use a disposable platform_test database');
const { pool, init } = require('../src/db');
const root = 'http://127.0.0.1:4140/api/',
  origin = 'http://localhost:3000';
Object.assign(process.env, {
  WEB_ORIGIN: origin,
  PORT: '4140',
  OTP_SECRET: randomUUID(),
  SMS_URL: 'https://sms.example.invalid',
  SMS_TOKEN: 'demo',
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'fake',
  PUBLIC_ORIGIN: origin,
  S3_BUCKET: '',
  VAPID_PRIVATE_KEY: '',
  SMTP_URL: 'smtp://localhost',
  MAIL_FROM: 'test@example.invalid',
  ADMIN_EMAIL: 'control@test.invalid',
  ADMIN_PASSWORD: randomUUID(),
});
let code;
const originalFetch = global.fetch;
global.fetch = async (url, opts) => {
  if (url === process.env.SMS_URL) {
    code = JSON.parse(opts.body).text.match(/\d{6}/)[0];
    return Response.json({ ok: true });
  }
  if (!String(url).startsWith(root)) throw Error('Unexpected external request');
  return originalFetch(url, opts);
};
const { OAuth2Client } = require('google-auth-library');
OAuth2Client.prototype.getToken = async () => ({ tokens: { id_token: 'fixture' } });
OAuth2Client.prototype.verifyIdToken = async () => ({
  getPayload: () => ({
    sub: 'test-user',
    email_verified: true,
    email: 'google@example.invalid',
    name: 'Google',
  }),
});
require('nodemailer').createTransport = () => ({
  sendMail: async ({ text }) => {
    code = text.match(/\d{6}/)?.[0];
  },
});
const gateway = require('../src/gateways');
Object.assign(gateway, {
  options: () => ({ qpay: true }),
  checkout: async (i) => ({ id: i.id, qr: 'TEST' }),
  check: async (i) => 'test' + i.id,
  receipt: async () => ({ id: 'demo' }),
  refund: async () => {},
});
require('../src/main');
const call = async (path, cookie = '', body, status = 200, method = body ? 'POST' : 'GET') => {
  const r = await fetch(root + path, {
    method,
    headers: { cookie, origin, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  assert.equal(r.status, status, path + ': ' + JSON.stringify(data).slice(0, 200));
  return data;
};
const account = async (
  role,
  email = role + '@example.invalid',
  password = 'only-testing',
  action = 'register',
) => {
  const r = await fetch(root + 'auth/' + action, {
    method: 'POST',
    headers: { origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, email, password, name: role }),
  });
  assert.ok(r.ok, await r.clone().text());
  return { ...(await r.json()), cookie: r.headers.get('set-cookie').split(';')[0] };
};
async function test() {
  for (let n = 0; n < 50; n++) {
    if (
      await fetch(root + 'health')
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const a = await account('customer'),
    b = await account('org'),
    c = await account('free'),
    admin = await account('admin', process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, 'login');
  await init();
  const g = await fetch(root + 'auth/google', { redirect: 'manual' });
  const cookie = g.headers.get('set-cookie').split(';')[0];
  const state = new URL(g.headers.get('location')).searchParams.get('state');
  const login = await fetch(root + 'auth/google/callback?code=fixture&state=' + state, {
    redirect: 'manual',
    headers: { cookie },
  });
  assert.equal(login.status, 302);
  assert.ok(login.headers.get('set-cookie').includes('ic_session='));
  const mobile = { address: '+97600000000', purpose: 'phone' };
  await call('auth/code', '', mobile);
  await call('auth/code', '', mobile, 429);
  const phone = await call('auth/redeem', '', { ...mobile, code });
  assert.equal(phone.phone, mobile.address);
  await call('auth/redeem', '', { ...mobile, code }, 400);
  const picture = await call('media', a.cookie, {
    name: 'pic.png',
    public: true,
    data: Buffer.from('89504e470d0a1a0a', 'hex').toString('base64'),
  });
  const avatar = await call('account', a.cookie, { action: 'avatar', id: picture.id }, 200, 'PATCH');
  assert.equal(avatar.avatar, picture.url);
  await call('account', b.cookie, { action: 'avatar', id: picture.id }, 403, 'PATCH');
  const item = await call(
    'listings',
    b.cookie,
    { kind: 'Бүтээгдэхүүн', title: 'Chair', cat: 1, price: 50, loc: 'UB', description: 'Oak' },
    201,
  );
  assert.equal((await call('listings?search=oak&limit=1')).length, 1);
  assert.equal((await call('listings?offset=1')).length, 0);
  const summary = await call('listings?summary=1&cat=2');
  assert.equal(summary.total, 0);
  assert.equal(summary.counts[1], 1);
  assert.ok(summary.locations.includes('UB'));
  const studio = (await call('providers')).find((p) => p.id === b.id);
  assert.equal(studio.offers[0].id, item.id);
  assert.equal((await call('favorites', a.cookie, { kind: 'product', item: item.id })).length, 1);
  assert.equal((await call('favorites', a.cookie, { kind: 'company', item: b.id })).length, 2);
  assert.equal((await call('favorites', c.cookie)).length, 0);
  const office = 'offices/' + b.id;
  await call(office, b.cookie, { kind: 'member', uid: c.id, permissions: ['branch'] });
  await call(office, c.cookie, { kind: 'branch', name: 'UB', detail: 'One' });
  await call(office, c.cookie, { kind: 'client', name: 'no', detail: 'no' }, 403);
  assert.equal((await call(office, c.cookie)).analytics, null);
  await call(office, b.cookie, { kind: 'member', uid: c.id, remove: true });
  await call(office, c.cookie, null, 403);
  const order = await call(
    'orders',
    a.cookie,
    { type: 'direct', listing_id: item.id, loc: 'UB', budget: 1000, title: 'Order', description: 'test' },
    201,
  );
  const path = 'orders/' + order.id,
    chat = path + '/messages';
  const attach = await call('media', a.cookie, {
    data: Buffer.from('%PDF-1.4').toString('base64'),
    name: 'doc.pdf',
  });
  const client = (x, y) =>
    new WebSocket(root.replace('http', 'ws') + 'live?order=' + order.id + '&peer=' + y.id, {
      headers: { origin, cookie: x.cookie },
      handshakeTimeout: 5000,
    });
  const wa = client(a, b);
  await once(wa, 'open');
  const wb = client(b, a);
  await once(wb, 'open');
  const event = (ws, name) =>
    new Promise((ok, no) => {
      const timeout = setTimeout(() => no(Error('Missing event ' + name)), 4000);
      function receive(data) {
        if (String(data) === name) {
          clearTimeout(timeout);
          ws.off('message', receive);
          ok();
        }
      }
      ws.on('message', receive);
    });
  const typing = event(wb, 'typing');
  wa.send('typing');
  await typing;
  const sent = event(wb, 'message');
  const msg = await call(chat, a.cookie, { peer: b.id, file: attach.id });
  await sent;
  const read = event(wa, 'read');
  await call(chat + '?peer=' + a.id, b.cookie);
  await read;
  assert.ok((await call(chat + '?peer=' + b.id, a.cookie)).items[0].read_at);
  assert.equal((await fetch(root + 'media/' + attach.id, { headers: { cookie: b.cookie } })).status, 200);
  assert.equal((await fetch(root + 'media/' + attach.id, { headers: { cookie: c.cookie } })).status, 403);
  await call('moderation', b.cookie, { message: msg.id, reason: 'Spam' });
  await call('moderation', b.cookie, { peer: a.id, block: true });
  await call(chat, a.cookie, { peer: b.id, body: 'x' }, 403);
  wa.close();
  wb.close();
  await call('console/reports', c.cookie, null, 403);
  for (const view of [
    'dashboard',
    'companies',
    'users',
    'products',
    'categories',
    'projects',
    'tenders',
    'payments',
    'reviews',
    'reports',
    'banner',
    'cms',
    'analytics',
    'audit',
    'settings',
  ])
    await call('console/' + view, admin.cookie);
  await call('console/settings', admin.cookie, { id: 'premium', value: 500 });
  const promo = await call('billing', b.cookie, { plan: 'premium' });
  const pay = async (i, x) => {
    await call('billing/' + i.id, x.cookie, { action: 'pay', gateway: 'qpay' });
    await Promise.all([call('settle/' + i.id), call('settle/' + i.id)]);
  };
  await pay(promo, b);
  assert.ok((await call('providers/' + b.id)).premium);
  await call('billing/' + promo.id, b.cookie, { action: 'receipt', phone: '00000000' });
  for (const id of ['tender', 'lead', 'analytics', 'featured', 'banner']) {
    await call('console/settings', admin.cookie, { id, value: 500 });
    const change = await call('billing', b.cookie, { plan: id, item: item.id });
    await pay(change, b);
  }
  const catalog = await call('listings');
  assert.ok(catalog[0].featured && catalog[0].sponsored);
  await call('leads', a.cookie, { org: b.id, note: 'Contact me' });
  assert.equal((await call(office, b.cookie)).leads.length, 1);
  await call(
    'orders',
    a.cookie,
    {
      type: 'tender',
      cat: 0,
      loc: 'UB',
      title: 'New opportunity',
      budget: 100,
      deadline: '2099-01-01',
      description: 'Details',
    },
    201,
  );
  assert.ok((await call('notices', b.cookie)).some((n) => n.body.includes('New opportunity')));
  const quote = await call(path + '/quotes', b.cookie, { price: 1000, days: 3, description: 'ok' }, 201);
  await call(path + '/accept', a.cookie, { quote_id: quote.id, version: quote.version }, 201);
  const update = async (x, action, fields = {}, status = 200) => {
    const project = 'projects/' + order.id;
    const { version } = (await call(project, x.cookie)).project;
    return call(project, x.cookie, { version, action, ...fields }, status, 'PATCH');
  };
  const terms = {
    scope: 'Test',
    start: '2026-01-01',
    days: 7,
    warranty_months: 6,
    payment_terms: 'Transfer',
  };
  await update(b, 'terms', {
    terms,
    milestones: [{ title: 'Paint', start: terms.start, due: '2026-01-04', weight: 100 }],
  });
  await update(a, 'agree');
  await update(b, 'agree');
  const contract = 'contracts/' + order.id;
  const { digest } = await call(contract, a.cookie);
  await call(contract, c.cookie, null, 403);
  await call(contract, a.cookie, { digest, consent: true, signer: a.name });
  assert.equal((await call(contract, b.cookie)).signatures.length, 1);
  const invoice = await call('billing', b.cookie, { stage: 'advance', order: order.id, amount: 700 });
  await update(a, 'payment_record', { amount: 400, note: 'Transfer' }, 409);
  await call('billing/' + invoice.id, c.cookie, { action: 'pay', gateway: 'qpay' }, 403);
  await pay(invoice, a);
  assert.equal((await call('projects/' + order.id, b.cookie)).project.payments.length, 1);
  await call('billing/' + invoice.id, a.cookie, { action: 'request' });
  await call('billing/' + invoice.id, admin.cookie, { action: 'refund' });
  assert.equal((await call('projects/' + order.id, b.cookie)).project.payments[0].status, 'refunded');
  await call('auth/code', c.cookie, { purpose: 'verify' });
  assert.equal((await call('auth/redeem', c.cookie, { purpose: 'verify', code })).verified_email, true);
  await call('auth/redeem', c.cookie, { purpose: 'verify', code }, 400);
  {
    // Two sellers, two options against the same stock, one cart confirmation.
    const product = {
      kind: 'Бүтээгдэхүүн',
      cat: 1,
      loc: 'UB',
      title: 'Desk',
      description: 'Oak',
      stock: 4,
      price: 500,
      deliveryFee: 50,
      deliveryDays: 2,
    };
    const x = await call('listings', b.cookie, product, 201);
    const y = await call('listings', c.cookie, { ...product, title: 'Lamp' }, 201);
    await call('coupons/' + x.id, c.cookie, { code: 'ABC', discount: 10 }, 403);
    await call('coupons/' + x.id, b.cookie, { code: 'ABC', discount: 10 });
    const basket = [
      { id: x.id, qty: 2, options: 'Oak' },
      { id: x.id, qty: 1, options: 'Pine' },
      { id: y.id, qty: 1 },
    ];
    const cart = await call('cart', a.cookie, { revision: 0, items: basket });
    await call('cart', a.cookie, { revision: 0, items: [] }, 409);
    assert.equal((await call('cart', a.cookie)).items.length, 3);
    const request = {
      revision: cart.revision,
      pickup: false,
      code: 'abc',
      phone: '99112233',
      address: 'Ulaanbaatar 1',
    };
    const quote = await call('cart/quote', a.cookie, request);
    assert.equal(quote.total, 1950);
    await call('cart/checkout', a.cookie, { ...request, quote: { ...quote, total: 1 } }, 409);
    await call('listings/' + y.id, c.cookie, { ...product, stock: 0 }, 200, 'PATCH');
    await call('cart/checkout', a.cookie, { ...request, quote }, 409);
    assert.equal((await call('listings/' + x.id)).details.stock, 4);
    await call('listings/' + y.id, c.cookie, { ...product, title: 'Lamp' }, 200, 'PATCH');
    const receipt = await call('cart/checkout', a.cookie, { ...request, quote });
    assert.equal(receipt.orders.length, 2);
    await call('cart/checkout', a.cookie, { ...request, quote }, 409);
    assert.equal((await call('cart', a.cookie)).items.length, 0);
    assert.equal((await call('listings/' + x.id)).details.stock, 1);
    const desk = receipt.orders.find((i) => i.title === 'Desk').id,
      lamp = receipt.orders.find((i) => i.title === 'Lamp').id;
    await call('orders/' + desk, c.cookie, null, 403);
    await call('orders/' + lamp + '/cancel', a.cookie, {}, 201);
    assert.equal((await call('listings/' + y.id)).details.stock, 4);
    await call('shipments/' + desk, a.cookie, { step: 0 }, 403);
    await call('shipments/' + desk, b.cookie, { step: 0 });
    await call('shipments/' + desk, b.cookie, { step: 1, tracking: 'Courier' });
    await call('shipments/' + desk, b.cookie, { step: 2 }, 403);
    await call('shipments/' + desk, a.cookie, { step: 2 });
    await call('product-reviews/' + desk, a.cookie, { stars: 5, body: 'OK' });
    assert.equal((await call('products/' + x.id)).reviews[0].stars, 5);
    assert.ok((await call('listings?min=499&max=501')).every((p) => p.price === 500));
    const pic = await call('media', b.cookie, { name: 'test.png', public: true, data: 'iVBORw0KGgo=' });
    const profile = await call(
      'provider-profile',
      b.cookie,
      { studio: { dates: ['2099-01-01'] }, portfolio: [{ title: 'Desk room', photos: [pic.url] }] },
      200,
      'PATCH',
    );
    assert.ok(profile.portfolio[0].id);
    assert.equal((await call('providers')).find((p) => p.id === b.id).gallery[0], pic.url);
    await call('following', a.cookie, { id: b.id, enable: true });
    assert.ok((await call('following', a.cookie)).includes(b.id));
    const book = {
      title: 'Visit',
      provider_id: b.id,
      type: 'direct',
      description: 'Work',
      cat: 1,
      loc: 'UB',
      budget: 1000,
      booked_day: '2099-01-01',
    };
    const visit = await call('orders', a.cookie, book, 201);
    await call('orders', a.cookie, book, 409);
    assert.deepEqual((await call('providers/' + b.id)).busy, ['2099-01-01']);
    await call('orders/' + visit.id + '/decline', b.cookie, {}, 201);
    assert.deepEqual((await call('providers/' + b.id)).busy, []);
    const document = await call('media', b.cookie, { name: 'license.pdf', data: 'JVBERi0=' });
    await call('credential', b.cookie, { label: 'License', document: document.id });
    assert.equal(
      (await fetch(root + 'media/' + document.id, { headers: { cookie: c.cookie } })).status,
      403,
    );
    assert.equal(
      (await fetch(root + 'media/' + document.id, { headers: { cookie: admin.cookie } })).status,
      200,
    );
    await call('credential/review', admin.cookie, {
      label: 'License',
      name: b.name,
      id: b.id,
      document: document.id,
      approved: true,
    });
    assert.equal((await call('providers/' + b.id)).credential, 'License');
    const job = {
      title: 'Fit out',
      description: '2 м²',
      type: 'tender',
      deadline: '2099-01-10',
      budget: 600000,
      cat: 1,
      loc: 'UB',
      area_m2: 30.5,
      plan_id: pic.id,
    };
    await call('orders', a.cookie, job, 400);
    const plan = await call('media', a.cookie, { name: 'plan.png', public: true, data: 'iVBORw0KGgo=' });
    const tenderJob = await call('orders', a.cookie, { ...job, plan_id: plan.id }, 201);
    const brief = await call('public-jobs/' + tenderJob.id);
    assert.equal(Number(brief.area_m2), 30.5);
    assert.equal(brief.plan_id, plan.id);
    assert.equal(brief.owner_id, undefined);
    await call('public-jobs/' + desk, '', null, 404);
    await call('watches', b.cookie, { id: tenderJob.id, enable: true });
    assert.ok((await call('watches', b.cookie)).includes(tenderJob.id));
    await pool.query("UPDATE orders SET deadline=now()+interval '1 hour' WHERE id=$1", [tenderJob.id]);
    for (let n = 0; n < 2; n++) await require('../src/reminders')((sql) => pool.query(sql));
    assert.equal(
      (await pool.query('SELECT * FROM closing_reminders WHERE job=$1', [tenderJob.id])).rowCount,
      2,
    );
    const bid = await call(
      'orders/' + tenderJob.id + '/quotes',
      b.cookie,
      { price: 513000, days: 12, warranty_months: 8, description: 'Test' },
      201,
    );
    await pool.query("UPDATE orders SET deadline=now()-interval '1 minute' WHERE id=$1", [tenderJob.id]);
    await call(
      'orders/' + tenderJob.id + '/accept',
      a.cookie,
      { quote_id: bid.id, version: bid.version },
      201,
    );
    const draft = (await call('projects/' + tenderJob.id, b.cookie)).project;
    assert.equal(draft.award.price, 513000);
    assert.equal(draft.terms.days, 12);
    assert.equal(draft.terms.warranty_months, 8);
    assert.equal(draft.approvals.customer, false);
    assert.equal((await call('orders', a.cookie)).find((r) => r.id === desk).project_status, 'completed');
  }
  const reset = { purpose: 'reset', address: c.email };
  await call('auth/code', '', reset);
  await call('auth/redeem', '', { ...reset, code, password: 'reset-example' });
  await call('auth/me', c.cookie, null, 401);
  const d = await account('free', c.email, 'reset-example', 'login');
  await call(
    'account',
    d.cookie,
    { action: 'remove', password: 'reset-example', confirm: 'УСТГАХ' },
    200,
    'PATCH',
  );
  await call('auth/me', d.cookie, null, 401);
  console.log('Platform integration passed');
}
test()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
