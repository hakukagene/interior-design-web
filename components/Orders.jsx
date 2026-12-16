'use client';
import {TenderFields,TenderPanel,encodeFiles} from './Tender';
import {QuoteComparison} from './Comparison';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {ProjectManager} from './ProjectManager';
import {workStatus,workTypes,deadlineLabel} from './Workflows';
import {api,money,types,categories} from '../lib/api';
import {clearDraft,readDraft,saveDraft,withNext} from '../lib/session';
import {Heading,ButtonLink,Field,CategoryField,AsyncForm,OrderList,Empty} from './UI';
export function Orders({items,user,type}){return <><Heading title={type?types[type]:'Миний захиалгууд'} action={user.role==='customer'&&<div className="actions"><ButtonLink href="/marketplace" secondary>Шууд захиалга</ButtonLink><ButtonLink href="/rfq/new">RFQ</ButtonLink><ButtonLink href="/tenders/new" secondary>Тендер</ButtonLink></div>}/><OrderList items={type?items.filter(o=>o.type===type):items}/></>}
export function NewOrder({preset={},type,listing,provider,user,path}){
 const router=useRouter();
 const [draft]=useState(()=>readDraft(path)||{});
 const unit=(listing?.unit||'').replace(/^[\s/]+/,'');
 const count=Number(preset.qty)>0&&Number(preset.qty)<=1000000?Number(preset.qty):'';
 const [quantity,setQuantity]=useState(draft.quantity||count),[budget,setBudget]=useState(draft.budget??(count&&listing?.price?Math.round(count*listing.price):''));
 const changeQuantity=v=>{setQuantity(v);if(listing?.price)setBudget(Number(v)>0?String(Math.round(Number(v)*listing.price)):'')};
 const heading=type==='tender'?'Шинэ тендер зарлах':type==='rfq'?'Үнийн санал авах':'Ажлын хүсэлт илгээх';
 const submitLabel=!user?'Үргэлжлүүлэх':type==='tender'?'Тендер нийтлэх':type==='rfq'?'Үнийн саналын хүсэлт нийтлэх':'Хүсэлт илгээх';
 const files=useRef(null);
 const save=async v=>{
  if(!user){saveDraft(path,v);router.push(withNext('/register',path));return}
  const {quantity:amount,...values}=v;
  // The provider needs the amount the budget was calculated from.
  if(amount)values.description+='\n\nТоо хэмжээ: '+amount+(unit?' '+unit:'')+(listing.price?' (нэгж үнэ '+money(listing.price)+')':'');
  if(type==="tender")values.files=await encodeFiles(files.current?.files);
  const order=await api('/orders',{method:'POST',body:{...values,quantity:amount,type,listing_id:listing?.id,provider_id:provider?.id}});
  clearDraft();router.push('/orders/'+order.id);
 };
 return <section className="work-form-page"><Link className="link provider-back" href={type==='direct'?'/providers':'/tenders'}>← Буцах</Link><Heading title={heading} sub={provider?'Гүйцэтгэгч: '+provider.name:listing?listing.title:'Ажлынхаа үндсэн мэдээллийг бөглөнө үү.'}/>
 {!user?<p className="work-guide-note">Эхлээд мэдээллээ бөглөөрэй. Илгээхийн өмнө бүртгүүлэх бөгөөд бөглөсөн зүйл тань хадгалагдана.</p>:draft.title?<p className="work-guide-note" role="status">Таны бөглөсөн мэдээлэл хадгалагдсан байна. Шалгаад илгээнэ үү.</p>:null}
 <div className="panel work-form-panel"><AsyncForm label={submitLabel} onSave={save}>
  <h3>Ажлын мэдээлэл</h3><Field name="title" label="Ажлын нэр" defaultValue={draft.title??listing?.title}/><CategoryField defaultValue={draft.cat??listing?.cat}/>
  <Field name="description" label="Ямар ажил хийлгэх вэ?" type="textarea" max={5800} defaultValue={draft.description??preset.options}/>
  <h3 className="work-form-section">Төсөв ба байршил</h3>
  {listing&&<><label>Тоо хэмжээ{unit?' ('+unit+')':''}<input name="quantity" type="number" required min="0.01" max={listing.details?.stock??1000000} step="any" value={quantity} onChange={e=>changeQuantity(e.target.value)}/></label>{listing.price>0&&<p className="muted">Нэгж үнэ: {money(listing.price)}{unit?' / '+unit:''}. Төсвийг тоо хэмжээгээр тооцно, та өөрчилж болно.</p>}</>}
  <div className="form-grid"><label>Төсөв (₮)<input name="budget" type="number" required min="0" max="2000000000" value={budget} onChange={e=>setBudget(e.target.value)}/></label><Field name="loc" label="Байршил" defaultValue={draft.loc??(listing?.loc||provider?.location)}/></div>
  {type==='tender'&&<><TenderFields draft={draft} files={files} user={user}/><Field name="deadline" label="Санал хүлээн авах эцсийн өдөр" type="date" defaultValue={draft.deadline}/><p className="muted">Тендер хаагдсаны дараа ирсэн саналуудыг харьцуулж гүйцэтгэгч сонгоно.</p></>}
  {type==='rfq'&&<p className="muted">Санал ирмэгц харьцуулж гүйцэтгэгч сонгож болно.</p>}
 </AsyncForm></div></section>;
}
function QuoteForm({quote,onSave,onCancel}){return <AsyncForm label={quote?'Өөрчлөлт хадгалах':'Үнийн санал илгээх'} onSave={onSave}><div className="form-grid"><Field name="price" label="Үнэ (₮)" type="number" min={1} max={2000000000} defaultValue={quote?.price}/><Field name="days" label="Хугацаа (өдөр)" type="number" min={1} max={3650} defaultValue={quote?.days}/><Field name="warranty_months" label="Баталгаа (сар)" type="number" required={false} min={0} max={1200} defaultValue={quote?.warranty_months??''}/></div><Field name="description" label="Ажлын санал" type="textarea" max={4000} defaultValue={quote?.description}/>{onCancel&&<button type="button" className="btn secondary small" onClick={onCancel}>Болих</button>}</AsyncForm>}
export function OrderDetail({id,user,peer}){
 const [order,setOrder]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState(false),[projectReady,setProjectReady]=useState(false);
 const load=async()=>{try{setOrder(await api('/orders/'+id));setError('')}catch(e){setError(e.message)}};
 useEffect(()=>{load()},[id]);
 if(!order)return <p className={error?'error':'loading'}>{error||'Уншиж байна…'}</p>;
 const owner=order.owner_id===user.id,provider=['org','free'].includes(user.role),selected=order.status==='selected',sealed=order.type==='tender'&&order.status==='open'&&owner;
 const canAccept=owner&&(order.type==='tender'?order.status==='closed':order.status==='open');
 const back=selected||order.type==='direct'?'/projects':'/tenders';
 const myQuote=provider&&order.quotes.length>0,stopped=['cancelled','declined'].includes(order.status);
 const canCancel=owner&&['open','closed'].includes(order.status),canDecline=provider&&order.type==='direct'&&order.target_id===user.id&&order.status==='open';
 // Reload first so the page shows the current state, then keep the error visible.
 const run=async(path,body)=>{setBusy(true);let failure='';try{await api('/orders/'+id+path,{method:'POST',body})}catch(e){failure=e.message}await load();if(failure)setError(failure);setBusy(false)};
 return <section className="work-detail">
 <Link className="link provider-back" href={back}>← {back==='/projects'?'Төслүүд':'Тендер ба үнийн санал'}</Link>
 <div className="work-page-heading"><div><span className="work-type">{workTypes[order.type]}</span><h1>{order.title}</h1><p>{workStatus(order)}</p></div>{(canCancel||canDecline)&&<div className="work-heading-actions">{canCancel&&<button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(confirm('«'+order.title+'» хүсэлтийг цуцлах уу? Цуцалсны дараа сэргээх боломжгүй, шинээр үүсгэнэ.'))run('/cancel')}}>Хүсэлт цуцлах</button>}{canDecline&&<button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(confirm('«'+order.title+'» хүсэлтээс татгалзах уу? Захиалагчид татгалзсан гэж харагдана.'))run('/decline')}}>Хүсэлтээс татгалзах</button>}</div>}</div>
 {error&&<p className="error" role="alert">{error}</p>}
 {stopped?<div className="panel"><p>{order.status==='cancelled'?(owner?'Та энэ хүсэлтийг цуцалсан.':'Захиалагч энэ хүсэлтийг цуцалсан.'):owner?'Гүйцэтгэгч энэ хүсэлтээс татгалзсан. Өөр гүйцэтгэгчид хүсэлт илгээх эсвэл нээлттэй үнийн санал авах боломжтой.':'Та энэ хүсэлтээс татгалзсан.'}</p>{owner&&<div className="actions"><ButtonLink href="/providers" secondary>Гүйцэтгэгч хайх</ButtonLink><ButtonLink href="/rfq/new">Үнийн санал авах</ButtonLink></div>}</div>:<div className="work-detail-steps" aria-label="Захиалгын төлөв">{['Хүсэлт үүсгэсэн',order.type==='tender'?'Санал хүлээн авах':'Санал тохирох','Гүйцэтгэгч сонгох'].map((s,i)=><div key={s} className={i===0||selected||i===1&&order.status==='closed'?'done':i===1?'current':'waiting'}><span>{i===0||selected||i===1&&order.status==='closed'?'✓':i+1}</span><b>{s}</b></div>)}</div>}
 <div className="panel work-detail-info"><h3>Ажлын мэдээлэл</h3><p className="provider-long-text">{order.description}</p><dl className="work-meta"><div><dt>Ангилал</dt><dd>{categories[order.cat]}</dd></div><div><dt>Байршил</dt><dd>{order.loc}</dd></div><div><dt>Төсөв</dt><dd>{money(order.budget)}</dd></div>{order.deadline&&<div><dt>Тендер хаах</dt><dd>{deadlineLabel(order.deadline)}</dd></div>}</dl></div>
 {order.type==="tender"&&<TenderPanel order={order} owner={owner} provider={provider} busy={busy} run={run}/>}
 <div className="panel work-quotes"><Heading title={provider?'Миний үнийн санал':'Үнийн саналууд'} sub={sealed?'Тендер хаагдсаны дараа саналууд харагдана.':undefined}/>
 {owner&&!sealed&&order.quotes.length>1&&<QuoteComparison quotes={order.quotes}/> }{sealed?<p className="work-guide-note">Санал хүлээн авах хугацаа дуусаагүй байна.</p>:order.quotes.length?<div className="work-quote-list">{order.quotes.map(q=><article className="work-quote" key={q.id}><div><h3><Link className="link" href={'/providers/'+q.provider_id}>{q.provider}</Link></h3><p className="provider-long-text">{q.description}</p></div><div className="work-quote-price"><b>{money(q.price)}</b><span>{q.days} өдөр</span>{q.warranty_months!=null&&<span>Баталгаа · {q.warranty_months} сар</span>}{canAccept&&<button className="btn small" disabled={busy} onClick={()=>{if(confirm(q.provider+' — '+money(q.price)+', '+q.days+' өдөр. Энэ гүйцэтгэгчийг сонгох уу?'))run('/accept',{quote_id:q.id,version:q.version})}}>Сонгох</button>}</div></article>)}</div>:<Empty text={provider?'Та санал илгээгээгүй байна.':'Одоогоор харагдах санал байхгүй.'}/>}
 {provider&&order.status==='open'&&(!myQuote?<QuoteForm onSave={async v=>{await api('/orders/'+id+'/quotes',{method:'POST',body:v});await load()}}/>:editing?<QuoteForm quote={order.quotes[0]} onCancel={()=>setEditing(false)} onSave={async v=>{await api('/orders/'+id+'/quotes',{method:'PATCH',body:v});await load();setEditing(false)}}/>:<div className="actions"><button type="button" className="btn secondary" onClick={()=>setEditing(true)}>Саналаа засах</button></div>)}
 </div>
 {selected&&order.selected_id&&<div className="panel"><Heading title="Гүйцэтгэгч сонгогдсон"/><p>Тохирсон үнэ: <strong>{money(order.agreed_price)}</strong></p><ButtonLink href={'/providers/'+order.selected_id} secondary>Гүйцэтгэгчийн профайл</ButtonLink></div>}
 {selected&&(owner||order.selected_id===user.id)&&<ProjectManager key={id} id={id} onReady={()=>setProjectReady(true)}/>}
 {order.peers.length>0&&<Chat order={order} user={user} initialPeer={peer} settled={projectReady||!selected||!(owner||order.selected_id===user.id)}/>}
 </section>;
}
// `settled` is true once the project section above has loaded, so scrolling lands on the chat.
export function Chat({order,user,initialPeer,settled}){const root=useRef(null),linked=order.peers.some(p=>p.id===initialPeer);useEffect(()=>{if(linked&&settled)root.current?.scrollIntoView({block:'start'})},[linked,settled]);const [peer,setPeer]=useState(linked?initialPeer:order.peers[0]?.id||''),[messages,setMessages]=useState([]),[error,setError]=useState('');const load=async()=>{if(!peer)return;try{setMessages(await api('/orders/'+order.id+'/messages?peer='+encodeURIComponent(peer)));setError('')}catch(e){setError(e.message)}};useEffect(()=>{setMessages([]);load()},[peer,order.id]);return <div ref={root} className="panel chat-panel"><Heading title="Захиалгын чат" action={<button className="btn secondary small" onClick={load}>Шинэчлэх</button>}/><label>Харилцагч<select value={peer} onChange={e=>setPeer(e.target.value)}>{order.peers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{error&&<p className="error">{error}</p>}{messages.map(m=><div className={'msg'+(m.sender_id===user.id?' mine':'')} key={m.id}><b>{m.sender}</b><div>{m.body}</div></div>)}<form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;try{await api('/orders/'+order.id+'/messages',{method:'POST',body:{peer,body:new FormData(f).get('body')}});f.reset();await load()}catch(err){setError(err.message)}}}><Field name="body" label="Мессеж" type="textarea" max={4000}/><button className="btn" type="submit">Илгээх</button></form></div>}
const messageTime=v=>new Date(v).toLocaleString('mn-MN',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
export function Messages({items}){return <><Heading title="Мессеж" sub="Захиалга бүрийн чатын сүүлийн мессеж."/><div className="panel">{items.length?items.map(c=><Link key={c.order_id+c.peer_id} className={'conversation'+(c.unread?' unread':'')} href={'/orders/'+c.order_id+'?peer='+c.peer_id}><div><h3>{c.peer}</h3><span className="muted">{c.title}</span><p>{c.mine?'Та: ':''}{c.body}</p></div><div className="conversation-side"><time dateTime={c.created_at}>{messageTime(c.created_at)}</time>{c.unread>0&&<span className="unread-count" aria-label={c.unread+' уншаагүй мессеж'}>{c.unread}</span>}</div></Link>):<Empty text="Мессеж хараахан байхгүй. Захиалга эсвэл төслийн хуудсаа нээж чат эхлүүлнэ үү."/>}</div></>}


