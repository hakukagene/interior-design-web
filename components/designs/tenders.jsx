'use client';
import {useState} from 'react';
import {categories,money} from '../../lib/api';
import {ButtonLink} from '../UI';
import {Tabs,workStatus,workTypes} from '../Workflows';
import {Nothing,Pick,Search,Segments,shortCats} from './shared';

const catOptions=categories.map((c,i)=>[String(i),c]);
const typeOptions=[['','Бүгд'],['tender','Тендер'],['rfq','Үнийн санал']];
// The first "… м²" the customer wrote. Orders have no area field, so this is shown as approximate.
const areaOf=o=>{const m=(o.title+' '+o.description).match(/(?<![\d.,])(\d+(?:,\d{3})*(?:\.\d+)?)\s*м(?:²|2)/);return m?Number(m[1].replace(/,/g,'')):0};
const perMeter=o=>areaOf(o)?Math.round(o.budget/areaOf(o)):0;
// Whole calendar days in Ulaanbaatar (UTC+8, no daylight saving), so "1 хоног" means tomorrow at any hour.
const dayNumber=d=>Math.floor((+new Date(d)+8*36e5)/864e5);
const daysLeft=o=>Math.max(0,dayNumber(o.deadline)-dayNumber(Date.now()));
const dayName=d=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Ulaanbaatar',month:'numeric',day:'numeric'}).formatToParts(new Date(d)).map(x=>[x.type,x.value]));return p.month+'-р сарын '+p.day};
const rule=o=>o.type==='tender'?'Саналууд тендер хаагдсаны дараа захиалагчид харагдана.':'Захиалагч хугацаа хүлээлгүй санал сонгож болно.';

export default function TenderDesigns({design,items=[],orders=[],user,initialView}){
 const customer=user?.role==='customer';
 const [view,setView]=useState(initialView==='mine'&&customer?'mine':'open');
 const [filter,setFilter]=useState({q:'',type:'',cat:''});
 const set=(k,v)=>setFilter(f=>({...f,[k]:v}));
 const mine=customer?orders.filter(o=>o.owner_id===user.id&&o.type!=='direct'):[];
 const q=filter.q.trim().toLowerCase();
 const rows=(view==='mine'?mine:items).filter(o=>(!filter.type||o.type===filter.type)&&(!filter.cat||String(o.cat)===filter.cat)&&(!q||[o.title,o.description,o.loc,categories[o.cat]].join(' ').toLowerCase().includes(q)));
 const action=o=>user?.role==='admin'||['org','free'].includes(user?.role)||mine.some(m=>m.id===o.id)?<ButtonLink href={'/orders/'+o.id}>{o.status==='open'?'Дэлгэрэнгүй':'Санал, үр дүн'}</ButtonLink>:!user?<ButtonLink href="/login" secondary>Нэвтэрч санал илгээх</ButtonLink>:null;
 const top=(title,sub)=><><div className="dz-top"><div><h1 id="dz-title">{title}</h1><p className="dz-muted">{sub}</p></div>{(!user||customer)&&<div className="dz-actions"><ButtonLink href="/rfq/new" secondary>Үнийн санал авах</ButtonLink><ButtonLink href="/tenders/new">Тендер зарлах</ButtonLink></div>}</div>
  {customer&&<Tabs items={[['open','Нээлттэй ажлууд',items.length],['mine','Миний зарласан ажил',mine.length]]} value={view} onChange={setView}/>}
  <div className="dz-bar"><Segments label="Ажлын төрөл" options={typeOptions} value={filter.type} onChange={v=>set('type',v)}/><p role="status">{rows.length} ажил</p><Pick label="Ангилал" all="Бүх ангилал" options={catOptions} value={filter.cat} onChange={v=>set('cat',v)}/><Search label="Ажлын нэр, байршлаар хайх" value={filter.q} onChange={v=>set('q',v)}/></div></>;
 const empty=!rows.length&&<Nothing title="Тохирох ажил олдсонгүй" onReset={()=>setFilter({q:'',type:'',cat:''})}>Шүүлтүүрээ өөрчлөөд үзээрэй.</Nothing>;
 const View={1:Sheets,2:Ledger,3:Deadlines}[design];
 return <View {...{top,rows,action,empty}}/>;
}

