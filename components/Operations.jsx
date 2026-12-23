'use client';
import {useState} from 'react';
import {api,money} from '../lib/api';
import {AsyncForm,Field} from './UI';

const iso=d=>new Date(d).toISOString().slice(0,10);
const today=()=>iso(Date.now()+28800000);
const day=86400000;
const who=r=>r==='provider'?'Гүйцэтгэгч':'Захиалагч';
const late=m=>m.status!=='approved'&&m.due<today();
const column=m=>m.status==='pending'&&m.started?'working':m.status;
const states={pending:'Хүлээгдэж буй',working:'Хийгдэж буй',revision:'Засварлах',submitted:'Шалгах',approved:'Баталсан'};
const kinds={material:'Материал',labor:'Ажлын хөлс',other:'Бусад'};
export function Warnings({p,open}){
 const overdue=p.status==='active'?p.milestones.filter(late):[];
 const disputes=p.disputes?.filter(d=>!d.closed)||[];
 return <div role="status">
 {!!overdue.length&&<button className="op-warning" onClick={()=>open('board')}>Хугацаа хэтэрсэн · {overdue.map(m=>m.title).join(', ')} →</button>}
 {!!disputes.length&&<button className="op-warning" onClick={()=>open('disputes')}>Нээлттэй маргаан · {disputes.length} →</button>}
 </div>
}
function Calendar({p}){
 const [month,set]=useState((p.terms.start||today()).slice(0,7));
 const first=new Date(month+'-01T00:00:00Z');
 const move=n=>Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+n,1);
 const days=new Date(move(1)-day).getUTCDate();
 return <div className="op-scroll"><div className="op-month">
 <div className="split"><button onClick={()=>set(iso(move(-1)).slice(0,7))}>← Өмнөх</button><b>{month}</b><button onClick={()=>set(today().slice(0,7))}>Өнөөдөр</button><button onClick={()=>set(iso(move(1)).slice(0,7))}>Дараах →</button></div>
 <div className="op-days">{['Да','Мя','Лх','Пү','Ба','Бя','Ня'].map(d=><b key={d}>{d}</b>)}
 {Array.from({length:days},(_,i)=>{
 const d=iso(+first+i*day);
 return <div key={d} style={!i?{gridColumnStart:(first.getUTCDay()+6)%7+1}:undefined} className={d===today()?'current':''}>
 {i+1}{p.milestones.map(m=><div key={m.id}>
 {(m.start||p.terms.start)===d&&<small>Эхлэх · {m.title}</small>}
 {m.due===d&&<small className={late(m)?'op-late':''}>Дуусах · {m.title}</small>}</div>)}
 {p.journal?.filter(j=>j.day===d).map(j=><small key={j.id}>Тайлан · {j.note.slice(0,32)}</small>)}
 </div>
 })}</div></div></div>
}
function Schedule({p,edit,act,open,signed}){
 const [view,set]=useState('Гант');
 const start=Date.parse(p.terms.start);
 if(!p.milestones.length)return <p>Эхлээд «Нөхцөл» хэсэгт үе шатаа оруулна уу.</p>;
 return <>
 <div className="actions">{['Гант','Календарь','Канбан'].map(k=><button key={k} className={'btn small'+(k===view?'':' secondary')} onClick={()=>set(k)}>{k}</button>)}</div>
 {view==='Гант'?<div className="op-scroll"><div className="op-gantt">
 <div className="split"><b>{p.terms.start}</b><b>{iso(start+(p.terms.days-1)*day)}</b></div>
 {p.milestones.map(m=>{
 const from=m.start||p.terms.start;
 return <article key={m.id}><div className="split"><b>{m.title} · {m.weight}%</b><span className={late(m)?'op-late':''}>{from} → {m.due} · {states[column(m)]}</span></div>
 <div className="op-track"><div style={{marginLeft:(Date.parse(from)-start)/day/p.terms.days*100+'%',width:((Date.parse(m.due)-Date.parse(from))/day+1)/p.terms.days*100+'%',background:m.status==='approved'?'#15846e':late(m)?'#bf562c':'#2464ab'}}/></div></article>
 })}</div></div>:view==='Календарь'?<Calendar p={p}/>:<div className="op-board">
 {Object.entries(states).map(([key,title])=><section key={key}><b>{title}</b>
 {p.milestones.filter(m=>column(m)===key).map(m=><article key={m.id}><strong>{m.title}</strong><p>{m.assignee||'Хуваарилаагүй'}</p><p className={late(m)?'op-late':''}>{m.due}</p>
 {edit&&signed!==false&&key==='pending'&&<button className="btn small" onClick={()=>act('begin',{id:m.id}).catch(()=>{})}>Эхлэх</button>}
 <button className="link" onClick={()=>open('stages')}>Үе шат →</button></article>)}</section>)}
 </div>}
 <h3>Ажил хуваарилалт</h3><p>Хариуцагчийн нэрийг хоёр тал харна. Тусдаа нэвтрэх эрх үүсэхгүй.</p>
 {p.milestones.map(m=><article key={m.id}><b>{m.title} · {m.assignee||'Хуваарилаагүй'}</b>
 {edit&&m.status!=='approved'&&<AsyncForm label="Хуваарилах" onSave={v=>act('assign',{...v,id:m.id})}><Field label="Хариуцагч" name="assignee" defaultValue={m.assignee} max={100} required={false}/></AsyncForm>}</article>)}
 </>
}
export function Photo({project,id}){
 const [src,set]=useState(''),[error,fail]=useState('');
 return src?<img alt="Ажлын явц" src={src}/>:<><button className="link" onClick={async()=>{try{set((await api('/projects/'+project+'/photos/'+id)).src)}catch(e){fail(e.message)}}}>Зураг үзэх</button>{error}</>
}
const recordable=m=>m.started&&m.status!=='approved';
function Journal({p,act,edit,id}){
 return <>
 <h3>Өдрийн тайлан</h3>
 {edit&&p.milestones.some(recordable)&&<AsyncForm key={p.journal?.length||0} label="Тайлан нэмэх" onSave={async v=>{
 const file=v.photo;
 if(file.size>4194304)throw Error('Зураг 4 МБ-аас их байна.');
 const photo=file.size?await new Promise((resolve,reject)=>{
 const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Зураг уншиж чадсангүй'));reader.readAsDataURL(file);
 }):null;
 await act('daily',{...v,photo});
 }}>
 <Field label="Үе шат" name="id" options={p.milestones.filter(recordable).map(m=>[m.id,m.title])}/>
 <Field label="Өдөр" type="date" name="day" defaultValue={today()} min={p.terms.start} max={today()}/>
 <Field label="Гүйцэтгэсэн ажил" type="textarea" name="note" max={3000}/>
 <label>Явцын зураг · JPG, PNG, 4 МБ хүртэл<input type="file" name="photo" accept=".jpg,.jpeg,.png"/></label>
 </AsyncForm>}
 {!p.journal?.length&&<p>Одоогоор тайлан алга.</p>}
 {p.journal?.map(j=><article key={j.id}><b>{j.day} · {p.milestones.find(m=>m.id===j.stage)?.title}</b><p>{j.note}</p>{j.photo&&<Photo project={id} id={j.photo}/>}</article>)}
 </>
}
function Costs({p,price,edit,act}){
 const lines=p.costs||[];
 const total=kind=>lines.reduce((s,c)=>s+(c.void||kind&&kind!==c.kind?0:c.amount),0);
 const actual=total();
 return <>
 <h3>Тохирсон үнэ ба бүртгэсэн зардал</h3>
 <div className="lifecycle-summary"><div>Тохирсон үнэ<strong>{money(price)}</strong></div><div>Бодит зардал<strong>{money(actual)}</strong></div><div>{actual>price?'Хэтрэлт':'Үлдэгдэл'}<strong>{money(Math.abs(price-actual))}</strong></div></div>
 <div className="op-track"><div style={{width:Math.min(100,actual/Math.max(1,price)*100)+'%',background:actual>price?'#bf562c':'#2464ab'}}/></div>
 <p>{Object.entries(kinds).map(([k,label])=>label+' · '+money(total(k))).join(' / ')}</p>
 <p>Төлбөрийн бүртгэлээс тусдаа. Зардлын задаргааг захиалагч мөн харна.</p>
 {edit&&p.milestones.some(recordable)&&<AsyncForm key={lines.length} label="Зардал бүртгэх" onSave={v=>act('expense',v)}><div className="form-grid">
 <Field name="id" label="Үе шат" options={p.milestones.filter(recordable).map(m=>[m.id,m.title])}/>
 <Field name="kind" label="Төрөл" options={Object.entries(kinds)}/>
 <Field name="title" label="Нэр"/><Field name="unit" label="Нэгж" max={25}/>
 <label>Тоо хэмжээ<input required type="number" name="quantity" min=".01" step=".01" max="1000000"/></label>
 <Field name="rate" label="Нэгж үнэ (₮)" type="number" min={0}/></div></AsyncForm>}
 {lines.map(c=><article key={c.id}><b>{kinds[c.kind]} · {c.title} · {p.milestones.find(m=>m.id===c.stage)?.title}</b><p>{c.quantity} {c.unit} × {money(c.rate)} = {money(c.amount)}</p>
 {c.void?'Цуцалсан':edit&&<button className="link" onClick={()=>{if(confirm('Зардлыг нийлбэрээс хасах уу?'))act('void_cost',{id:c.id}).catch(()=>{})}}>Бүртгэл цуцлах</button>}</article>)}
 </>
}
function Disputes({p,act,role}){
 return <>
 <h3>Маргаан ба тохиролцоо</h3><p>Нэг тал шийдэл санал болгож, нөгөө тал зөвшөөрвөл маргаан хаагдана. Нээлттэй маргаантай үед эцсийн хүлээн авалтыг батлах боломжгүй.</p>
 <AsyncForm key={p.disputes?.length||0} label="Маргаан нээх" onSave={v=>act('dispute',v)}><Field name="kind" label="Маргааны төрөл" options={[[ "work","Ажлын гүйцэтгэл" ],["payment","Төлбөр"]]}/><Field name="note" label="Асуудал" type="textarea" max={2000}/></AsyncForm>
 {p.disputes?.map(d=><article key={d.id}><b>{who(d.by)} · {d.closed?'Шийдвэрлэсэн':'Нээлттэй'}</b><p>{d.payment?'Төлбөр · ':''}{d.note}</p>
 {d.proposals.map(v=><p key={v.at}>{who(v.by)} · {v.note}</p>)}
 {!d.closed&&<>
 {d.proposals.length>0&&d.proposals[0].by!==role&&<button className="btn" onClick={()=>{if(confirm('Хамгийн сүүлийн саналыг зөвшөөрч хаах уу?'))act('settle',{id:d.id}).catch(()=>{})}}>Сүүлийн саналыг зөвшөөрөх</button>}
 <AsyncForm key={d.proposals.length} label="Шийдэл санал болгох" onSave={v=>act('propose',{...v,id:d.id})}><Field name="note" label="Шийдэл" type="textarea" max={2000}/></AsyncForm></>}
 </article>)}
 </>
}
export function Versions({p}){
 if(!p.milestones.length)return null;
 const list=[p,...(p.revisions||[])];
 return <details className="ops"><summary>Нөхцөл, гэрээний хувилбарууд ({list.length})</summary>
 {list.map((v,i)=><article key={i}><b>Хувилбар {list.length-i} · {i?'Сольсон: '+new Date(v.at).toLocaleString('mn-MN',{timeZone:'Asia/Ulaanbaatar'})+' · '+who(v.by):'Одоогийн'}</b>
 <p>{v.terms.scope}</p><p>{v.terms.start} · {v.terms.days} өдөр · Баталгаа {v.terms.warranty_months} сар</p><p>{v.terms.payment_terms}</p>
 {v.milestones.map(m=><p key={m.id}>{m.title} · {m.start||v.terms.start} → {m.due} · {m.weight}%</p>)}
 <p>Баталсан тал: {Object.keys(v.approvals).filter(r=>v.approvals[r]).map(who).join(', ')||'Байхгүй'}</p></article>)}</details>
}
export function Operations(props){
 const {tab,p,role}=props;
 const edit=role==='provider'&&p.status==='active';
 const Panel={board:Schedule,journal:Journal,costs:Costs,disputes:Disputes}[tab];
 return Panel?<div className="ops"><Panel {...props} edit={edit}/></div>:null;
}
