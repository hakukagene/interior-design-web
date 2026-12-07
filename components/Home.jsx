'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import {showcaseAssets,heroBackground} from './showcaseAssets';
import {money} from '../lib/api';
import ChapterArt from './ChapterArt';
import {useChapterMotion} from '../lib/useChapterMotion';


export function LineIcon({name, size=28}) {
 const shapes = {
  logo: <><path d="M3 10 15 3l9 5v18H3z"/><path d="M15 3v23M24 8l-4 2"/></>,
  search: <><circle cx="12" cy="12" r="7"/><path d="m17 17 7 7"/></>,
  design: <><path d="m5 20 13-13 5 5L10 25H5zM16 9l5 5M5 20l5 5M5 9l5-5 16 16-5 5-6-6M10 4l-3 3M17 11l-3 3M22 16l-3 3"/></>,
  construction: <><path d="M10 4h9v7h-9zM5 11h9v7H5zM14 11h9v7h-9zM1 18h9v7H1zM10 18h9v7h-9zM19 18h9v7h-9z"/></>,
  furniture: <><path d="M6 15V9q0-4 4-4h10q4 0 4 4v6M6 15q-5-3-5 3v5h28v-5q0-6-5-3v4H6zM5 23v3m20-3v3"/></>,
  materials: <><path d="m15 2 7 4v8l-7 4-7-4V6zM8 6l7 4 7-4M15 10v8M8 13l-7 4v8l7 4 7-4v-7M1 17l7 4 7-3M8 21v8M22 13l7 4v8l-7 4-7-4m7-4 7-4m-7 4v8"/></>,
  equipment: <><path d="M2 6h18v4h6v4h-6v4H12l-2 9H5l2-10H2zM20 10v4M11 8h4M8 13h4"/></>,
  delivery: <><path d="M2 5h17v18H2zM19 11h6l5 7v5H19M23 11v7h7"/><circle cx="7" cy="24" r="3" fill="var(--icon-wheel, #172222)"/><circle cx="24" cy="24" r="3" fill="var(--icon-wheel, #172222)"/></>,
 };
 return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}
const categoryIcons=['design','construction','furniture','materials','equipment','delivery'];

const sections=[
 {id:'design',title:'Дизайн, төлөвлөлт',description:'Орон зайнхаа өнгө төрх, зохион байгуулалт, интерьерийн шийдлийг мэргэжлийн дизайнертай хамт төлөвлөөрэй.',topics:['Интерьер дизайн','Архитектур зураг төсөл','3D визуал']},
 {id:'construction',title:'Барилга, засвар',description:'Дотор засал, угсралт, инженерийн ажлаа тохирох гүйцэтгэгчээр хийлгээрэй.',topics:['Дотор засал','Цахилгаан, сантехник','Шал, хана, тааз']},
 {id:'furniture',title:'Захиалгат тавилга',description:'Өөрийн орон зай, хэмжээ, хэв маягт тохирсон тавилгыг сонгож, захиалаарай.',topics:['Гал тогооны тавилга','Хувцасны шүүгээ','Оффис тавилга']},
 {id:'materials',title:'Материал, хангамж',description:'Интерьер болон барилгын материал, тоноглол, гэрэлтүүлгийг нэг дороос хайж олоорой.',topics:['Интерьер материал','Гэрэлтүүлэг','Тавилгын тоноглол']},
 {id:'equipment',title:'Тоног төхөөрөмжийн түрээс',description:'Ажилдаа хэрэгтэй багаж, тоног төхөөрөмжийн түрээсийн саналуудтай танилцаарай.',topics:['Гар багаж','Өргөх төхөөрөмж','Машин механизм']},
 {id:'additional',title:'Нэмэлт үйлчилгээ',description:'Төслийнхөө хүргэлт, тээвэр, цэвэрлэгээ болон бусад хэрэгцээг шийдээрэй.',topics:['Хүргэлт, тээвэр','Цэвэрлэгээ','Зөвлөгөө, үнэлгээ']},
];

const styles=['blueprint','stone','wood','samples','industrial','logistics'];
const chapterHeadlines=['Орон зайг ухаалгаар төлөвлөж, амьдрах таатай орчин бүтээнэ.','Санаагаа бодит орчин болгох зөв гүйцэтгэгч.','Таны орон зайд зориулсан тавилга.','Чанартай орчныг бүрдүүлэх зөв материал.','Хэрэгтэй тоног төхөөрөмж, хэрэгтэй цагтаа.','Төслийн бүх хэрэгцээг нэг дор.'];
const shortDescriptions=['Орон зайг зөв төлөвлөх','Засвар, угсралт','Танд зориулж бүтээх','Материалын сонголт','Багаж, тоног төхөөрөмж','Хүргэлт, бусад үйлчилгээ'];

