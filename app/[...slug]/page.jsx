import {Suspense} from 'react';
import Platform from '../../components/Platform';
import {notFound} from 'next/navigation';
const pages=new Set('inspiration planner compare marketplace providers login register profile tenders progress orders rfq projects messages dashboard notifications office payments admin contracts financing'.split(' '));
export default async function Screen({params}){
 const parts=(await params).slug;
 const [area,id,extra]=parts;
 if(area==='providers'&&id||area==='services'){
   if(extra||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id||''))notFound();
   const endpoint=area==='services'?'listings':'providers';
   const response=await fetch((process.env.API_URL||'http://127.0.0.1:4000')+'/api/'+endpoint+'/'+id,{
     cache:'no-store',signal:AbortSignal.timeout(2500)
   }).catch(()=>null);
   if(response?.status===404)notFound();
 }else{
   if(!pages.has(area))notFound();
   if(id){
     const valid=area==='orders'&&parts.length===2||
       ['rfq','tenders'].includes(area)&&id==='new'&&parts.length===2||
       area==='dashboard'&&((parts.length===2&&['overview','listings','requests','quotes','later'].includes(id))||
         (parts.length===3&&id==='listings'&&(extra==='new'||/^[a-f0-9-]{36}$/i.test(extra))))||
       area==='admin'&&parts.length===2&&'dashboard users companies products categories projects tenders payments reviews reports banner cms analytics audit settings integrations'.split(' ').includes(id);
     if(!valid)notFound();
   }
 }
 return <Suspense fallback={<p className="loading">Уншиж байна…</p>}><Platform/></Suspense>}
import {metadataFor} from '../../lib/seo';
export async function generateMetadata({params}){return metadataFor((await params).slug)}
