const {randomUUID}=require('node:crypto');
function createLifecycle({q,one,tx,user,origin,fail,str,num,uuid}){
 const need=(ok,msg)=>{if(!ok)fail(409,msg)};
 const text=(v,n,max=4000)=>str(v??'',n,max,0);
 const now=()=>new Date().toISOString();
 const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))fail(400,'Огноо буруу');const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v)fail(400,'Огноо буруу');return v};
 const url=v=>{const s=text(v,'Холбоос',500);if(!s)return '';try{const u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();return u.href}catch{fail(400,'HTTP(S) холбоос оруулна уу')}};
 function normalizePlan(b){
  if(!Array.isArray(b.lines)||!b.lines.length||b.lines.length>6)fail(400,'Үйлчилгээ 1–6 сонгоно уу');
  const lines=b.lines.map(x=>({cat:num(x.cat,'Ангилал',0,5),quantity:num(x.quantity,'Тоо хэмжээ',1,100000),rate:num(x.rate,'Нэгж үнэ',0,2000000000),unit:str(x.unit,'Нэгж',30)}));
  if(new Set(lines.map(l=>l.cat)).size!==lines.length)fail(400,'Ангилал давхардсан');
  const total=lines.reduce((s,l)=>s+l.quantity*l.rate,0);
  if(total>2000000000)fail(400,'Төсөв 2 тэрбум төгрөгөөс хэтэрсэн');
  return {title:str(b.title,'Төслийн нэр'),space:str(b.space,'Орон зай',100),area:num(b.area,'Талбай',1,100000),location:str(b.location,'Байршил'),notes:text(b.notes,'Шаардлага'),lines,total};
 }
 async function party(req,db){
  const u=await user(req);
  const o=await one('SELECT * FROM orders WHERE id=$1 FOR UPDATE',[uuid(req.params.id)],db);
  if(!o||o.status!=='selected'||!o.selected_id)fail(404,'Сонгогдсон төсөл олдсонгүй');
  const role=u.id===o.owner_id?'customer':u.id===o.selected_id?'provider':null;
  if(!role)fail(403,'Зөвхөн төслийн хоёр талд хандах эрхтэй');
  return {o,role};
 }
 async function workspace(o,db){
  const offer=await one('SELECT days FROM quotes WHERE order_id=$1 AND provider_id=$2',[o.id,o.selected_id],db);
  const fresh={version:0,status:'planning',terms:{scope:o.description,days:offer?.days||30,start:'',warranty_months:0,payment_terms:''},approvals:{customer:false,provider:false},milestones:[],payments:[],tickets:[],review:null,completed_at:null,completion_note:'',events:[]};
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
    const milestones=b.milestones.map(x=>({id:randomUUID(),title:str(x.title,'Үе шат',200),due:date(x.due),weight:num(x.weight,'Жин',1,100),status:'pending',report:'',evidence:'',feedback:''}));
    need(milestones.reduce((s,m)=>s+m.weight,0)===100,'Үе шатны жингийн нийлбэр 100% байх ёстой');
    const start=date(b.terms?.start),days=num(b.terms?.days,'Хугацаа',1,3650);
    const end=new Date(start+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+days-1);
    need(milestones.every(m=>m.due>=start&&m.due<=end.toISOString().slice(0,10)),'Үе шат тохирсон хугацаанд багтах ёстой');
    p.terms={scope:str(b.terms?.scope,'Ажлын хүрээ',6000),start,days,warranty_months:num(b.terms?.warranty_months,'Баталгаа',0,120),payment_terms:str(b.terms?.payment_terms,'Төлбөрийн нөхцөл',4000)};
    p.milestones=milestones;p.approvals={customer:false,provider:false};break;
   }
   case 'agree':need(p.status==='planning'&&p.milestones.length,'Эхлээд төлөвлөгөө бэлтгэнэ үү');need(!p.approvals[role],'Өмнө нь баталсан');p.approvals[role]=true;if(p.approvals.customer&&p.approvals.provider)p.status='active';break;
   case 'submit':{allow(provider);active();const m=lookup(p.milestones);need(['pending','revision'].includes(m.status),'Үе шат илгээх боломжгүй');m.report=str(b.note,'Тайлан',4000);m.evidence=url(b.url);m.status='submitted';break}
   case 'approve':case 'revise':{allow(customer);active();const m=lookup(p.milestones);need(m.status==='submitted','Шалгуулахаар илгээсэн үе шат биш');m.feedback=a==='revise'?str(b.note,'Засварын шаардлага',4000):text(b.note,'Тайлбар');m.status=a==='approve'?'approved':'revision';break}
   case 'reopen':{allow(customer);active();const m=lookup(p.milestones);need(m.status==='approved','Батлагдсан үе шат биш');m.status='revision';m.feedback=str(b.note,'Засварын шаардлага',4000);break}
   case 'payment_record':{allow(customer);need(p.status!=='planning','Эхлээд нөхцөлөө батална уу');need(p.payments.length<100,'Бүртгэлийн хязгаар');const amount=num(b.amount,'Дүн',1,2000000000);need(p.payments.filter(x=>x.status!=='rejected').reduce((s,x)=>s+x.amount,0)+amount<=o.agreed_price,'Тохирсон үнээс хэтэрсэн');p.payments.push({id:randomUUID(),amount,note:str(b.note,'Тайлбар',1000),status:'pending',at:now()});break}
   case 'payment_confirm':case 'payment_reject':{allow(provider);const x=lookup(p.payments);need(x.status==='pending','Шийдвэрлэсэн бүртгэл');x.status=a==='payment_confirm'?'confirmed':'rejected';break}
   case 'finish_request':allow(provider);active();need(p.milestones.length&&p.milestones.every(m=>m.status==='approved'),'Бүх үе шат батлагдах ёстой');p.completion_note=str(b.note,'Хүлээлгэн өгөх тайлан',4000);p.status='inspection';break;
   case 'finish_approve':allow(customer);need(p.status==='inspection','Хүлээлгэн өгөх хүсэлт байхгүй');need(b.quality===true&&b.scope===true&&b.handover===true,'Шалгах нөхцөлүүдийг батална уу');p.status='completed';p.completed_at=now();break;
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
  async getPlan(req){const u=await user(req,['customer']);return {plan:(await one('SELECT data FROM customer_plans WHERE user_id=$1',[u.id]))?.data||null}},
  async savePlan(req){origin(req);const u=await user(req,['customer']),p=normalizePlan(req.body||{});await q('INSERT INTO customer_plans(user_id,data) VALUES($1,$2::jsonb) ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data,updated_at=now()',[u.id,JSON.stringify(p)]);return {plan:p}},
  async publishPlan(req){origin(req);const u=await user(req,['customer']),b=req.body||{},p=normalizePlan(b.plan||{});const cat=num(b.cat,'Үндсэн ангилал',0,5);need(p.lines.some(l=>l.cat===cat),'Төлөвлөсөн ангилал сонгоно уу');const names=['Дизайн','Барилга засвар','Тавилга','Материал','Тоног төхөөрөмж','Нэмэлт үйлчилгээ'];const description=[p.space+' · '+p.area+' м²',...p.lines.map(l=>names[l.cat]+': '+l.quantity+' '+l.unit+' × '+l.rate+'₮'),p.notes].join('\n');return tx(async db=>{await db.query('INSERT INTO customer_plans(user_id,data) VALUES($1,$2::jsonb) ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data,updated_at=now()',[u.id,JSON.stringify(p)]);return one("INSERT INTO orders(owner_id,type,title,cat,budget,loc,description) VALUES($1,'rfq',$2,$3,$4,$5,$6) RETURNING *",[u.id,p.title,cat,p.total,p.location,description],db)})},
  async getProject(req){return tx(async db=>{const {o,role}=await party(req,db);return {project:await workspace(o,db),role,price:o.agreed_price}})},
  async changeProject(req){origin(req);return tx(async db=>{const {o,role}=await party(req,db);const p=await workspace(o,db);need(req.body?.version===p.version,'Мэдээлэл өөрчлөгдсөн. Дахин уншина уу');transition(p,o,role,req.body||{});await db.query('UPDATE project_workspaces SET data=$2::jsonb,updated_at=now() WHERE order_id=$1',[o.id,JSON.stringify(p)]);return {project:p,role,price:o.agreed_price}})},
  async publicReviews(req){const rows=(await q("SELECT w.data->'review' AS review FROM project_workspaces w JOIN orders o ON o.id=w.order_id WHERE o.selected_id=$1 AND w.data->>'status'='completed' AND jsonb_typeof(w.data->'review')='object' ORDER BY w.updated_at DESC",[uuid(req.params.id)])).rows.map(r=>r.review);return {count:rows.length,average:rows.length?rows.reduce((s,r)=>s+r.rating,0)/rows.length:null,reviews:rows.slice(0,50)}}
 };
}
module.exports={createLifecycle};
