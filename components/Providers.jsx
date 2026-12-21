'use client';
import {Favorite,Picture,post,upload,useData,Action} from './Member';
import {Lead} from './Office';
import {useState,useEffect} from 'react';
import Link from 'next/link';
import {api,categories} from '../lib/api';
import {AsyncForm,Field,Cards,ButtonLink,Empty,Heading} from './UI';
import {PublicReviews} from './CustomerTools';

const availabilityLabels={available:'Ажил авах боломжтой',busy:'Одоогоор завгүй',unspecified:'Ажил авах төлөв тодорхойгүй'};
const roleLabel=p=>p.premium?"Premium байгууллага":p.role==='org'?'Байгууллага':'Бие даасан мэргэжилтэн';
const validLink=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}};
function ProviderMark({provider}){
 const [failed,fail]=useState(false);
 if(provider.studio?.logo&&!failed)return <img className="provider-mark studio-logo" alt="" loading="lazy" src={provider.studio.logo} referrerPolicy="no-referrer" onError={()=>fail(true)}/>;
 return <span className="provider-mark" aria-hidden="true">{provider.name.trim().slice(0,2).toUpperCase()}</span>}
function Availability({provider}){return <span className={'provider-availability '+(provider.availability||'unspecified')}><i/>{availabilityLabels[provider.availability]||availabilityLabels.unspecified}</span>}
export function Provider({provider:p,user,workId}){
 const [tab,setTab]=useState(p.sponsor?'portfolio':'about');
 const [following,reload]=useData(user?'/following':null);
 const follows=following?.includes(p.id);
 const tabs=[['about','Танилцуулга'],['portfolio','Хийсэн ажлууд'],['services','Үйлчилгээ, хийх ажил'],['contact','Холбоо барих']];
 const categoriesUsed=[...new Set(p.listings.map(l=>l.cat))];
 const canEdit=user?.id===p.id,canRequest=!user||user.role==='customer';
 if(workId){
  const work=p.portfolio.find((w,i)=>(w.id||String(i))===workId);
  return <section className="panel store-work"><Link className="link" href={'/providers/'+p.id}>← {p.name}</Link>
   {work?<><h1>{work.title}</h1><p>{work.year}</p><WorkMedia work={work} provider={p.id} canRequest={canRequest}/><p className="provider-long-text">{work.description}</p></>:<Empty text="Ажил олдсонгүй"/>}</section>;
 }
 return <section className="provider-detail">
  <Link className="link provider-back" href="/providers">← Бүх гүйцэтгэгчид</Link>
  {p.studio?.cover&&<img className="studio-cover" src={p.studio.cover} referrerPolicy="no-referrer" alt="" onError={e=>e.target.hidden=true}/>}
  <Metrics p={p}/>{p.credential&&<p className="provider-verified">✓ Баримт шалгагдсан · {p.credential}</p>}
  {!canEdit&&following&&<Action run={async()=>{await post('/following',{id:p.id,enable:!follows});await reload()}}>{follows?'Дагахаа болих':'Шинэ зар дагах'}</Action>}<Favorite item={p.id} kind="company"/>{p.leads&&user?.role==="customer"&&<Lead id={p.id}/>}
  <div className="provider-profile-hero"><div className="provider-profile-identity"><ProviderMark provider={p}/><div><span className="provider-role">{roleLabel(p)}</span><h1>{p.name}</h1><Availability provider={p}/>{p.sponsor&&<span className="tag">{p.promoted_title||'Онцлох портфолио'} · Сурталчилгаа</span>}{p.verified&&<p className="provider-verified">✓ Баталгаажсан бүртгэл</p>}</div></div><div className="provider-profile-actions">{canEdit?<ButtonLink href="/profile">Профайл засах</ButtonLink>:canRequest?<ButtonLink href={'/orders/new?provider='+p.id}>Ажлын хүсэлт илгээх →</ButtonLink>:null}<button type="button" className="btn secondary" onClick={()=>setTab('contact')}>Холбоо барих</button></div></div>
  <div className="provider-profile-stats"><div><b>{p.experience_years==null?'—':p.experience_years+' жил'}</b><span>Туршлага</span></div><div><b>{p.portfolio.length}</b><span>Нийтэлсэн портфолио</span></div><div><b>{p.listings.length}</b><span>Идэвхтэй санал</span></div><div><b>{p.location||'—'}</b><span>Байршил</span></div></div>
  <nav className="provider-tabs" aria-label="Гүйцэтгэгчийн мэдээлэл">{tabs.map(([id,label])=><button key={id} className={'navbtn '+(tab===id?'active':'')} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  <div className="provider-tab-content">
   {tab==='about'&&<><PublicReviews id={p.id}/><Heading title="Гүйцэтгэгчийн тухай"/><p className="provider-long-text">{p.bio||'Танилцуулга хараахан нийтлэгдээгүй.'}</p><Facts labels={studioLabels} data={p.studio||{}}/>
   <Calendar dates={p.studio?.dates?.filter(day=>!p.busy?.includes(day))} provider={p.id} canRequest={canRequest}/>
   <Heading title="Үйлчилгээний чиглэл"/><div className="provider-tags">{categoriesUsed.length?categoriesUsed.map(c=><span key={c}>{categories[c]}</span>):<span>Чиглэл хараахан нийтлэгдээгүй</span>}</div><div className="actions"><button className="btn secondary" onClick={()=>setTab('portfolio')}>Хийсэн ажлууд үзэх</button><button className="btn secondary" onClick={()=>setTab('services')}>Үйлчилгээ үзэх</button></div></>}
   {tab==='portfolio'&&<><Heading title="Хийж гүйцэтгэсэн ажлууд" sub="Гүйцэтгэгч өөрөө нийтэлсэн мэдээлэл."/><div className="provider-portfolio-grid">{p.portfolio.map((work,i)=><article className="provider-work" key={i}><span className="provider-role">{work.year||'Төсөл'}</span><h3><Link className="link" href={'/providers/'+p.id+'/'+(work.id||i)}>{work.title} ↗</Link></h3><p className="provider-long-text">{work.description}</p><WorkMedia work={work} provider={p.id} canRequest={canRequest}/>{validLink(work.url)&&<a className="link" href={validLink(work.url)} target="_blank" rel="noopener noreferrer">Төслийн холбоос ↗</a>}</article>)}</div>{!p.portfolio.length&&<Empty text="Портфолио хараахан нийтлэгдээгүй."/>}</>}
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
 const studio=profile.studio||{};
 const changeStudio=(k,v)=>set('studio',{...studio,[k]:v});
 const workSet=(i,k,v)=>set('portfolio',profile.portfolio.map((p,j)=>i===j?{...p,[k]:v}:p));
 return <section className="panel provider-editor"><Heading title="Нийтийн гүйцэтгэгчийн профайл" action={<ButtonLink href={'/providers/'+user.id} secondary>Профайл үзэх</ButtonLink>}/><p className="muted">Энд оруулсан мэдээлэл нийтэд харагдана. Зөвхөн өөрийн болон нийтлэх зөвшөөрөлтэй төслийн мэдээллийг оруулна уу.</p>
  <Credential/><form onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');setSaved(false);try{const {bio,location,website,social,experience_years,availability,portfolio}=profile;setProfile(await api('/provider-profile',{method:'PATCH',body:{bio,location,website,social,experience_years,availability,portfolio,studio}}));setSaved(true)}catch(e){setError(e.message)}finally{setBusy(false)}}}>
   <label>Танилцуулга<textarea maxLength={4000} value={profile.bio} onChange={e=>set('bio',e.target.value)}/></label>
   <div className="form-grid"><label>Байршил<input maxLength={200} value={profile.location} onChange={e=>set('location',e.target.value)}/></label><label>Туршлага (жил)<input type="number" min="0" max="100" value={profile.experience_years??''} onChange={e=>set('experience_years',e.target.value)}/></label><label>Вебсайтын холбоос<input type="url" maxLength={500} value={profile.website} onChange={e=>set('website',e.target.value)}/></label><label>Сошиал холбоос<input type="url" maxLength={500} value={profile.social} onChange={e=>set('social',e.target.value)}/></label></div>
   <label>Ажил авах төлөв<select value={profile.availability} onChange={e=>set('availability',e.target.value)}>{Object.entries(availabilityLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <p>Зөвхөн нийтэд харуулах мэдээлэл, зураг оруулна уу. Баг, зөвшөөрлийн мэдээллийг гүйцэтгэгч өөрөө нийтэлнэ.</p>
   <MediaFields labels={{logo:'Лого',cover:'Нүүр зураг'}} data={studio} change={changeStudio}/>
   <Fields labels={studioLabels} data={studio} change={changeStudio}/>
   <Calendar dates={studio.dates} change={days=>changeStudio('dates',days)}/>
   <div className="provider-editor-portfolio"><Heading title="Хийсэн ажлууд / портфолио" action={<button type="button" className="btn secondary small" disabled={profile.portfolio.length>=20||busy} onClick={()=>set('portfolio',[...profile.portfolio,emptyWork()])}>+ Ажил нэмэх</button>}/>
    {profile.portfolio.map((work,i)=><div key={i} className="provider-work"><div className="split"><b>Төсөл {i+1}</b><button type="button" className="btn secondary small" disabled={busy} onClick={()=>set('portfolio',profile.portfolio.filter((_,j)=>i!==j))}>Хасах</button></div><label>Нэр<input required maxLength={200} value={work.title} onChange={e=>workSet(i,'title',e.target.value)}/></label><label>Он, хугацаа<input maxLength={40} value={work.year} onChange={e=>workSet(i,'year',e.target.value)}/></label><label>Тайлбар<textarea maxLength={2000} value={work.description} onChange={e=>workSet(i,'description',e.target.value)}/></label><Fields labels={workLabels} data={work} change={(k,v)=>workSet(i,k,v)}/>
    <PortfolioUpload work={work} change={photos=>workSet(i,'photos',photos)}/>
    <label>Зургийн холбоосууд · мөр бүрд нэг, дээд тал нь 8<textarea value={(work.photos||[]).join('\n')} onChange={e=>workSet(i,'photos',e.target.value.split('\n'))}/></label>
    <MediaFields labels={{before:'Өмнөх зураг',after:'Дараах зураг',video:'Видео танилцуулга'}} data={work} change={(k,v)=>workSet(i,k,v)}/>
    <label>Төслийн холбоос<input type="url" maxLength={500} value={work.url} onChange={e=>workSet(i,'url',e.target.value)}/></label></div>)}
   </div>{error&&<p className="error" role="alert">{error}</p>}{saved&&<p role="status" className="provider-verified">Хадгалагдлаа.</p>}<button className="btn" disabled={busy} type="submit">{busy?'Хадгалж байна…':'Профайл хадгалах'}</button>
  </form>
 </section>;
}

const studioLabels={team:'Багийн гишүүд',licenses:'Сертификат, тусгай зөвшөөрөл',regions:'Ажиллах бүс',rates:'Үнийн мэдээлэл'};
const workLabels={area:'Талбай (м²)',budget:'Төсөв (₮)',duration:'Гүйцэтгэсэн хугацаа',materials:'Ашигласан материал',partners:'Хамтран ажилласан байгууллагууд'};
function Fields({labels,data,change}){
 return <div className="form-grid">{Object.entries(labels).map(([k,title])=>
  <label key={k}>{title}<input maxLength={labels===studioLabels?800:300} value={data[k]||''} onChange={e=>change(k,e.target.value)}/></label>
 )}</div>
}
function Facts({labels,data}){
 return <dl className="studio-facts">{Object.entries(labels).map(([k,title])=>data[k]&&<div key={k}><dt>{title}</dt><dd>{data[k]}</dd></div>)}</dl>
}
function Metrics({p}){
 return <div className="studio-metrics"><span>{p.completed||0} төсөл дуусгасан</span>
 {p.rating!=null&&<span>★ {p.rating} / 5 · {p.review_count} үнэлгээ</span>}
 {p.minutes!=null&&<span title="Хариулсан яриа бүрийн эхний хариуны дундаж хугацаа">Дундаж хариу · {p.minutes<1?'1 минутаас бага':p.minutes<60?p.minutes+' мин':Math.round(p.minutes/6)/10+' цаг'}</span>}</div>
}
function MediaFields({labels,data,change}){
 return <div className="form-grid">{Object.entries(labels).map(([k,title])=>
  <div key={k}><label>{title} · холбоос<input type="text" maxLength={500} value={data[k]||''} onChange={e=>change(k,e.target.value)}/></label>
  {k!=='video'&&<Picture onSave={file=>change(k,file.url)}/>}</div>
 )}</div>
}
function Calendar({dates=[],change,provider,canRequest}){
 const [month,setMonth]=useState(()=>new Date(Date.now()+8*3600000).toISOString().slice(0,7));
 const [selected,select]=useState('');
 const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 const start=new Date(month+'-01T00:00:00Z');
 const shift=n=>setMonth(new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+n,1)).toISOString().slice(0,7));
 const days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
 return <section className="studio-calendar">
 <h3>Ажил авах боломжтой өдрүүд</h3>
 <p>{change?'Сул өдрөө сонгоно уу. Дахин дарвал хасагдана.':'Цэнхэр өдрүүдэд хүсэлт илгээх боломжтой. Хүсэлт илгээхэд тухайн өдөр түр захиалагдана.'}</p>
 <div className="split"><button type="button" disabled={month<=today.slice(0,7)} aria-label="Өмнөх сар" onClick={()=>shift(-1)}>‹</button><strong>{month}</strong><button type="button" aria-label="Дараагийн сар" onClick={()=>shift(1)}>›</button></div>
 <div className="studio-days">{['Да','Мя','Лх','Пү','Ба','Бя','Ня'].map(d=><span key={d}>{d}</span>)}
 {Array.from({length:days},(_,i)=>{
  const day=month+'-'+String(i+1).padStart(2,'0'),open=dates.includes(day);
  return <button type="button" key={day} aria-label={day} style={i===0?{gridColumnStart:(start.getUTCDay()+6)%7+1}:undefined} disabled={day<today||(!change&&!open)} aria-pressed={change?open:selected===day} className={open?'available':''} onClick={()=>change?change(open?dates.filter(d=>d!==day):[...dates,day]):select(day)}>{i+1}</button>
 })}</div>
 {!change&&!dates.some(d=>d.startsWith(month)&&d>=today)&&<p>Энэ сард сул өдөр зарлаагүй.</p>}
 {canRequest&&selected.startsWith(month)&&<ButtonLink href={requestUrl(provider,'Хүссэн өдөр: '+selected)+'&booked_day='+selected}>{selected} · Хүсэлт илгээх</ButtonLink>}
 </section>
}
function requestUrl(id,options){return '/orders/new?'+new URLSearchParams({provider:id,options})}
function WorkMedia({work,provider,canRequest}){
 const [split,setSplit]=useState(50),[index,setIndex]=useState(0);
 const photos=work.photos||[];
 return <>
 {photos.length>0&&<><a href={photos[index]} target="_blank" rel="noreferrer"><img className="studio-photo" src={photos[index]} alt={work.title} loading="lazy" referrerPolicy="no-referrer"/></a>
 {photos.length>1&&<div className="studio-thumbs">{photos.map((url,i)=><button key={i} type="button" aria-pressed={index===i} onClick={()=>setIndex(i)}><img src={url} alt={'Зураг '+(i+1)} loading="lazy" referrerPolicy="no-referrer"/></button>)}</div>}</>}
 {work.before&&work.after?<div className="studio-pair">
 <img src={work.after} alt="Дараа" loading="lazy" referrerPolicy="no-referrer"/>
 <img src={work.before} alt="Өмнө" style={{clipPath:'inset(0 '+(100-split)+'% 0 0)'}} loading="lazy" referrerPolicy="no-referrer"/>
 <label>Өмнө ↔ Дараа<input type="range" value={split} onChange={e=>setSplit(+e.target.value)}/></label></div>:null}
 <Facts data={work} labels={workLabels}/>
 {work.video&&<a className="link" href={work.video} target="_blank" rel="noreferrer">Видео үзэх ↗</a>}
 {canRequest&&<div className="actions"><ButtonLink href={requestUrl(provider,'Жишиг төсөл: '+work.title)}>Үнийн санал авах →</ButtonLink></div>}
 </>
}


function PortfolioUpload({work,change}){
 const photos=(work.photos||[]).filter(Boolean);
 return <div>
 {photos.length<8&&<Picture onSave={file=>change([...photos,file.url])}/>}
 <div className="store-pics">{photos.map((src,i)=><button key={i} type="button" onClick={()=>change(photos.filter((_,j)=>j!==i))} aria-label={'Зураг '+(i+1)+' хасах'}><img src={src} referrerPolicy="no-referrer" alt=""/>×</button>)}</div>
 </div>
}
function Credential(){
 const [doc,reload]=useData('/credential');
 return <details className="panel"><summary>Гэрчилгээ, тусгай зөвшөөрөл шалгуулах</summary>
 <p>Зөвхөн админ баримтыг шалгана. Баталсны дараа баримтын нэр профайлд харагдана.</p>
 {doc?.label&&<p>{doc.label} · {doc.approved?'Баталсан':'Шалгаж байна'}</p>}
 <AsyncForm label="Шалгуулах" onSave={async v=>{
 const file=await upload(v.document);
 await post('/credential',{document:file.id,label:v.label});await reload()
 }}>
 <Field label="Баримтын нэр" name="label" max={160}/>
 <label>PDF, PNG, JPG · 4 МБ хүртэл<input required type="file" name="document" accept=".pdf,.png,.jpg,.jpeg"/></label></AsyncForm>
 </details>
}
