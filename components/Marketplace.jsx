'use client';
import { api } from '../lib/api';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useShop, Basket, Choices, Gallery, MarketMap, mapRows, parseCenter } from './Shop';
import { categories, money } from '../lib/api';
import { Art, Heading, ButtonLink, Cards } from './UI';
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
  const [missing, setMissing]=useState(null);
  const [linked, setLinked] = useState(null);
  const found = items.find((i) => i.id === query.item);
  useEffect(() => {
    if (!query.item || found) return;
    const ctrl = new AbortController();
    api('/listings/' + encodeURIComponent(query.item), { signal: ctrl.signal })
      .then(setLinked)
      .catch(e=>{if(!ctrl.signal.aborted)setMissing({id:query.item,message:e.status===404?'Зар олдсонгүй эсвэл идэвхгүй болсон.':'Зарыг нээж чадсангүй. Дахин оролдоно уу.'})});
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
    dialog: !openItem&&query.item&&missing?.id===query.item?<div role="alert" className="work-guide-note">{missing.message} <button className="link" onClick={close}>Жагсаалт руу буцах</button></div>:openItem && <ListingDialog items={items} key={openItem.id} item={openItem} onClose={close} />,
  };
}

export function Marketplace({ items: initial, query, loading = false, loadError = false }) {
  const { saved, cart, recent, failed, reloadSaved, loadingSaved } = useShop();
  const mode=query.basket?'basket':query.view==='map'?'map':'all';
  const sale=query.sale==='1',savedOnly=query.saved==='1',recentOnly=query.recent==='1';

  const center=mode==='map'?parseCenter(query.center):null;
  const area=mode==='map'?parseCenter(query.region):null;
  const [retry,refresh]=useState(0);
  const [limit, setLimit] = useState(15);
  const filter=readFilters(query);
  function patch(values){
    const params=new URLSearchParams(window.location.search);
    for(const [k,v] of Object.entries(values))v?params.set(k,v):params.delete(k);
    window.history.replaceState(null,'',window.location.pathname+(params.size?'?'+params:''));

    setLimit(15);
  }
  const set=(key,value)=>patch(typeof key==='string'?{[key]:value}:key);
  const views={center:'',region:'',basket:'',view:'',sale:'',saved:'',recent:''};
  function switchMode(value){
    if(value==='all')patch(views);
    else if(value==='map')patch({basket:'',center:'',region:'',view:mode==='map'?'':'map'});
    else if(value==='basket')patch({basket:'1'});
    else patch({basket:'',[value]:query[value]==='1'?'':'1'});
  }
  function reset(){patch({...views,...readFilters()})}
  const [page, setPage] = useState(null),
    [issue, problem] = useState(''),
    [busy, wait] = useState(false);
  const remote = initial.length >= 48;
  const params = new URLSearchParams({
    sale:sale?'1':'',
    search: filter.q,
    cat: filter.cat,
    kind: filter.kind,
    loc: filter.loc,
    sort: filter.sort,
    min: filter.min,
    max: filter.max,
  }).toString();
  const wanted=mode==='basket'?cart.map(x=>x.id):recentOnly?recent.filter(id=>!savedOnly||saved.includes(id)):savedOnly?saved:null;
  const source=JSON.stringify({ids:wanted,mode,params,area});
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
      const {ids,mode,params,area}=JSON.parse(source);
      if(ids){
        const rows=[],unique=[...new Set(ids)];
        for(let n=0;n<unique.length;n+=192){
          const parts=await Promise.all([unique.slice(n,n+96),unique.slice(n+96,n+192)].filter(a=>a.length).map(a=>api('/listings?limit=96&ids='+a.join(','),options)));
          rows.push(...parts.flat());
        }
        if(!ctrl.signal.aborted)setPage({rows});
        return;
      }
      const points=mode==='map'?await api('/listings?points=1&'+params,options):null;
      if(points&&area){
        const sort=new URLSearchParams(params).get('sort');
        const local=mapRows(points,area).sort((a,b)=>sort?(sort==='low'?1:-1)*(a.i.price-b.i.price):a.distance-b.distance).map(p=>p.i.id);
        const rows=local.length?await api('/listings?ids='+local.slice(0,48).join(','),options):[];
        if(!ctrl.signal.aborted)setPage({rows,points,remaining:local.slice(48)});
        return;
      }
      const result=await api('/listings?summary=1&'+params,options);
      if(!ctrl.signal.aborted)setPage({...result,points});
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
  }, [source, initial, remote,retry]);
  const items = page?.rows || initial;
  const { open, dialog } = useListingDialog(query, items);
  const ordered=recentOnly?recent.map(id=>items.find(i=>i.id===id)).filter(Boolean):items;
  const subset=ordered.filter(i=>(!savedOnly||saved.includes(i.id))&&(!sale||i.details?.original));
  const { rows, counts, locations, total } =
    remote && page?.counts ? page : filterListings(subset, filter);
  const result=area?mapRows(rows,area).sort((a,b)=>filter.sort?0:a.distance-b.distance).map(p=>p.i):rows;
  const size = total ?? (result.length+(page?.remaining?.length||0));
  const pending = loading || (remote && !page && !issue);
  const status = savedOnly&&failed?'Уншиж чадсангүй':savedOnly&&loadingSaved?'Уншиж байна…':loadError || issue ? 'Ачаалж чадсангүй' : pending ? 'Уншиж байна…' : size + ' санал';
  async function more() {
    const signal = request.current.signal;
    if (limit >= result.length && result.length < size) {
      wait(true);
      problem('');
      try {
        const batch = await api(page.remaining?'/listings?ids='+page.remaining.slice(0,48).join(','):'/listings?' + params + '&offset=' + items.length, { signal });
        if (signal.aborted) return;
        setPage({
          ...page,
          rows: [...items, ...batch],
          remaining:page.remaining?.slice(48),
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
        {dialog}
        <MarketFilters
          {...{ filter, set, counts, status, locations, mode, sale, savedOnly, recentOnly, switchMode, reset }}
          saved={saved.length}
          cart={cart.length}
        />
        {savedOnly&&failed?<div className="dz-empty" role="alert"><h2>Хадгалсан заруудыг уншиж чадсангүй</h2><button className="btn secondary" onClick={reloadSaved}>Дахин оролдох</button></div>:savedOnly&&loadingSaved?<p>{status}</p>:loadError || issue ? (
          <Nothing title="Саналуудыг ачаалж чадсангүй">
            {issue || 'Холболтоо шалгаад дахин оролдоно уу.'}{issue&&<button className="link" onClick={()=>refresh(n=>n+1)}>Дахин оролдох</button>}
          </Nothing>
        ) : pending ? (
          <p>{status}</p>
        ) : mode === 'basket' ? (
          <Basket cart={cart} items={items} />
        ) : (
          <>
            {mode === 'map' && (
              <>
                <MarketMap key={params} items={page?.points||rows} center={center} onCenter={center=>patch({center:center.join(',')})} onList={()=>switchMode("map")} onArea={point=>patch({region:point.join(','),center:point.join(',')})} onOpen={open} />
                {area && (
                  <button className="link" onClick={()=>patch({region:''})}>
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
                onReset={reset}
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

    </>
  );
}
export function ListingDetail({ item, items = [] }) {
  return (
    <>
      <Heading title={item.title} sub={categories[item.cat]} />
      <div className="grid2">
        <Gallery item={item}>
          <div className="card detail-art">
            <Art cat={item.cat} />
          </div>
        </Gallery>
        <div className="panel" style={{ marginTop: 0 }}>
          <span className="tag">{item.kind}</span>
          {item.details?.sampleKey && <span className="tag">Жишээ зар</span>}
          <h2>
            {money(item.price)} {item.unit}
          </h2>
          <p>{item.description}</p>
          <p>{item.loc}</p>
          <Choices item={item} />
          <div className="actions">
            <ButtonLink href={'/providers/' + item.owner_id} secondary>
              Гүйцэтгэгчийн профайл
            </ButtonLink>
          </div>
        </div>
      </div>
      {items.some((i) => i.cat === item.cat && i.id !== item.id) && (
        <section>
          <h3>Төстэй саналууд</h3>
          <Cards items={items.filter((i) => i.cat === item.cat && i.id !== item.id).slice(0, 3)} />
        </section>
      )}
    </>
  );
}
