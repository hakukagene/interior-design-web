'use client';
import { api } from '../lib/api';
import { useCart } from './Checkout';
import { Photo } from './designs/shared';
import { Favorite, useData } from './Member';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useShop, Basket, Choices, Gallery, MarketMap } from './Shop';
import { categories, money } from '../lib/api';
import { Heading, ButtonLink, Cards } from './UI';
import { readFilters, filterListings } from './designs/filters';
import { MarketFilters, Listings } from './designs/market';
import { Nothing } from './designs/shared';

function ListingDialog({ item, onClose, items }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="listing-dialog"
      aria-label={item.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && e.detail < 2) onClose();
      }}
    >
      <div className="modal">
        <button type="button" className="close" aria-label="Хаах" onClick={onClose}>
          ×
        </button>
        <ListingDetail item={item} items={items} />
      </div>
    </dialog>
  );
}

export function useListingDialog(query, items) {
  // The open listing lives in the address (?item=…), so the browser's back button closes it and the link can be shared.
  const opened = useRef(false);
  const [linked, setLinked] = useState(null);
  const found = items.find((i) => i.id === query.item);
  useEffect(() => {
    if (!query.item || found) return;
    const ctrl = new AbortController();
    api('/listings/' + encodeURIComponent(query.item), { signal: ctrl.signal })
      .then(setLinked)
      .catch(() => {});
    return () => ctrl.abort();
  }, [query.item, found]);
  const openItem = found || (query.item && linked?.id === query.item ? linked : null);
  const itemUrl = (id) => {
    const p = new URLSearchParams(window.location.search);
    if (id) p.set('item', id);
    else p.delete('item');
    return window.location.pathname + (p.size ? '?' + p : '');
  };
  const open = (item) => {
    opened.current = true;
    window.history.pushState(null, '', itemUrl(item.id));
  };
  const close = () => {
    if (opened.current) {
      opened.current = false;
      window.history.back();
    } else window.history.replaceState(null, '', itemUrl());
  };
  return {
    open,
    dialog: openItem && <ListingDialog items={items} key={openItem.id} item={openItem} onClose={close} />,
  };
}

