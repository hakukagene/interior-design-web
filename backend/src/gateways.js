const { GolomtClient, loadConfigFromEnv } = require('@mongolian-payment/golomt');
const env = process.env;
const options = () => ({
  qpay: !!(
    env.PUBLIC_ORIGIN &&
    env.QPAY_URL?.startsWith('https://') &&
    env.QPAY_USER &&
    env.QPAY_PASSWORD &&
    env.QPAY_CODE
  ),
  socialpay: !!(
    env.PUBLIC_ORIGIN &&
    env.GOLOMT_ENDPOINT?.startsWith('https://') &&
    env.GOLOMT_SECRET &&
    env.GOLOMT_BEARER_TOKEN &&
    env.GOLOMT_SUCCESS_STATUS
  ),
});
let token,
  until = 0;
async function call(path, body, method = 'POST') {
  if (path !== 'auth/token' && Date.now() >= until) {
    const auth = await call('auth/token');
    if (!auth.access_token) throw Error('QPay login');
    token = auth.access_token;
    until = Date.now() + 120000;
  }
  const authorization =
    path === 'auth/token'
      ? 'Basic ' + Buffer.from(env.QPAY_USER + ':' + env.QPAY_PASSWORD).toString('base64')
      : 'Bearer ' + token;
  const r = await fetch(env.QPAY_URL + '/v2/' + path, {
    method,
    headers: { authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (r.status === 401) until = 0;
  if (!r.ok) throw Error('QPay response ' + r.status);
  return r.json();
}
const ref = (i) => i.id.replaceAll('-', '');
const bank = () => new GolomtClient(loadConfigFromEnv());
async function checkout(i) {
  const id = ref(i);
  if (i.gateway === 'qpay') {
    const r = await call('invoice', {
      invoice_code: env.QPAY_CODE,
      sender_invoice_no: id,
      invoice_receiver_code: i.payer.replaceAll('-', ''),
      invoice_description: 'Interior ' + id,
      amount: i.amount,
      callback_url: env.PUBLIC_ORIGIN + '/api/settle/' + i.id,
    });
    if (!r.invoice_id || !r.qr_image) throw Error('QPay invoice');
    return { id: r.invoice_id, qr: r.qr_image };
  }
  const client = bank();
  const r = await client.createInvoice({
    transactionId: id,
    amount: i.amount,
    callback: env.PUBLIC_ORIGIN + '/payments',
    returnType: 'GET',
    getToken: false,
    socialDeeplink: true,
  });
  if (!r.invoice || r.transactionId !== id) throw Error('Golomt invoice');
  return { id: r.invoice, url: client.getPaymentUrl(r.invoice, 'MN', 'socialpay') };
}
// Only explicit invoice-level terminal states can release a reservation.
const VOIDED=Symbol('voided');
function terminal(status){
  return typeof status==='string'&&['CANCELLED','CANCELED','EXPIRED','VOIDED'].includes(status.toUpperCase());
}
async function check(i, closing=false) {
  if (i.gateway === 'qpay') {
    const r = await call('payment/check', {
      object_type: 'INVOICE',
      object_id: i.external_id,
      offset: { page_number: 1, page_limit: 100 },
    });
    const paid = r.rows?.filter((x) => x.payment_status === 'PAID');
    if (
      paid?.length === 1 &&
      Number(paid[0].payment_amount) === i.amount &&
      paid[0].payment_currency === 'MNT'
    )
      {if(paid[0].payment_id)return paid[0].payment_id;throw Error('Missing payment ID')}
    if(closing&&paid?.length===0&&r.rows.length===0&&Number(r.count??0)===0&&
      Number(r.paid_amount??0)===0&&r.invoice_id===i.external_id&&terminal(r.invoice_status))return VOIDED;
  } else {
    const r = await bank().inquiry(ref(i));
    if (
      r.transactionId === ref(i) &&
      r.status === env.GOLOMT_SUCCESS_STATUS &&
      Number(r.amount) === i.amount &&
      (!r.errorCode || r.errorCode === '000')
    )
      return r.transactionId;
    if(closing&&r.transactionId===ref(i)&&terminal(r.status)&&(!r.errorCode||r.errorCode==='000'))return VOIDED;
  }
}
async function refund(i) {
  const r = await call(
    'payment/refund/' + encodeURIComponent(i.payment_id),
    { refund_note: 'Customer refund' },
    'DELETE',
  );
  if (!(r === true || r?.success === true || r?.payment_status === 'REFUNDED'))
    throw Error('Refund not confirmed');
}
async function receipt(i, phone) {
  const r = await call('ebarimt_v3/create', {
    payment_id: i.payment_id,
    ebarimt_receiver_type: 'CITIZEN',
    ebarimt_receiver: phone,
  });
  if (!r.id) throw Error('Receipt unavailable');
  return { id: r.id, number: r.receipt_id || r.ebarimt_id || r.id };
}
module.exports = { VOIDED, options, checkout, check, refund, receipt };
