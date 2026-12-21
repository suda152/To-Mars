const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const bank={name:'组卷测试',questions:[
 ...['A','B','C','AC','AB'].map((answer,i)=>({section:i?'乙':'甲',title:'选择 '+i,options:['一','二','三'],answer})),
 ...['calculation','proof','short_answer','composite'].map(kind=>({section:'乙',kind,title:'大题 '+kind,
   parts:[{id:'a',kind:kind==='composite'?'proof':kind,points:5,solution:'参考答案'}]}))
]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',320],['android/build/assets/index.html',1024],['量子力学刷题-离线版.html',1280]]){
  const p=await browser.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  const click=s=>p.click(s),fill=(k,n)=>p.fill('[data-quota='+k+']',String(n)),button=p.locator('.exam-form .primary');
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(file).href);
  await click('[data-action=import]');
  for(const section of ['.doc-convert','.bank-ai']){
    await click(section+' summary');
    assert(await p.isHidden(section+' textarea[readonly]'));
    assert(await p.isEditable(section+' textarea:not([readonly])'));
  }
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}}}));
  await click('#doc-copy');
  assert(await p.isVisible('[name=manual]')&&await p.inputValue('[name=manual]'));
  await p.fill('[name=raw]',JSON.stringify(bank));
  assert(await p.isHidden('[name=manual]'));
  await click('#bank-import>.confirm-actions .primary');await click('.save-bank');
  await click('[data-action=exam]');await click('[value=types]+span');
  assert.equal(await p.locator('[data-quota]:visible').count(),6);
  assert(await p.isHidden('[name=amount]')&&await button.isDisabled());
  await fill('proof',1);assert(await p.isHidden('[name=points]'));
  for(const n of [4,-1,1.5]){await fill('single',n);assert(await button.isDisabled());}
  await fill('single',2);await fill('multiple',1);
  assert.match(await p.innerText('.exam-pool'),/3 种题型 · 共 4 题/);
  await button.click();assert.equal(await p.locator('.exam-list p').count(),4);
  await p.locator('[name=scope]+.choice-trigger').scrollIntoViewIfNeeded();await click('[name=scope]+.choice-trigger');await click('.choice-list button:has-text("甲")');
  assert(await p.isHidden('.exam-list'));
  assert.equal(await p.inputValue('[data-quota=single]'),'1');
  assert.equal(await p.locator('[data-quota]:visible').count(),1);
  await p.locator('[name=scope]+.choice-trigger').scrollIntoViewIfNeeded();await click('[name=scope]+.choice-trigger');await click('.choice-list button:has-text("全部知识点")');
  for(const k of ['single','multiple','calculation','proof','short_answer','composite'])await fill(k,k==='single'?2:1);
  await p.fill('[name=points]','2');
  await button.click();assert.match(await p.innerText('.exam-summary'),/7 题 · 26 分/);
  assert(await p.evaluate(()=>document.querySelector('#panel').scrollWidth<=document.querySelector('#panel').clientWidth+1));
  await button.click();await p.waitForSelector('.exam-bar');
  assert.deepEqual(await p.evaluate(()=>[new Set(active.ids).size,active.ids.map(id=>byId.get(id).type),active.exam.marks]),
    [7,['单选题','单选题','多选题','计算题','证明题','简答题','综合题'],[2,2,2,5,5,5,5]]);
  assert.deepEqual(errors,[]);await p.close();console.log('PASS',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
