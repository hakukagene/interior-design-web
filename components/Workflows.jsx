'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api,categories,money,statuses} from '../lib/api';
import {withNext} from '../lib/session';
import {ButtonLink,Empty} from './UI';

export const workTypes={direct:'Шууд захиалга',rfq:'Үнийн санал',tender:'Тендер'};
export function workStatus(o){
 if(o.status==='selected')return ({planning:'Нөхцөл батлах',active:'Хэрэгжиж буй',inspection:'Хүлээн авах',completed:'Дууссан'})[o.project_status]||'Гүйцэтгэгч сонгосон';
 if(['cancelled','declined'].includes(o.status))return statuses[o.status];
 if(o.status==='closed')return o.type==='tender'?'Сонгон шалгаруулах':'Хаагдсан';
 return o.type==='direct'?'Хариу хүлээж байна':'Санал авч байна';
}
export const deadlineLabel=value=>value?new Date(value).toLocaleDateString('mn-MN',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit'}):'';
function Status({order}){return <span className={'work-status '+order.status}><i/>{workStatus(order)}</span>}
export function FlowHeader({title,description,children}){return <div className="work-page-heading"><div><h1>{title}</h1><p>{description}</p></div>{children&&<div className="work-heading-actions">{children}</div>}</div>}
export function Tabs({items,value,onChange}){return <nav className="work-tabs" aria-label="Жагсаалтын хэсгүүд">{items.map(([id,label,count])=><button type="button" key={id} className={value===id?'active':''} aria-pressed={value===id} onClick={()=>onChange(id)}>{label}{count!=null&&<span>{count}</span>}</button>)}</nav>}
function WorkCard({order:o,project=false,canOpen=false,guest=false}){
 const [expanded,setExpanded]=useState(false);
 return <article className="work-card">
  <div className="work-card-heading"><span className="work-type">{workTypes[o.type]} · {categories[o.cat]}</span><Status order={o}/></div>
  <h3>{o.title}</h3>
  <p className={'work-description'+(expanded?' expanded':'')}>{o.description}</p>
  <dl className="work-meta">
   <div><dt>Байршил</dt><dd>{o.loc}</dd></div>
   <div><dt>{o.status==='selected'&&o.agreed_price!=null?'Тохирсон үнэ':'Төсөв'}</dt><dd>{money(o.status==='selected'&&o.agreed_price!=null?o.agreed_price:o.budget)}</dd></div>
   {o.deadline&&<div><dt>Тендер хаах</dt><dd>{deadlineLabel(o.deadline)}</dd></div>}
   {project&&o.selected_provider&&<div><dt>Гүйцэтгэгч</dt><dd>{o.selected_provider}</dd></div>}
  </dl>
  {project&&o.status==='selected'&&o.project_progress!=null&&<div className="work-card-progress"><div className="split"><span>Батлагдсан гүйцэтгэл</span><b>{o.project_progress}%</b></div><div className="lifecycle-progress"><span style={{width:o.project_progress+'%'}}/></div></div>}
  <div className="work-card-actions">
   <button type="button" className="work-text-button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Товчлох ↑':'Ажлын тайлбар ↓'}</button>
   {canOpen?<ButtonLink href={'/orders/'+o.id}>{project&&o.status==='selected'?'Төслийг удирдах':['closed','selected'].includes(o.status)?'Санал, үр дүн':'Дэлгэрэнгүй'} →</ButtonLink>:guest?<ButtonLink href={withNext('/login','/orders/'+o.id)} secondary>Нэвтрэх →</ButtonLink>:null}
  </div>
 </article>;
}
function WorkList({rows,project,canOpen,guest,empty}){
 const [limit,setLimit]=useState(8);
 return <>{rows.length?<div className="work-list">{rows.slice(0,limit).map(o=><WorkCard key={o.id} order={o} project={project} canOpen={canOpen(o)} guest={guest}/>)}</div>:<div className="work-empty"><Empty text={empty}/></div>}{rows.length>limit&&<div className="load-more"><button className="btn secondary" onClick={()=>setLimit(n=>n+8)}>Цааш үзэх</button></div>}</>;
}
// A plan the customer saved in the planner but has not published. It exists only in customer_plans, not as an order.
function DraftPlan({plan}){
 return <article className="work-card">
  <div className="work-card-heading"><span className="work-type">Төсөл төлөвлөгч · {plan.space}</span><span className="work-status draft"><i/>Ноорог</span></div>
  <h3>{plan.title}</h3>
  <dl className="work-meta">
   <div><dt>Байршил</dt><dd>{plan.location}</dd></div>
   <div><dt>Талбай</dt><dd>{plan.area} м²</dd></div>
   <div><dt>Тооцоолсон төсөв</dt><dd>{money(plan.total)}</dd></div>
  </dl>
  <p className="muted">Хадгалсан ч нийтлээгүй байна. Нийтэлсний дараа гүйцэтгэгчид үнийн санал илгээнэ.</p>
  <div className="work-card-actions"><span/><ButtonLink href="/planner">Үргэлжлүүлж нийтлэх →</ButtonLink></div>
 </article>;
}
function HowItWorks({project=false}){
 const steps=project?[['Хүсэлт илгээх','Үйлчилгээ эсвэл гүйцэтгэгч сонгоно.'],['Санал тохирох','Үнэ, хугацааг харьцуулж сонгоно.'],['Ажлаа хянах','Сонгосон ажлын мэдээлэл, чатыг нээнэ.']]:[['Ажлаа зарлах','Ажлын тайлбар, төсөв, хугацаа.'],['Санал хүлээн авах','Гүйцэтгэгч үнэ, хугацааны санал илгээнэ.'],['Гүйцэтгэгч сонгох','Тендер хаагдсаны дараа саналуудыг харьцуулна.']];
 return <aside className="work-guide"><h2>{project?'Төсөл хэрхэн эхлэх вэ?':'Тендер хэрхэн явагдах вэ?'}</h2>{steps.map(([t,d],i)=><div className="work-guide-step" key={t}><span>{i+1}</span><div><h3>{t}</h3><p>{d}</p></div></div>)}{!project&&<p className="work-guide-note">Энгийн үнийн саналыг хугацаа дуусахыг хүлээлгүй сонгох боломжтой. Тендерийн санал хаагдах хүртэл захиалагчид харагдахгүй.</p>}</aside>;
}

export function Projects({user,orders=[]}){
 const customer=user?.role==='customer';
 const [plan,setPlan]=useState(null);
 useEffect(()=>{if(!customer)return;let live=true;api('/customer-plan').then(r=>{if(!live)return;setPlan(r.plan);if(r.plan)setTab(t=>t==='selected'&&!selectedCount?'pending':t)}).catch(()=>{});return()=>{live=false}},[customer]);
 const own=orders.filter(o=>user?.role==='admin'||user?.role==='customer'&&o.owner_id===user.id||['org','free'].includes(user?.role)&&(o.selected_id===user.id||o.type==='direct'&&o.target_id===user.id));
 const selected=own.filter(o=>o.status==='selected'&&o.project_status!=='completed'),completed=own.filter(o=>o.status==='selected'&&o.project_status==='completed');
 // Customers also see their own RFQs and tenders (a published plan becomes an RFQ) while offers come in.
 const pending=own.filter(o=>customer?o.status==='open'||o.type==='tender'&&o.status==='closed':o.type==='direct'&&o.status==='open');
 const planPublished=!!plan&&own.some(o=>['rfq','tender'].includes(o.type)&&o.title===plan.title);
 // Once published, the plan is listed as its RFQ, so the draft card is only for unpublished plans.
 const draft=customer&&plan&&!planPublished;
 const [tab,setTab]=useState(()=>selected.length||!pending.length?'selected':'pending');
 const selectedCount=selected.length;
 const stopped=own.filter(o=>o.type==='direct'&&['cancelled','declined'].includes(o.status));
 const rows=tab==='selected'?selected:tab==='completed'?completed:tab==='stopped'?stopped:pending;
 return <section className="work-page">
  <FlowHeader title={user?'Миний төслүүд':'Төслүүд'} description="Захиалсан болон гүйцэтгэгч сонгосон ажлуудаа нэг дороос удирдаарай.">{(!user||user.role==='customer')&&<><ButtonLink href="/providers">Гүйцэтгэгч олох →</ButtonLink></>}{user&&<ButtonLink href="/messages" secondary>Мессеж</ButtonLink>}</FlowHeader>
  <div className="work-layout">
   <div className="work-main">
{!user?<div className="work-welcome"><h2>Төслөө удирдах</h2><p>Өөрийн ажлын хүсэлт, сонгосон гүйцэтгэгч болон захиалгын мэдээллийг үзэхийн тулд нэвтэрнэ үү.</p><ButtonLink href={withNext('/login','/projects')}>Нэвтрэх</ButtonLink></div>:<>
     <Tabs items={[['selected','Идэвхтэй төсөл',selected.length],['pending',customer?'Санал хүлээж буй':'Шууд хүсэлт',pending.length+(draft?1:0)],['completed','Дууссан төсөл',completed.length],...(stopped.length?[['stopped','Цуцалсан, татгалзсан',stopped.length]]:[])]} value={tab} onChange={setTab}/>
     {tab==='pending'&&draft&&<div className="work-list"><DraftPlan plan={plan}/></div>}
     {!(tab==='pending'&&draft&&!rows.length)&&<WorkList key={tab} rows={rows} project canOpen={()=>true} empty={tab==='completed'?'Дууссан төсөл байхгүй.':tab==='selected'?'Идэвхтэй төсөл байхгүй.':(customer?'Санал хүлээж буй хүсэлт, тендер байхгүй.':'Хариу хүлээж буй шууд хүсэлт байхгүй.')}/>}
     {user.role==='customer'&&<Link href="/tenders?view=mine" className="work-secondary-link">Миний тендер, үнийн санал →</Link>}
    </>}
   </div>
   <HowItWorks project/>
  </div>
 </section>;
}
export function Tenders({items=[],orders=[],user,initialView}){
 const [view,setView]=useState(initialView==='mine'&&user?.role==='customer'?'mine':'open');
 const [kind,setKind]=useState('all'),[search,setSearch]=useState(''),[cat,setCat]=useState('');
 const mine=user?.role==='customer'?orders.filter(o=>o.owner_id===user.id&&o.type!=='direct'):[];
 const source=view==='mine'?mine:items;
 const rows=source.filter(o=>(kind==='all'||o.type===kind)&&(!cat||String(o.cat)===cat)&&(!search||[o.title,o.description,o.loc,categories[o.cat]].join(' ').toLowerCase().includes(search.trim().toLowerCase())));
 const canOpen=o=>user?.role==='admin'||['org','free'].includes(user?.role)||mine.some(m=>m.id===o.id);
 return <section className="work-page">
  <FlowHeader title="Тендер ба үнийн санал" description="Шинэ ажил зарлах, нээлттэй ажлууд олох, гүйцэтгэгчийн санал авах.">{(!user||user.role==='customer')&&<><ButtonLink href="/rfq/new" secondary>Үнийн санал авах</ButtonLink><ButtonLink href="/tenders/new">+ Тендер зарлах</ButtonLink></>}</FlowHeader>
  <div className="work-layout">
   <div className="work-main">
    <Tabs items={[[ 'open','Нээлттэй ажлууд',items.length],...(user?.role==='customer'?[['mine','Миний зарласан ажил',mine.length]]:[])]} value={view} onChange={setView}/>
    <div className="work-filters">
     <input type="search" aria-label="Ажил хайх" placeholder="Ажлын нэр, байршил хайх…" value={search} onChange={e=>setSearch(e.target.value)}/>
     <select aria-label="Ажлын төрөл" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">Бүх төрөл</option><option value="tender">Тендер</option><option value="rfq">Үнийн санал</option></select>
     <select aria-label="Ангилал" value={cat} onChange={e=>setCat(e.target.value)}><option value="">Бүх ангилал</option>{categories.map((c,i)=><option key={i} value={i}>{c}</option>)}</select>
    </div>
    <p className="work-result-count" role="status">{rows.length} ажил</p>
    <WorkList key={view+kind+cat+search} rows={rows} canOpen={canOpen} guest={!user} empty="Тохирох ажил олдсонгүй."/>
   </div>
   <HowItWorks/>
  </div>
 </section>;
}

