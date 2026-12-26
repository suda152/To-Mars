const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,file] of [[320,'index.html'],[1024,'android/build/assets/index.html'],[390,'量子力学刷题-离线版.html']]){
  const p=await browser.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>console.error(e.message));
  await require('./seed.cjs')(p);
  await p.goto(pathToFileURL(file).href);
  const click=s=>p.click(s),submit=()=>click('[data-action=submit]');
  await click('#settings');
  for(const id of ['#auto-next','#shuffle-options']){
    assert(!await p.isChecked(id));await click(id);
  }
  await click('#settings-drawer [data-action=close]');
  // The synthetic bank only contains single-answer questions.
  await p.evaluate(()=>{
    Object.assign(course.bank.subjects[0].questions.at(-1),{answer:'AC',type:'多选题'});
    save();
  });
  await p.reload();
  await p.evaluate(()=>{
    const singles=questions.filter(q=>q.answer.length===1);
    start([questions.find(q=>q.answer.length>1),...singles.slice(0,3)],'选项顺序');
  });
  const options=p.locator('.option');
  const current=async()=>{
    await p.waitForSelector('.option');
    return p.evaluate(()=>{
      const q=byId.get(active.ids[active.index]);
      const order=Array.from(main.querySelectorAll('.option'),b=>+b.dataset.i);
      return {order,answer:q.answer,labels:order.map((i,j)=>q.answer.includes(String.fromCharCode(i+65))?String.fromCharCode(j+65):'').join('')};
    });
  };
  const answer=async()=>{
    const {answer}=await current();
    for(const l of answer)await click('.option[data-i="'+(l.charCodeAt(0)-65)+'"]');
    assert.equal(await p.locator('.option.chosen').count(),answer.length);
    await submit();
  };
  const first=await current();
  assert(first.order.some((v,i)=>v!==i));
  await p.reload();assert.deepEqual(await current(),first);
  await answer();
  await p.waitForFunction(()=>active.index===1);
  assert.equal(await p.evaluate(()=>active.answers[active.ids[0]]),first.answer);
  await click('[data-action=prev]');
  assert((await p.innerText('.explain.good b')).includes('正确答案 '+first.labels+'　你的答案 '+first.labels));
  await click('[data-action=next]');
  const second=await current();
  await options.nth(second.labels==='A'?1:0).click();await submit();
  await p.waitForTimeout(850);assert(await p.isVisible('.explain.bad'));
  await click('[data-action=next]');await answer();await click('[data-action=prev]');
  await p.waitForTimeout(850);assert.equal(await p.evaluate(()=>active.index),1);
  await click('[data-action=next]');await click('[data-action=next]');await answer();
  await p.waitForTimeout(850);assert(await p.isVisible('.explain.good'));
  await p.close();console.log('PASS',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
