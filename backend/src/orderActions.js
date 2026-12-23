const {createHash}=require('node:crypto');
function stable(value){
 if(Array.isArray(value))return value.map(stable);
 if(!value||typeof value!=='object')return value;
 return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));
}
async function once(db,uid,body,create,fail,uuid){
 const {request_key,...payload}=body;
 const key=request_key==null?null:uuid(request_key);
 const fingerprint=createHash('sha256').update(JSON.stringify(stable(payload))).digest('hex');
 // Serialize retries for this account before checking stock or inserting tender attachments.
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['orders:'+uid]);
 const {rows:[existing]}=await db.query(`SELECT * FROM orders WHERE owner_id=$1 AND
   (request_key=$2 OR ($2 IS NULL AND request_key IS NULL AND request_fingerprint=$3
    AND status='open' AND created_at>now()-interval '60 seconds')) ORDER BY created_at DESC LIMIT 1`,[uid,key,fingerprint]);
 if(existing){
   if(existing.request_fingerprint!==fingerprint)fail(409,'Хүсэлтийн мэдээлэл өөрчлөгдсөн байна. Шинэ хүсэлт үүсгэнэ үү.');
   return existing;
 }
 const order=await create();
 await db.query('UPDATE orders SET request_key=$2,request_fingerprint=$3 WHERE id=$1',[order.id,key,fingerprint]);
 return order;
}

async function cancellationBlock(db,o,p){
 if(p&&(['completed','inspection'].includes(p.status)||p.milestones?.some(m=>m.started||m.status!=='pending')||
    p.disputes?.some(d=>!d.closed)||p.journal?.length||p.costs?.some(c=>!c.void)))
   return 'Ажил, тайлан, зардал эсвэл маргаан бүртгэгдсэн. Төслийн хэсгээр шийдвэрлэнэ үү.';
 if(p?.payments?.some(m=>!['refunded','rejected'].includes(m.status))||
   (await db.query("SELECT 1 FROM invoices WHERE order_id=$1 AND status NOT IN ('cancelled','refunded') LIMIT 1",[o.id])).rowCount)
   return 'Эхлээд төлбөр болон нэхэмжлэхээ шийдвэрлэнэ үү.';
 if(o.order_details?.rental_day){
   const d=o.order_details;
   const [start,end]=require('./inventory').interval(d);
   if(o.handed_over_at||Date.now()>=(d.rental_time?start:end))
     return 'Түрээсийг хүлээн авсан эсвэл хугацаа дууссан байна.';
 }
 return null;
}
async function handover(db,o,uid,action,fail){
 const d=o.order_details;
 if(o.status!=='selected'||!d?.rental_day||d.rental_time||o.cancellation_by||o.handed_over_at)
   fail(409,'Хүлээлцэх боломжгүй байна.');
 const [start,end]=require('./inventory').interval(d);
 if(Date.now()<start||Date.now()>=end)fail(409,'Түрээсийн хугацаанд хүлээлцэнэ үү.');
 const offer=action==='handover';
 if(offer?uid!==o.selected_id||o.handover_requested_at:uid!==o.owner_id||!o.handover_requested_at)
   fail(409,'Хүлээлцэх дарааллыг шалгана уу.');
 await db.query("INSERT INTO notices(uid,body,href) VALUES($1,$2,$3)",[offer?o.owner_id:o.selected_id,offer?'Түрээсийн барааг хүлээн авснаа батална уу.':'Түрээсийн бараа хүлээлцлээ.','/orders/'+o.id]);
 return (await db.query(offer?'UPDATE orders SET handover_requested_at=now() WHERE id=$1 RETURNING *':'UPDATE orders SET handed_over_at=now() WHERE id=$1 RETURNING *',[o.id])).rows[0];
}
async function cancel(db,o,user,action,fail,reason){
 if(action==='handover'||action==='receive')return handover(db,o,user.id,action,fail);
 const assisted=user.role==='admin'&&action==='assist'&&o.status==='selected';
 if(assisted){
   if(!o.cancellation_by||typeof reason!=='string'||reason.trim().length<10||reason.length>1000)
     fail(409,'Хүсэлт болон шийдвэрийн үндэслэл шаардлагатай.');
   const {rows}=await db.query('SELECT id,disabled FROM users WHERE id IN ($1,$2) ORDER BY id FOR SHARE',[o.owner_id,o.selected_id]);
   if(rows.length!==2||!rows.some(x=>x.disabled&&x.id!==o.cancellation_by)||!rows.some(x=>!x.disabled&&x.id===o.cancellation_by))
     fail(409,'Идэвхтэй тал хүсэлт гаргаж, нөгөө талын эрх хаалттай байх шаардлагатай.');
   await db.query("INSERT INTO admin_log(actor,action,subject) VALUES($1,'assisted_cancellation',$2)",[user.id,o.id]);
   action='confirm';
 }
 const uid=user.id;
 const customer=o.owner_id===uid;
 if(!assisted&&!customer&&o.selected_id!==uid)fail(403,'Захиалгын тал биш байна.');
 const event=async kind=>{
   await db.query('INSERT INTO cancellation_events(order_id,actor,action,reason) VALUES($1,$2,$3,$4)',[o.id,uid,kind,assisted?reason.trim():null]);
   if(o.selected_id)await db.query("INSERT INTO notices(uid,body,href) VALUES($1,$2,$3)",[
     assisted?o.cancellation_by:customer?o.selected_id:o.owner_id,({ask:'Цуцлах хүсэлт ирлээ',reject:'Цуцлах хүсэлтийг зогсоолоо',cancel:'Захиалга цуцлагдлаа'})[kind],'/orders/'+o.id]);
 };
 if(o.status==='selected'){
   const pending=o.cancellation_by;
   if(action==='reject'&&pending){
     await event('reject');
     return (await db.query('UPDATE orders SET cancellation_by=NULL WHERE id=$1 RETURNING *',[o.id])).rows[0];
   }
   if(!pending&&action!=='ask'||pending&&(action!=='confirm'||pending===uid))
     fail(409,'Нөгөө талын зөвшөөрөл шаардлагатай.');
   const {rows:[workspace]}=await db.query('SELECT data FROM project_workspaces WHERE order_id=$1 FOR UPDATE',[o.id]);
   const p=workspace?.data;
   const block=await cancellationBlock(db,o,p);
   if(block)fail(409,block);
   if(!pending){
     await event('ask');
     return (await db.query('UPDATE orders SET cancellation_by=$2 WHERE id=$1 RETURNING *',[o.id,uid])).rows[0];
   }
   if(o.reserved_qty!=null){
     const restored=await db.query(`UPDATE listings SET details=jsonb_set(details,'{stock}',to_jsonb((details->>'stock')::numeric+$2::numeric))
       WHERE id=$1 AND kind='Бүтээгдэхүүн' AND unit IS NOT DISTINCT FROM $3 AND details ? 'stock'`,[o.listing_id,o.reserved_qty,o.order_details.unit]);
     if(!restored.rowCount)fail(409,'Зарын нөөцийн тохиргоог сэргээсний дараа цуцална уу.');
   }
 }else if(!customer||!['open','closed'].includes(o.status)||action)fail(409,'Энэ хүсэлтийг цуцлах боломжгүй');
 await event('cancel');
 return (await db.query("UPDATE orders SET status='cancelled',cancelled_at=now(),cancellation_by=NULL WHERE id=$1 RETURNING *",[o.id])).rows[0];
}
module.exports={once,cancel,cancellationBlock};
