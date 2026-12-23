'use client';
import {submitOnce} from '../lib/submission';
import { useState } from 'react';
import Link from 'next/link';
import { plans } from './Office';
import { Action, post, useData } from './Member';
import { money } from '../lib/api';
import { Heading, Field, AsyncForm } from './UI';
const labels = {
  issued: 'Төлөх',
  pending: 'Хүлээгдэж буй',
  paid: 'Төлсөн',
  cancelled: 'Цуцалсан',
  refunded: 'Буцаан олгосон',
  refund_requested: 'Буцаалт хүссэн',
};
export function Contract({ id, refresh }) {
  const path = '/contracts/' + id,
    [c, load, error] = useData(path);
  if (!c) return <p>{error || 'Уншиж байна…'}</p>;
  const d = c.document;
  return (
    <section className="hub panel">
      <article className="print-contract">
        <h2>Ажил гүйцэтгэх гэрээ</h2>
        <h3>
          {d.title} · {money(d.amount)}
        </h3>
        <p>Захиалагч · {d.customer}</p>
        <p>Гүйцэтгэгч · {d.provider}</p>
        <p>{d.terms.scope}</p>
        <p>
          Эхлэх огноо · {d.terms.start} · {d.terms.days} өдөр · Баталгаа {d.terms.warranty_months} сар
        </p>
        {d.stages.map((s) => (
          <p key={s.id}>
            {s.title} · {s.start} – {s.due} · {s.weight}%
          </p>
        ))}
        <p>Төлбөрийн нөхцөл · {d.terms.payment_terms}</p>
        <small>SHA-256 · {c.digest}</small>
        {c.signatures.map((s) => (
          <p key={s.uid}>
            {s.uid === d.customer ? 'Захиалагч' : 'Гүйцэтгэгч'} · {s.signer} ·{' '}
            {new Date(s.created_at).toLocaleString('mn')}
          </p>
        ))}
      </article>
      <Action run={() => window.print()}>Гэрээг хэвлэх / PDF</Action>
      {!c.signatures.some((x) => x.uid === c.me) && (
        <AsyncForm
          label="Нэрээр зөвшөөрлөө бүртгэх"
          onSave={async (v) => {
            await post(path, { ...v, consent: true, digest: c.digest });
            await load();await refresh?.();
          }}
        >
          <Field name="signer" label="Профайл дээрх бүтэн нэр" />
          <label className="tick">
            <input type="checkbox" required />
            Энэ хувилбарын нөхцөлийг зөвшөөрч байна. Бүртгэлээр баталсан зөвшөөрөл бөгөөд тоон гарын үсгийн
            гэрчилгээгүй.
          </label>
        </AsyncForm>
      )}
    </section>
  );
}
export function Payments({ refresh, order, project, provider, user, items = [] }) {
  const [data, load, error] = useData('/billing'),
    [result, set] = useState(''),
    [plan, choose] = useState('');
  if (!data) return <p>{error || 'Уншиж байна…'}</p>;
  const rows = data.invoices.filter((i) => !order || i.order_id === order);
  const submit = async (path, b) => {
    const x = path==='/billing'?await submitOnce('billing.'+data.uid,b,data=>post(path,data)):await post(path,b);
    await load();
    if(order)await refresh?.();
    set(x.waiting ? 'Банкнаас төлбөр баталгаажаагүй байна.' : 'Шинэчлэгдлээ');
  };
  const choices = data.pricing.filter(
    (x) => +x.value >= 10 && (!['premium', 'lead'].includes(x.key) || user?.role === 'org'),
  );
  return (
    <section className="hub">
      <Heading title="Нэхэмжлэх, төлбөрийн түүх" />
      {order && provider && (
        <AsyncForm label="Нэхэмжлэх үүсгэх" onSave={(v) => submit('/billing', { ...v, order })}>
          <Field
            name="stage"
            label="Зориулалт"
            options={[['advance', 'Урьдчилгаа'], ...project.milestones.map((s) => [s.id, s.title])]}
          />
          <Field name="amount" label="Дүн (₮)" type="number" min={10} />
        </AsyncForm>
      )}
      {!order && ['org', 'free'].includes(user?.role) && (
        <details className="panel">
          <summary>Нэмэлт үйлчилгээ · 30 хоног</summary>
          {choices.length ? (
            <AsyncForm label="Нэхэмжлэх авах" onSave={(v) => submit('/billing', v)}>
              <label>
                Үйлчилгээ
                <select name="plan" required value={plan} onChange={(e) => choose(e.target.value)}>
                  <option value="">Сонгох</option>
                  {choices.map((x) => (
                    <option key={x.key} value={x.key}>
                      {plans[x.key]} · {money(x.value)}
                    </option>
                  ))}
                </select>
              </label>
              {['banner', 'featured'].includes(plan) && (
                <Field
                  label="Миний зар"
                  name="item"
                  options={items.filter((x) => x.owner_id === user.id).map((x) => [x.id, x.title])}
                />
              )}
            </AsyncForm>
          ) : (
            <p>Одоогоор идэвхтэй багц алга.</p>
          )}
          {data.promotions.map((x) => (
            <p key={x.invoice_id}>
              {plans[x.kind]} · {new Date(x.expires).toLocaleDateString('mn')} хүртэл
            </p>
          ))}
          {data.performance.map((x, i) => (
            <p key={i}>
              {x.title} · {x.saves} хадгалалт · {x.requests} хүсэлт
            </p>
          ))}
        </details>
      )}
      {result && <p role="status">{result}</p>}
      {!rows.length && <p>Нэхэмжлэх байхгүй.</p>}
      {rows.map((i) => {
        const payer = i.payer === data.uid;
        const run = (action, extra) => submit('/billing/' + i.id, { action, ...extra });
        return (
          <article className="panel" key={i.id}>
            <div className="line">
              <b>
                {plans[i.purpose] || i.label} · {money(i.amount)}
              </b>
              <span>{labels[i.status]}</span>
            </div>
            <small>
              № {i.id} · {new Date(i.created_at).toLocaleString('mn')} · {i.gateway}
            </small>
            {i.order_id && (
              <p>
                <Link className="link" href={'/orders/' + i.order_id + '?tab=payments#project'}>
                  Төсөл рүү →
                </Link>
              </p>
            )}
            <div className="actions">
              {i.status === 'issued' && (
                <>
                  {payer &&
                    Object.entries(data.options)
                      .filter(([, on]) => on)
                      .map(([gateway]) => (
                        <Action primary key={gateway} run={() => run('pay', { gateway })}>
                          {gateway === 'qpay' ? 'QPay' : 'SocialPay'}
                        </Action>
                      ))}
                  {payer && !Object.values(data.options).some(Boolean) && (
                    <span>Банкны холболт идэвхгүй байна.</span>
                  )}
                  <Action run={() => run('cancel')}>Цуцлах</Action>
                </>
              )}
              {i.status==='cancelled'&&i.reconciled_at&&<Action run={()=>run('check')}>Хожуу төлбөр шалгах</Action>}
              {i.status === 'pending' && (
                <>
                  {payer && !i.review_requested_at && i.checkout?.qr && (
                    <img width="220" alt="QPay QR код" src={'data:image/png;base64,' + i.checkout.qr} />
                  )}
                  {payer && !i.review_requested_at && i.checkout?.url && (
                    <a className="btn" target="_blank" rel="noreferrer" href={i.checkout.url}>
                      SocialPay нээх
                    </a>
                  )}
                  <Action run={() => run('check')}>Төлөв шалгах</Action>
                  {i.review_requested_at?<p>Цуцлах хүсэлтийг шалгаж байна. Дахин төлөхгүй хүлээнэ үү.</p>:<Action run={()=>run('review')}>Цуцлуулахаар шалгуулах</Action>}
                </>
              )}
              {payer && i.status === 'paid' && <Action run={() => run('request')}>Буцаалт хүсэх</Action>}
            </div>
            {i.receipt ? (
              <p>И-баримт · {i.receipt.number}</p>
            ) : (
              payer &&
              i.status === 'paid' &&
              i.gateway === 'qpay' && (
                <AsyncForm label="И-баримт авах" onSave={(v) => run('receipt', v)}>
                  <Field name="phone" label="И-баримтын утас" max={8} />
                </AsyncForm>
              )
            )}
          </article>
        );
      })}
    </section>
  );
}
