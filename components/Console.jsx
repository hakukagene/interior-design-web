'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Heading, AsyncForm, Field } from './UI';
import { plans } from './Office';
import { Action, useData, post } from './Member';
const titles = {
  dashboard: 'Ерөнхий үзүүлэлт',
  users: 'Хэрэглэгчид',
  companies: 'Байгууллага, гүйцэтгэгч',
  products: 'Зарууд',
  categories: 'Ангилал',
  projects: 'Төслүүд',
  tenders: 'Тендер',
  payments: 'Төлбөр',
  reviews: 'Үнэлгээ',
  reports: 'Гомдол',
  banner: 'Баннер',
  cms: 'Нүүр хуудас',
  analytics: 'Хуудасны хандалт',
  audit: 'Өөрчлөлтийн түүх',
  settings: 'Үнэ ба тохиргоо',
  integrations:'Үйлчилгээний холболт',
};
const fields = {
  order_state:'Захиалга',reserved_qty:'Захиалсан нөөц',resolution:'Цуцлах үндэслэл',
  void_reference:'Хаасан лавлагаа',external_id:'Гадаад дугаар',payment_id:'Гүйлгээ',review_requested_at:'Шалгуулах хүсэлт',reconciliation_ref:'Баталгааны дугаар',
  detail:'Дутуу эсвэл буруу тохиргоо',
  name: 'Нэр',
  email: 'Имэйл',
  role: 'Эрх',
  title: 'Гарчиг',
  users: 'Хэрэглэгч',
  products: 'Зар',
  orders: 'Захиалга',
  reports: 'Нээлттэй гомдол',
  commission: 'Шимтгэл',
  status: 'Төлөв',
  created_at: 'Огноо',
  price: 'Үнэ',
  deadline: 'Хаах өдөр',
  amount: 'Дүн',
  gateway: 'Суваг',
  rating: 'Үнэлгээ',
  body: 'Мессеж',
  reason: 'Шалтгаан',
  response: 'Шийдвэр',
  comment: 'Сэтгэгдэл',
  actor: 'Хэрэглэгч',
  action: 'Үйлдэл',
  subject: 'Өөрчлөлт',
  page: 'Хуудас',
  hits: 'Үзэлт',
  day: 'Өдөр',
  label: 'Зориулалт',
  disputes: 'Маргаан',
  order_id: 'Захиалга',
  verified_email: 'Имэйл баталсан',
};
const toggles = {
  users: ['disabled', 'Идэвхжүүлэх', 'Түр хаах'],
  companies: ['verified', 'Баталгааг цуцлах', 'Баталгаажуулах'],
  products: ['hidden', 'Харуулах', 'Нуух'],
  reviews: ['hidden', 'Харуулах', 'Нуух'],
  banner: ['featured', 'Баннер цуцлах', 'Баннер болгох'],
};
export default function Console({ view = 'dashboard' }) {
  const [offset, page] = useState(0),
    [rows, reload, error] = useData('/console/' + view + '?offset=' + offset),
    [message, set] = useState('');
  const save = async (id, value, name) => {
    await post('/console/' + view, { id, value, name });
    await reload();
    set('Хадгалагдлаа');
  };
  const toggle = toggles[view];
  return (
    <section className="hub">
      <p className="market-kicker">INTERIOR CONNECTION / АДМИН</p>
      <Heading title={titles[view]} />
      {view==='integrations'&&<p className="work-guide-note">Серверийн тохиргоог шалгасан. Гүйлгээ, буцаалт болон код хүргэлтийг үйлчилгээ бүрийн туршилтын орчинд тусад нь баталгаажуулна.</p>}
      <label className="compact-admin">
        Модуль
        <select value={view} onChange={(e) => location.assign('/admin/' + e.target.value)}>
          {Object.entries(titles).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <nav className="actions wide-admin">
        {Object.entries(titles).map(([k, v]) => (
          <Link key={k} className={'btn small' + (k === view ? '' : ' secondary')} href={'/admin/' + k}>
            {v}
          </Link>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {rows &&
        (['settings', 'cms'].includes(view) ? (
          <div className="hub-grid">
            {Object.entries(
              view === 'cms' ? { headline: 'Нүүр хуудасны гарчиг' } : { commission: 'Шимтгэл (%)', ...plans },
            ).map(([id, label]) => (
              <div key={id} className="panel">
                <AsyncForm onSave={(v) => save(id, v.value)}>
                  <Field
                    name="value"
                    type={view === 'cms' ? 'text' : 'number'}
                    label={
                      label + (view === 'cms' || id === 'commission' ? '' : ' · 30 хоног (₮), 0 бол идэвхгүй')
                    }
                    max={view === 'cms' ? 58 : id === 'commission' ? 100 : 2000000000}
                    min={0}
                    defaultValue={rows.find((r) => r.key === id)?.value ?? (view === 'cms' ? '' : 0)}
                    required={view !== 'cms'}
                  />
                </AsyncForm>
              </div>
            ))}
          </div>
        ) : (
          <div className="panel">
            {!rows.length && <p>Мэдээлэл байхгүй.</p>}
            {rows.map((r, i) => (
              <article className="line" key={r.id || i}>
                <div>
                  {Object.entries(r)
                    .filter(([k, v]) => fields[k] && v != null)
                    .map(([k, v]) => (
                      <p key={k}>
                        <small>{fields[k]}</small> ·{' '}
                        {typeof v === 'boolean' ? (v ? 'Тийм' : 'Үгүй') : String(v)}
                      </p>
                    ))}
                </div>
                {toggle && r.role !== 'admin' && (
                  <Action run={() => save(r.id, !r[toggle[0]], r.name)}>
                    {toggle[r[toggle[0]] ? 1 : 2]}
                  </Action>
                )}
                {view==='projects'&&r.assist&&<AsyncForm label="Цуцлалтыг шийдвэрлэх" onSave={async v=>{
                  if(!confirm('Хүлээлгэн өгөөгүй, ажлыг эхлээгүй, төлбөрийг шийдвэрлэснийг шалгасан уу?'))throw Error('Шийдвэр хадгалаагүй.');
                  await post('/orders/'+r.id+'/cancel',{action:'assist',reason:v.reason});
                  await reload();
                }}><p>Нөгөө талын эрх хаалттай · {r.id}</p><Field name="reason" label="Шалгасан баримт, шийдвэрийн үндэслэл" type="textarea"/></AsyncForm>}
                {view === 'categories' && (
                  <AsyncForm onSave={(v) => save(r.id, v.value)}>
                    <Field name="value" label="Нэр өөрчлөх" defaultValue={r.name} />
                  </AsyncForm>
                )}
                {view === 'reports' && !r.response && (
                  <AsyncForm onSave={(v) => save(r.id, v.value)}>
                    <Field name="value" label="Шийдвэр" type="textarea" />
                  </AsyncForm>
                )}
                {view==='payments'&&r.status==='cancelled'&&r.reconciled_at&&<Action run={async()=>{
                  const x=await post('/billing/'+r.id,{action:'recheck'});
                  await reload();
                  if(x.waiting)alert('Хожуу төлбөр баталгаажаагүй байна.');
                }}>Хожуу төлбөр шалгах</Action>}
                {view==='payments'&&((r.status==='refund_requested'&&(r.gateway!=='qpay'||r.has_receipt))||(r.status==='pending'&&r.review_requested_at))&&
                  <AsyncForm label="Тулгалт бүртгэх" onSave={async v=>{
                    if(!confirm(r.status==='pending'?'Банк нэхэмжлэхийг төлөгдөөгүй, дахин төлөх боломжгүйгээр хаасныг баталсан уу?':'Мөнгө буцаж, холбогдох баримт цуцлагдсаныг шалгасан уу?'))throw Error('Бүртгээгүй.');
                    await post('/billing/'+r.id,{action:r.status==='pending'?'resolve':'manualRefund',reference:v.reference,verified:true});
                    await reload();
                  }}>
                  <p>Банканд хийсэн {r.status==='pending'?'цуцлалт':'буцаалт'}ыг шалгаад бүртгэнэ.</p>
                  <Field name="reference" label="Банкны баталгааны дугаар"/>
                  </AsyncForm>}
                {view === 'payments' && r.status === 'refund_requested' && r.gateway==='qpay'&&!r.has_receipt&& (
                  <Action
                    run={async () => {
                      if (confirm('Буцаан олголтыг батлах уу?')) {
                        await post('/billing/' + r.id, { action: 'refund' });
                        await reload();
                      }
                    }}
                  >
                    Буцаан олгох
                  </Action>
                )}
              </article>
            ))}
            <div className="actions">
              {offset > 0 && (
                <button className="btn secondary" onClick={() => page(offset - 50)}>
                  Өмнөх
                </button>
              )}
              {rows.length === 50 && (
                <button className="btn" onClick={() => page(offset + 50)}>
                  Цааш
                </button>
              )}
            </div>
          </div>
        ))}
    </section>
  );
}
