const {signed,snapshot}=require('./projectState');
const {randomUUID}=require('node:crypto');
function createLifecycle({q,one,tx,user,origin,fail,str,num,uuid}){
 const need=(ok,msg)=>{if(!ok)fail(409,msg)};
 const text=(v,n,max=4000)=>str(v??'',n,max,0);
 const now=()=>new Date().toISOString();
 const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))fail(400,'Огноо буруу');const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v)fail(400,'Огноо буруу');return v};
 const url=v=>{const s=text(v,'Холбоос',500);if(!s)return '';try{const u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();return u.href}catch{fail(400,'HTTP(S) холбоос оруулна уу')}};
 function normalizePlan(b){
  const amount=v=>{
   const n=Number(v);
   if(!Number.isFinite(n)||n<=0||n>100000||Math.abs(n*100-Math.round(n*100))>1e-6)fail(400,'Талбай, тоо хэмжээ 0.01–100000 байна');
   return n;
  };
  const rooms=b.rooms??[{name:'Нийт талбай',area:b.area,lines:b.lines}];
  if(!Array.isArray(rooms)||!rooms.length||rooms.length>30)fail(400,'1–30 өрөө оруулна уу');
  const normalized=rooms.map(room=>{
   const area=amount(room?.area);
   if(!Array.isArray(room.lines)||!room.lines.length||room.lines.length>60)fail(400,'Өрөө бүрд 1–60 зардал оруулна уу');
   const lines=room.lines.map(x=>{
    if(!x)fail(400,'Зардлын мөр буруу');
    const auto=x.auto===true;
    return {cat:num(x.cat,'Ангилал',0,5),name:text(x.name,'Зардал',200),kind:x.kind==='labor'?'labor':'material',
     auto,quantity:auto?area:amount(x.quantity),unit:auto?'м²':str(x.unit,'Нэгж',50),rate:num(x.rate,'Үнэ'),
     listing:x.listing?uuid(x.listing):''};
   });
   return {name:str(room.name,'Өрөө',80),area,lines};
  });
  const lines=normalized.flatMap(r=>r.lines);
  if(lines.length>100)fail(400,'Нийт 100 хүртэл зардал оруулна уу');
  const area=normalized.reduce((s,r)=>s+Math.round(r.area*100),0)/100;
  const subtotal=lines.reduce((s,l)=>s+Math.round(Math.round(l.quantity*100)*l.rate/100),0);
  const reserve=num(b.reserve??0,'Нөөц хувь',0,100);
  const total=subtotal+Math.round(subtotal*reserve/100);
  if(total>2000000000)fail(400,'Төсөв 2 тэрбум төгрөгөөс хэтэрсэн');
  return {title:str(b.title,'Төслийн нэр'),space:str(b.space,'Орон зай',100),area,location:str(b.location,'Байршил'),notes:text(b.notes,'Шаардлага'),rooms:normalized,reserve,total};
 }
 async function storePlan(db,owner,id,plan){
  const saved=id?await one('UPDATE room_plans SET data=$3,updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING id',[uuid(id),owner,plan],db)
   :await one('INSERT INTO room_plans(user_id,data) VALUES($1,$2) RETURNING id',[owner,plan],db);
  if(!saved)fail(404,'Төсөл олдсонгүй');
  return {...plan,id:saved.id};
 }
 async function party(req,db,photo=false){
  const u=await user(req);
  const o=await one('SELECT * FROM orders WHERE id=$1 FOR UPDATE',[uuid(req.params.id)],db);
  if(!o||o.status!=='selected'&&!(photo&&o.status==='cancelled')||!o.selected_id)fail(404,'Сонгогдсон төсөл олдсонгүй');
  const role=u.id===o.owner_id?'customer':u.id===o.selected_id?'provider':null;
  if(!role)fail(403,'Зөвхөн төслийн хоёр талд хандах эрхтэй');
  return {o,role};
 }
 async function workspace(o,db){
  const offer=await one('SELECT days,warranty_months FROM quotes WHERE order_id=$1 AND provider_id=$2',[o.id,o.selected_id],db);
  const fresh={version:0,status:'planning',terms:{scope:o.description,days:offer?.days||30,start:'',warranty_months:offer?.warranty_months??0,payment_terms:''},approvals:{customer:false,provider:false},milestones:[],payments:[],tickets:[],review:null,completed_at:null,completion_note:'',events:[]};
  await db.query('INSERT INTO project_workspaces(order_id,data) VALUES($1,$2::jsonb) ON CONFLICT(order_id) DO NOTHING',[o.id,JSON.stringify(fresh)]);
  return (await one('SELECT data FROM project_workspaces WHERE order_id=$1 FOR UPDATE',[o.id],db)).data;
 }
 function transition(p,o,role,b){
  const customer=role==='customer',provider=role==='provider',a=b.action;
  const allow=ok=>{if(!ok)fail(403,'Энэ үйлдэлд эрхгүй')};
  const active=()=>need(p.status==='active','Төсөл хэрэгжих төлөвт биш');
  const lookup=arr=>{const x=arr.find(v=>v.id===b.id);if(!x)fail(404,'Мэдээлэл олдсонгүй');return x};
  switch(a){
   case 'terms':{
    need(p.status==='planning','Баталсан төлөвлөгөөг өөрчлөх боломжгүй');
    if(!Array.isArray(b.milestones)||!b.milestones.length||b.milestones.length>20)fail(400,'1–20 үе шат оруулна уу');
    const milestones=b.milestones.map(x=>({id:randomUUID(),title:str(x.title,'Үе шат',200),start:date(x.start||b.terms?.start),due:date(x.due),weight:num(x.weight,'Жин',1,100),status:'pending',report:'',evidence:'',feedback:''}));
    need(milestones.reduce((s,m)=>s+m.weight,0)===100,'Үе шатны жингийн нийлбэр 100% байх ёстой');
    const start=date(b.terms?.start),days=num(b.terms?.days,'Хугацаа',1,3650);
    const end=new Date(start+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+days-1);
    need(milestones.every(m=>m.start>=start&&m.due>=m.start&&m.due<=end.toISOString().slice(0,10)),'Үе шат тохирсон хугацаанд багтах ёстой');
    p.revisions??=[];
    if(p.milestones.length)p.revisions.unshift({terms:p.terms,milestones:p.milestones,approvals:p.approvals,at:now(),by:role});
    p.terms={scope:str(b.terms?.scope,'Ажлын хүрээ',6000),start,days,warranty_months:num(b.terms?.warranty_months,'Баталгаа',0,1200),payment_terms:str(b.terms?.payment_terms,'Төлбөрийн нөхцөл',4000)};
    p.milestones=milestones;p.approvals={customer:false,provider:false};break;
   }
   case 'agree':need(p.status==='planning'&&p.milestones.length,'Эхлээд төлөвлөгөө бэлтгэнэ үү');need(!p.approvals[role],'Өмнө нь баталсан');p.approvals[role]=true;if(p.approvals.customer&&p.approvals.provider)p.status='active';break;
   case 'assign':{
    allow(provider);active();const m=lookup(p.milestones);
    need(m.status!=='approved','Үе шат батлагдсан');
    m.assignee=text(b.assignee,'Хариуцагч',100);break;
   }
   case 'begin':{
    allow(provider);active();const m=lookup(p.milestones);
    need(['pending','revision'].includes(m.status)&&!m.started,'Эхлэх боломжгүй');
    m.started=now();break;
   }
   case 'daily':{
    allow(provider);active();const m=lookup(p.milestones);
    need(m.started&&m.status!=='approved','Үе шатаа эхлүүлсний дараа тайлан оруулна уу.');
    const day=date(b.day);
    need(day>=p.terms.start&&day<=new Date(Date.now()+28800000).toISOString().slice(0,10),'Тайлангийн өдрөө шалгана уу');
    p.journal??=[];need(p.journal.length<1000,'Тайлангийн хязгаар');
    p.journal.unshift({id:randomUUID(),day,stage:m.id,note:str(b.note,'Тайлан',3000),photo:b.photo?randomUUID():null,at:now()});break;
   }
   case 'expense':{
    allow(provider);active();const m=lookup(p.milestones);
    need(m.started&&m.status!=='approved','Үе шатаа эхлүүлсний дараа зардлаа оруулна уу.');
    p.costs??=[];need(p.costs.length<2000,'Зардлын хязгаар');
    const quantity=Number(b.quantity);
    need(quantity>0&&quantity<=1000000&&Math.abs(quantity*100-Math.round(quantity*100))<0.000001,'Тоо хэмжээг шалгана уу');
    const rate=num(b.rate,'Нэгж үнэ'),amount=Math.round(Math.round(quantity*100)*rate/100);
    need(amount<=2000000000,'Нэг мөрийн дүн хэтэрсэн');
    need(['material','labor','other'].includes(b.kind),'Төрөл сонгоно уу');
    p.costs.unshift({id:randomUUID(),stage:m.id,title:str(b.title,'Нэр'),kind:b.kind,quantity,unit:str(b.unit,'Нэгж',25),rate,amount,at:now()});break;
   }
   case 'void_cost':{
    allow(provider);active();const c=lookup(p.costs||[]);need(!c.void,'Цуцалсан мөр');c.void=now();break;
   }
   case 'dispute':{
    p.disputes??=[];need(p.disputes.length<100,'Маргааны хязгаар');
    p.disputes.unshift({id:randomUUID(),by:role,at:now(),payment:b.kind==='payment',note:str(b.note,'Асуудал',2000),proposals:[]});break;
   }
   case 'propose':{
    const d=lookup(p.disputes||[]);need(!d.closed&&d.proposals.length<50,'Санал авах боломжгүй');
    d.proposals.unshift({by:role,note:str(b.note,'Шийдэл',2000),at:now()});break;
   }
   case 'settle':{
    const d=lookup(p.disputes||[]);
    need(!d.closed&&d.proposals.length>0,'Шийдэл сонгоно уу');
    allow(d.proposals[0].by!==role);d.closed=now();break;
   }
   case 'submit':{allow(provider);active();const m=lookup(p.milestones);need(m.started&&['pending','revision'].includes(m.status),'Эхлээд үе шатаа эхлүүлнэ үү.');m.report=str(b.note,'Тайлан',4000);m.evidence=url(b.url);m.status='submitted';break}
   case 'approve':case 'revise':{allow(customer);active();const m=lookup(p.milestones);need(m.status==='submitted','Шалгуулахаар илгээсэн үе шат биш');m.feedback=a==='revise'?str(b.note,'Засварын шаардлага',4000):text(b.note,'Тайлбар');m.status=a==='approve'?'approved':'revision';break}
   case 'reopen':{allow(customer);active();const m=lookup(p.milestones);need(m.status==='approved','Батлагдсан үе шат биш');m.status='revision';m.feedback=str(b.note,'Засварын шаардлага',4000);break}
   case 'payment_record':{allow(customer);need(p.status!=='planning','Эхлээд нөхцөлөө батална уу');need(p.payments.length<100,'Бүртгэлийн хязгаар');const amount=num(b.amount,'Дүн',1,2000000000);need(p.payments.filter(x=>!['rejected','refunded'].includes(x.status)).reduce((s,x)=>s+x.amount,0)+amount<=o.agreed_price,'Тохирсон үнээс хэтэрсэн');p.payments.push({id:randomUUID(),amount,note:str(b.note,'Тайлбар',1000),status:'pending',at:now()});break}
   case 'payment_confirm':case 'payment_reject':{allow(provider);const x=lookup(p.payments);need(x.status==='pending','Шийдвэрлэсэн бүртгэл');x.status=a==='payment_confirm'?'confirmed':'rejected';break}
   case 'finish_request':allow(provider);active();need(p.milestones.length&&p.milestones.every(m=>m.status==='approved'),'Бүх үе шат батлагдах ёстой');p.completion_note=str(b.note,'Хүлээлгэн өгөх тайлан',4000);p.status='inspection';break;
   case 'finish_approve':allow(customer);need(!p.disputes?.some(d=>!d.closed),'Нээлттэй маргаанаа эхлээд шийдвэрлэнэ үү');need(p.status==='inspection','Хүлээлгэн өгөх хүсэлт байхгүй');need(b.quality===true&&b.scope===true&&b.handover===true,'Шалгах нөхцөлүүдийг батална уу');p.status='completed';p.completed_at=now();break;
   case 'finish_reject':allow(customer);need(p.status==='inspection','Хүсэлт байхгүй');p.status='active';p.completion_note=str(b.note,'Засах шаардлага',4000);break;
   case 'ticket':allow(customer);need(p.status==='completed','Ажил хүлээн авсны дараа хүсэлт гаргана');need(p.tickets.length<50,'Хүсэлтийн хязгаар');p.tickets.push({id:randomUUID(),title:str(b.title,'Асуудал'),description:str(b.note,'Тайлбар',4000),url:url(b.url),status:'open',response:'',at:now()});break;
   case 'ticket_resolve':{allow(provider);const x=lookup(p.tickets);need(x.status==='open','Нээлттэй хүсэлт биш');x.response=str(b.note,'Шийдвэрийн тайлбар',4000);x.status='resolved';break}
   case 'ticket_close':case 'ticket_reopen':{allow(customer);const x=lookup(p.tickets);need(x.status==='resolved','Шийдвэр хүлээгдэж байна');x.status=a==='ticket_close'?'closed':'open';if(a==='ticket_reopen')x.response=str(b.note,'Дахин засах шаардлага',4000);break}
   case 'review':allow(customer);need(p.status==='completed','Дууссан төсөлд үнэлгээ өгнө');need(!p.review,'Өмнө нь үнэлгээ өгсөн');p.review={rating:num(b.rating,'Үнэлгээ',1,5),comment:str(b.note,'Сэтгэгдэл',2000),at:now()};break;
   default:fail(400,'Үйлдэл буруу');
  }
  p.version++;p.events=[{action:a,role,at:now()},...p.events].slice(0,100);return p;
 }
 return {
  async getPlan(req){
   const u=await user(req,['customer']);
   const plans=(await q('SELECT id,data FROM room_plans WHERE user_id=$1 ORDER BY updated_at DESC',[u.id])).rows.map(r=>({...r.data,id:r.id}));
   return {plan:plans[0]||null,plans};
  },
  async savePlan(req){
   origin(req);const u=await user(req,['customer']),b=req.body||{};
   return {plan:await tx(db=>storePlan(db,u.id,b.id,normalizePlan(b)))};
  },
  async publishPlan(req){
   origin(req);const u=await user(req,['customer']),b=req.body||{},p=normalizePlan(b.plan||{});
   const cat=num(b.cat,'Үндсэн ангилал',0,5);
   need(p.rooms.some(r=>r.lines.some(l=>l.cat===cat)),'Төлөвлөсөн ангилал сонгоно уу');
   const type=b.type??'rfq';
   if(!['tender','rfq'].includes(type))fail(400,'Төрөл буруу');
   const deadline=type==='tender'?new Date(date(b.deadline)+'T23:59:59+08:00'):null;
   if(deadline&&deadline.getTime()<=Date.now())fail(400,'Ирээдүйн огноо сонгоно уу');
   const names=['Дизайн','Барилга засвар','Тавилга','Материал','Тоног төхөөрөмж','Нэмэлт үйлчилгээ'];
   const description=[p.space+' · '+p.area+' м²',...p.rooms.flatMap(r=>[r.name+' · '+r.area+' м²',...r.lines.map(l=>(l.kind==='labor'?'Ажил':'Материал')+' · '+(l.name||names[l.cat])+': '+l.quantity+' '+l.unit+' × '+l.rate+'₮')]),'Нөөц '+p.reserve+'%',p.notes].join('\n');
   if(description.length>6000)fail(400,'Нийтлэх тайлбар 6000 тэмдэгтээс хэтэрсэн. Зардлын нэр, тайлбараа товчилно уу.');
   return tx(async db=>{
    await storePlan(db,u.id,b.plan.id,p);
    return one('INSERT INTO orders(owner_id,type,title,cat,budget,loc,description,deadline) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[u.id,type,p.title,cat,p.total,p.location,description,deadline],db);
   });
  },

  async getProject(req){return tx(async db=>{const {o,role}=await party(req,db);return snapshot(db,o,await workspace(o,db),role)})},
  async projectPhoto(req){return tx(async db=>{
   const {o}=await party(req,db,true);
   const r=await one('SELECT mime,content FROM project_photos WHERE order_id=$1 AND id=$2',[o.id,uuid(req.params.photo)],db);
   if(!r)fail(404,'Зураг олдсонгүй');
   return {src:'data:'+r.mime+';base64,'+r.content.toString('base64')};
  })},
  async changeProject(req){origin(req);return tx(async db=>{const {o,role}=await party(req,db);const p=await workspace(o,db);need(req.body?.version===p.version,'Мэдээлэл өөрчлөгдсөн. Дахин уншина уу');if(o.cancellation_by&&!['dispute','propose','settle','void_cost','payment_reject'].includes(req.body.action))fail(409,'Эхлээд цуцлах хүсэлтийг шийдвэрлэнэ үү.');
   if(req.body.action==='begin'){
     need(await signed(db,o,p),'Гэрээний нэг хувилбарыг хоёр тал нэрээр батална уу.');
   }
   if(req.body.action==='payment_record'){
    const reserved=await one("SELECT coalesce(sum(amount),0)::int n FROM invoices WHERE order_id=$1 AND status IN ('issued','pending')",[o.id],db);
    transition(p,{...o,agreed_price:o.agreed_price-reserved.n},role,req.body);
   }else transition(p,o,role,req.body||{});
   if(req.body.action==='daily'&&req.body.photo){
    const bytes=Buffer.from(str(req.body.photo,'Зураг',5700000),'base64');
    const sig=bytes.toString('hex',0,8);
    const mime=sig.startsWith('ffd8ff')?'image/jpeg':sig==='89504e470d0a1a0a'?'image/png':null;
    if(!mime||bytes.length>4194304)fail(400,'4 МБ хүртэл JPG эсвэл PNG зураг оруулна уу');
    await db.query('INSERT INTO project_photos VALUES($1,$2,$3,$4)',[p.journal[0].photo,o.id,mime,bytes]);
   }
   await db.query('UPDATE project_workspaces SET data=$2::jsonb,updated_at=now() WHERE order_id=$1',[o.id,JSON.stringify(p)]);return snapshot(db,o,p,role)})},
  async publicReviews(req){const rows=(await q("SELECT w.data->'review' AS review FROM project_workspaces w JOIN orders o ON o.id=w.order_id WHERE o.selected_id=$1 AND w.data->>'status'='completed' AND w.data->>'hidden' IS DISTINCT FROM 'true' AND jsonb_typeof(w.data->'review')='object' ORDER BY w.updated_at DESC",[uuid(req.params.id)])).rows.map(r=>r.review);return {count:rows.length,average:rows.length?rows.reduce((s,r)=>s+r.rating,0)/rows.length:null,reviews:rows.slice(0,50)}}
 };
}
module.exports={createLifecycle};


