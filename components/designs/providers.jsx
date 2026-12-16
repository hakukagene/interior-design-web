'use client';
import {useState} from 'react';
import Link from 'next/link';
import {categories,money} from '../../lib/api';
import {ButtonLink} from '../UI';
import {Nothing,Photo,Pick,Search,Segments,roleNames,shortCats} from './shared';

const blank={q:'',cat:'',role:'',loc:''};
const roleOptions=[['','Бүгд'],['org','Байгууллага'],['free','Бие даасан мэргэжилтэн']];
const catOptions=categories.map((c,i)=>[String(i),c]);
const availability={available:'Ажил авах боломжтой',busy:'Одоогоор завгүй'};
const initials=p=>p.name.trim().slice(0,2).toUpperCase();
const facts=p=>[p.experience_years!=null&&p.experience_years+' жилийн туршлага',p.portfolio_count>0&&p.portfolio_count+' хийсэн ажил',p.verified&&'Баталгаажсан',availability[p.availability]].filter(Boolean).join(' · ');
const Offers=({offers})=><ul className="dp-offers">{offers.map(i=><li key={i.id}><Link href={'/services/'+i.id}>{i.title}</Link><span><b>{money(i.price)}</b> {i.unit}</span></li>)}</ul>;

export default function ProviderDesigns({design,providers,items,user}){
 const [filter,setFilter]=useState(blank);
 const set=(k,v)=>setFilter(f=>({...f,[k]:v}));
 const offersOf=p=>items.filter(i=>i.owner_id===p.id);
 const q=filter.q.trim().toLowerCase();
 const rows=providers.filter(p=>(!q||[p.name,p.bio,...p.categories.map(c=>categories[c]),...offersOf(p).map(i=>i.title)].join(' ').toLowerCase().includes(q))&&(!filter.cat||p.categories.some(c=>String(c)===filter.cat))&&(!filter.role||p.role===filter.role)&&(!filter.loc||p.locations.includes(filter.loc))).sort((a,b)=>b.listing_count-a.listing_count);
 const locations=[...new Set(providers.flatMap(p=>p.locations))].sort((a,b)=>a.localeCompare(b,'mn')).map(l=>[l,l]);
 const empty=!rows.length&&<Nothing title="Гүйцэтгэгч олдсонгүй" onReset={()=>setFilter(blank)}>Шүүлтүүрээ өөрчлөөд үзээрэй.</Nothing>;
 const View={1:Studios,2:Matrix,3:Directory}[design];
 return <View {...{filter,set,rows,locations,empty,offersOf,canRequest:!user||user.role==='customer'}}/>;
}

// 1. One large panel per provider, fronted by photos of what they do. Profiles without offers sit in a compact list below.
function Studios({filter,set,rows,locations,empty,offersOf,canRequest}){
 const active=rows.filter(p=>p.listing_count>0),quiet=rows.filter(p=>!p.listing_count);
 return <section className="dz dp1" aria-labelledby="dz-title">
  <div className="dz-top"><h1 id="dz-title">Гүйцэтгэгчид</h1><Search label="Нэр, хийдэг ажлаар хайх" value={filter.q} onChange={v=>set('q',v)}/></div>
  <div className="dz-bar"><Segments label="Төрөл" options={roleOptions} value={filter.role} onChange={v=>set('role',v)}/><p role="status">{rows.length} гүйцэтгэгч</p><Pick label="Чиглэл" all="Бүх чиглэл" options={catOptions} value={filter.cat} onChange={v=>set('cat',v)}/><Pick label="Байршил" all="Бүх байршил" options={locations} value={filter.loc} onChange={v=>set('loc',v)}/></div>
  {empty}
  {active.map(p=><article className="dp1-studio" key={p.id}>
   <div className="dp1-photos">{p.categories.slice(0,5).map(c=><figure key={c}><Photo cat={c}/><figcaption>{shortCats[c]}</figcaption></figure>)}</div>
   <div className="dp1-text"><p className="dz-muted">{roleNames[p.role]} · {p.locations.join(', ')}</p><h2><Link href={'/providers/'+p.id}>{p.name}</Link></h2>{facts(p)&&<p>{facts(p)}</p>}{p.bio&&<p className="dp1-bio">{p.bio}</p>}<Offers offers={offersOf(p).slice(0,3)}/><div className="dz-actions"><ButtonLink href={'/providers/'+p.id}>Профайл үзэх</ButtonLink>{canRequest&&<ButtonLink href={'/orders/new?provider='+p.id} secondary>Ажлын хүсэлт илгээх</ButtonLink>}</div></div>
  </article>)}
  {quiet.length>0&&<section className="dp1-quiet"><h2>Одоогоор санал нийтлээгүй</h2><ul>{quiet.map(p=><li key={p.id}><Link href={'/providers/'+p.id}><span className="dp-mark" aria-hidden="true">{initials(p)}</span><span><b>{p.name}</b><small>{roleNames[p.role]}</small></span></Link></li>)}</ul></section>}
 </section>;
}

