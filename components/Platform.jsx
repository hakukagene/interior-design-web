'use client';
import {useEffect,useState,useCallback} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {api,roles} from '../lib/api';
import {Home,Marketplace,ListingDetail,Provider} from './Marketplace';
import {Auth,Profile,Require} from './Accounts';
import {Orders,NewOrder,OrderDetail,Messages} from './Orders';
import {Dashboard,NewListing,Later} from './Dashboard';
import {Heading,ButtonLink} from './UI';
function DataScreen({path,children}){const [data,setData]=useState(null),[error,setError]=useState('');useEffect(()=>{const c=new AbortController();setData(null);setError('');api(path,{signal:c.signal}).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e.message)});return()=>c.abort()},[path]);return error?<p className="error">{error}</p>:data?children(data):<p className="loading">Уншиж байна…</p>}
export default function Platform(){const pathname=usePathname(),router=useRouter(),parts=pathname.split('/').filter(Boolean);const [user,setUser]=useState(null),[ready,setReady]=useState(false),[items,setItems]=useState([]),[opportunities,setOpportunities]=useState([]),[orders,setOrders]=useState([]),[error,setError]=useState(''),[query,setQuery]=useState({});const [area,id,extra]=parts;
 const reload=useCallback(async()=>{setError('');try{const [a,b]=await Promise.all([api('/listings'),api('/opportunities')]);setItems(a);setOpportunities(b);if(user)setOrders(await api('/orders'));else setOrders([])}catch(e){setError(e.message)}},[user]);
 useEffect(()=>{api('/auth/me').then(setUser).catch(e=>{if(e.status!==401)setError(e.message)}).finally(()=>setReady(true))},[]);
 useEffect(()=>{setQuery(Object.fromEntries(new URLSearchParams(window.location.search)));reload()},[pathname,reload]);
 const nav=user?.role==='admin'?[['/admin','Админ систем'],['/marketplace','Marketplace']]:['org','free'].includes(user?.role)?[['/dashboard','Хяналтын самбар'],['/marketplace','Marketplace'],['/messages','Мессеж'],['/profile','Профайл']]:[['/','Нүүр'],['/marketplace','Marketplace'],['/orders','Миний захиалга'],['/messages','Мессеж'],['/profile','Профайл']];
 const requireRole=(allowed,child)=><Require user={user} roles={allowed}>{child}</Require>;
 let screen;
 if(!ready)screen=<p className="loading">Уншиж байна…</p>;
 else if(!area)screen=<Home items={items} opportunities={opportunities} user={user}/>;
 else if(area==='marketplace')screen=<Marketplace key={JSON.stringify(query)} query={query} items={items}/>;
 else if(area==='services'&&id)screen=<DataScreen path={'/listings/'+id}>{item=><ListingDetail item={item}/>}</DataScreen>;
 else if(area==='providers'&&id)screen=<DataScreen path={'/providers/'+id}>{provider=><Provider provider={provider}/>}</DataScreen>;
 else if(area==='login'||area==='register')screen=<Auth key={area} register={area==='register'} onUser={setUser}/>;
 else if(area==='profile')screen=requireRole(null,user&&<Profile user={user} onUser={setUser}/>);
 else if(area==='orders'&&id==='new')screen=requireRole(['customer'],query.listing?<DataScreen path={'/listings/'+query.listing}>{listing=><NewOrder type="direct" listing={listing}/>}</DataScreen>:<div className="panel">Эхлээд Marketplace-ээс үйлчилгээ сонгоно уу. <ButtonLink href="/marketplace">Marketplace</ButtonLink></div>);
 else if((area==='rfq'||area==='tenders')&&id==='new')screen=requireRole(['customer'],<NewOrder type={area==='rfq'?'rfq':'tender'}/>);
 else if(area==='orders'&&id)screen=requireRole(null,user&&<OrderDetail key={id} id={id} user={user}/>);
 else if(['orders','rfq','tenders'].includes(area))screen=requireRole(null,user&&<Orders items={orders} user={user} type={area==='rfq'?'rfq':area==='tenders'?'tender':undefined}/>);
 else if(area==='messages')screen=requireRole(null,<Messages items={orders}/>);
 else if(area==='dashboard'&&id==='listings'&&extra==='new')screen=requireRole(['org','free'],<NewListing/>);
 else if(area==='dashboard'||area==='admin')screen=requireRole(area==='admin'?['admin']:['org','free'],user&&<Dashboard user={user} items={items} orders={orders} tab={id} reload={reload}/>);
 else if(['contracts','projects','payments','financing'].includes(area))screen=<Later/>;
 else screen=<div className="panel"><Heading title="Хуудас олдсонгүй"/><ButtonLink href="/">Нүүр хуудас</ButtonLink></div>;
 return <><header><div className="top"><Link href="/" className="logo"><span className="mark">⌑</span><div>INTERIOR<br/>CONNECTION<small>BUILD BETTER TOGETHER</small></div></Link><nav aria-label="Үндсэн цэс">{nav.map(([p,t])=><Link key={p} href={p} className={'navbtn '+((p==='/'?pathname===p:pathname.startsWith(p))?'active':'')}>{t}</Link>)}</nav>{user?<><span className="role">{roles[user.role]}</span><button className="btn secondary small" onClick={async()=>{try{await api('/auth/logout',{method:'POST'});setUser(null);router.push('/')}catch(e){setError(e.message)}}}>Гарах</button></>:<ButtonLink href="/login">Нэвтрэх</ButtonLink>}</div><div className="demo">MVP · PostgreSQL · DAN, цахим гэрээ, банк болон бодит төлбөр холбогдоогүй</div></header><main className="wrap">{error&&<p className="error" role="alert">{error} <button className="btn secondary small" onClick={reload}>Дахин оролдох</button></p>}{screen}<footer className="footer"><span>INTERIOR CONNECTION · MVP v0.3</span><span>Интерьер ба барилгын нэгдсэн платформ</span></footer></main></>
}
