'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api} from '../lib/api';
import {ButtonLink,Empty} from './UI';
import {FlowHeader,Tabs} from './Workflows';

// The five steps a selected project goes through after the customer picks a provider.
// `tab` is the ProjectManager tab that handles the step.
export const projectSteps=[
 {id:'agree',title:'Харилцан зөвшилцөх',tab:'plan',text:'Гүйцэтгэгч ажлын хүрээ, хугацаа, баталгаа, төлбөрийн нөхцөл, үе шатуудыг (нийт 100%) бэлтгэнэ. Хоёр тал хоёулаа баталсны дараа ажил эхэлнэ.'},
 {id:'progress',title:'Ажлын явц шалгуулах',tab:'stages',text:'Гүйцэтгэгч үе шат бүрийн тайланг зураг, файлын холбоостой илгээнэ. Захиалагч батлах эсвэл засвартай буцаана. Батлагдсан үе шатыг ч дахин нээж болно.'},
 {id:'handover',title:'Ажил хүлээн авах',tab:'complete',text:'Бүх үе шат батлагдсаны дараа гүйцэтгэгч хүлээлгэн өгнө. Захиалагч чанар, хамрах хүрээ, хүлээлгэн өгөлтийг шалгаж хүлээн авна, эсвэл засвартай буцаана.'},
 {id:'warranty',title:'Баталгаат хугацаа',tab:'after',text:'Ажил дууссаны дараа захиалагч засварын хүсэлт гаргаж, гүйцэтгэгч шийдвэрлэнэ. Захиалагч шийдвэрийг хаах эсвэл дахин нээнэ.'},
 {id:'review',title:'Үнэлгээ, сэтгэгдэл',tab:'after',text:'Захиалагч 1–5 одоор үнэлж, сэтгэгдэл бичнэ. Энэ нь гүйцэтгэгчийн профайл болон харьцуулалтад харагдана.'}
];

const count=(n,word)=>n>1?n+' '+word:word;

// Which step the project is on and what this user (customer or provider) should do next.
export function projectState(p,role){
 const customer=role==='customer',ms=p.milestones||[],tickets=p.tickets||[];
 const by=s=>ms.filter(m=>m.status===s).length;
 if(p.status==='planning'){
  if(!ms.length)return {step:0,mine:!customer,todo:customer?'Гүйцэтгэгч төлөвлөгөө бэлтгэхийг хүлээж байна':'Ажлын нөхцөл, үе шатаа бэлтгэнэ үү'};
  if(!p.approvals?.[role])return {step:0,mine:true,todo:'Ажлын нөхцөлийг шалгаад батална уу'};
  return {step:0,mine:false,todo:'Нөгөө тал батлахыг хүлээж байна'};
 }
 if(p.status==='active'){
  if(customer){const s=by('submitted');return s?{step:1,mine:true,todo:count(s,'үе шатын')+' тайлан шалгана уу'}:{step:1,mine:false,todo:'Гүйцэтгэгчийн тайланг хүлээж байна'}}
  const open=by('pending')+by('revision');
  if(open)return {step:1,mine:true,todo:by('revision')?'Засвар шаардсан үе шат байна':count(open,'үе шатын')+' тайлан илгээнэ үү'};
  if(ms.length&&ms.every(m=>m.status==='approved'))return {step:2,mine:true,todo:'Ажлаа хүлээлгэн өгнө үү'};
  return {step:1,mine:false,todo:'Захиалагч шалгахыг хүлээж байна'};
 }
 if(p.status==='inspection')return customer?{step:2,mine:true,todo:'Ажлыг шалгаж хүлээн авна уу'}:{step:2,mine:false,todo:'Захиалагч хүлээн авахыг хүлээж байна'};
 const open=tickets.filter(t=>t.status==='open').length,resolved=tickets.filter(t=>t.status==='resolved').length;
 if(!customer&&open)return {step:3,mine:true,todo:count(open,'засварын')+' хүсэлт шийдвэрлэнэ үү'};
 if(customer&&resolved)return {step:3,mine:true,todo:'Засварын шийдвэрийг шалгана уу'};
 if(customer&&!p.review)return {step:4,mine:true,todo:'Гүйцэтгэгчийг үнэлнэ үү'};
 if(open)return {step:3,mine:false,todo:'Гүйцэтгэгч засвар хийхийг хүлээж байна'};
 return {step:4,mine:false,done:!!p.review,todo:p.review?'Үнэлгээ өгсөн · '+'★'.repeat(p.review.rating):'Захиалагчийн үнэлгээг хүлээж байна'};
}

