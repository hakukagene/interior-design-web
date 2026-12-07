require('reflect-metadata');
const {Controller,Module,Get,Post,Patch,Delete,Req,Res,HttpCode,HttpException}=require('@nestjs/common');
const {NestFactory}=require('@nestjs/core');
const {randomBytes}=require('node:crypto');
const {pool,tx,init,passwordHash,verifyPassword,hashToken}=require('./db');
const fail=(status,message)=>{throw new HttpException(message,status)};
const q=(sql,args=[])=>pool.query(sql,args);
const one=async(sql,args=[],db=pool)=>(await db.query(sql,args)).rows[0];
const publicUser=u=>({id:u.id,email:u.email,name:u.name,contact:u.contact,role:u.role});
const providers=['org','free'];
const str=(v,name,max=200,min=1)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,name+' талбар буруу');return v.trim()};
const num=(v,name,min=0,max=2000000000)=>{if(v===''||v===null||typeof v==='boolean'||!Number.isInteger(Number(v))||Number(v)<min||Number(v)>max)fail(400,name+' утга буруу');return Number(v)};
const uuid=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))fail(400,'ID буруу');return v};
function cookie(req){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('ic_session='))?.slice(11)}
async function user(req,roles){const token=cookie(req);if(!token||!/^[a-f0-9]{64}$/.test(token))fail(401,'Нэвтэрнэ үү');const u=await one('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now()',[hashToken(token)]);if(!u)fail(401,'Нэвтэрнэ үү');if(roles&&!roles.includes(u.role))fail(403,'Эрх хүрэлцэхгүй');return u}
function origin(req){if(req.headers.origin!==process.env.WEB_ORIGIN)fail(403,'Origin зөвшөөрөгдөөгүй')}
const cookieOptions={httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true',path:'/',maxAge:7*86400000};
async function loginSession(u,req,res){const old=cookie(req);if(old)await q('DELETE FROM sessions WHERE token_hash=$1',[hashToken(old)]);const token=randomBytes(32).toString('hex');await q("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[hashToken(token),u.id]);res.cookie('ic_session',token,cookieOptions);return publicUser(u)}
async function expire(){await q("UPDATE orders SET status='closed' WHERE type='tender' AND status='open' AND deadline<=now()")}
const listingSQL="SELECT l.*,u.name AS provider,u.role AS provider_role FROM listings l JOIN users u ON u.id=l.owner_id";
const providerSQL="SELECT u.id,u.name,u.role,u.contact,COALESCE(o.verified,false) AS verified,COALESCE(p.bio,'') AS bio,COALESCE(p.location,'') AS location,COALESCE(p.website,'') AS website,COALESCE(p.social,'') AS social,p.experience_years,COALESCE(p.availability,'unspecified') AS availability,COALESCE(p.portfolio,'[]'::jsonb) AS portfolio FROM users u LEFT JOIN organizations o ON o.owner_id=u.id LEFT JOIN provider_profiles p ON p.user_id=u.id WHERE u.role IN ('org','free')";
function optionalURL(value,label){const v=str(value??'',label,500,0);if(!v)return '';try{const url=new URL(v);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error();return url.href}catch{fail(400,label+' — http:// эсвэл https:// холбоос оруулна уу')}}
async function providerDetail(id){const p=await one(providerSQL+' AND u.id=$1',[uuid(id)]);if(!p)fail(404,'Гүйцэтгэгч олдсонгүй');return {...p,listings:(await q(listingSQL+' WHERE l.active AND l.owner_id=$1 ORDER BY l.created_at DESC',[p.id])).rows}}
const orderSQL="SELECT o.*,u.name AS customer,s.name AS selected_provider FROM orders o JOIN users u ON u.id=o.owner_id LEFT JOIN users s ON s.id=o.selected_id";
async function access(id,u,db=pool,lock=false){const o=await one('SELECT * FROM orders WHERE id=$1'+(lock?' FOR UPDATE':''),[uuid(id)],db);if(!o)fail(404,'Захиалга олдсонгүй');if(u.role==='admin'||o.owner_id===u.id||providers.includes(u.role)&&(o.type!=='direct'||o.target_id===u.id))return o;fail(403,'Захиалгад хандах эрхгүй')}
function maskOrder(o,u){if(providers.includes(u.role)&&o.selected_id!==u.id)return {...o,selected_id:null,agreed_price:null,selected_provider:null};return o}
async function peers(o,u){if(o.type==='tender'&&o.status==='open')return [];if(u.id===o.owner_id){const r=await q('SELECT DISTINCT u.id,u.name FROM users u WHERE u.id=$1 OR u.id=$2 OR u.id IN (SELECT provider_id FROM quotes WHERE order_id=$3)',[o.target_id,o.selected_id,o.id]);return r.rows}if(providers.includes(u.role)&&(o.target_id===u.id||o.selected_id===u.id||await one('SELECT id FROM quotes WHERE order_id=$1 AND provider_id=$2',[o.id,u.id]))){return (await q('SELECT id,name FROM users WHERE id=$1',[o.owner_id])).rows}return []}
class Api {
 async health(){await q('SELECT 1');return {ok:true}}
 async register(req,res){origin(req);const b=req.body||{},email=str(b.email,'Имэйл',254).toLowerCase(),pw=str(b.password,'Нууц үг',128,10),name=str(b.name,'Нэр'),role=b.role;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['customer','org','free'].includes(role))fail(400,'Имэйл эсвэл төрөл буруу');const u=await tx(async db=>{const r=await one('INSERT INTO users(email,password_hash,name,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING *',[email,passwordHash(pw),name,role],db);if(!r)fail(409,'Имэйл бүртгэлтэй');if(role==='org')await db.query('INSERT INTO organizations(owner_id,name) VALUES($1,$2)',[r.id,name]);return r});return loginSession(u,req,res)}
 async login(req,res){origin(req);const b=req.body||{},email=str(b.email,'Имэйл',254).toLowerCase(),pw=str(b.password,'Нууц үг',128);const u=await one('SELECT * FROM users WHERE email=$1',[email]);if(!u||!verifyPassword(pw,u.password_hash))fail(401,'Имэйл эсвэл нууц үг буруу');return loginSession(u,req,res)}
 async logout(req,res){origin(req);const t=cookie(req);if(t)await q('DELETE FROM sessions WHERE token_hash=$1',[hashToken(t)]);res.clearCookie('ic_session',{httpOnly:true,sameSite:'lax',secure:cookieOptions.secure,path:'/'});return {ok:true}}
 async me(req){return publicUser(await user(req))}
 async profile(req){origin(req);const u=await user(req);const name=str(req.body?.name,'Нэр'),contact=str(req.body?.contact||'','Холбоо барих',200,0);return tx(async db=>{const updated=await one('UPDATE users SET name=$1,contact=$2 WHERE id=$3 RETURNING *',[name,contact,u.id],db);if(u.role==='org')await db.query('UPDATE organizations SET name=$1 WHERE owner_id=$2',[name,u.id]);return publicUser(updated)})}
 async listings(){return (await q(listingSQL+' WHERE l.active ORDER BY l.created_at DESC')).rows}
 async listing(req){const l=await one(listingSQL+' WHERE l.active AND l.id=$1',[uuid(req.params.id)]);if(!l)fail(404,'Санал олдсонгүй');return l}
 async providerDirectory(){
  const rows=(await q(providerSQL+' ORDER BY u.name,u.id')).rows;
  const listings=(await q(listingSQL+' WHERE l.active ORDER BY l.created_at DESC')).rows;
  const grouped=new Map();
  for(const l of listings){if(!grouped.has(l.owner_id))grouped.set(l.owner_id,[]);grouped.get(l.owner_id).push(l)}
  return rows.map(({portfolio,contact,website,social,...p})=>{const ls=grouped.get(p.id)||[];return {...p,portfolio_count:portfolio.length,listing_count:ls.length,categories:[...new Set(ls.map(l=>l.cat))],locations:[...new Set([p.location,...ls.map(l=>l.loc)].filter(Boolean))]}});
 }
 async provider(req){return providerDetail(req.params.id)}
 async saveProvider(req){
  origin(req);const u=await user(req,providers),b=req.body||{};
  const years=b.experience_years===''||b.experience_years==null?null:num(b.experience_years,'Туршлага',0,100);
  const availability=b.availability||'unspecified';if(!['unspecified','available','busy'].includes(availability))fail(400,'Ажил авах төлөв буруу');
  if(!Array.isArray(b.portfolio)||b.portfolio.length>20)fail(400,'Портфолио хамгийн ихдээ 20 ажил');
  const portfolio=b.portfolio.map(p=>({title:str(p?.title,'Төслийн нэр',200),description:str(p?.description??'','Төслийн тайлбар',2000,0),year:str(p?.year??'','Он, хугацаа',40,0),url:optionalURL(p?.url,'Төслийн холбоос')}));
  await q('INSERT INTO provider_profiles(user_id,bio,location,website,social,experience_years,availability,portfolio) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb) ON CONFLICT(user_id) DO UPDATE SET bio=EXCLUDED.bio,location=EXCLUDED.location,website=EXCLUDED.website,social=EXCLUDED.social,experience_years=EXCLUDED.experience_years,availability=EXCLUDED.availability,portfolio=EXCLUDED.portfolio,updated_at=now()',[u.id,str(b.bio??'','Танилцуулга',4000,0),str(b.location??'','Байршил',200,0),optionalURL(b.website,'Вебсайт'),optionalURL(b.social,'Сошиал холбоос'),years,availability,JSON.stringify(portfolio)]);
  return providerDetail(u.id);
 }
 async addListing(req){origin(req);const u=await user(req,providers),b=req.body||{};if(!['Үйлчилгээ','Бүтээгдэхүүн','Түрээс'].includes(b.kind))fail(400,'Төрөл буруу');return one('INSERT INTO listings(owner_id,title,cat,kind,price,unit,loc,description) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[u.id,str(b.title,'Нэр'),num(b.cat,'Ангилал',0,5),b.kind,num(b.price,'Үнэ'),str(b.unit||'','Нэгж',50,0),str(b.loc,'Байршил'),str(b.description,'Тайлбар',4000)])}
 async removeListing(req){origin(req);const u=await user(req,providers);const r=await q('UPDATE listings SET active=false WHERE id=$1 AND owner_id=$2 AND active',[uuid(req.params.id),u.id]);if(!r.rowCount)fail(404,'Санал олдсонгүй');return {ok:true}}
 async opportunities(){await expire();return (await q("SELECT id,type,title,cat,budget,loc,description,deadline,status FROM orders WHERE type<>'direct' AND status='open' ORDER BY created_at DESC")).rows}
 async orders(req){const u=await user(req);await expire();const where=u.role==='admin'?'':u.role==='customer'?' WHERE o.owner_id=$1':" WHERE o.type<>'direct' OR o.target_id=$1";return (await q(orderSQL+where+' ORDER BY o.created_at DESC',u.role==='admin'?[]:[u.id])).rows.map(o=>maskOrder(o,u))}
 async newOrder(req){origin(req);const u=await user(req,['customer']),b=req.body||{};if(!['direct','rfq','tender'].includes(b.type))fail(400,'Төрөл буруу');let l=null,target=null,deadline=null;if(b.type==='direct'){if(b.listing_id){l=await one('SELECT * FROM listings WHERE id=$1 AND active',[uuid(b.listing_id)]);if(!l)fail(404,'Санал олдсонгүй');target=l.owner_id}else{const p=await one("SELECT id FROM users WHERE id=$1 AND role IN ('org','free')",[uuid(b.provider_id)]);if(!p)fail(404,'Гүйцэтгэгч олдсонгүй');target=p.id}}if(b.type==='tender'){if(typeof b.deadline!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.deadline))fail(400,'Хаах огноо буруу');deadline=new Date(b.deadline+'T23:59:59+08:00');if(!Number.isFinite(+deadline)||deadline<=new Date())fail(400,'Ирээдүйн огноо сонгоно уу')}return one('INSERT INTO orders(owner_id,target_id,listing_id,type,title,cat,budget,loc,description,deadline) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',[u.id,target,l?.id||null,b.type,str(b.title,'Нэр'),l?.cat??num(b.cat,'Ангилал',0,5),num(b.budget,'Төсөв'),str(b.loc,'Байршил'),str(b.description,'Тайлбар',6000),deadline])}
 async order(req){const u=await user(req);await expire();const o=await access(req.params.id,u);let sql='SELECT q.*,u.name AS provider FROM quotes q JOIN users u ON u.id=q.provider_id WHERE q.order_id=$1',args=[o.id];if(u.id===o.owner_id&&(o.type!=='tender'||o.status!=='open')){}else if(providers.includes(u.role)){sql+=' AND q.provider_id=$2';args.push(u.id)}else{sql+=' AND false'}const quotes=(await q(sql,args)).rows;return {...maskOrder(o,u),quotes,peers:await peers(o,u)}}
 async quote(req){origin(req);const u=await user(req,providers),b=req.body||{};await expire();return tx(async db=>{const o=await access(req.params.id,u,db,true);if(o.status!=='open'||o.deadline&&new Date(o.deadline)<=new Date())fail(409,'Хүсэлт хаагдсан');const r=await one('INSERT INTO quotes(order_id,provider_id,price,days,description) VALUES($1,$2,$3,$4,$5) ON CONFLICT(order_id,provider_id) DO NOTHING RETURNING *',[o.id,u.id,num(b.price,'Үнэ',1),num(b.days,'Хугацаа',1,3650),str(b.description,'Тайлбар',4000)],db);if(!r)fail(409,'Өмнө нь санал илгээсэн');return r})}
 async accept(req){origin(req);const u=await user(req,['customer']);await expire();return tx(async db=>{const o=await access(req.params.id,u,db,true);if(o.owner_id!==u.id||o.type==='tender'&&o.status!=='closed'||o.type!=='tender'&&o.status!=='open')fail(409,'Сонгох боломжгүй');const offer=await one('SELECT * FROM quotes WHERE id=$1 AND order_id=$2',[uuid(req.body?.quote_id),o.id],db);if(!offer)fail(404,'Санал олдсонгүй');return one("UPDATE orders SET status='selected',selected_id=$1,agreed_price=$2 WHERE id=$3 RETURNING *",[offer.provider_id,offer.price,o.id],db)})}
 async chat(req){const u=await user(req);const o=await access(req.params.id,u);const p=uuid(req.query.peer);if(!(await peers(o,u)).some(x=>x.id===p))fail(403,'Чатын эрхгүй');return (await q('SELECT m.*,u.name AS sender FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.order_id=$1 AND ((m.sender_id=$2 AND m.recipient_id=$3) OR (m.sender_id=$3 AND m.recipient_id=$2)) ORDER BY m.created_at',[o.id,u.id,p])).rows}
 async send(req){origin(req);const u=await user(req);const o=await access(req.params.id,u),p=uuid(req.body?.peer);if(!(await peers(o,u)).some(x=>x.id===p))fail(403,'Чатын эрхгүй');return one('INSERT INTO messages(order_id,sender_id,recipient_id,body) VALUES($1,$2,$3,$4) RETURNING *',[o.id,u.id,p,str(req.body?.body,'Мессеж',4000)])}
 async adminUsers(req){await user(req,['admin']);return (await q('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC')).rows}
}
Controller('api')(Api);
const routes=[
 [Get,'health','health'],[Post,'auth/register','register',true],[Post,'auth/login','login',true],[Post,'auth/logout','logout',true],[Get,'auth/me','me'],[Patch,'profile','profile'],
 [Get,'listings','listings'],[Get,'listings/:id','listing'],[Get,'providers','providerDirectory'],[Patch,'provider-profile','saveProvider'],[Get,'providers/:id','provider'],[Post,'listings','addListing'],[Delete,'listings/:id','removeListing'],[Get,'opportunities','opportunities'],
 [Get,'orders','orders'],[Post,'orders','newOrder'],[Get,'orders/:id','order'],[Post,'orders/:id/quotes','quote'],[Post,'orders/:id/accept','accept'],[Get,'orders/:id/messages','chat'],[Post,'orders/:id/messages','send'],[Get,'admin/users','adminUsers']
];
for(const [verb,path,name,response] of routes){const d=Object.getOwnPropertyDescriptor(Api.prototype,name);verb(path)(Api.prototype,name,d);Req()(Api.prototype,name,0);if(response){Res({passthrough:true})(Api.prototype,name,1);HttpCode(200)(Api.prototype,name,d)}}
class AppModule{} Module({controllers:[Api]})(AppModule);
async function main(){if(!process.env.WEB_ORIGIN)throw Error('WEB_ORIGIN is required');await init();const app=await NestFactory.create(AppModule);app.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next()});app.enableShutdownHooks();await app.listen(Number(process.env.PORT||4000),'0.0.0.0')}
main().catch(e=>{console.error(e);process.exit(1)});
