// The admin dashboard and the launch script use the same checks.
async function readiness(one){
 const stats=await one(`WITH catalog AS (
   SELECT l.*, (u.is_demo OR u.email LIKE '%@demo.invalid' OR l.details ? 'sampleKey') demo
   FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.active AND NOT l.hidden AND NOT u.disabled
 ), checked AS (
   SELECT *,price>0 AND trim(unit)<>'' AND trim(loc)<>'' AND
      jsonb_typeof(details->'images')='array' AND coalesce(details->'images'->>0,'')<>'' AND
      (kind<>'Бүтээгдэхүүн' OR details ? 'stock') AND
      (kind<>'Түрээс' OR details ? 'capacity') AS complete FROM catalog
 )
 SELECT count(*) FILTER(WHERE demo) samples,
   count(*) FILTER(WHERE NOT demo AND complete) ready,
   count(*) FILTER(WHERE NOT demo AND complete IS NOT TRUE) incomplete,
   (SELECT count(*) FROM (SELECT gateway,upper(trim(ref)) FROM invoices i
     CROSS JOIN LATERAL unnest(ARRAY[i.void_reference,i.reconciliation_ref]) AS x(ref)
     WHERE ref IS NOT NULL GROUP BY 1,2 HAVING count(DISTINCT i.id)>1) conflicts) duplicate_refs,
   (SELECT count(*) FROM orders o JOIN users u ON u.id=o.selected_id
    WHERE o.status='selected' AND u.disabled AND o.cancellation_by IS NOT NULL) assisted
 FROM checked`);
 const contact=require('./publicServices')();
 const labels={support:'Тусламж',terms:'Ашиглах нөхцөл',privacy:'Нууцлалын журам',refunds:'Буцаалтын нөхцөл'};
 const missing=Object.keys(labels).filter(k=>!contact[k]);
 const rows=[
   {name:'Бүрэн мэдээлэлтэй бодит зар',status:stats.ready},
   {name:'Мэдээлэл дутуу зар',status:stats.incomplete},
   {name:'Жишээ зар',status:stats.samples},
   {name:'Давхардсан банкны лавлагаа',status:stats.duplicate_refs},
   {name:'Админ шийдвэрлэх цуцлалт',status:stats.assisted},
   ...Object.entries(labels).map(([k,name])=>({name,status:contact[k]?'Тохируулсан':'Тохиргоо дутуу'})),
   {name:'Банкны мэдээллийн холбоос',status:contact.finance?'Гадаад холбоос':'Идэвхгүй'},
   {name:'Баталгаажуулалтын мэдээллийн холбоос',status:contact.identity?'Гадаад холбоос':'Идэвхгүй'}
 ];
 return {stats,missing,rows};
}
module.exports=readiness;
