const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const width of [320,1280]){
  const native=width===1280;
  const p=await browser.newPage({viewport:{width,height:720}});
  p.setDefaultTimeout(3200);
  const errors=[],calls=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  function reply(url,key,body){
    const {model,messages}=JSON.parse(body);
    calls.push({url,key,model});
    const batch=messages[0].content.match(/"batch":"(\w+)"/)?.[1];
    const content=batch?JSON.stringify({batch,groups:[{name:'积分',numbers:[1]}]}):'OK <img>';
    return JSON.stringify({choices:[{message:{content}}]});
  }
  await p.exposeFunction('mockReply',reply);
  if(native){

    await p.addInitScript(()=>window.MarsAndroid={async classifyBank(id,...args){window.marsBankReply(id,200,await window.mockReply(...args));}});
  }
  await p.addInitScript(()=>window.fetch=async(url,options)=>new Response(await window.mockReply(url,options.headers.Authorization.slice(7),options.body)));
  await require("./seed.cjs")(p);
  await p.goto(pathToFileURL(native?'android/build/assets/index.html':'量子力学刷题-离线版.html').href);
  const click=s=>p.click(s), close=()=>click('#settings-drawer [data-action=close]');
  const track=p.locator('.chapter .track').first();
  await track.waitFor();
  await click('#settings');await click('#progress-choice label:last-child');await close();
  assert.ok(await track.isHidden());
  await click('[data-action=sets]');
  await p.waitForSelector('.sets .ratio');
  assert.ok(await track.isHidden());
  await p.reload();await p.waitForSelector('.chapter .ratio');
  assert.ok(await track.isHidden());
  await click('#settings');await click('#progress-choice label:first-child');await close();
  await track.waitFor();
  await p.evaluate(()=>ImportBank.open());
  await click('#example');await click('.bank-ai summary');await click('#bank-config');
  await click('#api-add');
  await p.fill('[name=endpoint]','https://first.invalid/chat/completions');
  await p.fill('[name=model]','demo');await p.fill('[name=secret]','dummy');
  await p.fill('[name=endpoint]','http://first.invalid/chat/completions');
  await click('[name=test]');
  await p.waitForSelector('#api p:has-text("HTTPS")');
  assert.equal(calls.length,0);
  await p.fill('[name=endpoint]','https://first.invalid/chat/completions');
  assert.equal(await p.locator('#settings-drawer').evaluate(d=>d.scrollWidth<=d.clientWidth),true);
  if(native)assert.equal((await p.locator('#settings-drawer').boundingBox()).width,width/2);
  await click('[name=test]');await p.waitForSelector('#api p:has-text("连接成功")');
  await click('#api form .primary');await close();
  await click('#bank-send');await p.waitForSelector('.bank-review:has-text("积分")');
  await click('#panel [data-action=close]');
  await p.evaluate(()=>practiceNow());
  await click('[data-tool=menu]');await click('[data-tool=ask]');
  await click('#ask-config');await click('#api-add');
  await p.fill('[name=endpoint]','https://example.invalid/v1/chat/completions');
  await p.fill('[name=model]','demo2');await p.fill('[name=secret]','dummy2');
  await click('[name=remember]');await click('#api form .primary');await close();
  await click('#ask-send');await p.waitForSelector('#ask-answer:has-text("OK <img>")');
  assert.deepEqual(calls.map(c=>c.key),['dummy','dummy','dummy2']);
  assert.equal(calls.at(-1).model,'demo2');
  await p.evaluate(()=>{
    if(window.MarsAndroid)window.MarsAndroid.classifyBank=()=>{};
    else window.fetch=(_,opts)=>new Promise((_,reject)=>opts.signal.onabort=()=>reject(Error()));
  });
  await click('#ask-send');await click('#ask-send');
  await p.waitForSelector('#ask-answer:has-text("已停止等待")');
  await p.reload();await click('#settings');await click('[data-group=api]');
  await p.waitForSelector('.api-list:has-text("需补填密钥")');
  await click('.api-row button:has-text("启用")');
  await click('.api-row:first-child button:has-text("编辑")');
  assert.equal(await p.inputValue('[name=secret]'),'');
  await click('[name=cancel]');
  await click('.api-row:first-child button:has-text("删除")');
  await click('[data-group=updates]');await p.waitForSelector('#updates');
  await click('[data-group=support]');
  await p.waitForSelector('#support:has-text("火星探索铭记你的贡献")');
  const image=p.locator('#thanks-code img');
  await image.evaluate(img=>img.decode());
  const original=require('node:fs').readFileSync('assets/thanks.jpg').toString('base64');
  assert.ok(await image.evaluate((img,data)=>img.src==='data:image/jpeg;base64,'+data,original));
  const size=(await image.boundingBox()).width;
  await click('#thanks-code');
  assert.ok((await image.boundingBox()).width>size);
  assert.ok(await p.locator('#support').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await click('#thanks-code');
  assert.equal((await image.boundingBox()).width,size);
  assert.deepEqual(errors,[]);console.log('PASS',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
