const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const width of [390,1024,320,1280]){
  const p=await browser.newPage({viewport:{width,height:760},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(3000);
  const errors=[];
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
  const click=s=>p.click(s),wait=s=>p.waitForSelector(s),fill=(s,v)=>p.fill(s,String(v));
  await p.addInitScript(()=>{
    window.fetch=async()=>{throw Error('no network')};
    window.print=()=>{};
  });
  await p.goto(pathToFileURL(width===390?'index.html':width===1280?'量子力学刷题-离线版.html':'android/build/assets/index.html').href);
  const chooseStem=async value=>{
    await click('#settings');
    await click('#stem-choice [value='+value+']+span');
    await click('#settings-drawer [data-action=close]');
  };
  await chooseStem('float');
  await p.reload();
  await click('[data-action=import]');
  await fill('[name=raw]',fs.readFileSync('examples/mixed.json','utf8'));
  await click('#bank-import>.confirm-actions .primary');await click('.bank-review .save-bank');
  await click('[data-action=sets]');await click('[data-action=sequence]');
  await click('.option[data-i="1"]');await click('[data-action=submit]');await click('[data-action=next]');
  await wait('.ink-page');
  const focus=async()=>{await click('header [data-tool=menu]');await click('[data-tool=focus]');};
  assert(await p.isHidden('header'));
  await wait('.stem-bar');
  const box=p.locator('.work-left'),initial=await box.boundingBox();
  const paper=await p.locator('.pad .ink-scroll').boundingBox();
  await p.mouse.move(initial.x+35,initial.y+18);await p.mouse.down();
  await p.mouse.move(width-2,755,{steps:5});await p.mouse.up();
  const moved=await box.boundingBox();
  assert(moved.y>initial.y+10&&moved.x+moved.width<=width+1&&moved.y+moved.height<=761);
  await click('.stem-bar button');assert(await box.isHidden());
  assert.deepEqual(await p.locator('.pad .ink-scroll').boundingBox(),paper);
  await click('#toggle-stem');await wait('.stem-bar');
  if(width===390){
    await p.setViewportSize({width:900,height:390});
    const rotated=await box.boundingBox();
    assert(rotated.y+rotated.height<=391&&rotated.x+rotated.width<=901);
    assert(await p.locator('.stem').evaluate(el=>{
      const paragraph=el.querySelector('p'),text=paragraph.textContent;
      paragraph.textContent=text.repeat(80);
      el.scrollTop=100;
      const scrolled=el.scrollTop>0;
      paragraph.textContent=text;
      return scrolled;
    }));
    await p.setViewportSize({width,height:760});
  }
  await click('.work [data-tool=exit]');
  assert(await p.isHidden('.stem-bar'));
  await chooseStem('split');await focus();
  assert(await p.isHidden('.stem-bar')&&await box.isVisible());
  await click('.work [data-tool=exit]');
  assert(!await p.isVisible('#ask-grade'));
  assert(!await p.locator('main').innerText().then(s=>s.includes('2.92')));
  await click('header [data-tool=menu]');assert.equal(await p.locator('[data-tool=ask]').count(),0);await click('[data-action=close]:visible');
  const canvas=p.locator('.ink-scroll');await canvas.scrollIntoViewIfNeeded();
  const b=await canvas.boundingBox();
  await p.mouse.move(b.x+20,b.y+30);await p.mouse.down();await p.mouse.move(b.x+120,b.y+90,{steps:10});await p.mouse.up();
  await wait('.ink-page path');await click('[data-ink=undo]');assert.equal(await p.locator('.ink-page path').count(),0);await click('[data-ink=redo]');
  await click('.text-answer summary');await fill('#answer-text','原稿 $x^2$');await click('[data-part="1"]');
  await click('.text-answer summary');assert.equal(await p.inputValue('#answer-text'),'');
  assert.equal(await p.locator('#answer-result').count(),0);
  const revision=await p.evaluate(()=>active.written[active.ids[active.index]].revision);
  await fill('#answer-text','2920 meV');
  await p.waitForFunction(prev=>active.written[active.ids[active.index]].revision>prev,revision);
  assert(await p.isHidden('.work-status'));
  await p.reload();await click('.text-answer summary');await wait('#answer-text');
  assert.equal(await p.inputValue('#answer-text'),'原稿 $x^2$');
  assert.equal(await p.locator('.ink-page path').count(),1);
  if(width===390){
    await p.setViewportSize({width:900,height:390});assert.equal(await p.locator('.ink-page path').count(),1);
    await p.setViewportSize({width,height:760});
  }
  if(width===320||width===1024)await p.evaluate(()=>{state.theme='dark';header();});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click('#hand-in');await click('#confirm-paper');await wait('#grade');
  assert.equal(await p.locator('#answer-text').count(),0);
  await click('[data-full="0"]');await click('[data-zero="1"]');await click('#grade');
  assert.match(await p.innerText('.work-status'),/未评/);
  await click('[data-part="1"]');await wait('.work-right:has-text("参考解答")');assert.match(await p.locator('.work-left').textContent(),/2920 meV/);
  await click('[data-full="0"]');await click('[data-zero="1"]');await fill('#reason','单位错误');await click('#grade');
  await wait('.written-report .repeat-all');
  assert.match(await p.innerText('.summary'),/选择题 100%.*7\/10.*70%/);
  assert.deepEqual(await p.evaluate(()=>{const m=Library.metric(round);return [m.total,m.hits,m.earned,m.max,wrong().length];}),[2,1,7,10,1]);
  await click('[data-repeat="1"]');await click('.text-answer summary');assert.equal(await p.inputValue('#answer-text'),'');
  await click('#hand-in');await click('#confirm-paper');await wait('#grade');
  if(width===1280){
    await p.selectOption('.past select','0');await wait('.past .original');
    assert.match(await p.innerText('.past .original'),/2920/);
  }
  await click('[data-full="0"]');await click('[data-full="1"]');await click('#grade');await wait('.written-report .repeat-all');
  assert.deepEqual(await p.evaluate(()=>{const m=Library.metric(round);return [m.total,m.earned,m.max,wrong().length];}),[3,7,10,1]);
  await p.evaluate(()=>location.hash='wrong');await wait('.wrong-tools');
  assert.match(await p.innerText('.wrong-tools'),/共答 1 次 · 错 1 次/);
  await click('[data-action=known]');assert.equal(await p.locator('.wrong-tools').count(),0);
  await p.evaluate(()=>start([questions[1]],'重练'));await wait('#hand-in');await click('#hand-in');await click('#confirm-paper');await wait('#grade');
  for(const i of [0,1]){await click('[data-part="'+i+'"]');await wait('#grade');await click('[data-zero="0"]');await click('[data-zero="1"]');}
  await click('#grade');await wait('.written-report .repeat-all');await p.evaluate(()=>location.hash='wrong');await wait('.wrong-tools');
  assert.match(await p.innerText('.wrong-tools'),/共答 2 次 · 错 2 次/);await click('[data-action=known]');
  await p.evaluate(()=>location.hash='home');await click('[data-action=exam]');await click('.exam-form button');await click('.exam-form button');
  await wait('#exam-end,.exam-bar');await click('.exam-bar button');await click('#exam-end');
  await wait('#print-exam');assert.match(await p.innerText('.summary'),/总分 0 \/ 11/);
  await click('#print-exam');await p.waitForFunction(()=>!!document.querySelector('#print-paper'));
  assert.deepEqual(errors,[]);console.log('PASS mixed',width);await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
