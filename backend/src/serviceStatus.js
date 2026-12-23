// Configuration only. Never send credentials to the console.
module.exports=function serviceStatus(env=process.env){
 const specs=[
   ['QPay','PUBLIC_ORIGIN QPAY_URL QPAY_USER QPAY_PASSWORD QPAY_CODE'],
   ['SocialPay','PUBLIC_ORIGIN GOLOMT_ENDPOINT GOLOMT_SECRET GOLOMT_BEARER_TOKEN GOLOMT_SUCCESS_STATUS'],
   ['SMS','SMS_URL SMS_TOKEN OTP_SECRET'],
   ['Имэйл','SMTP_URL MAIL_FROM OTP_SECRET'],
   ['Push','VAPID_PRIVATE_KEY VAPID_PUBLIC_KEY VAPID_SUBJECT'],
   ['Google','GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET PUBLIC_ORIGIN'],
   ['DAN / e-Mongolia',null],['Банкны санхүүжилт',null]
 ];
 return specs.map(([name,keys])=>{
   if(!keys)return {name,status:'Холболт хөгжүүлээгүй'};
   const missing=keys.split(' ').filter(key=>{
     if(!env[key]?.trim())return true;
     if(['GOLOMT_ENDPOINT','QPAY_URL','SMS_URL','PUBLIC_ORIGIN','SMTP_URL'].includes(key)){
       try{
         const url=new URL(env[key]);
         return !url.hostname||!(key==='SMTP_URL'?['smtp:','smtps:']:['https:']).includes(url.protocol);
       }catch{return true}
     }
     return false;
   });
   return {name,status:missing.length?'Тохиргоо дутуу':'Тохиргоо бүрдсэн',detail:missing.join(', ')};
 });
};
