const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),fs=require('node:fs');
(async()=>{
 const browser=process.env.TEST_WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width,height] of [['index.html',390,760],['android/build/assets/index.html',1024,740],['量子力学刷题-离线版.html',320,600]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference',hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(process.env.TEST_WEBKIT?30000:8000);
  await p.addInitScript(()=>{
    window.moves=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames,options){
      if(this.matches('.work-split,.page-screen'))moves.push([this.className,...frames.map(f=>f.transform)]);
      return animate.call(this,frames,options);
    };
  });
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(raw=>{
    document.querySelector('.launch')?.remove();
    const q=ImportBank.parse(raw).list[1];
    const list=Array.from({length:72},(_,i)=>({...q,id:'1-'+(i+1),no:i+1,title:'第 '+(i+1)+' 道示例题'}));
    const subjects=[{name:'量子力学',questions:list}];
    profile.courses.push({name:'测试',bank:{subjects,sections:[q.section]},favorites:[],rounds:[Library.fresh()]});
    Library.choose(0);start([questions[51]],'单题');
  },fs.readFileSync('examples/mixed.json','utf8'));
  const at=i=>p.waitForFunction(i=>document.querySelector('.work:not([inert]) .stem p')?.textContent==='第 '+i+' 道示例题',i);
  const number='.question-number',tools='.work [data-tool=menu]';
  const menu=async trigger=>{
    await p.click(trigger);
    await p.waitForSelector('#panel.anchored[open]');
    assert(await p.evaluate(async trigger=>{
      const panel=document.querySelector('#panel'),source=document.querySelector(trigger);
      await Promise.all(panel.getAnimations().map(a=>a.finished));
      const b=source.getBoundingClientRect(),r=panel.getBoundingClientRect();
      const [x,y]=getComputedStyle(panel).transformOrigin.split(' ').map(parseFloat);
      return source.getAttribute('aria-expanded')==='true'&&r.left>=0&&r.right<=innerWidth+1&&
        r.top>=b.bottom&&r.bottom<=innerHeight&&Math.abs(r.left+x-b.left-b.width/2)<2&&Math.abs(r.top+y-b.top-b.height/2)<2;
    },trigger));
  };
  await at(52);
  await menu(number);
  assert(await p.evaluate(()=>{
    const grid=document.querySelector('.written-sheet .sheet'),b=grid.querySelector('.current').getBoundingClientRect();
    return b.top>=grid.getBoundingClientRect().top&&b.bottom<=grid.getBoundingClientRect().bottom;
  }));
  await p.touchscreen.tap(12,height-14);
  await p.waitForSelector('.question-number[aria-expanded=false]');
  await menu(tools);
  await p.click('[data-tool=calc]');
  assert(await p.isVisible('.tool-calc')&&!await p.isVisible('#panel.anchored'));
  await p.keyboard.press('Escape');
  await p.waitForSelector('#panel',{state:'hidden'});
  for(const [selector,no,sign] of [['.written-nav .written-next',53,1],['.written-prev',52,-1]]){
    await p.evaluate(()=>{moves.length=0;});
    await p.click(selector);await at(no);
    const steps=await p.evaluate(()=>moves);
    assert.equal(steps.length,2,JSON.stringify(steps));
    assert(steps.every(s=>s[0].includes('work-split')));
    assert.equal(Math.sign(parseFloat(steps[0][2].split('(')[1])),-sign);
    assert.equal(Math.sign(parseFloat(steps[1][1].split('(')[1])),sign);
    await p.waitForSelector('.turning',{state:'detached'});
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>{moves.length=0;});
  await menu(number);
  assert.equal(await p.evaluate(()=>document.querySelector('#panel').getAnimations().length),0);
  await p.click('.written-sheet [data-i="52"]');await at(53);
  assert.deepEqual(await p.evaluate(()=>moves),[]);
  assert.deepEqual(errors,[]);await p.close();console.log('PASS motion',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