// 2. Who does what, and from what price: providers down, kinds of work across.
function Matrix({filter,set,rows,locations,empty,offersOf}){
 return <section className="dz dp2" aria-labelledby="dz-title">
  <div className="dz-top"><div><h1 id="dz-title">Хэн юу хийдэг вэ?</h1><p className="dz-muted">Чиглэлийн нэр дээр дарж, тухайн ажлыг хийдэг гүйцэтгэгчдийг үлдээнэ.</p></div><Search label="Гүйцэтгэгч хайх" value={filter.q} onChange={v=>set('q',v)}/></div>
  <div className="dz-bar"><Segments label="Төрөл" options={roleOptions} value={filter.role} onChange={v=>set('role',v)}/><p role="status">{rows.length} гүйцэтгэгч</p><Pick label="Байршил" all="Бүх байршил" options={locations} value={filter.loc} onChange={v=>set('loc',v)}/></div>
  <div className="dp2-cats" role="group" aria-label="Чиглэл">{shortCats.map((c,i)=><button type="button" key={c} aria-pressed={filter.cat===String(i)} onClick={()=>set('cat',filter.cat===String(i)?'':String(i))}>{c}</button>)}</div>
  {empty||<div className="dp2-scroll"><table>
   <thead><tr><th scope="col">Гүйцэтгэгч</th>{shortCats.map((c,i)=><th scope="col" key={c} className={filter.cat===String(i)?'is-on':''}><button type="button" aria-pressed={filter.cat===String(i)} onClick={()=>set('cat',filter.cat===String(i)?'':String(i))}>{c}</button></th>)}</tr></thead>
   <tbody>{rows.map(p=><tr key={p.id}><th scope="row"><Link href={'/providers/'+p.id}>{p.name}</Link><small>{[roleNames[p.role],...p.locations].join(' · ')}</small></th>
    {shortCats.map((c,cat)=>{const offers=offersOf(p).filter(i=>i.cat===cat).sort((a,b)=>a.price-b.price),o=offers[0];return <td key={c} data-label={c} className={(filter.cat===String(cat)?'is-on':'')+(o?'':' is-none')}>{o?<Link href={'/services/'+o.id} aria-label={o.title+', '+money(o.price)+' '+o.unit}><b>{money(o.price)}</b><small>{o.unit}{offers.length>1&&' · өөр '+(offers.length-1)+' санал'}</small></Link>:<span aria-label="Байхгүй">–</span>}</td>})}
   </tr>)}</tbody>
  </table></div>}
 </section>;
}

// 3. Names on the left, the chosen provider's offers on the right, without leaving the page.
function Directory({filter,set,rows,locations,empty,offersOf,canRequest}){
 const [id,setId]=useState('');
 const p=rows.find(r=>r.id===id)||rows[0],offers=p?offersOf(p):[];
 return <section className="dz dp3" aria-labelledby="dz-title">
  <div className="dp3-side">
   <h1 id="dz-title">Гүйцэтгэгчид</h1>
   <Search label="Нэр, хийдэг ажлаар хайх" value={filter.q} onChange={v=>set('q',v)}/>
   <div className="dp3-picks"><Pick label="Чиглэл" all="Бүх чиглэл" options={catOptions} value={filter.cat} onChange={v=>set('cat',v)}/><Pick label="Төрөл" all="Бүх төрөл" options={roleOptions.slice(1)} value={filter.role} onChange={v=>set('role',v)}/><Pick label="Байршил" all="Бүх байршил" options={locations} value={filter.loc} onChange={v=>set('loc',v)}/></div>
   <p role="status" className="dz-muted">{rows.length} гүйцэтгэгч</p>
   <ul>{rows.map(r=><li key={r.id}><button type="button" aria-pressed={r.id===p.id} onClick={()=>setId(r.id)}><span className="dp-mark" aria-hidden="true">{initials(r)}</span><span><b>{r.name}</b><small>{r.listing_count?r.listing_count+' санал':'Санал нийтлээгүй'}</small></span></button></li>)}</ul>
  </div>
  {empty||<article className="dp3-detail" key={p.id} aria-live="polite">
   {p.categories.length>0&&<div className="dp3-photo"><Photo cat={p.categories[0]}/></div>}
   <div className="dp3-head"><div><p className="dz-muted">{[roleNames[p.role],...p.locations].join(' · ')}</p><h2>{p.name}</h2>{facts(p)&&<p>{facts(p)}</p>}</div><div className="dz-actions">{canRequest&&<ButtonLink href={'/orders/new?provider='+p.id}>Ажлын хүсэлт илгээх</ButtonLink>}<ButtonLink href={'/providers/'+p.id} secondary>Профайл үзэх</ButtonLink></div></div>
   <p className="dp3-bio">{p.bio||'Танилцуулга хараахан нийтлээгүй байна.'}</p>
   {offers.length>0&&<><h3>Санал, үнэ</h3><Offers offers={offers}/></>}
  </article>}
 </section>;
}
