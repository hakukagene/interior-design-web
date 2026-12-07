'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {ProjectManager} from './ProjectManager';
import {workStatus,workTypes,deadlineLabel} from './Workflows';
import {api,money,types,statuses,kinds,categories} from '../lib/api';
import {Heading,ButtonLink,Field,CategoryField,AsyncForm,OrderList,Empty} from './UI';
export function Orders({items,user,type}){return <><Heading title={type?types[type]:'Миний захиалгууд'} action={user.role==='customer'&&<div className="actions"><ButtonLink href="/marketplace" secondary>Шууд захиалга</ButtonLink><ButtonLink href="/rfq/new">RFQ</ButtonLink><ButtonLink href="/tenders/new" secondary>Тендер</ButtonLink></div>}/><OrderList items={type?items.filter(o=>o.type===type):items}/></>}
export function NewOrder({type,listing,provider}){
 const router=useRouter();
 const heading=type==='tender'?'Шинэ тендер зарлах':type==='rfq'?'Үнийн санал авах':'Ажлын хүсэлт илгээх';
 return <section className="work-form-page"><Link className="link provider-back" href={type==='direct'?'/providers':'/tenders'}>← Буцах</Link><Heading title={heading} sub={provider?'Гүйцэтгэгч: '+provider.name:listing?listing.title:'Ажлынхаа үндсэн мэдээллийг бөглөнө үү.'}/>
 <div className="panel work-form-panel"><AsyncForm label={type==='tender'?'Тендер нийтлэх':type==='rfq'?'Үнийн саналын хүсэлт нийтлэх':'Хүсэлт илгээх'} onSave={async v=>{const order=await api('/orders',{method:'POST',body:{...v,type,listing_id:listing?.id,provider_id:provider?.id}});router.push('/orders/'+order.id)}}>
  <h3>Ажлын мэдээлэл</h3><Field name="title" label="Ажлын нэр" defaultValue={listing?.title}/><CategoryField defaultValue={listing?.cat}/>
  <Field name="description" label="Ямар ажил хийлгэх вэ?" type="textarea"/>
  <h3 className="work-form-section">Төсөв ба байршил</h3><div className="form-grid"><Field name="budget" label="Төсөв (₮)" type="number" min={0} max={2000000000} defaultValue={listing?.price}/><Field name="loc" label="Байршил" defaultValue={listing?.loc||provider?.location}/></div>
  {type==='tender'&&<><Field name="deadline" label="Санал хүлээн авах эцсийн өдөр" type="date"/><p className="muted">Тендер хаагдсаны дараа ирсэн саналуудыг харьцуулж гүйцэтгэгч сонгоно.</p></>}
  {type==='rfq'&&<p className="muted">Санал ирмэгц харьцуулж гүйцэтгэгч сонгож болно.</p>}
 </AsyncForm></div></section>;
}
export function OrderDetail({id,user}){
 const [order,setOrder]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=async()=>{try{setOrder(await api('/orders/'+id));setError('')}catch(e){setError(e.message)}};
 useEffect(()=>{load()},[id]);
 if(!order)return <p className={error?'error':'loading'}>{error||'Уншиж байна…'}</p>;
 const owner=order.owner_id===user.id,provider=['org','free'].includes(user.role),selected=order.status==='selected',sealed=order.type==='tender'&&order.status==='open'&&owner;
 const canAccept=owner&&(order.type==='tender'?order.status==='closed':order.status==='open');
 const back=selected||order.type==='direct'?'/projects':'/tenders';
 const myQuote=provider&&order.quotes.length>0;
 return <section className="work-detail">
 <Link className="link provider-back" href={back}>← {back==='/projects'?'Төслүүд':'Тендер ба үнийн санал'}</Link>
 <div className="work-page-heading"><div><span className="work-type">{workTypes[order.type]}</span><h1>{order.title}</h1><p>{workStatus(order)}</p></div></div>
 {error&&<p className="error" role="alert">{error}</p>}
 <div className="work-detail-steps" aria-label="Захиалгын төлөв">{['Хүсэлт үүсгэсэн',order.type==='tender'?'Санал хүлээн авах':'Санал тохирох','Гүйцэтгэгч сонгох'].map((s,i)=><div key={s} className={i===0||selected||i===1&&order.status==='closed'?'done':i===1?'current':'waiting'}><span>{i===0||selected||i===1&&order.status==='closed'?'✓':i+1}</span><b>{s}</b></div>)}</div>
 <div className="panel work-detail-info"><h3>Ажлын мэдээлэл</h3><p className="provider-long-text">{order.description}</p><dl className="work-meta"><div><dt>Ангилал</dt><dd>{categories[order.cat]}</dd></div><div><dt>Байршил</dt><dd>{order.loc}</dd></div><div><dt>Төсөв</dt><dd>{money(order.budget)}</dd></div>{order.deadline&&<div><dt>Тендер хаах</dt><dd>{deadlineLabel(order.deadline)}</dd></div>}</dl></div>
 <div className="panel work-quotes"><Heading title={provider?'Миний үнийн санал':'Үнийн саналууд'} sub={sealed?'Тендер хаагдсаны дараа саналууд харагдана.':undefined}/>
 {owner&&!sealed&&order.quotes.length>1&&<div className="lifecycle-table-wrap"><table className="lifecycle-table"><thead><tr><th>Гүйцэтгэгч</th><th>Үнэ</th><th>Хугацаа</th><th>Туршлага</th><th>Баталгаажуулалт</th></tr></thead><tbody>{[...order.quotes].sort((a,b)=>a.price-b.price).map(q=><tr key={q.id}><td><Link className="link" href={'/providers/'+q.provider_id}>{q.provider}</Link></td><td>{money(q.price)}</td><td>{q.days} өдөр</td><td>{q.experience_years==null?'—':q.experience_years+' жил'}</td><td>{q.provider_verified?'Баталгаажсан':'Баталгаажаагүй'}</td></tr>)}</tbody></table></div>}{sealed?<p className="work-guide-note">Санал хүлээн авах хугацаа дуусаагүй байна.</p>:order.quotes.length?<div className="work-quote-list">{order.quotes.map(q=><article className="work-quote" key={q.id}><div><h3><Link className="link" href={'/providers/'+q.provider_id}>{q.provider}</Link></h3><p className="provider-long-text">{q.description}</p></div><div className="work-quote-price"><b>{money(q.price)}</b><span>{q.days} өдөр</span>{canAccept&&<button className="btn small" disabled={busy} onClick={async()=>{if(!confirm('Энэ гүйцэтгэгчийг сонгох уу?'))return;setBusy(true);try{await api('/orders/'+id+'/accept',{method:'POST',body:{quote_id:q.id}});await load()}catch(e){setError(e.message)}finally{setBusy(false)}}}>Сонгох</button>}</div></article>)}</div>:<Empty text={provider?'Та санал илгээгээгүй байна.':'Одоогоор харагдах санал байхгүй.'}/>}
 {provider&&order.status==='open'&&!myQuote&&<AsyncForm label="Үнийн санал илгээх" onSave={async v=>{await api('/orders/'+id+'/quotes',{method:'POST',body:v});await load()}}><div className="form-grid"><Field name="price" label="Үнэ (₮)" type="number" min={1} max={2000000000}/><Field name="days" label="Хугацаа (өдөр)" type="number" min={1} max={3650}/></div><Field name="description" label="Ажлын санал" type="textarea"/></AsyncForm>}
 </div>
 {selected&&order.selected_id&&<div className="panel"><Heading title="Гүйцэтгэгч сонгогдсон"/><p>Тохирсон үнэ: <strong>{money(order.agreed_price)}</strong></p><ButtonLink href={'/providers/'+order.selected_id} secondary>Гүйцэтгэгчийн профайл</ButtonLink></div>}
 {selected&&(owner||order.selected_id===user.id)&&<ProjectManager key={id} id={id}/>}
 {order.peers.length>0&&<Chat order={order} user={user}/>}
 </section>;
}
export function Chat({order,user}){const [peer,setPeer]=useState(order.peers[0]?.id||''),[messages,setMessages]=useState([]),[error,setError]=useState('');const load=async()=>{if(!peer)return;try{setMessages(await api('/orders/'+order.id+'/messages?peer='+encodeURIComponent(peer)));setError('')}catch(e){setError(e.message)}};useEffect(()=>{setMessages([]);load()},[peer,order.id]);return <div className="panel"><Heading title="Захиалгын чат" action={<button className="btn secondary small" onClick={load}>Шинэчлэх</button>}/><label>Харилцагч<select value={peer} onChange={e=>setPeer(e.target.value)}>{order.peers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{error&&<p className="error">{error}</p>}{messages.map(m=><div className={'msg'+(m.sender_id===user.id?' mine':'')} key={m.id}><b>{m.sender}</b><div>{m.body}</div></div>)}<form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;try{await api('/orders/'+order.id+'/messages',{method:'POST',body:{peer,body:new FormData(f).get('body')}});f.reset();await load()}catch(err){setError(err.message)}}}><Field name="body" label="Мессеж" type="textarea" max={4000}/><button className="btn" type="submit">Илгээх</button></form></div>}
export function Messages({items}){return <><Heading title="Мессеж" sub="Захиалгатай холбогдсон чатыг нээнэ үү."/><OrderList items={items}/></>}
