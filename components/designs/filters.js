import { categories, kinds } from '../../lib/api';

export function readFilters(query = {}) {
  return {
    q: query.q || '', min:query.min||'',max:query.max||'',
    cat: categories[query.cat] && /^\d$/.test(query.cat) ? query.cat : '',
    kind: kinds.includes(query.kind) ? query.kind : '',
    loc: query.loc || '',
    sort: ['low', 'high'].includes(query.sort) ? query.sort : '',
  };
}

// Local views (basket, saved, recent and map) use the same category strip.
export function filterListings(items, filter) {
  const counts = categories.map(() => 0);
  const words = filter.q.trim().toLowerCase().split(/\s+/);
  const rows = items.filter((i) => {
    if ((filter.kind && filter.kind !== i.kind) || (filter.loc && filter.loc !== i.loc)) return false;
    if((filter.min&&i.price<Number(filter.min))||(filter.max&&i.price>Number(filter.max)))return false;
    const text = [i.title, i.provider, i.description, categories[i.cat], i.loc].join(' ').toLowerCase();
    if (!words.every((word) => text.includes(word))) return false;
    counts[i.cat]++;
    return !filter.cat || String(i.cat) === filter.cat;
  });
  if (filter.sort) rows.sort((a, b) => (filter.sort === 'low' ? a.price - b.price : b.price - a.price));
  return {
    rows,
    counts,
    locations: [...new Set(items.map((i) => i.loc).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'mn')),
  };
}
