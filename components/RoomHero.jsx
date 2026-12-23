'use client';

import Link from 'next/link';
import {useLayoutEffect, useRef, useState} from 'react';
import styles from './RoomHero.module.css';

const stylesOfRoom = [
  'Скандинав · Зочны өрөө', 'Жапанди · Цайны өрөө', 'Минимал · Оффис',
  'Ретро модерн · Лаунж', 'Индастриал · Дизайны студи',
  'Неоклассик · Хурлын өрөө', 'Орчин үеийн тансаг · Салон',
];

function RoomCopy({item,index,headline}) {
  const primary = index===0 ? 'Төсөв тооцоолох' : item.cta;
  const secondary = index===0 ? 'Гүйцэтгэгч хайх' : item.id==='projects' ? 'Үнийн санал авах →' : null;
  return <div className={styles.copy}>
    <div className={styles.label}>0{index+1} / 07 <i/> {item.title}</div>
    <h1 className={styles.heading} id="room-heading">
      {item.headline || headline || <>Таны хүссэн<br/>орон зай эндээс<br/>эхэлнэ.</>}
    </h1>
    <p>{item.description || 'Төсвөө тооцоолж, гүйцэтгэгчээ сонгоод засварын ажлаа нэг дор хянаарай.'}</p>
    {item.topics&&<div className={styles.topics}>{item.topics.join('  ·  ')}</div>}
    <div className={styles.links}>
      <Link href={index===0?'/planner':item.href}>{primary} <span aria-hidden="true">↗</span></Link>
      {secondary&&<Link href={index===0?'/providers':'/rfq/new'}>{secondary}</Link>}
    </div>
  </div>;
}