// 1. Each job as an architect's sheet: a drawing above, a title block with the facts below.
const drawings=[
 'M60 35H340V185H60ZM180 35V90M180 130V185M180 110H240M278 110H340M180 90A40 40 0 0 1 220 130H180M75 50H135V78H75ZM290 135H325V170H290ZM240 110A38 38 0 0 1 278 148V110',
 'M40 185H360M40 55H360M40 45H360M55 55V185M345 55V185M130 185V160H160V135H190V110H220V85H250V55M130 160L250 55M75 185V90H110V185M60 195L50 205M110 195L100 205M160 195L150 205M210 195L200 205M260 195L250 205M310 195L300 205',
 'M80 40H320V185H80ZM140 40V185M200 40V185M260 40V185M80 85H140M80 130H140M260 85H320M260 130H320M150 65H250M165 65V120M180 65V125M220 65V118M235 65V124M192 108V122M208 108V122',
 'M70 40H330V190H70ZM70 77H330M70 115H330M70 152H330M135 40V77M200 40V77M265 40V77M102 77V115M167 77V115M232 77V115M297 77V115M135 115V152M200 115V152M265 115V152M102 152V190M167 152V190M232 152V190M297 152V190',
 'M180 55H220V90H180ZM200 90V190M200 100L155 190M200 100L245 190M172 155H228M20 72H180M220 72H380M60 50V94M340 50V94M195 72A5 5 0 1 0 205 72A5 5 0 1 0 195 72',
 'M70 60H245V165H70ZM245 95H295L330 130V165H245M260 105H290L312 130H260ZM100 165A18 18 0 1 0 136 165A18 18 0 1 0 100 165M270 165A18 18 0 1 0 306 165A18 18 0 1 0 270 165M95 85H150V140H95ZM150 100H205V140H150Z'
];
function Sheets({top,rows,action,empty}){
 return <section className="dz dt1" aria-labelledby="dz-title">{top('Тендер ба үнийн санал','Ажлын хуудас бүрээс байршил, төсөв, талбайг нь шууд харна.')}
  {empty||<div className="dt1-grid">{rows.map(o=><article key={o.id} className="dt1-sheet">
   <div className="dt1-drawing"><svg viewBox="0 0 400 220" aria-hidden="true"><path d={drawings[o.cat]||drawings[0]}/></svg><span>{workTypes[o.type]}</span>{areaOf(o)>0&&<b>{areaOf(o).toLocaleString('en-US')} м²</b>}</div>
   <div className="dt1-title"><h2>{o.title}</h2><p>{o.description}</p></div>
   <dl><div className="is-wide"><dt>Байршил</dt><dd>{o.loc}</dd></div><div><dt>Төсөв</dt><dd>{money(o.budget)}</dd></div><div><dt>1 м²-д ойролцоогоор</dt><dd>{perMeter(o)?money(perMeter(o)):'–'}</dd></div><div><dt>Ангилал</dt><dd>{shortCats[o.cat]}</dd></div><div><dt>{o.status==='open'?'Санал хаах':'Төлөв'}</dt><dd>{o.status!=='open'?workStatus(o):o.deadline?dayName(o.deadline):'Хугацаагүй'}</dd></div></dl>
   <div className="dt1-action">{action(o)}</div>
  </article>)}</div>}
 </section>;
}

