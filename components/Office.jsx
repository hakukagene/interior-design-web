'use client';
import { useState } from 'react';

import { Action, useData, post } from './Member';
import { Heading, Stats, AsyncForm, Field } from './UI';
import { money } from '../lib/api';
export const plans = {
  featured: 'Онцлох зар',
  premium: 'Premium байгууллага',
  banner: 'Баннер',
  lead: 'Харилцагчийн хүсэлт',
  tender: 'Шинэ тендерийн мэдэгдэл',
  analytics: 'Борлуулалтын шинжилгээ',
  sponsor: 'Онцлох портфолио',
};
const labels = {
  branch: 'Салбар',
  client: 'Харилцагч',
  template: 'Үнийн саналын загвар',
  sales: 'Борлуулалт',
};
export function Office() {
  const [orgs, , error] = useData('/offices'),
    [org, select] = useState('');
  const id = org || orgs?.[0]?.id;
  return (
    <section className="hub">
      <Heading title="Байгууллагын удирдлага" />
      {error ||
        (orgs?.length === 0 && (
          <p>Таны профайл дахь дугаарыг байгууллагын эзэмшигч ажилтнаар нэмэх боломжтой.</p>
        ))}
      {id && (
        <>
          <label>
            Байгууллага
            <select value={id} onChange={(e) => select(e.target.value)}>
              {orgs.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <Workspace key={id} id={id} />
        </>
      )}
    </section>
  );
}
function Workspace({ id }) {
  const path = '/offices/' + id,
    [o, , error, set] = useData(path),
    [editing, edit] = useState(null);
  if (!o) return <p>{error || 'Уншиж байна…'}</p>;
  const save = async (b) => {
    set(await post(path, b));
    edit(null);
  };
  return (
    <>
      {o.analytics && (
        <section className="panel">
          <h2>Борлуулалтын тайлан</h2>
          <Stats
            entries={[
              [labels.sales, money(o.sales.reduce((n, x) => n + Number(x.received), 0))],
              ['Тохирсон үнэ', money(o.sales.reduce((n, x) => n + x.agreed_price, 0))],
              ['Санал', o.analytics.quotes],
              ['Шууд хүсэлт', o.analytics.requests],
              ['Хадгалсан', o.analytics.favorites],
            ]}
          />
          {o.sales.map((x) => (
            <div className="line" key={x.id}>
              <b>{x.title}</b>
              <span>
                {new Date(x.created_at).toLocaleDateString('mn')} · Орлого {money(x.received)} /{' '}
                {money(x.agreed_price)}
              </span>
            </div>
          ))}
        </section>
      )}
      {o.owner && (
        <section className="panel">
          <h2>Ажилтан ба эрх</h2>
          {o.members.map((x) => (
            <div key={x.uid} className="line">
              <span>
                {x.name} · {x.permissions.map((k) => labels[k]).join(', ')}
              </span>
              <Action run={() => edit(x)}>Эрх засах</Action>
              <Action run={() => save({ kind: 'member', uid: x.uid, remove: true })}>Хасах</Action>
            </div>
          ))}
          <AsyncForm
            key={editing?.uid || o.members.length}
            label="Эрх хадгалах"
            onSave={(v) =>
              save({ kind: 'member', uid: v.uid, permissions: Object.keys(labels).filter((k) => v[k]) })
            }
          >
            <Field label="Ажилтны профайл дахь дугаар" name="uid" defaultValue={editing?.uid} />
            <div className="actions">
              {Object.entries(labels).map(([k, v]) => (
                <label key={k} className="tick">
                  <input name={k} type="checkbox" defaultChecked={editing?.permissions?.includes(k)} />
                  {v}
                </label>
              ))}
            </div>
          </AsyncForm>
        </section>
      )}
      <div className="hub-grid">
        {o.permissions
          .filter((k) => k !== 'sales')
          .map((kind) => {
            const current = editing?.kind === kind ? editing : null;
            return (
              <section className="panel" key={kind}>
                <h2>{labels[kind]}</h2>
                {kind === 'client' &&
                  o.leads.map((l, i) => (
                    <p key={i}>
                      {l.name} · {l.contact} · {l.note}
                    </p>
                  ))}
                {o.resources
                  .filter((x) => x.kind === kind)
                  .map((x) => (
                    <div key={x.id} className="line">
                      <span>
                        <b>{x.name}</b> · {x.detail}
                      </span>
                      <Action run={() => edit(x)}>Засах</Action>
                      <Action run={() => save({ kind, id: x.id, remove: true })}>Хасах</Action>
                    </div>
                  ))}
                <AsyncForm
                  key={current?.id || o.resources.length}
                  label={current ? 'Хадгалах' : 'Нэмэх'}
                  onSave={(v) => save({ ...v, kind, id: current?.id })}
                >
                  <Field name="name" label="Нэр" defaultValue={current?.name} />
                  <Field
                    name="detail"
                    label={kind === 'template' ? 'Саналын текст' : 'Хаяг, холбоо барих мэдээлэл, тэмдэглэл'}
                    type="textarea"
                    defaultValue={current?.detail}
                  />
                </AsyncForm>
              </section>
            );
          })}
      </div>
    </>
  );
}
export function Template() {
  const [orgs] = useData('/offices'),
    [org, set] = useState(''),
    [data] = useData(org || orgs?.length ? '/offices/' + (org || orgs[0].id) : null);
  if (!orgs?.length) return null;
  return (
    <>
      <label>
        Байгууллага
        <select onChange={(e) => set(e.target.value)}>
          {orgs.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Саналын загвар
        <select
          defaultValue=""
          onChange={(e) => {
            e.target.form.elements.description.value = e.target.value;
          }}
        >
          <option value="">Загвар сонгох</option>
          {data?.resources
            .filter((x) => x.kind === 'template')
            .map((x) => (
              <option key={x.id} value={x.detail}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}
export function Lead({ id }) {
  const [done, set] = useState(false);
  return done ? (
    <p>Хүсэлт илгээлээ</p>
  ) : (
    <details className="panel">
      <summary>Эргэж холбогдох хүсэлт</summary>
      <AsyncForm
        label="Нэр, холбоо барих мэдээллээ илгээх"
        onSave={async (v) => {
          await post('/leads', { ...v, org: id });
          set(true);
        }}
      >
        <Field name="note" label="Хүсэлт, утасны дугаар" />
      </AsyncForm>
    </details>
  );
}
