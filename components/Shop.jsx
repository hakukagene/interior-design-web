import {useEffect,useState} from 'react';
import Link from 'next/link';
import {money} from '../lib/api';
import QRCode from '../lib/qr';

const key='interior.market.v1';
function read(){
 try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
function update(change){
 try{
  const next={...read()};
  change(next);
  localStorage.setItem(key,JSON.stringify(next));
  window.dispatchEvent(new Event('market-change'));
 }catch{alert('Хөтчийн хадгалах санг ашиглах боломжгүй байна.')}
}
export function useShop(){
 const [state,set]=useState({});
 useEffect(()=>{
  const refresh=()=>set(read());
  refresh();
  window.addEventListener('market-change',refresh);
  window.addEventListener('storage',refresh);
  return ()=>{window.removeEventListener('market-change',refresh);window.removeEventListener('storage',refresh)};
 },[]);
 return {saved:state.saved||[],recent:state.recent||[],cart:state.cart||[]};
}
const order=(id,qty,options)=>'/orders/new?'+new URLSearchParams({listing:id,qty,options});
export function Basket({items,cart}){
 const rows=cart.map(row=>({...row,item:items.find(i=>i.id===row.id)}));
 function edit(index,qty){
  update(s=>{if(qty===null)s.cart.splice(index,1);else s.cart[index].qty=qty});
 }
 return <section className="shop-box"><h3>Миний сагс</h3>
 {rows.map(({item,qty,options},i)=><div className="shop-row" key={i}>
  <div><strong>{item?.title||'Зар идэвхгүй'}</strong><p>{options}</p></div>
  <input aria-label="Тоо хэмжээ" type="number" step="1" min="1" max={item?.details?.stock??1000000} value={qty} onChange={e=>edit(i,Math.min(1000000,Math.max(1,Math.floor(+e.target.value))))}/>
  {item&&<><b>{money(qty*item.price)}</b>{qty>item.details?.stock?<span>Үлдэгдэл хүрэлцэхгүй</span>:<Link href={order(item.id,qty,options)}>Захиалах →</Link>}</>}
  <button type="button" onClick={()=>edit(i,null)}>Хасах</button>
 </div>)}
 <strong>Нийт {money(rows.reduce((sum,r)=>sum+(r.item?.price||0)*r.qty,0))}</strong>
 <p>Хүргэлт ороогүй. Зар бүрд тусдаа хүсэлт илгээнэ.</p></section>
}
function Share({id}){
 const [qr,set]=useState(null);
 return <details onToggle={e=>{
  if(!e.currentTarget.open||qr)return;
  const code=new QRCode(-1,0);
  code.addData(location.origin+'/services/'+id);
  code.make();
  set(code.modules);
 }}><summary>QR кодоор хуваалцах</summary>
 {qr&&<svg width="212" role="img" aria-label="Зарын QR код" shapeRendering="crispEdges" viewBox={[-4,-4,qr.length+8,qr.length+8].join(' ')} style={{background:'white'}}>
 {qr.map((row,y)=>row.map((on,x)=>on&&<rect key={x} x={x} y={y} width="1" height="1"/>))}
 </svg>}</details>
}
export function Gallery({item,children}){
 const images=item.details?.images||[];
 const [index,set]=useState(0),[zoom,toggle]=useState(false),[failed,fail]=useState(false);
 if(!images.length)return children;
 return <div className="shop-gallery">
 {failed?children:<button type="button" aria-label="Зураг томруулах" aria-pressed={zoom} onClick={()=>toggle(!zoom)}>
 <img src={images[index]} alt={item.title} referrerPolicy="no-referrer" onError={()=>fail(true)}/></button>}
 <div>{images.map((url,i)=><button key={i} aria-label={'Зураг '+(i+1)} aria-pressed={index===i} onClick={()=>{set(i);toggle(false);fail(false)}}><img referrerPolicy="no-referrer" src={url} alt={String(i+1)}/></button>)}</div>
 </div>
}
export function Choices({item}){
 const {id,details:d={},history=[]}=item;
 const {saved,cart}=useShop();
 const [values,set]=useState({});
 useEffect(()=>update(s=>{s.recent=[id,...(s.recent||[]).filter(x=>x!==id)].slice(0,12)}),[id]);
 const labels={colors:'Өнгө',sizes:'Хэмжээ',materials:'Материал'};
 const fields=Object.keys(labels).map(k=>[k,(d[k]||'').split(',').map(x=>x.trim()).filter(Boolean)]).filter(([,v])=>v.length);
 const options=fields.map(([k,v])=>labels[k]+': '+(values[k]||v[0])).join(' · ');
 const added=cart.some(r=>r.id===id&&r.options===options);
 const liked=saved.includes(id);
 return <div className="shop-options">
 {d.original&&<del>{money(d.original)}</del>}
 {d.stock!=null&&<strong>Үлдэгдэл · {d.stock}</strong>}
 {fields.map(([k,list])=><label key={k}>{labels[k]}<select onChange={e=>set({...values,[k]:e.target.value})}>{list.map((v,i)=><option key={i}>{v}</option>)}</select></label>)}
 {Object.entries({delivery:'Хүргэлт',duration:'Хугацаа',experience:'Туршлага',warranty:'Баталгаа',deposit:'Барьцаа',availability:'Сул хугацаа'}).map(([k,label])=>d[k]&&<p key={k}><b>{label}</b> · {d[k]}</p>)}
 {item.kind==='Түрээс'&&<label>Хүсэлт гаргах өдөр<input type="date" value={values.day||''} onChange={e=>set({day:e.target.value})}/></label>}
 <div className="actions">
 {d.stock===0?<b>Дууссан</b>:<>
 <Link className="btn" href={order(id,1,values.day?'Түрээслэх өдөр: '+values.day:options)}>Шууд захиалах</Link>
 {item.kind==='Бүтээгдэхүүн'&&(added?<Link href="/marketplace?basket=1">Сагс үзэх →</Link>:<button className="btn secondary" onClick={()=>update(s=>{s.cart=[...(s.cart||[]),{id,qty:1,options}]})}>Сагсанд нэмэх</button>)}</>}
 <button aria-pressed={liked} className="btn secondary" onClick={()=>update(s=>{s.saved=liked?saved.filter(x=>x!==id):[id,...saved]})}>{liked?'♥ Хадгалсан':'♡ Хадгалах'}</button>
 </div>
 {history.length>0&&<details><summary>Үнийн түүх</summary>{history.map(h=><p key={h.until}>{new Date(h.until).toLocaleDateString('mn-MN')} хүртэл · {money(h.price)}</p>)}</details>}
 <Share id={id}/>
 </div>
}

export function MarketMap({items,onOpen,onArea}){
 const points=items.filter(i=>i.details?.lat!=null);
 const [view,set]=useState(null);
 if(!points.length)return <p>Энэ шүүлтүүрт координаттай зар алга.</p>;
 const {lat,lng}=points[0].details;
 const scale=256*2**10;
 const project=(lat,lng)=>[(lng/360+.5)*scale,(.5-Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*Math.PI/180))/(2*Math.PI))*scale];
 const [x,y]=view||project(lat,lng);
 const local=points.map(i=>{
  const [a,b]=project(i.details.lat,i.details.lng);
  return {i,left:256+a-x,top:160+b-y};
 }).filter(p=>p.left>=0&&p.left<=512&&p.top>=0&&p.top<=320);
 return <div className="shop-box">
 <select aria-label="Газрын зургийн төв" value="" onChange={e=>{const d=points.find(i=>i.id===e.target.value)?.details;if(d)set(project(d.lat,d.lng))}}>
 <option value="">Байршил руу очих</option>{points.map(i=><option value={i.id} key={i.id}>{i.loc} · {i.title}</option>)}</select>
 <div className="shop-map">
 {Array.from({length:9},(_,n)=>{
  const a=Math.floor(x/256)+n%3-1,b=Math.floor(y/256)+Math.floor(n/3)-1;
  return b>=0&&b<1024&&<img key={n} alt="" src={'https://tile.openstreetmap.org/10/'+((a+1024)%1024)+'/'+b+'.png'} style={{left:(256+256*a-x)/5.12+'%',top:(160+256*b-y)/3.2+'%'}}/>
 })}
 {local.map(({i,left,top})=><button key={i.id} title={i.title} aria-label={i.title} onClick={()=>onOpen(i)} style={{left:left/5.12+'%',top:top/3.2+'%'}}/>)}
 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
 </div>
 <div className="actions">{[['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]].map(([label,a,b])=><button className="btn secondary" key={label} onClick={()=>set([x+a*160,y+b*120])}>{label}</button>)}
 <button className="btn" onClick={()=>onArea(local.map(p=>p.i.id))}>Энэ бүсээс хайх ({local.length})</button></div>
 </div>
}
