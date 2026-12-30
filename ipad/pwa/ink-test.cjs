const assert=require('node:assert/strict');
const {webkit,chromium}=require('playwright');
const {readFileSync}=require('node:fs'),path=require('node:path');
const server=require('./serve.cjs')('/practice/');
(async()=>{
  const browser=process.argv.includes('--chrome')?await chromium.launch({channel:'chrome'}):await webkit.launch();
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/practice/';
    const context=await browser.newContext({viewport:{width:1100,height:800},hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
    const p=await context.newPage();
    const errors=[];
    p.setDefaultTimeout(18000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    const wait=s=>p.waitForSelector(s),click=s=>p.click(s);
    await p.goto(url,{timeout:60000});
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.evaluate(raw=>{
      const q=ImportBank.parse(raw).list[1];
      const items=[q,{...q,id:'1-3',no:3}];
      profile.courses.push({name:'手写测试',bank:{subjects:[{name:'测试',questions:items}],sections:[q.section]},favorites:[],rounds:[Library.fresh()]});
      Library.choose(0);start(questions,'手写测试');
    },readFileSync(path.join(__dirname,'../../examples/mixed.json'),'utf8'));
    const port='.pad .ink-scroll';
    await wait(port);await click('#toggle-stem');
    const rect=await p.locator(port).boundingBox();
    const draw=async()=>{
      const rect=await p.locator(port).boundingBox();
      await p.mouse.move(rect.x+50,rect.y+50);await p.mouse.down();
      await p.mouse.move(rect.x+200,rect.y+95,{steps:8});
      assert(await p.isVisible('.pad canvas.ink-live'));
      await p.mouse.up();
      assert(await p.isHidden('.pad canvas.ink-live'));
    };
    const snapshot=()=>p.evaluate(async()=>(await Manuscripts.snapshot())[0]);
    await p.evaluate(()=>{
      const check=(value,label)=>{if(!value)throw Error(label);};
      const prev={x:0,y:0,speed:1};
      const last={x:8,y:0,speed:1,time:16,dt:8,d:8,alignment:1};
      const sample={pointerType:'pen',getPredictedEvents:()=>[{timeStamp:24,clientX:16,clientY:1}]};
      const forecast=(overrides,lead=100)=>InkPriority.forecast(sample,prev,{...last,...overrides},lead,(x,y)=>[x,y]);
      check(forecast({})[0]>8&&forecast({})[1]>0,'pen hint');
      check(!forecast({alignment:0})&&!forecast({dt:50})&&!forecast({},0),'turn, pause and off');
      check(forecast({speed:.2})[0]<forecast({})[0],'speed response');
      sample.getPredictedEvents=()=>[{timeStamp:24,clientX:-300,clientY:800}];
      check(forecast({})[1]===0&&forecast({})[0]<=20,'rejected wrong direction');
      const put=IDBObjectStore.prototype.put,add=IDBObjectStore.prototype.add;
      window.writes=[];
      IDBObjectStore.prototype.put=function(value,key){
        if(this.name==='papers')writes.push('base');
        return put.apply(this,arguments);
      };
      IDBObjectStore.prototype.add=function(value,key){
        if(this.name==='papers'&&Array.isArray(key)){
          writes.push(value.edits.reduce((n,e)=>n+e.strokes.length,0));
          if(window.failInk){failInk=false;this.transaction.abort();throw Error('quota');}
        }
        return add.apply(this,arguments);
      };
    });
    await draw();
    await p.evaluate(()=>{window.idleRan=false;});
    await p.mouse.move(rect.x+45,rect.y+80);await p.mouse.down();
    await p.evaluate(()=>InkPriority.later(()=>{idleRan=true;}));
    await p.mouse.move(rect.x+100,rect.y+80,{steps:4});
    assert(await p.evaluate(()=>document.body.classList.contains('inking')&&!idleRan));
    await p.mouse.up();
    await p.waitForFunction(()=>idleRan&&!document.body.classList.contains('inking'));
    const two=await snapshot();
    assert.equal(two.parts[0].pages[0].length,2);
    assert.deepEqual(await p.evaluate(()=>writes),['base',1]);
    await p.evaluate(()=>{window.failInk=true;});
    await draw();await wait('#save-paper');await click('#save-paper');await p.waitForSelector('#save-paper',{state:'hidden'});
    const three=await snapshot();assert.equal(three.parts[0].pages[0].length,3);
    await click('[data-ink=undo]');
    assert.deepEqual((await snapshot()).parts[0].pages,two.parts[0].pages);
    await click('[data-ink=redo]');
    await click('[data-ink=more-tools]');await click('[data-ink=add]');
    await draw();await draw();
    await click('[data-part="1"]');await wait('[data-part="1"][aria-pressed=true]');
    await click('[data-ink=pen]');await click('[data-nib=fountain]');await click('[data-ink=pen]');
    await draw();await draw();
    const multi=await snapshot();
    assert.equal(multi.parts[0].pages[1].length,2);
    assert.equal(multi.parts[1].pages[0][1].nib,'fountain');
    assert.deepEqual(multi.parts[0].pages[0],three.parts[0].pages[0]);
    await p.reload();await wait(port);
    assert.deepEqual(await p.evaluate(async()=>Manuscripts.read(active,byId.get(active.ids[0]))),multi);
    const stale=await context.newPage();
    await stale.goto(p.url(),{timeout:60000});await stale.waitForSelector(port);
    await draw();await snapshot();
    assert(await stale.evaluate(async()=>{
      const q=byId.get(active.ids[0]),doc=await Manuscripts.read(active,q);
      doc.parts[0].text='过期窗口';
      try{await Manuscripts.write(round,active,q,doc);return false;}
      catch{return Manuscripts.failed.has(doc.key);}
    }));
    await stale.close();
    assert.equal((await snapshot()).parts[0].text,multi.parts[0].text);
    // A legacy backup consists solely of ordinary paper objects. Install that
    // shape, append to a long mixed-colour page, and check vector/canvas parity.
    await p.evaluate(async()=>{
      const [doc]=await Manuscripts.snapshot();
      doc.parts[0].pages=[Array.from({length:160},(_,i)=>({
        width:6,color:i%4,curve:true,xy:[30,25+5*i,46,25+5*i,65,25+5*i]
      }))];
      await Manuscripts.replace([doc],()=>{});
      play();
    });
    const cache='.pad .ink-history';
    await wait(cache);
    await p.waitForFunction(()=>document.querySelectorAll('.pad .ink-page path').length===12);
    assert(await p.evaluate(()=>{
      const c=document.querySelector('.ink-history'),svg=document.querySelector('.pad .ink-page');
      const ctx=c.getContext('2d');
      const rgba=ctx.getImageData(c.width*45/900,c.height*25/svg.viewBox.baseVal.height,1,1).data;
      return rgba[3]>200&&getComputedStyle(svg).backgroundImage==='none'&&c.width*c.height<3410000;
    }));
    await click('[data-ink=more-tools]');await click('[data-ink=more]');
    await click('[data-ink=more-tools]');await click('[data-ink=fit]');
    await p.evaluate(()=>document.documentElement.classList.add('dark'));
    await wait(cache);
    await p.waitForFunction(()=>{
      const c=document.querySelector('.ink-history'),svg=document.querySelector('.pad .ink-page');
      return c&&c.getContext('2d').getImageData(c.width*45/900,c.height*25/svg.viewBox.baseVal.height,1,1).data[0]>170;
    });
    // Erase through the bitmap layer using the original page coordinates.
    await click('[data-ink=erase]');
    const sheet=await p.locator('.pad svg.ink-page').boundingBox();
    await p.mouse.click(sheet.x+45*sheet.width/900,sheet.y+25*sheet.width/900);
    assert((await snapshot()).parts[0].pages[0].length<160);
    await click('[data-ink=undo]');await click('[data-ink=erase]');
    assert.equal((await snapshot()).parts[0].pages[0].length,160);
    await wait(cache);
    await draw();
    const dense=await snapshot();
    assert.equal(dense.parts[0].pages[0].length,161);
    await click('.written-next');await wait('.question-number span:text("2 / 2")');
    await click('.written-prev');await wait(cache);
    assert.deepEqual((await snapshot()).parts,dense.parts);
    await click('[data-ink=more-tools]');await click('[data-ink=clear]');
    assert.equal((await snapshot()).parts[0].pages[0].length,0);
    assert(await p.isHidden(cache));
    await click('[data-ink=undo]');await wait(cache);
    assert.deepEqual((await snapshot()).parts,dense.parts);
    await draw();await snapshot();
    server.close();server.closeAllConnections();
    await p.reload();await wait(cache);
    assert.equal(await p.evaluate(async()=>(await Manuscripts.read(active,byId.get(active.ids[0]))).parts[0].pages[0].length),162);
    await click('#hand-in');await click('#confirm-paper');await wait('#grade');
    assert.equal(await p.locator('.original .ink-page path').count(),162);
    assert((await snapshot()).submitted);
    await p.evaluate(async()=>Manuscripts.remove(active));
    assert.equal(await p.evaluate(async()=>(await Manuscripts.snapshot()).length),0);
    assert.deepEqual(errors,[]);
    console.log('PASS PWA ink',browser.browserType().name());
  }finally{server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
