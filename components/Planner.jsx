'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {api,categories,money} from '../lib/api';
import {workbook} from '../lib/budget.mjs';

const line=(kind='material')=>({kind,cat:kind==='labor'?1:3,name:'',auto:true,quantity:1,unit:'м²',rate:0,listing:''});
const room=()=>({name:'',area:20,lines:[line(),line('labor')]});
const fresh=()=>({title:'',space:'Орон сууц',location:'',notes:'',reserve:10,rooms:[{...room(),name:'Зочны өрөө'}]});
function migrate(p){
 if(p.rooms)return p;
 return {...p,reserve:0,rooms:[{name:'Нийт талбай',area:p.area,lines:p.lines.map(l=>({...line(),...l,auto:false,kind:[0,1,5].includes(l.cat)?'labor':'material'}))}]};
}
const replace=(list,i,v)=>list.map((item,j)=>i===j?{...item,...v}:item);
const remove=(list,i)=>list.filter((_,j)=>i!==j);
const sum=values=>values.reduce((s,v)=>s+v,0);
const qty=(r,l)=>Number(l.auto?r.area:l.quantity)||0;
const cost=(r,l)=>Math.round(Math.round(qty(r,l)*100)*Number(l.rate)/100);
const format=n=>Number(n).toLocaleString('mn-MN')+' ₮';
const kindName=k=>k==='labor'?'Ажлын хөлс':'Материал';
function market(item){
 if(!item)return {listing:''};
 const unit=(item.unit||'ш').replace(/^\s*\/\s*/,'').trim()||'ш';
 return {listing:item.id,rate:item.price,name:item.title,cat:item.cat,unit,auto:/^(м|m)(²|2)$/i.test(unit),kind:item.kind==='Үйлчилгээ'?'labor':'material'};
}
function Expense({r,l,change,drop,items}){
 const item=items.find(i=>i.id===l.listing);
 return <div className="expense">
  <label>Зардлын төрөл<select value={l.kind} onChange={e=>change({kind:e.target.value})}><option value="material">Материал</option><option value="labor">Ажлын хөлс</option></select></label>
  <label>Ангилал<select value={l.cat} onChange={e=>change({cat:+e.target.value})}>{categories.map((c,i)=><option key={i} value={i}>{c}</option>)}</select></label>
  <label>Зах зээлийн үнэ<select value={l.listing||''} onChange={e=>change(market(items.find(i=>i.id===e.target.value)))}>
   <option value="">Гараар оруулах</option>{l.listing&&!item&&<option value={l.listing}>Хадгалсан үнэ</option>}
   {items.map(i=><option key={i.id} value={i.id}>{i.title} · {i.provider} · {money(i.price)} {i.unit}</option>)}
  </select></label>
  <label>Зардлын нэр<input maxLength={200} placeholder={categories[l.cat]} value={l.name} onChange={e=>change({name:e.target.value})}/></label>
  <label>Тооцоолол<select value={l.auto?'area':'manual'} onChange={e=>change({auto:e.target.value==='area',unit:e.target.value==='area'?'м²':l.unit,listing:''})}><option value="area">Өрөөний м²</option><option value="manual">Өөрөө оруулах</option></select></label>
  <label>Тоо хэмжээ<input type="number" min=".01" max="100000" step=".01" required readOnly={l.auto} value={l.auto?r.area:l.quantity} onChange={e=>change({quantity:e.target.value})}/></label>
  <label>Нэгж<input required maxLength={50} readOnly={l.auto} value={l.auto?'м²':l.unit} onChange={e=>change({unit:e.target.value,listing:''})}/></label>
  <label>Нэгж үнэ (₮)<input required type="number" min="0" max="2000000000" value={l.rate} onChange={e=>change({rate:e.target.value,listing:''})}/></label>
  <div className="budget-row"><strong>{format(cost(r,l))}</strong>
  {item&&(Number(l.rate)!==item.price||market(item).unit!==l.unit)&&<button type="button" onClick={()=>change(market(item))}>Үнэ шинэчлэх · {money(item.price)}</button>}
  {drop&&<button type="button" onClick={drop}>Мөр хасах</button>}</div>
 </div>
}
export default function Planner({items=[]}){
 const router=useRouter();
 const [plans,setPlans]=useState(null),[p,setP]=useState(fresh),[dirty,mark]=useState(false);
 const [busy,lock]=useState(false),[error,fail]=useState(''),[msg,note]=useState('');
 const [primary,choose]=useState(''),[type,mode]=useState('rfq'),[deadline,date]=useState('');
 useEffect(()=>{
  let active=true;
  api('/customer-plan').then(({plans,plan})=>{if(active){setPlans(plans);if(plan)setP(migrate(plan))}}).catch(e=>fail(e.message));
  return ()=>{active=false};
 },[]);
 if(!plans)return <p role="status">{error||'Төсөв уншиж байна…'}</p>;
 const edit=v=>{setP({...p,...v});mark(true);note('');fail('')};
 const update=(i,v)=>edit({rooms:replace(p.rooms,i,v)});
 const open=id=>{
  if(dirty&&!confirm('Хадгалаагүй өөрчлөлтийг орхих уу?'))return;
  setP(id?migrate(plans.find(x=>x.id===id)):fresh());mark(false);choose('');date('');mode('rfq');note('');fail('');
 };
 const lines=p.rooms.flatMap(r=>r.lines.map(l=>({r,l,value:cost(r,l)})));
 const cats=[...new Set(lines.map(({l})=>Number(l.cat)))];
 const cat=cats.includes(Number(primary))&&primary!==''?Number(primary):cats[0];
 const area=sum(p.rooms.map(r=>Math.round(r.area*100)))/100;
 const material=sum(lines.filter(x=>x.l.kind==='material').map(x=>x.value));
 const labor=sum(lines.filter(x=>x.l.kind==='labor').map(x=>x.value));
 const reserve=Math.round((labor+material)*p.reserve/100),total=labor+material+reserve;
 const parts=[['Материал',material],['Ажлын хөлс',labor],['Нөөц '+p.reserve+'%',reserve]];
 const rows=[[p.title,p.space,p.location,area+' м²'],['Өрөө','Төрөл','Зардал','Тоо хэмжээ','Нэгж','Нэгж үнэ (₮)','Нийт (₮)'],
 ...lines.map(({r,l,value})=>[r.name,kindName(l.kind),l.name||categories[l.cat],qty(r,l),l.auto?'м²':l.unit,+l.rate,value]),...parts,['Нийт төсөв',total],['Тайлбар',p.notes]];
 async function submit(e){
  e.preventDefault();
  const action=e.nativeEvent.submitter?.value||'save';
  fail('');note('');
  if(total>2000000000)return fail('Төсөв 2 тэрбум төгрөгөөс хэтэрсэн.');
  if(action==='pdf'){window.print();return}
  if(action==='excel'||action==='share'){
   const file=new File([workbook(rows)],'budget.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
   if(action==='share'&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file],title:p.title})}catch(e){if(e.name!=='AbortError')fail(e.message)}
   }else{
    const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    if(action==='share')note('Энэ хөтөч файл шууд хуваалцахгүй тул Excel файлыг татлаа.');
   }
   return;
  }
  const publish=action==='publish';
  if(publish&&type==='tender'&&!deadline)return fail('Тендер хаах өдрөө сонгоно уу.');
  if(publish&&!confirm(p.title+' · '+format(total)+' — '+(type==='rfq'?'үнийн саналын хүсэлт':'тендер')+' нийтлэх үү? Төслийн мэдээлэл, төсвийн задаргаа нийтэд харагдана.'))return;
  lock(true);
  try{
   if(publish){
    const order=await api('/customer-plan/publish',{method:'POST',body:{plan:p,cat,type,deadline}});
    router.push('/orders/'+order.id);return;
   }
   const {plan}=await api('/customer-plan',{method:'PATCH',body:p});
   setPlans([plan,...plans.filter(x=>x.id!==plan.id)]);setP(plan);mark(false);note('Төсвийг хадгаллаа.');
  }catch(e){fail(e.message);lock(false)}
  if(!publish)lock(false);
 }
 return <section className="room-budget"><h1>Төсөв төлөвлөх</h1>
 <form onSubmit={submit}><fieldset disabled={busy}>
 <div className="budget-row"><label>Миний төслүүд<select value={p.id||''} onChange={e=>open(e.target.value)}><option value="">Шинэ төсөл</option>{plans.map(x=><option key={x.id} value={x.id}>{x.title} · {x.location}</option>)}</select></label>
 <button type="button" onClick={()=>open('')}>＋ Шинэ төсөл</button><button className="btn" value="save">Хадгалах</button></div>
 <div className="budget-layout"><div>
 <section className="budget-box form-grid"><label>Төслийн нэр<input required maxLength={200} value={p.title} onChange={e=>edit({title:e.target.value})}/></label>
 <label>Байршил<input required maxLength={200} value={p.location} onChange={e=>edit({location:e.target.value})}/></label>
 <label>Орон зай<select value={p.space} onChange={e=>edit({space:e.target.value})}>{['Орон сууц','Хувийн байшин','Оффис','Үйлчилгээний талбай','Бусад'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Нөөц зардал (%)<input type="number" min="0" max="100" required value={p.reserve} onChange={e=>edit({reserve:e.target.value})}/></label></section>
 {p.rooms.map((r,i)=><section key={i} className="budget-box">
 <div className="budget-row"><h2>{r.name||'Өрөө '+(i+1)}</h2><b>{format(sum(r.lines.map(l=>cost(r,l))))}</b>
 {p.rooms.length>1&&<button type="button" onClick={()=>confirm('Өрөө болон зардлыг хасах уу?')&&edit({rooms:remove(p.rooms,i)})}>Өрөө хасах</button>}</div>
 <div className="form-grid"><label>Өрөөний нэр<input required maxLength={80} value={r.name} onChange={e=>update(i,{name:e.target.value})}/></label>
 <label>Талбай (м²)<input type="number" required min=".01" max="100000" step=".01" value={r.area} onChange={e=>update(i,{area:e.target.value})}/></label></div>
 {r.lines.map((l,j)=><Expense key={j} r={r} l={l} items={items} change={v=>update(i,{lines:replace(r.lines,j,v)})} drop={r.lines.length>1?()=>update(i,{lines:remove(r.lines,j)}):null}/>)}
 <button type="button" disabled={r.lines.length>=60||lines.length>=100} onClick={()=>update(i,{lines:[...r.lines,line()]})}>＋ Зардал нэмэх</button></section>)}
 <button type="button" disabled={p.rooms.length>=30||lines.length>98} onClick={()=>edit({rooms:[...p.rooms,room()]})}>＋ Өрөө нэмэх</button>
 <label>Нэмэлт шаардлага<textarea maxLength={4000} value={p.notes} onChange={e=>edit({notes:e.target.value})}/></label>
 </div>
 <aside className="budget-box">
 <p>{p.rooms.length} өрөө · {area} м²</p><h2 data-budget>{format(total)}</h2>
 <p>Нийт төсөв · {format(area?Math.round(total/area):0)} / м²</p>
 <div className="budget-bar" aria-hidden="true">{parts.map(([k,n])=><span key={k} style={{flex:n}}/>)}</div>
 {parts.map(([k,n])=><div key={k} className="budget-row"><span>{k}</span><b>{format(n)}</b></div>)}
 <div className="budget-row"><button value="excel">Excel</button><button value="pdf">PDF хэвлэх</button><button value="share">Хуваалцах</button></div>
 <p>Сонгосон зарын үнэ төсөвт хадгалагдана. Нэгж, үнийг нийтлэхээс өмнө нягтлаарай.</p>
 <label>Үндсэн ангилал<select value={cat} onChange={e=>choose(e.target.value)}>{cats.map(c=><option key={c} value={c}>{categories[c]}</option>)}</select></label>
 <label>Нийтлэх төрөл<select value={type} onChange={e=>mode(e.target.value)}><option value="rfq">Үнийн санал авах</option><option value="tender">Тендер зарлах</option></select></label>
 {type==='tender'&&<label>Хаах өдөр · Улаанбаатарын цагаар 23:59<input type="date" value={deadline} onChange={e=>date(e.target.value)}/></label>}
 <button className="btn" value="publish">{type==='tender'?'Тендер зарлах':'Үнийн санал авах'}</button>
 <button value="save">Төсөв хадгалах</button>
 </aside></div>
 </fieldset></form>
 {(error||msg)&&<p className="budget-status" role="status">{error||msg}</p>}
 <table className="budget-print"><tbody>{rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody></table>
 </section>
}
