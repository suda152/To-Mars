const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const server=require('./serve.cjs')();
const handler=server.listeners('request')[0];
server.removeListener('request',handler);
let upgrade=false;
server.on('request',(req,res)=>{
  if(upgrade && req.url==='/sw.js'){
    const source=fs.readFileSync(path.join(__dirname,'../../dist/To-Mars-PWA/sw.js'),'utf8');
    res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
    return res.end(source.replace('prefix + ','prefix + "second-" + '));
  }
  handler(req,res);
});
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/';
    const ctx=await browser.newContext({reducedMotion:'reduce'});
    ctx.setDefaultTimeout(15000);
    const p=await ctx.newPage();
    await p.goto(url);
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.evaluate(async()=>{
      localStorage.setItem('test-progress','kept');
      await caches.open('unrelated');
    });
    upgrade=true;
    await p.click('#settings');
    await p.click('[data-group=updates]');
    await p.click('#offline-check');
    await p.waitForSelector('#offline-state:has-text("新版已下载")');
    assert.equal(await p.evaluate(()=>localStorage.getItem('test-progress')),'kept');
    assert.equal(await p.evaluate(async()=> (await caches.keys()).length),3);
    await p.waitForSelector('#pwa-notes:visible');
    assert(await p.locator('body.pwa-update').count());
    await p.click('#pwa-later');
    assert(await p.isHidden('#pwa-actions'));
    await p.click('#offline-check');
    await p.evaluate(()=>{window.originalPage=page;page='play';});
    await p.click('#pwa-now');
    await p.waitForSelector('#offline-state:has-text("请先保存")');
    await p.evaluate(()=>{page=window.originalPage;});
    const other=await ctx.newPage();
    await other.goto(url);
    await p.click('#pwa-now');
    await p.waitForSelector('#offline-state:has-text("其他")');
    await other.close();
    await Promise.all([p.waitForEvent('load'),p.click('#pwa-now')]);
    await p.close();
    const next=await ctx.newPage();
    await next.goto(url);
    await next.waitForFunction(async()=>{
      const keys=await caches.keys();
      return keys.length===2 && keys.includes('unrelated') && keys.some(key=>key.includes('second-'));
    });
    assert.equal(await next.evaluate(()=>localStorage.getItem('test-progress')),'kept');
    console.log('PASS waiting update, scoped cleanup and storage');
  } finally {server.close();await browser.close()}
})();
