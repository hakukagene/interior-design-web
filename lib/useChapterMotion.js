'use client';
import {useEffect,useState} from 'react';

// One passive scroll listener, one animation frame; never intercept the user's scroll.
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
export function useChapterMotion(root){
 const [active,setActive]=useState('home');
 useEffect(()=>{
  const host=root.current;
  if(!host)return;
  const scenes=[...host.querySelectorAll('[data-motion-scene]')];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0,last='',disposed=false;
  const update=()=>{
   raf=0;if(disposed)return;
   const header=document.querySelector('.site-header')?.getBoundingClientRect().height||0;
   const vh=Math.max(1,window.innerHeight-header);
   const bounds=scenes.map(el=>({el,rect:el.getBoundingClientRect()}));
   let current='home',distance=Infinity;
   for(const {el,rect} of bounds){
    const point=header+vh*.28;
    const d=rect.top<=point&&rect.bottom>point?0:Math.min(Math.abs(rect.top-point),Math.abs(rect.bottom-point));
    if(d<distance){distance=d;current=el.id}
    if(reduced.matches){el.style.removeProperty('--enter');el.style.removeProperty('--travel');continue}
    const enter=clamp((header+vh*.88-rect.top)/(vh*.74));
    const travel=clamp((header-rect.top)/Math.max(vh*.25,rect.height-vh));
    el.style.setProperty('--enter',enter.toFixed(4));
    el.style.setProperty('--travel',travel.toFixed(4));
   }
   if(current!==last){last=current;setActive(current)}
   const max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
   host.style.setProperty('--page-progress',clamp(window.scrollY/max).toFixed(4));
  };
  const schedule=()=>{if(!raf&&!disposed)raf=requestAnimationFrame(update)};
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);
  observer?.observe(host);
  const header=document.querySelector('.site-header');if(header)observer?.observe(header);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('hashchange',schedule);
  reduced.addEventListener?.('change',schedule);
  update();
  return()=>{disposed=true;cancelAnimationFrame(raf);observer?.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);window.removeEventListener('hashchange',schedule);reduced.removeEventListener?.('change',schedule)};
 },[root]);
 return active;
}
