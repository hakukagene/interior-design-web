// All presets are sampled at the existing scroll position. No independent clock.
const looks=[
  // daylight, ceiling bounce, sky colour, sun colour, pendant, shelves, accent, exposure
  [2.34,1.08,0xe7f2ff,0xffedcf,.34,.74,.17,1.15],
  [1.69,.88,0xffefdd,0xffd39b,.76,.39,.39,1.18],
  [2.12,1.16,0xe3efff,0xfff8eb,.12,.27,.13,1.18],
  [1.91,.93,0xfff3ed,0xffd4a7,.68,.65,.25,1.12],
  [1.56,.72,0xdce9ff,0xffebd7,.92,.48,.24,1.11],
  [1.68,.96,0xf7f4ff,0xffedc6,.18,.77,.76,1.18],
  [.32,.36,0x96b5ff,0xb1c7ff,1.23,1.36,1.43,1.09]
];

// Bright window panes, dark mullions and a ceiling bounce card reflected in
// polished surfaces. Store radiance in linear space, without clipping to white.
function studio(T){
  const w=512,h=256,data=new Float32Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,j=(y*w+x)*4;
    const sky=v>.69,ground=v<.37;
    let energy=ground?.092:sky?.31:.135;
    let blue=ground?.59:.89;
    if((u<.171||u>.942)&&v>.369&&v<.727&&Math.abs(Math.sin(u*84))>.12){
      energy=3.9+4.4*(v-.4);blue=1.12;
    }
    if(u>.48&&u<.74&&v>.592&&v<.618){energy=2.4;blue=.43}
    data.set([energy,energy*(blue>.95?1.035:.91),energy*blue,1],j);
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  map.mapping=T.EquirectangularReflectionMapping;
  map.needsUpdate=true;
  return map;
}

export function createPhotography({T,renderer,scene,cam,hemi,sun,glow,wash,key,cove}){
  const ready=renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  if(ready)scene.environment=studio(T);
  const presets=looks.map(([direct,fill,sky,source,pendant,shelf,accent,exposure])=>({
    direct,fill,sky:new T.Color(sky),source:new T.Color(source),pendant,shelf,accent,exposure
  }));
  sun.position.set(-6.1,3.56,4.28);
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.0035;
  sun.shadow.bias=-.00013;
  sun.shadow.radius=3.2;
  hemi.groundColor.setHex(0xb5a395);
  const accent=new T.PointLight(0xffc27c,0,2.35,2);
  scene.add(accent);
  const fixtures=[key,cove,glow,wash,accent];
  const post=ready?photographicPass(T,renderer,scene,cam):null;
  return (index,t,blend,power)=>{
    const a=presets[index],b=presets[index+1];
    const light=k=>T.MathUtils.lerp(a[k],b[k],blend)*power;
    const pulse=1-.76*Math.sin(Math.PI*t)**2;
    hemi.color.lerpColors(a.sky,b.sky,blend);
    hemi.intensity=light('fill');
    sun.color.lerpColors(a.source,b.source,blend);
    sun.intensity=light('direct');
    const sconce=(index===5?1-blend:index===4?blend:0);
    key.position.set(1.23,1.39,1.54);
    cove.position.set(2.98,1.84,.54);
    glow.position.set(1.17+sconce*.57,1.57,.41);
    wash.position.set(-1.16-sconce*.41,1.58,.48);
    accent.position.set(.19,2.19,.38);
    const values=[light('pendant'),light('shelf'),light('accent'),light('accent')*.89,
      .11+.47*(index===2?1-blend:index===1?blend:0)+.48*(index===5?blend:0)];
    fixtures.forEach((lamp,j)=>{lamp.intensity=values[j]*pulse});
    if(post)post(T.MathUtils.lerp(a.exposure,b.exposure,blend));
    else renderer.render(scene,cam);
  };
}

// Measure the nearest surface above each point on the floor. Contacts follow
// the exact animated pose, including individual casters and splayed legs.
export function createFloorContacts(T,renderer,scene){
  if(!renderer.capabilities.isWebGL2)return null;
  const camera=new T.OrthographicCamera(-3.5,3.5,2.5,-2.5,.12,1.12);
  camera.position.set(.5,-.12,2);
  camera.up.set(0,0,1);
  camera.lookAt(.5,0,2);
  camera.layers.set(1);
  const target=new T.WebGLRenderTarget(896,640,{depthTexture:new T.DepthTexture(896,640)});
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  return {
    texture:target.depthTexture,
    update(){
      const previous=scene.overrideMaterial;
      scene.overrideMaterial=depth;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial=previous;
    }
  };
}

