// Add the visible craft details after the original animation pivots have been
// measured. Children follow their existing assembly, never a new scroll track.
export function finishFurniture({T,rooms,mesh,group,box,cyl,stick,linen,bouclé,hide,timber,marbleMap,
  gold,black,silver,walnut,teal,forest,navy}) {
  const {sin,cos,exp,abs,PI}=Math, V=T.Vector3;
  const sides=[-1,1];
  const trim=new T.MeshStandardMaterial({color:0x39251d,roughness:.6});
  const rubber=new T.MeshStandardMaterial({color:0x1f2021,roughness:.92});
  const thread=new Map(), shapes=new Map();
  function cord(parent,m,points,radius,closed=true,stitch=false){
    const curve=new T.CatmullRomCurve3(points,closed);
    if(stitch){
      const geo=new T.BufferGeometry().setFromPoints(curve.getSpacedPoints(Math.ceil(curve.getLength()*155)));
      const shade=m.color.clone().multiplyScalar(m.map===hide?.21:.52).lerp(new T.Color(0xffe8c0),.095);
      const line=new T.Line(geo,new T.LineDashedMaterial({color:shade,
        dashSize:.006,gapSize:.004,transparent:true,opacity:.55,depthWrite:false}));
      line.computeLineDistances();
      parent.add(line);
      return;
    }
    if(!thread.has(m))thread.set(m,new T.MeshStandardMaterial({color:m.color.clone().multiplyScalar(m.map===hide?.2:.48),roughness:.84}));
    const tube=mesh(parent,new T.TubeGeometry(curve,Math.max(48,points.length),radius,6,closed),thread.get(m),0,0,0);
    tube.castShadow=false;
  }
  // Narrow compression folds taper inward from the four stitched edges.
  function wrinkles(u,v,seed){
    const a=1-abs(v),b=1-abs(u);
    const x=u*33+seed+v*6+sin(15*u+v*3)*1.6;
    const y=v*31-seed+u*4+sin(9*v-u*2)*1.7;
    return exp(-a*6)*(sin(x)+.41*sin(x*2.1)+.35*cos(x*.42))+
      exp(-b*6)*(sin(y)+.37*sin(y*2.35)+.45*cos(y*.62));
  }
  function pillow(parent,m,w,h,d,seed){
    // Two curved cloth panels meet at a pinched, corded perimeter.
    const point=(u,v,side)=>{
      const a=1-u*u,b=1-v*v,t=Math.max(0,a*b);
      const crown=Math.pow(t,.39);
      const pinch=.06*h*exp(-((u-.22*sin(seed))**2)*35)*Math.max(v,0)**5;
      const x=w*.5*u*(1-.091*b)+.004*sin(4*v+seed)*u;
      const y=h*.5*v*(1-.095*a)-.011*a-pinch+.003*sin(8*u+seed)*v;
      const z=d*(.57*crown+.079*wrinkles(u,v,seed)*Math.pow(t,.28));
      return new V(x,y,side*(.002+z)-.017*v+.004*sin(4*u+seed));
    };
    for(const side of sides){
      const geo=new T.PlaneGeometry(2,2,72,64),p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const q=point(p.getX(i)*side,p.getY(i),side);
        p.setXYZ(i,q.x,q.y,q.z);
      }
      geo.computeVertexNormals();
      mesh(parent,geo,m,0,0,0);
    }
    for(const inset of [0,.019]){
      const path=[];
      for(let j=0;j<4;j++)for(let k=0;k<40;k++){
        const t=k/20-1,f=1-inset;
        const q=point([t,1,-t,-1][j]*f,[-1,t,1,-t][j]*f,inset?1:0);
        if(inset)q.z+=.001;
        path.push(q);
      }
      cord(parent,m,path,.004,true,!!inset);
    }
  }

  function tailored(o,{w,h,d,r},seed,k){
    const m=o.material;
    const loose=(w<.51&&w>.4&&h>.4&&h<.5&&d<.23)||(m.map===hide&&w===.642);
    for(const child of [...o.children])if(child.geometry?.type==='TubeGeometry'){
      o.remove(child);child.geometry.dispose();
    }
    if(loose){
      // Preserve the pivot but draw only the new pair of cloth panels.
      o.geometry=new T.BufferGeometry();
      o.geometry.setAttribute('position',new T.Float32BufferAttribute([],3));
      pillow(o,m,w,h,d,seed);
      return;
    }
    const depth=h<d&&h<w?'y':d<w?'z':'x';
    const axes=depth==='y'?['x','z','y']:depth==='z'?['x','y','z']:['z','y','x'];
    const [U,VV,N]=axes,half={x:w/2,y:h/2,z:d/2};
    const A=half[U],B=half[VV],C=half[N];
    const tufted=m===teal&&w>2;
    const formal=m===forest||m===navy||k===2;
    const softness=formal?.0022:m.map===hide?.0033:.006;
    function shape(q){
      const u=q[U]/A,v=q[VV]/B;
      const t=Math.max(0,1-u*u)*Math.max(0,1-v*v);
      const facing=Math.sign(q[N]),weight=Math.min(1,abs(q[N])/C);
      let dist=(formal?.009:.022)*t;
      if(depth==='y'&&facing>0)dist-=.021*exp(-u*u*4-(v+.04)**2*5);
      dist+=softness*wrinkles(u,v,seed)*Math.pow(t,.22);
      if(!formal&&A>.24){
        const lower=depth==='y'?v:-v;
        const crease=sin(39*u+seed+lower*5+2*sin(8*u)+q[N]*14)+.42*sin(67*u+seed);
        const tension=exp(-3.6*abs(q[N]/C-.54));
        q[VV]+=.003*crease*tension*exp(-9*(1-lower))*sin(4*u+seed);
      }
      if(tufted&&facing>0){
        const dx=q.x-.285*Math.max(-4,Math.min(4,Math.round(q.x/.285)));
        const dy=q.y-(q.y>.06?.194:-.074);
        const rad=dx*dx+dy*dy;
        dist-=.036*exp(-rad/.0036)+.006*cos(Math.atan2(dy,dx)*6)*exp(-rad/.005);
      }
      if(m===forest)dist-=.006*exp(-((abs(u)-.8)**2)*1800)*t;
      if(k===2&&depth==='z')q.z+=.043*u*u-.024*sin(v*2.6);
      q[N]+=facing*dist*weight;
      return q;
    }
    const limit=new V(half.x-r,half.y-r,half.z-r),min=limit.clone().negate();
    const count=n=>Math.min(142,Math.max(18,Math.ceil(n*74)));
    const geo=new T.BoxGeometry(w,h,d,count(w),count(h),count(d));
    const p=geo.attributes.position,q=new V(),normal=new V();
    for(let i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i);normal.copy(q);q.clamp(min,limit);
      q.addScaledVector(normal.sub(q).normalize(),r);
      shape(q);
      p.setXYZ(i,q.x,q.y,q.z);
    }
    geo.computeVertexNormals();
    o.geometry=geo;
    // Welt and topstitch follow the exact same deformation as the fabric.
    for(const face of m===forest||k===2&&depth==='z'?sides:[1]){
      for(const sewn of [false,true]){
        if(sewn&&A<.18)continue;
        const angle=.51+(sewn?.009/r:0),rho=cos(angle)*r,points=[];
        for(let j=0;j<4;j++){
          const cx=(j===0||j===3?1:-1)*(A-r),cy=(j<2?1:-1)*(B-r);
          const samples=Math.max(12,Math.ceil(38*r));
          for(let l=0;l<samples;l++){
            const a=(j+l/samples)*PI/2;
            const v=new V();
            v[U]=cx+rho*cos(a);v[VV]=cy+rho*sin(a);
            v[N]=face*(C-r+sin(angle)*r);
            points.push(shape(v));
          }
          const a=(j+1)*PI/2,nx=j%2?cx:-cx,ny=j%2?-cy:cy;
          const len=Math.hypot(nx-cx,ny-cy);
          for(let l=0;l<Math.ceil(len*70);l++){
            const f=l/Math.ceil(len*70),v=new V();
            v[U]=cx+(nx-cx)*f+rho*cos(a);v[VV]=cy+(ny-cy)*f+rho*sin(a);
            v[N]=face*(C-r+sin(angle)*r);
            points.push(shape(v));
          }
        }
        cord(o,m,points,formal?.0025:.0033,true,sewn);
      }
    }
    if(k===2&&depth==='z'){
      // A curved lumbar brace is fastened to the chair's back panel.
      for(const a of sides){
        stick(o,black,[0,-.15,-.086],[a*.227,-.068,-.067],.016);
        cyl(o,silver,a*.227,-.068,-.082,.015,.009).rotation.x=PI/2;
      }
      cyl(o,black,0,-.142,-.112,.042,.035).rotation.x=PI/2;
      cyl(o,silver,0,-.142,-.132,.025,.008).rotation.x=PI/2;
    }
    if(k===5&&depth==='y'){
      const rail=box(o,walnut,0,-.075,0,.546,.052,.493);
      board(rail,.546,.052,.493,.009);
      box(o,gold,0,-.094,.247,.505,.004,.002);
    }
  }

  function local(o){
    const frame=group(o,0,0,0);
    frame.scale.set(1/o.scale.x,1/o.scale.y,1/o.scale.z);
    return frame;
  }
  function board(o,w,h,d,r){
    // Mill the edges in metres before converting back to unit box space.
    const key=[w,h,d,r].join('/');
    if(!shapes.has(key)){
      const geo=new T.BoxGeometry(1,1,1,7,7,7),pos=geo.attributes.position;
      const half=new V(w/2,h/2,d/2),lim=half.clone().addScalar(-r),min=lim.clone().negate();
      const q=new V(),n=new V();
      for(let i=0;i<pos.count;i++){
        q.fromBufferAttribute(pos,i);
        for(const axis of ['x','y','z']){
          const fraction=Math.round((.5-abs(q[axis]))*7)/3;
          q[axis]=Math.sign(q[axis])*(half[axis]-r*(1-cos(fraction*PI/2)));
        }
        n.copy(q);q.clamp(min,lim);q.addScaledVector(n.sub(q).normalize(),r);
        pos.setXYZ(i,q.x,q.y,q.z);
      }
      geo.computeVertexNormals();geo.scale(1/w,1/h,1/d);
      shapes.set(key,geo);
    }
    o.geometry=shapes.get(key);
  }
  function roundEdge(o,rx,h,rz,r){
    const profile=[];
    for(let j=0;j<=6;j++){
      const a=(j/6-1)*PI/2;
      profile.push(new T.Vector2(1-r/rx*(1-cos(a)),-.5+r/h*(1+sin(a))));
    }
    for(let j=0;j<=6;j++){
      const a=j*PI/12;
      profile.push(new T.Vector2(1-r/rx*(1-cos(a)),.5-r/h*(1-sin(a))));
    }
    profile.unshift(new T.Vector2(0,-.5));profile.push(new T.Vector2(0,.5));
    o.geometry=new T.LatheGeometry(profile,88);
  }
  function ring(p,m,x,y,z,rx,rz,r){
    const o=mesh(p,new T.TorusGeometry(rx,r,7,84),m,x,y,z);
    o.scale.y=rz/rx;o.rotation.x=PI/2;
  }
  function foot(o,r,h,k){
    const p=local(o);
    if(k===3||k===5){
      o.geometry=new T.CylinderGeometry(1.18,.72,1,24);
      cyl(p,gold,0,-h/2+.029,0,r*.81,.051);
      cyl(p,trim,0,h/2-.031,0,r*1.25,.028);
    }else{
      cyl(p,black,0,-h/2+.025,0,r*1.14,.032);
      cyl(p,silver,0,h/2-.049,0,r*1.091,.01);
    }
    cyl(p,rubber,0,-h/2+.004,0,r*.9,.012);
  }
  function hardware(o,k){
    const {x:w,y:h,z:d}=o.scale,m=o.material;
    const wood=m.map===timber;
    if(o.geometry.type==='BoxGeometry'&&o.geometry.parameters.width===1&&Math.min(w,h,d)>.021){
      board(o,w,h,d,Math.min(.012,.19*Math.min(w,h,d)));
      if(w>1.35&&d>.65&&h>.065){
        const p=local(o);
        const apron=k===4?black:k===2?silver:walnut;
        box(p,apron,0,-h/2-.019,0,w-.17,.038,d-.18);
        box(p,k===5?gold:trim,0,-h*.255,d/2+.0003,w-.034,.003,.001);
        if(k===1||k===4)for(const side of sides){
          const x=side*(k===4?1.216:.49);
          for(const a of sides){
            const peg=cyl(p,k===1?walnut:black,x+a*.032,0,d/2,.009,.003);
            peg.rotation.x=PI/2;
          }
        }
      }
      if(k===1&&w<.09&&d>.7){
        const p=local(o);
        for(const a of sides)cyl(p,walnut,0,h/2,a*(d/2-.058),.009,.002);
      }
      if(k===2&&wood&&w===.63){
        const p=local(o);
        box(p,trim,0,.074,.023,.224,.018,.003);
        box(p,black,0,.08,.031,.227,.008,.019);
        for(const a of sides){
          box(p,black,a*.099,.068,.032,.011,.027,.019);
          cyl(p,silver,a*.099,.068,.042,.003,.002).rotation.x=PI/2;
        }
      }
      if(k===4&&w===.057){
        const p=local(o);
        for(const side of sides)for(const a of sides){
          const bolt=mesh(p,new T.CylinderGeometry(.016,.016,.012,6),silver,side*.031,0,a*.35);
          bolt.rotation.z=PI/2;
        }
      }
      if(k===5&&m===gold&&w===.231){
        const p=local(o);
        for(const a of sides)cyl(p,gold,a*.097,0,.024,.014,.056).rotation.x=PI/2;
      }
    }
    if(k===6&&m===gold&&d===.661){
      // Follow the crown of the upholstered arm instead of piercing its edge.
      const sign=Math.sign(o.position.x);
      const geo=new T.BoxGeometry(1,1,1,1,1,36);
      const p=geo.attributes.position;
      for(let j=0;j<p.count;j++){
        const u=p.getZ(j)*d/.4045;
        const bulge=.022*(1-u*u)*(1-(.032/.196)**2);
        p.setX(j,p.getX(j)+sign*(.1105+bulge-abs(o.position.x))/w);
      }
      geo.computeVertexNormals();
      o.geometry=geo;
    }
    if(o.geometry.type!=='CylinderGeometry'||o.geometry.parameters.height!==1)return;
    const upright=abs(new V(0,1,0).applyQuaternion(o.quaternion).y);
    if((wood||m===black)&&w<.052&&w>.012&&h>.247&&upright>.85&&o.getWorldPosition(new V()).y-h*.5<.11){
      foot(o,w,h,k);
    }
    if(k===2&&m===silver&&w===.039){
      const p=local(o);
      cyl(p,black,0,-.06,0,.055,.176);
      cyl(p,black,0,.119,0,.119,.055);
      stick(p,black,[0,.096,0],[.265,.088,0],.009);
      box(p,black,.267,.088,0,.071,.025,.051);
    }
    if(k===4&&wood&&w===.283){
      const p=local(o);
      cyl(p,black,0,-.046,0,.241,.025);
      for(let j=0;j<12;j++){
        const a=PI*j/6;
        const rivet=cyl(p,gold,.282*sin(a),0,.282*cos(a),.007,.005);
        rivet.quaternion.setFromUnitVectors(new V(0,1,0),new V(sin(a),0,cos(a)));
      }
    }
    if(k===2&&m===black&&w===.048){
      const p=local(o);
      for(const a of sides){
        cyl(p,rubber,0,a*.023,0,.049,.017);
        cyl(p,silver,0,a*.033,0,.017,.006);
      }
      cyl(p,black,0,0,0,.031,.044);
    }
    if(w>.17&&h>.04){
      const p=local(o);
      const leather=m.map===hide;
      roundEdge(o,w,h,d,Math.min(leather?.029:.012,h*.34));
      if(m.map===bouclé){
        ring(p,trim,0,h*.34,0,w,d,.002);
        ring(p,gold,0,-h*.46,0,w-.006,d-.006,.003);
      }
      if(leather){
        ring(p,trim,0,h*.21,0,w-.003,d-.003,.0025);
        const stitch=Array.from({length:96},(_,j)=>{
          const a=2*PI*j/96;
          return new V((w-.033)*cos(a),h/2+.001,(d-.033)*sin(a));
        });
        cord(p,m,stitch,0,true,true);
      }
      if((wood||m.map===marbleMap)&&w>.4&&h<.12){
        cyl(p,k===3?walnut:gold,0,-h/2-.01,0,w*.916,.022,d*.916);
        ring(p,k===3?trim:gold,0,-h*.23,0,w,d,.0028);
      }
      if(h>.23&&(wood||m===gold||m.map===marbleMap)){
        for(const a of sides){
          cyl(p,trim,0,a*(h/2-.011),0,w+.001,.01,d+.001);
          ring(p,gold,0,a*(h/2-.024),0,w,d,.0036);
        }
      }
    }
  }
  rooms.forEach(({node},k)=>{
    const originals=[];
    node.traverse(o=>{if(o.isMesh||o.userData.pillow)originals.push(o)});
    let seed=k*1.73;
    for(const o of originals){
      if(o.userData.pillow){
        const {w,h,d,m}=o.userData.pillow;
        for(const child of [...o.children]){o.remove(child);child.geometry.dispose()}
        pillow(o,m,w,h,d,seed+=1.873);
      }else if(o.userData.pad){
        if([linen,bouclé,hide].includes(o.material.map))tailored(o,o.userData.pad,seed+=1.873,k);
      }else if(o.parent)hardware(o,k);
    }
    node.traverse(o=>{if(o.isMesh&&o.material.depthWrite)o.layers.enable(1)});
  });
}
