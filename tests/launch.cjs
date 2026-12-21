const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const file of process.argv.length>2?process.argv.slice(2):['index.html']){
      const p=await browser.newPage({reducedMotion:'no-preference'});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(4000);
      await require('./seed.cjs')(p);
      await p.addInitScript(()=>{
        window.launchCount=0;
        document.addEventListener('animationstart',e=>{
          if(e.animationName==='launch-away'&&e.target.matches('.launch'))window.launchCount++;
        });
      });
      await p.goto(pathToFileURL(file).href);
      async function check(label,expected){
        await p.waitForSelector('.brand img',{state:'attached'});
        await p.waitForSelector('.launch',{state:'detached'});
        assert.deepEqual(errors,[]);
        assert.equal(await p.evaluate(()=>window.launchCount),expected,label);
      }
      await check('ordinary launch',1);
      await p.evaluate(()=>{
        const key='tomars:library:v1',data=JSON.parse(localStorage.getItem(key));
        const course=data.courses[0];
        course.rounds[0].runs.push({paperKey:'test/round/run',id:'run',time:Date.now(),title:'测试',ids:[course.bank.subjects[0].questions[0].id],answers:{},times:{},index:0});
        localStorage.setItem(key,JSON.stringify(data));
      });
      await p.reload();
      await check('launch with manuscript recovery',1);
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.reload();
      await check('reduced motion',0);
      await p.close();
      console.log('PASS',file);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
