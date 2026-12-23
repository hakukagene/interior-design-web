import {linkFurniture} from './part-links.js';
import {tableSurface} from './table-surface.js';
import {separate,detailMotion} from './detail-motion.js';
import {accessories} from './accessories.js';
import {finishFurniture} from './craft.js';

// Each room has a fixed local coordinate system. Only the two adjacent sets move.
export function createFurniture({
  T, root, renderer, finishes, objects, vase:homeVase, original, group, mesh, box, cyl, egg, stick, pad, mat,
  linen, timber, bouclé, hide, marbleMap, porcelain, ink, gold, shadow, s, texture
}) {
  renderer.localClippingEnabled=true;
  const rooms = Array.from({length:7}, () => ({
    node: group(root,0,0,0), parts:[], shadows:[]
  }));
  const sides = [-1,1], pi = Math.PI;
  const finish = (color,map,rough=.72,metal=0) => mat(color,color,map,rough,metal);
  const oak=finish(0xffedd0,timber), walnut=finish(0xb38768,timber),
    black=finish(0x24282a,null,.4,.45), silver=finish(0xbbbfc2,null,.33,.6),
    white=finish(0xf2f1eb), cream=finish(0xfff3dc,bouclé), clay=finish(0xb56d49,linen),
    moss=finish(0x59634a,linen), teal=finish(0x246263,linen), ochre=finish(0xe8a034,bouclé),
    forest=finish(0x32534a,linen), saddle=finish(0xe8b698,hide), navy=finish(0x223b64,linen),
    marble=finish(0xfff7ef,marbleMap,.29);
  const props=accessories({T,mesh,group,box,cyl,egg,stick,texture,black,silver,white,gold,walnut,ink});
  objects.userData.stillLife=true;
  separate(homeVase,.56,.016,.015);
  const branches=homeVase.children.slice(2);
  const stems=separate(group(homeVase,0,0,0),.134,.015,.01);
  stems.add(...branches);
  homeVase.children[0].material=props.cream;
  props.rim(homeVase,gold,.215,.043,.0018);
  for(let i=0;i<5;i++)props.rim(homeVase,props.cream,.086+i*.006,.097,.0014);
  for(const [i,book] of objects.children.slice(1,3).entries()){
    separate(book,.44+.145*i,.014*i,.038-.025*i);
    book.clear();
    props.volume(book,i?walnut:white,.255,.038,.174);
  }
  const bowl=group(objects,.39,0,.03);
  const dish=objects.children[3];
  dish.position.sub(bowl.position);bowl.add(dish);
  separate(bowl,.48,.054,.026);
  props.rim(bowl,gold,.064,.091);
  for(let i=0;i<3;i++)separate(egg(bowl,i===1?walnut:oak,(i-1)*.035,.042,.018*Math.cos(i*3),.023,.023,.027),.086+i*.031,.014,.02*i);
  let room=rooms[0];
  function contact(x,z,w,d,a=.8) {
    const plane=shadow(x,z,w,d,a);
    room.node.add(plane);
    room.shadows.push([plane,a]);
  }
  function item(x,z,yaw,w,d) {
    const base=group(room.node,x,0,z);
    base.rotation.y=yaw;
    contact(x,z,w,d);
    return base;
  }
  function part(parent,x,y,z,delay=.1) {
    const pivot=group(parent,x,y,z);
    pivot.userData.delay=delay;
    pivot.userData.assemblyUnit=true;
    return pivot;
  }
  for(const object of original){
    room.node.add(object);
    if(object.isMesh && object.material.transparent && !object.material.depthWrite){
      room.shadows.push([object,object.material.opacity]);
    }
  }
  function tabletop(parent,x,y,z){
    const top=part(parent,x,y,z);
    top.userData.role='top';
    return top;
  }
  function legs(parent,w,d,h,r,material,spread=0) {
    const support=group(parent,0,0,0);
    for(const a of sides) for(const b of sides){
      const leg=part(support,a*w,0,b*d,.2);
      stick(leg,material,[a*spread,.025,b*spread],[0,h,0],r);
    }
  }
  function books(parent,y) {
    parent.userData.assemblyUnit=true;
    parent.userData.stillLife=true;
    for(const [i,m] of [ink,white,clay].entries()){
      const book=group(parent,0,y+.023+i*.043,0);
      separate(book,.455+i*.128,.014*i,.044-.021*i);
      book.rotation.y=.16*i;
      props.volume(book,m,.34,.042,.22);
    }
  }
  function lamp(parent,x,y,z,m) {
    const arm=part(parent,x,y,z,.03);
    cyl(arm,m,0,.018,0,.115,.036);
    stick(arm,m,[0,.03,0],[.16,.41,0],.014);
    stick(arm,m,[.16,.41,0],[-.16,.65,0],.014);
    cyl(arm,gold,.16,.41,0,.035,.048).rotation.x=pi/2;
    const head=part(parent,x-.2,y+.59,z,0);
    head.rotation.z=-.56;
    mesh(head,new T.CylinderGeometry(.054,.132,.166,32),m,0,0,0);
    separate(arm,.436,.013,.026);
    separate(head,.601,.065,.006);
    props.lamp(arm,head,m);
    cyl(head,new T.MeshBasicMaterial({color:0xffe7af}),0,-.084,0,.125,.005);
  }

  // Japandi — slatted daybed, timber lounge chair and low tea table.
  room=rooms[1];
  function daybed(x,z,yaw,count,width) {
    const frame=item(x,z,yaw,width+.8,1.65);
    const plinth=group(frame,0,.15,0);
    box(plinth,walnut,0,-.07,0,width-.32,.109,.65);
    box(plinth,oak,0,.026,0,width,.112,.97);
    const rail=group(frame,0,.58,-.4);
    box(rail,oak,0,.22,0,width,.06,.068);
    for(let i=0;i<=count*6;i++)box(rail,oak,(width-.09)*(i/(count*6)-.5),-.08,0,.044,.56,.046);
    for(let i=0;i<count;i++){
      const u=(width-.14)/count, cx=(i-(count-1)/2)*u;
      pad(part(frame,cx,.338,.04),cream,0,0,0,u-.012,.21,.8,.068,true);
      pad(part(frame,cx,.65,-.22,.02),count===1?moss:cream,0,0,0,u-.014,.51,.2,.078,true).rotation.x=-.15;
    }
    for(const a of sides){
      const arm=part(frame,a*(width/2-.034),.53,.03);
      box(arm,oak,0,0,0,.073,.064,.89);
      box(arm,oak,0,-.15,.38,.063,.29,.059);
    }
    return frame;
  }
  const bed=daybed(-.32,1.14,0,3,2.98);
  pad(part(bed,.98,.6,.03,0),clay,0,0,0,.48,.46,.2,.096,true).rotation.z=-.22;
  daybed(1.83,1.94,-.89,1,.92);
  const tea=item(.09,2.56,.04,2.1,1.24);
  for(const a of sides)box(part(tea,a*.49,.155,0,.19),walnut,0,0,0,.12,.26,.59);
  box(tabletop(tea,0,.314,0),oak,0,0,0,1.52,.098,.74);
  const tray=part(tea,.21,.37,0,0);
  cyl(tray,walnut,0,0,0,.34,.02,.205);
  separate(tray,.435,.018,.034);
  props.teaSet(tray,oak);
  books(group(tea,-.43,0,0),.363);

  // Minimal office — cantilever desk, workstation and five-caster task chair.
  room=rooms[2];
  const desk=item(.05,1.38,-.07,3.6,1.72);
  box(tabletop(desk,0,.799,0),white,0,0,0,2.93,.074,.97);
  box(part(desk,1.426,.401,0,.22),white,0,0,0,.078,.756,.97);
  const files=group(desk,-1.08,.39,0);
  for(const side of sides)box(files,ink,side*.292,0,0,.036,.733,.84);
  for(const side of sides)box(files,ink,0,side*.349,0,.548,.035,.84);
  box(files,ink,0,0,-.406,.548,.663,.028);
  for(let i=0;i<3;i++){
    const drawer=part(desk,-1.08,.16+i*.245,.44);
    drawer.userData.pull=.838+.044*i;
    box(drawer,oak,0,0,0,.63,.232,.046);
    box(drawer,walnut,0,-.092,-.391,.524,.016,.731);
    for(const a of sides)box(drawer,oak,a*.254,-.018,-.391,.016,.139,.731);
    box(drawer,oak,0,-.018,-.748,.494,.139,.016);
  }
  const screenMap=texture(768,432,(g,w,h)=>{
    const photo=finishes.wallpaper.image;
    g.drawImage(photo,0,photo.height*.206,photo.width,photo.width*h/w,0,0,w,h);
    const reflection=g.createLinearGradient(0,0,w,h);
    reflection.addColorStop(0,'#e7f7ff60');reflection.addColorStop(.33,'#f7fbff0a');
    reflection.addColorStop(.335,'#1645680c');reflection.addColorStop(1,'#08141e52');
    g.fillStyle=reflection;g.fillRect(0,0,w,h);
    g.fillStyle='#f7faffcc';g.fillRect(0,0,w,15);
    g.font='bold 10px sans-serif';g.fillStyle='#182530';g.fillText('  Studio       File     Edit     View     Window',6,11);
    g.fillText('10:08',w-44,11);
    g.fillStyle='#ffffff70';g.beginPath();g.roundRect(228,384,312,42,11);g.fill();
    for(let i=0;i<10;i++){
      const x=234+30*i;
      g.fillStyle=['#379de3','#f0f6fe','#ebb645','#45a379','#d86550'][i%5];
      g.beginPath();g.roundRect(x,391,26,27,6);g.fill();
      g.strokeStyle=i%5===1?'#67788d':'white';g.lineWidth=2;
      g.beginPath();g.arc(x+13,404,5+i%3,0,Math.PI*2);g.stroke();
    }
  });
  const monitor=part(desk,-.19,.836,-.13,.02);
  box(monitor,silver,0,.015,0,.37,.029,.24);
  const display=group(monitor,0,.54,0);
  display.userData.assemblyUnit=true;
  separate(monitor,.444,.012,.032);
  separate(display,.225,.08,.009);
  separate(box(monitor,silver,0,.194,0,.14,.36,.04),.101,.022,.026);
  box(display,black,0,0,0,1.19,.684,.055);
  mesh(display,new T.PlaneGeometry(1.154,.647),new T.MeshBasicMaterial({map:screenMap}),0,0,.029);
  box(display,silver,0,-.335,.028,1.174,.01,.002);
  cyl(display,new T.MeshBasicMaterial({color:0x90f6ed}),.546,-.335,.031,.003,.002).rotation.x=pi/2;
  box(monitor,black,0,.003,0,.364,.006,.234);
  const keys=part(desk,-.14,.853,.274,0);
  separate(keys,.487,.025,.022);
  props.input(keys);
  lamp(desk,1.06,.836,-.16,black);
  const task=item(.87,2.51,-2.29,1.48,1.31);
  const wheels=group(task,0,0,0);
  for(let k=0;k<5;k++){
    const spoke=part(wheels,0,0,0,.22);spoke.rotation.y=k*2*pi/5;
    stick(spoke,black,[0,.17,0],[.37,.104,0],.025);
    cyl(spoke,black,.37,.071,0,.048,.058).rotation.x=pi/2;
  }
  cyl(wheels,silver,0,.29,0,.039,.36);
  pad(part(task,0,.5,0),teal,0,0,0,.66,.123,.62,.055,true);
  const back=part(task,0,.864,-.315,.03);
  back.rotation.x=-.15;
  pad(back,teal,0,0,0,.62,.745,.117,.057,true);
  box(back,black,0,-.16,-.075,.084,.564,.055);
  box(back,black,0,-.427,.101,.084,.05,.382);
  for(const a of sides){
    const arm=part(task,a*.34,.62,.015);
    box(arm,black,0,-.036,0,.036,.29,.046);
    box(arm,black,0,.11,0,.077,.045,.35);
  }

  // Mid-century lounge — buttoned back, splayed legs and a swivel tub.
  room=rooms[3];
  const sofa=item(-.29,1.17,0,3.72,1.8);
  legs(sofa,1.17,.315,.312,.041,walnut,.085);
  box(part(sofa,0,.286,0,.15),walnut,0,0,0,2.78,.11,.88);
  const tuft=part(sofa,0,.78,-.341,.02);
  tuft.rotation.x=-.18;
  pad(tuft,teal,0,0,0,2.8,.834,.24,.1,true);
  for(let i=-4;i<=4;i++)for(const a of sides)egg(tuft,teal,i*.285,.06+a*.134,.106,.023,.023,.013);
  for(const a of sides){
    pad(part(sofa,a*.612,.46,.114),teal,0,0,0,1.21,.214,.763,.082,true);
    pad(part(sofa,a*1.37,.582,0),teal,0,0,0,.261,.584,.966,.081,true).rotation.z=-a*.222;
  }
  pad(part(sofa,.89,.735,.052,0),ochre,0,0,0,.49,.45,.22,.1,true).rotation.z=-.18;
  function swivelChair(x,z,yaw,m) {
    const chair=item(x,z,yaw,1.65,1.5);
    const foot=group(chair,0,0,0);
    cyl(foot,walnut,0,.06,0,.363,.07);
    cyl(foot,black,0,.184,0,.072,.21);
    cyl(part(chair,0,.352,0),m,0,0,0,.467,.171);
    egg(part(chair,0,.438,.053),m,0,0,0,.451,.117,.414);
    const shell=group(chair,0,.268,0);
    for(let i=-6;i<=6;i++){
      const angle=i*.31, h=.765-.0085*i*i;
      const panel=group(shell,.462*Math.sin(angle),h/2,-.462*Math.cos(angle));
      panel.rotation.y=-angle;
      pad(panel,m,0,0,0,.194,h,.175,.084);
    }
  }
  swivelChair(1.81,2.01,-.81,ochre);
  const oval=item(.012,2.57,-.183,2.05,1.32);
  for(let i=0;i<3;i++){
    const angle=i*2*pi/3,x=.451*Math.sin(angle),z=.23*Math.cos(angle);
    stick(part(oval,x,0,z,.18),walnut,[x*.29,.025,z*.29],[0,.43,0],.04);
  }
  cyl(tabletop(oval,0,.456,0),walnut,0,0,0,.852,.077,.428);
  books(group(oval,-.305,0,0),.495);
  const vase=part(oval,.33,.495,0,0);
  separate(vase,.572,.019,.012);
  props.vase(vase,false);

  // Industrial studio — steel trestles, drawings, study model and shop stools.
  room=rooms[4];
  const bench=item(.09,1.512,.061,4.1,2);
  for(const a of sides){
    const trestle=group(bench,1.216*a,0,0);
    for(const b of sides)stick(trestle,black,[0,.025,b*.51],[0,.916,b*.114],.047);
    box(trestle,black,0,.381,0,.057,.063,.73);
  }
  box(part(bench,0,.848,0,.158),black,0,0,0,2.86,.123,.165);
  box(tabletop(bench,0,.969,0),oak,0,0,0,3.32,.124,1.09);
  lamp(bench,1.35,1.031,-.29,ink);
  const model=part(bench,.378,1.031,-.067,0);
  separate(model,.431,.013,.035);
  model.rotation.y=-.32;
  box(model,white,0,.022,0,1.042,.044,.683);
  for(let k=0;k<3;k++){
    const level=group(model,-k*.064,.05+k*.146,0);
    separate(level,.091+.107*k,.025*k,.046-.021*k);
    box(level,walnut,-.234,.068,0,.193,.136,.446);
    box(level,black,.072,.068,0,.423,.129,.351);
    for(let i=0;i<6;i++)box(level,white,-.137+i*.085,.069,.185,.014,.138,.016);
    box(level,silver,.072,.065,.177,.42,.114,.004);
    for(const a of [-1,1])box(level,walnut,.072,.069+a*.051,.19,.42,.007,.01);
    for(let j=0;j<7;j++)box(level,oak,-.316+j*.027,.067,.23,.009,.128,.013);
    box(level,white,0,.143,0,.91-.08*k,.022,.538);
  }
  const plans=part(bench,-.642,1.034,.15,0);
  plans.rotation.y=.18;
  box(plans,white,0,0,0,.8,.004,.549);
  separate(plans,.476,.014,.028);
  props.plans(plans);
  for(const a of sides){
    const stool=item(.021+a*.918,2.662,.29*a,1.16,1.06);
    legs(stool,.141,.141,.644,.019,black,.099);
    mesh(part(stool,0,.26,0,.154),new T.TorusGeometry(.27,.016,8,40),black,0,0,0).rotation.x=pi/2;
    cyl(part(stool,0,.644,0),walnut,0,0,0,.283,.073);
    cyl(part(stool,0,.709,0),saddle,0,0,0,.261,.072);
  }

  // Boardroom — six framed chairs and a double pedestal conference table.
  room=rooms[5];
  function meetingChair(x,z,yaw) {
    const chair=item(x,z,yaw,1.09,1.056);
    legs(chair,.236,.21,.48,.027,walnut,.034);
    pad(part(chair,0,.497,0),forest,0,0,0,.597,.143,.56,.059,true);
    const panel=part(chair,0,.873,-.256,.024);
    panel.rotation.x=-.112;
    pad(panel,walnut,0,0,0,.606,.877,.1,.048);
    for(const a of sides)pad(panel,forest,0,.012,a*.054,.562,.814,.09,.044,true);
    box(panel,gold,0,.266,-.115,.231,.019,.024);
  }
  for(const a of sides){
    meetingChair(a*1.915,1.713,-a*1.47);
    meetingChair(a*.76,.81,-a*.12);
    meetingChair(a*1.023,2.683,pi+a*.32);
  }
  const board=item(0,1.72,0,4,2.3);
  for(const a of sides){
    const base=group(board,a*.875,0,0);
    cyl(base,gold,0,.071,0,.32,.085,.417);
    cyl(base,walnut,0,.411,0,.231,.648,.32);
  }
  const slab=tabletop(board,0,.778,0);
  box(slab,gold,0,-.049,0,3.277,.018,1.26);
  box(slab,walnut,0,0,0,3.302,.087,1.281);
  for(const a of sides){
    const laptop=part(board,a*.672,.829,-.321,0);
    laptop.rotation.y=-a*.217;
    separate(laptop,.53,.023,.016+a*.012);
    props.laptop(laptop,screenMap);
    props.notebook(separate(part(board,a*.97,.834,.395,0),.474,.024,.035+a*.009));
    props.cup(separate(part(board,a*.486,.822,.328,0),.62,.051,.02-a*.017),0,0,true);
  }

  // Evening salon — curved modular sofa and offset stone drum tables.
  room=rooms[6];
  for(let i=-3;i<=3;i++){
    const a=i*.193;
    const section=item(2.44*Math.sin(a)-.32,.987+2.44*(1-Math.cos(a)),-a,1.23,1.763);
    cyl(part(section,0,.142,0,.194),gold,0,0,0,.296,.205,.419);
    pad(part(section,0,.344,.056),navy,0,0,0,.508,.31,.952,.135,true);
    for(const b of sides)pad(part(section,b*.134,.687,-.326,.014),navy,0,0,0,.29,.891,.282,.136);
    if(Math.abs(i)===3)pad(part(section,Math.sign(i)*.209,.584,.059),navy,0,0,0,.25,.503,.825,.12);
    if(Math.abs(i)===2)pad(part(section,0,.685,.065,0),cream,0,0,0,.451,.459,.209,.097,true).rotation.z=-a*.61;
  }
  const club=item(1.81,2.251,-.871,1.75,1.54);
  cyl(part(club,0,.113,0,.2),gold,0,0,0,.431,.176);
  pad(part(club,0,.351,0),cream,0,0,0,1.01,.334,.96,.163,true);
  pad(part(club,0,.743,-.321,.04),cream,0,0,0,1.04,.731,.34,.163,true).rotation.x=-.135;
  for(const a of sides){
    const arm=part(club,a*.447,.573,.093);
    pad(arm,cream,0,0,0,.221,.392,.809,.108);
    box(arm,gold,a*.108,-.032,0,.016,.032,.661);
  }
  pad(part(club,0,.641,-.081,0),saddle,0,0,0,.642,.255,.164,.079,true);
  for(const a of sides){
    const h=a<0?.391:.52,r=a<0?.573:.414;
    const table=item(a*.44,2.59-a*.125,0,r*3,r*2.8);
    cyl(part(table,0,h/2,0,.19),gold,0,0,0,r*.696,h-.053);
    const surface=tabletop(table,0,h,0);
    if(a>0)surface.userData.role='sideTable';
    cyl(surface,marble,0,0,0,r,.086);
    if(a<0)books(group(table,0,0,0),h+.043);
    else{
      const bottle=part(table,0,h+.043,0,0);
      separate(bottle,.543,.03,.019);
      props.vase(bottle,true);
    }
  }

  // Keep the end chair and curved sofa clear of the left window reveal.
  rooms[5].node.position.x=.29;
  rooms[6].node.position.x=.26;
  function register(set,object,delay) {
    const origin=object.position.clone();
    object.updateWorldMatrix(true,true);
    const bounds=new T.Box3().setFromObject(object);
    const world=bounds.getCenter(new T.Vector3());
    const seed=set.parts.length+1;
    const noise=Math.sin(seed*17.41), twist=Math.cos(seed*7.13);
    const height=T.MathUtils.clamp(world.y/1.35,0,1);
    const grounded=bounds.min.y<.092;
    const order=delay ?? (grounded?.22:.207*(1-height));
    const start=.106+order*.29+.009*(1+noise);
    const lift=Math.min(.087+.46*height+.028*(1+twist)+.7*(.22-order),
      Math.max(.19,2.01-world.y));
    // Store the released position in room coordinates for cross-room pairing.
    const offset=new T.Vector3(.054*noise,lift,.063*twist);
    if(grounded){
      // Withdraw feet from the seat sockets while the seat lifts away.
      offset.y=.094+.028*twist;
      offset.x+=.054*Math.sign(origin.x);
    }
    const pull=object.userData.pull;
    if(pull)offset.set(0,0,pull).applyQuaternion(object.parent.getWorldQuaternion(new T.Quaternion()));
    set.parts.push({object,origin,offset,start});
  }

  function collect(set,object) {
    if(object.isMesh && object.material.transparent && !object.material.depthWrite)return;
    if(object.userData.assemblyUnit || object.isMesh)return register(set,object,object.userData.delay);
    for(const child of object.children)collect(set,child);
  }
  for(const set of rooms){
    collect(set,set.node);
  }
  finishFurniture({T,rooms,mesh,group,box,cyl,stick,linen,bouclé,hide,timber,marbleMap,
    gold,black,silver,walnut,teal,forest,navy});

  // Stacks and the original still life are stationary anchors. Only the
  // individual objects inside them move. Preserve the other furniture seeds.
  for(const set of rooms){
    set.parts=set.parts.filter(({object})=>!object.userData.separation && !object.userData.stillLife);
    set.animateDetails=detailMotion(T,set.node);
  }
  const transfer=linkFurniture(T,rooms,s,tableSurface(T,root,timber,marbleMap,s));
  return (index,t) => {
    rooms.forEach(({node,shadows,animateDetails},k)=>{
      const distance=Math.abs(k-index-t);
      node.visible=k===index||k===index+1;
      if(!node.visible)return;
      animateDetails(distance);
      for(const [plane,alpha] of shadows)plane.material.opacity=alpha*(1-s(distance,.164,.39));
    });
    transfer(index,t);
  };
}
