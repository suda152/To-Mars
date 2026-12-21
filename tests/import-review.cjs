const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',320],['android/build/assets/index.html',1024]]){
  const p=await browser.newPage({viewport:{width,height:780},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const confirmations=[];
  let rejectAt=0;
  p.on('dialog',d=>{
    confirmations.push(d.message());
    return confirmations.length===rejectAt?d.dismiss():d.accept();
  });
  p.setDefaultTimeout(8000);
  await p.goto(pathToFileURL(file).href);
  await p.click('[data-action=import]');
  await p.fill('#course-name','试卷');
  const original='1. 原始内容\n2. 不可覆盖';
  await p.fill('#bank-raw',original);
  await p.click('.doc-convert summary');
  const rows=[{title:'题干\n$$x^2$$',kind:'composite',parts:[{kind:'proof',prompt:'甲',points:null,solution:''},{kind:'calculation',prompt:'乙',points:2,solution:'两行\n答案'}]},
   {title:'第二题',options:['$x$','y'],answer:'B'},{title:'$缺失',options:['甲','乙'],answer:'A'}];
  await p.fill('[name=converted]',JSON.stringify(rows));
  await p.click('#doc-apply');
  const first=s=>p.locator('.doc-question').first().locator(s);
  assert.match(await p.innerText('.bank-status'),/2 题待修正/);
  await first('summary').click();
  await first('[data-op=edit]').click();
  await first('[data-path="parts.0.points"]').fill('3');
  await first('[data-path="parts.0.solution"]').fill('证明');
  assert.match(await p.innerText('.bank-status'),/1 题待修正/);
  await first('[data-op=split]').click();
  assert.equal(await p.locator('.doc-question').count(),4);
  await first('[data-op=merge]').click();
  assert.equal(await p.locator('.doc-question').count(),3);
  await p.click('[data-op=undo]');
  assert.equal(await p.locator('.doc-question').count(),4);
  await first('summary').click();
  await p.evaluate(()=>{
    window.sent=[];
    MarsAPI.request=async prompt=>{
      sent.push(prompt);
      return JSON.stringify([{title:'新题干',kind:'proof',parts:[{id:'1',kind:'proof',points:3,solution:'证明'}]}]);
    };
  });
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}}));
  await first('[data-op=copy]').click();
  assert(await p.evaluate(()=>copied.includes('证明')&&!copied.includes('第二题')));
  await first('[data-op=ai]').click();
  await first('.row-json').waitFor();
  assert(!(await first('summary').textContent()).includes('新题干'));
  assert(await p.evaluate(()=>!sent[0].includes('第二题')));
  await first('[data-op=apply]').click();
  assert((await first('summary').textContent()).includes('新题干'));
  assert.equal(await p.inputValue('#bank-raw'),original);
  assert(await p.evaluate(()=>$('#panel').scrollWidth<=$('#panel').clientWidth));
  await p.click('[data-op=skip]');
  await p.waitForFunction(()=>course.name==='试卷');
  assert.deepEqual(await p.evaluate(()=>questions.map(q=>q.id)),['1-1','1-2','1-3']);
  assert.equal(await p.evaluate(()=>questions[1].parts[0].solution),'两行\n答案');
  await p.click('[data-action=import]');
  await p.fill('#course-name','宽松导入');
  await p.fill('#bank-raw','1. 计算题 求和\n解答：略\n2. 某题\nA. 甲\nC. 丙\n答案：C\n3. $x\nA. 一\nB. 二\n答案：B');
  await p.click('#bank-import>.confirm-actions .primary');
  assert.match(await p.locator('.doc-question').first().textContent(),/默认 1 分/);
  for(const stop of [1,2,0]){
    confirmations.length=0;rejectAt=stop;
    await p.click('.save-bank');
    assert.equal(confirmations.length,stop||2);
    if(stop)assert.equal(await p.evaluate(()=>course.name),'试卷');
  }
  await p.waitForFunction(()=>course.name==='宽松导入');
  assert.deepEqual(await p.evaluate(()=>questions.map(q=>q.kind||q.answer)),['calculation','short_answer','B']);
  assert.equal(await p.evaluate(()=>questions[0].points),1);
  assert.match(await p.evaluate(()=>questions[1].title),/C\. 丙/);
  await p.click('[data-action=import]');
  await p.fill('#bank-raw','1.1\n'+'甲'.repeat(3500)+'\n1.2\n'+'乙'.repeat(1500));
  await p.click('.doc-convert summary');
  await p.evaluate(()=>{$('#doc-send').disabled=false;$('#doc-send').hidden=false;});
  await p.click('#doc-send');
  await p.waitForSelector('.doc-question');
  assert.equal(await p.evaluate(()=>sent.length),3);
  assert.equal(await p.locator('.doc-question').count(),2);
  assert.deepEqual(errors,[]);
  console.log('PASS',file);await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
