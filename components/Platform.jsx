'use client';
import {ShopProvider} from './Shop';
import {Notifications} from './Member';
import {Office} from './Office';
import Console from './Console';
import {Payments} from './Billing';
import {TenderAlerts} from './Tender';
import {useEffect,useState,useCallback,useRef} from 'react';
import Link from 'next/link';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import Home,{LineIcon,Inspiration} from './Home';
import {api,categories,roles,isOwnWork} from '../lib/api';
import {clearDraft,withNext} from '../lib/session';
import {Marketplace,ListingDetail} from './Marketplace';
import {Provider} from './Providers';
import Providers from './designs/providers';
import {Projects} from './Workflows';
import Tenders from './designs/tenders';
import {Progress} from './Progress';
import {Planner,Compare} from './CustomerTools';
import {Auth,Profile,Require} from './Accounts';
import {Orders,NewOrder,OrderDetail,Messages} from './Orders';
import {Dashboard,ListingForm,Later} from './Dashboard';
import {Heading,ButtonLink,OrderList} from './UI';
function DataScreen({path,children}){const [data,setData]=useState(null),[error,setError]=useState('');useEffect(()=>{const c=new AbortController();setData(null);setError('');const timer=setTimeout(()=>api(path,{signal:c.signal}).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e.message)}),0);return()=>{clearTimeout(timer);c.abort()}},[path]);return error?<p className="error">{error}</p>:data?children(data):<p className="loading">Уншиж байна…</p>}
export default function Platform({classic=false}){const pathname=usePathname(),router=useRouter(),parts=classic?[]:pathname.split('/').filter(Boolean);const [user,setUser]=useState(null),[ready,setReady]=useState(false),[items,setItems]=useState([]),[listingsReady,setListingsReady]=useState(false),[listingsError,setListingsError]=useState(false),[orders,setOrders]=useState([]),[error,setError]=useState('');const searchParams=useSearchParams(),query=Object.fromEntries(searchParams.entries());const [area,id,extra]=parts;
 const [site,siteSet]=useState(null);
 useEffect(()=>{api('/site').then(s=>{if(s.categories?.length===6)categories.splice(0,6,...s.categories);siteSet(s)}).catch(()=>{})},[]);
 useEffect(()=>{const page=area||'home';if(['home','marketplace','providers','tenders','planner','orders','register','login','projects','compare','services','messages'].includes(page))api('/metrics',{method:'POST',body:{page}}).catch(()=>{})},[pathname]);
 const headerRef=useRef(null),shellRef=useRef(null);
 useEffect(()=>{const header=headerRef.current,shell=shellRef.current;if(!header||!shell)return;const measure=()=>shell.style.setProperty('--actual-header-height',header.getBoundingClientRect().height+'px');measure();if(typeof ResizeObserver==='undefined'){window.addEventListener('resize',measure);return()=>window.removeEventListener('resize',measure)}const observer=new ResizeObserver(measure);observer.observe(header);return()=>observer.disconnect()},[]);
 const reload=useCallback(async(signal)=>{
   setError('');
   const options=signal?{signal}:{};
   const needsListings=['marketplace','services','dashboard','payments','compare','planner'].includes(area)||classic;
   const needsOrders=user&&(area==='dashboard'||(['orders','rfq'].includes(area)&&!id));
   const tasks=[];
   if(needsListings&&(!['dashboard','payments','planner'].includes(area)||user)){
     setListingsError(false);
     tasks.push((async()=>{
       try{
         const a=await api('/listings',options);
         if(['dashboard','payments','compare','planner'].includes(area)){
           while(a.length&&a.length%48===0){
             const page=await api('/listings?offset='+a.length,options);
             if(!page.length)break;
             a.push(...page);
           }
         }
         if(!signal?.aborted)setItems(a);
       }catch(e){if(!signal?.aborted){setListingsError(true);setError(e.message)}}
       finally{if(!signal?.aborted)setListingsReady(true)}
     })());
   }
   if(needsOrders)tasks.push(api('/orders',options).then(rows=>{if(!signal?.aborted)setOrders(rows)}).catch(e=>{if(!signal?.aborted)setError(e.message)}));
   else setOrders([]);
   await Promise.all(tasks);
 },[area,id,user,classic]);
 useEffect(()=>{api('/auth/me').then(setUser).catch(e=>{if(e.status!==401)setError(e.message)}).finally(()=>setReady(true))},[]);
 useEffect(()=>{
   if(!ready&&area)return;
   const ctrl=new AbortController();
   const timer=setTimeout(()=>reload(ctrl.signal),0);
   return ()=>{clearTimeout(timer);ctrl.abort()};
 },[ready,area,reload]);
 const nav=[['/','Нүүр'],['/marketplace','Зах зээл'],['/providers','Гүйцэтгэгчид'],['/tenders','Тендер']];
 const requireRole=(allowed,child)=><Require user={user} roles={allowed}>{child}</Require>;
 // Guests can fill in a request; signing in is asked only when they submit it.
 const customerOrGuest=child=>user?requireRole(['customer'],child):child;
 const here=pathname+(searchParams.size?'?'+searchParams:'');
 const next=['login','register'].includes(area)?query.next:area?here:null;
 let screen;
 if(!area)screen=<Home classic={classic} headline={site?.headline} user={user} items={items} loading={!listingsReady} loadError={listingsError}/>;
 else if(!ready)screen=<p className="loading">Уншиж байна…</p>;
 else if(area==='inspiration')screen=<Inspiration/>;
 else if(area==='planner')screen=requireRole(['customer'],<Planner items={items}/>);
 else if(area==='compare')screen=<Compare account={user?.id} ready={listingsReady} failed={listingsError} key={(user?.id||'guest')+(query.mode||'providers')+(query.ids||'')} initialMode={query.mode==='listings'?'listings':'providers'} initialIds={(query.ids||'').split(',').filter(Boolean).slice(0,4)} items={items}/>;
 else if(area==='marketplace')screen=<Marketplace query={query} items={items} loading={!listingsReady} loadError={listingsError}/>;
 else if(area==='services'&&id)screen=<DataScreen path={'/listings/'+id}>{item=><ListingDetail key={item.id} items={items} item={item}/>}</DataScreen>;
 else if(area==='providers'&&!id)screen=<DataScreen path="/providers">{providers=><Providers providers={providers} user={user}/>}</DataScreen>;
 else if(area==='providers'&&id)screen=<DataScreen path={'/providers/'+id}>{provider=><Provider key={provider.id} provider={provider} user={user}/>}</DataScreen>;
 else if(area==='login'||area==='register')screen=<Auth key={area+':'+query.role} initialRole={['org','free'].includes(query.role)?query.role:'customer'} register={area==='register'} next={query.next} onUser={setUser}/>;
 else if(area==='profile')screen=requireRole(null,user&&<Profile user={user} onUser={setUser}/>);
 else if(area==='tenders'&&!id)screen=<DataScreen path="/opportunities">{items=>user?<DataScreen path="/orders">{own=><Tenders key={user.id+':'+(query.view||'')} items={items} user={user} orders={own} initialView={query.view}/>}</DataScreen>:<Tenders items={items} user={null}/>}</DataScreen>;
 else if(area==='progress')screen=user?<DataScreen path="/orders">{own=><Progress key={user.id} user={user} orders={own}/>}</DataScreen>:<Progress user={null}/>;
 else if(area==='orders'&&id==='new')screen=customerOrGuest(query.listing?<DataScreen path={'/listings/'+query.listing}>{listing=><NewOrder key={here} preset={query} type="direct" listing={listing} user={user} path={here}/>}</DataScreen>:query.provider?<DataScreen path={'/providers/'+query.provider}>{provider=><NewOrder key={here} preset={query} type="direct" provider={provider} user={user} path={here}/>}</DataScreen>:<div className="panel">Эхлээд үйлчилгээ эсвэл гүйцэтгэгч сонгоно уу. <ButtonLink href="/marketplace">Зах зээл</ButtonLink> <ButtonLink href="/providers" secondary>Гүйцэтгэгчид</ButtonLink></div>);
 else if((area==='rfq'||area==='tenders')&&id==='new')screen=customerOrGuest(<NewOrder key={area} type={area==='rfq'?'rfq':'tender'} user={user} path={here}/>);
 else if(area==='orders'&&id)screen=requireRole(null,user&&<OrderDetail key={id} id={id} user={user} peer={query.peer}/>);
 else if(area==='projects')screen=user?<DataScreen path="/orders">{own=><Projects key={user.id} user={user} orders={own}/>}</DataScreen>:<Projects user={null}/>;
 else if(['orders','rfq','tenders'].includes(area))screen=requireRole(null,user&&<Orders items={['org','free'].includes(user.role)?orders.filter(o=>isOwnWork(o,user)):orders} user={user} type={area==='rfq'?'rfq':area==='tenders'?'tender':undefined}/>);
 else if(area==='messages')screen=requireRole(null,<DataScreen path="/conversations">{items=><Messages items={items}/>}</DataScreen>);
 else if(area==='dashboard'&&id==='listings'&&extra==='new')screen=requireRole(['org','free'],<ListingForm key="new"/>);
 else if(area==='dashboard'&&id==='listings'&&extra)screen=requireRole(['org','free'],user&&<DataScreen path={'/listings/'+extra}>{item=>item.owner_id===user.id?<ListingForm key={item.id} item={item}/>:<div className="panel error">Энэ саналыг засах эрхгүй.</div>}</DataScreen>);
 else if(area==='notifications')screen=requireRole(null,<Notifications/>);
 else if(area==='office')screen=requireRole(null,<Office/>);
 else if(area==='payments')screen=requireRole(null,<Payments user={user} items={items}/>);
 else if(area==='admin')screen=requireRole(['admin'],<Console view={id} key={id}/>);
 else if(area==='dashboard')screen=requireRole(['org','free'],user&&<Dashboard user={user} items={items} orders={orders} tab={id} reload={reload}/>);
 else if(['contracts','financing'].includes(area))screen=<Later area={area} services={site?.services}/>;
 else screen=<div className="panel"><Heading title="Хуудас олдсонгүй"/><ButtonLink href="/">Нүүр хуудас</ButtonLink></div>;
 const logout=async()=>{try{await api('/auth/logout',{method:'POST'});clearDraft();setUser(null);router.push('/')}catch(e){setError(e.message)}};
 return <div ref={shellRef} className={area?'app-shell':'app-shell landing-shell'}>
   <header ref={headerRef} className="site-header">
     <div className="top">
       <Link href="/" className="logo" aria-label="Interior Connection нүүр хуудас"><span className="brand-mark"><LineIcon name="logo" size={43}/></span><span className="brand-name">INTERIOR<br/>CONNECTION</span></Link>
       <span className="brand-tagline">Дизайн · Барилга · Тавилга</span>
       <nav className="main-nav" aria-label="Үндсэн цэс">{nav.map(([p,t])=><Link key={p} href={p} className={'navbtn '+((p==='/'?pathname==='/':pathname===p||pathname.startsWith(p+'/')||(p==='/marketplace'&&area==='services'))?'active':'')} aria-current={pathname===p?'page':undefined}>{t}</Link>)}</nav>
       <div className="header-actions">
         {user?<details className="account-menu" key={pathname}><summary>{user.avatar&&<img className="avatar-small" alt="" src={user.avatar}/>}{user.name}<span aria-hidden="true">⌄</span></summary><div className="account-dropdown"><span className="muted">{roles[user.role]}</span>{user.role==='admin'?<Link href="/admin">Админ систем</Link>:['org','free'].includes(user.role)?<><Link href="/dashboard">Хяналтын самбар</Link><Link href="/projects">Миний төслүүд</Link><Link href="/progress">Явц ба үнэлгээ</Link></>:<><Link href="/planner">Төсөл үүсгэх</Link><Link href="/projects">Миний төслүүд</Link><Link href="/progress">Явц ба үнэлгээ</Link><Link href="/orders">Миний захиалга</Link></>}<Link href="/office">Байгууллага</Link><Link href="/payments">Төлбөр, нэхэмжлэх</Link><Link href="/notifications">Мэдэгдэл</Link><Link href="/messages">Мессеж</Link>{user.role!=='admin'&&<Link href="/profile">Профайл</Link>}<button onClick={logout}>Гарах</button></div></details>:ready?<><ButtonLink href={withNext('/login',next)} secondary>Нэвтрэх</ButtonLink><ButtonLink href={withNext('/register',next)}>Бүртгүүлэх</ButtonLink></>:<span className="muted">Уншиж байна…</span>}
       </div>
     </div>
   </header>
   <main className={(area==='marketplace'||area==='providers'&&!id)?'wrap content-wrap marketplace-wrap':area?'wrap content-wrap':'landing-main'}>
     {error&&<div className="error service-error" role="alert">{error} <button className="btn secondary small" onClick={()=>reload()}>Дахин оролдох</button></div>}
     {area&&user&&<TenderAlerts key={user.id}/>}
     {['services','marketplace'].includes(area)?<ShopProvider key={user?.id||'guest'} user={user}>{screen}</ShopProvider>:screen}
     {area&&<footer className="footer"><span>INTERIOR CONNECTION</span><details style={{maxWidth:'38rem'}}><summary style={{cursor:'pointer'}}>Ашиглалт, мэдээлэл ба буцаалт</summary>
 <p>Захиалга илгээхээс өмнө үнэ, нэгж, үлдэгдэл, түрээсийн хугацааг шалгаарай. Нээлттэй тендер болон саналын хүсэлтэд гэрийн хаяг, хувийн мэдээллээ бүү оруулаарай.</p>
 <p>Сагс энэ хөтөч дээр хадгалагдана. Хамтын төхөөрөмж дээр ажлаа дуусгаад бүртгэлээс гарна уу.</p>
 <p>Санал сонгосны дараа ажил эхлэхээс өмнө хоёр тал цуцлалтыг зөвшөөрнө. Ажил эхэлсэн бол төслийн хэсэгт маргаан нээнэ.</p>
 <p>Төлбөр гацвал дахин төлөхөөс өмнө «Төлбөр» хэсэгт төлөв шалгаж, цуцлуулахаар шалгуулна уу. Төлсөн бол «Буцаалт хүсэх» товчийг сонгоно.</p>
 <p>Нийтэлсэн зар болон нээлттэй ажлын тайлбарыг бусад хэрэглэгч харна. Захиалга, хавсралт болон төлбөрийн түүх системд хадгалагдана.</p>
 {site?.services?.support&&<p><a href={'mailto:'+site.services.support}>Гомдол гаргах, тусламж авах · {site.services.support}</a> — Захиалгын дугаараа хавсаргана уу. Нууц үг, баталгаажуулах кодоо бүү илгээгээрэй.</p>}
 {Object.entries({terms:'Ашиглах нөхцөл',privacy:'Нууцлалын журам',refunds:'Буцаалтын нөхцөл'}).map(([k,label])=>site?.services?.[k]&&<p key={k}><a href={site.services[k]} rel="noreferrer" target="_blank">{label} ↗</a></p>)}
 </details></footer>}
   </main>
 </div>
}




