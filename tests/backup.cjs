const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),url=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const native of [false,true]){
  const p=await browser.newPage({viewport:{width:native?1024:320,height:720}});
  p.setDefaultTimeout(4000);
  p.on('pageerror',console.error);
  await require('./seed.cjs')(p);
  if(native)await p.addInitScript(()=>window.MarsAndroid={saveBackup(text){window.output=text;window.marsBackupResult('已保存');}});
  await p.goto(url.pathToFileURL(native?'android/build/assets/index.html':'量子力学刷题-离线版.html').href);
  await p.evaluate(async()=>{
    const c=profile.courses[0],r=c.rounds[0],q=c.bank.subjects[0].questions[0];
    c.favorites.push(q.id);
    const run={id:'sample',ids:[q.id],answers:{},index:0,time:Date.now(),title:'sample'};
    r.runs.push(run);Manuscripts.identify(c,r,run);
    await Manuscripts.write(r,run,q,{key:Manuscripts.key(run,q.id),revision:0,parts:[{text:'手稿',result:'',pages:[[]]}]});
    localStorage.setItem('to-mars:stars:v1',JSON.stringify([{name:'星',note:'备注',latex:'x'}]));
    localStorage.setItem('mars.api.v1','private-key');
  });
  await p.click('#settings');await p.click('[data-group=backup]');
  const download=native?null:p.waitForEvent('download');
  await p.click('#backup-save');
  await p.waitForSelector('#backup [role=status]:has-text("已")');
  const raw=native?await p.evaluate(()=>window.output):fs.readFileSync(await (await download).path(),'utf8');
  assert(!raw.includes('private-key'));
  assert.equal(JSON.parse(raw).data.papers[0].parts[0].text,'手稿');
  const load=text=>p.setInputFiles('#backup-file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(text)});
  await load(raw.replace('手稿','损坏'));
  await p.waitForSelector('#backup [role=status]:has-text("损坏")');
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='to-mars:stars:v1'){
        Storage.prototype.setItem=set;
        throw Error('quota');
      }
      return set.call(this,key,value);
    };
    profile.courses[0].name='保留';save();
  });
  await load(raw);
  await p.click('#backup .confirm-actions .primary');
  await p.waitForSelector('#backup [role=status]:has-text("恢复失败")');
  assert.equal(await p.evaluate(()=>Library.read().courses[0].name),'保留');
  await p.evaluate(async()=>{profile.courses=[];save();localStorage.removeItem('to-mars:stars:v1');await Manuscripts.replace([],()=>{});});
  await load(raw);
  await Promise.all([p.waitForEvent('load'),p.click('#backup .confirm-actions .primary')]);
  assert.deepEqual(await p.evaluate(async()=>[profile.courses[0].favorites.length,(await Manuscripts.snapshot())[0].parts[0].text,JSON.parse(localStorage.getItem('to-mars:stars:v1'))[0].name]),[1,'手稿','星']);
  console.log('PASS backup',native);
 }
 }finally{await browser.close();}
})();
