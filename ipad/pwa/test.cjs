const {webkit,chromium}=require('playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const sample=execFileSync('git',['-c','safe.directory='+root.replaceAll('\\','/'),'show',require('./release.json').baseline+':examples/mixed.json'],{cwd:root,encoding:'utf8'});
(async()=>{
  const browser=process.argv.includes('--chrome')?await chromium.launch({channel:'chrome'}):await webkit.launch();
  const server=require('./serve.cjs')('/practice/');
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/practice/';
    assert.equal((await fetch(url+'../app.js')).status,404);
    const context=await browser.newContext({viewport:{width:820,height:1180},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    context.setDefaultTimeout(15000);
    context.setDefaultNavigationTimeout(60000);
    const errors=[];
    context.on('page',p=>p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)}));
    let p=await context.newPage();
    const tap=selector=>p.tap(selector);
    async function settings(){
      await tap('#settings');
      await tap('[data-group=updates]');
      console.log(await p.innerText('#offline-state'));
      await p.waitForSelector('#offline-state:has-text("离线已就绪")');
    }
    await p.goto(url);
    await settings();
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    assert.equal(await p.evaluate(async()=> (await (await caches.open((await caches.keys())[0])).keys()).length),5);
    await tap('#settings-drawer [data-action=close]');
    await tap('#settings');
    for(const id of ['#auto-next','#shuffle-options']){
      assert(!await p.isChecked(id));
      await tap(id);
      assert(await p.isChecked(id));
      await tap(id);
    }
    await tap('#progress-choice [value=hide]+span');
    await tap('#stem-choice [value=float]+span');
    await tap('[data-group=support]');
    await p.waitForFunction(()=>document.querySelector('#thanks-code img').naturalWidth===1152);
    await tap('#thanks-code');
    assert.equal(await p.getAttribute('#thanks-code','aria-expanded'),'true');
    await tap('#thanks-code');
    await tap('#settings-drawer [data-action=close]');
    await tap('[data-action=import]');
    await p.fill('[name=raw]',sample);
    await tap('#bank-import>.confirm-actions .primary');
    await tap('.bank-review .save-bank');
    await tap('[data-action=sets]');
    await tap('[data-action=sequence]');
    await tap('.option[data-i="1"]');
    await tap('[data-action=submit]');
    await tap('[data-action=next]');
    await p.waitForSelector('.ink-page');
    await tap('.text-answer summary'); await tap('#answer-text');
    await p.keyboard.insertText('离线手稿');
    await p.waitForFunction(async()=>(await Manuscripts.snapshot())[0]?.parts[0].text==='离线手稿');
    await p.close();
    server.close();
    server.closeAllConnections();
    console.log('Server stopped');
    p=await context.newPage();
    await p.goto(url+'?standalone=1');
    await tap('.resume');
    await p.waitForSelector('.ink-page');
    await tap('.text-answer summary');
    assert.equal(await p.inputValue('#answer-text'),'离线手稿');
    await tap('header [data-tool=menu]');
    await tap('[data-tool=focus]');
    await tap('.stem-bar button');
    assert(await p.isHidden('.work-left'));
    await tap('#toggle-stem');
    await p.waitForSelector('.stem-bar');
    await tap('.work [data-tool=exit]');
    for(const [width,height] of [[1180,820],[375,820],[820,1180]]){
      await p.setViewportSize({width,height});
      await p.waitForFunction(w=>innerWidth===w,width);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await settings();
    assert(await p.isChecked('#progress-choice [value=hide]'));
    await tap('[data-group=backup]');
    const download=p.waitForEvent('download');
    await tap('#backup-save');
    const text=require('node:fs').readFileSync(await (await download).path(),'utf8');
    assert.equal(JSON.parse(text).data.papers[0].parts[0].text,'离线手稿');
    assert.deepEqual(errors,[]);
    console.log('PASS offline',browser.browserType().name());
  } finally {server.close();await browser.close()}
})();
