const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const fs=require('node:fs');
(async()=>{
 const browser=process.env.TEST_WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',320],['android/build/assets/index.html',1100],['量子力学刷题-离线版.html',390]]){
  const p=await browser.newPage({viewport:{width,height:820},deviceScaleFactor:1.5,reducedMotion:'reduce',hasTouch:true});
  p.setDefaultTimeout(process.env.TEST_WEBKIT?20000:6000);
  const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  await p.goto(pathToFileURL(file).href);
  const click=s=>p.click(s);
  await click('#settings');await click('.ink-settings [data-nib=fountain]');
  await click('.ink-settings summary');
  await p.locator('.ink-settings [data-feel=lead]').press('End');
  assert.equal(await p.inputValue('.ink-settings [data-feel=lead]'),'100');
  const trial=p.locator('.ink-trial svg');
  await trial.scrollIntoViewIfNeeded();
  const bounds=await trial.boundingBox();
  await p.mouse.move(bounds.x+20,bounds.y+24);await p.mouse.down();
  await p.mouse.move(bounds.x+105,bounds.y+45,{steps:8});await p.mouse.up();
  assert.equal(await trial.locator('path[fill]').count(),1);
  await click('.ink-trial button');
  assert.equal(await trial.locator('path').count(),0);
  assert.equal(await p.inputValue('.ink-settings [data-feel=lead]'),'100');
  if(width===1100)await p.locator('.ink-settings').screenshot({path:'tmp/ink-settings-desktop.png'});
  await click('#settings-drawer [data-action=close]');
  await p.reload();
  await p.evaluate(raw=>{
    const list=ImportBank.parse(raw).list;
    profile.courses.push({name:'测试',bank:{subjects:[{name:'试卷',questions:list}],sections:list.map(q=>q.section)},favorites:[],rounds:[Library.fresh()]});
    Library.choose(0);start([questions[1]],'笔迹');
  },fs.readFileSync('examples/mixed.json','utf8'));
  await click('.pad [data-ink=pen]');
  assert.equal(await p.getAttribute('.pad [data-nib=fountain]','aria-pressed'),'true');
  assert.equal(await p.inputValue('.pad [data-feel=lead]'),'100');
  await click('.pad [data-size="8"]');
  await click('.pad .ink-feel summary');
  await p.locator('.pad [data-feel=pressure]').scrollIntoViewIfNeeded();
  assert(await p.locator('.pad .pen-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(width===320)await p.screenshot({path:'tmp/ink-settings-320.png'});
  await click('.pad [data-ink=pen]');
  await p.locator('.pad .ink-scroll').scrollIntoViewIfNeeded();
  const report=await p.evaluate(async()=>{
    const pad=document.querySelector('.pad'),port=pad.querySelector('.ink-scroll');
    const canvas=port.querySelector('canvas'),svg=port.querySelector('svg');
    const doc=await Manuscripts.read(active,byId.get(active.ids[active.index])),a=doc.parts[0];
    const check=(b,s)=>{if(!b)throw Error(s)};
    const desktop=!document.body.classList.contains('android');
    let toggled=false;
    const visibility=new MutationObserver(()=>{toggled=true;});
    visibility.observe(canvas,{attributes:true,attributeFilter:['hidden']});
    const idle=()=>canvas.hidden===!desktop;
    const r=svg.getBoundingClientRect(),scale=900/r.width;
    const capture=port.setPointerCapture;
    port.setPointerCapture=()=>{};
    let time=0;
    function send(type,x,y,pressure=.5,device='pen',w=2){
      port['onpointer'+type]({type:'pointer'+type,pointerType:device,pointerId:device==='pen'?1:2,button:0,target:port.querySelector('svg'),
        preventDefault(){},clientX:r.left+x,clientY:r.top+y,width:w,height:w,pressure,timeStamp:time+=8});
    }
    send('down',18,20,.5,'touch',48);
    check(a.pages[0].length===0&&idle(),'palm');
    send('down',20,32,.2);
    send('down',65,32,.5,'touch',10);
    for(let x=28;x<=100;x+=8)send('move',x,32,x<64?.18:.93);
    check(!canvas.hidden,'live surface');
    const ctx=canvas.getContext('2d');
    if(desktop)check(!ctx.getContextAttributes?.().desynchronized,'composited preview');
    const tip=()=>{
      const rect=canvas.getBoundingClientRect();
      const at=(x,y)=>ctx.getImageData((r.left+x-rect.left)*canvas.width/rect.width,(r.top+y-rect.top)*canvas.height/rect.height,1,1).data[3];
      return [at(100,32),at(109,32)];
    };
    const ahead=tip();
    check(ahead[0]&&ahead[1],'live prediction '+ahead);
    await new Promise(resolve=>setTimeout(resolve,65));
    const stopped=tip();check(stopped[0]&&!stopped[1],'stationary tip '+stopped);
    check(Math.abs(a.pages[0][0].xy.at(-2)/scale-100)<.05,'predicted data leaked');
    send('move',100,50,.8);send('up',100,52,0);
    check(idle()&&(!desktop||tip().every(a=>!a)),'clear preview on release');
    const pen=a.pages[0][0],d=svg.querySelector('path').getAttribute('d');
    check(pen.radii.length===pen.xy.length/2&&pen.radii[9]>pen.radii[3]*1.5,'pressure response');
    check(pen.radii.at(-1)<pen.radii.at(-2),'taper');
    check(a.pages[0].length===1&&InkPad.pages(a).includes(d),'committed path');
    check(InkPad.images(a)[0].startsWith('data:image/png'),'PNG');
    send('down',120,90,.4,'touch',9);
    check(a.pages[0].length===1,'post-pen palm');
    // The final five pixels can taper across a chunk boundary.
    send('down',20,70,.5);
    for(let i=1;i<=100;i++)send('move',20+i*.75,70,.7);
    send('up',95,70,0);
    check(InkPad.pages(a).includes(svg.lastElementChild.getAttribute('d')),'tapered chunk replay');
    pad.querySelector('[data-ink=undo]').click();
    pad.querySelector('[data-nib=pencil]').click();
    send('down',20,88);
    for(let i=1;i<190;i++)send('move',20+i,88+16*Math.sin(i/15),.5+.4*Math.sin(i/19));
    send('up',210,88,0);
    const page=port.querySelector('svg');
    check(page.querySelectorAll('path').length===2&&idle(),'chunk cleanup');
    if(desktop){
      check(canvas===port.querySelector('.ink-live')&&!toggled&&!visibility.takeRecords().length,'stable preview across strokes');
      check(!ctx.getImageData(0,0,canvas.width,canvas.height).data.some(Boolean),'transparent after lift');
    }
    visibility.disconnect();
    check(a.pages[0][1].nib==='pencil'&&page.lastElementChild.getAttribute('fill-opacity')==='0.72','pencil');
    port.setPointerCapture=capture;
    return [d,page.lastElementChild.getAttribute('d')];
  });
  assert.equal(await p.evaluate(async()=>(await Manuscripts.snapshot())[0].parts[0].pages[0].length),2);
  await p.reload();
  await p.waitForSelector('.pad .ink-page path');
  assert.deepEqual(await p.locator('.pad .ink-page path').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d'))),report);
  await click('.pad [data-ink=pen]');await click('.pad .ink-feel summary');await click('.pad [data-reset-ink]');
  assert.equal(await p.getAttribute('.pad [data-nib=ball]','aria-pressed'),'true');
  assert.equal(await p.inputValue('.pad [data-feel=lead]'),'45');
  await p.locator('.pad [data-feel=lead]').press('Home');
  await click('.pad [data-ink=pen]');
  await p.setViewportSize({width:820,height:390});
  await click('.pad [data-ink=more-tools]');await click('.pad [data-ink=more]');
  await p.locator('.pad .ink-scroll').scrollIntoViewIfNeeded();
  const zoomed=await p.evaluate(()=>{
    const port=document.querySelector('.pad .ink-scroll'),canvas=port.querySelector('canvas');
    port.scrollTop=95;port.scrollLeft=40;
    const r=port.getBoundingClientRect(),svg=port.querySelector('svg');
    const capture=port.setPointerCapture;
    port.setPointerCapture=()=>{};
    function send(type,x){
      port['onpointer'+type]({type:'pointer'+type,pointerType:'pen',pointerId:1,button:0,target:svg,
        preventDefault(){},clientX:r.left+x,clientY:r.top+40,pressure:.5,timeStamp:x});
    }
    send('down',30);send('move',60);send('move',90);
    const rect=canvas.getBoundingClientRect(),ctx=canvas.getContext('2d');
    const alpha=x=>ctx.getImageData((r.left+x-rect.left)*canvas.width/rect.width,(r.top+40-rect.top)*canvas.height/rect.height,1,1).data[3];
    const ok=!!alpha(75)&&!alpha(95)&&port.scrollLeft>0&&port.scrollTop>0;
    send('up',90);
    port.setPointerCapture=capture;
    return ok;
  });
  assert(zoomed,'preview aligns on scrolled paper without prediction');
  await click('.pad [data-ink=more-tools]');await click('.pad [data-ink=fit]');
  assert(await p.locator('.pad .ink-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'preview keeps fit width');
  await p.setViewportSize({width,height:820});
  assert.deepEqual(errors,[]);console.log('PASS',width);await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
