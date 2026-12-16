'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api,money} from '../lib/api';

export async function encodeFiles(list){
 const files=Array.from(list||[]);
 if(files.length>5||files.reduce((n,f)=>n+f.size,0)>6*1024*1024)throw Error('5 хүртэл файл, нийлбэр хэмжээ 6 МБ-аас ихгүй байна.');
 return Promise.all(files.map(file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(Error('Файл уншиж чадсангүй'));
  reader.onload=()=>resolve({name:file.name,data:reader.result.split(',')[1]});
  reader.readAsDataURL(file);
 })));
}
const criteria=[['price','Үнэ',50],['day','Хугацаа',30],['warranty','Баталгаа',20]];
export function TenderFields({draft,user,files}){
 const [weights,set]=useState(()=>criteria.map(([k,,n])=>draft[k+'Weight']??n));
 const total=weights.reduce((s,x)=>s+Number(x),0);
 return <div className="td-section">
 <label>Оролцогчдод тавих шаардлага<textarea name="requirements" maxLength={3000} defaultValue={draft.requirements}/></label>
 {user?<label>Зураг төсөл, материал · 5 хүртэл PDF, PNG, JPG, нийт 6 МБ<input ref={files} type="file" multiple accept=".pdf,.jpg,.jpeg,.png"/></label>:<p>Нэвтэрсний дараа материалаа хавсаргана уу.</p>}
 <h3>Үнэлгээний жин · {total}%</h3>
 <div className="td-weights">{criteria.map(([k,label],i)=><label key={k}>{label} (%)<input type="number" required min="0" max="100" name={k+'Weight'} value={weights[i]} onChange={e=>set(weights.map((v,j)=>i===j?e.target.value:v))}/></label>)}</div>
 <p className={total===100?'muted':'error'}>Нийлбэр 100% байна. Нийтэлсний дараа жинг өөрчлөхгүй. Бага үнэ, богино хугацаа, урт баталгааг давуу үнэлнэ.</p>
 </div>
}
function rank(quotes,rules){
 const price=Math.min(...quotes.map(q=>q.price)),days=Math.min(...quotes.map(q=>q.days)),warranty=Math.max(0,...quotes.map(q=>q.warranty_months||0));
 return quotes.map(q=>{
  const score=rules.price*price/q.price+rules.days*days/q.days+(warranty?rules.warranty*(q.warranty_months||0)/warranty:0);
  return {...q,score};
 }).sort((a,b)=>b.score-a.score||a.price-b.price||a.days-b.days);
}
function Report({order,rules}){
 const rows=rank(order.quotes,rules);
 return <section className="td-report">
  <h3>Тендерийн үр дүн · {order.title}</h3>
  <p>{order.selected_id?'Шалгарсан санал ✓':'Сонголт хүлээж байна'} · {rows.length} санал</p>
  <p>Үнэ {rules.price}% · Хугацаа {rules.days}% · Баталгаа {rules.warranty}%</p>
  <div className="td-scroll"><table><thead><tr>{['Байр','Гүйцэтгэгч','Үнэ','Өдөр','Баталгаа','Оноо'].map(x=><th key={x}>{x}</th>)}</tr></thead>
  <tbody>{rows.map((q,i)=><tr key={q.id}><td>{i+1}</td><td>{q.provider_id===order.selected_id?'✓ ':''}{q.provider}</td><td>{money(q.price)}</td><td>{q.days}</td><td>{q.warranty_months==null?'—':q.warranty_months+' сар'}</td><td><b>{q.score.toFixed(2)}</b></td></tr>)}</tbody></table></div>
  <p>Үнэ ба хугацаанд хамгийн бага утгыг саналын утгад, баталгаанд саналын сарыг хамгийн урт хугацаанд хувааж жингээр үржүүлнэ. Баталгаа байхгүй бол 0 оноо. Ижил оноотой үед бага үнэ, дараа нь богино хугацаагаар эрэмбэлнэ.</p>
  <button type="button" className="btn secondary" onClick={()=>window.print()}>Тайлан хэвлэх / PDF</button>
 </section>;
}
export function TenderPanel({order,owner,provider,busy,run}){
 const [error,fail]=useState('');
 const open=order.status==='open',rules=order.tender_rules;
 const submit=(action,questionId)=>e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.currentTarget));
  if(action==='extend'&&!confirm('Хаах хугацааг '+data.deadline+' хүртэл сунгах уу?'))return;
  run('/tender',{action,questionId,...data});
 };
 async function download(file){
  fail('');
  try{
   const r=await api('/orders/'+order.id+'/files/'+file.id);
   const bytes=Uint8Array.from(atob(r.data),c=>c.charCodeAt(0));
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));a.download=r.name;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }catch(e){fail(e.message)}
 }
 if(!rules)return null;
 return <section className="panel td-section">
 <h3>Тендерийн нөхцөл</h3>
 <p className="provider-long-text">{rules.requirements||'Нэмэлт шаардлага оруулаагүй.'}</p>
 <div className="td-weights"><b>Үнэ {rules.price}%</b><b>Хугацаа {rules.days}%</b><b>Баталгаа {rules.warranty}%</b></div>
 {order.files.map(f=><button type="button" key={f.id} className="btn secondary" onClick={()=>download(f)}>↓ {f.name} · {Math.ceil(f.bytes/1024)} КБ</button>)}
 {error&&<p role="alert">{error}</p>}
 {owner&&open&&<form onSubmit={submit('extend')}><label>Шинэ эцсийн өдөр · Улаанбаатарын цагаар 23:59<input type="date" required name="deadline" min={order.deadline.slice(0,10)}/></label><button disabled={busy} className="btn secondary">Хугацаа сунгах</button></form>}
 <h3>Асуулт, хариулт</h3>
 {!order.questions.length&&<p>Одоогоор асуулт ирээгүй.</p>}
 {order.questions.map(q=><article key={q.id}><b>{q.question}</b>
 {q.answer?<p>{q.answer}</p>:owner&&open?<form onSubmit={submit('answer',q.id)}><input name="answer" aria-label="Хариулт" required maxLength={2000}/><button className="btn" disabled={busy}>Хариулах</button></form>:<p>Хариулт хүлээж байна.</p>}</article>)}
 {open&&provider&&<form key={order.questions.length} onSubmit={submit('ask')}><label>Асуулт бүх оролцогчид харагдана. Нэр, үнэ, холбоо барих мэдээлэл бүү оруулаарай.<textarea name="question" maxLength={1000} required/></label><button className="btn secondary" disabled={busy}>Асуулт илгээх</button></form>}
 {owner&&['selected','closed'].includes(order.status)&&<Report order={order} rules={rules}/>}
 {order.selected_id&&(owner||provider)&&<a className="btn" href="#project">Төслийн үе шат руу очих ↓</a>}
 </section>
}
export function TenderAlerts(){
 const [alerts,set]=useState([]),[error,fail]=useState('');
 useEffect(()=>{
  let live=true;
  const refresh=()=>api('/tender-alerts').then(a=>{if(live)set(a)}).catch(()=>{});
  refresh();const timer=setInterval(refresh,60000);
  return ()=>{live=false;clearInterval(timer)};
 },[]);
 if(!alerts.length)return null;
 return <details className="td-alert"><summary>Тендерийн мэдэгдэл ({alerts.length})</summary>
 {alerts.map(a=><div key={a.id||a.order_id}><Link href={'/orders/'+a.order_id}>{a.title} · {a.body}</Link>
 {a.id&&<button onClick={async()=>{try{await api('/tender-alerts/'+a.id+'/read',{method:'POST'});set(prev=>prev.filter(x=>x.id!==a.id))}catch(e){fail(e.message)}}}>Уншсан</button>}</div>)}
 {error&&<p role="alert">{error}</p>}</details>
}
