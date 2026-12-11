// Keeps a guest's unfinished request and the page to return to across sign-in.
const KEY='ic-order-draft';
const store=()=>{try{return window.sessionStorage}catch{return null}};
export function saveDraft(path,values){try{store()?.setItem(KEY,JSON.stringify({path,values}))}catch{}}
export function readDraft(path){try{const d=JSON.parse(store()?.getItem(KEY)||'null');return d&&(!path||d.path===path)?d.values:null}catch{return null}}
export function clearDraft(){try{store()?.removeItem(KEY)}catch{}}

// Only same-site paths are allowed as a return target.
export function safeNext(value){
 if(typeof value!=='string'||!value.startsWith('/'))return null;
 try{const u=new URL(value,window.location.origin);return u.origin===window.location.origin?u.pathname+u.search+u.hash:null}catch{return null}
}
export const withNext=(href,next)=>next?href+'?next='+encodeURIComponent(next):href;
