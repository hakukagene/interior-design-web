import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {api} from '../lib/api';

const steps=[
 ['Төсвөө тооцоолох','Талбай, материалын тоо хэмжээ, нэгж үнээ оруулж нийт зардлаа тооцоорой.','/planner'],
 ['Саналаа харьцуулах','Ажлын хүсэлт нийтэлж, ирсэн саналуудын үнэ, хугацааг харьцуулаарай.','/rfq/new'],
 ['Ажлаа хүлээн авах','Гүйцэтгэгчтэйгээ үе шатаа тохирч, тайланг нь хянаад ажлаа хүлээн аваарай.','/projects']
];
const questions=[
 ['Төсөв гаргахад юу хэрэгтэй вэ?','Ажлын төрөл, тоо хэмжээ, нэгж үнийг оруулна. Тооцоо нь таны оруулсан үнэд тулгуурлана. Эцсийн үнийг гүйцэтгэгчтэйгээ тохирно.'],
 ['Нэг компанид шууд хүсэлт илгээж болох уу?','Болно. Гүйцэтгэгчийн профайлаас шууд хүсэлт илгээнэ. Олон санал авах бол үнийн санал авах хүсэлт нийтлээрэй.'],
 ['Баталгаажсан тэмдэг юу илэрхийлдэг вэ?','Платформын админ тухайн байгууллагын бүртгэлийг баталгаажуулсан гэсэн үг. Ажлын жишээ, үнэлгээ, гэрээний нөхцөлийг мөн нягтлаарай.'],
 ['Сэтгэгдлийг хэн бичдэг вэ?','Төслөө хүлээн авч дуусгасан захиалагч тухайн төсөлд нэг удаа үнэлгээ өгч, сэтгэгдэл бичдэг.'],
 ['Төлбөрийг сайтаар хийх үү?','Одоогоор төлбөрийг талууд тусдаа шилжүүлж, төслийн хэсэгт төлбөрийн бүртгэлээ харилцан баталгаажуулна.']
];

function Results(){
 const [data,setData]=useState(null),[attempt,retry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  api('/highlights',{signal:controller.signal}).then(setData).catch(()=>{
   if(!controller.signal.aborted)setData(false);
  });
  return ()=>controller.abort();
 },[attempt]);
 if(data===null)return <p role="status">Төслийн мэдээлэл уншиж байна…</p>;
 if(!data)return <p role="status">Мэдээлэл татаж чадсангүй. <button type="button" onClick={()=>{setData(null);retry(n=>n+1)}}>Дахин оролдох</button></p>;
 return <>
  <h2>Хүлээлгэн өгсөн төслүүд</h2>
  {data.projects.length?<div className="ic-grid">{data.projects.map(p=><Link key={p.id} href={'/providers/'+p.id}>
   <strong>{p.name}</strong><span>{p.completed} төсөл дуусгасан</span>Ажлын жишээ үзэх ↗
  </Link>)}</div>:<p>Захиалагч ажлаа хүлээн авсны дараа гүйцэтгэгчийн дуусгасан төслийн тоо энд харагдана.</p>}
  {!!data.reviews.length&&<><h3>Захиалагчдын сэтгэгдэл</h3><div className="ic-grid">{data.reviews.map((r,i)=><blockquote key={i}>
   <b>★ {r.rating} / 5</b><p>{r.comment}</p><Link href={'/providers/'+r.id}>{r.name} ↗</Link>
  </blockquote>)}</div></>}
  <h3>Баталгаажсан байгууллагууд</h3>
  <div className="ic-links">{data.organizations.map(o=><Link key={o.id} href={'/providers/'+o.id}>✓ {o.name}</Link>)}<Link href="/providers">Бүх гүйцэтгэгч →</Link></div>
  {!data.organizations.length&&<p>Одоогоор баталгаажсан байгууллага алга.</p>}
 </>;
}

