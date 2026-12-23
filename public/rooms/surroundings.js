import {sectionMaterials} from './part-links.js';
export function surroundings({T,shell,H,L,Z,moduleAt,box,mesh,group,cyl,lathe,texture,finishes,iron,bronze,walnut,plaster,s}){
  const {sin,cos,PI,pow,abs}=Math, V=T.Vector3,C=T.Color;
  let seed=3603792895;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const mat=(color,roughness=.75)=>new T.MeshStandardMaterial({color,roughness});
  const drapes=[0xfff7ea,0xe8d5b4,0xdce3e5,0xe9b981,0x858687,0x9caa94,0x86766d].map(c=>new C(c));
  const outside=group(shell,0,0,0);
  const valley=new T.PlaneGeometry(13.8,20.7,96,128);
  const p=valley.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=valley.attributes.uv.getX(i),v=valley.attributes.uv.getY(i);
    const rise=pow(1-v,2.4)*(6+.63*sin(u*11+v*14));
    const ratio=1-rise/32;
    p.setXYZ(i,(p.getX(i)-11.47)*ratio,1.54+(p.getY(i)-3.33)*ratio,8.19-32+rise);
  }
  valley.computeVertexNormals();
  const temp=new T.Object3D();
  // Offsets are measured in the original atlas. Leave a margin inside each
  // photograph so filtering never samples the neighbouring skyline.
  const starts=[0,297,598,899,1199,1499,1800,2098];
  // Frame the bell tower, chimney and boats between the mullions.
  const framing=[0,0,0,.162,.152,-.094,0];
  const views=starts.slice(0,-1).map((x,i)=>new T.Vector4((x+5)/2098,
    (starts[i+1]-x-10)/2098,[1.54,1.31,1.43,1.38,1.55,1.3,2.25][i],framing[i]));
  const sceneA={value:views[0]},sceneB={value:views[1]},blend={value:0};
  const panorama=new T.MeshBasicMaterial({map:finishes.outlooks});
  panorama.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{sceneA,sceneB,blend});
    shader.fragmentShader=`
      uniform vec4 sceneA,sceneB;
      uniform float blend;
      vec3 outlook(sampler2D atlas,vec2 uv,vec4 viewData){
        float x=clamp(uv.x+viewData.w,0.,1.);
        return texture2D(atlas,vec2(viewData.x+x*viewData.y,uv.y)).rgb*viewData.z;
      }
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        // Project a portrait crop into the tall glazing. The relief mesh
        // extends beyond the opening for the moving camera.
        vec2 uv=(vMapUv-vec2(.52,.56))*vec2(2.12,1.34)+.5;
        diffuseColor.rgb*=mix(outlook(map,uv,sceneA),outlook(map,uv,sceneB),blend);
      `);
  };
  const landscape=mesh(outside,valley,panorama,0,0,0);
  landscape.castShadow=false;landscape.receiveShadow=false;
  // Double glazing, insulated frame, reveal and narrow brass latch.
  const glass=new T.MeshPhysicalMaterial({color:0xcde2e8,transparent:true,opacity:.078,roughness:.12,depthWrite:false});
  const gasket=mat(0x383733),edge=mat(0x676159,.29);
  for(let i=0;i<6;i++){
    // Release the jambs outwards, away from the end chair and wall panels.
    const bay=moduleAt(L-.048,H/2,Z+(i+.5)*.86,'x',-.085);
    box(bay,glass,-.032,0,0,.012,H,.856).castShadow=false;
    box(bay,iron,0,0,-.43,.082,H,.03);
    box(bay,edge,.042,0,-.43,.005,H,.026);
    for(const a of [-1,1]){
      box(bay,iron,0,a*(H/2-.027),0,.094,.055,.86);
      box(bay,gasket,-.011,0,a*.408,.027,H,.012);
      box(bay,edge,.03,a*(H/2-.061),0,.024,.01,.854);
    }
    if(i===2){
      box(bay,gasket,.051,-.169,-.43,.024,.214,.032);
      box(bay,bronze,.077,-.14,-.43,.049,.032,.021);
      box(bay,bronze,.105,-.198,-.43,.018,.153,.023);
    }
  }
  box(shell,walnut,L-.02,.046,2.42,.216,.065,5.18);
  box(shell,edge,L+.123,H-.023,2.42,.074,.035,5.19);
  // A sheer inner layer plus lined pleats, stitched hems and weighted folds.
  const linen=new T.MeshStandardMaterial({...finishes.linen,side:T.DoubleSide,roughness:.94,normalScale:new T.Vector2(.32,.32)});
  const voile=linen.clone();
  voile.transparent=true;voile.opacity=.46;voile.depthWrite=false;
  for(const [z,w] of [[.19,.66],[3.91,1.03]])for(const sheer of [false,true]){
    const width=w+(sheer?.37:0);
    const cloth=new T.PlaneGeometry(width,H,152,64),p=cloth.attributes.position;
    const tint=[];
    for(let j=0;j<p.count;j++){
      const u=p.getX(j),v=p.getY(j),f=.5-v/H;
      const ripple=u*(sheer?65:43)+.39*sin(v*2.3+u*8)+f*.72*sin(16*u+f*4);
      const hem=abs(u)>width/2-.017||f>.959||f<.041;
      const depth=(sheer?.029:.055)*(sin(ripple)+.25*cos(2*ripple))+.017*f*sin(23*u);
      const pool=pow(f,12);
      p.setXYZ(j,depth+pool*.033*sin(26*u+8*f),v+.013+pool*(.016*sin(31*u)+.011),u*(.9+.31*f)+.012*f*sin(7*v+u));
      const light=(.77+.22*sin(ripple-.22))*(hem?.76:1);
      tint.push(light,light,light);
    }
    cloth.setAttribute('color',new T.Float32BufferAttribute(tint,3));cloth.computeVertexNormals();
    const clothMat=sheer?voile:linen;
    clothMat.vertexColors=true;
    mesh(shell,cloth,clothMat,L+(sheer?.066:.165),H/2-.008,z).castShadow=false;
  }

  const plant=moduleAt(-1.789,.017,.565,'y',.053);
  const vein=texture(256,512,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,w,0);
    for(const [at,color] of [[0,'#878875'],[.46,'#e3e7cb'],[.5,'#faf7ce'],[.52,'#adb3a3'],[1,'#dcdccd']])grad.addColorStop(at,color);
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    g.strokeStyle='#ffffd886';g.lineWidth=1.6;
    for(let i=0;i<23;i++)for(const side of [-1,1]){
      const y=i*23+rand()*12;
      g.beginPath();g.moveTo(128,y);g.quadraticCurveTo(128+side*88,y-23,128+side*132,y-97);g.stroke();
    }
    g.fillStyle='#ffffddc0';g.fillRect(126,0,3,512);
  });
  const soil=mat(0x372418),bark=mat(0x61432c);
  // Height, spread, leaf length, width, branching habit, foliage, pot glaze.
  const varieties=[
    [1.61,.33,.132,.045,11,0x719040,0xeedfc9],
    [1.34,.41,.106,.056,13,0xa24626,0x514031],
    [1.54,.31,.349,.125,7,0x356444,0xd8d9d6],
    [1.53,.35,.272,.151,8,0x577a32,0xbb6337],
    [1.41,.38,.167,.068,12,0x507638,0x50514e],
    [1.67,.32,.139,.071,12,0x627d3e,0xe7d6bc],
    [1.49,.42,.31,.102,7,0x347057,0x38302d]
  ];
  function botanical([height,spread,length,width,stems,color,glaze],k){
    const node=group(plant,0,0,0);
    const pot=plaster.clone();
    pot.color.setHex(glaze);pot.roughness=k===6?.29:.82;
    const rad=[.171,.203,.164,.185,.166,.186,.194][k];
    const lip=rad*(k===1||k===5?.74:1);
    const tall=[.422,.327,.447,.381,.414,.448,.392][k];
    const profile=[[0,0],[rad*.72,0],[rad*.75,.026],[rad*.78,.036],[rad,tall*.64],
      [lip,tall-.026],[lip+.004,tall-.013],[lip,tall],[lip-.014,tall],[lip-.018,tall-.067]];
    const potMesh=lathe(node,pot,0,0,0,profile);potMesh.layers.enable(1);
    cyl(node,k===6||k===5?bronze:pot,0,.024,0,rad*.79,.018);
    cyl(node,soil,0,tall-.036,0,lip-.01,.01);
    if(k===1||k===3||k===5)for(let j=0;j<7;j++)
      cyl(node,pot,0,.051+.019*j,0,rad*(.821+.029*j),.009);
    const leafGeo=new T.PlaneGeometry(1,1,10,16),pos=leafGeo.attributes.position;
    for(let j=0;j<pos.count;j++){
      const t=pos.getY(j)+.5,a=pos.getX(j);
      const edge=pow(Math.max(0,sin(t*PI)),k===3?.47:.73);
      pos.setXYZ(j,a*edge*(1+.052*sin(t*36)),t,.14*sin(t*PI)-.16*t*t+.16*abs(a)*edge);
    }
    leafGeo.computeVertexNormals();
    const leafMat=new T.MeshStandardMaterial({map:vein,bumpMap:vein,bumpScale:.0004,side:T.DoubleSide,
      color,roughness:.51,emissive:color,emissiveIntensity:.093});
    const count=length>.2?7:27;
    const foliage=new T.InstancedMesh(leafGeo,leafMat,stems*count);
    const branches=new T.InstancedMesh(new T.CylinderGeometry(.64,1,1,7),bark,stems*8);
    const up=new V(0,1,0);
    for(let i=0;i<stems;i++){
      const angle=2.4*i,reach=spread*(.37+rand()*.63);
      const tip=(height-.127)*(1-.31*i/stems)+rand()*.068;
      const curve=new T.CatmullRomCurve3([new V(.018*sin(angle),tall-.06,.018*cos(angle)),
        new V(.042*sin(angle),tall+(tip-tall)*.34,.041*cos(angle)),
        new V(reach*.55*sin(angle+.24),tip*.83,reach*.53*cos(angle)),
        new V(reach*sin(angle),tip,reach*cos(angle))]);
      for(let j=0;j<8;j++){
        const a=curve.getPoint(j/8),b=curve.getPoint((j+1)/8);
        temp.position.lerpVectors(a,b,.5);
        temp.scale.set(.009-.0008*j,a.distanceTo(b)*1.07,.009-.0008*j);
        temp.quaternion.setFromUnitVectors(up,b.sub(a).normalize());temp.updateMatrix();
        branches.setMatrixAt(i*8+j,temp.matrix);
      }
      for(let j=0;j<count;j++){
        const u=.32+.68*(j+1)/count,theta=angle+j*2.396;
        const size=.64+rand()*.52;
        temp.position.copy(curve.getPoint(u));
        temp.rotation.set(.69+rand()*.99-.32*u,theta,.21*sin(j),'YXZ');
        temp.scale.set(width*size,length*size,length*size);
        temp.updateMatrix();
        foliage.setMatrixAt(i*count+j,temp.matrix);
        foliage.setColorAt(i*count+j,new C().setScalar(.53+rand()*.54+u*.41));
      }
    }
    branches.castShadow=true;foliage.castShadow=true;foliage.receiveShadow=true;
    node.add(branches,foliage);
    const cut=new T.Plane(new V(0,1,0),2);
    sectionMaterials(node,cut);
    return {node,foliage,cut};
  }
  const plants=varieties.map(botanical);
  function trailingPlant(parent,x,y,pot){
    const planter=group(parent,x,y,.074);
    lathe(planter,pot,0,0,0,[[0,0],[.067,0],[.083,.098],[.086,.104],[.086,.119],[.075,.119],[.074,.09]]);
    cyl(planter,soil,0,.106,0,.075,.008);
    const leaves=new T.InstancedMesh(plants[3].foliage.geometry,plants[5].foliage.material,48);
    for(let i=0;i<4;i++){
      const dx=(i-1.5)*.051,drop=[.16,.06,.235,.115][i];
      const vine=new T.CatmullRomCurve3([new V(dx*.5,.106,0),new V(dx,.18,.06),
        new V(dx*1.4,.096,.14),new V(dx*1.6,-drop,.157)]);
      mesh(planter,new T.TubeGeometry(vine,16,.002,4,false),bark,0,0,0);
      for(let j=0;j<12;j++){
        const u=(j+.5)/12;
        temp.position.copy(vine.getPoint(u));
        temp.rotation.set(.43+u*.51,.28*sin(i+j),(j%2?1:-1)*(.65+u*2.1),'ZXY');
        temp.scale.set(.052,.082,.064).multiplyScalar(1.24-.56*u);
        temp.updateMatrix();leaves.setMatrixAt(i*12+j,temp.matrix);
        leaves.setColorAt(i*12+j,new C().setScalar(.96+.44*cos(i*4+j)));
      }
    }
    leaves.castShadow=true;planter.add(leaves);return planter;
  }
  function updateWindow(index,t,mix){
    const night=index===5?mix:0;
    const interpolate=(dest,palette)=>dest.copy(palette[index]).lerp(palette[index+1],mix);
    sceneA.value=views[index];sceneB.value=views[index+1];blend.value=mix;
    interpolate(linen.color,drapes);
    linen.emissive.copy(linen.color).multiplyScalar(.15-.134*night);
    voile.emissive.setRGB(.45,.412,.34).multiplyScalar(1-night*.94);
    plants.forEach(({node,cut},k)=>{
      node.visible=k===index||k===index+1;
      if(node.visible){
        const sign=k===index?1:-1;
        cut.normal.y=sign;
        cut.constant=-sign*(2.1*mix-.06);
      }
    });
  }
  return {updateWindow,trailingPlant};
}
