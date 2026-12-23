// Plan in room coordinates once. Every pair keeps its original separating
// axis, so a constraint cannot flip at a near-tie or a change of direction.
const axes=['x','y','z'];
function pairRule(a,b){
  let best=-Infinity,axis,order,extent;
  for(const key of axes){
    const distance=b.socket[key]-a.socket[key];
    const size=(a.span[key]+b.span[key])*.5;
    const gap=Math.abs(distance)-size;
    if(gap>best){best=gap;axis=key;order=distance<0?-1:1;extent=size}
  }
  const rest=Math.abs(b.socket[axis]-a.socket[axis]);
  // Padded seams, connected hardware and the stool ring share space by
  // design. Don't try to push apart the entire box around a hollow shape.
  const contact=Math.min(extent,rest);
  const gap=Math.min(extent+.022,rest+.065);
  return {a,b,axis,order,contact,gap,table:!a.weight?a:!b.weight?b:null};
}

function solve(parts,rules,open,carpet){
  for(let pass=0;pass<80;pass++){
    let error=0;
    for(const {a,b,axis,order,contact,gap,table} of rules){
      const distance=(b.next[axis]-a.next[axis])*order;
      const growth=table?(table.swept[axis]-table.span[axis])*.5:0;
      const required=contact+(gap-contact)*open+growth;
      const depth=required-distance;
      if(depth<.00005)continue;
      const amount=order*depth/(a.weight+b.weight);
      a.next[axis]-=amount*a.weight;
      b.next[axis]+=amount*b.weight;
      error=Math.max(error,depth);
    }
    for(const p of parts){
      if(!p.weight)continue;
      p.next.x=Math.max(p.next.x,Math.min(p.home.x,-2.079+p.span.x*.5));
      p.next.z=Math.max(p.next.z,.255+p.span.z*.5);
      p.next.y=Math.max(p.next.y,Math.min(p.home.y,p.span.y*.5)+.315*carpet);
    }
    if(error<.0001)break;
  }
}

// A cubic uniform B-spline is a convex combination of four neighbouring
// clearance poses. Its velocity and acceleration remain continuous while
// scrubbing, and interpolating cannot reverse an established ordering.
const count=64;
function sample(path,t,out){
  const u=t*count,i=Math.floor(u),v=u-i,w=1-v;
  return out.copy(path[i]).multiplyScalar(w*w*w/6)
    .addScaledVector(path[i+1],(4-6*v*v+3*v*v*v)/6)
    .addScaledVector(path[i+2],(4-6*w*w+3*w*w*w)/6)
    .addScaledVector(path[i+3],v*v*v/6);
}

export function planSide(parts,targets,s,tableAt,incoming,a,b){
  const rules=[];
  for(const [i,p] of parts.entries()){
    p.socket=p.home.clone();
    // Solve for the drawer outside its housing. Add the slide along its
    // actual rail separately, before the panels start to move.
    if(p.object.userData.pull)p.socket.add(p.offset);
    p.next=p.home.clone();
    p.weight=p.type==='top'?0:1/Math.sqrt(.13+p.area);
    for(let j=0;j<i;j++)rules.push(pairRule(parts[j],p));
  }
  const paths=parts.map(()=>[]);
  for(let frame=-1;frame<=count+2;frame++){
    const t=Math.max(0,Math.min(1,frame/count)),d=incoming?1-t:t;
    // The opposite profile already covers this side beyond the joint.
    if(d>.72||d<.1){
      parts.forEach((p,i)=>paths[i].push(p.home));
      continue;
    }
    const open=s(d,.19,.356);
    const meeting=s(d,.323,.609);
    for(const p of parts){
      if(!p.weight){
        tableAt(t,p.next);
        p.swept=a.span.clone().lerp(b.span,s(t,.325,.675));
        continue;
      }
      const drawer=p.object.userData.pull;
      const release=drawer?s(d,.223,.357):s(d,p.start,p.start+.205);
      p.next.lerpVectors(p.socket,p.loose,release);
      p.next.lerp(targets.get(p),meeting);
    }
    solve(parts,rules,open,s(d,.235,.363));
    parts.forEach((p,i)=>{
      const v=p.next.clone();
      if(p.object.userData.pull)v.addScaledVector(p.offset,s(d,.106,.229)-1);
      paths[i].push(v);
    });
  }
  return (t,out,apply)=>{
    for(let i=0;i<parts.length;i++){
      if(parts[i].weight)sample(paths[i],t,out);
      else tableAt(t,out);
      apply(parts[i],out);
    }
  };
}
