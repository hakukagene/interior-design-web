require('reflect-metadata');
const {Controller,Module,Get,Post,Patch,Delete,Req,Res,HttpCode,HttpException}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {randomBytes}=require('node:crypto');
const {pool,tx,init,passwordHash,verifyPassword,hashToken}=require('./db');
const fail=(status,message)=>{throw new HttpException(message,status)};
const q=(sql,args=[])=>pool.query(sql,args);
const one=async(sql,args=[],db=pool)=>(await db.query(sql,args)).rows[0];
const publicUser=u=>({id:u.id,email:u.email,name:u.name,contact:u.contact,role:u.role,avatar:u.avatar,phone:u.phone,verified_email:u.verified_email,prefs:u.prefs});
const providers=['org','free'];
const str=(v,name,max=200,min=1)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,name+' талбар буруу');return v.trim()};
const num=(v,name,min=0,max=2000000000)=>{if(v===''||v===null||typeof v==='boolean'||!Number.isInteger(Number(v))||Number(v)<min||Number(v)>max)fail(400,name+' утга буруу');return Number(v)};
const uuid=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail(400,'ID буруу');return v};
function cookie(req){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('ic_session='))?.slice(11)}
async function user(req,roles){const token=cookie(req);if(!token||!/^[a-f0-9]{64}$/.test(token))fail(401,'Нэвтэрнэ үү');const u=await one('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND NOT u.disabled',[hashToken(token)]);if(!u||live&&(u.is_demo||u.email.endsWith('@demo.invalid')))fail(401,'Нэвтэрнэ үү');if(roles&&!roles.includes(u.role))fail(403,'Эрх хүрэлцэхгүй');return u}
// WEB_ORIGIN may list several exact origins separated by commas (e.g. localhost and a LAN address).
const webOrigins=()=>String(process.env.WEB_ORIGIN||'').split(',').map(o=>o.trim().replace(/\/+$/,'')).filter(Boolean);
function origin(req){if(!req.headers.origin||!webOrigins().includes(req.headers.origin))fail(403,'Origin зөвшөөрөгдөөгүй')}
const cookieOptions={httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true',path:'/',maxAge:7*86400000};
async function loginSession(u,req,res){const old=cookie(req);if(old)await q('DELETE FROM sessions WHERE token_hash=$1',[hashToken(old)]);const token=randomBytes(32).toString('hex');await q("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[hashToken(token),u.id]);res.cookie('ic_session',token,cookieOptions);return publicUser(u)}
async function expire(){await q("UPDATE orders SET status='closed' WHERE type='tender' AND status='open' AND deadline<=now()")}
const live=process.env.NODE_ENV==='production';
const publicOrders=live?'live_orders':'orders';
const visibleUser=live?" AND NOT u.is_demo AND u.email NOT LIKE '%@demo.invalid'":"";
const visibleListing=live?visibleUser+" AND NOT (l.details ? 'sampleKey')":"";
const listingSQL="SELECT l.*,u.name AS provider,u.role AS provider_role FROM listings l JOIN users u ON u.id=l.owner_id"+visibleListing;
function photo(v){
 if(typeof v==='string'&&/^\/api\/media\/[a-f0-9-]{36}$/.test(v))return v;const url=optionalURL(v,'Зураг');
 if(url&&!url.startsWith('https://'))fail(400,'HTTPS холбоос оруулна уу');
 return url;
}
function studioFields(raw){
 const dates=raw.dates??[];
 if(!Array.isArray(dates)||dates.length>366||dates.some(d=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))fail(400,'Огноо буруу');
 return {logo:photo(raw.logo),cover:photo(raw.cover),dates:[...new Set(dates)].sort(),
  ...Object.fromEntries(['team','licenses','regions','rates'].map(k=>[k,str(raw[k]??'',k,800,0)]))};
}
function workFields(work){
 const photos=work?.photos??[];
 if(!Array.isArray(photos)||photos.length>8)fail(400,'Нэг төсөлд 8 хүртэл зураг оруулна уу');
 return {photos:photos.map(photo).filter(Boolean),before:photo(work?.before),after:photo(work?.after),video:photo(work?.video),
 ...Object.fromEntries(['area','budget','duration','materials','partners'].map(k=>[k,str(work?.[k]??'',k,300,0)]))};
}
const providerSQL="SELECT u.is_demo AS demo,EXISTS(SELECT 1 FROM promotions WHERE uid=u.id AND kind='premium' AND expires>now()) premium,EXISTS(SELECT 1 FROM promotions WHERE uid=u.id AND kind='sponsor' AND expires>now()) sponsor,EXISTS(SELECT 1 FROM promotions WHERE uid=u.id AND kind='lead' AND expires>now()) leads,u.id,u.name,u.role,u.contact,(COALESCE(o.verified,false) OR u.freelancer_verified) AS verified,COALESCE(p.studio,'{}'::jsonb) studio,COALESCE(stats.completed,0) completed,stats.rating,COALESCE(stats.review_count,0) review_count,response.minutes,COALESCE(p.bio,'') AS bio,COALESCE(p.location,'') AS location,COALESCE(p.website,'') AS website,COALESCE(p.social,'') AS social,p.experience_years,COALESCE(p.availability,'unspecified') AS availability,COALESCE(p.portfolio,'[]'::jsonb) AS portfolio FROM users u LEFT JOIN organizations o ON o.owner_id=u.id LEFT JOIN provider_profiles p ON p.user_id=u.id LEFT JOIN provider_stats stats ON stats.selected_id=u.id LEFT JOIN provider_replies response ON response.recipient_id=u.id WHERE NOT u.disabled AND u.role IN ('org','free')"+visibleUser;
function optionalURL(value,label){const v=str(value??'',label,500,0);if(!v)return '';try{const url=new URL(v);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error();return url.href}catch{fail(400,label+' — http:// эсвэл https:// холбоос оруулна уу')}}
async function providerDetail(id){const p=await one(providerSQL+' AND u.id=$1',[uuid(id)]);if(!p)fail(404,'Гүйцэтгэгч олдсонгүй');return {...p,listings:(await q(listingSQL+' WHERE l.active AND NOT l.hidden AND NOT u.disabled AND l.owner_id=$1 ORDER BY l.created_at DESC',[p.id])).rows}}
const orderSQL="SELECT o.*,u.name AS customer,s.name AS selected_provider,CASE WHEN o.status='selected' THEN COALESCE(w.data->>'status','planning') END AS project_status,CASE WHEN o.status='selected' THEN COALESCE((SELECT SUM((m->>'weight')::int) FROM jsonb_array_elements(COALESCE(w.data->'milestones','[]'::jsonb)) AS m WHERE m->>'status'='approved'),0)::int END AS project_progress FROM "+publicOrders+" o JOIN users u ON u.id=o.owner_id LEFT JOIN users s ON s.id=o.selected_id LEFT JOIN project_workspaces w ON w.order_id=o.id";
async function access(id,u,db=pool,lock=false){const o=await one('SELECT * FROM orders WHERE id=$1'+(lock?' FOR UPDATE':''),[uuid(id)],db);if(!o||live&&!await one('SELECT id FROM live_orders WHERE id=$1',[o.id],db))fail(404,'Захиалга олдсонгүй');if(u.role==='admin'||o.owner_id===u.id||providers.includes(u.role)&&(o.type!=='direct'||o.target_id===u.id))return o;fail(403,'Захиалгад хандах эрхгүй')}
function maskOrder({request_fingerprint,request_key,...o},u){if(providers.includes(u.role)&&o.selected_id!==u.id)return {...o,selected_id:null,agreed_price:null,selected_provider:null,project_status:null,project_progress:null};return o}
// Bids stay sealed while a tender is open, and permanently if it was cancelled before its deadline.
const sealed=o=>o.type==='tender'&&(o.status==='open'||o.status==='cancelled'&&new Date(o.cancelled_at)<new Date(o.deadline));
async function peers(o,u){if(sealed(o))return [];if(u.id===o.owner_id){const r=await q('SELECT DISTINCT u.id,u.name FROM users u WHERE u.id=$1 OR u.id=$2 OR u.id IN (SELECT provider_id FROM quotes WHERE order_id=$3)',[o.target_id,o.selected_id,o.id]);return r.rows}if(providers.includes(u.role)&&(o.target_id===u.id||o.selected_id===u.id||await one('SELECT id FROM quotes WHERE order_id=$1 AND provider_id=$2',[o.id,u.id]))){return (await q('SELECT id,name FROM users WHERE id=$1',[o.owner_id])).rows}return []}
const {reserve,available,variants,checkEdit}=require('./inventory');
const actions=require('./orderActions');
const {validQuantity,rentalDay,hourly}=require('../../lib/orderRules.cjs');
function listingDetails(b,previous={}){
 const details={};
 const images=str(b.images??'','Зураг',4000,0).split(/\r?\n/).filter(Boolean);
 if(images.length>6)fail(400,'Зургаас олон зураг оруулах боломжгүй');
 if(previous.sampleKey)details.sampleKey=previous.sampleKey;
 details.images=images.map(v=>{
  if(previous.sampleKey&&previous.images?.includes(v)&&/^\/(journey|images\/showcase)\/[\w/-]+\.webp$/.test(v))return v;
  if(typeof v==='string'&&/^\/api\/media\/[a-f0-9-]{36}$/.test(v))return v;const url=optionalURL(v,'Зураг');
  if(!url.startsWith('https://')&&!url.startsWith('/api/media/'))fail(400,'HTTPS зураг оруулна уу');
  return url;
 });
 for(const k of ['colors','sizes','materials','delivery','duration','experience','warranty','deposit','availability']){
  details[k]=str(b[k]??'',k,300,0);
 }
 if(b.stock!=null&&b.stock!==''&&b.kind==='Бүтээгдэхүүн'){
   if(Number(b.stock)!==0&&!validQuantity(b.stock,b.unit))fail(400,'Үлдэгдэл болон нэгжийг шалгана уу.');
   details.stock=Number(b.stock);
 }
 if(b.kind==='Түрээс'&&b.unit&&!hourly(b.unit)&&!/^\/?\s*(хоног|өдөр|day)$/i.test(b.unit.trim()))fail(400,'Түрээсийн нэгжид цаг эсвэл хоног сонгоно уу.');
 if(b.kind==='Түрээс')details.capacity=num(b.capacity||1,'Түрээсийн ширхэг',1,100000);
 if(b.original)details.original=num(b.original,'Хямдралын өмнөх үнэ',num(b.price,'Үнэ')+1);
 if(b.lat||b.lng){
  for(const [k,max] of [['lat',90],['lng',180]]){
   if(!String(b[k]??'').trim()||!(Math.abs(Number(b[k]))<=max))fail(400,'Координат буруу');
   details[k]=Number(b[k]);
  }
 }
 return JSON.stringify(details);
}
function listingValues(b,previous){if(!['Үйлчилгээ','Бүтээгдэхүүн','Түрээс'].includes(b.kind))fail(400,'Төрөл буруу');return [str(b.title,'Нэр'),num(b.cat,'Ангилал',0,5),b.kind,num(b.price,'Үнэ'),str(b.unit||'','Нэгж',50,0),str(b.loc,'Байршил'),str(b.description,'Тайлбар',4000),listingDetails(b,previous)]}
class Api {
 async highlights(){
  // Publish aggregate counts and existing public reviews only. Orders stay private.
  const organizations=await q(`SELECT u.id,u.name FROM users u JOIN organizations org ON org.owner_id=u.id
   WHERE u.role='org' AND org.verified AND NOT u.disabled${visibleUser} ORDER BY u.name,u.id LIMIT 6`);
  const completed=` FROM project_workspaces w JOIN orders o ON o.id=w.order_id
   JOIN users u ON u.id=o.selected_id WHERE w.data->>'status'='completed' AND NOT u.disabled AND u.role IN ('org','free')${visibleUser}`;
  const projects=await q(`SELECT u.id,u.name,count(*)::int AS completed ${completed}
   GROUP BY u.id,u.name ORDER BY completed DESC,u.id LIMIT 3`);
  const reviews=await q(`SELECT u.id,u.name,w.data->'review'->>'comment' AS comment,w.data->'review'->>'rating' AS rating
   ${completed} AND w.data->>'hidden' IS DISTINCT FROM 'true' AND jsonb_typeof(w.data->'review')='object'
   ORDER BY w.data->'review'->>'at' DESC,w.order_id LIMIT 3`);
  return {organizations:organizations.rows,projects:projects.rows,reviews:reviews.rows};
 }
 async health(){await q('SELECT 1');return {ok:true}}
 async register(req,res){origin(req);const b=req.body||{},email=str(b.email,'Имэйл',254).toLowerCase(),pw=str(b.password,'Нууц үг',128,10),name=str(b.name,'Нэр'),role=b.role;if(email.endsWith('@demo.invalid')||email.endsWith('@phone.invalid')||email.endsWith('@deleted.invalid')||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['customer','org','free'].includes(role))fail(400,'Имэйл эсвэл төрөл буруу');const u=await tx(async db=>{const r=await one('INSERT INTO users(email,password_hash,name,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING *',[email,passwordHash(pw),name,role],db);if(!r)fail(409,'Имэйл бүртгэлтэй');if(role==='org')await db.query('INSERT INTO organizations(owner_id,name) VALUES($1,$2)',[r.id,name]);return r});return loginSession(u,req,res)}
 async login(req,res){origin(req);const b=req.body||{},email=str(b.email,'Имэйл',254).toLowerCase(),pw=str(b.password,'Нууц үг',128);const u=await one('SELECT * FROM users WHERE email=$1',[email]);if(!u||u.disabled||live&&(u.is_demo||u.email.endsWith('@demo.invalid'))||!verifyPassword(pw,u.password_hash))fail(401,'Имэйл эсвэл нууц үг буруу');return loginSession(u,req,res)}
 async logout(req,res){origin(req);const t=cookie(req);if(t){const u=await user(req).catch(()=>null);if(u)require('./communications').disconnect(u.id)}if(t)await q('DELETE FROM sessions WHERE token_hash=$1',[hashToken(t)]);res.clearCookie('ic_session',{httpOnly:true,sameSite:'lax',secure:cookieOptions.secure,path:'/'});return {ok:true}}
 async me(req){return publicUser(await user(req))}
 async profile(req){origin(req);const u=await user(req);const name=str(req.body?.name,'Нэр'),contact=str(req.body?.contact||'','Холбоо барих',200,0);return tx(async db=>{const updated=await one('UPDATE users SET freelancer_verified=freelancer_verified AND name=$1,name=$1,contact=$2 WHERE id=$3 RETURNING *',[name,contact,u.id],db);if(u.role==='org')await db.query('UPDATE organizations SET verified=verified AND name=$1,name=$1 WHERE owner_id=$2',[name,u.id]);return publicUser(updated)})}
 async banner(req){
  origin(req);await user(req,['admin']);
  const id=req.body?.id?uuid(req.body.id):null;
  if(id&&!await one('SELECT id FROM listings WHERE active AND id=$1',[id]))fail(404,'Зар олдсонгүй');
  return one('INSERT INTO market_banner(singleton,listing_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET listing_id=excluded.listing_id RETURNING listing_id',[id]);
 }
 async listing(req){const l=await one(listingSQL+' WHERE l.active AND NOT l.hidden AND NOT u.disabled AND l.id=$1',[uuid(req.params.id)]);if(!l)fail(404,'Санал олдсонгүй');return l}
 async provider(req){return providerDetail(req.params.id)}
 async saveProvider(req){
  origin(req);const u=await user(req,providers),b=req.body||{};
  const years=b.experience_years===''||b.experience_years==null?null:num(b.experience_years,'Туршлага',0,100);
  const availability=b.availability||'unspecified';if(!['unspecified','available','busy'].includes(availability))fail(400,'Ажил авах төлөв буруу');
  if(!Array.isArray(b.portfolio)||b.portfolio.length>20)fail(400,'Портфолио хамгийн ихдээ 20 ажил');
  const portfolio=b.portfolio.map(p=>({...workFields(p),title:str(p?.title,'Төслийн нэр',200),description:str(p?.description??'','Төслийн тайлбар',2000,0),year:str(p?.year??'','Он, хугацаа',40,0),url:optionalURL(p?.url,'Төслийн холбоос')}));
  await q('INSERT INTO provider_profiles(user_id,bio,location,website,social,experience_years,availability,portfolio,studio) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb) ON CONFLICT(user_id) DO UPDATE SET bio=EXCLUDED.bio,location=EXCLUDED.location,website=EXCLUDED.website,social=EXCLUDED.social,experience_years=EXCLUDED.experience_years,availability=EXCLUDED.availability,portfolio=EXCLUDED.portfolio,studio=EXCLUDED.studio,updated_at=now()',[u.id,str(b.bio??'','Танилцуулга',4000,0),str(b.location??'','Байршил',200,0),optionalURL(b.website,'Вебсайт'),optionalURL(b.social,'Сошиал холбоос'),years,availability,JSON.stringify(portfolio),JSON.stringify(studioFields(b.studio||{}))]);
  return providerDetail(u.id);
 }
 async addListing(req){origin(req);const u=await user(req,providers);return one('INSERT INTO listings(owner_id,title,cat,kind,price,unit,loc,description,details) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[u.id,...listingValues(req.body||{})])}
 async editListing(req){origin(req);const u=await user(req,providers);return tx(async db=>{const old=await one('SELECT * FROM listings WHERE id=$1 AND owner_id=$2 FOR UPDATE',[uuid(req.params.id),u.id],db);if(!old)fail(404,'Санал олдсонгүй');if(req.body?.priorStock!=null&&String(old.details.stock??'')!==String(req.body.priorStock))fail(409,'Үлдэгдэл өөрчлөгдсөн. Зарыг дахин нээнэ үү.');const values=listingValues(req.body||{},old.details);await checkEdit(db,old,values,fail);const l=await one(`UPDATE listings SET title=$3,cat=$4,kind=$5,price=$6,unit=$7,loc=$8,description=$9,details=$10,history=CASE WHEN price<>$6 THEN jsonb_build_array(jsonb_build_object('price',price,'until',now())) || (history - 19) ELSE history END WHERE id=$1 AND owner_id=$2 AND active AND details=$11::jsonb RETURNING *`,[uuid(req.params.id),u.id,...values,old.details],db);if(!l)fail(409,'Зар өөрчлөгдсөн байна. Дахин нээж шалгана уу.');return l})}
 async removeListing(req){origin(req);const u=await user(req,providers);const r=await q('UPDATE listings SET active=false WHERE id=$1 AND owner_id=$2 AND active',[uuid(req.params.id),u.id]);if(!r.rowCount)fail(404,'Санал олдсонгүй');return {ok:true}}
 async opportunities(){await expire();return (await q("SELECT id,type,title,cat,budget,loc,description,deadline,status FROM "+publicOrders+" WHERE type<>'direct' AND status='open' ORDER BY created_at DESC")).rows}
 async orders(req){const u=await user(req);await expire();const where=u.role==='admin'?'':u.role==='customer'?' WHERE o.owner_id=$1':" WHERE o.type<>'direct' OR o.target_id=$1";const quoted=new Set(providers.includes(u.role)?(await q('SELECT order_id FROM quotes WHERE provider_id=$1',[u.id])).rows.map(r=>r.order_id):[]);return (await q(orderSQL+where+' ORDER BY o.created_at DESC',u.role==='admin'?[]:[u.id])).rows.map(o=>({...maskOrder(o,u),quoted:quoted.has(o.id)}))}
 async newOrder(req){origin(req);const u=await user(req,['customer']),b=req.body||{};return tx(db=>actions.once(db,u.id,b,async()=>{if(!['direct','rfq','tender'].includes(b.type))fail(400,'Төрөл буруу');let l=null,target=null,deadline=null;if(b.type==='direct'){if(b.listing_id){l=await one('SELECT listings.*,users.is_demo FROM listings JOIN users ON users.id=listings.owner_id WHERE listings.id=$1 AND listings.active AND NOT listings.hidden AND NOT users.disabled FOR SHARE OF listings',[uuid(b.listing_id)],db);if(!l)fail(404,'Санал олдсонгүй');if(l.is_demo||l.details.sampleKey)fail(400,'Жишээ зарын захиалга илгээх боломжгүй.');
  if(!validQuantity(b.quantity??1,l.unit,l.details.stock))fail(400,'Тоо хэмжээ, нэгж, үлдэгдлийг шалгана уу.');
  target=l.owner_id}else{const p=await one("SELECT id,is_demo FROM users WHERE id=$1 AND NOT disabled AND role IN ('org','free')",[uuid(b.provider_id)],db);if(p?.is_demo)fail(400,'Жишээ гүйцэтгэгчид хүсэлт илгээх боломжгүй.');if(!p)fail(404,'Гүйцэтгэгч олдсонгүй');target=p.id}}if(b.type==='tender'){if(!rentalDay(b.deadline))fail(400,'Хаах огноо буруу');deadline=new Date(b.deadline+'T23:59:59+08:00');if(!Number.isFinite(+deadline)||deadline<=new Date())fail(400,'Ирээдүйн огноо сонгоно уу')}const details=l?{kind:l.kind,tracks_stock:l.details.stock!=null,variants:variants(l,b.options,fail),rental_time:l.kind==='Түрээс'&&hourly(l.unit)?b.rental_time:null,quantity:Number(b.quantity??1),unit:l.unit,price:l.price,options:str(b.options||'','Сонголт',2000,0),rental_day:l.kind==='Түрээс'?b.rental_day:null}:{};
  if(l?.kind==='Түрээс'){
    await available(db,l.id,details,l.details.capacity??1,fail);
    const [start,end]=require('./inventory').interval(details);
    Object.assign(details,{rental_start:new Date(start).toISOString(),rental_end:new Date(end).toISOString(),rental_zone:'Asia/Ulaanbaatar'});
  }
  const created=await one('INSERT INTO orders(owner_id,target_id,listing_id,type,title,cat,budget,loc,description,deadline,order_details) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *',[u.id,target,l?.id||null,b.type,str(b.title,'Нэр'),l?.cat??num(b.cat,'Ангилал',0,5),num(b.budget,'Төсөв'),str(b.loc,'Байршил'),str(b.description,'Тайлбар',6000),deadline,details],db);return b.type==='tender'?tender.configure(db,created,b):created},fail,uuid))}
 async order(req){const u=await user(req);await expire();const o=await access(req.params.id,u);let sql='SELECT q.*,u.name AS provider,p.experience_years,(COALESCE(org.verified,false) OR u.freelancer_verified) AS provider_verified FROM quotes q JOIN users u ON u.id=q.provider_id LEFT JOIN provider_profiles p ON p.user_id=u.id LEFT JOIN organizations org ON org.owner_id=u.id WHERE q.order_id=$1',args=[o.id];if(u.id===o.owner_id&&!sealed(o)){}else if(providers.includes(u.role)){sql+=' AND q.provider_id=$2';args.push(u.id)}else{sql+=' AND false'}const quotes=(await q(sql,args)).rows;const party=u.id===o.owner_id||u.id===o.selected_id;
 const workspace=party&&o.selected_id?await one("SELECT data FROM project_workspaces WHERE order_id=$1",[o.id]):null;
 const cancellation_block=party&&o.status==='selected'?await actions.cancellationBlock(pool,o,workspace?.data):null;
 const archive=party&&o.status==='cancelled'&&workspace?{journal:workspace.data.journal||[],costs:workspace.data.costs||[],events:workspace.data.events||[]}:null;
 return {...maskOrder(o,u),project_status:workspace?.data.status,cancellation_block,archive,quotes,peers:await peers(o,u),...await tender.info(o)}}
 async quote(req){origin(req);const u=await user(req,providers),b=req.body||{};await expire();return tx(async db=>{const o=await access(req.params.id,u,db,true);if(o.status!=='open'||o.deadline&&new Date(o.deadline)<=new Date())fail(409,'Хүсэлт хаагдсан');const r=await one('INSERT INTO quotes(order_id,provider_id,price,days,description,warranty_months) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(order_id,provider_id) DO NOTHING RETURNING *',[o.id,u.id,num(b.price,'Үнэ',1),num(b.days,'Хугацаа',1,3650),str(b.description,'Тайлбар',4000),b.warranty_months==null||b.warranty_months===''?null:num(b.warranty_months,'Баталгаа',0,1200)],db);if(!r)fail(409,'Өмнө нь санал илгээсэн');return r})}
 async editQuote(req){origin(req);const u=await user(req,providers),b=req.body||{};await expire();return tx(async db=>{const o=await access(req.params.id,u,db,true);if(o.status!=='open'||o.deadline&&new Date(o.deadline)<=new Date())fail(409,'Хүсэлт хаагдсан тул саналаа засах боломжгүй');const r=await one('UPDATE quotes SET price=$3,days=$4,description=$5,warranty_months=$6,version=version+1 WHERE order_id=$1 AND provider_id=$2 RETURNING *',[o.id,u.id,num(b.price,'Үнэ',1),num(b.days,'Хугацаа',1,3650),str(b.description,'Тайлбар',4000),b.warranty_months==null||b.warranty_months===''?null:num(b.warranty_months,'Баталгаа',0,1200)],db);if(!r)fail(404,'Илгээсэн санал олдсонгүй');return r})}
 async cancelOrder(req){
  origin(req);const u=await user(req);await expire();
  return tx(async db=>actions.cancel(db,await access(req.params.id,u,db,true),u,req.body?.action,fail,req.body?.reason))
 }
 async declineOrder(req){origin(req);const u=await user(req,providers);return tx(async db=>{const o=await access(req.params.id,u,db,true);if(o.type!=='direct'||o.target_id!==u.id||o.status!=='open')fail(409,'Энэ хүсэлтээс татгалзах боломжгүй');return one("UPDATE orders SET status='declined' WHERE id=$1 RETURNING *",[o.id],db)})}
 async accept(req){origin(req);const u=await user(req,['customer']);await expire();return tx(async db=>{const o=await access(req.params.id,u,db,true);if(o.owner_id!==u.id||o.type==='tender'&&o.status!=='closed'||o.type!=='tender'&&o.status!=='open')fail(409,'Сонгох боломжгүй');const offer=await one('SELECT * FROM quotes WHERE id=$1 AND order_id=$2',[uuid(req.body?.quote_id),o.id],db);if(!offer)fail(404,'Санал олдсонгүй');if(offer.version!==req.body?.version)fail(409,'Гүйцэтгэгч саналаа өөрчилсөн байна. Шинэ үнэ, нөхцөлийг шалгаад дахин сонгоно уу');if(!await one("SELECT id FROM users WHERE id=$1 AND NOT disabled AND NOT is_demo AND deleted_at IS NULL AND role IN ('org','free') FOR SHARE",[offer.provider_id],db))fail(409,'Гүйцэтгэгч идэвхгүй эсвэл жишээ бүртгэл байна. Өөр санал сонгоно уу.');await reserve(db,o,fail);if(o.type==='tender')await tender.alert(db,o.id,'Таны санал энэ удаа шалгарсангүй.',offer.provider_id);return one("UPDATE orders SET status='selected',selected_id=$1,agreed_price=$2 WHERE id=$3 RETURNING *",[offer.provider_id,offer.price,o.id],db)})}
 async conversations(req){const u=await user(req);return (await q(`SELECT t.*,p.name AS peer,o.title,o.type,(SELECT count(*)::int FROM messages m WHERE m.order_id=t.order_id AND m.sender_id=t.peer_id AND m.recipient_id=$1 AND m.read_at IS NULL) AS unread
  FROM (SELECT DISTINCT ON (m.order_id,x.peer_id) m.order_id,x.peer_id,m.body,m.created_at,m.sender_id=$1 AS mine FROM messages m CROSS JOIN LATERAL (SELECT CASE WHEN m.sender_id=$1 THEN m.recipient_id ELSE m.sender_id END AS peer_id) x WHERE m.sender_id=$1 OR m.recipient_id=$1 ORDER BY m.order_id,x.peer_id,m.created_at DESC) t
  JOIN users p ON p.id=t.peer_id JOIN orders o ON o.id=t.order_id ORDER BY t.created_at DESC`,[u.id])).rows}
 async adminUsers(req){await user(req,['admin']);return (await q('SELECT u.id,u.name,u.email,u.contact,u.role,u.created_at,(COALESCE(o.verified,false) OR u.freelancer_verified) verified FROM users u LEFT JOIN organizations o ON o.owner_id=u.id ORDER BY u.created_at DESC')).rows}
 async verifyOrganization(req){origin(req);await user(req,['admin']);if(typeof req.body?.verified!=='boolean')fail(400,'Баталгаажуулалтын утга буруу');const freelancer=await one("UPDATE users SET freelancer_verified=$2 WHERE id=$1 AND role='free' AND name=$3 RETURNING id,freelancer_verified AS verified",[uuid(req.params.id),req.body.verified,str(req.body.name,'Нэр')]);
 if(freelancer)return freelancer;
 const o=await one('UPDATE organizations SET verified=$2 WHERE owner_id=$1 AND name=$3 RETURNING owner_id AS id,verified',[uuid(req.params.id),req.body.verified,str(req.body.name,'Нэр')]);if(!o)fail(409,'Гүйцэтгэгч олдсонгүй эсвэл нэр нь өөрчлөгдсөн. Жагсаалтаа шинэчилнэ үү');return o}
}
Object.assign(Api.prototype,require('./lifecycle').createLifecycle({q,one,tx,user,origin,fail,str,num,uuid}));
Object.assign(Api.prototype,require('./catalog')({q,num,str,listingSQL,providerSQL,visibleListing}));
Controller('api')(Api);
const tender=require('./tender')({q,one,tx,user,origin,fail,str,num,uuid,access,expire,providers});
Object.assign(Api.prototype,tender.handlers);
const routes=[
 [Get,'orders/:id/files/:file','tenderFile'],[Post,'orders/:id/tender','tenderUpdate'],
 [Get,'tender-alerts','tenderAlerts'],[Post,'tender-alerts/:id/read','readTenderAlert'],
 [Get,'health','health'],[Get,'highlights','highlights'],[Post,'auth/register','register',true],[Post,'auth/login','login',true],[Post,'auth/logout','logout',true],[Get,'auth/me','me'],[Patch,'profile','profile'],
 [Patch,'admin/banner','banner'],[Get,'listings','listings'],[Get,'listings/:id','listing'],[Get,'providers','providerDirectory'],[Patch,'provider-profile','saveProvider'],[Get,'providers/:id','provider'],[Post,'listings','addListing'],[Patch,'listings/:id','editListing'],[Delete,'listings/:id','removeListing'],[Get,'opportunities','opportunities'],
 [Get,'customer-plan','getPlan'],[Patch,'customer-plan','savePlan'],[Post,'customer-plan/publish','publishPlan'],[Get,'projects/:id/photos/:photo','projectPhoto'],[Get,'projects/:id','getProject'],[Patch,'projects/:id','changeProject'],[Get,'providers/:id/reviews','publicReviews'],[Get,'orders','orders'],[Post,'orders','newOrder'],[Get,'orders/:id','order'],[Post,'orders/:id/quotes','quote'],[Patch,'orders/:id/quotes','editQuote'],[Post,'orders/:id/cancel','cancelOrder'],[Post,'orders/:id/decline','declineOrder'],[Post,'orders/:id/accept','accept'],[Get,'conversations','conversations'],[Get,'admin/users','adminUsers'],[Patch,'admin/organizations/:id','verifyOrganization']
];
for(const [verb,path,name,response] of routes){const d=Object.getOwnPropertyDescriptor(Api.prototype,name);verb(path)(Api.prototype,name,d);Req()(Api.prototype,name,0);if(response){Res({passthrough:true})(Api.prototype,name,1);HttpCode(200)(Api.prototype,name,d)}}
const features=require('./modules')({q,one,tx,user,origin,fail,str,num,uuid,access,peers,publicUser,loginSession,disconnect:require('./communications').disconnect});
class AppModule{} Module({imports:features.imports,controllers:[Api]})(AppModule);
async function main(){if(!webOrigins().length)throw Error('WEB_ORIGIN is required');await init();const app=await NestFactory.create(AppModule);
 features.install(app.getHttpServer());
 const limits=new Map();
 setInterval(()=>limits.clear(),60000).unref();
 app.use((req,res,next)=>{
      const start=Date.now();
    res.once('finish',()=>{
      const elapsed=Date.now()-start;
      if(res.statusCode>=500||elapsed>=1500)console.warn(JSON.stringify({event:'api',method:req.method,route:req.route?.path,status:res.statusCode,elapsed}));
    });
    const key=cookie(req)&&/^[a-f0-9]{64}$/.test(cookie(req))?hashToken(cookie(req)):req.ip;
  const auth=req.path.startsWith('/api/auth/')&&req.method==='POST',file=req.path==='/api/media';
  const bucket=auth?'auth:'+req.ip:file?'media:'+key:key;
  if(!limits.has(bucket)&&limits.size>25000)return res.sendStatus(429);
  const count=(limits.get(bucket)||0)+1;limits.set(bucket,count);
  if(count>(auth?30:file?20:600))return res.status(429).json({message:'Түр хүлээгээд дахин оролдоно уу'});
  next();
 });
 const uploads=require('express').json({limit:'9mb'});
 app.use((req,res,next)=>(req.method==='POST'&&['/api/orders','/api/media'].includes(req.path)||req.method==='PATCH'&&/^\/api\/projects\/[a-f0-9-]+$/i.test(req.path))?uploads(req,res,next):next());app.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next()});app.enableShutdownHooks();await app.listen(Number(process.env.PORT||4000),'0.0.0.0')}
main().catch(e=>{console.error(e);process.exit(1)});




