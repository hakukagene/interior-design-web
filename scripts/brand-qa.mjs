import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('qa-screenshots',{recursive:true});
const browser=await chromium.launch({headless:true});
const failures=[];
try {
 for(const viewport of [{width:1920,height:1080},{width:1440,height:900},{width:768,height:1024},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  page.on('pageerror',e=>failures.push(e.message));
  await page.goto('http://localhost:3000',{waitUntil:'domcontentloaded'});
  await page.locator('#home').waitFor();
  assert.equal(await page.locator('[data-motion-scene]').count(),7);
  for(const id of ['home','inspiration','planning','marketplace','professionals','projects','management']){
   await page.locator('#'+id).scrollIntoViewIfNeeded();
   await page.waitForTimeout(350);
   await page.screenshot({path:'qa-screenshots/'+viewport.width+'-'+id+'.png'});
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)) failures.push(viewport.width+' overflow '+id);
  }
  for(const route of ['/inspiration','/planner','/marketplace','/providers','/tenders','/projects']){
   const response=await page.goto('http://localhost:3000'+route);
   if(!response?.ok()) failures.push(route+' HTTP '+response?.status());
  }
  await page.close();
 }
} finally {await browser.close()}
assert.deepEqual(failures,[]);
console.log('Browser smoke checks passed');
