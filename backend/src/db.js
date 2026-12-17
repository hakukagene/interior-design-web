const {Pool}=require('pg');
const {randomBytes,scryptSync,timingSafeEqual,createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const hashToken=t=>createHash('sha256').update(t).digest('hex');
function passwordHash(password){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(password,salt,64).toString('hex')}
function verifyPassword(password,hash){try{const [salt,key]=hash.split(':');const actual=scryptSync(password,salt,64),expected=Buffer.from(key,'hex');return actual.length===expected.length&&timingSafeEqual(actual,expected)}catch{return false}}
async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
async function init(){await tx(async db=>{
 await db.query('SELECT pg_advisory_xact_lock(8578625)');
 await db.query('CREATE TABLE IF NOT EXISTS schema_versions(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
 const dir=path.join(__dirname,'../sql');
 for(const name of require('node:fs').readdirSync(dir).filter(x=>/^\d+_.*\.sql$/.test(x)).sort()){
  if((await db.query('SELECT 1 FROM schema_versions WHERE name=$1',[name])).rowCount)continue;
  await db.query(readFileSync(path.join(dir,name),'utf8'));
  await db.query('INSERT INTO schema_versions(name) VALUES($1)',[name]);
 }
});const email=process.env.ADMIN_EMAIL?.trim().toLowerCase(),pw=process.env.ADMIN_PASSWORD;if(email&&pw){if(pw.length<12||pw.length>128)throw Error('ADMIN_PASSWORD must be 12–128 characters');await pool.query("INSERT INTO users(email,password_hash,name,role) VALUES($1,$2,'Админ','admin') ON CONFLICT(email) DO NOTHING",[email,passwordHash(pw)])}}
module.exports={pool,tx,init,passwordHash,verifyPassword,hashToken};
