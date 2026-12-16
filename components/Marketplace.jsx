'use client';
import {useLayoutEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {showcaseAssets} from './showcaseAssets';
import {categories,kinds,money,types} from '../lib/api';
import {Art,Heading,ButtonLink,Cards,OrderList,Empty} from './UI';
const initialFilters=(query={})=>({q:query.q||'',cat:query.cat||'',kind:'',loc:'',sort:''});

function MarketBanner({asset,label,title,description,href,cta}){
 return <Link href={href} className="market-banner">
   <img src={asset.src} width={asset.width} height={asset.height} alt="" loading="lazy" decoding="async"/>
   <div className="market-banner-copy">
     <span className="market-banner-label">{label}</span>
     <h3>{title}</h3><p>{description}</p>
     <span className="market-banner-cta">{cta} <span aria-hidden="true">→</span></span>
   </div>
 </Link>;
}
export function MarketPromotions(){
 return <aside className="market-promotions" aria-labelledby="market-promotions-title">
   <div className="market-side-heading"><h2 id="market-promotions-title">Зар, баннер</h2><span>Санал болгох</span></div>
   <MarketBanner asset={showcaseAssets.home.full} label="ПЛАТФОРМЫН САНАЛ" title="Төслөө эндээс эхлүүл" description="Гүйцэтгэгчдээс үнийн санал аваарай." href="/rfq/new" cta="Үнийн санал авах"/>
   <MarketBanner asset={showcaseAssets.furniture.full} label="ОНЦЛОХ АНГИЛАЛ" title="Танд тохирсон тавилга" description="Захиалгат тавилгын саналуудтай танилцаарай." href="/marketplace?cat=2" cta="Тавилга үзэх"/>
   <div className="market-ad-slot" aria-label="Зар сурталчилгааны нөөц байрлал"><svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="4"/><circle cx="22" cy="11" r="2"/><path d="m4 22 8-8 7 7 4-4 6 6"/></svg><strong>Зар байрлуулах хэсэг</strong><span>Зурагт баннер · 4:5</span></div>
 </aside>;
}

// A listing shown over the marketplace. Clicking the backdrop closes it, except as the second half of a
// double-click on a card. Closing the native dialog on unmount returns focus to the clicked card.
function ListingDialog({item,onClose}){
 const ref=useRef(null);
 useLayoutEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close()},[]);
 return <dialog ref={ref} className="listing-dialog" aria-label={item.title} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget&&e.detail<2)onClose()}}>
   <div className="modal"><button type="button" className="close" aria-label="Хаах" onClick={onClose}>×</button><ListingDetail item={item}/></div>
 </dialog>;
}

export function useListingDialog(query,items){
 // The open listing lives in the address (?item=…), so the browser's back button closes it and the link can be shared.
 const opened=useRef(false);
 const openItem=query.item&&items.find(i=>i.id===query.item);
 const itemUrl=id=>{const p=new URLSearchParams(window.location.search);if(id)p.set('item',id);else p.delete('item');return window.location.pathname+(p.size?'?'+p:'')};
 const open=item=>{opened.current=true;window.history.pushState(null,'',itemUrl(item.id))};
 const close=()=>{if(opened.current){opened.current=false;window.history.back()}else window.history.replaceState(null,'',itemUrl())};
 return {open,dialog:openItem&&<ListingDialog key={openItem.id} item={openItem} onClose={close}/>};
}

