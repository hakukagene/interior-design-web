'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Cards,ButtonLink,Empty,Art} from './UI';
import {categories} from '../lib/api';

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
const labels=['Дизайн, төлөвлөлт','Барилга, засвар','Захиалгат тавилга','Материал, хангамж','Тоног төхөөрөмжийн түрээс','Нэмэлт үйлчилгээ'];
const categoryIcons=['design','construction','furniture','materials','equipment','delivery'];

const sections=[
 {id:'design',title:'Дизайн, төлөвлөлт',description:'Орон зайнхаа өнгө төрх, зохион байгуулалт, интерьерийн шийдлийг мэргэжлийн дизайнертай хамт төлөвлөөрэй.',topics:['Интерьер дизайн','Архитектур зураг төсөл','3D визуал']},
 {id:'construction',title:'Барилга, засвар',description:'Дотор засал, угсралт, инженерийн ажлаа тохирох гүйцэтгэгчээр хийлгээрэй.',topics:['Дотор засал','Цахилгаан, сантехник','Шал, хана, тааз']},
 {id:'furniture',title:'Захиалгат тавилга',description:'Өөрийн орон зай, хэмжээ, хэв маягт тохирсон тавилгыг сонгож, захиалаарай.',topics:['Гал тогооны тавилга','Хувцасны шүүгээ','Оффис тавилга']},
 {id:'materials',title:'Материал, хангамж',description:'Интерьер болон барилгын материал, тоноглол, гэрэлтүүлгийг нэг дороос хайж олоорой.',topics:['Интерьер материал','Гэрэлтүүлэг','Тавилгын тоноглол']},
 {id:'equipment',title:'Тоног төхөөрөмжийн түрээс',description:'Ажилдаа хэрэгтэй багаж, тоног төхөөрөмжийн түрээсийн саналуудтай танилцаарай.',topics:['Гар багаж','Өргөх төхөөрөмж','Машин механизм']},
 {id:'additional',title:'Нэмэлт үйлчилгээ',description:'Төслийнхөө хүргэлт, тээвэр, цэвэрлэгээ болон бусад хэрэгцээг шийдээрэй.',topics:['Хүргэлт, тээвэр','Цэвэрлэгээ','Зөвлөгөө, үнэлгээ']},
];

function CategorySection({section,index,items,loading,loadError}){
 const offers=items.filter(item=>Number(item.cat)===index);
 const next=sections[index+1];
 return <section id={section.id} className="home-category-section" aria-labelledby={section.id+'-title'}>
   <div className="category-section-inner">
     <div className="category-section-intro">
       <div className="category-section-copy">
         <p className="category-index">ҮЙЛЧИЛГЭЭНИЙ АНГИЛАЛ <span>{String(index+1).padStart(2,'0')} / 06</span></p>
         <div className="category-symbol"><LineIcon name={categoryIcons[index]} size={42}/></div>
         <h2 id={section.id+'-title'}>{section.title}</h2>
         <p className="category-summary">{section.description}</p>
         <div className="category-topics">{section.topics.map(topic=><span key={topic}>{topic}</span>)}</div>
         <div className="actions category-primary"><ButtonLink href={'/marketplace?cat='+index}>Бүх саналыг үзэх →</ButtonLink></div>
       </div>
       <div className="category-section-visual" aria-hidden="true"><Art cat={index}/></div>
     </div>
     <div className="category-preview">
       <div className="category-preview-heading"><h3>Үйлчилгээ, бүтээгдэхүүн</h3><Link className="link" href={'/marketplace?cat='+index}>Бүгдийг харах →</Link></div>
       {loading?<p className="loading">Саналуудыг уншиж байна…</p>:loadError?<Empty text="Саналуудыг одоогоор ачаалж чадсангүй."/>:<Cards items={offers.slice(0,3)}/>}
     </div>
     <nav className="category-section-nav" aria-label={section.title+' хэсгийн навигац'}>
       <a className="section-jump" href="#home">↑ Нүүр хэсэг</a>
       {next?<a className="section-jump" href={'#'+next.id}>{next.title} ↓</a>:<a className="section-jump" href="#home">Эхлэл рүү буцах ↑</a>}
     </nav>
   </div>
 </section>;
}

export default function Home({items=[],loading=false,loadError=false}){
 const router=useRouter();
 return <>
 <section id="home" className="landing-hero" aria-labelledby="landing-heading">
   <div className="landing-image" aria-hidden="true"/>
   <div className="landing-content">
     <div className="landing-copy">
       <p className="landing-kicker">INTERIOR CONNECTION</p>
       <h1 id="landing-heading">Интерьерийн бүх<br className="desktop-break"/> үйлчилгээг нэг дор</h1>
       <p className="landing-description">Дизайн, барилга, тавилга болон бусад хэрэгцээгээ мэргэжлийн гүйцэтгэгчидтэй холбогдон шийдээрэй.</p>
       <form className="landing-search" onSubmit={e=>{e.preventDefault();router.push('/marketplace?q='+encodeURIComponent(String(new FormData(e.currentTarget).get('q')||'').trim()))}}>
         <LineIcon name="search" size={25}/>
         <input name="q" type="search" aria-label="Үйлчилгээ, бүтээгдэхүүн эсвэл гүйцэтгэгч хайх" placeholder="Үйлчилгээ, бүтээгдэхүүн, гүйцэтгэгч хайх…"/>
         <button className="btn" type="submit">Хайх</button>
       </form>
     </div>
     <nav className="landing-categories" aria-label="Үйлчилгээний ангилал">
       {categories.map((c,i)=><a key={i} href={'#'+sections[i].id} className={'landing-category'+(i===0?' featured':'')} aria-label={c}><LineIcon name={categoryIcons[i]} size={37}/><span>{labels[i]}</span></a>)}
     </nav>
   </div>
 </section>
 {sections.map((section,index)=><CategorySection key={section.id} section={section} index={index} items={items} loading={loading} loadError={loadError}/>)}
 </>;
}