export default function RoomHero({headline, sections}) {
  const last = sections.length - 1;
  const section = useRef(null);
  const stage = useRef(null);
  const frame = useRef(null);
  const player = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [moment, setMoment] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [attempt,retry]=useState(0);
  const item = sections[moment];
  const [interactive,enable]=useState(false);

  useLayoutEffect(() => {
    const area = section.current, view = stage.current, scene = frame.current;
    const connection=navigator.connection;
    const light=!attempt&&(connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType));
    let watchdog;
    function useStill(){
      clearTimeout(watchdog);
      tracking=false;
      showPose(progress);
      setFallback(true);
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let progress = 0, start = 0, length = 1, animation = 0, scrollFrame = 0;
    // Keep manual scrubbing continuous. Reduced motion disables easing in the frame.
    const send = () => scene.contentWindow?.postMessage({type:'room-progress', progress}, location.origin);
    let tracking = false, poseTimeout;
    function showPose(position) {
      setMoment(Math.round(position * last));
    }
    function update() {
      scrollFrame = 0;
      progress = Math.min(1, Math.max(0, (scrollY - start) / length));
      view.style.setProperty('--room-progress', progress);
      if (!tracking || reduced.matches) showPose(progress);
      else {
        // A stalled renderer or video seek must not freeze the text.
        clearTimeout(poseTimeout);
        poseTimeout=setTimeout(()=>showPose(progress), 250);
      }
      send();
    }
    function measure() {
      start = area.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(view).top);
      length = Math.max(1, area.offsetHeight - view.offsetHeight);
      update();
    }
    function receive(event) {
      if (event.origin !== location.origin || event.source !== scene.contentWindow) return;
      if (event.data?.type === 'room-pose' && Number.isFinite(event.data.progress) && !reduced.matches) {
        clearTimeout(poseTimeout);
        tracking = true;
        showPose(event.data.progress);
      }
      if (event.data?.type === 'room-fallback') {
        useStill();
      }
      if (event.data?.type === 'room-ready') {
        clearTimeout(watchdog);setFallback(false);setLoaded(true);
        send();
      }
    }
    function onScroll() {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(update);
    }
    function pause() {
      cancelAnimationFrame(animation);
      animation = 0;
      setPlaying(false);
    }
    function seek(value) {
      pause();
      measure();
      window.scrollTo({top:start + value * length, behavior:reduced.matches ? 'instant' : 'smooth'});
    }
    function toggle() {
      if (animation) return pause();
      const from = progress > .995 ? 0 : progress, time = performance.now();
      function tick(now) {
        const value = Math.min(1, from + (now-time)/(last*10800));
        window.scrollTo({top:start + length * value, behavior:'instant'});
        if (value < 1) animation = requestAnimationFrame(tick);
        else pause();
      }
      setPlaying(true);
      animation = requestAnimationFrame(tick);
    }
    player.current = {seek, toggle};
    enable(true);
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(view);
    const header = document.querySelector('.site-header');
    if (header) observer.observe(header);
    window.addEventListener('scroll', onScroll, {passive:true});
    reduced.addEventListener('change', measure);
    window.addEventListener('message', receive);
    if(light)useStill();
    else {
      setFallback(false);
      setLoaded(false);
      watchdog=setTimeout(useStill,8000);
      scene.src='/interior-3d/tour?embed=1&tour=1&v=20&attempt='+attempt;
    }
    scene.contentWindow?.postMessage({type:'room-check'}, location.origin);
    const cancelEvents = ['wheel','touchmove'];
    function onKey(event) {
      if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End','Escape'].includes(event.key)) pause();
    }
    window.addEventListener('keydown', onKey);
    cancelEvents.forEach(name => window.addEventListener(name, pause, {passive:true}));
    measure();
    return () => {
      clearTimeout(poseTimeout);
      clearTimeout(watchdog);
      observer.disconnect();
      cancelAnimationFrame(animation);
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', onScroll);
      reduced.removeEventListener('change', measure);
      window.removeEventListener('message', receive);
      window.removeEventListener('keydown', onKey);
      cancelEvents.forEach(name => window.removeEventListener(name, pause));
    };
  }, [last,attempt]);

  return <section ref={section} id="home" className={styles.room} aria-labelledby="room-heading">
    {sections.slice(1).map((entry,i)=><span className={styles.anchor} key={entry.id}
      id={entry.id} style={{'--position':(i+1)/last}} aria-hidden="true"/>)}
    <div className={styles.stage} ref={stage}>
      <iframe ref={frame} key={attempt} onError={()=>setFallback(true)} title="Орон сууц, ажлын орчны долоон хэв маяг" tabIndex={-1}
        className={styles.scene} data-ready={loaded&&!fallback} />
      {(!loaded||fallback)&&<img className={styles.scene} data-ready="true" src={moment?'/rooms/view-'+item.id+'.webp?v=18':'/images/room-morning.webp'} alt=""/>}
      {(!loaded||fallback)&&<div className={styles.loading} role="status">{fallback?<button onClick={()=>{setPlaying(false);retry(i=>i+1)}}>3D ачаалах ↻</button>:<>3D ачаалж байна…</>}</div>}
      <RoomCopy key={item.id} index={moment} item={item} headline={headline}/>
      <div className={styles.styleName}>{stylesOfRoom[moment]}</div>
      <div className={styles.controls}>
        <button type="button" disabled={!interactive} className={styles.play} onClick={()=>player.current?.toggle()}
          aria-label={playing?'Түр зогсоох':'Өрөөний хувирлыг тоглуулах'}>
          <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
            <path d={playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3l15 9-15 9z'}/>
          </svg>
        </button>
        <nav className={styles.timeline} aria-label="Нүүр хуудасны хэсгүүд">
          {sections.map((entry,i)=><button key={entry.id} disabled={!interactive} type="button" aria-pressed={moment===i}
            onClick={()=>player.current?.seek(i/last)}>{entry.title}</button>)}
        </nav>
        <select disabled={!interactive} className={styles.picker} value={moment} aria-label="Хэсэг сонгох"
          onChange={e=>player.current?.seek(Number(e.target.value)/last)}>
          {sections.map((entry,i)=><option key={entry.id} value={i}>{entry.title}</option>)}
        </select>
        <a href={moment===last?'#guide':'#'+sections[moment+1].id} aria-label={moment===last?'Төслөө хэрхэн эхлүүлэх вэ?':sections[moment+1].title+' руу очих'}
          onClick={()=>playing&&player.current?.toggle()}><span aria-hidden="true">↓</span></a>
      </div>
    </div>
  </section>;
}
