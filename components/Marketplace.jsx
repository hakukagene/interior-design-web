'use client';
import {useState} from 'react';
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
function MarketPromotions(){
 return <aside className="market-promotions" aria-labelledby="market-promotions-title">
   <div className="market-side-heading"><h2 id="market-promotions-title">Зар, баннер</h2><span>Санал болгох</span></div>
   <MarketBanner asset={showcaseAssets.home.full} label="ПЛАТФОРМЫН САНАЛ" title="Төслөө эндээс эхлүүл" description="Гүйцэтгэгчдээс үнийн санал аваарай." href="/rfq/new" cta="Үнийн санал авах"/>
   <MarketBanner asset={showcaseAssets.furniture.full} label="ОНЦЛОХ АНГИЛАЛ" title="Танд тохирсон тавилга" description="Захиалгат тавилгын саналуудтай танилцаарай." href="/marketplace?cat=2" cta="Тавилга үзэх"/>
   <div className="market-ad-slot" aria-label="Зар сурталчилгааны нөөц байрлал"><svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="4"/><circle cx="22" cy="11" r="2"/><path d="m4 22 8-8 7 7 4-4 6 6"/></svg><strong>Зар байрлуулах хэсэг</strong><span>Зурагт баннер · 4:5</span></div>
 </aside>;
}

export function Marketplace({items,query,loading=false,loadError=false}){
 const [limit,setLimit]=useState(9);
 const [filter,setFilter]=useState(()=>initialFilters(query));
 const [filtersOpen,setFiltersOpen]=useState(false);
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
       <div className="market-results-head"><h2>{filter.cat!==''?(categories[Number(filter.cat)]||'Бүх санал'):'Бүх санал'}</h2><span role="status">{loading?'Уншиж байна…':loadError?'Ачаалж чадсангүй':result.length+' үр дүн'}</span></div>
       {loading?<p className="loading">Саналуудыг уншиж байна…</p>:loadError?<Empty text="Саналуудыг ачаалж чадсангүй. Дахин оролдоно уу."/>:<Cards items={result.slice(0,limit)}/>}
       {!loading&&!loadError&&result.length>limit&&<div className="load-more"><button className="btn secondary" onClick={()=>setLimit(n=>n+9)}>Цааш үзэх</button></div>}
     </div>
     <MarketPromotions/>
   </div>
 </section>;
}
export function ListingDetail({item}){return <><Heading title={item.title} sub={categories[item.cat]}/><div className="grid2"><div className="card detail-art"><Art cat={item.cat}/></div><div className="panel" style={{marginTop:0}}><span className="tag">{item.kind}</span><h2>{money(item.price)} {item.unit}</h2><p>{item.description}</p><p>{item.loc}</p><div className="actions"><ButtonLink href={'/orders/new?listing='+item.id}>Шууд захиалах</ButtonLink><ButtonLink href={'/providers/'+item.owner_id} secondary>Гүйцэтгэгчийн профайл</ButtonLink></div></div></div></>}
export function Provider({provider}){return <><Heading title={provider.name} sub={provider.role==='org'?'Байгууллага · Баталгаажуулалт хийгдээгүй':'Бие даасан ажилтан'}/><div className="panel"><div className="brandline"><div className="avatar">{provider.name[0]}</div><div><b>{provider.name}</b><p className="muted">{provider.contact||'Холбоо барих мэдээлэл оруулаагүй'}</p></div></div></div><section className="section"><Heading title="Үйлчилгээ, бүтээгдэхүүн ба түрээс"/><Cards items={provider.listings}/></section></>}

export function Providers({items}){
 const [search,setSearch]=useState(''),[limit,setLimit]=useState(9);
 const providers=[...new Map(items.map(i=>[i.owner_id,i])).values()].filter(i=>i.provider.toLowerCase().includes(search.toLowerCase()));
 return <><Heading title="Гүйцэтгэгчид" sub="Үйлчилгээ нийтэлсэн байгууллага, бие даасан мэргэжилтнүүд."/><div className="filters"><input type="search" aria-label="Гүйцэтгэгч хайх" placeholder="Нэрээр хайх…" value={search} onChange={e=>{setSearch(e.target.value);setLimit(9)}}/></div><div className="cards">{providers.slice(0,limit).map(i=><Link href={'/providers/'+i.owner_id} className="card card-body provider-tile" key={i.owner_id}><div className="brandline"><span className="avatar">{i.provider[0]}</span><div><h3>{i.provider}</h3><p>{i.provider_role==='org'?'Байгууллага':'Бие даасан ажилтан'}</p></div></div><span className="link">Профайл үзэх →</span></Link>)}</div>{!providers.length&&<Empty text="Гүйцэтгэгч олдсонгүй."/>}{providers.length>limit&&<div className="load-more"><button className="btn secondary" onClick={()=>setLimit(n=>n+9)}>Цааш үзэх</button></div>}</>;
}
export function Opportunities({items,user,orders}){
 const [filter,setFilter]=useState('tender'),[limit,setLimit]=useState(8);
 const filtered=items.filter(o=>filter==='all'||o.type===filter);
 return <><Heading title="Тендер ба үнийн санал" sub="Нээлттэй ажлын хүсэлтүүд." action={<div className="actions">{(!user||user.role==='customer')&&<><ButtonLink href="/rfq/new" secondary>Үнийн санал авах</ButtonLink><ButtonLink href="/tenders/new">Тендер зарлах</ButtonLink></>}</div>}/><div className="screen-tabs">{[['tender','Тендер'],['rfq','Үнийн санал'],['all','Бүгд']].map(([k,t])=><button type="button" key={k} className={'navbtn '+(filter===k?'active':'')} onClick={()=>{setFilter(k);setLimit(8)}}>{t}</button>)}</div><OrderList items={filtered.slice(0,limit)} canOpen={['org','free','admin'].includes(user?.role)}/>{filtered.length>limit&&<div className="load-more"><button className="btn secondary" onClick={()=>setLimit(n=>n+8)}>Цааш үзэх</button></div>}{user?.role==='customer'&&<section className="section"><Heading title="Миний хүсэлтүүд" action={<ButtonLink href="/orders" secondary small>Бүгдийг харах</ButtonLink>}/><OrderList items={orders.filter(o=>o.type!=='direct').slice(0,5)}/></section>}{!user&&<p className="muted">Санал илгээхийн тулд <Link href="/login" className="link">нэвтэрнэ үү.</Link></p>}</>;
}
