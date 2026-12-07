'use client';
import {useState,useEffect} from 'react';
import Link from 'next/link';
import {api,categories} from '../lib/api';
import {Cards,ButtonLink,Empty,Heading} from './UI';
import {PublicReviews} from './CustomerTools';
import {MarketPromotions} from './Marketplace';

const availabilityLabels={available:'Ажил авах боломжтой',busy:'Одоогоор завгүй',unspecified:'Ажил авах төлөв тодорхойгүй'};
const roleLabel=p=>p.role==='org'?'Байгууллага':'Бие даасан мэргэжилтэн';
const validLink=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}};
function ProviderMark({provider}){return <span className="provider-mark" aria-hidden="true">{provider.name.trim().slice(0,2).toUpperCase()}</span>}
function Availability({provider}){return <span className={'provider-availability '+(provider.availability||'unspecified')}><i/>{availabilityLabels[provider.availability]||availabilityLabels.unspecified}</span>}
function ProviderCard({provider:p}){
 return <article className="provider-card">
  <div className="provider-card-top"><ProviderMark provider={p}/><div className="provider-card-identity"><span className="provider-role">{roleLabel(p)}</span><h3><Link href={'/providers/'+p.id}>{p.name}</Link></h3>{p.verified&&<span className="provider-verified">✓ Баталгаажсан</span>}</div></div>
  <p className="provider-card-bio">{p.bio||'Дэлгэрэнгүй танилцуулга хараахан оруулаагүй.'}</p>
  <div className="provider-tags">{p.categories.slice(0,3).map(cat=><span key={cat}>{categories[cat]}</span>)}{p.categories.length>3&&<span>+{p.categories.length-3}</span>}</div>
  <div className="provider-card-metrics"><span><b>{p.listing_count}</b> санал</span><span><b>{p.portfolio_count}</b> портфолио</span>{p.experience_years!=null&&<span><b>{p.experience_years}</b> жил</span>}</div>
  <p className="provider-location">{p.locations.join(' · ')||'Байршил оруулаагүй'}</p><Availability provider={p}/>
  <div className="provider-card-actions"><ButtonLink href={'/providers/'+p.id}>Профайл үзэх →</ButtonLink></div>
 </article>;
}
const blank={q:'',cat:'',role:'',loc:'',availability:''};
export function Providers({providers=[]}){
 const [filter,setFilter]=useState(blank),[limit,setLimit]=useState(9),[open,setOpen]=useState(false);
 const set=(k,v)=>{setFilter(f=>({...f,[k]:v}));setLimit(9)};
 const count=Object.values(filter).filter(Boolean).length;
 const locations=[...new Set(providers.flatMap(p=>p.locations))].sort();
 const result=providers.filter(p=>(!filter.q||[p.name,p.bio,...p.categories.map(c=>categories[c])].join(' ').toLowerCase().includes(filter.q.trim().toLowerCase()))&&(!filter.cat||p.categories.some(c=>String(c)===filter.cat))&&(!filter.role||p.role===filter.role)&&(!filter.loc||p.locations.includes(filter.loc))&&(!filter.availability||p.availability===filter.availability));
 return <section className="marketplace-page provider-directory" aria-labelledby="providers-title">
  <div className="market-page-heading"><p className="market-kicker">INTERIOR CONNECTION / PROVIDERS</p><h1 id="providers-title">Гүйцэтгэгчид</h1><p>Төсөлдөө тохирох байгууллага, мэргэжилтнийг олж, туршлага болон үйлчилгээтэй нь танилцаарай.</p></div>
  <div className="market-layout">
   <aside className="market-filter" aria-label="Гүйцэтгэгчийн шүүлтүүр">
    <button type="button" className="market-filter-toggle" aria-expanded={open} aria-controls="provider-filters" onClick={()=>setOpen(v=>!v)}>Шүүлтүүр {count?'('+count+')':''}<span>{open?'−':'+'}</span></button>
    <div id="provider-filters" className={'market-filter-content'+(open?' is-open':'')}>
     <div className="market-side-heading"><h2>Шүүлтүүр</h2><button className="market-reset" type="button" disabled={!count} onClick={()=>{setFilter(blank);setLimit(9)}}>Цэвэрлэх</button></div>
     <div className="market-filter-fields">
      <label htmlFor="provider-q">Хайлт</label><input id="provider-q" type="search" placeholder="Компани, мэргэжилтэн…" value={filter.q} onChange={e=>set('q',e.target.value)}/>
      <label htmlFor="provider-role">Гүйцэтгэгчийн төрөл</label><select id="provider-role" value={filter.role} onChange={e=>set('role',e.target.value)}><option value="">Бүгд</option><option value="org">Байгууллага</option><option value="free">Бие даасан мэргэжилтэн</option></select>
      <fieldset className="market-category-options"><legend>Үйлчилгээний чиглэл</legend>{[['','Бүх чиглэл'],...categories.map((c,i)=>[String(i),c])].map(([v,t])=><label className={'market-category-option'+(filter.cat===v?' selected':'')} key={v}><input type="radio" name="provider-category" value={v} checked={filter.cat===v} onChange={()=>set('cat',v)}/><span>{t}</span></label>)}</fieldset>
      <label htmlFor="provider-loc">Байршил</label><select id="provider-loc" value={filter.loc} onChange={e=>set('loc',e.target.value)}><option value="">Бүх байршил</option>{locations.map(l=><option key={l}>{l}</option>)}</select>
      <label htmlFor="provider-availability">Ажил авах төлөв</label><select id="provider-availability" value={filter.availability} onChange={e=>set('availability',e.target.value)}><option value="">Бүх төлөв</option><option value="available">Ажил авах боломжтой</option><option value="busy">Завгүй</option></select>
     </div><button className="btn market-filter-done" type="button" onClick={()=>setOpen(false)}>Үр дүн харах</button>
    </div>
   </aside>
   <div className="market-results"><div className="actions"><ButtonLink href="/compare" secondary>Гүйцэтгэгч харьцуулах</ButtonLink></div><div className="market-results-head"><h2>Бүх гүйцэтгэгчид</h2><span role="status">{result.length} үр дүн</span></div>
    {result.length?<div className="provider-grid">{result.slice(0,limit).map(p=><ProviderCard key={p.id} provider={p}/>)}</div>:<Empty text="Гүйцэтгэгч олдсонгүй."/>}
    {result.length>limit&&<div className="load-more"><button className="btn secondary" onClick={()=>setLimit(n=>n+9)}>Цааш үзэх</button></div>}
   </div>
   <MarketPromotions/>
  </div>
 </section>;
}
export function Provider({provider:p,user}){
 const [tab,setTab]=useState('about');
 const tabs=[['about','Танилцуулга'],['portfolio','Хийсэн ажлууд'],['services','Үйлчилгээ, хийх ажил'],['contact','Холбоо барих']];
 const categoriesUsed=[...new Set(p.listings.map(l=>l.cat))];
 const canEdit=user?.id===p.id,canRequest=!user||user.role==='customer';
 return <section className="provider-detail">
  <Link className="link provider-back" href="/providers">← Бүх гүйцэтгэгчид</Link>
  <div className="provider-profile-hero"><div className="provider-profile-identity"><ProviderMark provider={p}/><div><span className="provider-role">{roleLabel(p)}</span><h1>{p.name}</h1><Availability provider={p}/>{p.verified&&<p className="provider-verified">✓ Баталгаажсан байгууллага</p>}</div></div><div className="provider-profile-actions">{canEdit?<ButtonLink href="/profile">Профайл засах</ButtonLink>:canRequest?<ButtonLink href={'/orders/new?provider='+p.id}>Ажлын хүсэлт илгээх →</ButtonLink>:null}<button type="button" className="btn secondary" onClick={()=>setTab('contact')}>Холбоо барих</button></div></div>
  <div className="provider-profile-stats"><div><b>{p.experience_years==null?'—':p.experience_years+' жил'}</b><span>Туршлага</span></div><div><b>{p.portfolio.length}</b><span>Нийтэлсэн портфолио</span></div><div><b>{p.listings.length}</b><span>Идэвхтэй санал</span></div><div><b>{p.location||'—'}</b><span>Байршил</span></div></div>
  <nav className="provider-tabs" aria-label="Гүйцэтгэгчийн мэдээлэл">{tabs.map(([id,label])=><button key={id} className={'navbtn '+(tab===id?'active':'')} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  <div className="provider-tab-content">
   {tab==='about'&&<><PublicReviews id={p.id}/><Heading title="Компанийн тухай"/><p className="provider-long-text">{p.bio||'Танилцуулга хараахан нийтлэгдээгүй.'}</p><Heading title="Үйлчилгээний чиглэл"/><div className="provider-tags">{categoriesUsed.length?categoriesUsed.map(c=><span key={c}>{categories[c]}</span>):<span>Чиглэл хараахан нийтлэгдээгүй</span>}</div><div className="actions"><button className="btn secondary" onClick={()=>setTab('portfolio')}>Хийсэн ажлууд үзэх</button><button className="btn secondary" onClick={()=>setTab('services')}>Үйлчилгээ үзэх</button></div></>}
   {tab==='portfolio'&&<><Heading title="Хийж гүйцэтгэсэн ажлууд" sub="Гүйцэтгэгч өөрөө нийтэлсэн мэдээлэл."/><div className="provider-portfolio-grid">{p.portfolio.map((work,i)=><article className="provider-work" key={i}><span className="provider-role">{work.year||'Төсөл'}</span><h3>{work.title}</h3><p className="provider-long-text">{work.description}</p>{validLink(work.url)&&<a className="link" href={validLink(work.url)} target="_blank" rel="noopener noreferrer">Төслийн холбоос ↗</a>}</article>)}</div>{!p.portfolio.length&&<Empty text="Портфолио хараахан нийтлэгдээгүй."/>}</>}
   {tab==='services'&&<><Heading title="Үйлчилгээ, бүтээгдэхүүн, түрээс" sub="Одоогоор санал болгож буй ажлууд."/><Cards items={p.listings}/>{canRequest&&<div className="actions"><ButtonLink href={'/orders/new?provider='+p.id}>Өөр ажил санал болгох →</ButtonLink></div>}</>}
   {tab==='contact'&&<><Heading title="Холбоо барих мэдээлэл"/><div className="provider-contact"><span>Холбоо барих</span><p>{p.contact||'Оруулаагүй'}</p><span>Байршил</span><p>{p.location||'Оруулаагүй'}</p><span>Вебсайт</span><p>{validLink(p.website)?<a className="link" href={validLink(p.website)} target="_blank" rel="noopener noreferrer">{p.website} ↗</a>:'Оруулаагүй'}</p><span>Сошиал холбоос</span><p>{validLink(p.social)?<a className="link" href={validLink(p.social)} target="_blank" rel="noopener noreferrer">{p.social} ↗</a>:'Оруулаагүй'}</p></div>{canRequest&&<ButtonLink href={'/orders/new?provider='+p.id}>Ажлын хүсэлт илгээх</ButtonLink>}</>}
  </div>
 </section>;
}
const emptyWork=()=>({title:'',description:'',year:'',url:''});
export function ProviderEditor({user}){
 const [profile,setProfile]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
 useEffect(()=>{let active=true;api('/providers/'+user.id).then(p=>{if(active)setProfile(p)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[user.id]);
 if(!profile)return <p className={error?'error':'loading'}>{error||'Уншиж байна…'}</p>;
 const set=(k,v)=>{setProfile(p=>({...p,[k]:v}));setSaved(false)};
 const workSet=(i,k,v)=>set('portfolio',profile.portfolio.map((p,j)=>i===j?{...p,[k]:v}:p));
 return <section className="panel provider-editor"><Heading title="Нийтийн гүйцэтгэгчийн профайл" action={<ButtonLink href={'/providers/'+user.id} secondary>Профайл үзэх</ButtonLink>}/><p className="muted">Энд оруулсан мэдээлэл нийтэд харагдана. Зөвхөн өөрийн болон нийтлэх зөвшөөрөлтэй төслийн мэдээллийг оруулна уу.</p>
  <form onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');setSaved(false);try{const {bio,location,website,social,experience_years,availability,portfolio}=profile;setProfile(await api('/provider-profile',{method:'PATCH',body:{bio,location,website,social,experience_years,availability,portfolio}}));setSaved(true)}catch(e){setError(e.message)}finally{setBusy(false)}}}>
   <label>Компанийн танилцуулга<textarea maxLength={4000} value={profile.bio} onChange={e=>set('bio',e.target.value)}/></label>
   <div className="form-grid"><label>Байршил<input maxLength={200} value={profile.location} onChange={e=>set('location',e.target.value)}/></label><label>Туршлага (жил)<input type="number" min="0" max="100" value={profile.experience_years??''} onChange={e=>set('experience_years',e.target.value)}/></label><label>Вебсайтын холбоос<input type="url" maxLength={500} value={profile.website} onChange={e=>set('website',e.target.value)}/></label><label>Сошиал холбоос<input type="url" maxLength={500} value={profile.social} onChange={e=>set('social',e.target.value)}/></label></div>
   <label>Ажил авах төлөв<select value={profile.availability} onChange={e=>set('availability',e.target.value)}>{Object.entries(availabilityLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <div className="provider-editor-portfolio"><Heading title="Хийсэн ажлууд / портфолио" action={<button type="button" className="btn secondary small" disabled={profile.portfolio.length>=20||busy} onClick={()=>set('portfolio',[...profile.portfolio,emptyWork()])}>+ Ажил нэмэх</button>}/>
    {profile.portfolio.map((work,i)=><div key={i} className="provider-work"><div className="split"><b>Төсөл {i+1}</b><button type="button" className="btn secondary small" disabled={busy} onClick={()=>set('portfolio',profile.portfolio.filter((_,j)=>i!==j))}>Хасах</button></div><label>Нэр<input required maxLength={200} value={work.title} onChange={e=>workSet(i,'title',e.target.value)}/></label><label>Он, хугацаа<input maxLength={40} value={work.year} onChange={e=>workSet(i,'year',e.target.value)}/></label><label>Тайлбар<textarea maxLength={2000} value={work.description} onChange={e=>workSet(i,'description',e.target.value)}/></label><label>Төслийн холбоос<input type="url" maxLength={500} value={work.url} onChange={e=>workSet(i,'url',e.target.value)}/></label></div>)}
   </div>{error&&<p className="error" role="alert">{error}</p>}{saved&&<p role="status" className="provider-verified">Хадгалагдлаа.</p>}<button className="btn" disabled={busy} type="submit">{busy?'Хадгалж байна…':'Профайл хадгалах'}</button>
  </form>
 </section>;
}
