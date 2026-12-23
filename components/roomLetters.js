// Release the actions first and rebuild them last, on the room's own clock.
const release = {secondary:.20, primary:.22, topics:.245, description:.265, title:.287, label:.35};
const mix = (a,b,t) => a+(b-a)*t;
function ease(t) {
  t=Math.min(1,Math.max(0,t));
  return t*t*t*(10+t*(6*t-15));
}

// Read the actual wrapped lines, including button padding, after fonts load.
function read(layer) {
  const rows = {};
  for (const row of layer.querySelectorAll('[data-row]')) {
    const lines = rows[row.dataset.row] = [];
    for (const node of row.querySelectorAll('[data-letter],[data-rule]')) {
      const {left:x,top:y,width:w,height:h}=node.getBoundingClientRect();
      if (!w || !h) continue;
      const glyph={node,x,y,w,h,rule:node.hasAttribute('data-rule'),char:node.textContent};
      if (glyph.rule) {
        lines.rule=glyph;
        continue;
      }
      const last=lines.at(-1)?.[0];
      if (!last || Math.abs(y-last.y)>h/2) lines.push([]);
      lines.at(-1).push(glyph);
    }
  }
  return rows;
}

// Align in reading order. Matching identical characters is useful only
// when doing so preserves both lines' order. Gaps open for extra letters.
function align(a,b) {
  const m=a.length, n=b.length;
  const cost=Array.from({length:m+1},()=>new Float64Array(n+1));
  const matchCost=(i,j)=>{
    const left=a[i],right=b[j];
    if ((left.char==='↗') !== (right.char==='↗')) return Infinity;
    return (left.char===right.char?0:.55)+Math.min(.8,Math.abs(left.x-right.x)/left.h*.17);
  };
  for(let i=0;i<=m;i++){
    for(let j=0;j<=n;j++){
      if(!i || !j) cost[i][j]=i+j;
      else cost[i][j]=Math.min(cost[i-1][j]+1,cost[i][j-1]+1,
        cost[i-1][j-1]+matchCost(i-1,j-1));
    }
  }
  // A missing character owns a zero-width slot at the next character's
  // left edge. Interpolating the two ordered sets keeps every slot disjoint.
  function gap(line,i){
    const g=line[i]||line.at(-1);
    return {x:line[i]?g.x:g.x+g.w,y:g.y,w:0,h:g.h};
  }
  const pairs=[];
  let i=m,j=n;
  while(i||j){
    if(i && cost[i][j]===cost[i-1][j]+1) pairs.push([a[--i],gap(b,j)]);
    else if(j && cost[i][j]===cost[i][j-1]+1) pairs.push([gap(a,i),b[--j]]);
    else pairs.push([a[--i],b[--j]]);
  }
  return pairs.reverse();
}

// All boundaries use the same interpolation. The stagger affects only
// the motion inside each slot, never the position of a shared edge.
const slideStart=.38;
function track(a,b,name,order,i,solo=false) {
  // Start separating as soon as the wheel moves. The original release
  // times still control when each face turns into the next letter.
  const lead=(release[name]-.2)*.14+.012*(1-order);
  const lift=name==='primary'?.28:name==='title'?.34:.30;
  const start=release[name]+(name==='title'?.049:.024)*(1-order);
  const finish=1-start;
  const turn=solo?(a.node?slideStart:1-slideStart):.5+.19*(finish-start)*Math.sin(i*1.83+.6);
  const halfTurn=(finish-start)*.255;
  const same=a.node && b.node && a.char===b.char;
  let current;
  return (t,u)=>{
    // Keep the original button surface behind both layers until landing.
    const g=((a.rule && same) || t<turn) ? a : b;
    if (current!==g) {
      current?.node?.removeAttribute('data-show');
      g.node?.setAttribute('data-show','');
      current=g;
    }
    if (!g.node) return;
    const width=mix(a.w,b.w,u),height=mix(a.h,b.h,u);
    let dx=mix(a.x,b.x,u)-g.x,dy=mix(a.y,b.y,u)-g.y;
    if (g.rule) {
      const span=width*(same?1:ease(Math.abs(t-turn)/(slideStart-start)));
      g.node.style.transform=`translate(${dx}px,${dy}px) scale(${span/g.w},${height/g.h})`;
      return;
    }
    const distance=Math.min(t,1-t);
    const opening=ease((distance-lead)/.075);
    const arc=opening*(.58+.42*ease(distance/.42));
    // A travelling wave inside the measured slots is visible even before
    // the two rows exchange positions. Keep the full face inside its slot.
    const wave=Math.sin(i*2.1+.9-11*t);
    const inset=lift*arc*(.68+.32*wave*wave);
    dx+=(width-g.w)/2;
    dy+=(height-g.h)/2+wave*height*inset*.49;
    const rotation=180*ease(.5+(t-turn)/(2*halfTurn));
    let angle=same?0:t<turn?rotation:rotation-180;
    if(solo) angle=(a.node?90:-90)*(1-ease(Math.abs(t-turn)/(slideStart-start)));
    // A narrow glyph can gain space but must not stretch to fill it.
    const sx=Math.min(1,width/g.w)*(1-.19*arc),sy=height/g.h*(1-inset);
    g.node.style.transform=`translate(${dx}px,${dy}px) scale(${sx},${sy}) rotateY(${angle}deg)`;
  };
}

