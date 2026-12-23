import {separate,detailMotion} from './detail-motion.js';
import {sectionMaterials} from './part-links.js';
import {surroundings} from './surroundings.js';
import {createPhotography,createFloorContacts} from './photography.js';
// Wind the rug from its front edge. Each longitudinal strip keeps its
// original UV and follows the same spiral as the binding along both edges.
function rugRoll(rug){
  const strips=rug.children.map(({geometry,position})=>{
    const {position:p,normal:n}=geometry.attributes;
    return {p,n,position,rest:p.array.slice(),normals:n.array.slice()};
  });
  const pitch=.023/Math.PI, core=.071, front=1.455;
  let last=0;
  return travel=>{
    if(last===travel)return;
    last=travel;
    const length=2.91*travel, seam=front-length;
    const outer=Math.sqrt(core*core+pitch*length);
    for(const {p,n,position,rest,normals} of strips){
      for(let j=0;j<p.count;j++){
        const i=j*3, arc=Math.max(0,rest[i+2]+position.z-seam);
        const r=Math.sqrt(Math.max(0,outer*outer-pitch*arc));
        const angle=2*(outer-r)/pitch;
        const cos=Math.cos(angle),sin=Math.sin(angle);
        const y=rest[i+1]+position.y;
        p.setY(j,outer-(r-y)*cos-position.y);
        p.setZ(j,rest[i+2]-arc+(r-y)*sin);
        n.setY(j,normals[i+1]*cos+normals[i+2]*sin);
        n.setZ(j,normals[i+2]*cos-normals[i+1]*sin);
      }
      p.needsUpdate=n.needsUpdate=true;
    }
  };
}

// Materials share GPU textures across all seven sets. Only albedo is sRGB.
export async function loadFinishes(T) {
  const loader=new T.TextureLoader();
  const names=['oak','plaster','parquet','wool','stone','linen','leather','concrete'];
  const wallpaper=loader.loadAsync('/rooms/materials/valley.webp');
  const outlooks=loader.loadAsync('/rooms/materials/outlooks.webp');
  async function loadMaterial(name){
    const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','rough'].map(async channel=>{
      const tx=await loader.loadAsync('/rooms/materials/'+name+'-'+channel+'.webp');
      tx.wrapS=tx.wrapT=T.RepeatWrapping;
      tx.anisotropy=4;
      if(channel==='color')tx.colorSpace=T.SRGBColorSpace;
      return tx;
    }));
    return {map,normalMap,roughnessMap};
  }
  const maps=Object.fromEntries(await Promise.all(names.map(async name=>[name,await loadMaterial(name)])));
  // Brick only appears in room five. Keep texture references stable for cloned shaders.
  maps.brick=Object.fromEntries(Object.entries(maps.plaster).map(([key,tx])=>[key,tx.clone()]));
  let pending;
  maps.loadBrick=()=>pending??=loadMaterial('brick').then(textures=>{
    for(const [key,tx] of Object.entries(textures)){
      maps.brick[key].source=tx.source;
      maps.brick[key].needsUpdate=true;
    }
  });
  maps.outlooks=await outlooks;
  maps.outlooks.colorSpace=T.SRGBColorSpace;
  maps.outlooks.generateMipmaps=false;
  maps.outlooks.minFilter=T.LinearFilter;
  maps.wallpaper=await wallpaper;
  maps.wallpaper.colorSpace=T.SRGBColorSpace;
  return maps;
}

