const {createHash}=require('node:crypto');
const {cancellationBlock}=require('./orderActions');
function contractData(o){
    const document = {
      id: o.id,
      title: o.title,
      customer: o.owner_id,
      provider: o.selected_id,
      amount: o.agreed_price,
      terms: o.data.terms,
      stages: o.data.milestones.map(({ id, title, start, due, weight }) => ({
        id,
        title,
        start,
        due,
        weight,
      })),
    };
    const digest = createHash('sha256').update(JSON.stringify(document)).digest('hex');
    return {document,digest};
}
async function signed(db,o,p){
 if(p.status==='planning')return false;
 const {digest}=contractData({...o,data:p});
 const {rowCount}=await db.query('SELECT 1 FROM signatures WHERE order_id=$1 AND digest=$2 AND uid IN ($3,$4)',[o.id,digest,o.owner_id,o.selected_id]);
 return rowCount===2;
}
async function snapshot(db,o,p,role){
 const {rows}=await db.query("SELECT status,amount FROM invoices WHERE order_id=$1 AND status IN ('issued','pending','refund_requested')",[o.id]);
 const sum=list=>list.reduce((n,x)=>n+Number(x.amount),0);
 const received=sum(p.payments.filter(x=>x.status==='confirmed'));
 const pending=sum(p.payments.filter(x=>x.status==='pending'))+sum(rows.filter(x=>x.status!=='refund_requested'));
 const refund=sum(rows.filter(x=>x.status==='refund_requested'));
 const balance=o.agreed_price-received;
 const disputed=refund>0||p.disputes?.some(d=>!d.closed&&d.payment);
 const state=disputed?'disputed':pending?'pending':balance>0?'due':balance<0?'credit':p.status==='completed'?'closed':'paid';
 return {project:p,role,price:o.agreed_price,signed:await signed(db,o,p),
   cancellationBy:o.cancellation_by,cancellationBlock:await cancellationBlock(db,o,p),
   finance:{state,received,balance,pending,refund}};
}
module.exports={contractData,signed,snapshot};
