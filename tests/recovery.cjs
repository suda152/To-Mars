const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1024,height:768},hasTouch:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(3500);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 const click=s=>p.click(s),wait=s=>p.waitForSelector(s);
 await p.addInitScript(()=>{
   localStorage.setItem('mars.api.v1',JSON.stringify([{endpoint:'https://mock.invalid/chat/completions',model:'mock',key:'dummy'}]));
   window.calls=0;window.print=()=>{window.requested=true;};
   window.fetch=async(url,opts)=>{
     calls++;
     const content=JSON.parse(opts.body).messages[0].content;
     window.vision=Array.isArray(content);
     const prompt=vision?content[0].text:content;
     const data=JSON.parse(prompt.split('编号：')[1].split('\n')[0]);
     data.items.forEach(i=>{i.earned=1;i.needsReview=false;i.evidence='模拟建议';});
     if(window.delay)await new Promise(resolve=>window.reply=resolve);
     return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(data)}}]}));
   };
 });
 await p.goto(pathToFileURL('index.html').href);
 await p.evaluate(raw=>{
   const list=ImportBank.parse(raw).list;
   profile.courses.push({name:'mock',bank:{subjects:[{name:'题库',questions:list}],sections:list.map(q=>q.section)},favorites:[],rounds:[Library.fresh()]});
   Library.choose(0);start([questions[1]],'草稿');
 },fs.readFileSync('examples/mixed.json','utf8'));
 await click('.text-answer summary');await wait('#answer-text');
 if(process.env.CAPTURE)await p.screenshot({path:'tmp/bank-tests/work.png'});
 await p.evaluate(()=>{
    const original=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==='papers'){IDBObjectStore.prototype.put=original;this.transaction.abort();throw Error('quota');}
      return original.apply(this,args);
    };
 });
 await p.fill('#answer-text','保留此稿');await wait('#save-paper:text("重试")');
 await click('#save-paper');await p.locator('.work-status').waitFor({state:'hidden'});
 await p.reload();await click('.text-answer summary');await wait('#answer-text');assert.equal(await p.inputValue('#answer-text'),'保留此稿');
 await click('[data-ink=more-tools]');await click('[data-ink=finger]');
 const pad=p.locator('.ink-scroll');await pad.scrollIntoViewIfNeeded();
 const rect=await pad.boundingBox(),cdp=await p.context().newCDPSession(p);
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((x,id)=>({x:rect.x+x,y:rect.y+80,id}))});
 await touch('touchStart',[50]);await touch('touchMove',[150]);await touch('touchEnd',[]);
 // A perfectly horizontal SVG centerline has zero bounding-box height.
 const line=p.locator('.ink-page path').first();
 await line.waitFor({state:'attached'});
 assert(await line.evaluate(el=>el.getTotalLength()>0&&el.isPointInStroke(el.getPointAtLength(el.getTotalLength()/2))));
 await touch('touchStart',[50]);await touch('touchStart',[50,100]);await touch('touchMove',[40,150]);await touch('touchEnd',[]);
 assert.equal(await p.locator('.ink-page path').count(),1);
 await click('[data-ink=more-tools]');await click('[data-ink=add]');
 assert.equal(await p.evaluate(async()=>(await Manuscripts.snapshot())[0].parts[0].pages.length),2);
 await click('#hand-in');await click('#confirm-paper');await wait('#grade');
 await click('#ask-grade');await wait('#grade-send');await click('#panel [data-action=close]');
 assert.equal(await p.evaluate(()=>calls),0);
 await click('#ask-grade');await p.check('#vision');await p.evaluate(()=>window.delay=true);
 await click('#grade-send');await p.waitForFunction(()=>window.reply!==undefined);await click('#panel [data-action=close]');
 await p.evaluate(()=>{reply();window.delay=false;});
 await click('#ask-grade');await p.check('#vision');await click('#grade-send');await wait('#adopt');
 assert(await p.evaluate(()=>vision));assert.equal(await p.inputValue('[data-score="0"]'),'');
 await click('#adopt');await wait('[data-score="0"][value="1"]');
 assert.equal(await p.evaluate(()=>active.written['1-2'].earned),undefined);
 await p.evaluate(()=>{delete active.written;delete active.times;round.days={};save();});
 await p.reload();await wait('#grade');assert.equal(await p.evaluate(()=>Library.metric(round).total),1);
 await p.evaluate(()=>location.hash='home');await wait('[data-action=exam]');
 await p.evaluate(()=>start([questions[0],questions[1]],'考试',{exam:{start:Date.now(),deadline:Date.now()+120000,marks:[2,10]}}));
 await click('.option[data-i="1"]');await click('.option[data-i="1"]');await click('.option[data-i="1"]');
 assert.equal(await p.locator('.explain').count(),0);
 await click('.foot [data-action=jump]');await click('.text-answer summary');await wait('#answer-text');
 for(let i=0;i<2;i++){
   if(i){await click('[data-ink=more-tools]');await click('[data-ink=add]');}
   await pad.scrollIntoViewIfNeeded();
   const pos=await pad.boundingBox();
   await p.mouse.move(pos.x+20,pos.y+25);await p.mouse.down();await p.mouse.move(pos.x+125,pos.y+100);await p.mouse.up();
 }
 await p.fill('#answer-text','交卷原稿');
 assert(await p.evaluate(async()=>(await Manuscripts.snapshot()).some(doc=>doc.parts[0].text==='交卷原稿')));
 await p.evaluate(()=>{active.exam.deadline=Date.now()-1;save();});
 await p.reload();await wait('#print-exam');
 assert.match(await p.innerText('.summary'),/已确定 2 分 · 待评 1/);
 assert.equal(await p.evaluate(()=>Library.metric(round).total),3);
 await click('#print-exam');
 await p.waitForFunction(()=>window.requested);
 assert.equal(await p.locator('#print-paper .ink-page').count(),2);
 await p.emulateMedia({media:'print'});
 assert(await p.isVisible('#print-paper'));assert(!await p.isVisible('main'));
 assert(await p.evaluate(()=>Array.from(document.querySelectorAll('#print-paper .formula')).every(e=>e.scrollWidth<=e.clientWidth+2)));
 const pdf=await p.pdf({format:'A4',printBackground:true});
 assert(pdf.length>10000);
 await p.emulateMedia({media:'screen'});
 await p.reload();await wait('#print-exam');assert.equal(await p.evaluate(()=>Library.metric(round).total),3);
 await p.evaluate(()=>location.hash='home');await wait('[data-action=exam]');
 await p.evaluate(()=>start([questions[0]],'首次'));
 await click('.option[data-i="0"]');await click('[data-action=submit]');
 await p.evaluate(()=>location.hash='wrong');await wait('.wrong-tools');
 await click('[data-action=known]');await click('#wrong-archive');await click('[data-action=restore-wrong]');await wait('[data-action=known]');
 await click('[data-action=known]');await p.evaluate(()=>start([questions[0]],'再次'));
 await click('.option[data-i="0"]');await click('[data-action=submit]');
 await p.evaluate(()=>location.hash='wrong');await wait('.wrong-tools');
 assert.match(await p.innerText('.wrong-tools'),/共答 3 次 · 错 2 次/);
 await p.evaluate(()=>{
   const q={kind:'short_answer',title:'写出定义',parts:[{id:'a',kind:'short_answer',solution:'参考定义',points:5}]};
   const {list}=ImportBank.parse(JSON.stringify([q]));
   profile.courses.push({name:'单问',bank:{subjects:[{name:'简答',questions:list}],sections:[list[0].section]},favorites:[],rounds:[Library.fresh()]});
   Library.choose(1);start(questions,'简答');
 });
 async function handIn(){
   await wait('#hand-in');await click('.text-answer summary');await p.fill('#answer-text','定义');
   await click('#hand-in');await click('#confirm-paper');await wait('#grade');
 }
 await handIn();
 assert.equal(await p.locator('[data-score]').count(),1);
 await p.fill('[data-score]','2.5');await click('#grade');await wait('.repeat-all');
 await click('.written-report [data-action=jump]');await wait('#grade');
 await p.fill('[data-score]','3.5');await click('#grade');await wait('.repeat-all');
 assert.deepEqual(await p.evaluate(()=>[Library.metric(round).total,wrong().length,Library.metric(round).earned]),[1,1,3.5]);
 await click('.repeat-all');await handIn();await click('[data-full]');await click('#grade');await wait('.repeat-all');
 assert.equal(await p.evaluate(()=>wrong().length),0);
 await p.evaluate(()=>{Library.remove(Library.attempts().find(e=>e.run===active));location.hash='wrong';});
 await wait('.wrong-tools');
 assert.deepEqual(await p.evaluate(()=>[Library.metric(round).total,wrong().length,Library.metric(round).earned]),[1,1,3.5]);
 await p.reload();await wait('.wrong-tools');
 assert.match(await p.innerText('.wrong-tools'),/共答 1 次 · 错 1 次/);
 assert.deepEqual(errors,[]);console.log('PASS draft failure, touch, AI cancel and adoption, expired exam, wrong history');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
