'use client';
import {useState} from 'react';
import Link from 'next/link';
import {categories,kinds,money} from '../../lib/api';
import {showcaseAssets} from '../showcaseAssets';
import {useListingDialog} from '../Marketplace';
import {ButtonLink} from '../UI';
import {applyFilters,emptyFilters,matchesFilters,readFilters} from './filters';
import {Nothing,Photo,Pick,Search,Segments,roleNames,shortCats} from './shared';

const kindOptions=[['','Бүгд'],...kinds.map(k=>[k,k])];
const sortOptions=[['low','Үнэ өсөхөөр'],['high','Үнэ буурахаар']];

export default function MarketDesigns({design,items,query,loading,loadError}){
 const [filter,setFilter]=useState(()=>readFilters(query));
 const {open,dialog}=useListingDialog(query,items);
 const set=(k,v)=>setFilter(f=>({...f,[k]:v}));
 const toggleCat=(c,only)=>setFilter(f=>({...f,cats:f.cats.includes(c)?f.cats.filter(x=>x!==c):only?[c]:[...f.cats,c]}));
 const count=(skip,test)=>items.filter(i=>matchesFilters(i,filter,skip)&&test(i)).length;
 const link=item=>({href:'/services/'+item.id,onClick:e=>{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();open(item)}});
 const rows=applyFilters(items,filter);
 const locations=[...new Set(items.map(i=>i.loc).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'mn')).map(l=>[l,l]);
 const status=loading?'Уншиж байна…':loadError?'Ачаалж чадсангүй':rows.length+' санал';
 const empty=!loading&&!rows.length&&(loadError?<Nothing title="Саналуудыг ачаалж чадсангүй">Холболтоо шалгаад хуудсаа дахин ачаална уу.</Nothing>:<Nothing title="Тохирох санал олдсонгүй" onReset={()=>setFilter(emptyFilters)}>Шүүлтүүрээ өөрчлөөд үзээрэй.</Nothing>);
 const View={1:Lookbook,2:PriceBook,3:Room}[design];
 return <><View {...{filter,set,toggleCat,count,link,rows,locations,status,empty}}/>{dialog}</>;
}

// 1. Category photos first, then large picture cards.
function Lookbook({filter,set,toggleCat,count,link,rows,locations,status,empty}){
 const seen={};
 return <section className="dz dm1" aria-labelledby="dz-title">
  <div className="dz-top"><h1 id="dz-title">Зах зээл</h1><Search label="Үйлчилгээ, бүтээгдэхүүн, гүйцэтгэгч хайх" value={filter.q} onChange={v=>set('q',v)}/></div>
  <div className="dm1-strip" role="group" aria-label="Ангилал">{categories.map((c,i)=><button type="button" key={c} aria-pressed={filter.cats.includes(String(i))} onClick={()=>toggleCat(String(i),true)}><Photo cat={i}/><span><b>{c}</b><small>{count('cats',x=>x.cat===i)} санал</small></span></button>)}</div>
  <div className="dz-bar"><Segments label="Төрөл" options={kindOptions} value={filter.kind} onChange={v=>set('kind',v)}/><p role="status">{status}</p><Pick label="Байршил" all="Бүх байршил" options={locations} value={filter.loc} onChange={v=>set('loc',v)}/><Pick label="Эрэмбэ" all="Шинэ нь эхэнд" options={sortOptions} value={filter.sort} onChange={v=>set('sort',v)}/></div>
  {empty||<div className="dm1-grid">{rows.map(i=>{const shift=seen[i.cat]=(seen[i.cat]??-1)+1;return <article key={i.id}>
   <div className="dm1-photo"><Photo cat={i.cat} shift={shift}/><span>{i.kind}</span></div>
   <h2><Link {...link(i)}>{i.title}</Link></h2>
   <p className="dz-price"><b>{money(i.price)}</b> {i.unit}</p>
   <p className="dz-muted">{i.provider} · {i.loc}</p>
  </article>})}</div>}
 </section>;
}

