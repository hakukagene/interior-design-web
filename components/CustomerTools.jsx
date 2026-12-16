'use client';
import {useEffect,useState} from 'react';


import {api} from '../lib/api';
import {Heading,Empty} from './UI';
export {default as Planner} from './Planner';
export {default as Compare} from './Comparison';
export function PublicReviews({id}){
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;api('/providers/'+id+'/reviews').then(r=>{if(live)setData(r)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[id]);
 return <section className="panel"><Heading title="Хүлээн авсан ажлын үнэлгээ"/>{error?<p className="error">{error}</p>:!data?<p className="muted">Уншиж байна…</p>:data.count?<><h3>★ {data.average.toFixed(1)} / 5 · {data.count} үнэлгээ</h3>{data.reviews.map((r,i)=><div className="row" key={i}><div><b>{'★'.repeat(r.rating)}</b><p className="provider-long-text">{r.comment}</p></div></div>)}</>:<Empty text="Үнэлгээ хараахан байхгүй."/>}</section>
}


