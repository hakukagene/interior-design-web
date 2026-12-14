'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import {showcaseAssets,heroBackground} from './showcaseAssets';
import ChapterArt from './ChapterArt';
import JourneyDepth from './JourneyDepth';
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
export const journey=[
 {id:'inspiration',title:'Санаа авах',headline:'Төсөөллөө бодит болго.',description:'Интерьерийн хэв маяг, орон зайн шийдэл, өнгө материалын хослолоос санаа аваарай.',topics:['Интерьерийн санаа','Хэв маяг','Орон зайн шийдэл'],href:'/inspiration',cta:'Санаа авах',asset:'furniture',art:2,icon:'design',style:'stone'},
 {id:'planning',title:'Төлөвлөх',headline:'Зөв төлөвлөлт. Зөв эхлэл.',description:'Хэрэгцээгээ тодорхойлж, ажлын үе шат болон төсвөө төлөвлөөрэй.',topics:['Хэрэгцээ','Төсөв','Ажлын үе шат'],href:'/planner',cta:'Төлөвлөгөө гаргах',asset:'design',art:0,icon:'design',style:'blueprint'},
 {id:'marketplace',title:'Зах зээл',headline:'Орон зай бүрийн зөв сонголт.',description:'Материал, тавилга, тоног төхөөрөмж болон үйлчилгээг нэг дороос хайж, харьцуулаарай.',topics:['Материал','Тавилга','Бүтээгдэхүүн'],href:'/marketplace',cta:'Зах зээл үзэх',asset:'materials',art:3,icon:'materials',style:'market'},
 {id:'professionals',title:'Гүйцэтгэгчид',headline:'Зөв хүмүүс. Илүү сайн үр дүн.',description:'Компани, дизайнер, бие даасан мэргэжилтнүүдийн мэдээлэл, туршлагатай танилцаарай.',topics:['Компани','Дизайнер','Freelancer'],href:'/providers',cta:'Гүйцэтгэгч хайх',asset:'construction',art:1,icon:'construction',style:'samples'},
 {id:'projects',title:'Төсөл, тендер',headline:'Таны төсөл. Олон боломж.',description:'Ажлаа зарлаж, гүйцэтгэгчдээс үнийн санал авах эсвэл нээлттэй тендерүүдийг судлаарай.',topics:['Ажил зарлах','Үнийн санал','Тендер'],href:'/tenders',cta:'Төсөл, тендер үзэх',asset:'equipment',art:4,icon:'equipment',style:'wood'},
 {id:'management',title:'Удирдах',headline:'Бүх зүйл таны хяналтад.',description:'Захиалга, төслийн явц, ажлын үе шат болон хугацаагаа нэг дор хянаарай.',topics:['Төслийн явц','Хугацаа','Захиалга'],href:'/projects',cta:'Төслөө удирдах',asset:'additional',art:5,icon:'delivery',style:'logistics'}
];
const sections=journey;
function BenefitIcon({kind}){
 return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
  {kind==='layers'?<><path d="m16 4 13 7-13 7-13-7z"/><path d="m3 17 13 7 13-7M3 23l13 7 13-7"/></>:kind==='compare'?<><path d="M6 5h20l4 8-14 16L2 13zM2 13h28M6 5l10 24L26 5M11 13l5-8 5 8"/></>:<><rect x="4" y="7" width="24" height="22" rx="3"/><path d="M10 3v8m12-8v8M4 14h24m-17 7 3 3 7-7"/></>}
 </svg>;
}
// Category imagery is illustrative, not an actual provider's work or product photo.
function ShowcaseImage({id,index,thumb=false}){
 const [attempt,setAttempt]=useState(0),[loaded,setLoaded]=useState(false);
 const ref=useRef(null),asset=showcaseAssets[id]||{};
 const file=attempt===0?{src:'/journey/'+id+'.webp',width:1648,height:928}:attempt===1?(thumb?asset.thumb:asset.full):attempt===2&&thumb?asset.full:null;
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
// Architectural drawing lines around the hero photo; decorative, drawn once on load.
function HeroBlueprint(){
 return <div className="hero-blueprint" aria-hidden="true">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none">
   <path className="bp-guide" pathLength="1" d="M-7 0H107M-7 100H107M0 -9V109M100 -9V109"/>
   <path className="bp-dim" pathLength="1" d="M0 -5H100M0 -6.6V-3.4M100 -6.6V-3.4M-4 0V100M-5.4 0H-2.6M-5.4 100H-2.6"/>
  </svg>
  <span className="bp-label bp-label-w">4 800</span><span className="bp-label bp-label-h">3 200</span>
  <span className="bp-corner bp-tl"/><span className="bp-corner bp-tr"/><span className="bp-corner bp-bl"/><span className="bp-corner bp-br"/>
 </div>;
}
function StoryRail({navItems,active}){
 return <nav className="story-rail story-rail-named story-rail-preview" aria-label="Нүүр хуудасны хэсгүүд">
  {navItems.map((item,i)=><a key={item.id} href={'#'+item.id} className={'story-rail-link'+(active===item.id?' active':'')} aria-current={active===item.id?'location':undefined}>
   <span className="story-rail-dot" aria-hidden="true"/>
   <span className="story-rail-thumb" aria-hidden="true"><ShowcaseImage id={item.asset||'home'} index={item.art??-1} thumb/></span>
   <span className="story-rail-text"><strong>{item.title}</strong><small>{i===0?'Нэгдсэн шийдэл':item.topics.join(' · ')}</small></span>
   <span className="story-rail-arrow" aria-hidden="true">→</span>
  </a>)}
 </nav>;
}
function Chapter({section,index}){
 const next=sections[index+1];
 return <section id={section.id} data-motion-scene className={'story-chapter journey-chapter chapter-'+section.style} aria-labelledby={section.id+'-title'}>
  <div className="chapter-sticky"><div className="chapter-frame">
   <div className="chapter-grid">
    <div className="chapter-copy">
     <p className="chapter-eyebrow"><LineIcon name={section.icon} size={22}/>{section.title}</p>
     <h2 id={section.id+'-title'}>{section.headline}</h2>
     <p className="chapter-description">{section.description}</p>
     <div className="journey-topics">{section.topics.map(topic=><span key={topic}>{topic}</span>)}</div>
     <Link className="btn showcase-outline" href={section.href}>{section.cta} <span aria-hidden="true">↗</span></Link>
     {section.id==='projects'&&<Link className="journey-secondary" href="/rfq/new">Үнийн санал авах →</Link>}
    </div>
    <div className="chapter-visual">
     <div className="chapter-art-frame"><div className="chapter-art-layer"><ShowcaseImage id={section.asset} index={section.art}/></div><JourneyDepth scene={section.id}/></div>
     <span className="journey-image-caption">INTERIOR CONNECTION / {section.title}</span>
    </div>
   </div>
   <div className="chapter-bottom"><span className="journey-step">{String(index+2).padStart(2,'0')} / 07</span><a className="chapter-next" href={next?'#'+next.id:'#home'}>{next?next.title:'Эхлэл рүү буцах'} <span aria-hidden="true">{next?'↓':'↑'}</span></a></div>
  </div></div>
 </section>;
}
export function Inspiration(){
 const ideas=[{asset:'furniture',art:2,title:'Тавилга ба орон зай',href:'/marketplace?cat=2'},{asset:'materials',art:3,title:'Өнгө ба материал',href:'/marketplace?cat=3'},{asset:'design',art:0,title:'Зохион байгуулалт',href:'/marketplace?cat=0'}];
 return <div className="inspiration-page"><p className="market-kicker">INTERIOR CONNECTION</p><h1>Интерьерийн санаа</h1><p>Орон зайн шийдлүүдийг судалж, тохирох үйлчилгээтэй танилцаарай.</p><div className="inspiration-grid">{ideas.map(idea=><article className="card" key={idea.asset}><div className="inspiration-art"><ShowcaseImage id={idea.asset} index={idea.art}/></div><div className="card-body"><h2>{idea.title}</h2><Link className="btn" href={idea.href}>Холбогдох үйлчилгээ ↗</Link></div></article>)}</div><p className="muted">Зургууд нь жишиг дүрслэл бөгөөд гүйцэтгэгчийн баталгаажсан бүтээл биш.</p></div>;
}
export default function Home({items=[],loading=false,loadError=false}){
 const router=useRouter(),root=useRef(null),active=useChapterMotion(root);
 const navItems=[{id:'home',title:'Нүүр'},...sections];
 return <div className="scroll-story cinematic-showcase" ref={root}>
 <div className="story-progress" aria-hidden="true"><span/></div>
 <section id="home" data-motion-scene className="landing-hero story-hero" aria-labelledby="landing-heading">
   <div className="landing-image" style={{backgroundImage:`url(/journey/hero.webp), ${heroBackground}`}} aria-hidden="true"/>
   <HeroBlueprint/>
   <div className="landing-content">
     <div className="landing-copy">
       <p className="landing-kicker">INTERIOR CONNECTION</p>
       <h1 id="landing-heading"><span className="hero-line"><span>Таны хүссэн</span></span> <span className="hero-line"><span><em>орон зай</em> эндээс эхэлнэ.</span></span></h1>
       <p className="landing-description">Санаа, материал, мэргэжилтэн — интерьерийн бүх шийдэл нэг дор.</p>
       <div className="showcase-actions">
        <Link className="btn showcase-primary" href="/planner">Төслөө эхлүүлэх <span aria-hidden="true">→</span></Link>
        <a className="btn showcase-outline" href="#inspiration">Судлах <span aria-hidden="true">↓</span></a>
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
     <a href="#inspiration" className="story-scroll-cue"><span className="showcase-mouse" aria-hidden="true"/><span>Доош гүйлгэж илүү ихийг үзнэ үү</span><span aria-hidden="true">⌄</span></a>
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
