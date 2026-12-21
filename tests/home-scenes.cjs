// Run after building both offline pages. Storage is isolated in a temporary browser profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const [file,width] of [['index.html',320],['量子力学刷题-离线版.html',1280],['android/build/assets/index.html',1024]]){
      const p=await browser.newPage({viewport:{width,height:760},hasTouch:true,reducedMotion:'reduce'});
      const errors=[];
      p.setDefaultTimeout(4200);
      p.on('pageerror',e=>errors.push(e.message));
      await require('./seed.cjs')(p);
      const scene=id=>p.waitForSelector('.home-art[data-scene="'+id+'"]');
      const pick=async id=>{
        await p.tap('[data-background="'+id+'"]');
        await scene(id);
        assert.equal(await p.getAttribute('[data-background][aria-pressed=true]','data-background'),id);
      };
      await p.goto(pathToFileURL(file).href);
      await scene('contour');
      await p.tap('#settings');
      await p.tap('[data-action=theme]');
      await scene('plain');
      await p.tap('[data-action=theme]');
      await scene('contour');
      for(const id of ['plain','ridges','wave','contour','jade']){
        await pick(id);
        assert.equal(await p.isVisible('.field'),id!=='plain');
        const geometry=await p.evaluate(()=>{
          const [a,b,c]=Array.from(document.querySelectorAll('.dial'),d=>d.getBoundingClientRect());
          const rings=Array.from(document.querySelectorAll('.dial .gauge'));
          const clearance=b.left+b.width/2-a.right;
          const field=document.querySelector('.home-art .field'),extent=field.getBoundingClientRect();
          const viewport=field.closest('.page-screen')||document.documentElement;
          return {
            fullWidth:field.hidden||Math.abs(extent.width-viewport.clientWidth)<1&&
              [field,field.parentElement].every(e=>getComputedStyle(e).borderRadius==='0px'&&getComputedStyle(e).borderWidth==='0px'),
            fits:[document.body,document.querySelector('#settings-drawer .update-panel')].every(e=>e.scrollWidth<=e.clientWidth+1),
            stacked:a.right>b.left&&b.right>c.left,
            centered:rings.every(g=>{
              const scale=g.getBoundingClientRect(),face=g.parentElement.getBoundingClientRect();
              return Math.abs(scale.left+scale.right-face.left-face.right)<1&&Math.abs(scale.top+scale.bottom-face.top-face.bottom)<1;
            }),
            ticksInside:rings[1].getBoundingClientRect().width*99/220<clearance
          };
        });
        assert.deepEqual(geometry,{fullWidth:true,fits:true,stacked:true,centered:true,ticksInside:true});
      }
      await p.reload();
      await scene('jade');
      await p.tap('#settings');
      const png=await p.evaluate(()=>document.querySelector('.field').toDataURL().split(',')[1]);
      await p.setInputFiles('#wall-file',{name:'local.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
      await scene('photo');
      await pick('wave');
      await p.reload();
      await scene('wave');
      await p.tap('#settings');
      await p.tap('#wall-use');
      await scene('photo');
      await p.reload();
      await scene('photo');
      await p.tap('#settings');
      await pick('contour');
      await p.tap('#wall-clear');
      await p.waitForSelector('#wall-clear',{state:'hidden'});
      await scene('contour');
      await p.tap('#settings-drawer [aria-label=关闭设置]');
      await p.tap('.dials');await p.waitForSelector('.rounds');
      await p.keyboard.press('Escape');
      await p.tap('.stars-feature h2');await p.waitForSelector('.stars-search input');
      assert.deepEqual(errors,[]);
      await p.close();
      console.log('PASS',file,width);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
