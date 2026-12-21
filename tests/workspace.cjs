// Local UI checks. Run after building both page variants.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const [file,width] of [['index.html',360],['android/build/assets/index.html',1024],['量子力学刷题-离线版.html',1280]]){
      const p=await browser.newPage({viewport:{width,height:740},hasTouch:true,reducedMotion:'reduce'});
      p.setDefaultTimeout(4000);
      const errors=[];
      p.on('pageerror',err=>errors.push(err.message));
      await require('./seed.cjs')(p);
      await p.goto(pathToFileURL(file).href);
      const tap=s=>p.tap(s),esc=()=>p.keyboard.press('Escape');
      const checkWidth=async()=>{
        assert(await p.evaluate(()=>Array.from(document.querySelectorAll('dialog[open],.choice-popup,body')).every(x=>x.scrollWidth<=x.clientWidth+1)));
      };
      await tap('[data-action=import]');
      assert(await p.isHidden('#file-help'));
      await tap('[aria-controls=file-help]');
      assert(await p.isVisible('#file-help'));
      await tap('[aria-controls=text-help]');
      await checkWidth();
      await esc();
      await tap('[data-action=exam]');
      await p.fill('[name=amount]','100');
      await tap('[name=scope]+.choice-trigger');
      await checkWidth();
      await p.fill('.choice-popup input','不存在的知识点');
      assert.match(await p.innerText('.choice-list'),/没有匹配/);
      await esc();
      assert(await p.isVisible('.exam-form'));
      await tap('[name=scope]+.choice-trigger');
      await p.fill('.choice-popup input','量子力学基础');
      await p.keyboard.press('Enter');
      const amount=await p.inputValue('[name=amount]');
      assert.equal(+amount,await p.evaluate(()=>sectionQuestions(0).length));
      await tap('.exam-form .primary');
      assert.equal(await p.locator('.exam-list p').count(),+amount);
      await p.fill('[name=minutes]','45');
      assert.equal(await p.locator('.exam-list').count(),0);
      await esc();
      await tap('#settings');await tap('#motto-on');
      await p.fill('#motto-text','一步一步，慢慢来。');
      await p.evaluate(()=>document.fonts.load('22px MarsBrush','一步一步'));
      await tap('#motto-fonts [data-font=serif]');
      await tap('#settings-drawer [data-action=close]');
      await p.reload();
      assert.equal(await p.getAttribute('.home-motto','data-font'),'serif');
      await p.evaluate(()=>{
        round.reasons={};
        for(const [i,q] of [questions[0],questions[1],questions.at(-1)].entries()){
          round.latest[q.id]='incorrect';
          round.reasons[q.id]=i===1?'计算':'概念';
        }
        location.hash='wrong';
      });
      await tap('#reason-filter+.choice-trigger');
      await tap('.choice-list button:has-text("概念")');
      assert.equal(await p.locator('.wrong-tools').count(),2);
      assert.match(await p.innerText('#group-filter+.choice-trigger'),/2 题/);
      await tap('#group-filter+.choice-trigger');
      await tap('.choice-list button:nth-child(2)');
      assert.equal(await p.locator('.wrong-tools').count(),1);
      await tap('.reset-review');
      assert.equal(await p.locator('.wrong-tools').count(),3);
      await checkWidth();assert.deepEqual(errors,[]);
      console.log('PASS workspace',width);
      await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
