const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),fs=require('node:fs');
(async()=>{
 const browser=process.env.TEST_WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',1200],['android/build/assets/index.html',390],['量子力学刷题-离线版.html',320]]){
  const p=await browser.newPage({viewport:{width,height:820},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(raw=>{
    const q=ImportBank.parse(raw).list[1];
    profile.courses.push({name:'图形',bank:{subjects:[{name:'测试',questions:[q]}],sections:[q.section]},favorites:[],rounds:[Library.fresh()]});
    Library.choose(0);start(questions,'图形测试');
  },fs.readFileSync('examples/mixed.json','utf8'));
  await p.click('#toggle-stem');
  const tool=name=>p.click('.pad [data-ink='+name+']');
  const shape=async name=>{await tool('shape');await p.click('.pad [data-shape='+name+']');};
  const port=p.locator('.pad .ink-scroll'),path=port.locator('path'),frame=port.locator('rect.ink-selection');
  const draw=async(x,y,u,v)=>{
    const r=await port.boundingBox();
    await p.mouse.move(r.x+x,r.y+y);await p.mouse.down();
    await p.mouse.move(r.x+u,r.y+v,{steps:4});await p.mouse.up();
  };
  const snapshot=()=>p.evaluate(async()=>(await Manuscripts.snapshot())[0]);
  await tool('shape');
  assert(await p.locator('.pad .shape-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert(await p.locator('.pad .ink-tools').evaluate(el=>{
    const buttons=el.querySelectorAll(':scope>button,[data-shape],[data-nib]');
    return buttons.length===17&&[...buttons].every(b=>
      b.title&&b.getAttribute('aria-label')&&/^[Mm]/.test(b.querySelector('svg path')?.getAttribute('d'))&&
      !/[\u4e00-\u9fa5]/.test(b.textContent));
  }),'toolbar, shapes and nibs have labelled icons');
  assert(await p.locator('.pad [data-shape]').evaluateAll(buttons=>buttons.every(b=>
    b.offsetWidth>=40&&b.offsetHeight>=38&&b.contains(document.elementFromPoint(
      b.getBoundingClientRect().left+4,b.getBoundingClientRect().top+10)))),'shape hit areas');
  if(!process.env.TEST_WEBKIT)await p.screenshot({path:'tmp/move-menu-'+width+'.png'});
  await p.click('.pad [data-shape=rect]');
  await draw(35,45,157,120);
  const start=await snapshot(),d=await path.getAttribute('d');
  await shape('move');
  assert.equal(await p.getAttribute('.pad [data-ink=shape]','aria-label'),'图形 · 选择移动');
  assert.equal(await p.getAttribute('.pad [data-ink=shape] span path','d'),await p.getAttribute('[data-shape=move] path','d'));
  await draw(80,75,80,75);
  assert(await frame.isVisible());
  assert.equal((await snapshot()).revision,start.revision,'tap must not create undo or save');
  await draw(80,75,140,162);
  const after=await snapshot(),moved=await path.getAttribute('d');
  assert.equal(after.revision,start.revision+1);
  assert.equal(after.parts[0].pages[0].length,1);
  assert.notEqual(moved,d);
  assert(await frame.isVisible());
  if(!process.env.TEST_WEBKIT)await p.screenshot({path:'tmp/move-selected-'+width+'.png'});
  await tool('undo');assert.equal(await path.getAttribute('d'),d);assert.equal(await frame.count(),0);
  await tool('redo');assert.equal(await path.getAttribute('d'),moved);
  await draw(40,45,80,80);assert.equal(await frame.count(),0);assert.equal(await path.count(),1);
  await snapshot();await p.reload();await path.waitFor();
  assert.equal(await path.getAttribute('d'),moved);
  await p.click('#toggle-stem');
  await tool('more-tools');await tool('more');
  await port.evaluate(el=>{el.scrollTop=70;el.scrollLeft=34;});
  await shape('move');
  const r=await path.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+21,y+27,{steps:5});
  assert(await path.getAttribute('transform'));
  await p.mouse.up();
  const end=await path.boundingBox();
  assert(Math.abs(end.x-r.x-21)<1&&Math.abs(end.y-r.y-27)<1,'zoomed drag');
  assert.equal(await path.getAttribute('transform'),null);
  await tool('pen');assert.equal(await frame.count(),0);
  assert.equal(await p.getAttribute('.pad [data-ink=shape]','aria-label'),'图形');
  await p.click('.pad [data-nib=fountain]');
  assert.equal(await p.getAttribute('.pad [data-ink=pen] i path','d'),await p.getAttribute('.pad [data-nib=fountain] path','d'));
  assert.match(await p.getAttribute('.pad [data-ink=pen]','aria-label'),/钢笔/);
  if(!process.env.TEST_WEBKIT)await p.screenshot({path:'tmp/move-pens-'+width+'.png'});
  await p.click('.pad [data-color="4"]');
  await p.locator('.pad .pen-row input').press('End');
  await p.locator('.pad .pen-row input').press('ArrowLeft');
  await tool('pen');
  await p.evaluate(()=>document.documentElement.classList.add('dark'));
  await tool('shape');
  assert(await p.locator('.pad .ink-tools').evaluate(el=>{
    const controls=Array.from(el.querySelectorAll(':scope>button'));
    return controls.every(b=>b.offsetTop===controls[0].offsetTop)&&el.scrollWidth<=el.clientWidth+1;
  }),'single row with 15.5 px nib');
  if(!process.env.TEST_WEBKIT)await p.screenshot({path:'tmp/move-dark-'+width+'.png'});
  await p.click('.pad [data-shape=move]');
  await tool('erase');
  assert.equal(await p.getAttribute('.pad [data-ink=erase]','aria-pressed'),'true');
  assert.equal(await p.getAttribute('.pad [data-ink=shape]','aria-pressed'),'false');
  if(width===1200)await p.evaluate(()=>{
    const check=(v,label)=>{if(!v)throw Error(label);};
    const root=document.createElement('div');
    root.style.cssText='position:fixed;inset:0 auto auto 0;width:900px';
    document.body.append(root);
    let changes=0;
    const a={pages:[[]]};
    InkPad.mount(root,a,()=>changes++);
    const port=root.querySelector('.ink-scroll');
    port.setPointerCapture=()=>{};
    const click=id=>root.querySelector('[data-ink='+id+']').click();
    const shape=id=>root.querySelector('[data-shape='+id+']').click();
    function send(type,x,y,id=1){
      const svg=port.querySelector('svg'),r=svg.getBoundingClientRect();
      port['onpointer'+type]({type:'pointer'+type,target:svg,pointerType:id===1?'mouse':'touch',pointerId:id,
        button:0,preventDefault(){},clientX:r.left+x*r.width/900,clientY:r.top+y*r.width/900});
    }
    const draw=(x,y,u,v)=>{send('down',x,y);send('move',u,v);send('up',u,v);};
    for(const type of ['line','arrow','rect','triangle','circle','ellipse']){
      shape(type);draw(160,150,240,210);
      const original=a.pages[0][0],count=changes;
      if(type==='ellipse')delete original.oval; // Older polygonal ovals lack this flag.
      shape('move');draw(200,180,240,215);
      const shifted=a.pages[0][0];
      check(changes===count+1&&original!==shifted&&a.pages[0].length===1,type+' immutable');
      check(shifted.xy.every((n,i)=>Math.abs(n-original.xy[i]-(i%2?35:40))<.02),type+' rigid translation');
      check(InkPad.pages(a).includes(port.querySelector('path').getAttribute('d')),type+' export');
      click('undo');check(a.pages[0][0]===original,type+' undo');click('undo');
    }
    shape('free');draw(100,40,180,40);
    shape('move');draw(120,40,170,60);
    check(!port.querySelector('rect')&&a.pages[0].length===1,'protect handwriting');
    shape('line');draw(100,100,200,100);
    shape('rect');draw(70,70,220,180);
    shape('move');draw(150,104,160,109);
    check(a.pages[0][1].xy[0]===110&&a.pages[0][2].xy[0]===70,'edge over interior');
    const saved=a.pages[0],count=changes;
    send('down',140,145,2);send('move',200,165,2);send('cancel',200,165,2);
    send('down',140,145,2);send('move',200,165,2);send('down',250,100,3);
    send('up',200,165,2);send('up',250,100,3);
    check(a.pages[0]===saved&&changes===count&&!port.querySelector('[transform]'),'cancel or pinch');
    send('down',140,145,2);send('up',180,165,2);
    check(a.pages[0][2].xy[0]===110,'touch moves with pen-only writing');
    draw(180,165,-800,-800);
    check(a.pages[0][2].xy.every(v=>v>=0),'stay on paper');
    root.remove();
  });
  assert.deepEqual(errors,[]);console.log('PASS',file);await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
