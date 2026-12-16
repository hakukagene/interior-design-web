'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {api,categories,money} from '../lib/api';
import {Heading,Empty} from './UI';
export {default as Planner} from './Planner';
export function Compare({items=[],initialMode='providers',initialIds=[]}){
 const [mode,setMode]=useState(initialMode),[providers,setProviders]=useState([]),[ids,setIds]=useState(initialIds),[q,setQ]=useState(''),[error,setError]=useState(''),[reviews,setReviews]=useState({});
 useEffect(()=>{api('/providers').then(setProviders).catch(e=>setError(e.message))},[]);
 useEffect(()=>{if(mode!=='providers')return;let live=true;Promise.all(ids.map(id=>api('/providers/'+id+'/reviews').then(r=>[id,r]).catch(()=>[id,null]))).then(rows=>{if(live)setReviews(Object.fromEntries(rows))});return()=>{live=false}},[ids,mode]);
 const source=mode==='providers'?providers:items, name=p=>mode==='providers'?p.name:p.title;
 const selected=source.filter(p=>ids.includes(p.id));
 const fields=mode==='providers'?[['Туршлага',p=>p.experience_years==null?'Мэдээлэлгүй':p.experience_years+' жил'],['Баталгаажуулалт',p=>p.verified?'Баталгаажсан':'Баталгаажаагүй'],['Ажлын чиглэл',p=>p.categories.map(c=>categories[c]).join(', ')||'Мэдээлэлгүй'],['Портфолио',p=>p.portfolio_count+' нийтэлсэн'],['Үнэлгээ',p=>reviews[p.id]?.count?reviews[p.id].average.toFixed(1)+' / 5 ('+reviews[p.id].count+')':'Үнэлгээ байхгүй эсвэл уншиж байна'],['Байршил',p=>p.locations.join(', ')||'Мэдээлэлгүй']]:[['Үнэ',p=>money(p.price)+' '+(p.unit||'')],['Ангилал',p=>categories[p.cat]],['Төрөл',p=>p.kind],['Компани',p=>p.provider],['Байршил',p=>p.loc],['Тайлбар',p=>p.description]];
 return <section className="lifecycle-page"><Heading title="Харьцуулах" sub="Бодит мэдээллээр 2–4 санал эсвэл гүйцэтгэгч харьцуулна."/><div className="work-tabs">{[['providers','Гүйцэтгэгчид'],['listings','Үйлчилгээ']].map(([k,t])=><button key={k} className={mode===k?'active':''} onClick={()=>{setMode(k);setIds([]);setQ('')}}>{t}</button>)}</div>{error&&<p className="error">{error}</p>}<div className="panel"><input className="compare-search" type="search" aria-label="Хайх" placeholder="Нэрээр хайх…" value={q} onChange={e=>setQ(e.target.value)}/><div className="compare-options">{source.filter(p=>name(p).toLowerCase().includes(q.toLowerCase())).map(p=><label key={p.id}><input type="checkbox" checked={ids.includes(p.id)} disabled={!ids.includes(p.id)&&ids.length>=4} onChange={e=>setIds(v=>e.target.checked?[...v,p.id]:v.filter(x=>x!==p.id))}/>{name(p)}</label>)}</div></div>{selected.length>=2?<div className="panel lifecycle-table-wrap"><table className="lifecycle-table"><thead><tr><th>Үзүүлэлт</th>{selected.map(p=><th key={p.id}><Link className="link" href={(mode==='providers'?'/providers/':'/services/')+p.id}>{name(p)}</Link></th>)}</tr></thead><tbody>{fields.map(([t,get])=><tr key={t}><th>{t}</th>{selected.map(p=><td key={p.id}>{get(p)}</td>)}</tr>)}</tbody></table><p className="muted">Үнийн нэгж ялгаатай байж болно. Чанарын тухайд нийтэлсэн туршлага, хэрэглэгчийн үнэлгээг ашиглана.</p></div>:<Empty text="Харьцуулах хоёр буюу түүнээс олон сонголт хийнэ үү."/>}</section>
}
export function PublicReviews({id}){
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;api('/providers/'+id+'/reviews').then(r=>{if(live)setData(r)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[id]);
 return <section className="panel"><Heading title="Хүлээн авсан ажлын үнэлгээ"/>{error?<p className="error">{error}</p>:!data?<p className="muted">Уншиж байна…</p>:data.count?<><h3>★ {data.average.toFixed(1)} / 5 · {data.count} үнэлгээ</h3>{data.reviews.map((r,i)=><div className="row" key={i}><div><b>{'★'.repeat(r.rating)}</b><p className="provider-long-text">{r.comment}</p></div></div>)}</>:<Empty text="Үнэлгээ хараахан байхгүй."/>}</section>
}

