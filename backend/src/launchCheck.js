const {pool}=require('./db');
const services=require('./serviceStatus')();
async function check(){
 const {stats,missing}=await require('./readiness')(async sql=>(await pool.query(sql)).rows[0]);
 if(+stats.incomplete||+stats.duplicate_refs||+stats.assisted)process.exitCode=1;
 if(missing.length){console.error('Missing public contact or policy links',missing.join(', '));process.exitCode=1}
 const {rows:[audit]}=await pool.query(`SELECT
   (SELECT count(*) FROM users WHERE is_demo OR email LIKE '%@demo.invalid') demo_accounts,
   (SELECT count(*) FROM orders o JOIN users u ON u.id=o.owner_id WHERE u.is_demo OR u.email LIKE '%@demo.invalid') demo_orders,
   (SELECT count(*) FROM listings l WHERE l.active AND NOT l.hidden AND l.kind='Бүтээгдэхүүн' AND NOT l.details ? 'stock') untracked_stock,
   (SELECT count(*) FROM delivery_queue WHERE attempts>=4) delivery_failures,
   (SELECT count(*) FROM invoices WHERE status='pending' AND created_at<now()-interval '24 hours') delayed,
   (SELECT count(*) FROM invoices WHERE status='refund_requested') refunds`);
 console.table([audit]);
 if(+audit.demo_accounts||+audit.demo_orders||+audit.delivery_failures)process.exitCode=1;
 console.table(services);
 console.table([stats]);
 const ok=name=>services.some(s=>s.name===name&&s.detail==='');
 if(!Number(stats.ready)||Number(stats.samples)||!['SMS','Имэйл'].some(ok)||!['QPay','SocialPay'].every(ok)){
   process.exitCode=1;
   console.error('Launch checks incomplete. Verify listings, recovery and both payment services.');
 }
 console.log('Configuration only. Verify real delivery, settlement and refunds separately.');
}
check().catch(e=>{console.error('Launch check failed',e.code||'database');process.exitCode=1}).finally(()=>pool.end());