export function Marketplace({items,query,loading=false,loadError=false}){
 const [limit,setLimit]=useState(9);
 const [filter,setFilter]=useState(()=>initialFilters(query));
 const [filtersOpen,setFiltersOpen]=useState(false);
 const {open,dialog}=useListingDialog(query,items);
 const set=(k,v)=>{setLimit(9);setFilter(f=>({...f,[k]:v}))};
 const reset=()=>{setLimit(9);setFilter(initialFilters())};
 const activeCount=Object.values(filter).filter(Boolean).length;
 const locations=[...new Set(items.map(i=>i.loc).filter(Boolean))];
 const result=items.filter(i=>(!filter.q||[i.title,i.provider,i.description,categories[i.cat]].join(' ').toLowerCase().includes(filter.q.toLowerCase()))&&(!filter.cat||String(i.cat)===filter.cat)&&(!filter.kind||i.kind===filter.kind)&&(!filter.loc||i.loc===filter.loc)).sort((a,b)=>filter.sort==='low'?a.price-b.price:filter.sort==='high'?b.price-a.price:0);
 return <section className="marketplace-page" aria-labelledby="market-title">
   <div className="market-page-heading"><p className="market-kicker">INTERIOR CONNECTION / MARKETPLACE</p><h1 id="market-title">Зах зээл</h1><p>Үйлчилгээ, бүтээгдэхүүн болон түрээс хайх.</p></div>
   <div className="market-layout">
     <aside className="market-filter" aria-labelledby="market-filter-title">
       <button type="button" className="market-filter-toggle" aria-expanded={filtersOpen} aria-controls="market-filter-content" onClick={()=>setFiltersOpen(v=>!v)}><span>Шүүлтүүр{activeCount?' ('+activeCount+')':''}</span><span aria-hidden="true">{filtersOpen?'−':'+'}</span></button>
       <div id="market-filter-content" className={'market-filter-content'+(filtersOpen?' is-open':'')}>
         <div className="market-side-heading"><h2 id="market-filter-title">Шүүлтүүр</h2><button type="button" className="market-reset" onClick={reset} disabled={!activeCount}>Цэвэрлэх</button></div>
         <div className="market-filter-fields">
           <label htmlFor="market-q">Хайлт</label><input id="market-q" type="search" placeholder="Нэр, үйлчилгээ хайх…" value={filter.q} onChange={e=>set('q',e.target.value)}/>
           <fieldset className="market-category-options"><legend>Ангилал</legend>
             {[['','Бүх ангилал'],...categories.map((c,i)=>[String(i),c])].map(([value,label])=><label key={value} className={'market-category-option'+(filter.cat===value?' selected':'')}><input type="radio" name="market-category" value={value} checked={filter.cat===value} onChange={()=>set('cat',value)}/><span>{label}</span></label>)}
           </fieldset>
           <label htmlFor="market-kind">Төрөл</label><select id="market-kind" value={filter.kind} onChange={e=>set('kind',e.target.value)}><option value="">Бүх төрөл</option>{kinds.map(x=><option key={x}>{x}</option>)}</select>
           <label htmlFor="market-loc">Байршил</label><select id="market-loc" value={filter.loc} onChange={e=>set('loc',e.target.value)}><option value="">Бүх байршил</option>{locations.map(x=><option key={x}>{x}</option>)}</select>
           <label htmlFor="market-sort">Үнийн эрэмбэ</label><select id="market-sort" value={filter.sort} onChange={e=>set('sort',e.target.value)}><option value="">Үндсэн эрэмбэ</option><option value="low">Үнэ өсөх</option><option value="high">Үнэ буурах</option></select>
         </div>
         <button type="button" className="btn market-filter-done" onClick={()=>setFiltersOpen(false)}>Үр дүн харах</button>
       </div>
     </aside>
     <div className="market-results">
       <div className="actions"><ButtonLink href="/compare?mode=listings" secondary>Харьцуулах</ButtonLink></div><div className="market-results-head"><h2>{filter.cat!==''?(categories[Number(filter.cat)]||'Бүх санал'):'Бүх санал'}</h2><span role="status">{loading?'Уншиж байна…':loadError?'Ачаалж чадсангүй':result.length+' үр дүн'}</span></div>
       {loading?<p className="loading">Саналуудыг уншиж байна…</p>:loadError?<Empty text="Саналуудыг ачаалж чадсангүй. Дахин оролдоно уу."/>:<Cards items={result.slice(0,limit)} onOpen={open}/>}
       {!loading&&!loadError&&result.length>limit&&<div className="load-more"><button className="btn secondary" onClick={()=>setLimit(n=>n+9)}>Цааш үзэх</button></div>}
     </div>
     <MarketPromotions/>
   </div>
   {dialog}
 </section>;
}
export function ListingDetail({item}){return <><Heading title={item.title} sub={categories[item.cat]}/><div className="grid2"><div className="card detail-art"><Art cat={item.cat}/></div><div className="panel" style={{marginTop:0}}><span className="tag">{item.kind}</span><h2>{money(item.price)} {item.unit}</h2><p>{item.description}</p><p>{item.loc}</p><div className="actions"><ButtonLink href={'/orders/new?listing='+item.id}>Шууд захиалах</ButtonLink><ButtonLink href={'/providers/'+item.owner_id} secondary>Гүйцэтгэгчийн профайл</ButtonLink></div></div></div></>}
