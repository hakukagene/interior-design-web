// One continuous bevelled surface spans the change from a circular coffee
// table to a desk or a conference table. The perimeter rings use the same
// vertex order on both ends, including the underside and the rolled edge.
export function tableSurface(T,root,wood,stone,s){
  // width, depth, thickness, yaw, roundness, colour, stone finish
  const profiles=[
    [1.354,.822,.064,0,1,0xf2deca,1],
    [1.52,.74,.098,.04,0,0xffedd0,0],
    [2.93,.97,.074,-.07,0,0xf2f1eb,0],
    [1.704,.856,.077,-.183,1,0xb38768,0],
    [3.32,1.09,.124,.061,0,0xffedd0,0],
    [3.302,1.281,.102,0,0,0xb38768,0],
    [1.146,1.146,.086,0,1,0xfff7ef,1]
  ];
  const n=96,rings=[[.018,1],[.01,1],[.003,.93],[0,.73],[0,-.73],[.003,-.93],[.01,-1],[.018,-1]];
  const geometry=new T.BufferGeometry(),indices=[],count=n*rings.length+2;
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  const uv=new T.BufferAttribute(new Float32Array(count*2),2);
  geometry.setAttribute('position',pos);geometry.setAttribute('uv',uv);
  for(let i=0;i<n;i++){
    const next=(i+1)%n,last=n*(rings.length-1);
    indices.push(count-2,next,i,count-1,last+i,last+next);
    for(let j=0;j<rings.length-1;j++){
      const a=j*n+i,b=j*n+next;
      indices.push(a,b,a+n,b,b+n,a+n);
    }
  }
  geometry.setIndex(indices);
  const shape=profiles.map(([w,d,h,yaw,round,color,marble],index)=>{
    const points=[];
    for(const [inset,y] of rings)for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,x=Math.cos(a),z=Math.sin(a);
      const radius=round?1:1/Math.max(Math.abs(x),Math.abs(z));
      points.push(new T.Vector3(x*radius*(w/2-inset),y*h/2,z*radius*(d/2-inset)));
    }
    points.push(new T.Vector3(0,h/2,0),new T.Vector3(0,-h/2,0));
    return {points,yaw,color:new T.Color(color),marble,grain:index===2?0:1};
  });
  const cut=new T.Plane(),rock={value:0},grain={value:1};
  const material=new T.MeshStandardMaterial({map:wood,roughness:.4,clippingPlanes:[cut],clipShadows:true});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{rock,grain,stoneMap:{value:stone}});
    shader.fragmentShader='uniform float rock,grain;uniform sampler2D stoneMap;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 timber=mix(vec3(1.),texture2D(map,vMapUv).rgb,grain);
        diffuseColor.rgb*=mix(timber,texture2D(stoneMap,vMapUv).rgb,rock);`);
  };
  const panel=new T.Mesh(geometry,material);
  panel.castShadow=panel.receiveShadow=true;panel.frustumCulled=false;panel.layers.enable(1);
  root.add(panel);
  const vertex=new T.Vector3();
  return (index,t,point,normal,a,b)=>{
    const inlay=s(t,.292,.365),outlay=s(t,.635,.708);
    panel.visible=inlay>0&&outlay<1;
    if(!panel.visible)return;
    const f=s(t,.325,.675),start=shape[index],end=shape[index+1];
    for(let j=0;j<count;j++){
      vertex.lerpVectors(start.points[j],end.points[j],f);
      pos.setXYZ(j,vertex.x,vertex.y,vertex.z);uv.setXY(j,.5+vertex.x*.63,.5+vertex.z*.63);
    }
    pos.needsUpdate=uv.needsUpdate=true;geometry.computeVertexNormals();
    panel.position.copy(point);
    panel.rotation.y=T.MathUtils.lerp(start.yaw,end.yaw,f);
    material.color.lerpColors(start.color,end.color,f);
    rock.value=T.MathUtils.lerp(start.marble,end.marble,f);
    grain.value=T.MathUtils.lerp(start.grain,end.grain,f);
    if(inlay===1&&outlay===0){
      a.object.visible=b.object.visible=false;
      cut.constant=100;
      return;
    }
    const enter=t<.5,part=enter?a:b;
    const seam=enter?inlay:outlay;
    const edge=normal.dot(point)+(2*seam-1)*part.radius;
    cut.normal.copy(normal).multiplyScalar(enter?-1:1);
    cut.constant=enter?edge:-edge;
    part.object.visible=enter?inlay<1:outlay>0;
    part.cut.normal.copy(cut.normal).negate();part.cut.constant=-cut.constant;
  };
}
