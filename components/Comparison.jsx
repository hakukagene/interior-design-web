'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api,categories,money} from '../lib/api';
import {Heading} from './UI';

const modes={providers:'Гүйцэтгэгчид',listings:'Бараа, үйлчилгээ, түрээс'};

const title=x=>x.title||x.name;
const unit=x=>(x.unit||'').toLowerCase().replace(/^\s*\/\s*/,'').trim().replace(/^[mм][²2]$/,'м²');
const duration=x=>{
 const match=String(x.details?.duration||'').trim().match(/^(\d+)\s*(өдөр|хоног|долоо хоног)$/i);
 return match&&Number(match[1])>0?Number(match[1])*(match[2]==='долоо хоног'?7:1):null;
};
const experience=['Туршлага',x=>x.experience_years==null?null:x.experience_years+' жил'];
const verification=['Бүртгэл',x=>(x.verified??x.provider_verified)?'Баталгаажсан':'Баталгаажаагүй'];
const providers=[
 verification,experience,['Дуусгасан төсөл',x=>x.completed],
 ['Үнэлгээ',x=>x.rating==null?'Үнэлгээ алга':x.rating+' / 5 · '+x.review_count+' үнэлгээ'],
 ['Дундаж хариу',x=>x.minutes==null?null:x.minutes+' мин'],
 ['Ажил авах төлөв',x=>({available:'Боломжтой',busy:'Завгүй'})[x.availability]],
 ['Ажлын чиглэл',x=>x.categories.map(i=>categories[i]).join(', ')],
 ['Портфолио',x=>x.portfolio_count],['Байршил',x=>x.locations.join(', ')],
 ['Ажиллах бүс',x=>x.studio?.regions]
];
const quotes=[
 ['Нийт үнэ',x=>money(x.price),x=>x.price,'Хамгийн бага үнэ'],
 ['Хугацаа',x=>x.days+' өдөр',x=>x.days,'Хамгийн богино хугацаа'],
 ['Баталгаа',x=>x.warranty_months==null?null:x.warranty_months+' сар'],
 experience,verification,['Ажлын санал',x=>x.description]
];
const listings=[
 ['Үнэ',x=>money(x.price)+' '+(x.unit||''),x=>x.price,'Хамгийн бага үнэ'],
 ['Хугацаа',x=>x.details?.duration,duration,'Хамгийн богино хугацаа'],
 ['Баталгаа',x=>x.details?.warranty],['Төрөл',x=>x.kind],['Ангилал',x=>categories[x.cat]],
 ['Нийлүүлэгч',x=>x.provider],['Үлдэгдэл',x=>x.details?.stock],
 ['Материал',x=>x.details?.materials],['Хэмжээ',x=>x.details?.sizes],['Өнгө',x=>x.details?.colors],
 ['Хүргэлт',x=>x.details?.delivery],['Барьцаа',x=>x.details?.deposit],['Сул хугацаа',x=>x.details?.availability],
 ['Байршил',x=>x.loc],['Тайлбар',x=>x.description]
];
function Matrix({items,mode}){
 const [diff,only]=useState(false);
 const fields=mode==='providers'?providers:mode==='listings'?listings:quotes;
 const sameKind=items.every(x=>x.kind===items[0].kind&&x.cat===items[0].cat);
 const comparable=mode!=='listings'||(sameKind&&unit(items[0])&&items.every(x=>unit(x)===unit(items[0])));
 const rows=fields.map(([label,get,score,badge])=>{
  const cells=items.map(x=>{const value=get(x);return value==null||value===''?'—':String(value)});
  const different=new Set(cells).size>1;
  const scores=score&&items.map(score);
  const ranked=scores&&(score===duration?sameKind:comparable)&&scores.every(Number.isFinite)&&new Set(scores).size>1;
  const best=ranked?Math.min(...scores):null;
  return {label,cells,different,scores,best,badge};
 }).filter(r=>(!diff||r.different)&&r.cells.some(v=>v!=='—'));
 return <div className="cmp-matrix">
  <div className="cmp-tools"><label><input type="checkbox" checked={diff} onChange={e=>only(e.target.checked)}/> Зөвхөн ялгааг харах</label>
   <span>Цэнхэр мөрүүдэд үзүүлэлт ялгаатай · — мэдээлэлгүй</span></div>
  {!comparable&&<p>Үнэ харьцуулахад ижил төрөл, ангилал, тодорхой нэгж шаардлагатай.</p>}
  <div className="cmp-scroll" tabIndex={0} role="region" aria-label="Харьцуулалтын хүснэгт">
   <table><thead><tr><th scope="col">Үзүүлэлт</th>{items.map(x=><th scope="col" key={x.id}>
    <Link href={(mode==='listings'?'/services/':'/providers/')+(x.provider_id||x.id)}>{mode==='quotes'?x.provider:title(x)} ↗</Link>
    {mode==='listings'&&<small>{x.provider}</small>}
   </th>)}</tr></thead><tbody>
   {rows.map(r=><tr key={r.label} className={r.different?'cmp-diff':''}><th scope="row">{r.label}</th>
    {r.cells.map((value,i)=><td key={items[i].id}>{value}{r.best!=null&&r.scores[i]===r.best&&<strong className="cmp-best">{r.badge}</strong>}</td>)}
   </tr>)}
   </tbody></table>
  </div>
  {!rows.length&&<p>Сонгосон үзүүлэлтүүд ижил байна.</p>}
 </div>
}
export function QuoteComparison({quotes}){
 return <Matrix mode="quotes" items={[...quotes].sort((a,b)=>a.price-b.price)}/>;
}

