import {separate} from './detail-motion.js';
export function accessories({T,mesh,group,box,cyl,egg,stick,texture,black,silver,white,gold,walnut,ink}){
  const pi=Math.PI;
  const finish=(color,roughness=.5,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const graphite=finish(0x303436,.42,.22),paper=finish(0xf6ead3,.91);
  const grain=texture(256,256,(g,w,h)=>{
    for(let i=0;i<h;i++){
      g.fillStyle='hsl(37 18% '+(83+13*Math.cos(i*7.51))+'%)';g.fillRect(0,i,w,1);
    }
    for(let i=0;i<2100;i++){
      g.fillStyle=i%3?'#694a3455':'#fff9';g.fillRect(i*87%251,i*i*73%253,1,1);
    }
  });
  paper.map=grain;
  function glaze(color){
    return new T.MeshPhysicalMaterial({color,map:grain,bumpMap:grain,bumpScale:.0006,
      roughness:.36,clearcoat:.32,clearcoatRoughness:.22});
  }
  const cream=glaze(0xfff4df),celadon=glaze(0x87b3a5);
  function turn(p,m,points,x=0,y=0,z=0){
    const path=new T.SplineCurve(points.map(a=>new T.Vector2(...a)));
    const o=mesh(p,new T.LatheGeometry(path.getPoints(64),56),m,x,y,z);
    return o;
  }
  function rim(p,m,y,r,t=.002){
    const ring=mesh(p,new T.TorusGeometry(r,t,8,56),m,0,y,0);
    ring.rotation.x=pi/2;return ring;
  }
  function cable(p,m,points,r){
    const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
    return mesh(p,new T.TubeGeometry(path,24,r,8),m,0,0,0);
  }
  function volume(p,m,w,h,d){
    box(p,paper,0,0,0,w*.968,h*.8,d*.945);
    for(const a of [-1,1])separate(box(p,m,0,a*h*.45,0,w,h*.1,d),a*.029,0,.041);
    box(p,m,0,0,-d*.48,w,h,.04*d);
    for(let j=0;j<3;j++)box(p,graphite,0,(j-1)*h*.2,d*.474,w*.96,.00045,.0006);
    separate(box(p,gold,-w*.34,h*.51,0,w*.009,.001,d*.96),.038,0,.041);
  }
  function cup(parent,x,z,large){
    const p=group(parent,x,0,z),m=large?cream:celadon;
    p.scale.setScalar(large?1.16:.92);
    turn(p,m,[[0,0],[.035,0],[.039,.006],[.04,.013],[.052,.033],[.058,.098],[.056,.103],[.052,.101],[.047,.04],[.03,.018],[0,.018]]);
    cyl(p,finish(large?0x371a0b:0x925d21,.17),0,.087,0,.052,.002);
    rim(p,large?gold:cream,.102,.055,.0016);rim(p,m,.006,.038);
    if(large)cable(p,m,[[.052,.088,0],[.087,.084,0],[.089,.051,0],[.049,.028,0]],.007);
    return p;
  }
  function teaSet(tray,oak){
    const pot=group(tray,-.08,.01,0),m=glaze(0x303331);
    separate(pot,.164,.006,.012);
    turn(pot,m,[[0,0],[.063,0],[.068,.009],[.112,.043],[.123,.103],[.101,.151],[.067,.17],[.067,.18],[.056,.18]]);
    const lid=separate(group(pot,0,0,0),.078,.092,.013);
    turn(lid,m,[[0,.181],[.074,.181],[.073,.189],[.045,.199],[0,.202]]);
    rim(lid,gold,.183,.073);
    egg(lid,oak,0,.212,0,.021,.015,.021);
    const spout=group(pot,-.161,.114,0);spout.rotation.z=.9;
    turn(spout,m,[[.043,-.119],[.036,-.05],[.02,.03],[.024,.1],[.018,.1],[.015,.075]]);
    cyl(spout,black,0,.088,0,.017,.002);
    cable(pot,oak,[[-.102,.14,0],[-.117,.255,0],[0,.308,0],[.117,.255,0],[.102,.14,0]],.009);
    for(const a of [-1,1]){
      cyl(pot,gold,.104*a,.151,0,.014,.025);
      separate(cup(tray,.145,.079*a+.001,false),.19-.082*a,.045*a,.033+.026*a).position.y=.01;
    }
    rim(tray,walnut,.01,.332,.008).scale.y=.59;
  }
  function vase(p,luxury){
    const m=glaze(luxury?0x244543:0xdf703a);
    turn(p,m,[[0,0],[.069,0],[.073,.012],[.072,.023],[.118,.087],[.124,.163],[.106,.209],[.051,.263],[.046,.299],[.048,.332],[.041,.335],[.038,.286]]);
    cyl(p,black,0,.298,0,.04,.003);
    rim(p,gold,.333,.046,.0035);rim(p,gold,.014,.072,.004);
    if(luxury){
      for(let i=0;i<4;i++)rim(p,gold,.292+i*.008,.047);
      const cap=separate(group(p,0,0,0),.139,.024,.018);
      turn(cap,gold,[[0,.333],[.041,.334],[.04,.348],[.021,.363],[.021,.38],[0,.39]]);
      egg(cap,m,0,.392,0,.033,.035,.033);
    }else{
      for(let i=0;i<4;i++)separate(rim(p,cream,.129+i*.009,.125,.0023),.184+i*.04,0,.052-i*.014);
    }
  }
  function input(keys){
    box(keys,silver,0,-.008,0,.52,.018,.18);
    box(keys,graphite,0,.002,0,.513,.008,.172);
    const caps=new T.InstancedMesh(new T.BoxGeometry(),white,90);
    const key=new T.Object3D();let n=0;
    for(let j=0;j<6;j++){
      let left=-.251;
      const widths=j===5?[1.3,1.3,1.3,6.1,1.3,1.3,1.4,1,1,1]:
        [1+j*.25,...Array(14).fill(1),2-j*.25];
      for(const w of widths){
        key.position.set(left+.0147*w,.014-j*.0006,(j-2.5)*.0278);
        key.scale.set(w*.0294-.003,.017-j*.001,.024);
        key.updateMatrix();caps.setMatrixAt(n,key.matrix);
        caps.setColorAt(n++,new T.Color(j===0||w>1&&w<3?0xbabfc0:0xf6f7f2));
        left+=w*.0294;
      }
    }
    caps.userData.looseKeys=true;
    caps.count=n;caps.castShadow=caps.receiveShadow=true;keys.add(caps);
    const mouse=group(keys,.383,-.016,.008);
    separate(mouse,.168,.045,.011);
    cyl(mouse,graphite,0,.006,0,.045,.009,.069);
    const shell=mesh(mouse,new T.SphereGeometry(1,40,24,0,pi*2,0,pi/2),white,0,.009,0,.047,.044,.072);
    separate(shell,.066,0,.024);
    const pos=shell.geometry.attributes.position;
    for(let j=0;j<pos.count;j++)pos.setY(j,pos.getY(j)*(.91+.26*pos.getZ(j)));
    shell.geometry.computeVertexNormals();
    cable(mouse,graphite,[[0,.011,-.072],[0,.032,-.052],[0,.046,-.022],[0,.05,.006]],.0012);
    cyl(mouse,graphite,0,.04,-.028,.012,.011).rotation.z=pi/2;
  }
  function lamp(arm,head,m){
    rim(arm,silver,.009,.114,.003);
    cyl(arm,black,-.062,.039,.033,.019,.011);
    for(const [x,y] of [[0,.045],[.16,.41],[-.16,.65]]){
      cyl(arm,m,x,y,0,.032,.055).rotation.x=pi/2;
      cyl(arm,silver,x,y,.029,.017,.006).rotation.x=pi/2;
      box(arm,black,x,y,.033,.021,.003,.002).rotation.z=.67;
    }
    cable(arm,black,[[0,.034,-.022],[.097,.19,-.018],[.183,.409,-.024],[.055,.524,-.022],[-.159,.65,-.017]],.004);
    rim(head,gold,-.083,.13,.004);
    cyl(head,m,0,.097,0,.043,.034);
    for(let i=0;i<3;i++)rim(head,graphite,.086+i*.008,.044,.003);
    separate(egg(head,new T.MeshBasicMaterial({color:0xfff0d1}),0,-.084,0,.081,.019,.081),-.098,.023,.029);
  }
  function plans(p){
    const drawing=texture(800,550,(g,w,h)=>{
      g.fillStyle='#f2ebda';g.fillRect(0,0,w,h);
      g.strokeStyle='#687a84';
      for(let i=0;i<22;i++){
        g.lineWidth=.45;g.strokeRect(25+i*16,20,1,507);
        g.strokeRect(20,26+i*22,760,1);
      }
      g.strokeStyle='#203748';g.lineWidth=5;
      for(const coords of [[60,60,510,385],[60,60,200,130],[260,60,310,185],[60,190,170,255],[600,60,150,185],[600,290,150,155]])g.strokeRect(...coords);
      g.lineWidth=1;g.strokeRect(20,20,760,510);
      for(let i=0;i<14;i++)g.strokeRect(300+i*15,125,15,108);
      g.font='16px sans-serif';g.fillStyle='#34434d';g.fillText('A–03     /     1 : 100',610,505);
    });
    mesh(p,new T.PlaneGeometry(.8,.549),new T.MeshStandardMaterial({map:drawing}),0,.003,0).rotation.x=-pi/2;
    for(let i=0;i<3;i++){
      const roll=group(p,-.1,.048,-.299-i*.098);roll.rotation.z=pi/2;
      separate(roll,.086+.139*i,-.018*i,.054-i*.021);
      cyl(roll,paper,0,0,0,.047,.943);
      cyl(roll,graphite,0,0,0,.031,.944);
      cyl(roll,walnut,0,0,0,.048,.074);
      for(const a of [-1,1])rim(roll,paper,a*.472,.036,.003);
    }
    const pen=group(p,.129,.013,.16);pen.rotation.z=pi/2;pen.rotation.y=-.26;
    separate(pen,.123,.083,.009);
    cyl(pen,black,0,0,0,.009,.254);cyl(pen,gold,0,.089,0,.01,.021);
    mesh(pen,new T.ConeGeometry(.009,.031,12),silver,0,.142,0);
  }
  function laptop(p,screenMap){
    const alloy=finish(0xa9adb1,.32,.57);
    const lid=group(p,0,.151,.176);lid.rotation.x=.18;
    separate(lid,.17,.068,.014);
    const outline=new T.Shape();
    outline.moveTo(-.22,-.15);outline.lineTo(.22,-.15);
    outline.quadraticCurveTo(.235,-.15,.235,-.135);outline.lineTo(.235,.135);
    outline.quadraticCurveTo(.235,.15,.22,.15);outline.lineTo(-.22,.15);
    outline.quadraticCurveTo(-.235,.15,-.235,.135);outline.lineTo(-.235,-.135);
    outline.quadraticCurveTo(-.235,-.15,-.22,-.15);
    const panel=new T.ExtrudeGeometry(outline,{depth:.008,bevelSize:.003,bevelThickness:.003,bevelSegments:3});
    mesh(lid,panel,alloy,0,0,-.004);
    mesh(p,panel,alloy,0,-.004,0).rotation.x=-pi/2;
    cyl(p,graphite,0,.011,.149,.01,.39).rotation.z=pi/2;
    for(const side of [-1,1])cyl(p,silver,side*.174,.011,.149,.011,.047).rotation.z=pi/2;
    box(p,black,0,.008,.048,.409,.003,.136);
    const keyboard=new T.InstancedMesh(new T.BoxGeometry(.023,.004,.021),graphite,75);
    for(let j=0;j<75;j++)keyboard.setMatrixAt(j,new T.Matrix4().makeTranslation((j%15-7)*.026,.011,.097-Math.floor(j/15)*.025));
    keyboard.userData.looseKeys=true;
    p.add(keyboard);
    box(p,graphite,0,.007,-.082,.166,.001,.092);
    box(p,silver,0,.008,-.082,.162,.001,.088);
    box(lid,black,0,0,-.009,.457,.289,.003);
    mesh(lid,new T.PlaneGeometry(.437,.266),new T.MeshBasicMaterial({map:screenMap}),0,0,-.011).rotation.y=pi;
    for(const a of [-1,1])box(lid,silver,a*.012,0,.008,.012,.044,.002).rotation.z=-.51;
  }
  function notebook(p){
    volume(p,glaze(0x254a41),.31,.022,.232);
    box(p,black,.117,.012,0,.013,.002,.233);
    const pen=separate(group(p,0,0,0),.131,.034,.026);
    cyl(pen,gold,0,.02,.024,.007,.19).rotation.z=pi/2;
    cyl(pen,ink,.055,.02,.024,.008,.079).rotation.z=pi/2;
  }
  return {input,teaSet,vase,lamp,volume,plans,notebook,laptop,cup,cream,rim};
}
