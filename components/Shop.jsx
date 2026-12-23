import {usePathname,useSearchParams} from 'next/navigation';
import {validQuantity,quantityStep,today,rentalDay} from '../lib/orderRules.cjs';
import {createContext,useContext,useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {api,money} from '../lib/api';
import QRCode from '../lib/qr';

const shopKey=id=>'interior.market.v2.'+(id||'guest');
function readShop(id){
 try{return JSON.parse(localStorage.getItem(shopKey(id)))||{}}catch{return {}}
}
export function finishBasket(user,preset,guest,amount){
 if(!preset.from?.startsWith('/marketplace?')||!new URLSearchParams(preset.from.split('?')[1]).has('basket'))return;
 const owner=guest?null:user.id;
 const state=readShop(owner);
 const index=state.cart?.findIndex(row=>row.id===preset.listing&&row.options===(preset.options||'')&&Number(row.qty)===Number(preset.qty));
 if(index>=0){
   const remaining=Math.round((Number(preset.qty)-Number(amount))*100)/100;
   if(remaining>0)state.cart[index].qty=remaining;else state.cart.splice(index,1);
   try{localStorage.setItem(shopKey(owner),JSON.stringify(state))}catch{alert('Хүсэлт илгээгдсэн. Сагсыг шинэчилж чадсангүй.')}
 }
}
const ShopContext=createContext(null);
export function ShopProvider({user,children}){
 const key=shopKey(user?.id);
 const [state,set]=useState({});
 const [favorites,setFavorites]=useState(null);
 const [message,report]=useState('');
 const [saving,lock]=useState(false);
 const read=useCallback(()=>readShop(user?.id),[user?.id]);
 const update=useCallback(change=>{
   try{
     const next={...read()};
     change(next);
     localStorage.setItem(key,JSON.stringify(next));
     set(next);
   }catch{report('Хөтчийн хадгалах санг ашиглах боломжгүй байна.')}
 },[key,read]);
 useEffect(()=>{
   const refresh=()=>set(read());
   refresh();
   window.addEventListener('storage',refresh);
   return ()=>window.removeEventListener('storage',refresh);
 },[read]);
 const [guest,offer]=useState(null);
 const [attempt,retry]=useState(0);
 const [failed,fail]=useState('');
 useEffect(()=>{
   if(!user)return;
   const ctrl=new AbortController();
   const data=readShop();
   if(data.saved?.length||data.cart?.length)offer(data);
   fail('');
   const timer=setTimeout(()=>api('/favorites',{signal:ctrl.signal}).then(x=>{if(!ctrl.signal.aborted)setFavorites(x)}).catch(e=>{if(!ctrl.signal.aborted)fail(e.message)}),0);
   return ()=>{clearTimeout(timer);ctrl.abort()};
 },[user?.id,attempt]);
 async function transfer(){
   lock(true);report('');
   try{
     for(const id of guest.saved||[]){
       if(saved.includes(id))continue;
       try{setFavorites(await api('/favorites',{method:'POST',body:{kind:'product',item:id}}))}
       catch(e){if(e.status!==404)throw e;report('Идэвхгүй зар нэгтгэгдсэнгүй.')}
     }
     const next=read();
     next.cart=next.cart||[];
     for(const row of guest.cart||[]){
       if(!next.cart.some(r=>r.id===row.id&&r.options===row.options))next.cart.push(row);
     }
     localStorage.setItem(key,JSON.stringify(next));
     set(next);
     const current=readShop();
     current.cart=(current.cart||[]).filter(r=>!guest.cart?.some(x=>x.id===r.id&&x.options===r.options&&x.qty===r.qty));
     current.saved=(current.saved||[]).filter(id=>!guest.saved?.includes(id));
     localStorage.setItem(shopKey(),JSON.stringify(current));
     offer(null);
   }catch(e){report(e.message)}finally{lock(false)}
 }
 const saved=user?(favorites||[]).filter(x=>x.kind==='product').map(x=>x.item):state.saved||[];
 async function toggle(id){
   const remove=saved.includes(id);
   if(!user)return update(s=>{s.saved=remove?saved.filter(x=>x!==id):[id,...saved]});
   if(!favorites||saving)return;
   lock(true);report('');
   try{setFavorites(await api('/favorites',{method:'POST',body:{kind:'product',item:id,remove}}))}
   catch(e){report(e.message)}finally{lock(false)}
 }
 return <ShopContext.Provider value={{update,toggle,saved,failed,reloadSaved:()=>retry(n=>n+1),loadingSaved:!!user&&!favorites&&!failed,cart:state.cart||[],recent:state.recent||[],saving:saving||!!(user&&!favorites),message}}>
 {guest&&<div className="work-guide-note">Зочны сагс, хадгалсан зарыг бүртгэлдээ нэгтгэх үү? Давхардсан барааны бүртгэл дэх тоо хэвээр үлдэнэ.
 <div className="actions"><button className="btn small" disabled={saving||!favorites} onClick={transfer}>Нэгтгэх</button>
 <button className="link" disabled={saving} onClick={()=>offer(null)}>Алгасах</button></div></div>}
 {message&&<p role="alert" className="error">{message}</p>}
 {children}</ShopContext.Provider>
}
export function useShop(){return useContext(ShopContext)}
function useOrderLink(){
 const current=usePathname(),query=useSearchParams();
 return (id,qty,options,day='')=>{
   const from=current+(query.size?'?'+query:'');
   return '/orders/new?'+new URLSearchParams({listing:id,qty,options,from,...(day?{day}:{})});
 };
}
export function Basket({items,cart}){
 const {update}=useShop(),order=useOrderLink();
 const rows=cart.map(row=>{
   const item=items.find(i=>i.id===row.id);
   const amount=item&&validQuantity(row.qty,item.unit,item.details?.stock)?Math.round(row.qty*item.price):null;
   return {...row,item,amount};
 });
 function edit(index,qty){
  update(s=>{if(qty===null)s.cart.splice(index,1);else s.cart[index].qty=qty});
 }
 return <section className="shop-box"><h3>Миний сагс</h3>
 {rows.map(({item,qty,options,amount},i)=><div className="shop-row" key={i}>
  <div><strong>{item?.title||'Зар идэвхгүй'}{item?.details?.sampleKey?' · Жишээ зар':''}</strong><p>{options}</p></div>
  <input aria-label="Тоо хэмжээ" type="number" step={quantityStep(item?.unit)} min={quantityStep(item?.unit)} max={item?.details?.stock??1000000} value={qty} onChange={e=>edit(i,e.target.value)}/>
  {item&&<><b>{amount===null?'—':money(amount)}</b>{qty>item.details?.stock?<span>Үлдэгдэл хүрэлцэхгүй</span>:!validQuantity(qty,item.unit)?<span>Тоо хэмжээг шалгана уу</span>:<Link href={order(item.id,qty,options)}>Захиалах →</Link>}</>}
  <button type="button" onClick={()=>edit(i,null)}>Хасах</button>
 </div>)}
 <strong>Нийт {money(rows.reduce((sum,r)=>sum+(r.amount||0),0))}</strong>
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
 const {saved,cart,update,toggle,saving,message,failed,reloadSaved}=useShop(),order=useOrderLink();
 const [values,set]=useState({});
 useEffect(()=>update(s=>{s.recent=[id,...(s.recent||[]).filter(x=>x!==id)].slice(0,12)}),[id,update]);
 const labels={colors:'Өнгө',sizes:'Хэмжээ',materials:'Материал'};
 const fields=Object.keys(labels).map(k=>[k,(d[k]||'').split(',').map(x=>x.trim()).filter(Boolean)]).filter(([,v])=>v.length);
 const options=fields.map(([k,v])=>labels[k]+': '+(values[k]||v[0])).join(' · ');
 const initial=Math.min(1,d.stock??1);
 const added=cart.some(r=>r.id===id&&r.options===options);
 const liked=saved.includes(id);
 return <div className="shop-options">
 {d.original&&<del>{money(d.original)}</del>}
 {d.stock!=null&&<strong>Үлдэгдэл · {d.stock}</strong>}
 {fields.map(([k,list])=><label key={k}>{labels[k]}<select onChange={e=>set({...values,[k]:e.target.value})}>{list.map((v,i)=><option key={i}>{v}</option>)}</select></label>)}
 {Object.entries({delivery:'Хүргэлт',duration:'Хугацаа',experience:'Туршлага',warranty:'Баталгаа',deposit:'Барьцаа',availability:'Сул хугацаа'}).map(([k,label])=>d[k]&&<p key={k}><b>{label}</b> · {d[k]}</p>)}
 {item.kind==='Түрээс'&&<p>Зэрэг түрээслүүлэх тоо · {d.capacity??1} ш</p>}
 {item.kind==='Түрээс'&&<label>Түрээс эхлэх өдөр<input required min={today()} type="date" value={values.day||''} onChange={e=>set({...values,day:e.target.value})}/></label>}
 <div className="actions">
 {d.stock===0?<b>Дууссан</b>:<>
 {item.kind==='Түрээс'&&!rentalDay(values.day)?<button disabled className="btn">Өдөр сонгоно уу</button>:<Link className="btn" href={order(id,initial,options,values.day)}>Шууд захиалах</Link>}
 {item.kind==='Бүтээгдэхүүн'&&(added?<Link href="/marketplace?basket=1">Сагс үзэх →</Link>:<button className="btn secondary" onClick={()=>update(s=>{s.cart=[...(s.cart||[]),{id,qty:initial,options}]})}>Сагсанд нэмэх</button>)}</>}
 <button aria-pressed={liked} className="btn secondary" disabled={saving} onClick={()=>toggle(id)}>{liked?'♥ Хадгалсан':'♡ Хадгалах'}</button>
 </div>
 {message&&<p role="alert">{message}</p>}
 {failed&&<p role="alert">Хадгалсан заруудыг уншиж чадсангүй. <button className="link" onClick={reloadSaved}>Дахин оролдох</button></p>}
 {history.length>0&&<details><summary>Үнийн түүх</summary>{history.map(h=><p key={h.until}>{new Date(h.until).toLocaleDateString('mn-MN')} хүртэл · {money(h.price)}</p>)}</details>}
 <Share id={id}/>
 </div>
}

// Approximate demo positions only. Never infer coordinates for real listings.
const demoPoints={
 kitchen:[47.907,106.87],layout:[47.92,106.94],sconce:[47.916,106.91],
 drill:[49.47,105.96],finish:[47.933,106.85],styling:[47.902,106.99],
 quartz:[49.03,104.06],cargo:[49.015,104.035],wardrobe:[47.89,106.9],
 lighting:[47.92,106.98],samples:[47.891,106.95],laser:[49.485,105.94]
};
const scale=256*2**10;
const project=(lat,lng)=>[(lng/360+.5)*scale,(.5-Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*Math.PI/180))/(2*Math.PI))*scale];
const unproject=([x,y])=>[Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI,(x/scale-.5)*360].map(n=>Number(n.toFixed(6)));
export function parseCenter(text){
 if(!text||!/^[-\d.]+,[-\d.]+$/.test(text))return null;
 const p=text.split(',').map(Number);
 return Math.abs(p[0])<=85.1&&Math.abs(p[1])<=180?p:null;
}
function pointOf(i){
 const d=i.details;
 if(d?.lat!=null&&d?.lng!=null)return [d.lat,d.lng];
 return Object.hasOwn(demoPoints,d?.sampleKey)?demoPoints[d.sampleKey]:null;
}
export function mapRows(items,center){
 const [x,y]=project(...center);
 return items.flatMap(i=>{
   const pos=pointOf(i);
   if(!pos)return [];
   const [a,b]=project(...pos),left=256+a-x,top=160+b-y;
   return left>=0&&left<=512&&top>=0&&top<=320?[{i,left,top,distance:Math.hypot(a-x,b-y)}]:[];
 });
}
function Tiles({center,move,children,onPick}){
 const [x,y]=project(...center);
 return <>
 <div className="shop-map" style={onPick?{cursor:'crosshair'}:undefined} onClick={e=>{
   if(!onPick||e.target.closest('button,a'))return;
   const rect=e.currentTarget.getBoundingClientRect();
   onPick(unproject([x-256+(e.clientX-rect.left)*512/rect.width,y-160+(e.clientY-rect.top)*320/rect.height]));
 }}>
 {Array.from({length:9},(_,n)=>{
  const a=Math.floor(x/256)+n%3-1,b=Math.floor(y/256)+Math.floor(n/3)-1;
  return b>=0&&b<1024&&<img key={n} alt="" draggable={false} src={'https://tile.openstreetmap.org/10/'+((a+1024)%1024)+'/'+b+'.png'} style={{left:(256+256*a-x)/5.12+'%',top:(160+256*b-y)/3.2+'%'}}/>
 })}
 {children}
 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
 </div>
 <div className="actions">{[['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]].map(([label,a,b])=><button type="button" className="btn secondary" key={label} onClick={()=>move(unproject([Math.max(0,Math.min(scale,x+a*160)),Math.max(0,Math.min(scale,y+b*120))]))}>{label}</button>)}</div>
 </>
}
export function LocationFields({info}){
 const [pos,change]=useState([info.lat??'',info.lng??'']);
 const [view,move]=useState(null);
 const [open,toggle]=useState(false);
 const pin=parseCenter(pos.join(',')),center=view||pin||[47.917,106.917];
 const marker=pin&&mapRows([{details:{lat:pin[0],lng:pin[1]}}],center)[0];
 return <>
 {['lat','lng'].map((k,i)=><label key={k}>{i?'Уртраг':'Өргөрөг'} (нийтэд ил харагдана)<input type="number" step="any" name={k} value={pos[i]} onChange={e=>{change(pos.map((x,n)=>n===i?e.target.value:x));move(null)}}/></label>)}
 <details style={{gridColumn:'1 / -1'}} onToggle={e=>toggle(e.currentTarget.open)}><summary>Газрын зураг дээр байршил сонгох</summary>
 {open&&<><p>Газрын зураг дээр дарж нийтэд харуулах цэгээ сонгоно уу.</p>
 <select aria-label="Хот руу шилжих" value="" onChange={e=>move(parseCenter(e.target.value))}><option value="">Хот сонгох</option><option value="47.917,106.917">Улаанбаатар</option><option value="49.47,105.96">Дархан</option><option value="49.03,104.06">Эрдэнэт</option></select>
 <Tiles center={center} move={move} onPick={p=>{change(p);move(p)}}>{marker&&<button type="button" aria-label="Сонгосон цэг" style={{left:marker.left/5.12+'%',top:marker.top/3.2+'%'}}/>}</Tiles></>}
 </details></>
}
export function MarketMap({items,onOpen,onArea,onList,center,onCenter}){
 const points=items.filter(pointOf);
 const [cluster,select]=useState([]);
 if(!points.length)return <p>Энэ шүүлтүүрт координаттай зар алга. <button className="link" onClick={onList}>Жагсаалт харах</button></p>;
 const current=center||pointOf(points[0]);
 const local=mapRows(points,current);
 const groups=[];
 for(const pin of local){
   const group=groups.find(g=>Math.hypot(g.left-pin.left,g.top-pin.top)<28);
   if(group)group.items.push(pin.i);else groups.push({...pin,items:[pin.i]});
 }
 const move=pos=>{select([]);onCenter(pos)};
 return <div className="shop-box">
 <p>{points.length} зар байршилтай. {points.some(i=>i.details.sampleKey)&&'Жишээ зарын байршил ойролцоо.'}</p>
 <select aria-label="Газрын зургийн төв" value="" onChange={e=>{const item=points.find(i=>i.id===e.target.value);if(item)move(pointOf(item))}}>
 <option value="">Байршил руу очих</option>{points.map(i=><option value={i.id} key={i.id}>{i.loc} · {i.title}</option>)}</select>
 <Tiles center={current} move={move}>
 {groups.map(({i,left,top,items})=><button type="button" key={i.id} title={i.title} aria-label={items.length>1?items.length+' зар':i.title} onClick={()=>items.length>1?select(items):onOpen(i)} style={{left:left/5.12+'%',top:top/3.2+'%',color:'white',padding:0}}>{items.length>1?items.length:null}</button>)}
 </Tiles>
 {cluster.map(i=><p key={i.id}><button type="button" className="link" onClick={()=>onOpen(i)}>{i.title}</button></p>)}
 <button className="btn" onClick={()=>onArea(current)}>Энэ бүсээс хайх ({local.length})</button>
 <small> Үнэ эрэмбэлээгүй үед төвд ойроос нь харуулна.</small>
 </div>
}