// 2. A price list grouped by category, with side filters and a compare tray.
function PriceBook({filter,set,toggleCat,count,link,rows,locations,status,empty}){
 const [picked,setPicked]=useState([]),[shown,setShown]=useState(false);
 const price=(k,label)=><input type="text" inputMode="numeric" aria-label={label+' үнэ'} placeholder={label} value={filter[k]&&Number(filter[k]).toLocaleString('en-US')} onChange={e=>set(k,e.target.value.replace(/\D/g,'').slice(0,12))}/>;
 return <section className="dz dm2" aria-labelledby="dz-title">
  <div className="dz-top"><h1 id="dz-title">Зах зээлийн үнэ</h1><Search label="Нэр, гүйцэтгэгчээр хайх" value={filter.q} onChange={v=>set('q',v)}/></div>
  <div className="dm2-layout">
   <aside className="dm2-side" aria-label="Шүүлтүүр">
    <button type="button" className="dz-toggle" aria-expanded={shown} aria-controls="dm2-filters" onClick={()=>setShown(v=>!v)}>Шүүлтүүр<span aria-hidden="true">{shown?'−':'+'}</span></button>
    <div id="dm2-filters" className={shown?'is-open':''}>
     <h2>Ангилал</h2>{categories.map((c,i)=><label key={c}><input type="checkbox" checked={filter.cats.includes(String(i))} onChange={()=>toggleCat(String(i))}/><span>{c}</span><small>{count('cats',x=>x.cat===i)}</small></label>)}
     <h2>Үнэ (₮)</h2><div className="dm2-range">{price('min','Доод')}{price('max','Дээд')}</div>
     <h2>Гүйцэтгэгч</h2>{[['','Бүгд'],...Object.entries(roleNames)].map(([v,t])=><label key={v}><input type="radio" name="dm2-role" checked={filter.role===v} onChange={()=>set('role',v)}/><span>{t}</span></label>)}
     <h2>Байршил</h2><Pick label="Байршил" all="Бүх байршил" options={locations} value={filter.loc} onChange={v=>set('loc',v)}/>
    </div>
   </aside>
   <div className="dm2-main">
    <div className="dz-bar"><Segments label="Төрөл" options={kindOptions} value={filter.kind} onChange={v=>set('kind',v)}/><p role="status">{status}</p><Pick label="Эрэмбэ" all="Шинэ нь эхэнд" options={sortOptions} value={filter.sort} onChange={v=>set('sort',v)}/></div>
    {empty||categories.map((c,cat)=>{const group=rows.filter(i=>i.cat===cat);return group.length>0&&<section key={c} className="dm2-group"><h2>{c}</h2><ul>{group.map(i=><li key={i.id}>
      <input type="checkbox" aria-label={i.title+' — харьцуулах'} checked={picked.includes(i.id)} disabled={!picked.includes(i.id)&&picked.length>=4} onChange={()=>setPicked(p=>p.includes(i.id)?p.filter(x=>x!==i.id):[...p,i.id])}/>
      <div><h3><Link {...link(i)}>{i.title}</Link></h3><p className="dz-muted">{i.description}</p></div>
      <p className="dm2-by">{i.provider}<span className="dz-muted">{i.loc}</span></p>
      <p className="dz-price"><b>{money(i.price)}</b>{i.unit}</p>
     </li>)}</ul></section>})}
    {picked.length>0&&<div className="dm2-tray" role="region" aria-label="Харьцуулах"><p><b>{picked.length}</b> санал сонгосон{picked.length<2&&'. Дахиад нэгийг сонгоно уу'}</p><button type="button" onClick={()=>setPicked([])}>Болих</button>{picked.length>1&&<ButtonLink href={'/compare?mode=listings&ids='+picked.join(',')}>Харьцуулах</ButtonLink>}</div>}
   </div>
  </div>
 </section>;
}

// 3. A furnished room: each point on the photo opens the listings for that kind of work. Positions are % of the cropped photo.
const points=[[0,33,87,'Өрөөний төлөвлөлт'],[1,13,56,'Цонх, хана, шал'],[2,80,73,'Буйдан, тавилга'],[3,72,31,'Гэрэл, материал']];
function Room({filter,set,toggleCat,count,link,rows,status,empty}){
 const [hot,setHot]=useState(null);
 const n=cat=>count('cats',x=>x.cat===cat),on=cat=>filter.cats.includes(String(cat));
 return <section className="dz dm3" aria-labelledby="dz-title">
  <div className="dm3-stage">
   <h1 id="dz-title">Өрөөнөөсөө сонгоорой</h1>
   <p className="dz-muted">Зураг дээрх цэгийг дарж, тухайн ажил, барааны саналыг үзнэ үү.</p>
   <div className="dm3-room"><img src={showcaseAssets.home.full.src} width="1821" height="864" alt="Буйдан, чулуун ширээ, дүүжин гэрэлтэй зочны өрөө"/>
    {points.map(([cat,x,y,label])=><button type="button" key={cat} className={hot===cat?'is-hot':''} style={{left:x+'%',top:y+'%'}} aria-pressed={on(cat)} onClick={()=>toggleCat(String(cat),true)}><i aria-hidden="true"/><span>{label} <small>{n(cat)}</small></span></button>)}
   </div>
   <div className="dm3-more"><button type="button" aria-pressed={!filter.cats.length} onClick={()=>set('cats',[])}>Бүх санал</button>{[4,5].map(c=><button type="button" key={c} aria-pressed={on(c)} onClick={()=>toggleCat(String(c),true)}>{categories[c]} <small>{n(c)}</small></button>)}</div>
  </div>
  <div className="dm3-list">
   <Search label="Саналаас хайх" value={filter.q} onChange={v=>set('q',v)}/>
   <div className="dz-bar"><h2>{filter.cats.length?categories[filter.cats[0]]:'Бүх санал'}</h2><p role="status">{status}</p></div>
   <Segments label="Төрөл" options={kindOptions} value={filter.kind} onChange={v=>set('kind',v)}/>
   {empty||<ul>{rows.map(i=><li key={i.id} onMouseEnter={()=>setHot(i.cat)} onMouseLeave={()=>setHot(null)}><div><h3><Link {...link(i)} onFocus={()=>setHot(i.cat)} onBlur={()=>setHot(null)}>{i.title}</Link></h3><p className="dz-muted">{shortCats[i.cat]} · {i.provider} · {i.loc}</p></div><p className="dz-price"><b>{money(i.price)}</b>{i.unit}</p></li>)}</ul>}
  </div>
 </section>;
}