export function createArchitecture({T,root,cam,s,group,box,cyl,egg,stick,mesh,texture,finishes,evening,renderer,hemi,sun,glow,wash}) {
  const pi=Math.PI, V=T.Vector3, C=T.Color;
  const H=2.54,L=-2.14,R=4.26,Z=-.14;
  let seed=917;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const shell=group(root,0,0,0);
  const contacts=createFloorContacts(T,renderer,root);
  const plain=(color,roughness=.74,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const luminous=color=>new T.MeshBasicMaterial({color});
  const bronze=plain(0xbd8b50,.32,.54),iron=plain(0x232222,.38,.36),clay=plain(0xad5034);
  const porcelain=plain(0xfff0d6),sage=plain(0x626944),charcoal=plain(0x343433);
  const light=luminous(0xffdf9f),bulb=luminous(0xfff2c7);
  light.color.multiplyScalar(2.5);bulb.color.multiplyScalar(3.2);
  function paperLight(lantern){
    const m=new T.MeshStandardMaterial({
      map:finishes.linen.map,normalMap:finishes.linen.normalMap,
      normalScale:new T.Vector2(.32,.32),color:0xeee0bd,
      emissive:0xffd492,emissiveMap:finishes.linen.map,emissiveIntensity:lantern?1.42:.77
    });
    m.onBeforeCompile=shader=>{
      shader.uniforms.lantern={value:lantern};
      shader.fragmentShader='uniform bool lantern;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float incidence=max(0.,dot(normalize(vViewPosition),normal));
        vec2 cell=abs(fract((vMapUv-.5)*vec2(6.135,5.29))-.5);
        float gradient=lantern?.27+.92*incidence:.51+.49*min(1.,min(cell.x,cell.y)*4.);
        totalEmissiveRadiance*=gradient;
        diffuseColor.rgb*=.62;
      `);
    };
    return m;
  }
  // Add diffuse window bounce and contact darkening to architectural materials.
  // Coordinates are in metres, so the daylight pattern continues across joints.
  function surface(name,color,strength=.45){
    const material=new T.MeshStandardMaterial({...finishes[name],color,normalScale:new T.Vector2(strength,strength)});
    material.onBeforeCompile=shader=>{
      shader.uniforms.dusk=evening;
      shader.vertexShader='varying vec3 place;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nplace=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 place; uniform float dusk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float pane=abs(fract((place.z+.42*place.x+.88*place.y)*1.19)-.5);
        float sunbeam=smoothstep(.018,.089,pane)*(1.-smoothstep(1.6,3.15,place.x+place.y));
        float corner=1.-.40*exp(-max(0.,place.z+.14)*6.)*exp(-place.y*8.);
        float edge=1.-.22*exp(-abs(2.54-place.y)*7.)*exp(-abs(place.z+.14)*5.);
        float wash=exp(-max(0.,2.54-place.y)*6.)*smoothstep(1.1,1.9,place.y);
        float falloff=1.-.31*smoothstep(-1.9,3.8,place.x);
        float spill=exp(-abs(place.z-.04)*3.)*smoothstep(1.74,2.5,place.y);
        outgoingLight*=corner*edge*mix((.81+.31*sunbeam)*falloff, .79,dusk);
        outgoingLight+=vec3(1.,.62,.27)*spill*(.034+.32*dusk);
        outgoingLight+=vec3(1.,.58,.25)*wash*(.018+.108*dusk);
        if(place.x>2.4 && place.z<.02){
          float strip=mod(2.425-place.y,.48);
          float ends=smoothstep(2.4,2.65,place.x)*(1.-smoothstep(3.37,3.61,place.x));
          outgoingLight+=vec3(1.,.53,.23)*exp(-strip*7.5)*ends*(.11+.25*dusk);
        }
        #include <opaque_fragment>`);
      if(contacts && (name==='parquet'||name==='wool')){
        shader.uniforms.underside={value:contacts.texture};
        shader.fragmentShader='uniform sampler2D underside;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 floorUV=(place.xz-vec2(.5,2.))/vec2(7.,5.)+.5;
          float occluded=0.;
          vec2 dir=vec2(1.,0.);
          for(int i=0;i<16;i++){
            float r=(float(i)+.5)/16.;
            vec2 tap=floorUV+dir*(.003+.118*r*r)/vec2(7.,5.);
            float gap=max(0.,texture2D(underside,tap).r-place.y);
            occluded+=exp(-gap*13.)*(1.-.54*r);
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          outgoingLight*=exp(-.145*occluded);
          #include <opaque_fragment>`);
      }
    };
    material.customProgramCacheKey=()=>name==='parquet'||name==='wool'?'floor':'interior';
    return material;
  }
  const oak=surface('oak',0xfff1da),walnut=surface('oak',0x95674e),ebony=surface('oak',0x594338);
  const plaster=surface('plaster',0xfff6e8,.34),stone=surface('stone',0xfff3e4);
  const carpet=surface('wool',0xfff4e2,1.18),parquet=surface('parquet',0xffebcf,.78);
  parquet.roughnessMap=null;parquet.roughness=.39;
  const ceiling=surface('plaster',0xfff7e9,.18);
  const wallStyles=[
    plaster,surface('plaster',0xe6c8a6),surface('concrete',0xe0deda,.26),
    surface('plaster',0xbe603f),surface('brick',0xf7c7a9,1.15),
    surface('plaster',0x70816c),surface('oak',0x674134)
  ];
  // Tile in physical units with continuous UVs across adjacent modules.
  function slab(parent,m,x,y,z,w,h,d,scale=1,axis='wall',u=0,v=0){
    const segments=m.map===finishes.wool.map ? Math.ceil(d*88) : 1;
    const geo=new T.BoxGeometry(w,h,d,1,1,segments), {uv,position}=geo.attributes;
    for(let j=0;j<uv.count;j++){
      const a=position.getX(j),b=position.getY(j),c=position.getZ(j);
      const horizontal=axis==='floor'?c:axis==='side'?c:a;
      const vertical=axis==='floor'?a:b;
      uv.setXY(j,(horizontal+u)/scale,(vertical+v)/scale);
    }
    const obj=mesh(parent,geo,m,x,y,z);
    obj.castShadow=false;
    return obj;
  }
  const motion=[];
  function moduleAt(x,y,z,axis,amount){
    const part=group(shell,x,y,z);
    // Detach the walls before the floor, then release the overhead panels.
    const begin=axis==='z'?.286:axis==='x'?.305:y>H?.348:y<0?.322:.254;
    const wave=.5+.5*Math.sin(x*.96+y*.53-z*.8);
    motion.push({part,axis,amount,rest:part.position.clone(),start:begin+.029*wave,peak:.47+.06*wave});
    return part;
  }
  // Solid substrate remains visible behind the removable finishes.
  slab(shell,walnut,1,H/2,Z-.33,6.6,H+.8,.08,1.75);
  slab(shell,walnut,1,-.263,2.55,6.6,.08,6.4,1.5,'floor');
  slab(shell,plaster,1,H+.31,2.6,6.6,.06,6.4,2,'floor');
  slab(shell,plaster,R,H/2,2.5,.1,H,5.6,2,'side');
  // Mounting battens remain on the substrate behind the moving panels.
  for(const y of [.28,H/2-.046,H/2+.046,H-.28]){
    slab(shell,iron,1.06,y,Z-.251,R-L,.031,.021);
  }
  for(let i=1;i<10;i++)slab(shell,oak,L+i*(R-L)/10,H/2,Z-.273,.042,H,.019);
  const walls=[];
  for(let i=0;i<10;i++)for(let j=0;j<2;j++){
    const w=(R-L)/10,x=L+w*(i+.5),y=H*(j+.5)/2;
    const part=moduleAt(x,y,Z-.027,'z',(i%2?.161:.043)+rand()*.012);
    const wall=slab(part,plaster,0,0,0,w-.002,H/2-.002,.054,1.9,'wall',x,y);
    walls.push(wall);
    // Recessed clips on the back of each course are visible at open joints.
    for(const side of [-1,1]){
      box(part,iron,side*(w/2-.032),j===0?H/4-.048:-H/4+.048,-.04,.055,.052,.024);
    }
  }
  for(const floor of [true,false]){
    const rows=floor?8:4, depth=5.6/rows;
    for(let j=1;j<rows;j++){
      slab(shell,iron,1.06,floor?-.194:H+.239,Z+j*depth,R-L,.024,.049);
    }
    for(let j=0;j<rows;j++){
      const z=Z+depth*(j+.5);
      for(let x=L;x<R-.001;){
        const w=Math.min(R-x,floor&&j%2===0&&x===L?1.19:2.15);
        const part=moduleAt(x+w/2,floor?-.037:H+.035,z,'y',floor?-.075-rand()*.046:-.06-rand()*.087);
        slab(part,floor?parquet:ceiling,0,0,0,w-.002,.07,depth-.002,floor?2.6:2,'floor',z,x+w/2);
        x+=w;
      }
    }
  }
  // The canopy sits on one ceiling tile and travels with it.
  const lampX=1.41,lampZ=1.96;
  const mount=motion.find(({rest})=>rest.y>H&&Math.abs(rest.x-lampX)<1.075&&Math.abs(rest.z-lampZ)<.7);
  const rug=moduleAt(.28,.009,2,'y',.012);
  slab(rug,carpet,0,0,0,4.54,.021,2.91,2.52,'floor');
  const binding=surface('wool',0xae9479);
  for(const side of [-1,1]){
    slab(rug,binding,0,.011,side*1.424,4.5,.002,.012,.7,'floor');
    slab(rug,binding,side*2.23,.011,0,.012,.002,2.85,.7,'floor');
  }
  // Leave clearance under the departing table legs before folding the edge.
  const carpetMotion=motion.find(m=>m.part===rug);
  carpetMotion.start=.322;
  carpetMotion.peak=.5;
  const windRug=rugRoll(rug);
  slab(shell,oak,.12,.045,Z+.005,4.25,.09,.009,1);
  const {updateWindow,trailingPlant}=surroundings({T,shell,H,L,Z,moduleAt,box,mesh,group,cyl,lathe,texture,finishes,iron,bronze,walnut,plaster,s});
  // The wall art keeps its own deterministic seed independent of the scenery.
  seed=4127613736;
  // Each furnished style has its own built-ins, framed works and light fixtures.
  const rooms=wallStyles.map(()=>({node:group(root,0,0,0),units:[]}));
  let room;
  function fitted(x,y,z,delay=0){
    const unit=group(room.node,x,y,z);
    room.units.push({unit,x,y,z,delay,boards:[]});
    return unit;
  }
  function lathe(parent,m,x,y,z,points){
    return mesh(parent,new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),48),m,x,y,z);
  }
  function frame(parent,m,x,y,z,w,h,t){
    for(const side of [-1,1]){
      box(parent,m,x+side*(w-t)/2,y,z,t,h,.039);
      box(parent,m,x,y+side*(h-t)/2,z,w-2*t,t,.039);
    }
  }

  function flutes(x,w,m){
    const part=fitted(x,H/2,Z+.036,.11);
    part.userData.panelling=true;
    if(x>2.5)part.userData.storage=true;
    slab(part,ebony,0,0,0,w,H,.05,1.5);
    const n=Math.round(w/.055);
    for(let i=0;i<n;i++)slab(part,m,(i+.5)*w/n-w/2,0,.052,w/n*.62,H,.05,1.46,'wall',i*.045,0);
  }
  const jackets=['FORM','ATLAS','STUDIO','OBJECTS','HOME','ART'].map((title,i)=>{
    const map=texture(96,512,(g,w,h)=>{
      g.fillStyle=['#485756','#69382b','#e5d4b8','#2d3338','#926242','#615e43'][i];
      g.fillRect(0,0,w,h);
      const gloss=g.createLinearGradient(0,0,w,0);
      gloss.addColorStop(0,'#0008');gloss.addColorStop(.25,'#ffffff30');gloss.addColorStop(1,'#0005');
      g.fillStyle=gloss;g.fillRect(0,0,w,h);
      g.fillStyle=i===2?'#422d22':'#ffe5b8';g.textAlign='center';
      g.font='bold 29px Georgia';g.fillText('0'+(i+1),48,465);
      for(const y of [28,36,402,479])g.fillRect(8,y,80,4);
      g.translate(34,204);g.rotate(-pi/2);g.font='bold 41px Georgia';g.fillText(title,0,0);
    });
    return new T.MeshStandardMaterial({map,roughness:.63});
  });
  function bookcase(x,w,wood,k){
    const shelf=fitted(x,H/2,Z+.19,.096);
    shelf.userData.panelling=true;
    shelf.userData.storage=true;
    slab(shelf,ebony,0,0,-.157,w-.09,H,.055,1.4);
    for(const a of [-1,1])slab(shelf,k===4?iron:wood,a*(w/2-.022),0,0,.044,H,.37,1,'side');
    for(let i=0;i<6;i++){
      const y=-1.22+i*.48;
      const plank=group(shelf,0,y,0);
      plank.userData.shelf=true;
      box(plank,wood,0,0,.027,w-.09,.044,.31);
      if(i>1&&k!==4)box(plank,light,0,-.027,.106,w-.105,.009,.016);
      if(i===5)continue;
      const side=(i+k)%2===0?-1:1;
      const row=group(shelf,.19*side,y+.025,0);
      for(let j=0;j<6;j++){
        const h=.154+rand()*.163;
        const book=group(row,j*.045-.117,0,.029);
        separate(book,.048+.055*(j%2),.12+.029*j,.009*((j+2*i)%7));
        book.rotation.y=.08*rand();if(j===5)book.rotation.z=-.18;
        box(book,[porcelain,clay,iron,sage,walnut][(i+j+k)%5],0,h/2,0,.041,h,.183);
        mesh(book,new T.PlaneGeometry(.041,h),jackets[(i*5+j+k)%6],0,h/2,.092);
        box(book,porcelain,0,h,-.003,.034,.001,.168);
      }
      if(i===3 && [0,3,4].includes(k)){
        separate(trailingPlant(shelf,-side*.213,y+.022,k===3?clay:porcelain),.083,.207,.015);
        continue;
      }
      if(i===3){
        separate(lathe(shelf,bronze,-side*.218,y+.022,.036,
          [[0,0],[.066,0],[.061,.017],[.038,.026],[.038,.065],[.107,.091],[.142,.134],[.135,.134],[.102,.098],[0,.076]]),.153,.215,.018);
        continue;
      }
      if(i===1){
        const sculpture=group(shelf,-side*.206,y+.022,.029);
        separate(sculpture,.105,.195,.026);
        box(sculpture,iron,0,.022,0,.22,.043,.183);
        mesh(sculpture,new T.TorusGeometry(.109,.021,10,42),bronze,0,.164,0);
        continue;
      }
      const vessel=group(shelf,-side*.22,y+.022,.047);
      separate(vessel,.086,.18+.024*i,.014*i);
      vessel.scale.setScalar(.71+rand()*.38);
      const glaze=[porcelain,bronze,clay,charcoal][(i+k)%4];
      lathe(vessel,glaze,0,0,0,
        [[0,0],[.064,0],[.092,.04],[.102,.116],[.097,.158],[.053,.224],[.045,.258],[.045,.285],[.034,.285],[.032,.227]]);
      cyl(vessel,charcoal,0,.244,0,.034,.002);
      cyl(vessel,bronze,0,.276,0,.046,.006);
      for(let a=0;a<4;a++)cyl(vessel,glaze,0,.082+a*.009,0,.101+.001*a,.005);
    }
  }
  // Canvas grain and pigments on framed panels; the frames cast real shadows.
  function artwork(k,x,y,w,h){
    const art=fitted(x,y,Z+.093,.012);
    const painting=texture(1200,840,(g,W,B)=>{
      g.fillStyle=k===3?'#e8cba0':'#e8dec8';g.fillRect(0,0,W,B);
      const circle=(u,v,r,color)=>{
        g.fillStyle=color;g.beginPath();g.arc(u,v,r,0,2*pi);g.fill();
      };
      if(k===3){
        for(let j=0;j<3;j++)for(let i=0;i<4;i++){
          g.save();g.beginPath();g.rect(i*300,j*280,300,280);g.clip();
          circle((i+i%2)*300,(j+(i+j)%2)*280,284,['#bd4b26','#1a4b4b','#de9428','#28272a','#92916c'][(j*3+i)%5]);
          g.restore();
        }
      }else if(k===4){
        g.fillStyle='#29292b';g.fillRect(0,0,W,B);
        g.lineWidth=3;g.strokeStyle='#ede5d8';
        for(let i=0;i<30;i++){
          g.beginPath();g.moveTo(0,790-i*15);g.lineTo(730,40+i*6);g.lineTo(1200,420+i*14);g.stroke();
        }
      }else{
        circle(k===1?870:426,k===1?221:315,k===1?112:261,k===0?'#394d5a':k===1?'#bd593e':'#e5ac61');
        const shades=k===0?['#d4bb97','#bd9a70','#9e7250','#664633']:
          k===1?['#c2beb2','#91918a','#596360','#303b38']:['#a6aaa0','#7a8e86','#485e54','#243f37'];
        for(let j=0;j<4;j++){
          g.fillStyle=shades[j];g.beginPath();g.moveTo(0,B);
          for(let u=0;u<=W;u+=2){
            const ridge=418+119*j+106*Math.sin(.0046*u+3*j)+26*Math.cos(.01*u+j);
            g.lineTo(u,ridge+(k===0?0:rand()*19+8*Math.sin(u*.15)));
          }
          g.lineTo(W,B);g.fill();
        }
        if(k===1||k===5){
          g.strokeStyle='#292920';g.lineWidth=4;
          for(let n=0;n<8;n++){
            const tx=620+rand()*380,ty=114+rand()*352;
            g.beginPath();g.moveTo(0,680);g.bezierCurveTo(300,722,tx*.42,ty+36,tx,ty);g.stroke();
            for(let j=0;j<136;j++)circle(tx+(rand()-.5)*289,ty+(rand()-.5)*77,2+rand()*9,'#303833c0');
          }
        }
      }
      const pixels=g.getImageData(0,0,W,B);
      for(let i=0;i<pixels.data.length;i+=4){
        const grain=17*(rand()-.5)+4*Math.sin(i*.79);
        for(let j=0;j<3;j++)pixels.data[i+j]+=grain;
      }
      g.putImageData(pixels,0,0);
    });
    const m=new T.MeshStandardMaterial({map:painting,roughness:.92});
    box(art,walnut,0,0,-.036,w,h,.046);
    mesh(art,new T.PlaneGeometry(w-.04,h-.04),m,0,0,0);
    frame(art,k===5?bronze:k===4?iron:walnut,0,0,0,w,h,k===5?.065:.024);
    if(k===5)frame(art,bronze,0,0,.015,w-.145,h-.145,.013);
  }
  function pendant(k){
    const y=1.52;
    const fixture=fitted(lampX,y,lampZ,.018);
    const cap=cyl(fixture,bronze,0,H-y-.028,0,.078,.054);
    const cable=cyl(fixture,iron,0,0,0,.006,1);
    const lamp=group(fixture,0,0,0);
    const collar=k===1?.317:k===4?.26:.148;
    const ribs=[];
    let diffuser;
    fixture.userData.suspension=(release,rise)=>{
      // Reel the cable into its cup. Keep the shade below the ceiling
      // even when the neighbouring tile has not started to move yet.
      const socket=H-y+mount.part.position.y-mount.rest.y-.055;
      cap.position.y=socket+.027;
      lamp.position.y=.34*release+.24*rise;
      const end=lamp.position.y+collar;
      cable.position.y=(socket+end)/2;
      cable.scale.y=socket-end;
      for(const [rib,h] of ribs)rib.position.y=h*(1+.18*release);
      if(diffuser)diffuser.position.y=-.012-.064*release;
      return y+lamp.position.y;
    };
    if(k===1){
      egg(lamp,paperLight(true),0,0,0,.34,.317,.34);
      for(let j=-8;j<=8;j++){
        const r=.34*Math.sqrt(1-(j/9)**2);
        const rib=mesh(lamp,new T.TorusGeometry(r+.006,.0017,6,48),oak,0,j*.0352,0);
        rib.rotation.x=pi/2;
        ribs.push([rib,rib.position.y]);
      }
    }else if(k===4){
      // Follow the exterior from the rolled lip upwards, then return
      // down the inside. The underside stays closed as the glass unseats.
      const turn=(material,points)=>mesh(lamp,new T.LatheGeometry(
        points.map(([r,h])=>new T.Vector2(r,h)),96),material,0,0,0);
      turn(iron,[
        [.284,0],[.286,-.004],[.3,-.004],[.306,0],[.306,.006],
        [.301,.012],[.296,.029],[.287,.049],[.273,.068],[.254,.086],
        [.23,.104],[.2,.12],[.164,.134],[.123,.146],[.089,.155],
        [.081,.162],[.076,.17],[.071,.25],[.067,.258],[.06,.26],[0,.26],
        [0,.145],[.078,.145],[.155,.124],[.213,.099],[.254,.065],
        [.276,.034],[.284,.012],[.284,0]
      ]);
      const trim=mesh(lamp,new T.TorusGeometry(.076,.003,10,96),bronze,0,.175,0);
      trim.rotation.x=pi/2;
      // The glass shoulder fits through the 284 mm opening at every pose.
      diffuser=turn(bulb,[
        [0,-.049],[.09,-.045],[.18,-.033],[.245,-.017],
        [.274,-.006],[.281,.002],[.283,.012],[.283,.022],[0,.022]
      ]);
    }else{
      const m=k===3?clay:k===6?bronze:porcelain;
      const profile=[[.002,.148],[.043,.148],[.049,.115],[.162,.092],[.302,.034],[.341,0],[.34,-.009],[.31,-.015]];
      lathe(lamp,m,0,0,0,profile);
      diffuser=egg(lamp,bulb,0,-.012,0,.296,.067,.296);
      if(k===3)cyl(lamp,clay,0,.077,0,.174,.028);
      if(k===6)for(const r of [.215,.318]){
        const ring=mesh(lamp,new T.TorusGeometry(r,.009,8,64),light,0,0,0);
        ring.rotation.x=pi/2;
        ribs.push([ring,r<.3?-.131:-.04]);
      }
    }
  }
  for(let k=0;k<rooms.length;k++){
    room=rooms[k];
    if(k!==2&&k!==5)pendant(k);
    if([0,3,4,5,6].includes(k))bookcase(3.015,1.27,k===0?oak:k===6?ebony:walnut,k);
    if(k===0){
      artwork(k,.018,1.576,1.996,1.237);
      flutes(2.055,.635,oak);
    }else if(k===1){
      const screen=fitted(2.8,H/2,Z+.07,.11);
      screen.userData.storage=true;
      box(screen,paperLight(false),0,0,0,2.0,H,.046);
      for(let i=-3;i<=3;i++)box(screen,walnut,i*.326,0,.047,.029,H,.046);
      for(let i=-2;i<=2;i++)box(screen,oak,0,i*.48,.044,1.99,.028,.042);
      flutes(-1.865,.53,oak);
      artwork(k,-.146,1.546,1.816,1.134);
      const ledge=fitted(-.04,.891,Z+.136,.074);
      box(ledge,oak,0,0,0,2.33,.036,.196);
    }else if(k===2){
      flutes(2.81,1.96,oak);
      const track=fitted(.56,2.02,Z+.104);
      box(track,iron,0,0,0,2.22,.04,.07);
      box(track,bulb,0,-.021,0,2.17,.01,.049);
      const clock=fitted(-1.164,1.78,Z+.072,.04);
      cyl(clock,iron,0,0,0,.281,.047).rotation.x=pi/2;
      cyl(clock,porcelain,0,0,.026,.267,.012).rotation.x=pi/2;
      const dial=texture(768,768,g=>{
        g.translate(384,384);
        const shade=g.createRadialGradient(0,0,248,0,0,384);
        shade.addColorStop(0,'#faf2df');shade.addColorStop(.88,'#ede4cf');shade.addColorStop(1,'#ad9981');
        g.fillStyle=shade;g.fillRect(-384,-384,768,768);
        g.fillStyle='#23251f';g.textAlign='center';g.textBaseline='middle';g.font='500 51px Arial';
        for(let i=0;i<60;i++){
          const a=i*pi/30;
          g.save();g.rotate(a);
          g.fillRect(i%5?-2:-5,-353,i%5?4:10,i%5?16:36);
          g.restore();
          if(i%5===0)g.fillText(String(i/5||12),275*Math.sin(a),-275*Math.cos(a));
        }
        g.font='18px Arial';g.fillText('Q U A R T Z',0,140);
      });
      mesh(clock,new T.CircleGeometry(.265,96),new T.MeshStandardMaterial({map:dial}),0,0,.033);
      mesh(clock,new T.TorusGeometry(.269,.006,8,96),bronze,0,0,.034);
      stick(clock,iron,[-.017,-.018,.045],[.146,.161,.045],.006);
      stick(clock,iron,[.024,-.013,.041],[-.132,.073,.041],.01);
      stick(clock,clay,[-.047,.05,.052],[.156,-.17,.052],.003);
      cyl(clock,bronze,0,0,.054,.019,.02).rotation.x=pi/2;
      const glass=new T.MeshPhysicalMaterial({color:0xcfeaff,roughness:.1,transparent:true,opacity:.07,depthWrite:false});
      mesh(clock,new T.CircleGeometry(.265,64),glass,0,0,.066).castShadow=false;
      // Lift the bezel and the hands away from the dial in depth order.
      clock.children.slice(3).forEach((piece,j)=>separate(piece,.035*j,.064+.051*j,.01*(5-j)));
    }else if(k===3){
      artwork(k,-.223,1.68,2.53,1.19);
      flutes(2.15,.44,walnut);
    }else if(k===4){
      artwork(k,-.084,1.59,2.08,1.31);
      for(const x of [-1.877,1.99]){
        const beam=fitted(x,(H-.164)/2,Z+.093,.133);
        box(beam,iron,0,0,0,.129,H-.164,.176);
        for(let j=0;j<8;j++)cyl(beam,bronze,0,j*.322-1.09,.099,.012,.024).rotation.x=pi/2;
      }
      const beam=fitted(.14,H-.082,Z+.084,.08);
      box(beam,iron,0,0,0,4.46,.164,.164);
    }else if(k===5){
      artwork(k,.082,1.62,2.083,1.298);
      const trim=surface('plaster',0x8e987b);
      for(const x of [-1.57,1.756]){
        const panel=fitted(x,1.501,Z+.045,.089);
        frame(panel,trim,0,0,0,.884,1.744,.048);
        frame(panel,trim,0,0,.01,.735,1.611,.015);
        for(const side of [-1,1]){
          stick(panel,bronze,[0,-.014,.025],[side*.103,.053,.169],.013);
          mesh(panel,new T.CylinderGeometry(.056,.091,.132,28),bulb,side*.103,.119,.169);
        }
      }
      const trimRail=fitted(0,.576,Z+.042,.078);
      box(trimRail,trim,.04,0,0,4.22,.041,.069);
      const cornice=fitted(.1,2.511,Z+.056,.078);
      for(let j=0;j<3;j++)box(cornice,porcelain,0,-j*.036,j*.011,4.4,.036,.108-j*.029);
    }else{
      flutes(-1.701,.82,walnut);flutes(1.97,.806,walnut);
      const slabWall=fitted(.134,1.379,Z+.08,.072);
      slab(slabWall,stone,0,0,0,2.83,1.99,.088,2.82);
      frame(slabWall,bronze,0,0,.045,2.83,1.99,.019);
      mesh(slabWall,new T.TorusGeometry(.564,.019,12,96),light,-.031,.107,.113);
      cyl(slabWall,ebony,-.031,.107,.104,.535,.048).rotation.x=pi/2;
      for(let j=0;j<10;j++)box(slabWall,bronze,-.39+j*.079,.107,.135,.008,.59+.241*Math.sin(j*.4),.012);
    }
  }

  const key=new T.PointLight(0xffcc89,1.2,3.1,2);
  const cove=new T.PointLight(0xffc083,1,2.9,2);
  root.add(key,cove);
  cove.position.set(2.96,1.912,.664);
  const photograph=createPhotography({T,renderer,scene:root,cam,hemi,sun,glow,wash,key,cove});
  for(const set of rooms){
    set.animateDetails=detailMotion(T,set.node);
    for(const {unit,boards} of set.units){
      const plane=new T.Plane(new V(0,1,0),H+1);
      unit.userData.joint=plane;
      sectionMaterials(unit,plane);
      if(!unit.userData.panelling)continue;
      // Keep the LED under its shelf and stagger the fluted wall battens.
      for(const board of unit.children){
        if(unit.userData.storage&&unit.children.some(o=>o.userData.shelf)){
          if(!board.userData.shelf)continue;
        }else if(!board.isMesh||board.position.z<=0)continue;
        const rest=board.position.clone();
        const wave=Math.sin(rest.x*6+Math.round(rest.y*2)*1.21);
        boards.push({board,rest,wave});
      }
    }
  }
  const rugTones=[0xf4e8d5,0xe9c89c,0xc5c7c6,0xf4cd91,0x70716d,0xe5cfaa,0xbca995].map(c=>new C(c));
  // Blend all three surface maps together while a wall panel is detached.
  const wallMats=wallStyles.slice(0,-1).map((m,i)=>{
    const next=wallStyles[i+1], blend={value:0};
    const material=m.clone();
    material.onBeforeCompile=shader=>{
      m.onBeforeCompile(shader);
      Object.assign(shader.uniforms,{amount:blend,nextMap:{value:next.map},nextNormal:{value:next.normalMap},
        nextRough:{value:next.roughnessMap},tint:{value:next.color}});
      shader.fragmentShader='uniform float amount; uniform sampler2D nextMap,nextNormal,nextRough; uniform vec3 tint;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`diffuseColor.rgb=mix(diffuse*texture2D(map,vMapUv).rgb,tint*texture2D(nextMap,vMapUv).rgb,amount);`)
        .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )','mix(texture2D(normalMap,vNormalMapUv),texture2D(nextNormal,vNormalMapUv),amount)'))
        .replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness*mix(texture2D(roughnessMap,vRoughnessMapUv).g,texture2D(nextRough,vRoughnessMapUv).g,amount);`);
    };
    return {material,blend};
  });
  let requested=false;
  return (index,t)=>{
    if(!requested&&(index>0||t>0)){
      requested=true;
      finishes.loadBrick().then(()=>window.dispatchEvent(new Event('finish-ready'))).catch(()=>{requested=false});
    }
    const mix=s(t,.366,.634);
    const active=wallMats[index];
    let lightY=2.1;
    const spreadTime=Math.min(t,1-t);
    active.blend.value=mix;
    for(const wall of walls)wall.material=active.material;
    updateWindow(index,t,mix);
    for(const {part,rest,axis,amount,start,peak} of motion){
      // Neighbouring panels reverse at slightly different times.
      const travel=t<peak?s(t,start,peak):1-s(t,peak,1-start);
      part.position.copy(rest);
      if(part===rug){
        windRug(travel);
      }else if(axis==='z'){
        // Release perpendicular to the wall into the service cavity.
        // The fixed rails begin 240 mm behind the face.
        part.position.z-=amount*.96*travel;
        // Alternate columns clear the neighbouring clips before sliding.
        const open=s(spreadTime,.372,.49);
        part.position.y+=(rest.y-H/2)*.078*open;
        if(amount>.15)part.position.x-=.046*s(spreadTime,.448,.5);
      }else if(axis==='y' && (rest.y<0||rest.y>H)){
        const floor=rest.y<0;
        part.position.y+=amount*(floor?.82:-1)*travel;
        // Open parallel joints only after the panels have unseated.
        // A common pitch prevents one row overtaking its neighbour.
        const spread=s(spreadTime,floor?.36:.39,.493);
        part.position.z+=(rest.z-Z)*(floor?.044:.034)*spread;
      }else{
        part.position[axis]+=amount*travel;
      }
    }
    carpet.color.copy(rugTones[index]).lerp(rugTones[index+1],mix);
    for(const [k,{node,units}] of rooms.entries()){
      const distance=Math.abs(k-index-t);
      node.visible=k===index||k===index+1;
      if(!node.visible)continue;
      rooms[k].animateDetails(distance);
      for(const {unit,z,delay,boards} of units){
        const start=.176+delay*.58,finish=.464+delay*.23;
        const release=s(distance,start,start+.136);
        const rise=s(distance,.245+delay*.51,finish);
        const joint=unit.userData.joint;
        const sign=k===index?1:-1;
        joint.normal.y=sign;
        if(unit.userData.suspension){
          unit.visible=distance<.58;
          const height=unit.userData.suspension(release,rise);
          unit.position.z=z+mount.part.position.z-mount.rest.z;
          // Park the cut below the lowest shade until the cable retracts.
          // Both fixtures share the original seam during the handoff.
          const seam=1.1+.6*s(t,.32,.42)+1.12*s(t,.42,.58);
          joint.constant=-sign*seam;
          if(distance<=.5)lightY=height;
        }else{
          const storage=unit.userData.storage;
          const seam=storage?(H+.8)*s(t,.389,.611)-.4:
            sign>0?(H+.8)*rise-.4:H+.4-(H+.8)*rise;
          joint.constant=-sign*seam;
          unit.visible=distance<(storage?.611:finish);
          unit.position.z=z+(storage?.009:.048)*release;
        }
        for(const {board,rest,wave} of boards){
          board.position.copy(rest);
          board.position.z+=release*(board.userData.shelf?.008+.003*wave:.026+.014*wave);
        }
      }
    }
    const pulse=Math.sin(pi*t)**2;
    cam.position.x=.14*pulse;
    cam.position.z+=.23*pulse;
    cam.rotation.y=.018*pulse;
    contacts?.update();
    photograph(index,t,s(t,.22,.78),1-.101*pulse);
    key.position.set(lampX,lightY-.13,lampZ+mount.part.position.z-mount.rest.z);
  };
}

