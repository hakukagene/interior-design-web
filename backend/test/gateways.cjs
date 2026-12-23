// Service contracts only. No network or real credentials.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
Object.assign(process.env, {
  PUBLIC_ORIGIN: 'https://app.example.invalid',
  QPAY_URL: 'https://qpay.example.invalid',
  QPAY_USER: 'test',
  QPAY_PASSWORD: 'test',
  QPAY_CODE: 'test',
  GOLOMT_ENDPOINT: 'https://bank.example.invalid',
  GOLOMT_BEARER_TOKEN: 'test',
  GOLOMT_SECRET: 'test',
  GOLOMT_SUCCESS_STATUS: 'TEST_PAID',
});
const gateway = require('../src/gateways');
const i = { id: randomUUID(), payer: randomUUID(), amount: 1500, gateway: 'qpay' };
const id = i.id.replaceAll('-', '');
let amount = 1499,
  currency = 'MNT',
  status = 'PAID';
global.fetch = async (url, opts) => {
  const body = opts.body ? JSON.parse(opts.body) : {};
  switch (new URL(url).pathname) {
    case '/v2/auth/token':
      return Response.json({ access_token: 'test' });
    case '/v2/invoice':
      assert.equal(body.amount, i.amount);
      assert.equal(body.sender_invoice_no, id);
      assert.equal(body.callback_url, process.env.PUBLIC_ORIGIN + '/api/settle/' + i.id);
      return Response.json({ invoice_id: 'qa', qr_image: 'demo' });
    case '/v2/payment/check':
      assert.equal(body.object_id, 'qa');
      return Response.json({
        rows: [
          { payment_status: status, payment_id: 'p', payment_amount: amount, payment_currency: currency },
        ],
      });
    case '/v2/ebarimt_v3/create':
      assert.equal(body.payment_id, 'p');
      return Response.json({ id: 'receipt' });
    case '/v2/payment/refund/p':
      assert.equal(opts.method, 'DELETE');
      return Response.json({ success: true });
    case '/api/invoice':
      assert.equal(body.socialDeeplink, 'Y');
      assert.equal(body.transactionId, id);
      return Response.json({ transactionId: id, invoice: 'bank-id' });
    case '/api/inquiry':
      assert.equal(body.transactionId, id);
      return Response.json({ transactionId: id, status, amount });
    default:
      throw Error('Unexpected endpoint');
  }
};
async function run() {
  assert.deepEqual(gateway.options(), { qpay: true, socialpay: true });
  i.external_id = (await gateway.checkout(i)).id;
  assert.equal(await gateway.check(i), undefined);
  amount = i.amount;
  currency = 'USD';
  assert.equal(await gateway.check(i), undefined);
  currency = 'MNT';
  status = 'PENDING';
  assert.equal(await gateway.check(i,true),undefined);
  assert.equal(await gateway.check(i), undefined);
  status = 'PAID';
  i.payment_id = await gateway.check(i);
  assert.equal(i.payment_id, 'p');
  assert.equal((await gateway.receipt(i, '00000000')).id, 'receipt');
  await gateway.refund(i);
  i.gateway = 'socialpay';
  assert.equal((await gateway.checkout(i)).url, process.env.GOLOMT_ENDPOINT + '/socialpay/MN/bank-id');
  assert.equal(await gateway.check(i), undefined);
  status='PENDING';
  assert.equal(await gateway.check(i,true),undefined);
  status='EXPIRED';
  assert.equal(await gateway.check(i,true),gateway.VOIDED);
  status = 'TEST_PAID';
  assert.equal(await gateway.check(i), id);
  console.log('Gateway contract tests passed');
}
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
