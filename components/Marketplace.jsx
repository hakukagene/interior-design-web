'use client';
import {api} from '../lib/api';
import {Favorite} from './Member';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useShop,Basket,Choices,Gallery,MarketMap} from './Shop';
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
export function MarketPromotions({featured}={}){
 return <aside className="market-promotions" aria-labelledby="market-promotions-title">
   <div className="market-side-heading"><h2 id="market-promotions-title">Санал болгох</h2></div>
   {featured&&<MarketBanner asset={featured.details?.images?.length?{src:featured.details.images[0]}:showcaseAssets.home.full} label="ОНЦЛОХ ЗАР" title={featured.title} description={money(featured.price)} href={'/services/'+featured.id} cta="Зар үзэх"/>}
   <MarketBanner asset={showcaseAssets.home.full} label="ПЛАТФОРМЫН САНАЛ" title="Төслөө эндээс эхлүүл" description="Гүйцэтгэгчдээс үнийн санал аваарай." href="/rfq/new" cta="Үнийн санал авах"/>
   <MarketBanner asset={showcaseAssets.furniture.full} label="ОНЦЛОХ АНГИЛАЛ" title="Танд тохирсон тавилга" description="Захиалгат тавилгын саналуудтай танилцаарай." href="/marketplace?cat=2" cta="Тавилга үзэх"/>
 </aside>;
}

// A listing shown over the marketplace. Clicking the backdrop closes it, except as the second half of a
// double-click on a card. Closing the native dialog on unmount returns focus to the clicked card.
function ListingDialog({item,onClose,items}){
 const ref=useRef(null);
 useLayoutEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close()},[]);
 return <dialog ref={ref} className="listing-dialog" aria-label={item.title} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget&&e.detail<2)onClose()}}>
   <div className="modal"><button type="button" className="close" aria-label="Хаах" onClick={onClose}>×</button><ListingDetail item={item} items={items}/></div>
 </dialog>;
}

export function useListingDialog(query,items){
 // The open listing lives in the address (?item=…), so the browser's back button closes it and the link can be shared.
 const opened=useRef(false);
 const openItem=query.item&&items.find(i=>i.id===query.item);
 const itemUrl=id=>{const p=new URLSearchParams(window.location.search);if(id)p.set('item',id);else p.delete('item');return window.location.pathname+(p.size?'?'+p:'')};
 const open=item=>{opened.current=true;window.history.pushState(null,'',itemUrl(item.id))};
 const close=()=>{if(opened.current){opened.current=false;window.history.back()}else window.history.replaceState(null,'',itemUrl())};
 return {open,dialog:openItem&&<ListingDialog items={items} key={openItem.id} item={openItem} onClose={close}/>};
}