export function StepTrack({step,done=false}){
 return <ol className="progress-track" aria-label="Төслийн алхам">{projectSteps.map((s,i)=><li key={s.id} className={done||i<step?'is-done':i===step?'is-current':''} aria-current={i===step&&!done?'step':undefined}><span className="progress-dot" aria-hidden="true">{done||i<step?'✓':i+1}</span><span>{s.title}</span></li>)}</ol>;
}

function ProjectCard({order,user}){
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;api('/projects/'+order.id).then(r=>{if(live)setData(r)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[order.id]);
 const state=data&&projectState(data.project,data.role),step=state&&projectSteps[state.step];
 const other=user.id===order.owner_id?order.selected_provider:order.customer;
 return <article className={'progress-card'+(state?.mine?' is-mine':'')}>
  <div className="progress-card-head">
   <div><h3>{order.title}</h3><p className="muted">{other?(user.id===order.owner_id?'Гүйцэтгэгч: ':'Захиалагч: ')+other:''}{order.project_progress!=null?' · Гүйцэтгэл '+order.project_progress+'%':''}</p></div>
   {state&&<span className={'progress-badge'+(state.mine?' mine':'')}>{state.mine?'Таны ээлж':state.done?'Дууссан':'Хүлээгдэж буй'}</span>}
  </div>
  {error?<p className="error">{error}</p>:!state?<p className="loading">Уншиж байна…</p>:<>
   <StepTrack step={state.step} done={state.done}/>
   <div className="progress-next"><p><small>{step.title}</small><strong>{state.todo}</strong></p><Link className={'btn'+(state.mine?'':' secondary')} href={'/orders/'+order.id+'?tab='+step.tab+'#project'}>{state.mine?'Одоо хийх':'Нээх'} <span aria-hidden="true">→</span></Link></div>
  </>}
 </article>;
}

export function Progress({user,orders=[]}){
 const [tab,setTab]=useState('active');
 const mine=orders.filter(o=>o.status==='selected'&&(o.owner_id===user?.id||o.selected_id===user?.id));
 const active=mine.filter(o=>o.project_status!=='completed'),completed=mine.filter(o=>o.project_status==='completed');
 const rows=tab==='active'?active:completed;
 return <section className="work-page progress-page">
  <FlowHeader title="Явц ба үнэлгээ" description="Ажлын нөхцөлөө харилцан зөвшилцөж, явцыг шалгуулж, хүлээн авч, үнэлгээ өгөх нэгдсэн хэсэг.">{user?.role==='customer'&&<ButtonLink href="/providers" secondary>Гүйцэтгэгч олох</ButtonLink>}</FlowHeader>
  <ol className="progress-steps">{projectSteps.map((s,i)=><li key={s.id}><span className="progress-step-no">0{i+1}</span><h2>{s.title}</h2><p>{s.text}</p></li>)}</ol>
  {!user?<div className="work-welcome"><h2>Төслийнхөө явцыг харах</h2><p>Захиалагч эсвэл гүйцэтгэгчээр нэвтэрч, сонгогдсон төслүүдийнхээ явцыг эндээс удирдана.</p><ButtonLink href="/login">Нэвтрэх</ButtonLink></div>
  :user.role==='admin'?<Empty text="Энэ хэсэг нь төслийн захиалагч, гүйцэтгэгчид зориулагдсан."/>
  :<>
   <Tabs items={[['active','Явагдаж буй',active.length],['completed','Дууссан',completed.length]]} value={tab} onChange={setTab}/>
   {rows.length?<div className="progress-list">{rows.map(o=><ProjectCard key={o.id} order={o} user={user}/>)}</div>
   :<div className="work-empty"><p>{tab==='active'?'Гүйцэтгэгч сонгогдсон идэвхтэй төсөл алга. Захиалагч саналаас гүйцэтгэгч сонгосны дараа төсөл энд гарна.':'Дууссан төсөл алга.'}</p>{user.role==='customer'?<ButtonLink href="/providers">Гүйцэтгэгч олох</ButtonLink>:<ButtonLink href="/tenders">Нээлттэй ажил харах</ButtonLink>}</div>}
  </>}
 </section>;
}
