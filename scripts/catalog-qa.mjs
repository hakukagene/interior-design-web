// Browser batch sizes with synthetic data. No production writes.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({headless:true,channel:process.env.QA_BROWSER||undefined});
const base='http://localhost:3000';
try{
const p=await browser.newPage({viewport:{width:1280,height:720}});
p.setDefaultTimeout(35000);const rows=Array.from({length:2000},(_,id)=>({id:String(id),title:'QA '+id,cat:1,kind:'Бүтээгдэхүүн',provider:'QA',loc:'UB',price:100+id,unit:'/ ш',details:{lat:47.91,lng:106.9}}));let batches=[];
await p.route('**/api/**',route=>{const url=new URL(route.request().url()),query=url.searchParams;
const ok=json=>route.fulfill({json});
if(url.pathname==='/api/auth/me')return route.fulfill({status:401,json:{}});
if(url.pathname==='/api/site')return ok({});
if(url.pathname==='/api/listings'){
 if(query.has('points'))return ok(rows);
 if(query.has('ids')){const ids=query.get('ids').split(',');batches.push(ids.length);return ok(ids.map(id=>rows[Number(id)]))}
 return ok(query.has('summary')?{rows:rows.slice(0,48),total:2000,counts:{1:2000},locations:['UB']}:rows.slice(0,48));
}return ok([])});
await p.goto(base+'/marketplace?view=map',{waitUntil:'domcontentloaded'});
await p.getByText(/Энэ бүсээс хайх .*2000/).click();
await p.waitForURL(/region=/);
await p.locator('.dm1-grid article').first().waitFor();
for(let n=0;n<4;n++)await p.locator('.load-more button').click();
await p.locator('.dm1-grid article').nth(59).waitFor();
assert.ok(batches.length===2&&batches.every(n=>n===48));
console.log('points 2000, loaded',batches,'shown',await p.locator('.dm1-grid article').count());
await p.addInitScript(()=>localStorage.setItem('interior.market.v2.guest',JSON.stringify({saved:Array.from({length:400},(_,i)=>String(i))})));
batches=[];await p.goto(base+'/marketplace?saved=1',{waitUntil:'domcontentloaded'});await p.locator('.dm1-grid article').first().waitFor();assert.equal(batches.reduce((sum,n)=>sum+n,0),400);assert.ok(batches.every(n=>n<=96));console.log('saved 400',batches);
}finally{await browser.close()}
