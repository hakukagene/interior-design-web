'use client';
import { MarketMap } from '../Shop';
import { useRouter } from 'next/navigation';
import { useData } from '../Member';
import { useState } from 'react';
import Link from 'next/link';
import { categories, money } from '../../lib/api';
import { ButtonLink } from '../UI';
import { Nothing, Photo, Pick, Search, Segments, roleNames, shortCats } from './shared';

const blank = {
  q: '',
  cat: '',
  role: '',
  loc: '',
  verified: false,
  day: '',
  availability: '',
  sort: '',
  map: false,
  following: false,
};
const roleOptions = [
  ['', 'Бүгд'],
  ['org', 'Байгууллага'],
  ['free', 'Бие даасан мэргэжилтэн'],
];

const availability = { available: 'Ажил авах боломжтой', busy: 'Одоогоор завгүй' };
const initials = (p) => p.name.trim().slice(0, 2).toUpperCase();
const facts = (p) =>
  [
    p.experience_years != null && p.experience_years + ' жилийн туршлага',
    p.portfolio_count > 0 && p.portfolio_count + ' хийсэн ажил',
    p.verified && 'Баталгаажсан',
    p.rating && '★ ' + p.rating,
    p.completed > 0 && p.completed + ' дууссан төсөл',
    availability[p.availability],
  ]
    .filter(Boolean)
    .join(' · ');
const Offers = ({ offers }) => (
  <ul className="dp-offers">
    {offers.map((i) => (
      <li key={i.id}>
        <Link href={'/services/' + i.id}>{i.title}</Link>
        <span>
          <b>{money(i.price)}</b> {i.unit}
        </span>
      </li>
    ))}
  </ul>
);

export default function Providers({ providers, user }) {
  const [filter, setFilter] = useState(blank);
  const set = (k, v) => setFilter((f) => ({ ...f, [k]: v }));
  const [follows] = useData(user ? '/following' : null);
  const offersOf = (p) => p.offers || [];
  const q = filter.q.trim().toLowerCase();
  const rows = providers
    .filter(
      (p) =>
        (!filter.verified || p.verified) &&
        (!filter.day || (p.studio?.dates?.includes(filter.day) && !p.busy?.includes(filter.day))) &&
        (!filter.following || follows?.includes(p.id)) &&
        (!filter.availability || p.availability === filter.availability) &&
        (!q ||
          [
            p.name,
            p.bio,
            p.studio?.regions,
            ...p.categories.map((c) => categories[c]),
            ...offersOf(p).map((i) => i.title),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q)) &&
        (!filter.cat || p.categories.some((c) => String(c) === filter.cat)) &&
        (!filter.role || p.role === filter.role) &&
        (!filter.loc || p.locations.includes(filter.loc)),
    )
    .sort(
      (a, b) =>
        (filter.sort === 'rating'
          ? Number(b.rating) - Number(a.rating)
          : filter.sort === 'years'
            ? (b.experience_years || 0) - (a.experience_years || 0)
            : filter.sort === 'price'
              ? (a.min_price ?? Infinity) - (b.min_price ?? Infinity)
              : 0) ||
        Number(!!b.sponsor) - Number(!!a.sponsor) ||
        Number(!!b.premium) - Number(!!a.premium) ||
        b.listing_count - a.listing_count,
    );
  const locations = [...new Set(providers.flatMap((p) => p.locations))]
    .sort((a, b) => a.localeCompare(b, 'mn'))
    .map((l) => [l, l]);
  const empty = !rows.length && (
    <Nothing title="Гүйцэтгэгч олдсонгүй" onReset={() => setFilter(blank)}>
      Шүүлтүүрээ өөрчлөөд үзээрэй.
    </Nothing>
  );
  return (
    <Studios
      {...{
        filter,
        set,
        rows,
        locations,
        empty,
        offersOf,
        follows,
        canRequest: !user || user.role === 'customer',
      }}
    />
  );
}

