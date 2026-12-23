import {planSide} from './assembly-path.js';
// Give each assembly its own cutting plane, including seams and shadows.
// Preserve the original shader hooks and day/night colour animation.
export function sectionMaterials(object,plane){
  const materials=new Map();
  object.traverse(o=>{
    if(!o.isMesh&&!o.isLine)return;
    const source=o.material;
    if(!materials.has(source)){
      const m=source.clone();
      m.onBeforeCompile=source.onBeforeCompile;
      m.customProgramCacheKey=source.customProgramCacheKey;
      m.color=source.color;
      m.clippingPlanes=[plane];
      m.clipShadows=true;
      materials.set(source,m);
    }
    o.material=materials.get(source);
  });
}

// Match parts to nearby destinations, then plan the clearance for both
// sets before scroll playback. The result depends only on the scroll pose.
export function linkFurniture(T,rooms,s,table){
  const V=T.Vector3,point=new V(),delta=new V();
  const normal=new V(1,.08,.07).normalize();

  function describe(p){
    const {object,offset}=p;
    object.updateWorldMatrix(true,true);
    const bounds=new T.Box3().setFromObject(object);
    p.home=bounds.getCenter(new V());
    p.span=bounds.getSize(new V());
    p.inverse=new T.Matrix3().setFromMatrix4(object.parent.matrixWorld).invert();
    p.loose=p.home.clone().add(offset);
    // Maintain clearance above the rolling carpet, even for low feet.
    const {x,y,z}=p.span;
    const clearance=Math.max(.11,.29-.18*bounds.min.y);
    p.loose.y=Math.max(p.home.y+clearance,p.loose.y+.156);
    if(object.userData.pull)p.loose.y=p.home.y+.31+.21*p.home.y;
    if(object.userData.role==='top')p.loose.y=p.home.y+.568;
    p.radius=.56*p.span.dot(normal)+.05;
    p.range=.51*(.43*x+y+.14*z);
    p.area=x*y+x*z+y*z;
    p.type=object.userData.role || (bounds.min.y<.1?'support':
      y<Math.max(x,z)*.5?'horizontal':'upright');
    p.cut=new T.Plane(normal.clone(),100);
    sectionMaterials(object,p.cut);
  }
  function cost(a,b){
    const d=a.home.distanceToSquared(b.home);
    const shape=a.span.distanceToSquared(b.span);
    const size=Math.log((a.area+.02)/(b.area+.02));
    if(a.type==='top'||b.type==='top')return a.type===b.type?-1:Infinity;
    const role=a.type===b.type?0:.84;
    return d+.85*shape+.31*size*size+role;
  }
  function connect(left,right){
    const links=[],edges=[];
    for(const a of left)for(const b of right)edges.push({a,b,score:cost(a,b)});
    edges.sort((u,v)=>u.score-v.score);
    const paired=new Set();
    for(const {a,b,score} of edges){
      if(paired.has(a)||paired.has(b))continue;
      if(score>5.5)break;
      links.push({a,b,from:[a],to:[b]});
      paired.add(a);paired.add(b);
    }
    // Additional slats, legs and drawer panels branch from the nearest
    // compatible joint instead of leaving the room at a count change.
    for(const p of [...left,...right]){
      if(paired.has(p))continue;
      const source=left.includes(p);
      let best,minimum=Infinity;
      for(const joint of links){
        const opposite=source?joint.b:joint.a;
        const score=p.type==='sideTable'&&opposite.type==='top'?-1:
          cost(p,opposite)+.28*(joint.from.length+joint.to.length);
        if(score<minimum){minimum=score;best=joint}
      }
      (source?best.from:best.to).push(p);
    }
    return links;
  }
  // Keep the original link matching, but allocate a separate socket for
  // every branch. Adjacent slats must never aim at one common centre.
  function transition(left,right){
    const links=connect(left,right);
    const targets=new Map();
    for(const {a,b,from,to} of links){
      for(const p of from)targets.set(p,p.loose.clone().lerp(b.loose,.55));
      for(const p of to)targets.set(p,p.loose.clone().lerp(a.loose,.55));
    }
    const {a,b}=links.find(link=>link.a.type==='top');
    function tableAt(t,out){
      const blend=s(t,.353,.647);
      out.lerpVectors(a.loose,b.loose,blend);
      out.z+=.425*4*blend*(1-blend)*Math.min(1,Math.abs(a.home.z-b.home.z));
      out.y+=.254*4*blend*(1-blend);
      if(t<.36)out.lerp(a.home,1-s(t,.196,.36));
      if(t>.64)out.lerp(b.home,s(t,.64,.804));
    }
    const leave=planSide(left,targets,s,tableAt,false,a,b);
    const enter=planSide(right,targets,s,tableAt,true,a,b);
    return {leave,enter,tableAt,a,b};
  }
  for(const room of rooms)room.parts.forEach(describe);
  const paths=rooms.slice(1).map((next,i)=>transition(rooms[i].parts,next.parts));

  // The incoming and outgoing profiles share one physical cross section.
  // Separate per-part cuts would put two solids in the same space.
  const joint=new V(.43,1,.14).normalize();
  const fromSide=side=>(p,position)=>{
    const {object,home,origin,inverse,cut}=p;
    const signed=joint.dot(position)-boundary;
    object.visible=side*signed>=-p.range;
    if(!object.visible)return;
    cut.normal.copy(joint).multiplyScalar(side);
    cut.constant=-side*boundary;
    object.position.copy(origin).add(delta.subVectors(position,home).applyMatrix3(inverse));
  };
  let boundary=0;
  const oldPart=fromSide(1),newPart=fromSide(-1);
  return (index,t)=>{
    const {leave,enter,tableAt,a,b}=paths[index];
    boundary=-1.08+4.48*s(t,.332,.668);
    leave(t,point,oldPart);
    enter(t,point,newPart);
    tableAt(t,point);
    table(index,t,point,normal,a,b);
  };
}