function getSaved(storageKey){
 const data=JSON.parse(localStorage.getItem(storageKey)||'[]');
 return Array.isArray(data)?data.filter(x=>x&&['providers','listings'].includes(x.mode)&&Array.isArray(x.ids)&&x.ids.length<=4&&x.ids.every(id=>typeof id==='string')&&typeof x.label==='string'):[];
}
function pathFor(mode,ids){return '/compare?'+new URLSearchParams({mode,ids:ids.join(',')})}
export default function Compare({items=[],initialMode,initialIds,ready,failed,account}){
 const storageKey='ic.comparisons.v2.'+(account||'guest');
 const mode=initialMode;
 const [directory,setDirectory]=useState(null),[ids,setIds]=useState([...new Set(initialIds)]);
 const [query,search]=useState(''),[error,fail]=useState(''),[saved,store]=useState([]),[message,tell]=useState(''),[link,showLink]=useState('');
 useEffect(()=>{
  try{store(getSaved(storageKey))}catch{tell('Хадгалсан жагсаалтыг уншиж чадсангүй.')}
  if(mode!=='providers')return;
  const c=new AbortController();
  api('/providers',{signal:c.signal}).then(setDirectory).catch(e=>{if(!c.signal.aborted)fail(e.message)});
  return ()=>c.abort();
 },[mode,storageKey]);
 const source=mode==='providers'?directory||[]:items;
 const loading=mode==='providers'?!directory:!ready;
 const byId=new Map(source.map(x=>[x.id,x]));
 const selected=ids.map(id=>byId.get(id)).filter(Boolean);
 const active=selected.map(x=>x.id);
 const path=pathFor(mode,active);
 const found=source.filter(x=>[title(x),x.provider,x.loc,x.kind].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 function change(next){setIds(next);tell('');showLink('')}
 function write(list){
  try{localStorage.setItem(storageKey,JSON.stringify(list));store(list);tell('Жагсаалтыг энэ хөтөч дээр шинэчиллээ.')}
  catch{tell('Хөтөч дээр хадгалж чадсангүй.')}
 }
 async function copy(){
  const url=location.origin+path;
  try{await navigator.clipboard.writeText(url);tell('Холбоосыг хууллаа.')}
  catch{showLink(url);tell('Доорх холбоосыг хуулна уу.')}
 }
 return <section className="lifecycle-page cmp">
  <Heading title="Харьцуулах" sub="2–4 сонголтыг зэрэгцүүлж үзээрэй. Хадгалсан харьцуулалтад хамгийн сүүлийн мэдээлэл харагдана."/>
  <nav className="cmp-tools">{Object.entries(modes).map(([key,label])=><Link key={key} className={'btn'+(key===mode?'':' secondary')} href={'/compare?mode='+key}>{label}</Link>)}</nav>
  {saved.length>0&&<details className="cmp-saved"><summary>Хадгалсан харьцуулалт ({saved.length})</summary>
   {saved.map((x,i)=><div className="cmp-tools" key={i}><Link className="link" href={pathFor(x.mode,x.ids)} onClick={()=>{if(x.mode===mode){change(x.ids);search('')}}}>{modes[x.mode]} · {x.label}</Link><button type="button" onClick={()=>write(saved.filter((_,j)=>i!==j))}>Устгах</button></div>)}
  </details>}
  {error||mode==='listings'&&failed?<p role="alert">{error||'Заруудыг ачаалж чадсангүй.'}</p>:loading?<p>Уншиж байна…</p>:<>
   <div className="panel">
    <input type="search" aria-label="Харьцуулах сонголт хайх" placeholder="Нэр, нийлүүлэгчээр хайх…" value={query} onChange={e=>search(e.target.value)}/>
    <div className="cmp-options">{found.map(x=><label key={x.id}>
     <input type="checkbox" checked={active.includes(x.id)} disabled={!active.includes(x.id)&&active.length>=4} onChange={e=>change(e.target.checked?[...active,x.id]:active.filter(id=>id!==x.id))}/>
     <span>{title(x)}<small>{mode==='providers'?x.locations.join(', '):x.provider+' · '+money(x.price)+' '+(x.unit||'')}</small></span>
    </label>)}</div>
    {!found.length&&<p>Илэрц алга.</p>}
    {ids.length>active.length&&<p>Зарим сонголт одоо боломжгүй байна.</p>}
    <div className="cmp-tools"><b>{active.length} / 4</b>
     {selected.map(x=><button type="button" key={x.id} onClick={()=>change(active.filter(id=>id!==x.id))}>{title(x)} ×</button>)}
    </div>
   </div>
   {active.length>=2?<><div className="cmp-tools">
    <button className="btn" onClick={()=>write([{mode,ids:active,label:selected.map(title).join(' / ')},...saved.filter(x=>pathFor(x.mode,x.ids)!==path)].slice(0,20))}>Харьцуулалт хадгалах</button>
    <button className="btn secondary" onClick={copy}>Холбоос хуулах</button>
   </div>
   {link&&<input aria-label="Хуваалцах холбоос" readOnly onFocus={e=>e.target.select()} value={link}/>}
   <Matrix mode={mode} items={selected}/></>:<p>Хоёроос доошгүй сонголт хийнэ үү.</p>}
  </>}
  <p role="status">{message}</p>
  <p className="muted">Ирсэн үнийн саналуудыг тухайн захиалгын дэлгэрэнгүйд харьцуулна.</p>
 </section>
}
