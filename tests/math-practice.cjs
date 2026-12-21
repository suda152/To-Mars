const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',360],['android/build/assets/index.html',1024]]){
  const p=await browser.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
  p.setDefaultTimeout(7000);
  const errors=[],dialogs=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>{dialogs.push(d.message());d.accept();});
  await p.goto(pathToFileURL(file).href);
  assert.deepEqual(await p.evaluate(()=>ImportBank.parse('一、计算题\n1. （6分）求电场。\n解：略\n2. 求电势。\n解：略').list.map(q=>q.points)),[6,1]);
  await p.click('[data-action=import]');
  await p.fill('#course-name','数学排版');
  const rows=[
    {title:'求 ∇·(A×B) 的展开式',options:['B·(∇×A)-A·(∇×B)','\\frac{1}{2}'],answer:'A',explain:'能量 E=mc²'},
    {kind:'calculation',title:'计算 √(x²+y²)',parts:[{kind:'calculation',solution:'x_1=2'}]},
    {kind:'proof',title:'证明',parts:[{kind:'proof',solution:'略',rubric:[{id:'a',points:2,label:'过程'},{id:'b',points:3,label:'答案'}]}]},
    {title:'$x',options:['一','二'],answer:'B'}];
  await p.fill('#bank-raw',JSON.stringify(rows));
  await p.click('#bank-import>.confirm-actions .primary');
  await p.click('.save-bank');
  assert.equal(dialogs.length,2);
  await p.waitForFunction(()=>questions.length===4);
  await p.reload();
  await p.waitForFunction(()=>questions.length===4);
  assert.deepEqual(await p.evaluate(()=>questions.slice(1,3).map(q=>q.points)),[1,5]);
  assert.equal(await p.evaluate(()=>questions[0].title),rows[0].title);
  await p.evaluate(()=>start([questions[0]],'练习'));
  await p.waitForSelector('.paper h3 .katex');
  assert.equal(await p.locator('.option .katex').count(),2);
  await p.locator('.option').first().click();
  await p.click('[data-action=submit]');
  await p.waitForSelector('.explain .katex');
  await p.evaluate(()=>start([questions[1]],'大题'));
  await p.waitForSelector('.stem .katex');
  const result=await p.evaluate(()=>['∇·[E0 sin(k·r)]=____','$$\\begin{matrix}a&b\\\\c&d\\end{matrix}$$','\\(x^2\\)','T_ij','30×10^9 Hz','题号 2-7','普通题干','____','2026-12-18'].map(t=>rich(t).includes('class="katex"')));
  assert.deepEqual(result,[true,true,true,true,true,false,false,false,false]);
  assert.deepEqual(errors,[]);
  console.log('PASS',file);await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
