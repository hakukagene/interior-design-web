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
  await page.route('**/api/highlights',route=>route.fulfill({json:{
   projects:[{id:'test',name:'QA Studio',completed:2}],
   reviews:[{id:'test',name:'QA Studio',rating:5,comment:'QA review'}],
   organizations:[{id:'test',name:'QA Studio'}]
  }}));
  await page.goto('http://localhost:3000',{waitUntil:'domcontentloaded'});
  await page.locator('#home').waitFor();
  assert.equal(await page.locator('[data-motion-scene]').count(),7);
  for(const id of ['home','inspiration','planning','marketplace','professionals','projects','management']){
   await page.locator('#'+id).scrollIntoViewIfNeeded();
   await page.waitForTimeout(350);
   await page.screenshot({path:'qa-screenshots/'+viewport.width+'-'+id+'.png'});
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)) failures.push(viewport.width+' overflow '+id);
  }
  await page.getByText('QA review').waitFor();
  await page.locator('.ic-faq summary').first().click();
  assert.equal(await page.locator('.ic-faq details[open]').count(),1);
  const slider=page.locator('.ic-room input');
  await slider.press('End');
  assert.equal(await slider.inputValue(),'100');
  await slider.press('Home');
  assert.equal(await slider.inputValue(),'0');
  await slider.fill('43');
  await page.locator('.ic-feature').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa-screenshots/'+viewport.width+'-guide.png'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.locator('.ic-guide a[href="/register?role=org"]').click();
  await page.locator('select[name="role"]').waitFor();
  assert.equal(await page.locator('select[name="role"]').inputValue(),'org');
  for(const route of ['/inspiration','/planner','/marketplace','/providers','/tenders','/projects']){
   const response=await page.goto('http://localhost:3000'+route);
   if(!response?.ok()) failures.push(route+' HTTP '+response?.status());
  }
  const product={id:'sample',title:'Test chair',kind:'Бүтээгдэхүүн',cat:2,price:50000,provider:'Studio',loc:'UB',details:{stock:4,colors:'Цагаан,Хөх',original:60000,images:['/journey/hero.webp','/journey/home.webp']}};
  await page.route('**/api/listings',route=>route.fulfill({json:[product]}));
  await page.route('**/api/listings/sample',route=>route.fulfill({json:product}));
  const checkPage=async(path,ready)=>{
   await page.goto('http://localhost:3000/'+path);
   await page.locator(ready).first().waitFor();
   assert.equal(await page.locator('.dz-switch').count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),path+' '+viewport.width);
   await page.screenshot({path:'qa-screenshots/'+viewport.width+'-'+path.split('?')[0]+'.png'});
  };
  await page.route('**/api/products/sample',r=>r.fulfill({json:{reviews:[{stars:5,name:'Client',body:'Test rating'}],similar:[]}}));
  await checkPage('marketplace','.dm1-grid article');
  assert.equal(await page.locator('.dm1-strip button').count(),6);
  await page.locator('.dm1-strip button').nth(1).click();
  await page.locator('.dz-empty').waitFor();
  await page.locator('.dm1-strip button').nth(2).click();
  await page.locator('.dm1-grid article').waitFor();
  await page.route('**/journey/{home,hero}.webp',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')}));
  await page.route('**/api/providers',route=>route.fulfill({json:[{id:'studio',role:'org',name:'Studio',categories:[0,1,2,3,4],locations:['UB'],gallery:['/journey/hero.webp'],listing_count:1,offers:[product]}]}));
  await checkPage('providers?design=2','.dp1-studio');
  assert.equal(await page.locator('.dp-offers a').first().textContent(),product.title);
  assert.equal(await page.locator('.dp1-photos img').first().getAttribute('src'),'/journey/hero.webp');
  await page.route('**/api/opportunities',route=>route.fulfill({json:[{id:'sheet',title:'80 м² байр',description:'Засвар',loc:'UB',type:'rfq',status:'open',cat:1,budget:18000000}]}));
  await checkPage('tenders?design=3','.dt1-sheet');
  assert.match(await page.locator('.dt1-sheet').first().innerText(),/225,000₮/);
  await page.route('**/api/public-jobs/sheet',r=>r.fulfill({json:{id:'sheet',title:'80 м² байр',area_m2:60,description:'Засвар',type:'rfq',cat:1,loc:'UB',budget:18000000,plan_id:'floor'}}));
  await page.route('**/api/media/floor',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#ccd"/></svg>'}));
  await page.locator('.dt1-title a').first().click();
  await page.locator('.store-plan button').click();
  assert.match(await page.locator('.store-plan').innerText(),/300,000₮/);
  await page.goto('http://localhost:3000/marketplace?item=sample');
  await page.getByText('Test rating').waitFor();
  await page.locator('.shop-gallery button[aria-label="Зураг 2"]').click();
  await page.locator('.shop-gallery>button').click();
  await page.locator('.shop-options select').selectOption('Хөх');
  await page.locator('.shop-options summary').click();
  await page.locator('.shop-options svg').waitFor();
  await page.getByText('♡ Хадгалах',{exact:true}).click();
  await page.getByText('Сагсанд нэмэх',{exact:true}).click();
  await page.getByText('Сагс үзэх →',{exact:true}).click();
  await page.locator('.shop-row input').fill('2');
  await page.locator('.shop-row a').click();
  await page.locator('input[name="quantity"]').waitFor();
  assert.equal(await page.locator('input[name="budget"]').inputValue(),'100000');
  assert.match(await page.locator('textarea[name="description"]').inputValue(),/Хөх/);
  const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const provider={id:'studio',role:'free',name:'Studio',verified:true,listings:[],studio:{dates:[day],team:'QA team'},portfolio:[{title:'Kitchen',before:'/journey/hero.webp',after:'/journey/home.webp'}]};
  await page.route('**/api/providers/studio',route=>route.fulfill({json:provider}));
  await page.goto('http://localhost:3000/providers/studio');
  await page.locator('.studio-days button.available').click();
  assert.match(await page.locator('.studio-calendar a').getAttribute('href'),new RegExp(day));
  await page.locator('.provider-tabs button').nth(1).click();
  await page.locator('.studio-pair input').fill('25');
  await page.locator('.provider-work .actions a').click();
  await page.locator('textarea[name="description"]').waitFor();
  assert.match(await page.locator('textarea[name="description"]').inputValue(),/Kitchen/);
  await page.route('**/api/auth/me',route=>route.fulfill({json:{id:'buyer',name:'QA',role:'customer'}}));
  let cart={revision:1,items:[{id:product.id,qty:2,options:'Хөх'}]};
  await page.route('**/api/cart',r=>{
    if(r.request().method()==='POST')cart={revision:2,items:r.request().postDataJSON().items};
    return r.fulfill({json:cart})
  });
  await page.route('**/api/cart/quote',r=>r.fulfill({json:{lines:[{...product,qty:2,days:1,fee:5000}],total:105000}}));
  await page.route('**/api/cart/checkout',r=>r.fulfill({json:{revision:3,orders:[product]}}));
  await page.goto('http://localhost:3000/marketplace?basket=1');
  await page.getByText('Нийт дүн шалгах').click();
  await page.locator('[name=phone]').fill('99112233');
  await page.locator('[name=address]').fill('Test address');
  assert.match(await page.locator('.store-summary').innerText(),/105,000₮/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.getByText('Бүгдийг захиалах').click();
  await page.getByText('Захиалга илгээгдлээ').waitFor();
  await page.route('**/api/customer-plan',route=>route.fulfill({json:{plan:null,plans:[]}}));
  await page.goto('http://localhost:3000/planner');
  const form=page.locator('.room-budget');
  await form.getByLabel('Төслийн нэр').fill('QA project');
  await form.getByLabel('Байршил').fill('UB');
  await form.getByLabel('Талбай (м²)').fill('12.5');
  await form.getByLabel('Зах зээлийн үнэ').first().selectOption('sample');
  await form.getByLabel('Нэгж үнэ (₮)').nth(1).fill('1000');
  assert.equal((await form.locator('[data-budget]').innerText()).replace(/[^0-9]/g,''),'68750');
  const download=page.waitForEvent('download');
  await form.getByText('Excel',{exact:true}).click();
  assert.equal((await download).suggestedFilename(),'budget.xlsx');
  await form.getByText('＋ Өрөө нэмэх').click();
  assert.equal(await form.getByLabel('Өрөөний нэр').count(),2);
  await page.emulateMedia({media:'print'});
  await form.locator('.budget-print').waitFor();
  await page.pdf({path:'qa-screenshots/budget-'+viewport.width+'.pdf',format:'A4'});
  await page.emulateMedia({media:'screen'});
  const samples=[{...product,unit:'ш',details:{duration:'5 өдөр',warranty:'12 сар'}},{...product,id:'second',title:'Chair B',price:45000,unit:'ш',details:{duration:'7 өдөр',warranty:'6 сар'}},{...product,id:'third',title:'Chair C',unit:'м²'}];
  await page.route('**/api/listings',route=>route.fulfill({json:samples}));
  await page.goto('http://localhost:3000/compare?mode=listings&ids=sample,second');
  await page.locator('.cmp-best').first().waitFor();
  assert.equal(await page.locator('.cmp-best').count(),2);
  await page.getByText('Харьцуулалт хадгалах',{exact:true}).click();
  await page.reload();
  await page.locator('.cmp-saved summary').waitFor();
  await page.locator('.cmp-matrix input').check();
  assert.equal(await page.locator('.cmp-scroll tbody tr:not(.cmp-diff)').count(),0);
  await page.locator('.cmp-options input').nth(2).check();
  assert.equal(await page.locator('.cmp-best').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.goto('http://localhost:3000/tenders/new');
  await page.locator('[name=priceWeight]').fill('40');
  await page.locator('.td-section .error').waitFor();
  await page.locator('[name=dayWeight]').fill('40');
  await page.locator('input[type=file][multiple]').setInputFiles({name:'plan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')});
  const bid={id:'a',price:500,days:5,warranty_months:12,provider:'Studio',provider_id:'studio',description:'Offer'};
  const auction={id:'demo',owner_id:'buyer',type:'tender',title:'Test',status:'closed',peers:[],files:[],questions:[],tender_rules:{price:50,days:30,warranty:20},quotes:[{...bid,id:'b',price:1000},bid],budget:900,cat:1};
  await page.route('**/api/orders/demo',route=>route.fulfill({json:auction}));
  await page.goto('http://localhost:3000/orders/demo');
  await page.locator('.td-report').waitFor();
  assert.deepEqual(await page.locator('.td-report tbody b').allTextContents(),['100.00','75.00']);
  const activeProject={version:1,status:'active',terms:{start:'2024-01-01',days:8,warranty_months:12},milestones:[{id:'m',title:'Stage',start:'2024-01-02',due:'2024-01-08',status:'pending',weight:100}],approvals:{provider:true,customer:true},payments:[],tickets:[],events:[],costs:[{id:'c',kind:'material',title:'Paint',quantity:2,unit:'L',amount:1200,rate:600}]};
  await page.route('**/api/orders/selected',route=>route.fulfill({json:{...auction,id:'selected',status:'selected',selected_id:'studio',agreed_price:5000}}));
  await page.route('**/api/projects/selected',route=>route.fulfill({json:{project:activeProject,price:5000,role:'customer'}}));
  await page.goto('http://localhost:3000/orders/selected?tab=board');
  await page.locator('.op-gantt').waitFor();
  await page.locator('.ops').getByText('Календарь',{exact:true}).click();
  await page.locator('.op-days').waitFor();
  await page.locator('.ops').getByText('Канбан',{exact:true}).click();
  assert.equal(await page.locator('.op-board article').count(),1);
  await page.locator('#project nav').getByText('Зардал',{exact:true}).click();
  await page.locator('.ops article').getByText(/Paint/).waitFor();
  await page.close();
 }
} finally {await browser.close()}
assert.deepEqual(failures,[]);
console.log('Browser smoke checks passed');