export function Marketplace({ items: initial, query, loading = false, loadError = false }) {
  const { saved, recent } = useShop();
  const { cart } = useCart();
  const [mode, modeSet] = useState(query.basket ? 'basket' : 'all');
  const [area, areaSet] = useState(null);
  const [limit, setLimit] = useState(15);
  const [filter, setFilter] = useState(() => readFilters(query));
  const [page, setPage] = useState(null),
    [issue, problem] = useState(''),
    [busy, wait] = useState(false);
  const remote = initial.length >= 48;
  const params = new URLSearchParams({
    search: filter.q,
    cat: filter.cat,
    kind: filter.kind,
    loc: filter.loc,
    sort: filter.sort,
    min: filter.min,
    max: filter.max,
  }).toString();
  const source = mode === 'all' ? params : 'collection';
  const request = useRef(null);
  useEffect(() => {
    const ctrl = new AbortController();
    request.current = ctrl;
    setPage(null);
    problem('');
    wait(false);
    if (!remote) return;
    async function load() {
      wait(true);
      const options = { signal: ctrl.signal };
      if (source === 'collection') {
        const rows = initial.slice();
        while (rows.length % 48 === 0) {
          const next = await api('/listings?offset=' + rows.length, options);
          if (!next.length) break;
          rows.push(...next);
        }
        if (!ctrl.signal.aborted) setPage({ rows });
      } else {
        const result = await api('/listings?summary=1&' + source, options);
        if (!ctrl.signal.aborted) setPage(result);
      }
    }
    const timer = setTimeout(
      () =>
        load()
          .catch((e) => {
            if (!ctrl.signal.aborted) problem(e.message);
          })
          .finally(() => {
            if (!ctrl.signal.aborted) wait(false);
          }),
      180,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [source, initial, remote]);
  const items = page?.rows || initial;
  const { open, dialog } = useListingDialog(query, items);
  const set = (k, v) => {
    setFilter((f) => ({ ...f, [k]: v }));
    areaSet(null);
    setLimit(15);
  };
  const switchMode = (value) => {
    modeSet(value);
    areaSet(null);
    setLimit(15);
  };
  const subset =
    mode === 'saved'
      ? items.filter((i) => saved.includes(i.id))
      : mode === 'sale'
        ? items.filter((i) => i.details?.original)
        : mode === 'recent'
          ? recent.map((id) => items.find((i) => i.id === id)).filter(Boolean)
          : items;
  const { rows, counts, locations, total } =
    remote && mode === 'all' && page?.counts ? page : filterListings(subset, filter);
  const result = mode === 'map' && area ? rows.filter((i) => area.includes(i.id)) : rows;
  const size = total ?? result.length;
  const pending = loading || (remote && !page && !issue);
  const status = loadError || issue ? 'Ачаалж чадсангүй' : pending ? 'Уншиж байна…' : size + ' санал';
  async function more() {
    const signal = request.current.signal;
    if (limit >= result.length && result.length < size) {
      wait(true);
      problem('');
      try {
        const batch = await api('/listings?' + params + '&offset=' + items.length, { signal });
        if (signal.aborted) return;
        setPage({
          ...page,
          rows: [...items, ...batch],
          total: batch.length < 48 ? items.length + batch.length : size,
        });
      } catch (e) {
        if (!signal.aborted) problem(e.message);
        return;
      } finally {
        if (!signal.aborted) wait(false);
      }
    }
    setLimit((n) => n + 15);
  }
  return (
    <>
      <section className="dz dm1" aria-labelledby="dz-title">
        <MarketFilters
          {...{ filter, set, counts, status, locations, mode, switchMode }}
          saved={saved.length}
          cart={cart.length}
        />
        {loadError || issue ? (
          <Nothing title="Саналуудыг ачаалж чадсангүй">
            {issue || 'Холболтоо шалгаад дахин оролдоно уу.'}
          </Nothing>
        ) : pending ? (
          <p>{status}</p>
        ) : mode === 'basket' ? (
          <Basket cart={cart} items={items} />
        ) : (
          <>
            {mode === 'map' && (
              <>
                <MarketMap items={rows} onArea={areaSet} onOpen={open} />
                {area && (
                  <button className="link" onClick={() => areaSet(null)}>
                    Бүсийн шүүлт арилгах
                  </button>
                )}
              </>
            )}
            {size ? (
              <Listings rows={result.slice(0, limit)} open={open} />
            ) : (
              <Nothing
                title="Тохирох санал олдсонгүй"
                onReset={() => {
                  setFilter(readFilters());
                  switchMode('all');
                }}
              >
                Шүүлтүүрээ өөрчлөөд үзээрэй.
              </Nothing>
            )}
            {size > Math.min(limit, result.length) && (
              <div className="load-more">
                <button className="btn secondary" disabled={busy} onClick={more}>
                  Цааш үзэх
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {dialog}
    </>
  );
}
export function ListingDetail({ item, items = [] }) {
  const [extra] = useData('/products/' + item.id);
  const similar = extra?.similar || items.filter((i) => i.cat === item.cat && i.id !== item.id).slice(0, 3);
  return (
    <>
      <Favorite kind="product" item={item.id} />
      <Heading title={item.title} sub={categories[item.cat]} />
      <div className="grid2 store-product">
        <Gallery item={item}>
          <div className="card detail-art">
            <Photo cat={item.cat} />
          </div>
        </Gallery>
        <div className="panel" style={{ marginTop: 0 }}>
          <span className="tag">{item.kind}</span>
          <h2>
            {money(item.price)} {item.unit}
          </h2>
          <p>{item.description}</p>
          <p>
            {item.provider} · {item.loc}
          </p>
          <Choices item={item} />
          <div className="actions">
            <ButtonLink href={'/providers/' + item.owner_id} secondary>
              Гүйцэтгэгчийн профайл
            </ButtonLink>
          </div>
        </div>
      </div>
      {item.kind === 'Бүтээгдэхүүн' && extra && (
        <section className="store-reviews">
          <h3>Худалдан авагчдын үнэлгээ · {extra.reviews.length}</h3>
          {extra.reviews.map((r, i) => (
            <article key={i}>
              <b>
                ★ {r.stars} · {r.name}
              </b>
              <p>{r.body}</p>
            </article>
          ))}
          {!extra.reviews.length && <p>Энэ бараанд хараахан үнэлгээ өгөөгүй байна.</p>}
        </section>
      )}
      {similar.length > 0 && (
        <section>
          <h3>Төстэй саналууд</h3>
          <Cards items={similar} />
        </section>
      )}
    </>
  );
}
