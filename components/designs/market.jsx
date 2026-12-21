'use client';
import Link from 'next/link';
import { categories, kinds, money } from '../../lib/api';
import { Photo, Pick, Search, Segments } from './shared';

const kindOptions = [['', 'Бүгд'], ...kinds.map((k) => [k, k])];
const sortOptions = [
  ['low', 'Үнэ өсөхөөр'],
  ['high', 'Үнэ буурахаар'],
];

export function MarketFilters({ filter, set, counts, status, locations, mode, switchMode, saved, cart }) {
  const options = [
    ['all', 'Бүх санал'],
    ['sale', 'Хямдрал'],
    ['saved', 'Хадгалсан · ' + saved],
    ['recent', 'Сүүлд үзсэн'],
    ['map', 'Газрын зураг'],
    ['basket', 'Сагс · ' + cart],
  ];
  return (
    <>
      <div className="dz-top">
        <h1 id="dz-title">Зах зээл</h1>
        <Search
          label="Үйлчилгээ, бүтээгдэхүүн, гүйцэтгэгч хайх"
          value={filter.q}
          onChange={(v) => set('q', v)}
        />
      </div>
      <div className="dm1-strip" role="group" aria-label="Ангилал">
        {categories.map((c, i) => {
          const active = filter.cat === String(i);
          return (
            <button
              type="button"
              key={i}
              aria-pressed={active}
              onClick={() => set('cat', active ? '' : String(i))}
            >
              <Photo cat={i} />
              <span>
                <b>{c}</b>
                <small>{counts[i] ?? 0} санал</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="dz-bar">
        <Segments
          label="Төрөл"
          options={kindOptions}
          value={filter.kind}
          onChange={(v) => set('kind', v)}
        />
        <div className="dz-count">
          <span role="status">{status}</span>
          <details className="dz-tools">
            <summary aria-label="Сагс ба зах зээлийн цэс" title="Сагс, хадгалсан зар, газрын зураг">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 7h14l1 14H4L5 7Zm4 2V6a3 3 0 0 1 6 0v3" />
              </svg>
              {cart > 0 && <b>{cart}</b>}
            </summary>
            <div>
              {options.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={value === mode}
                  onClick={(e) => {
                    e.currentTarget.closest('details').open = false;
                    switchMode(value);
                  }}
                >
                  {label}
                </button>
              ))}
              <Link href="/compare?mode=listings">Харьцуулах</Link>
            </div>
          </details>
          {mode !== 'all' && (
            <button className="link" onClick={() => switchMode('all')}>
              {options.find(([v]) => v === mode)[1]} ×
            </button>
          )}
        </div>
        <details className="dz-tools price-range">
          <summary>Үнэ{filter.min || filter.max ? ' •' : ' ▾'}</summary>
          <div>
            {[
              ['min', 'Доод үнэ'],
              ['max', 'Дээд үнэ'],
            ].map(([k, label]) => (
              <label key={k}>
                {label} (₮)
                <input
                  type="number"
                  min="0"
                  max="2000000000"
                  value={filter[k]}
                  onChange={(e) => set(k, e.target.value)}
                />
              </label>
            ))}
            <button
              onClick={() => {
                set('min', '');
                set('max', '');
              }}
            >
              Арилгах
            </button>
          </div>
        </details>
        <Pick
          label="Байршил"
          all="Бүх байршил"
          options={locations.map((l) => [l, l])}
          value={filter.loc}
          onChange={(v) => set('loc', v)}
        />
        <Pick
          label="Эрэмбэ"
          all="Шинэ нь эхэнд"
          options={sortOptions}
          value={filter.sort}
          onChange={(v) => set('sort', v)}
        />
      </div>
    </>
  );
}

export function Listings({ rows, open }) {
  const seen = {};
  return (
    <div className="dm1-grid">
      {rows.map((i) => {
        const shift = (seen[i.cat] = (seen[i.cat] ?? -1) + 1);
        const src = i.details?.images?.[0];
        return (
          <article key={i.id}>
            <div className="dm1-photo">
              <Photo cat={i.cat} shift={shift} src={src} />
              <span>{i.kind}</span>
              {(i.sponsored || i.featured) && (
                <span className="dm1-ad">{i.sponsored ? 'Сурталчилгаа' : 'Онцлох зар'}</span>
              )}
            </div>
            <h2>
              <Link
                href={'/services/' + i.id}
                onClick={(e) => {
                  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  open(i);
                }}
              >
                {i.title}
              </Link>
            </h2>
            <p className="dz-price">
              {i.details?.original && <del>{money(i.details.original)} </del>}
              <b>{money(i.price)}</b> {i.unit} {i.details?.stock === 0 && ' · Дууссан'}
            </p>
            <p className="dz-muted">
              {i.provider} · {i.loc}
            </p>
          </article>
        );
      })}
    </div>
  );
}
