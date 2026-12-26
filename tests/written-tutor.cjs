const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',320],['android/build/assets/index.html',1024],['量子力学刷题-离线版.html',390]]){
  const p=await b.newPage({viewport:{width,height:760},reducedMotion:'reduce'});
  p.setDefaultTimeout(5000);
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  const click=s=>p.click(s),wait=s=>p.waitForSelector(s);
  await p.addInitScript(()=>{
    localStorage.setItem('mars.api.v1',JSON.stringify([{endpoint:'https://mock.invalid/chat/completions',model:'mock',key:'test'}]));
    window.sent=[];
    window.fetch=async(_,opts)=>{
      sent.push(JSON.parse(opts.body).messages[0].content);
      if(window.delay)await new Promise(resolve=>window.release=resolve);
      return new Response(JSON.stringify({choices:[{message:{content:'核验 $x^2$ <script>bad()</script>'}}]}));
    };
  });
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(raw=>{
    const q=ImportBank.parse(raw).list[1];
    const other={...q,id:'1-3',no:3,title:'第二道大题',figures:[{url:document.createElement('canvas').toDataURL()}]};
    const last={...q,id:'1-4',no:4,title:'第三道大题'};
    profile.courses.push({name:'测试',bank:{subjects:[{name:'试卷',questions:[q,other,last]}],sections:[q.section]},favorites:[],rounds:[Library.fresh()]});
    Library.choose(0);start(questions,'大题练习');
  },fs.readFileSync('examples/mixed.json','utf8'));
  await click('[data-part="1"]');await click('.text-answer summary');await p.fill('#answer-text','学生私密草稿');
  await click('.explain-written');assert.equal(await p.evaluate(()=>sent.length),0);
  await click('#tutor-send');await wait('.tutor-answer .katex');
  assert.equal(await p.locator('.tutor-answer script').count(),0);
  const prompt=await p.evaluate(()=>sent[0]);
  assert.match(prompt,/量纲/);assert.match(prompt,/分步解答/);assert.match(prompt,/证明这两个/);
  assert.doesNotMatch(prompt,/私密草稿|2\.92/);
  await click('[value=hint]+span');await click('#tutor-send');await wait('.tutor-answer .katex');
  assert.match(await p.evaluate(()=>sent[1]),/不要写完整推导/);
  await click('.written-tutor .written-next');await wait('.explain-written');
  assert.equal(await p.evaluate(()=>active.index),1);
  await p.evaluate(()=>document.body.classList.add('focus-play'));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click('.work-actions [data-action=prev]');await click('[data-part="1"]');
  await click('.text-answer summary');assert.equal(await p.inputValue('#answer-text'),'学生私密草稿');
  await click('.explain-written');await wait('.tutor-answer .katex');
  assert.equal(await p.evaluate(()=>sent.length),2);
  await click('.written-tutor [data-action=close]');await click('.work [data-tool=exit]');
  await click('#hand-in');await click('#confirm-paper');await wait('#grade');
  await click('.explain-written');await wait('.tutor-answer .katex');
  await click('.written-tutor [data-action=close]');await click('.work-actions .written-next');
  await wait('#hand-in');
  await p.evaluate(()=>start([questions[0]],'单题'));
  await p.waitForFunction(()=>active.ids.length===1&&document.querySelector('#hand-in'));
  await click('#hand-in');await click('#confirm-paper');await wait('#grade');
  for(const i of [0,1]){
    await click('[data-part="'+i+'"]');await wait('#grade');
    for(const button of await p.locator('[data-full]').all())await button.click();
  }
  await click('#grade');await wait('.written-report .written-next');
  await click('[data-explain-part="0"]');await click('.written-tutor summary');
  assert.match(await p.innerText('.written-tutor pre'),/避免循环论证/);
  await click('.written-tutor [data-action=close]');await click('.written-report .written-next');
  await p.waitForFunction(()=>active.ids[0]==='1-3'&&document.querySelector('#hand-in'));
  await p.evaluate(()=>{window.delay=true;});
  await click('.explain-written');await click('#tutor-send');await p.waitForFunction(()=>!!window.release);
  assert(await p.evaluate(()=>sent.at(-1)[1].image_url.url.startsWith('data:image/png')));
  await click('.written-tutor .written-next');await p.waitForFunction(()=>active.ids[0]==='1-4'&&document.querySelector('#hand-in'));
  await p.evaluate(()=>release());assert(await p.isHidden('.written-next'));
  await p.evaluate(()=>start(questions,'考试',{exam:{start:Date.now(),deadline:Date.now()+60000,marks:[10,10,10]}}));
  await wait('.exam-bar');assert.equal(await p.locator('.explain-written').count(),0);
  await click('.work-actions .written-next');await p.waitForFunction(()=>active.index===1);
  assert.deepEqual(errors,[]);console.log('PASS',width);await p.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