function BenefitIcon({kind}){
 return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
  {kind==='layers'?<><path d="m16 4 13 7-13 7-13-7z"/><path d="m3 17 13 7 13-7M3 23l13 7 13-7"/></>:kind==='compare'?<><path d="M6 5h20l4 8-14 16L2 13zM2 13h28M6 5l10 24L26 5M11 13l5-8 5 8"/></>:<><rect x="4" y="7" width="24" height="22" rx="3"/><path d="M10 3v8m12-8v8M4 14h24m-17 7 3 3 7-7"/></>}
 </svg>;
}
// Category imagery is illustrative, not an actual provider's work or product photo.
function ShowcaseImage({id,index,thumb=false}){
 const [attempt,setAttempt]=useState(0),[loaded,setLoaded]=useState(false);
 const ref=useRef(null),asset=showcaseAssets[id];
 const file=attempt===0?(thumb?asset.thumb:asset.full):attempt===1&&thumb?asset.full:null;
 const src=file?.src;
 const fail=()=>{setLoaded(false);setAttempt(current=>current===attempt?current+1:current)};
 // Also handle images that finished or failed before React hydrated.
 useEffect(()=>{
  const el=ref.current;
  if(el?.complete){if(el.naturalWidth>0)setLoaded(true);else fail()}
 },[src]);
 return <span className="showcase-image-slot">
   <span className="showcase-image-fallback" aria-hidden="true">{index<0?<LineIcon name="logo" size={30}/>:<ChapterArt index={index}/>}</span>
   {file&&<img key={src} ref={ref} src={src} width={file.width} height={file.height} alt="" decoding="async" loading={thumb?'eager':'lazy'} className={loaded?'showcase-image-loaded':''} onLoad={()=>setLoaded(true)} onError={fail}/>}
 </span>;
}
function StoryRail({navItems,active}){
 return <nav className="story-rail story-rail-named story-rail-preview" aria-label="Нүүр хуудасны хэсгүүд">
  {navItems.map((item,i)=><a key={item.id} href={'#'+item.id} className={'story-rail-link'+(active===item.id?' active':'')} aria-current={active===item.id?'location':undefined}>
   <span className="story-rail-dot" aria-hidden="true"/>
   <span className="story-rail-thumb" aria-hidden="true"><ShowcaseImage id={item.id} index={i-1} thumb/></span>
   <span className="story-rail-text"><strong>{item.title}</strong><small>{i===0?'Нэгдсэн шийдэл':shortDescriptions[i-1]}</small></span>
   <span className="story-rail-arrow" aria-hidden="true">→</span>
  </a>)}
 </nav>;
}
function Chapter({section,index,items,loading,loadError}){
 const offers=items.filter(item=>Number(item.cat)===index).slice(0,2);
 const next=sections[index+1];
 return <section id={section.id} data-motion-scene className={'story-chapter chapter-'+styles[index]} aria-labelledby={section.id+'-title'}>
  <div className="chapter-sticky">
   <div className="chapter-frame">
    <div className="chapter-grid">
     <div className="chapter-copy">
      <p className="chapter-eyebrow"><LineIcon name={categoryIcons[index]} size={22}/>{section.title}</p>
      <h2 id={section.id+'-title'}>{chapterHeadlines[index]}</h2>
      <p className="chapter-description">{section.description}</p>
      <Link className="btn showcase-outline" href={'/marketplace?cat='+index}>{section.title} үзэх <span aria-hidden="true">→</span></Link>
     </div>
     <div className="chapter-visual">
      <div className="chapter-art-frame"><div className="chapter-art-layer"><ShowcaseImage id={section.id} index={index}/></div></div>
      <div className="chapter-callouts" aria-label="Үйлчилгээний чиглэл">{section.topics.map((topic,i)=><span className={'chapter-callout callout-'+i} key={topic}><LineIcon name={categoryIcons[index]} size={21}/><span>{topic}</span>{index===0&&<span className="callout-connector" aria-hidden="true"><i/></span>}</span>)}</div>
     </div>
    </div>
    <div className="chapter-bottom">
     <div className="chapter-offers" aria-label="Сүүлийн саналууд">
      {loading?<span className="chapter-empty">Саналуудыг уншиж байна…</span>:loadError?<span className="chapter-empty">Саналыг ачаалж чадсангүй.</span>:offers.length?offers.map(item=><Link className="chapter-offer" key={item.id} href={'/services/'+item.id}><span><strong>{item.title}</strong><small>{item.provider} · {money(item.price)}</small></span><span aria-hidden="true">↗</span></Link>):<span className="chapter-empty">Одоогоор санал нийтлэгдээгүй байна.</span>}
     </div>
     <a className="chapter-next" href={next?'#'+next.id:'#home'}>{next?next.title:'Эхлэл рүү буцах'} <span aria-hidden="true">{next?'↓':'↑'}</span></a>
    </div>
   </div>
  </div>
 </section>;
}

