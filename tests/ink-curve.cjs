const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [file,width] of [['index.html',1100],['android/build/assets/index.html',390],['量子力学刷题-离线版.html',900]]){
  const p=await browser.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await require('./seed.cjs')(p);
  await p.goto(pathToFileURL(file).href);
  const result=await p.evaluate(()=>{
    const check=(v,name)=>{if(!v)throw Error(name);};
    const root=document.createElement('div'),a={pages:[[]]};
    document.body.append(root);
    InkPad.mount(root,a,()=>{});
    const port=root.querySelector('.ink-scroll'),rect=port.querySelector('svg').getBoundingClientRect();
    port.setPointerCapture=()=>{};
    const event=(type,x,y,points=[])=>({type,pointerType:'pen',pointerId:1,button:0,
      target:port.querySelector('svg'),preventDefault(){},clientX:rect.left+x,clientY:rect.top+y,
      getCoalescedEvents:()=>points.map(([u,v])=>event('pointermove',u,v))});
    const draw=points=>{
      port.onpointerdown(event('pointerdown',...points[0]));
      for(let i=1;i<points.length-1;i+=4){
        const group=points.slice(i,Math.min(i+4,points.length-1));
        port.onpointermove(event('pointermove',...group.at(-1),group));
      }
      port.onpointerup(event('pointerup',...points.at(-1)));
      return port.querySelector('path')?.getAttribute('d');
    };
    const circle=(n,r)=>Array.from({length:n+1},(_,i)=>[130+r*Math.cos(2*Math.PI*i/n),130+r*Math.sin(2*Math.PI*i/n)]);
    const input=circle(12,100),d=draw(input);
    check(a.pages[0][0].xy.length===26,'coalesced samples and lift');
    check(d.includes('C')&&InkPad.pages(structuredClone(a)).includes(d),'replay');
    const scale=900/rect.width;
    function error(data){
      const el=document.createElementNS('http://www.w3.org/2000/svg','path');
      el.setAttribute('d',data);
      const len=el.getTotalLength();
      let worst=0;
      for(let i=0;i<=720;i++){
        const pt=el.getPointAtLength(len*i/720);
        worst=Math.max(worst,Math.abs(Math.hypot(pt.x/scale-130,pt.y/scale-130)-100));
      }
      return worst;
    }
    const old='M'+input.flat().map(v=>Math.round(v*scale)).join(' ');
    const before=error(old),after=error(d);
    check(after<before*.25,'circle error '+after);
    const exportPath=window.Path2D;
    let printed;
    window.Path2D=class extends exportPath{constructor(data){super(data);printed=data;}};
    InkPad.images(a);window.Path2D=exportPath;
    check(printed===d,'export');
    const tool=name=>root.querySelector('[data-ink='+name+']').click();
    tool('erase');draw([[230,130],[230,130]]);check(!a.pages[0].length,'erase');
    tool('undo');check(port.querySelector('path').getAttribute('d')===d,'undo');
    tool('redo');tool('erase');
    const long=draw(circle(480,100));
    check(port.querySelectorAll('path').length===1&&InkPad.pages(a).includes(long),'long stroke');
    tool('clear');
    const slow=Array.from({length:70},(_,i)=>[20+i*1.5,20+(i%2?-.6:.6)]);
    draw(slow);
    const filtered=a.pages[0][0].xy;
    check(filtered.every((v,i)=>i%2===0||i===1||i===filtered.length-1||Math.abs(v/scale-20)<.3),'slow jitter');
    tool('clear');
    const tap=draw([[10,10],[10,10]]);
    check(tap.endsWith('l.01 .01'),'tap');
    tool('clear');
    draw([[10,10],[80,10],[80,80]]);
    const box=port.querySelector('path').getBBox();
    check(Math.abs(box.width/scale-70)<.05&&Math.abs(box.height/scale-70)<.05,'right angle');
    check(InkPad.pages({pages:[[{xy:[1,1,10,10,20,5],width:2}]]}).includes('M1 1 10 10 20 5l.01 .01'),'old stroke');
    root.remove();
    return {before,after,old,d,scale};
  });
  await p.evaluate(()=>start([questions[0]],'批注'));
  await p.click('[data-tool=pen]');
  const layer=p.locator('.tool-ink'),cdp=await p.context().newCDPSession(p);
  const bounds=await layer.boundingBox();
  const pen=(type,i)=>cdp.send('Input.dispatchMouseEvent',{type,pointerType:'pen',button:'left',buttons:type==='mouseReleased'?0:1,
    x:bounds.x+120+48*Math.cos(i/12),y:bounds.y+145+48*Math.sin(i/12)});
  await pen('mousePressed',0);
  for(let i=1;i<80;i++)await pen('mouseMoved',i);
  await pen('mouseReleased',80);
  assert.equal(await layer.locator('path').count(),2);
  const line=await layer.locator('.ink').getAttribute('d');
  assert(line.includes('C'));assert.equal(await layer.locator('.halo').getAttribute('d'),line);
  if(width===1100){
    const svg=curve=>'<svg width="260" height="260" viewBox="0 0 '+260*result.scale+' '+260*result.scale+'"><path d="'+curve+'" fill="none" stroke="#183d60" stroke-width="'+4*result.scale+'" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    await p.setContent('<style>body{margin:0}main{font:18px Microsoft YaHei;color:#183d60;background:#f8f8f4;display:flex;width:max-content;padding:14px;gap:18px;text-align:center}svg{display:block}</style><main><div>'+svg(result.old)+'原先 · 直线连接</div><div>'+svg(result.d)+'现在 · 曲线连接</div></main>');
    await p.locator('main').screenshot({path:'tmp/ink-curve-comparison.png'});
  }
  assert.deepEqual(errors,[]);console.log('PASS',width,result.before.toFixed(3),result.after.toFixed(3));await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
