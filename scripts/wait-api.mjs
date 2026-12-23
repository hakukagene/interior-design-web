const origin=process.env.API_URL||'http://127.0.0.1:4000';
const until=Date.now()+60000;
let ready=false;
while(Date.now()<until){
 try{
   const res=await fetch(origin+'/api/health',{signal:AbortSignal.timeout(2000)});
   if(res.ok&&(await res.json()).ok){ready=true;break}
 }catch{}
 await new Promise(r=>setTimeout(r,1000));
}
if(!ready)throw Error('API болон өгөгдлийн сан бэлэн болоогүй. API_URL болон API процессыг шалгана уу.');
console.log('API ready');
