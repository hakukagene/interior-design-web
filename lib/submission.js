// Store only an opaque request key and a digest, never form data or attachments.
const pending=new Map();
export async function submitOnce(scope,body,send){
 const bytes=new TextEncoder().encode(JSON.stringify(body));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const slot='interior.pending.'+scope+'.'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 let key=pending.get(slot);
 try{key=key||sessionStorage.getItem(slot)}catch{}
 if(!key)key=crypto.randomUUID();
 pending.set(slot,key);
 try{sessionStorage.setItem(slot,key)}catch{}
 const result=await send({...body,request_key:key});
 if(!result?.id)throw Error('Хүсэлтийн дугаар баталгаажаагүй байна. Дахин шалгана уу.');
 pending.delete(slot);
 try{sessionStorage.removeItem(slot)}catch{}
 return result;
}
