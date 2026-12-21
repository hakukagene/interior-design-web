'use client';
import { useState } from 'react';
import Link from 'next/link';
import { categories, money } from '../lib/api';
import { withNext } from '../lib/session';
import { workbook } from '../lib/budget.mjs';
import { Picture, post, Action } from './Member';
import { ButtonLink } from './UI';

export function PlanInput({ user, draft }) {
  const [plan, set] = useState(null);
  return (
    <>
      <label>
        Нийт талбай (м²)
        <input
          type="number"
          min=".01"
          max="999999999.99"
          step=".01"
          name="area_m2"
          placeholder="Жишээ нь 82.5"
          defaultValue={draft.area_m2 || ''}
        />
      </label>
      {user && (
        <div className="store-plan-upload">
          <h3>Нийтэд харуулах план зураг</h3>
          <p>
            Энд оруулсан зураг нийтэд нээлттэй. Хувийн мэдээлэл, хаягтай зураг бүү оруулаарай. Тендерийн
            хавсралтыг зөвхөн тухайн ажилд хандах эрхтэй хэрэглэгчид үзнэ.
          </p>
          {plan ? (
            <>
              <img src={plan.url} alt="Сонгосон план" />
              <input type="hidden" name="plan_id" value={plan.id} />
              <button type="button" className="link" onClick={() => set(null)}>
                Зураг хасах
              </button>
            </>
          ) : (
            <Picture onSave={set} />
          )}
        </div>
      )}
    </>
  );
}
export function areaOf(o) {
  if (o.area_m2 != null) return Number(o.area_m2);
  // Legacy offers can have several rooms. Only infer an unambiguous size.
  const matches = Array.from(
    ((o.title || '') + ' ' + (o.description || '')).matchAll(
      /(?<![\d.,])(\d+(?:,\d{3})*(?:\.\d+)?)\s*м(?:²|2)/gi,
    ),
    (m) => Number(m[1].replaceAll(',', '')),
  );
  return new Set(matches).size === 1 ? matches[0] : 0;
}
export const perMeter = (o) => (areaOf(o) ? Math.round(o.budget / areaOf(o)) : null);
export function jobsExcel(rows) {
  const data = [
    ['Ажил', 'Төрөл', 'Байршил', 'Ангилал', 'м²', 'Төсөв', '₮ / м²', 'Хаах өдөр', 'Төлөв'],
    ...rows.map((o) => [
      o.title,
      o.type === 'tender' ? 'Тендер' : 'Үнийн санал',
      o.loc,
      categories[o.cat],
      areaOf(o) || '',
      o.budget,
      perMeter(o) ?? '',
      o.deadline ? new Date(o.deadline).toLocaleDateString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' }) : '',
      o.status,
    ]),
  ];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(workbook(data, 'Тендер'));
  a.download = 'tenders.xlsx';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function Watch({ job, ids, reload }) {
  if (!ids) return null;
  const on = ids.includes(job.id);
  return (
    <Action
      run={async () => {
        await post('/watches', { id: job.id, enable: !on });
        await reload();
      }}
    >
      {on ? '★ Хадгалсан' : '☆ Хадгалах'}
    </Action>
  );
}
export function Plan({ job: o }) {
  const [zoom, set] = useState(false);
  return (
    <div className="store-plan">
      {o.plan_id && (
        <>
          <button
            type="button"
            aria-pressed={zoom}
            onClick={() => set(!zoom)}
            aria-label="План зураг томруулах"
          >
            <img
              className={zoom ? 'zoom' : ''}
              src={'/api/media/' + o.plan_id}
              alt={o.title + ' · План зураг'}
            />
          </button>
          <a className="link" href={'/api/media/' + o.plan_id} target="_blank" rel="noreferrer">
            Бүтэн зургаар нээх ↗
          </a>
        </>
      )}
      {areaOf(o) > 0 && (
        <p>
          <b>{areaOf(o)} м²</b>
          {!o.area_m2 && ' (тайлбараас)'} · 1 м²-д ойролцоогоор {money(perMeter(o))}
        </p>
      )}
    </div>
  );
}
export function PublicJob({ job: o, user }) {
  const canOpen = user && user.role !== 'customer';
  return (
    <section className="store-work">
      <Link className="link" href="/tenders">
        ← Тендер ба үнийн санал
      </Link>
      <h1>{o.title}</h1>
      <div className="store-layout">
        <div className="panel">
          <Plan job={o} />
          <h3>Ажлын хүрээ</h3>
          <p className="provider-long-text">{o.description}</p>
          {o.tender_rules?.requirements && (
            <>
              <h3>Шаардлага</h3>
              <p>{o.tender_rules.requirements}</p>
            </>
          )}
        </div>
        <div className="shop-box store-summary">
          <small>
            {categories[o.cat]} · {o.loc}
          </small>
          <h2>{money(o.budget)}</h2>
          {o.deadline && (
            <p>
              Хаах хугацаа ·{' '}
              {new Date(o.deadline).toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' })}
            </p>
          )}
          {o.tender_rules?.price != null && (
            <p>
              Үнэ {o.tender_rules.price}% · Хугацаа {o.tender_rules.days}% · Баталгаа{' '}
              {o.tender_rules.warranty}%
            </p>
          )}
          {!user ? (
            <ButtonLink href={withNext('/login', '/orders/' + o.id)}>Нэвтэрч санал илгээх</ButtonLink>
          ) : (
            canOpen && <ButtonLink href={'/orders/' + o.id}>Материал, санал харах</ButtonLink>
          )}
        </div>
      </div>
    </section>
  );
}