// 2. A sortable table for people who bid often.
function Ledger({top,rows,action,empty}){
 const [sort,setSort]=useState({key:'',dir:1}),[openId,setOpenId]=useState('');
 const value={budget:o=>o.budget,meter:o=>perMeter(o)||Infinity,deadline:o=>o.deadline?+new Date(o.deadline):Infinity}[sort.key];
 const sorted=value?[...rows].sort((a,b)=>{const x=value(a),y=value(b);return x===y?0:x===Infinity?1:y===Infinity?-1:(x-y)*sort.dir}):rows;
 const head=(key,label)=><th scope="col" aria-sort={sort.key===key?(sort.dir>0?'ascending':'descending'):'none'}><button type="button" onClick={()=>setSort(s=>s.key!==key?{key,dir:1}:s.dir>0?{key,dir:-1}:{key:'',dir:1})}>{label}<span aria-hidden="true">{sort.key===key?(sort.dir>0?'↑':'↓'):'↕'}</span></button></th>;
 return <section className="dz dt2" aria-labelledby="dz-title">{top('Нээлттэй ажлын хүснэгт','Баганын нэр дээр дарж төсөв, хугацаагаар эрэмбэлнэ.')}
  {empty||<table><thead><tr><th scope="col">Ажил</th><th scope="col">Байршил</th>{head('budget','Төсөв')}{head('meter','1 м²-д')}{head('deadline','Санал хаах')}<th scope="col"><span className="dz-hidden">Үйлдэл</span></th></tr></thead>
   {sorted.map(o=>{const on=openId===o.id;return <tbody key={o.id}><tr>
     <th scope="row"><button type="button" aria-expanded={on} onClick={()=>setOpenId(on?'':o.id)}><span aria-hidden="true">{on?'−':'+'}</span><span>{o.title}<small>{workTypes[o.type]} · {shortCats[o.cat]}</small></span></button></th>
     <td data-label="Байршил">{o.loc}</td><td data-label="Төсөв"><b>{money(o.budget)}</b></td><td data-label="1 м²-д">{perMeter(o)?'≈ '+money(perMeter(o)):'–'}</td>
     <td data-label="Санал хаах">{o.status!=='open'?workStatus(o):o.deadline?<>{dayName(o.deadline)}<small>{daysLeft(o)?daysLeft(o)+' хоног үлдсэн':'Өнөөдөр хаагдана'}</small></>:'Хугацаагүй'}</td><td className="dt2-action">{action(o)}</td></tr>
     {on&&<tr className="dt2-more"><td colSpan={6}><p>{o.description}</p><p className="dz-muted">{rule(o)}</p></td></tr>}</tbody>})}
  </table>}
 </section>;
}

// 3. Jobs along a line of closing dates, soonest first; jobs without a date come last.
function Deadlines({top,rows,action,empty}){
 const dated=rows.filter(o=>o.deadline&&o.status==='open').sort((a,b)=>new Date(a.deadline)-new Date(b.deadline)),rest=rows.filter(o=>!dated.includes(o));
 const job=o=><details key={o.id} className="dt3-job"><summary><span><b>{o.title}</b><small>{workTypes[o.type]} · {shortCats[o.cat]} · {o.loc}</small></span><strong>{money(o.budget)}</strong></summary><div><p>{o.description}</p><p className="dz-muted">{perMeter(o)>0&&<>1 м²-д ойролцоогоор {money(perMeter(o))}. </>}{o.status==='open'?rule(o):workStatus(o)}</p>{action(o)}</div></details>;
 return <section className="dz dt3" aria-labelledby="dz-title">{top('Хэзээ хаагдах вэ?','Хамгийн түрүүнд хаагдах ажил дээрээ байна. Ажил дээр дарж дэлгэрэнгүйг нээнэ.')}
  {empty||<ol><li className="dt3-today"><div className="dt3-date"><b>Өнөөдөр</b><span>{dayName(Date.now())}</span></div></li>
   {dated.map(o=><li key={o.id} className={daysLeft(o)<=7?'is-soon':''}><div className="dt3-date"><b>{daysLeft(o)?daysLeft(o)+' хоног':'Өнөөдөр'}</b><span>{dayName(o.deadline)} хүртэл</span></div>{job(o)}</li>)}
   {rest.length>0&&<li className="dt3-open"><div className="dt3-date"><b>Хугацаагүй</b><span>Гүйцэтгэгч сонгох хүртэл</span></div><div>{rest.map(job)}</div></li>}
  </ol>}
 </section>;
}
