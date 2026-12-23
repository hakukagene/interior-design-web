'use client';
import Link from 'next/link';
import { useState,useEffect } from 'react';
import { categories, kinds, money } from '../../lib/api';
import { maxPrice } from './filters';
import { Photo, Pick, Segments } from './shared';

const kindOptions = [['', 'Бүгд'], ...kinds.map((k) => [k, k])];
const sortOptions = [['low', 'Үнэ өсөхөөр'], ['high', 'Үнэ буурахаар']];
const ranges = [['','50000'],['50000','100000'],['100000','500000'],['500000','']];

function priceLabel(min,max) {
  if (!min) return money(max) + ' хүртэл';
  if (!max) return money(min) + ' ба түүнээс дээш';
  return money(min) + ' – ' + money(max);
}

function Icon({path}) {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={path}/>
  </svg>;
}

function PriceRange({filter,apply,close}) {
  const [editing,edit] = useState('');
  const [min,setMin] = useState(filter.min);
  const [max,setMax] = useState(filter.max);
  const error = !/^\d*$/.test(min)||!/^\d*$/.test(max)?'Үнийг зөвхөн бүхэл төгрөгөөр оруулна уу.':Number(min)>maxPrice || Number(max)>maxPrice
    ? 'Үнэ ' + money(maxPrice) + '-өөс хэтрэхгүй байна.'
    : min && max && Number(min)>Number(max) ? 'Дээд үнэ доод үнээс бага байна.' : '';
  function field(label,value,change) {
    return <label>{label}
      <span><input inputMode="numeric" placeholder="Хязгааргүй"
        onFocus={()=>edit(label)} onBlur={()=>edit('')}
        value={editing!==label&&/^\d+$/.test(value)&&Number(value)<=maxPrice?Number(value).toLocaleString('en-US'):value}
        onChange={e=>change(e.target.value)}
        aria-invalid={!!error} aria-describedby={error?'dm-price-error':undefined}/>₮</span>
    </label>;
  }
  return <form id="dm-price" className="dm-price" onKeyDown={e=>{if(e.key==='Escape')close()}}
    onSubmit={e=>{e.preventDefault();if(!error)apply({min,max})}}>
    <div className="dm-presets">
      {ranges.map(([low,high])=><button type="button" key={low}
        aria-pressed={low===min && high===max}
        onClick={()=>{setMin(low);setMax(high)}}>{priceLabel(low,high)}</button>)}
    </div>
    <div className="dm-fields">
      {field('Доод үнэ',min,setMin)}
      {field('Дээд үнэ',max,setMax)}
      <button className="dm-apply" type="submit" disabled={!!error}>Хэрэглэх</button>
      <button type="button" className="dm-clear" onClick={()=>apply({min:'',max:''})}>Арилгах</button>
    </div>
    {error && <p role="alert" id="dm-price-error">{error}</p>}
  </form>;
}

