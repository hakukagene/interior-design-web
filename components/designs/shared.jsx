'use client';
import { showcaseAssets } from '../showcaseAssets';
import './designs.css';

const photos = ['design', 'construction', 'furniture', 'materials', 'equipment', 'additional'].map(
  (k) => showcaseAssets[k].full,
);
export const shortCats = [
  'Дизайн',
  'Барилга, засвар',
  'Тавилга',
  'Материал',
  'Тоног төхөөрөмж',
  'Нэмэлт үйлчилгээ',
];
export const roleNames = { org: 'Байгууллага', free: 'Бие даасан мэргэжилтэн' };

// A category photo, not a photo of the listing itself. `shift` crops another part, so neighbours differ.
export function Photo({ cat, shift = 0, src }) {
  const a = photos[cat] || photos[0];
  return (
    <img
      src={src || a.src}
      referrerPolicy="no-referrer"
      onError={(e) => {
        if (src && e.currentTarget.getAttribute('src') !== a.src) e.currentTarget.src = a.src;
      }}
      width={a.width}
      height={a.height}
      alt=""
      loading="lazy"
      decoding="async"
      style={{ objectPosition: ['50%', '12%', '88%'][shift % 3] + ' 50%' }}
    />
  );
}
export function Segments({ label, options, value, onChange }) {
  return (
    <div className="dz-segments" role="group" aria-label={label}>
      {options.map(([v, t]) => (
        <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)}>
          {t}
        </button>
      ))}
    </div>
  );
}
export function Pick({ label, all, options, value, onChange }) {
  return (
    <select className="dz-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {options.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
}
export function Search({ label, value, onChange }) {
  return (
    <input
      className="dz-search"
      type="search"
      aria-label={label}
      placeholder={label + '…'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
export function Nothing({ title, children, onReset }) {
  return (
    <div className="dz-empty">
      <h2>{title}</h2>
      <p>{children}</p>
      {onReset && (
        <button type="button" className="btn secondary" onClick={onReset}>
          Шүүлтүүр цэвэрлэх
        </button>
      )}
    </div>
  );
}
