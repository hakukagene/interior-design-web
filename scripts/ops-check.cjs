// Run under the site's scheduler. No credentials or customer records in logs.
const fs=require('node:fs');
const path=require('node:path');
const {pool}=require('../backend/src/db');
async function check(){
 const problems=[];
 const url=(process.env.API_URL||'http://127.0.0.1:4000')+'/api/health';
 const start=Date.now();
 try{
  const res=await fetch(url,{signal:AbortSignal.timeout(5000)});
  if(!res.ok||!(await res.json()).ok)problems.push('api_unavailable');
  else if(Date.now()-start>1500)problems.push('api_slow');
 }catch{problems.push('api_unavailable')}
 try{
  const {rows:[stats]}=await pool.query({text:`SELECT
   (SELECT count(*) FROM invoices WHERE status='pending' AND created_at<now()-interval '24 hours') AS delayed,
   (SELECT count(*) FROM invoices WHERE status='refund_requested') AS refunds,
   (SELECT count(*) FROM orders o JOIN users u ON u.id=o.selected_id WHERE o.status='selected' AND u.disabled AND o.cancellation_by IS NOT NULL) AS assisted_cancellations,
   (SELECT count(*) FROM delivery_queue WHERE attempts>=4) AS failed_delivery,
   (SELECT count(*) FROM invoices WHERE status='pending' AND review_requested_at IS NOT NULL) AS reviews`,query_timeout:5000});
  for(const [name,count] of Object.entries(stats))if(Number(count))problems.push(name+'='+count);
 }catch{problems.push('database_unavailable')}
 try{
  const timestamp=fs.statSync(path.join(process.env.BACKUP_DIR,'.restore-ok')).mtimeMs;
  if(Date.now()-timestamp>25*3600000)problems.push('restore_overdue');
 }catch{problems.push('restore_unverified')}
 console.log(JSON.stringify({time:new Date(),problems}));
 if(problems.length)process.exitCode=1;
}
check().catch(()=>{process.exitCode=1}).finally(()=>pool.end());