function MarketSearch({value,onChange,...props}){
  const [draft,setDraft]=useState(value);
  useEffect(()=>setDraft(value),[value]);
  return <input {...props} value={draft} onChange={e=>{setDraft(e.target.value);onChange(e)}}/>;
}
export function MarketFilters({ filter, set, counts, status, locations, mode, sale, savedOnly, recentOnly, switchMode, saved, cart, reset }) {
  const [priceOpen,showPrice] = useState(false);
  const options = [
    ['all', 'Бүх санал'], ['sale', 'Хямдрал'], ['saved', 'Хадгалсан · ' + saved],
    ['recent', 'Сүүлд үзсэн'], ['map', 'Газрын зураг'], ['basket', 'Сагс · ' + cart],
  ];
  const priced = !!(filter.min || filter.max);
  const chips = [
    ['q',filter.q.trim()], ['cat',categories[filter.cat]], ['kind',filter.kind], ['loc',filter.loc],
    ['price',priced && priceLabel(filter.min,filter.max)],
    ['sale',sale&&'Хямдрал'],['saved',savedOnly&&'Хадгалсан'],['recent',recentOnly&&'Сүүлд үзсэн'],
    ['sort',filter.sort&&(filter.sort==='low'?'Үнэ өсөхөөр':'Үнэ буурахаар')],
    ['mode',mode!=='all' && options.find(([v])=>v===mode)[1]],
  ].filter(([,label])=>label);
  function remove(key) {
    if (key==='mode') switchMode(mode);
    else if(key==='price'){set({min:'',max:''});showPrice(false)}
    else set(key,'');
  }
  return (
    <>
      <div className="dz-top">
        <h1 id="dz-title">Зах зээл</h1>
        {mode!=='basket' && <div className="dm-search">
          <Icon path="M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0"/>
          <MarketSearch type="search" maxLength={100} aria-label="Үйлчилгээ, бүтээгдэхүүн, гүйцэтгэгч хайх"
            placeholder="Зар, үйлчилгээ, гүйцэтгэгч хайх…" value={filter.q} onChange={e=>set('q',e.target.value)}/>
        </div>}
        <details className="dz-tools" onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.open=false}}
          onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}>
          <summary aria-label="Сагс ба зах зээлийн цэс">
            <Icon path="M5 7h14l1 14H4L5 7Zm4 2V6a3 3 0 0 1 6 0v3"/> Сагс {cart>0 && <b>{cart}</b>}
            <Icon path="m6 9 6 6 6-6"/>
          </summary>
          <div>
            {options.map(([value,label])=><button key={value} aria-pressed={value==='sale'?sale:value==='saved'?savedOnly:value==='recent'?recentOnly:value==='all'?mode==='all'&&!sale&&!savedOnly&&!recentOnly:value===mode}
              onClick={e=>{e.currentTarget.closest('details').open=false;showPrice(false);switchMode(value)}}>{label}</button>)}
            <Link href="/compare?mode=listings">Харьцуулах</Link>
          </div>
        </details>
      </div>
      {mode==='basket' ? <button className="link" onClick={()=>switchMode('all')}>← Бүх санал</button> : <>
        <div className="dm1-strip" role="group" aria-label="Ангилал">
          {categories.map((c,i)=>{
            const active=filter.cat===String(i);
            return <button type="button" key={i} aria-pressed={active} onClick={()=>set('cat',active?'':String(i))}>
              <Photo cat={i}/><span><b>{c}</b><small>{counts[i] ?? 0} санал</small></span>
            </button>;
          })}
        </div>
        <section className="dm-filters" aria-label="Шүүлтүүр">
          <div className="dm-row">
            <Segments label="Төрөл" options={kindOptions} value={filter.kind} onChange={v=>set('kind',v)}/>
            <div className="dm-choices">
              <div className="dm-location">
                <Icon path="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0"/>
                <Pick label="Байршил" all="Бүх байршил" options={locations.map(l=>[l,l])} value={filter.loc} onChange={v=>set('loc',v)}/>
              </div>
              <button type="button" className="dm-toggle" aria-controls="dm-price" aria-expanded={priceOpen}
                data-filtered={priced} onClick={()=>showPrice(!priceOpen)}>
                <Icon path="M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0"/>
                Үнэ <Icon path={priceOpen?'m6 15 6-6 6 6':'m6 9 6 6 6-6'}/>
              </button>
              <button type="button" className="dm-toggle" aria-pressed={sale}
                onClick={()=>switchMode('sale')}>
                <Icon path="M5 19 19 5M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m10 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0"/>
                Хямдрал
              </button>
            </div>
          </div>
          {priceOpen && <PriceRange filter={filter} close={()=>showPrice(false)}
            apply={bounds=>{set(bounds);showPrice(false)}}/>}
          {chips.length>0 && <div className="dm-chips">
            {chips.map(([key,label])=><button key={key} onClick={()=>remove(key)} aria-label={label+' арилгах'}>
              {label} <span aria-hidden="true">×</span></button>)}
            <button className="dm-clear" onClick={()=>{showPrice(false);reset()}}>Бүгдийг цэвэрлэх</button>
          </div>}
        </section>
        <div className="dm-results">
          <strong role="status">{status}</strong>
          <Pick label="Эрэмбэ" all="Шинэ нь эхэнд" options={sortOptions} value={filter.sort} onChange={v=>set('sort',v)}/>
        </div>
      </>}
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
              <span>{i.kind}{i.details?.sampleKey?' · Жишээ зар':''}</span>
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