// 1. One large panel per provider, fronted by photos of what they do. Profiles without offers sit in a compact list below.
function Studios({ filter, set, rows, locations, empty, offersOf, follows, canRequest }) {
  const router = useRouter();
  const [zone, setZone] = useState(null);
  const active = rows.filter(
      (p) =>
        (p.listing_count > 0 || p.gallery?.length) &&
        (!filter.map || (p.point && (!zone || zone.includes(p.id)))),
    ),
    quiet = rows.filter((p) => !p.listing_count && !p.gallery?.length && !filter.map);
  return (
    <section className="dz dp1" aria-labelledby="dz-title">
      <div className="dz-top">
        <h1 id="dz-title">Гүйцэтгэгчид</h1>
        <Search label="Нэр, хийдэг ажлаар хайх" value={filter.q} onChange={(v) => set('q', v)} />
      </div>
      <div className="dz-bar">
        <Segments
          label="Төрөл"
          options={roleOptions}
          value={filter.role}
          onChange={(v) => set('role', v)}
        />
        <div className="dz-count">
          <span role="status">{rows.length} гүйцэтгэгч</span>
          <details className="dz-tools">
            <summary
              aria-label="Нэмэлт шүүлтүүр"
              title="Нэмэлт шүүлтүүр"
              data-active={!!(filter.day || filter.availability || filter.verified)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 7h11m4 0h3M3 17h3m4 0h11" />
                <circle cx="16" cy="7" r="2" />
                <circle cx="8" cy="17" r="2" />
              </svg>
            </summary>
            <div>
              <label>
                <input
                  type="checkbox"
                  checked={filter.verified}
                  onChange={(e) => set('verified', e.target.checked)}
                />{' '}
                Баталгаажсан
              </label>
              <label>
                Сул өдөр
                <input
                  className="dz-select"
                  type="date"
                  value={filter.day}
                  onChange={(e) => set('day', e.target.value)}
                />
              </label>
              <Pick
                label="Ажил авах төлөв"
                all="Бүх төлөв"
                options={Object.entries(availability)}
                value={filter.availability}
                onChange={(v) => set('availability', v)}
              />
              {follows && (
                <label>
                  <input
                    type="checkbox"
                    checked={filter.following}
                    onChange={(e) => set('following', e.target.checked)}
                  />{' '}
                  Дагаж байгаа
                </label>
              )}
              <button type="button" onClick={() => setFilter(blank)}>
                Шүүлтүүр цэвэрлэх
              </button>
              <Link href="/compare">Гүйцэтгэгч харьцуулах</Link>
            </div>
          </details>
        </div>
        <button
          className="btn secondary small"
          aria-pressed={filter.map}
          onClick={() => {
            set('map', !filter.map);
            setZone(null);
          }}
        >
          Газрын зураг
        </button>
        <Pick
          label="Эрэмбэ"
          all="Эрэмбэлэх"
          options={[
            ['rating', 'Үнэлгээ'],
            ['years', 'Туршлага'],
            ['price', 'Үнэ өсөхөөр'],
          ]}
          value={filter.sort}
          onChange={(v) => set('sort', v)}
        />
        <Pick
          label="Чиглэл"
          all="Бүх чиглэл"
          options={categories.map((c, i) => [String(i), c])}
          value={filter.cat}
          onChange={(v) => set('cat', v)}
        />
        <Pick
          label="Байршил"
          all="Бүх байршил"
          options={locations}
          value={filter.loc}
          onChange={(v) => set('loc', v)}
        />
      </div>
      {filter.map && (
        <>
          <MarketMap
            items={rows
              .filter((p) => p.point)
              .map((p) => ({ id: p.id, title: p.name, loc: p.location, details: p.point }))}
            onOpen={(p) => router.push('/providers/' + p.id)}
            onArea={setZone}
          />
          {zone && (
            <button className="link" onClick={() => setZone(null)}>
              Бүсийн шүүлт арилгах
            </button>
          )}
        </>
      )}
      {empty}
      {active.map((p) => (
        <article className="dp1-studio" key={p.id}>
          <div className="dp1-photos">
            {p.gallery?.length
              ? p.gallery.map((src, i) => (
                  <figure key={src}>
                    <Photo cat={p.categories[0]} src={src} />
                    {i === 0 && <figcaption>Хийсэн ажил</figcaption>}
                  </figure>
                ))
              : p.categories.slice(0, 5).map((c) => (
                  <figure key={c}>
                    <Photo cat={c} />
                    <figcaption>{shortCats[c]}</figcaption>
                  </figure>
                ))}
          </div>
          <div className="dp1-text">
            <p className="dz-muted">
              {p.premium ? 'Premium байгууллага' : roleNames[p.role]} · {p.locations.join(', ')}
            </p>
            <h2>
              <Link href={'/providers/' + p.id}>{p.name}</Link>
            </h2>
            {p.sponsor && <p className="tag">{p.promoted_title || 'Онцлох портфолио'} · Сурталчилгаа</p>}
            {facts(p) && <p>{facts(p)}</p>}
            {p.bio && <p className="dp1-bio">{p.bio}</p>}
            <Offers offers={offersOf(p).slice(0, 3)} />
            <div className="dz-actions">
              <ButtonLink href={'/providers/' + p.id}>Профайл үзэх</ButtonLink>
              {canRequest && (
                <ButtonLink href={'/orders/new?provider=' + p.id} secondary>
                  Ажлын хүсэлт илгээх
                </ButtonLink>
              )}
            </div>
          </div>
        </article>
      ))}
      {quiet.length > 0 && (
        <section className="dp1-quiet">
          <h2>Одоогоор санал нийтлээгүй</h2>
          <ul>
            {quiet.map((p) => (
              <li key={p.id}>
                <Link href={'/providers/' + p.id}>
                  <span className="dp-mark" aria-hidden="true">
                    {initials(p)}
                  </span>
                  <span>
                    <b>{p.name}</b>
                    <small>{roleNames[p.role]}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