function plan(a,b,name,steps) {
  // Extra lines fold away before the shared rows change height. This also
  // applies to the optional secondary action and its underline.
  function addSolo(g,leaving,order,i){
    const blank={...g,node:null};
    steps.push(track(leaving?g:blank,leaving?blank:g,name,order,i,true));
  }
  if(a.rule && b.rule) steps.push(track(a.rule,b.rule,name,0,0));
  else if(a.rule || b.rule) addSolo(a.rule||b.rule,!!a.rule,0,0);
  for(let line=0;line<Math.max(a.length,b.length);line++){
    const left=a[line],right=b[line];
    if(!left || !right){
      (left||right).forEach((g,i,row)=>addSolo(g,!!left,i/row.length,i));
    }else{
      align(left,right).forEach(([from,to],i,row)=>{
        steps.push(track(from,to,name,i/row.length,i+line*7));
      });
    }
  }
}

export function createLetterMotion(stage) {
  const layers=[...stage.querySelectorAll('[data-copy]')];
  let index=-1, steps=[], position=0;
  // The first screen has no previous room to assemble from. Introduce
  // each row once, yielding immediately to the scroll-controlled poses.
  const intro=[];
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && window.scrollY===0) {
    layers[0].querySelectorAll('[data-row]').forEach((row,r)=>{
      const glyphs=row.querySelectorAll('[data-letter]');
      glyphs.forEach((glyph,i)=>{
        intro.push(glyph.animate([
          {transform:'translateY(.18em) rotateY(90deg) scaleY(.58)'},
          {transform:'translateY(0) rotateY(0deg) scaleY(1)'}
        ],{duration:580,delay:100+r*145+i*370/glyphs.length,
          easing:'cubic-bezier(.22,.65,.32,1)',fill:'backwards'}));
      });
    });
  }
  function stopIntro() {
    for (const animation of intro) animation.cancel();
    intro.length=0;
  }
  function clear() {
    if (index<0) return;
    for (const layer of [layers[index],layers[index+1]]) {
      layer.removeAttribute('data-moving');
      layer.removeAttribute('data-swapping');
      for (const node of layer.querySelectorAll('[data-letter],[data-rule]')) {
        node.removeAttribute('data-show');
        node.style.removeProperty('transform');
      }
    }
    steps=[];
    index=-1;
  }
  function paint(room) {
    if (room>0 && intro.length) stopIntro();
    position=room;
    const next=Math.floor(room), t=room-next;
    if (t<=.001 || t>=.999 || !layers[next+1]) return clear();
    if (index!==next) {
      clear();
      index=next;
      const left=layers[index], right=layers[index+1];
      const a=read(left), b=read(right);
      for (const name of Object.keys(release)) {
        plan(a[name]||[],b[name]||[],name,steps);
      }
      left.setAttribute('data-moving','');
      right.setAttribute('data-moving','');
    }
    const swapping=t>.2 && t<.8;
    layers[index].toggleAttribute('data-swapping',swapping);
    layers[index+1].toggleAttribute('data-swapping',swapping);
    const u=ease((t-slideStart)/(1-2*slideStart));
    for (const step of steps) step(t,u);
  }
  function remeasure() { clear(); paint(position); }
  const observer=new ResizeObserver(remeasure);
  observer.observe(stage);
  document.fonts.addEventListener('loadingdone',remeasure);
  return {paint,dispose() {
    stopIntro();
    observer.disconnect();
    document.fonts.removeEventListener('loadingdone',remeasure);
    clear();
  }};
}
