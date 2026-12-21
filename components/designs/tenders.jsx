'use client';
import { useState } from 'react';
import { categories, money } from '../../lib/api';
import { withNext } from '../../lib/session';
import { ButtonLink } from '../UI';
import { Tabs, workStatus, workTypes } from '../Workflows';
import { Nothing, Pick, Search, Segments, shortCats } from './shared';

const typeOptions = [
  ['', 'Бүгд'],
  ['tender', 'Тендер'],
  ['rfq', 'Үнийн санал'],
];
import Link from 'next/link';
import { areaOf, perMeter, Watch, jobsExcel } from '../JobBrief';
import { useData } from '../Member';
const blank = { q: '', cat: '', type: '', min: '', max: '', loc: '', until: '', saved: false };
const dayName = (d) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ulaanbaatar', month: 'numeric', day: 'numeric' })
      .formatToParts(new Date(d))
      .map((x) => [x.type, x.value]),
  );
  return p.month + '-р сарын ' + p.day;
};
export default function Tenders({ items = [], orders = [], user, initialView }) {
  const [ids, reload] = useData(user ? '/watches' : null);
  const customer = user?.role === 'customer';
  const [view, setView] = useState(initialView === 'mine' && customer ? 'mine' : 'open');
  const [filter, setFilter] = useState(blank);
  const set = (k, v) => setFilter((f) => ({ ...f, [k]: v }));
  const mine = customer ? orders.filter((o) => o.owner_id === user.id && o.type !== 'direct') : [];
  const q = filter.q.trim().toLowerCase();
  const rows = (view === 'mine' ? mine : items).filter(
    (o) =>
      (!filter.saved || ids?.includes(o.id)) &&
      (!filter.loc || filter.loc === o.loc) &&
      (!filter.min || o.budget >= Number(filter.min)) &&
      (!filter.max || o.budget <= Number(filter.max)) &&
      (!filter.until ||
        (o.deadline && new Date(o.deadline) <= new Date(filter.until + 'T23:59:59+08:00'))) &&
      (!filter.type || o.type === filter.type) &&
      (!filter.cat || String(o.cat) === filter.cat) &&
      (!q || [o.title, o.description, o.loc, categories[o.cat]].join(' ').toLowerCase().includes(q)),
  );
  const action = (o) =>
    user?.role === 'admin' || ['org', 'free'].includes(user?.role) || mine.some((m) => m.id === o.id) ? (
      <ButtonLink href={'/orders/' + o.id}>
        {o.status === 'open' ? 'Дэлгэрэнгүй' : 'Санал, үр дүн'}
      </ButtonLink>
    ) : !user ? (
      <ButtonLink href={withNext('/login', '/orders/' + o.id)} secondary>
        Нэвтэрч санал илгээх
      </ButtonLink>
    ) : null;
  const top = (title, sub) => (
    <>
      <div className="dz-top">
        <div>
          <h1 id="dz-title">{title}</h1>
          <p className="dz-muted">{sub}</p>
        </div>
        {(!user || customer) && (
          <div className="dz-actions">
            <ButtonLink href="/rfq/new" secondary>
              Үнийн санал авах
            </ButtonLink>
            <ButtonLink href="/tenders/new">Тендер зарлах</ButtonLink>
          </div>
        )}
      </div>
      {customer && (
        <Tabs
          items={[
            ['open', 'Нээлттэй ажлууд', items.length],
            ['mine', 'Миний зарласан ажил', mine.length],
          ]}
          value={view}
          onChange={setView}
        />
      )}
      <div className="dz-bar">
        <Segments
          label="Ажлын төрөл"
          options={typeOptions}
          value={filter.type}
          onChange={(v) => set('type', v)}
        />
        <p role="status">{rows.length} ажил</p>
        <details className="dz-tools job-filters">
          <summary>
            Шүүлтүүр{filter.saved || filter.min || filter.max || filter.loc || filter.until ? ' •' : ' ▾'}
          </summary>
          <div>
            <Pick
              label="Байршил"
              all="Бүх байршил"
              options={[...new Set((view === 'mine' ? mine : items).map((o) => o.loc))].map((x) => [x, x])}
              value={filter.loc}
              onChange={(x) => set('loc', x)}
            />
            {[
              ['min', 'Доод төсөв'],
              ['max', 'Дээд төсөв'],
              ['until', 'Хаах өдөр хүртэл'],
            ].map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  type={k === 'until' ? 'date' : 'number'}
                  value={filter[k]}
                  onChange={(e) => set(k, e.target.value)}
                />
              </label>
            ))}
            {user && (
              <label>
                <input
                  type="checkbox"
                  checked={filter.saved}
                  onChange={(e) => set('saved', e.target.checked)}
                />{' '}
                Хадгалсан ажлууд
              </label>
            )}
            <button onClick={() => setFilter(blank)}>Цэвэрлэх</button>
            <button disabled={!rows.length} onClick={() => jobsExcel(rows)}>
              Excel татах
            </button>
          </div>
        </details>
        <Pick
          label="Ангилал"
          all="Бүх ангилал"
          options={categories.map((c, i) => [String(i), c])}
          value={filter.cat}
          onChange={(v) => set('cat', v)}
        />
        <Search label="Ажлын нэр, байршлаар хайх" value={filter.q} onChange={(v) => set('q', v)} />
      </div>
    </>
  );
  const empty = !rows.length && (
    <Nothing title="Тохирох ажил олдсонгүй" onReset={() => setFilter(blank)}>
      Шүүлтүүрээ өөрчлөөд үзээрэй.
    </Nothing>
  );
  return <Sheets {...{ top, rows, action, empty, ids, reload }} />;
}

