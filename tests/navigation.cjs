const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 for(const [file,w,h] of [['android/build/assets/index.html',1024,768],['index.html',320,730],['量子力学刷题-离线版.html',568,360]]){
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(3200);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await require('./seed.cjs')(p);
 await p.goto(pathToFileURL(file).href);
 const tap=s=>p.tap(s),close=()=>tap('[aria-label=关闭设置]');
 await p.waitForSelector('header [data-tool=menu]');
 assert.equal(await p.locator('header [data-action=search]').count(),0);
 assert.doesNotMatch(await p.locator('body > header').innerText(),/搜索题目、知识点/);
 await p.keyboard.press('/');
 assert(await p.isHidden('#panel'));
 await tap('#settings');await tap('[data-background=jade]');await tap('[value=side]+span');await close();
 await p.reload();await p.waitForSelector('.side-nav #sections');
 for(const id of ['wrong','favorites','stars','history','home']){
   await tap('#sections a[href="#'+id+'"]');await p.waitForSelector('#sections a[aria-current][href="#'+id+'"]');
   if(id==='stars')await p.waitForSelector('.stars-search input');
   assert(await p.evaluate(()=>document.querySelectorAll('#sections [aria-current]').length===1&&[...document.querySelectorAll('#sections a')].every(a=>a.scrollWidth<=a.clientWidth+1&&a.getBoundingClientRect().height>=44)));
 }
 for(const mode of ['day','night']){
  if(mode==='night'){await tap('#settings');await tap('[data-action=theme]');await close()}
  await p.waitForTimeout(200);
  await p.screenshot({path:'tmp/rail-'+mode+w+'.png'});
 }
 await tap('#settings');await tap('[value=stack]+span');await close();await tap('#nav-toggle');await p.waitForSelector('#sections[aria-hidden=false]');
 assert.deepEqual(errors,[]); console.log('PASS',w);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
