module.exports=function tender({q,one,tx,user,origin,fail,str,num,uuid,access,expire,providers}){
 const orderTable=process.env.NODE_ENV==="production"?"live_orders":"orders";
 async function configure(db,order,b){
  const price=num(b.priceWeight??50,'Үнэ',0,100),days=num(b.dayWeight??30,'Хугацаа',0,100),warranty=num(b.warrantyWeight??20,'Баталгаа',0,100);
  if(price+days+warranty!==100)fail(400,'Жингийн нийлбэр 100 байх ёстой');
  const requirements=str(b.requirements??'','Шаардлага',3000,0);
  const rules={price,days,warranty,requirements};
  const files=b.files??[];
  if(!Array.isArray(files)||files.length>5)fail(400,'5 хүртэл файл хавсаргана уу');
  let size=0;
  for(const file of files){
   const name=str(file?.name,'Файлын нэр',200);
   const bytes=Buffer.from(str(file?.data,'Файл',8500000),'base64');
   size+=bytes.length;
   const allowed=[[/\.pdf$/i,'255044462d'],[/\.png$/i,'89504e470d0a1a0a'],[/\.jpe?g$/i,'ffd8ff']];
   if(size>6*1024*1024||!allowed.some(([ext,magic])=>ext.test(name)&&bytes.toString('hex',0,8).startsWith(magic)))fail(400,'PDF, JPG, PNG · нийт 6 МБ хүртэл');
   await db.query('INSERT INTO tender_files(order_id,name,content) VALUES($1,$2,$3)',[order.id,name,bytes]);
  }
  return one('UPDATE orders SET tender_rules=$2 WHERE id=$1 RETURNING *',[order.id,rules],db);
 }
 async function info(order){
  if(order.type!=='tender')return {};
  const files=await q('SELECT id,name,length(content) bytes FROM tender_files WHERE order_id=$1',[order.id]);
  const questions=await q('SELECT id,question,answer FROM tender_questions WHERE order_id=$1 ORDER BY asked_at',[order.id]);
  return {files:files.rows,questions:questions.rows};
 }
 async function alert(db,id,text,winner=null){
  await db.query(`INSERT INTO tender_alerts(order_id,recipient_id,body)
   SELECT order_id,provider_id,CASE WHEN provider_id=$2 THEN 'Таны санал шалгарлаа. Төслөө нээнэ үү.' ELSE $3 END FROM quotes WHERE order_id=$1`,[id,winner,text]);
 }
 const handlers={
  async tenderFile(req){
   const u=await user(req),o=await access(req.params.id,u);
   const file=await one('SELECT name,content FROM tender_files WHERE order_id=$1 AND id=$2',[o.id,uuid(req.params.file)]);
   if(!file)fail(404,'Файл олдсонгүй');
   return {name:file.name,data:file.content.toString('base64')};
  },
  async tenderUpdate(req){
   origin(req);const u=await user(req),b=req.body||{};
   await expire();
   return tx(async db=>{
    const o=await access(req.params.id,u,db,true);
    if(o.type!=='tender'||o.status!=='open'||new Date(o.deadline)<=new Date())fail(409,'Нээлттэй тендер сонгоно уу');
    if(b.action==='ask'&&providers.includes(u.role)){
     await db.query('INSERT INTO tender_questions(order_id,question) VALUES($1,$2)',[o.id,str(b.question,'Асуулт',1000)]);
     await db.query("INSERT INTO tender_alerts(order_id,recipient_id,body) VALUES($1,$2,'Шинэ асуулт ирлээ.')",[o.id,o.owner_id]);
    }else if(o.owner_id===u.id&&b.action==='answer'){
     const r=await db.query('UPDATE tender_questions SET answer=$3 WHERE order_id=$1 AND id=$2 AND answer IS NULL',[o.id,uuid(b.questionId),str(b.answer,'Хариулт',2000)]);
     if(!r.rowCount)fail(409,'Асуултаа дахин шалгана уу');
    }else if(o.owner_id===u.id&&b.action==='extend'){
     const day=str(b.deadline,'Өдөр',10),deadline=new Date(day+'T23:59:59+08:00');
     if(!Number.isFinite(+deadline)||deadline.toISOString().slice(0,10)!==day||deadline<=new Date(o.deadline))fail(400,'Одоогийн хугацаанаас хойших өдөр сонгоно уу');
     await db.query('UPDATE orders SET deadline=$2 WHERE id=$1',[o.id,deadline]);
     await alert(db,o.id,'Хаах хугацааг '+day+' хүртэл сунгалаа.');
    }else fail(403,'Эрх хүрэлцэхгүй');
    return {ok:true};
   });
  },
  async tenderAlerts(req){
   const u=await user(req);
   const deadlines=await q(`SELECT o.id order_id,o.title,o.deadline
    FROM ${orderTable} o WHERE o.type='tender' AND o.status='open' AND o.deadline>now()
    AND o.deadline<=now()+interval '24 hours'
    AND (o.owner_id=$1 OR EXISTS(SELECT 1 FROM quotes q WHERE q.order_id=o.id AND q.provider_id=$1))
    ORDER BY o.deadline LIMIT 10`,[u.id]);
   const alerts=await q(`SELECT a.id,a.order_id,a.body,o.title FROM tender_alerts a JOIN ${orderTable} o ON o.id=a.order_id
    WHERE a.recipient_id=$1 AND NOT a.seen ORDER BY a.created_at DESC LIMIT 20`,[u.id]);
   return [...deadlines.rows.map(d=>({...d,body:'Тендер хаагдахад 24 цагаас бага хугацаа үлдлээ.'})),...alerts.rows];
  },
  async readTenderAlert(req){
   origin(req);const u=await user(req);
   await q('UPDATE tender_alerts SET seen=true WHERE recipient_id=$1 AND id=$2',[u.id,uuid(req.params.id)]);
   return {ok:true};
  }
 };
 return {configure,info,alert,handlers};
};
