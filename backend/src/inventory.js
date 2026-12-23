const {validQuantity,rentalDay,hourly,interval}=require('../../lib/orderRules.cjs');

function variants(item,options,fail,previous={}){
 const selected={};
 for(const [key,label] of Object.entries({colors:'Өнгө',sizes:'Хэмжээ',materials:'Материал'})){
   const allowed=(item.details[key]||'').split(',').map(x=>x.trim()).filter(Boolean);
   const value=previous[key]||String(options||'').split(' · ').find(x=>x.startsWith(label+': '))?.slice(label.length+2);
   if(!allowed.length&&!value)continue;
   if(!value||!allowed.includes(value))fail(409,label+' өөрчлөгдсөн байна. Зараас дахин сонгоно уу.');
   selected[key]=value;
 }
 return selected;
}

// Half-open intervals. Returns free capacity before simultaneous pickups.
async function peak(db,id,start,end){
 const {rows}=await db.query(`SELECT order_details FROM orders WHERE listing_id=$1
   AND status='selected' AND order_details->>'rental_day' IS NOT NULL`,[id]);
 const events=[];
 for(const row of rows){
   const [from,to]=interval(row.order_details);
   if(from<end&&to>start)events.push([from,1],[to,-1]);
 }
 let busy=0,max=0;
 for(const [,delta] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
   busy+=delta;max=Math.max(max,busy);
 }
 return max;
}
async function available(db,id,d,capacity,fail){
 const [start,end]=interval(d);
 if(!rentalDay(d.rental_day)||!Number.isInteger(d.quantity)||d.quantity<1||d.quantity>36500||
    !Number.isFinite(end)||hourly(d.unit)&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.rental_time)||start<=Date.now()))
    fail(400,'Түрээсийн өдөр, эхлэх цаг, хугацааг шалгана уу.');
 if(await peak(db,id,start,end)>=capacity)fail(409,'Энэ хугацаанд сул ширхэг хүрэлцэхгүй байна. Өөр хугацаа сонгоно уу.');
}
async function checkEdit(db,old,values,fail){
 const details=JSON.parse(values[7]);
 if(old.kind==='Түрээс'){
   const n=await peak(db,old.id,Date.now(),Infinity);
   if(n&&(values[2]!==old.kind||values[4]!==old.unit||details.capacity<n))
     fail(409,'Батлагдсан түрээс давхцаж байна. Хамгийн багадаа '+n+' ширхэг шаардлагатай.');
 }
 if(old.kind==='Бүтээгдэхүүн'&&old.details.stock!=null&&
    (details.stock==null||values[2]!==old.kind||values[4]!==old.unit)&&
    (await db.query("SELECT 1 FROM orders WHERE listing_id=$1 AND status='open' LIMIT 1",[old.id])).rowCount)
   fail(409,'Нээлттэй захиалгаа шийдвэрлэсний дараа нөөцийн хяналт, төрөл эсвэл нэгжийг өөрчилнө үү.');
 if(old.kind==='Бүтээгдэхүүн'&&(values[2]!==old.kind||values[4]!==old.unit||details.stock==null)&&
   (await db.query("SELECT 1 FROM orders o LEFT JOIN project_workspaces w ON w.order_id=o.id WHERE o.listing_id=$1 AND o.status='selected' AND o.reserved_qty IS NOT NULL AND COALESCE(w.data->>'status','planning')<>'completed' LIMIT 1",[old.id])).rowCount)
   fail(409,'Захиалга дуусах хүртэл нэгж болон нөөцийн бүртгэлээ хэвээр үлдээнэ үү.');
}

async function reserve(db,o,fail){
 if(!o.listing_id)return;
 const {rows:[item]}=await db.query('SELECT * FROM listings WHERE id=$1 FOR UPDATE',[o.listing_id]);
 if(!item?.active||item.hidden||item.details.sampleKey)fail(409,'Зар идэвхгүй байна.');
 const d=o.order_details||{};
 if((d.kind&&d.kind!==item.kind)||(d.unit!=null&&d.unit!==item.unit))
   fail(409,'Зарын төрөл эсвэл нэгж өөрчлөгдсөн. Хүсэлтээ шинэчилнэ үү.');
 variants(item,d.options,fail,d.variants);
 if(item.kind==='Түрээс')return available(db,item.id,d,item.details.capacity??1,fail);
 if(d.tracks_stock&&item.details.stock==null)fail(409,'Зарын нөөцийн хяналт өөрчлөгдсөн байна.');
 if(item.kind!=='Бүтээгдэхүүн'||item.details.stock==null)return;
 if(!validQuantity(d.quantity,item.unit,item.details.stock))
   fail(409,'Үлдэгдэл хүрэлцэхгүй эсвэл захиалгын хэмжээ тодорхойгүй байна.');
 const left=(Math.round(item.details.stock*100)-Math.round(d.quantity*100))/100;
 await db.query("UPDATE listings SET details=jsonb_set(details,'{stock}',to_jsonb($2::numeric)) WHERE id=$1",[item.id,left]);
 await db.query('UPDATE orders SET reserved_qty=$2 WHERE id=$1',[o.id,d.quantity]);
}
module.exports={reserve,available,checkEdit,variants,interval};