// Resolve the scene once in HDR, then estimate short-range occlusion from
// view-space depth. Filtering is depth-aware to prevent outlines on silhouettes.
function photographicPass(T,renderer,scene,cam){
  const size=new T.Vector2();
  const hdr=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    samples:Math.min(4,renderer.capabilities.maxSamples)
  });
  const ao=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType});
  const quad=new T.PlaneGeometry(2,2),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={
    zMap:{value:hdr.depthTexture},rgbMap:{value:hdr.texture},aoMap:{value:ao.texture},
    pixel:{value:new T.Vector2()},exposure:{value:1},inverseProjection:{value:cam.projectionMatrixInverse}
  };
  const common=`
    varying vec2 coord;
    uniform sampler2D zMap,rgbMap,aoMap;
    uniform mat4 inverseProjection;
    uniform vec2 pixel;
    uniform float exposure;
    float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    vec3 pointAt(vec2 uv){
      vec4 q=inverseProjection*vec4(uv*2.-1.,texture2D(zMap,uv).r*2.-1.,1.);
      return q.xyz/q.w;
    }
  `;
  function pass(fragmentShader){
    const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:common+fragmentShader});
    const screen=new T.Mesh(quad,material);screen.frustumCulled=false;
    return screen;
  }
  const occlusion=pass(`
    void main(){
      vec3 p=pointAt(coord);
      vec3 dx=pointAt(coord+vec2(pixel.x,0))-p;
      vec3 dy=pointAt(coord+vec2(0,pixel.y))-p;
      vec3 lx=p-pointAt(coord-vec2(pixel.x,0));
      vec3 ly=p-pointAt(coord-vec2(0,pixel.y));
      vec3 n=normalize(cross(abs(dx.z)<abs(lx.z)?dx:lx,abs(dy.z)<abs(ly.z)?dy:ly));
      float angle=6.28318*noise(gl_FragCoord.xy);
      vec2 dir=vec2(cos(angle),sin(angle));
      float sum=0.;
      for(int i=0;i<16;i++){
        float r=.024+.40*pow((float(i)+.5)/16.,1.65);
        vec2 uv=coord+dir*vec2(pixel.x/pixel.y,1.)*r*1.88/max(1.,-p.z);
        vec3 v=pointAt(uv)-p;
        float d=max(length(v),.0005);
        sum+=max(0.,dot(n,v)/d-.065-.002/d)*(1.-smoothstep(.04,.49,d));
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      }
      gl_FragColor=vec4(exp(-sum*.228),-p.z,0.,1.);
    }`);
  const finish=pass(`
    void main(){
      vec3 p=pointAt(coord);
      float weight=.0001,contact=.0001;
      vec3 radiance=texture2D(rgbMap,coord).rgb;
      vec3 halo=vec3(0.);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 tap=vec2(float(i),float(j));
        vec2 sampleAO=texture2D(aoMap,coord+tap*pixel*2.).rg;
        float w=exp(-abs(sampleAO.g+p.z)*24.-dot(tap,tap)*.34);
        contact+=w*sampleAO.r;
        weight+=w;
        halo+=max(texture2D(rgbMap,coord+tap*.007).rgb-vec3(1.12),vec3(0.));
      }
      float farField=smoothstep(9.,13.,-p.z);
      if(farField>0.){
        vec2 stepUV=1.03*pixel;
        vec3 distant=radiance*2.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          distant+=texture2D(rgbMap,coord+stepUV*vec2(float(i),float(j))).rgb;
        }
        radiance=mix(radiance,distant/11.,farField);
      }
      float ambient=mix(contact/weight,1.,farField);
      vec3 c=exposure*(radiance*ambient+min(halo*.009,vec3(.092)));
      vec2 lens=coord-.5;
      c*=1.-.43*dot(lens,lens);
      // Soft photographic shoulder with hue-preserving highlight roll-off.
      c=max(vec3(0.),c-.011);
      float peak=max(max(c.r,c.g),c.b);
      if(peak>.56){
        float outPeak=1.-.1936/(peak-.12);
        c*=outPeak/peak;
        c=mix(c,vec3(outPeak),1.-1./(1.+.14*(peak-outPeak)));
      }
      c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.045);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(noise(gl_FragCoord.xy)-.5)*.009;
    }`);
  return exposure=>{
    renderer.getDrawingBufferSize(size);
    hdr.setSize(size.x,size.y);
    ao.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2));
    uniforms.pixel.value.set(1/size.x,1/size.y);
    uniforms.exposure.value=exposure;
    renderer.setRenderTarget(hdr);renderer.render(scene,cam);
    renderer.setRenderTarget(ao);renderer.render(occlusion,camera);
    renderer.setRenderTarget(null);renderer.render(finish,camera);
  };
}