export default function LandingGuide({onVisible,user}){
 const guide=useRef(null);
 useEffect(()=>{
  const observer=new IntersectionObserver(([entry])=>onVisible(entry.isIntersecting),{rootMargin:'0px 0px -45% 0px'});
  observer.observe(guide.current);
  return ()=>observer.disconnect();
 },[onVisible]);
 const provider=['free','org'].includes(user?.role);
 return <div ref={guide} className="ic-guide">
  <section id="guide"><small>INTERIOR CONNECTION</small><h2>Төслөө хэрхэн эхлүүлэх вэ?</h2>
   <div className="ic-grid">{steps.map(([title,body,url],i)=><Link key={url} href={url}><b>Алхам {i+1} ↗</b><strong>{title}</strong>{body}</Link>)}</div>
  </section>
  <section className="ic-feature"><div><small>ДИЗАЙНЫ ЖИШЭЭ</small><h2>Нэг өрөө, хоёр төрх</h2><p>Гулсуурыг хөдөлгөж өнгө, гэрэлтүүлэг, тавилгын өөрчлөлтийг харьцуулаарай.</p><Link href="/inspiration">Интерьерийн санаа үзэх →</Link></div><Comparison/></section>
  <section><Results/></section>
  <section className="ic-faq"><h2>Түгээмэл асуултууд</h2><div>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
  <footer><div><small>INTERIOR CONNECTION</small><h2>{provider?'Ажлаа танилцуулаарай':'Дараагийн төслөө эхлүүлье'}</h2></div>
   <div className="ic-links">{provider?<Link href="/profile">Профайл засах →</Link>:<Link href="/planner">Төсөв тооцоолох →</Link>}
   {!user&&<Link href="/register?role=org">Гүйцэтгэгчээр бүртгүүлэх ↗</Link>}<a href="#home">Дээш ↑</a></div>
  </footer>
 </div>;
}

function Room({finished}){
 const id=finished?'oak':'shell';
 return <svg viewBox="0 0 720 450" aria-hidden="true">
  <defs>
   <linearGradient id={id}><stop stopColor={finished?'#fff1d6':'#e4e7e9'}/><stop offset="1" stopColor={finished?'#b2997e':'#a0a7aa'}/></linearGradient>
   <pattern id={id+'floor'} width="84" height="15" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)"><rect width="84" height="15" fill="#b38b63" stroke="#97714f"/></pattern>
  </defs>
  <path fill={'url(#'+id+')'} d="M0 0H720V450H0Z"/>
  <path fill="#fff" opacity=".42" d="M0 0H720L620 55H114Z"/>
  <path fill={finished?'url(#oakfloor)':'#999fa4'} d="M114 338H620L720 425V450H0V425Z"/>
  <path fill="#23354a" opacity=".17" d="M620 55L720 0V425L620 338Z"/>
  <path fill="#daeff7" stroke="#fff" strokeWidth="9" d="M10 49L93 82V306L10 348Z"/>
  <path stroke="white" strokeWidth="6" d="M51 65V325M10 201H93"/>
  {finished&&<>
   <rect x="445" y="55" width="175" height="283" fill="#87593e"/>
   {Array.from({length:21},(_,i)=><path key={i} stroke="#b0815b" strokeWidth="5" d={'M'+(450+i*8)+' 55v283'}/>)}
   <rect x="220" y="97" width="156" height="108" stroke="#513727" strokeWidth="5" fill="#faf1dc"/>
   <circle cx="320" cy="140" r="31" fill="#d87d4c"/><path fill="#275268" d="M230 193Q268 104 365 193Z"/>
   <path fill="#eee2ce" d="M175 327H535L598 420H84Z"/>
   <ellipse cx="330" cy="353" rx="221" ry="18" opacity=".16"/>
   <rect x="149" y="227" width="326" height="114" rx="27" fill="#29475b"/>
   {[163,314].map(x=><g key={x}><rect x={x} y="233" width="148" height="70" rx="16" fill="#42667c"/><rect x={x} y="299" width="148" height="30" rx="11" fill="#62859a"/></g>)}
   {[131,456].map(x=><rect key={x} x={x} y="274" width="37" height="74" rx="12" fill="#365169"/>)}
   <rect x="184" y="257" width="49" height="45" rx="8" transform="rotate(-12 184 257)" fill="#bf7344"/>
   <path stroke="#412e25" strokeWidth="4" d="M535 16V145"/>
   <circle cx="535" cy="160" r="32" fill="#fff5cb"/>
   <rect x="319" y="343" width="101" height="48" rx="16" fill="#75503d"/>
   <ellipse cx="369" cy="343" rx="80" ry="17" fill="#d1ab85"/>
  </>}
  <path fill="#fffcdf" opacity=".21" d="M0 375L104 340L423 450H170Z"/>
 </svg>;
}

function Comparison(){
 const [split,setSplit]=useState(43);
 return <div className="ic-room" style={{'--split':split+'%'}}>
  <Room finished/><div style={{clipPath:'inset(0 calc(100% - var(--split)) 0 0)'}}><Room/></div>
  <span>Өмнө</span><span>Дараа</span><i aria-hidden="true">↔</i>
  <input type="range" min="0" max="100" value={split} aria-label="Засварын өмнөх дүрслэлийн эзлэх хувь" onChange={e=>setSplit(Number(e.target.value))}/>
 </div>;
}