export function Marketplace({items:initial,query,loading=false,loadError=false}){
 const {saved,cart,recent}=useShop();
 const [mode,modeSet]=useState(query.basket?'basket':'all');
 const [area,areaSet]=useState(null);
 const [limit,setLimit]=useState(9);
 const [filter,setFilter]=useState(()=>initialFilters(query));
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [pages,replace]=useState(null),[more,hasMore]=useState(false),[issue,problem]=useState(''),[busy,wait]=useState(false);
 const items=pages||initial;
 const params=new URLSearchParams({search:filter.q,cat:filter.cat,kind:filter.kind,loc:filter.loc,sort:filter.sort}).toString();
 const local=mode!=='all'||!!query.item;
 useEffect(()=>{
  const ctrl=new AbortController();
  async function search(){
   wait(true);problem('');
   const filtered=Object.values(filter).some(Boolean)&&!local;
   let rows=filtered?await api('/listings?'+params,{signal:ctrl.signal}):initial.slice();
   let next=rows.length===48;
   while(local&&next){
    const batch=await api('/listings?offset='+rows.length,{signal:ctrl.signal});rows.push(...batch);next=batch.length===48;
   }
   if(!ctrl.signal.aborted){replace(rows);hasMore(next)}
  }
  const timer=setTimeout(()=>search().catch(e=>{if(!ctrl.signal.aborted)problem(e.message)}).finally(()=>{if(!ctrl.signal.aborted)wait(false)}),180);
  return()=>{clearTimeout(timer);ctrl.abort()};
 },[params,initial,local]);
 const {open,dialog}=useListingDialog(query,items);
 const set=(k,v)=>{setLimit(9);setFilter(f=>({...f,[k]:v}))};
 const reset=()=>{areaSet(null);modeSet("all");setLimit(9);setFilter(initialFilters())};
 const activeCount=Object.values(filter).filter(Boolean).length;
 const locations=[...new Set([...initial,...items].map(i=>i.loc).filter(Boolean))];
 const matches=items.filter(i=>(mode==="saved"?saved.includes(i.id):mode==="recent"?recent.includes(i.id):mode==="sale"?i.details?.original:true)&&(!local||!filter.q||[i.title,i.provider,i.description,categories[i.cat]].join(' ').toLowerCase().includes(filter.q.toLowerCase()))&&(!filter.cat||String(i.cat)===filter.cat)&&(!filter.kind||i.kind===filter.kind)&&(!filter.loc||i.loc===filter.loc)).sort((a,b)=>filter.sort==='low'?a.price-b.price:filter.sort==='high'?b.price-a.price:0);
 if(mode==='recent')matches.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));
 const result=mode==='map'&&area?matches.filter(i=>area.includes(i.id)):matches;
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
     <div className="market-results">{issue&&<p className="error">{issue}</p>}
       <div className="shop-tabs">{[['all','Бүгд'],['sale','Хямдрал'],['saved','♡ Хадгалсан '+saved.length],['recent','Сүүлд үзсэн'],['map','Газрын зураг'],['basket','Сагс '+cart.length]].map(([value,title])=><button key={value} aria-pressed={mode===value} onClick={()=>{modeSet(value);areaSet(null);setLimit(9)}}>{title}</button>)}</div>
       {mode==='basket'&&<Basket cart={cart} items={items}/>}
       {mode==='map'&&<><MarketMap items={matches} onArea={areaSet} onOpen={open}/>{area&&<button className="link" onClick={()=>areaSet(null)}>Бүсийн шүүлт арилгах</button>}</>}
       <div className="actions"><ButtonLink href="/compare?mode=listings" secondary>Харьцуулах</ButtonLink></div><div className="market-results-head"><h2>{filter.cat!==''?(categories[Number(filter.cat)]||'Бүх санал'):'Бүх санал'}</h2><span role="status">{loading?'Уншиж байна…':loadError?'Ачаалж чадсангүй':result.length+' үр дүн'}</span></div>
       {loading?<p className="loading">Саналуудыг уншиж байна…</p>:loadError?<Empty text="Саналуудыг ачаалж чадсангүй. Дахин оролдоно уу."/>:<Cards items={result.slice(0,limit)} onOpen={open}/>}
       {!loading&&!loadError&&(result.length>limit||more)&&<div className="load-more"><button className="btn secondary" disabled={busy} onClick={async()=>{if(result.length<=limit&&more){wait(true);try{const batch=await api('/listings?'+params+'&offset='+items.length);replace([...items,...batch]);hasMore(batch.length===48)}catch(e){problem(e.message)}finally{wait(false)}}setLimit(n=>n+9)}}>Цааш үзэх</button></div>}
     </div>
     <MarketPromotions featured={items.find(i=>i.featured)}/>
   </div>
   {dialog}
 </section>;
}
export function ListingDetail({item,items=[]}){return <><Favorite kind="product" item={item.id}/><Heading title={item.title} sub={categories[item.cat]}/><div className="grid2"><Gallery item={item}><div className="card detail-art"><Art cat={item.cat}/></div></Gallery><div className="panel" style={{marginTop:0}}><span className="tag">{item.kind}</span><h2>{money(item.price)} {item.unit}</h2><p>{item.description}</p><p>{item.loc}</p><Choices item={item}/><div className="actions"><ButtonLink href={'/providers/'+item.owner_id} secondary>Гүйцэтгэгчийн профайл</ButtonLink></div></div></div>{items.some(i=>i.cat===item.cat&&i.id!==item.id)&&<section><h3>Төстэй саналууд</h3><Cards items={items.filter(i=>i.cat===item.cat&&i.id!==item.id).slice(0,3)}/></section>}</>}