const drawings = [
  'M60 35H340V185H60ZM180 35V90M180 130V185M180 110H240M278 110H340M180 90A40 40 0 0 1 220 130H180M75 50H135V78H75ZM290 135H325V170H290ZM240 110A38 38 0 0 1 278 148V110',
  'M40 185H360M40 55H360M40 45H360M55 55V185M345 55V185M130 185V160H160V135H190V110H220V85H250V55M130 160L250 55M75 185V90H110V185M60 195L50 205M110 195L100 205M160 195L150 205M210 195L200 205M260 195L250 205M310 195L300 205',
  'M80 40H320V185H80ZM140 40V185M200 40V185M260 40V185M80 85H140M80 130H140M260 85H320M260 130H320M150 65H250M165 65V120M180 65V125M220 65V118M235 65V124M192 108V122M208 108V122',
  'M70 40H330V190H70ZM70 77H330M70 115H330M70 152H330M135 40V77M200 40V77M265 40V77M102 77V115M167 77V115M232 77V115M297 77V115M135 115V152M200 115V152M265 115V152M102 152V190M167 152V190M232 152V190M297 152V190',
  'M180 55H220V90H180ZM200 90V190M200 100L155 190M200 100L245 190M172 155H228M20 72H180M220 72H380M60 50V94M340 50V94M195 72A5 5 0 1 0 205 72A5 5 0 1 0 195 72',
  'M70 60H245V165H70ZM245 95H295L330 130V165H245M260 105H290L312 130H260ZM100 165A18 18 0 1 0 136 165A18 18 0 1 0 100 165M270 165A18 18 0 1 0 306 165A18 18 0 1 0 270 165M95 85H150V140H95ZM150 100H205V140H150Z',
];
function Sheets({ top, rows, action, empty, ids, reload }) {
  return (
    <section className="dz dt1" aria-labelledby="dz-title">
      {top('Тендер ба үнийн санал', 'Ажлын хуудас бүрээс байршил, төсөв, талбайг нь шууд харна.')}
      {empty || (
        <div className="dt1-grid">
          {rows.map((o) => (
            <article key={o.id} className="dt1-sheet">
              <div className="dt1-drawing">
                {o.plan_id ? (
                  <Link href={o.status === 'open' ? '/tenders/' + o.id : '/orders/' + o.id}>
                    <img src={'/api/media/' + o.plan_id} loading="lazy" alt={o.title + ' · План зураг'} />
                  </Link>
                ) : (
                  <svg viewBox="0 0 400 220" aria-hidden="true">
                    <path d={drawings[o.cat] || drawings[0]} />
                  </svg>
                )}
                <span>{workTypes[o.type]}</span>
                {areaOf(o) > 0 && <b>{areaOf(o).toLocaleString('en-US')} м²</b>}
              </div>
              <div className="dt1-title">
                <h2>
                  <Link href={o.status === 'open' ? '/tenders/' + o.id : '/orders/' + o.id}>
                    {o.title} ↗
                  </Link>
                </h2>
                <p>{o.description}</p>
              </div>
              <dl>
                <div className="is-wide">
                  <dt>Байршил</dt>
                  <dd>{o.loc}</dd>
                </div>
                <div>
                  <dt>Төсөв</dt>
                  <dd>{money(o.budget)}</dd>
                </div>
                <div>
                  <dt>1 м²-д ойролцоогоор</dt>
                  <dd>{perMeter(o) != null ? money(perMeter(o)) : '–'}</dd>
                </div>
                <div>
                  <dt>Ангилал</dt>
                  <dd>{shortCats[o.cat]}</dd>
                </div>
                <div>
                  <dt>{o.status === 'open' ? 'Санал хаах' : 'Төлөв'}</dt>
                  <dd>
                    {o.status !== 'open' ? workStatus(o) : o.deadline ? dayName(o.deadline) : 'Хугацаагүй'}
                  </dd>
                </div>
              </dl>
              <div className="dt1-action">
                {action(o)}
                <Watch job={o} ids={ids} reload={reload} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
