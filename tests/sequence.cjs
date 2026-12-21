const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const [width,native] of [[320,false],[1280,false],[390,true],[1024,true]]){
  const p=await browser.newPage({viewport:{width,height:740},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await require('./seed.cjs')(p);
  await p.goto(pathToFileURL(native?'android/build/assets/index.html':'量子力学刷题-离线版.html').href);
  await p.getByRole('button',{name:'按顺序',exact:true}).click();
  await p.click('[data-action=sequence]');
  const sheet=p.locator('.numbers .sheet');
  await sheet.waitFor();
  assert.equal(await sheet.locator('button').count(),110);
  assert(await p.evaluate(()=>active.ids.every((id,i)=>questions[i].id===id)));
  assert(await sheet.evaluate(s=>new Set(Array.from(s.children,b=>b.offsetLeft)).size===2&&s.scrollHeight>s.clientHeight));
  await sheet.scrollIntoViewIfNeeded();
  const bounds=await sheet.boundingBox();
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:bounds.x+35,y}]:[]});
  await touch('touchStart',bounds.y+190);
  for(let i=1;i<=8;i++)await touch('touchMove',bounds.y+190-i*20);
  await touch('touchEnd');
  await p.waitForFunction(()=>document.querySelector('.numbers .sheet').scrollTop>0);
  assert.equal(await sheet.locator('.current').textContent(),'1');
  assert.equal((await p.innerText('.route')).trim(),'');
  assert.equal(await p.locator('.stop').count(),4);
  await p.click('.stop:last-child');
  assert.equal(await sheet.locator('.current').textContent(),'84');
  const visible=()=>sheet.evaluate(s=>{const b=s.querySelector('.current');return b.offsetTop>=s.scrollTop-1&&b.offsetTop+b.offsetHeight<=s.scrollTop+s.clientHeight+1});
  assert(await visible());
  await sheet.locator('[data-i="109"]').click();
  assert.equal(await sheet.locator('.current').textContent(),'110');
  assert(await visible());
  await p.click('[data-action=prev]');
  assert.equal(await sheet.locator('.current').textContent(),'109');
  await p.click('.option');await p.click('[data-action=submit]');
  assert(await visible());
  assert.equal(await sheet.locator('.current:is(.bad,.good)').count(),1);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  assert(await p.isVisible('.sheet-hint'));
  await p.evaluate(()=>start([questions[0]],'单题'));
  await p.waitForSelector('.numbers .sheet button:only-child');
  assert(!await p.isVisible('.sheet-hint'));
  assert.deepEqual(errors,[]);
  console.log(width,'passed');
  await p.close();
 }
 }finally{await browser.close()}
})();
