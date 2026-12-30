const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),fs=require('node:fs');
(async()=>{
 const browser=process.env.TEST_WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',390],['android/build/assets/index.html',1024],['量子力学刷题-离线版.html',320]]){
  const p=await browser.newPage({viewport:{width,height:760},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(process.env.TEST_WEBKIT?20000:6000);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  const click=s=>p.click(s),wait=s=>p.waitForSelector(s);
  const prev='.written-prev',next='.written-nav .written-next',number='.question-number';
  const at=id=>p.waitForFunction(id=>active?.ids[active.index]===id&&document.querySelector('.written-nav'),id);
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(raw=>{
    const [c,q]=ImportBank.parse(raw).list;
    const list=[c,q,{...q,id:'1-3',no:3},{...c,id:'1-4',no:4},{...q,id:'1-5',no:5}];
    const subjects=[{name:'量子力学',questions:list},{name:'另一组',questions:[{...q,id:'2-1',no:1}]}];
    profile.courses.push({name:'测试',bank:{subjects,sections:[c.section,q.section]},favorites:[],rounds:[Library.fresh()]});
    Library.choose(0);start([questions[2]],'单题');
  },fs.readFileSync('examples/mixed.json','utf8'));
  await at('1-3');
  const original=await p.evaluate(()=>active.id);
  const checkActions=async()=>assert(await p.evaluate(()=>{
    const paper=document.querySelector('.ink-scroll').getBoundingClientRect();
    const row=['.text-answer summary','.explain-written','#hand-in'].map(s=>document.querySelector(s).getBoundingClientRect());
    const flat=[...document.querySelectorAll('.work button,.text-answer summary')].every(el=>{
      const style=getComputedStyle(el);
      return style.boxShadow==='none'&&style.backgroundImage==='none';
    });
    return flat&&row.every((r,i)=>r.width>0&&r.top>=paper.bottom&&(!i||row[i-1].right<=r.left))&&
      Math.abs(row[0].top-row[2].top)<2&&row[2].right<=innerWidth&&
      (!document.body.classList.contains('focus-play')||row[2].bottom<=innerHeight);
  }),'Flat controls below the writing surface');
  await checkActions();
  assert(await p.isHidden('header'));
  assert(await p.isHidden('.work-status'));
  assert.equal(await p.innerText(number),'第 3 题');
  assert(await p.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    return rect('.written-nav').y<15&&rect('.work-controls').right<=innerWidth&&
      rect('.written-nav').right<=rect('.work-controls').left&&rect('.ink-scroll').height>innerHeight*.56;
  }));
  await click('[data-part="1"]');
  await click('[data-ink=more-tools]');await click('[data-ink=add]');
  await click('[data-ink=more-tools]');await click('[data-ink=more]');
  const view=()=>p.locator('.ink-scroll').evaluate(el=>[el.scrollTop,el.scrollLeft,el.firstElementChild.style.width]);
  const before=await view();
  assert(before[0]>100&&before[1]>0);
  const pad=await p.locator('.ink-scroll').boundingBox();
  await p.mouse.move(pad.x+50,pad.y+30);await p.mouse.down();
  await p.mouse.move(pad.x+135,pad.y+65,{steps:8});await p.mouse.up();
  await click('.text-answer summary');await p.fill('#answer-text','第 3 题原稿');
  await p.keyboard.press('ArrowLeft');assert.equal(await p.evaluate(()=>active.id),original);
  await click('.text-answer summary');await click(next);await at('1-5');
  assert(await p.isDisabled('.written-nav [aria-label="下一题"]'));
  await click(number);
  assert.deepEqual(await p.locator('.written-sheet .sheet button').allTextContents(),['2','3','5']);
  assert.equal(await p.innerText('.written-sheet .draft'),'3');
  await click('.written-sheet .current');assert(await p.isHidden('#panel'));
  await p.keyboard.press('ArrowLeft');await at('1-3');
  assert.equal(await p.evaluate(()=>active.id),original);
  assert.equal(await p.getAttribute('[data-part="1"]','aria-pressed'),'true');
  assert.equal(await p.inputValue('#answer-text'),'第 3 题原稿');
  assert.deepEqual(await view(),before);
  assert.equal(await p.locator('.pad .ink-page path').count(),1);
  const sizes=()=>p.evaluate(()=>['.stem p','.stem .katex','.part-prompt','#answer-text','.math-preview','.written-nav']
    .map(s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize)));
  // The first sheet can grow vertically when the prompt shrinks. Check the stroke on page two.
  const stroke=()=>p.locator('.pad .ink-page path').evaluate(path=>{
    const box=path.getBoundingClientRect(),port=path.closest('.ink-scroll').getBoundingClientRect();
    return [box.left-port.left,box.top-port.top,box.width,box.height];
  });
  const standard=await sizes(),ink=await stroke();
  const resizeText=async (from,to)=>{
    await click('.written-size');
    assert.equal(await p.innerText('#panel.anchored .written-sizes [aria-pressed=true]'),from);
    await click('.written-sizes button:text-is("'+to+'")');
    assert(await p.isHidden('#panel'));
  };
  for(const [from,to,scale] of [['标准','小',.875],['小','大',1.2],['大','特大',1.4]]){
    await resizeText(from,to);
    const actual=await sizes();
    assert(actual.every((v,i)=>Math.abs(v-standard[i]*(i===actual.length-1?1:scale))<.05));
  }
  assert.equal(await p.inputValue('#answer-text'),'第 3 题原稿');
  assert.equal(await p.locator('.pad .ink-page path').count(),1);
  assert((await stroke()).every((v,i)=>Math.abs(v-ink[i])<1));
  await click(prev);await at('1-2');
  assert(await p.isDisabled(prev));
  await p.reload();await at('1-2');
  await resizeText('特大','标准');
  assert.deepEqual(await sizes(),standard);
  await p.keyboard.press('ArrowRight');await at('1-3');
  assert(await p.isHidden('.work-status'));
  assert.deepEqual(await p.evaluate(()=>[active.id,round.runs.length]),[original,3]);
  await click('[data-part="1"]');assert.equal(await p.inputValue('#answer-text'),'第 3 题原稿');
  // A fresh single attempt must not inherit the previous series.
  await p.evaluate(()=>start([questions[1]],'新单题'));await at('1-2');
  await click(next);await at('1-3');await click('[data-part="1"]');
  assert.equal(await p.inputValue('#answer-text'),'');
  await p.evaluate(()=>start([questions[4],questions[0],questions[2],questions[1]],'混合练习'));
  await at('1-5');assert.equal(await p.innerText(number),'1 / 4');
  assert(await p.isDisabled(prev));
  // Force an IndexedDB failure between typing and moving to another question.
  await p.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==='papers'){IDBObjectStore.prototype.put=put;this.transaction.abort();throw Error('quota');}
      return put.apply(this,args);
    };
  });
  await click('.text-answer summary');await p.fill('#answer-text','保留草稿');
  await click(next);await wait('#save-paper:text("重试")');await at('1-5');
  await click('#save-paper');await p.locator('.work-status').waitFor({state:'hidden'});await click(next);
  await wait('.option');assert(await p.isVisible('header'));
  await click('.foot [data-action=prev]');await at('1-5');
  assert(await p.isHidden('header'));assert.equal(await p.inputValue('#answer-text'),'保留草稿');
  await click(number);await click('.written-sheet [data-i="3"]');await at('1-2');
  assert.equal(await p.innerText(number),'4 / 4');
  assert(await p.isDisabled('.written-nav [aria-label="下一题"]'));
  await click('.work [data-tool=exit]');await click(prev);await at('1-3');
  assert(await p.isVisible('header'));
  await checkActions();
  await click(next);await at('1-2');await click(number);
  await click('.written-sheet .secondary');await wait('.option');assert.equal(await p.evaluate(()=>active.index),1);
  await click('header [data-tool=menu]');await click('[data-tool=focus]');
  await click('.foot [data-action=prev]');await at('1-5');
  await click(next);await wait('.option');assert(await p.isHidden('header'));
  if(width===1024){
    await p.evaluate(()=>{
      const q=subjects[0].questions[1];
      q.parts=Array.from({length:12},(_,i)=>({...q.parts[0],id:String(i+1)}));
      q.no=1234;Library.use(0);start([questions[1]],'多小问');
    });
    await at('1-2');
    for(const [w,h] of [[820,390],[390,760],[320,680],[1024,760]]){
      await p.setViewportSize({width:w,height:h});
      await checkActions();
      await click('[data-part="11"]');await wait('[data-part="11"][aria-pressed=true]');
      await p.waitForFunction(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const activeTab=rect('[data-part="11"]'),bar=rect('.part-bar');
        return activeTab.left>=bar.left-1&&activeTab.right<=bar.right+1;
      });
      assert(await p.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        return rect('.work-controls').right<=innerWidth+1&&rect('.written-nav').right<=rect('.work-controls').left&&
          rect('#hand-in').bottom<=innerHeight&&rect('.ink-scroll').height>innerHeight*.55;
      }),String(w));
      await click('[data-part="0"]');await wait('[data-part="0"][aria-pressed=true]');
    }
  }
  await p.evaluate(()=>start([questions[2]],'单题考试',{exam:{start:Date.now(),deadline:Date.now()+600000,marks:[10]}}));
  await wait('.exam-bar');assert(await p.isDisabled(prev));assert(await p.isDisabled('.written-nav [aria-label="下一题"]'));
  await click(number);assert.equal(await p.locator('.written-sheet .sheet button').count(),1);
  await click('.written-sheet .current');assert(await p.isHidden('#panel'));
  assert.deepEqual(errors,[]);await p.close();console.log('PASS written navigation',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