export default function Home({items=[],loading=false,loadError=false}){
 const router=useRouter(),root=useRef(null),active=useChapterMotion(root);
 const navItems=[{id:'home',title:'Нүүр'},...sections];
 return <div className="scroll-story cinematic-showcase" ref={root}>
 <div className="story-progress" aria-hidden="true"><span/></div>
 <section id="home" data-motion-scene className="landing-hero story-hero" aria-labelledby="landing-heading">
   <div className="landing-image" style={{backgroundImage:heroBackground}} aria-hidden="true"/>
   <div className="landing-content">
     <div className="landing-copy">
       <p className="landing-kicker">INTERIOR CONNECTION</p>
       <h1 id="landing-heading">Таны орон зайг <br className="desktop-break"/><em>бүхэлд нь</em> шийднэ.</h1>
       <p className="landing-description">Дизайн, төлөвлөлтөөс эхлээд барилга засвар, захиалгат тавилга хүртэл — интерьерийн цогц шийдэл нэг платформд.</p>
       <div className="showcase-actions">
        <Link className="btn showcase-primary" href="/rfq/new">Төслийн санал авах <span aria-hidden="true">→</span></Link>
        <Link className="btn showcase-outline" href="/marketplace">Үйлчилгээ үзэх <span aria-hidden="true">↗</span></Link>
       </div>
       <form className="showcase-search" onSubmit={e=>{e.preventDefault();router.push('/marketplace?q='+encodeURIComponent(String(new FormData(e.currentTarget).get('q')||'').trim()))}}>
         <LineIcon name="search" size={19}/><input name="q" type="search" aria-label="Үйлчилгээ, бүтээгдэхүүн эсвэл гүйцэтгэгч хайх" placeholder="Үйлчилгээ, гүйцэтгэгч хайх…"/><button type="submit">Хайх →</button>
       </form>
       <div className="showcase-benefits">
        <div><BenefitIcon kind="layers"/><span><strong>Цогц үйлчилгээ</strong><small>Нэг платформд</small></span></div>
        <div><BenefitIcon kind="compare"/><span><strong>Санал харьцуулах</strong><small>Өөрт тохирох сонголт</small></span></div>
        <div><BenefitIcon kind="calendar"/><span><strong>Шууд холбогдох</strong><small>Гүйцэтгэгчтэй</small></span></div>
       </div>
     </div>
     <a href="#design" className="story-scroll-cue"><span className="showcase-mouse" aria-hidden="true"/><span>Доош гүйлгэж илүү ихийг үзнэ үү</span><span aria-hidden="true">⌄</span></a>
   </div>
   <svg className="showcase-curve" viewBox="0 0 1440 110" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="showcase-curve-glow" x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#328b86"/><stop offset=".18" stopColor="#58e2d5"/><stop offset=".5" stopColor="#d0fff9"/><stop offset=".78" stopColor="#50ddd2"/><stop offset="1" stopColor="#27726f"/>
      </linearGradient>
      <linearGradient id="showcase-curve-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#133c40"/><stop offset="1" stopColor="#11292b"/></linearGradient>
    </defs>
    <path d="M0 2Q720 190 1440 2V110H0Z" fill="url(#showcase-curve-fill)"/>
    <g fill="none" stroke="url(#showcase-curve-glow)">
      <path className="curve-halo" d="M0 2Q720 190 1440 2" strokeWidth="13" vectorEffect="non-scaling-stroke"/>
      <path className="curve-bloom" d="M0 2Q720 190 1440 2" strokeWidth="4" vectorEffect="non-scaling-stroke"/>
      <path className="curve-core" d="M0 2Q720 190 1440 2" strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>
    </g>
   </svg>
 </section>
 {sections.map((section,index)=><Chapter key={section.id} section={section} index={index} items={items} loading={loading} loadError={loadError}/>)}
 <StoryRail navItems={navItems} active={active}/>
 <nav className="story-compact-nav" aria-label="Нүүр хуудасны хэсгүүд">
   <label htmlFor="story-section-select">Одоо үзэж буй хэсэг</label>
   <select id="story-section-select" value={active} onChange={event=>{window.location.hash=event.target.value}}>
     {navItems.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
   </select>
 </nav>
 </div>;
}
