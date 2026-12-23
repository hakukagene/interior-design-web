// Only intentionally public contact information is sent to browsers.
function link(value){
 try{
   const url=new URL(value);
   return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 }catch{return null}
}
module.exports=function publicServices(env=process.env){
 const email=env.SUPPORT_EMAIL?.trim();
 return {
   support:/^[^\s@<>?&#]+@[^\s@<>?&#]+\.[a-z]+$/i.test(email||'')?email:null,
   terms:link(env.TERMS_URL),privacy:link(env.PRIVACY_URL),refunds:link(env.REFUND_POLICY_URL),
   finance:link(env.FINANCING_PARTNER_URL),identity:link(env.IDENTITY_INFO_URL)
 };
}
