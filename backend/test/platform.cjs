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
  options: () => ({ qpay: true, socialpay:true }),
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
  assert.equal(order.order_details.quantity,1);
  const direct={type:'direct',listing_id:item.id,loc:'UB',budget:1000,title:'Order',description:'test'};
  await call('orders',a.cookie,{...direct,quantity:0.5},400);
  const rental=await call('listings',b.cookie,{kind:'Түрээс',title:'Drill',cat:4,unit:'/ хоног',price:100,loc:'UB',description:'Test'},201);
  const rent={...direct,listing_id:rental.id,quantity:2};
  await call('orders',a.cookie,rent,400);
  await call('orders',a.cookie,{...rent,rental_day:'2020-01-01'},400);
  const booked=await call('orders',a.cookie,{...rent,rental_day:'2099-01-01',options:'Blue'},201);
  assert.equal(booked.order_details.rental_day,'2099-01-01');
  assert.equal(booked.order_details.options,'Blue');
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
  const stageId=(await call('projects/'+order.id,a.cookie)).project.milestones[0].id;
  await update(b,'begin',{id:stageId},409);
  await call(contract,b.cookie,{digest,consent:true,signer:b.name});
  await update(b,'submit',{id:stageId,note:'Too early'},409);
  await update(b,'daily',{id:stageId,day:terms.start,note:'Too early'},409);
  await update(b,'expense',{id:stageId,kind:'material',title:'QA',unit:'m',quantity:1,rate:50},409);
  const cancelPath=path+'/cancel';
  await call(cancelPath,a.cookie,{action:'ask'},201);
  await update(b,'begin',{id:stageId},409);
  await update(b,'expense',{id:stageId,kind:'material',title:'QA',unit:'m',quantity:1,rate:50},409);
  await call(cancelPath,b.cookie,{action:'reject'},201);
  await update(b,'begin',{id:stageId});
  await call(cancelPath,a.cookie,{action:'ask'},409);
  const retryBill={stage:'advance',order:order.id,amount:400};
  const duplicate=await Promise.all([1,2].map(()=>call('billing',b.cookie,retryBill)));
  assert.equal(duplicate[0].id,duplicate[1].id);
  await call('billing/'+duplicate[0].id,b.cookie,{action:'cancel'});
  const keyed={...retryBill,request_key:randomUUID()};
  const issued=await call('billing',b.cookie,keyed);
  assert.equal((await call('billing',b.cookie,keyed)).id,issued.id);
  await call('billing',b.cookie,{...keyed,amount:500},409);
  await call('billing/'+issued.id,b.cookie,{action:'cancel'});
  const lateSocial=await call('billing',b.cookie,{...retryBill,request_key:randomUUID()});
  const lateURL='billing/'+lateSocial.id;
  await call(lateURL,a.cookie,{action:'pay',gateway:'socialpay'});
  await call(lateURL,a.cookie,{action:'review'});
  const inquiry=gateway.check;
  gateway.check=async()=>gateway.VOIDED;
  await call(lateURL,admin.cookie,{action:'resolve',verified:true,reference:'QA-SOCIAL-VOID'});
  gateway.check=inquiry;
  await Promise.all([call(lateURL,admin.cookie,{action:'recheck'}),call(lateURL,a.cookie,{action:'check'})]);
  assert.equal((await call('billing',a.cookie)).invoices.find(i=>i.id===lateSocial.id).status,'refund_requested');
  await call(lateURL,admin.cookie,{action:'manualRefund',verified:true,reference:'QA-SOCIAL-RETURN'});
  const repeated='billing/'+(await call('billing',b.cookie,{...retryBill,request_key:randomUUID()})).id;
  await call(repeated,a.cookie,{action:'pay',gateway:'socialpay'});
  await call(repeated,a.cookie,{action:'review'});
  gateway.check=async()=>gateway.VOIDED;
  for(const reference of ['qa-social-void','QA-SOCIAL-RETURN']){
    await call(repeated,admin.cookie,{action:'resolve',verified:true,reference},409);
  }
  await call(repeated,admin.cookie,{action:'resolve',verified:true,reference:'QA-VOID-2'});
  gateway.check=inquiry;
  const stalled=await call('billing', b.cookie, { stage:'advance',order:order.id,amount:700 });
  const route='billing/'+stalled.id;
  await call(route,a.cookie,{action:'pay',gateway:'qpay'});
  await call(route,a.cookie,{action:'review'});
  const check=gateway.check;
  gateway.check=async()=>null;
  const resolve={action:'resolve',verified:true,reference:'QA-VOID'};
  await call(route,a.cookie,resolve,409);
  await call(route,admin.cookie,{...resolve,verified:false},409);
  await call(route,admin.cookie,resolve,409);
  gateway.check=async()=>gateway.VOIDED;
  await call(route,admin.cookie,resolve);
  gateway.check=check;
  await call('settle/'+stalled.id);
  await call('settle/'+stalled.id);
  await call(route,admin.cookie,{action:'refund'});
  const invoice = await call('billing', b.cookie, { stage: 'advance', order: order.id, amount: 700 });
  await update(a, 'payment_record', { amount: 400, note: 'Transfer' }, 409);
  await call('billing/' + invoice.id, c.cookie, { action: 'pay', gateway: 'qpay' }, 403);
  await pay(invoice, a);
  assert.equal((await call('projects/' + order.id, b.cookie)).project.payments.length, 1);
  await call('billing/' + invoice.id, a.cookie, { action: 'request' });
  await call('billing/' + invoice.id, admin.cookie, { action: 'refund' });
  assert.equal((await call('projects/' + order.id, b.cookie)).project.payments[0].status, 'refunded');
  const social=await call('billing', b.cookie, {stage:'advance',order:order.id,amount:500});
  const pathSocial='billing/'+social.id;
  await call(pathSocial,a.cookie,{action:'pay',gateway:'socialpay'});
  await call(pathSocial,a.cookie,{action:'review'});
  await call(pathSocial,admin.cookie,resolve);
  await call(pathSocial,a.cookie,{action:'request'});
  const manual={action:'manualRefund',verified:true,reference:'QA-REFUND'};
  await call(pathSocial,admin.cookie,manual);
  await call(pathSocial,admin.cookie,manual,409);
  assert.equal((await call('projects/'+order.id,b.cookie)).project.payments.at(-1).status,'refunded');
  const financial=async()=> (await call('projects/'+order.id,a.cookie)).finance;
  assert.equal((await financial()).state,'due');
  await update(b,'submit',{id:stageId,note:'OK'});
  await update(a,'approve',{id:stageId});
  await update(b,'finish_request',{note:'OK'});
  await update(a,'finish_approve',{quality:true,scope:true,handover:true});
  assert.equal((await financial()).balance,1000);
  await update(a,'payment_record',{amount:1000,note:'QA'});
  assert.equal((await financial()).state,'pending');
  const transfer=(await call('projects/'+order.id,b.cookie)).project.payments.at(-1);
  await update(b,'payment_confirm',{id:transfer.id});
  assert.equal((await financial()).state,'closed');
  await update(a,'dispute',{kind:'payment',note:'Verify'});
  assert.equal((await financial()).state,'disputed');
  await call('auth/code', c.cookie, { purpose: 'verify' });
  assert.equal((await call('auth/redeem', c.cookie, { purpose: 'verify', code })).verified_email, true);
  await call('auth/redeem', c.cookie, { purpose: 'verify', code }, 400);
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
  await call('billing/'+promo.id,b.cookie,{action:'request'});
  await call('billing/'+promo.id,admin.cookie,{action:'refund'},409);
  await call('billing/'+promo.id,admin.cookie,{action:'manualRefund',verified:true,reference:'QA-RECEIPT'});
  assert.ok(!(await call('providers/'+b.id)).premium);
  await require('./inventory.cjs')({call,a,b,admin,root,origin});
  console.log('Platform integration passed');
}
test()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
