const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {zipSync,strToU8}=require('fflate');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const src=await browser.newPage();
 await src.setContent('<body style="margin:0"><div style="width:320px;height:180px;background:white;color:red;font-size:76px">X + Y</div></body>');
 const png=await src.locator('div').screenshot(),pdf=await src.pdf({format:'A4'});
 await src.close();
 const word=Buffer.from(zipSync({
  'word/document.xml':strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="urn:rel" xmlns:a="urn:draw"><w:p><w:r><w:t>如图</w:t><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p></w:document>'),
  'word/_rels/document.xml.rels':strToU8('<Relationships><Relationship Id="rId1" Target="media/p.png"/></Relationships>'),
  'word/media/p.png':png
 }));
 for(const [file,width,height] of [['index.html',390,820],['android/build/assets/index.html',1180,780]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:true});
  const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  p.on('dialog',d=>d.accept());
  p.setDefaultTimeout(8000);
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(()=>{
   MarsAPI.service=()=> 'mock';
   window.calls=[];
   MarsAPI.request=async content=>{
    const id=content[1].text.split(' ')[1];
    calls.push([id,content[2].image_url.url.slice(0,16),content[0].text.includes('禁止作图')]);
    return JSON.stringify([{title:'按图求解',kind:'calculation',section:'代数',figures:[{id,box:[0,0,500,500]}],parts:[{kind:'calculation',id:'a',solution:'略'}]}]);
   };
  });
  const click=s=>p.click(s);
  await click('[data-action=import]');
  for(const [name,buffer,mimeType] of [['a.pdf',pdf,'application/pdf'],['a.png',png,'image/png'],['a.docx',word,'application/octet-stream']]){
    await p.setInputFiles('[name=sourceFile]',{name,buffer,mimeType});
    await p.waitForFunction(()=>document.querySelector('#read-stop').hidden);
    assert.equal(await p.locator('.doc-question img').count(),1,await p.innerText('.bank-status'));
    const url=await p.getAttribute('.doc-question img','src');
    if(name==='a.docx')assert.equal(url.split(',')[1],png.toString('base64'));
    if(name==='a.png')assert.deepEqual(await p.evaluate(async()=>{const img=document.querySelector('.doc-question img');await img.decode();return [img.naturalWidth,img.naturalHeight]}),[160,90]);
  }
  assert(await p.evaluate(()=>calls.length===3&&calls.every(a=>a[1].startsWith('data:image/')&&a[2])));
  await click('.doc-question summary');await click('[data-op=crop]');
  const area=p.locator('.crop-source');await area.scrollIntoViewIfNeeded();const pos=await area.boundingBox();
  await p.mouse.move(pos.x+pos.width*.1,pos.y+pos.height*.1);await p.mouse.down();await p.mouse.move(pos.x+pos.width*.75,pos.y+pos.height*.85,{steps:5});await p.mouse.up();
  await p.getByRole('button',{name:'替换图 1'}).click();
  assert.notEqual((await p.getAttribute('.doc-question img','src')).split(',')[1],png.toString('base64'));
  await click('[data-op=undo]');assert.equal((await p.getAttribute('.doc-question img','src')).split(',')[1],png.toString('base64'));
  await click('.save-bank');await p.waitForFunction(()=>questions.length===1);
  await p.evaluate(()=>start(questions,'题图'));
  await p.waitForSelector('#toggle-stem');
  await p.evaluate(()=>document.body.classList.add('focus-play'));
  assert(await p.evaluate(()=>{const copy=structuredClone(profile);BankFigures.embed(copy.courses);return !localStorage.getItem(Library.key).includes('data:image')&&copy.courses[0].bank.subjects[0].questions[0].figures[0].url.startsWith('data:image');}));
  const pad=p.locator('.pad .ink-scroll');
  const before=await pad.boundingBox();
  await click('[data-mark-figure]');
  const stroke=async selector=>{
    const el=p.locator(selector);await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();
    await p.mouse.move(r.x+32,r.y+35);await p.mouse.down();await p.mouse.move(r.x+120,r.y+55,{steps:6});await p.mouse.up();
  };
  await click('.figure-pad [data-ink=shape]');await click('.figure-pad [data-shape=circle]');
  await stroke('.figure-pad .ink-scroll');
  const circle=()=>p.getAttribute('.figure-pad .ink-page path','d'),original=await circle();
  await click('.figure-pad [data-ink=shape]');await click('.figure-pad [data-shape=move]');
  await stroke('.figure-pad .ink-scroll');
  const moved=await circle();
  assert.notEqual(moved,original);
  assert.equal(await p.locator('.figure-pad image[transform]').count(),0);
  await click('#apply-figure');
  await p.waitForSelector('.figure-surface path');
  assert.equal(await p.getAttribute('.figure-surface path','d'),moved);
  assert.equal(await p.locator('.figure-surface .ink-selection').count(),0);
  await click('#toggle-stem');
  const after=await pad.boundingBox();
  console.log(width,before,after);
  assert(width>800?after.width>before.width:after.height>before.height);
  assert(after.height>height*.62);
  await p.waitForFunction(()=>document.querySelector('.pad .ink-page').clientHeight+3>=document.querySelector('.pad .ink-scroll').clientHeight);
  assert.equal(await p.locator('#answer-result').count(),0);
  assert(await p.isHidden('#answer-text'));
  await click('.pad [data-ink=pen]');await click('.pad [data-color="4"]');await click('.pad [data-size="8"]');
  await click('.pad [data-ink=more-tools]');await p.selectOption('.pad select','dots');
  for(const [shape,count] of Object.entries({line:4,arrow:10,rect:10,triangle:8,circle:194,ellipse:194})){
    await click('.pad [data-ink=shape]');await click('.pad [data-shape='+shape+']');
    await stroke('.pad .ink-scroll');
    const coords=await p.locator('.pad .ink-page path').first().getAttribute('d');
    if(shape==='circle'||shape==='ellipse')assert.equal(coords.split('A').length,3,shape);
    else assert.equal(coords.split('l')[0].match(/-?\d+/g).length,count,shape);
    await click('.pad [data-ink=undo]');
    assert.equal(await p.locator('.pad .ink-page path').count(),0);
  }
  await click('.pad [data-ink=shape]');await click('.pad [data-shape=free]');
  await stroke('.pad .ink-scroll');
  const path=p.locator('.pad .ink-page path').first();
  assert.equal(await path.getAttribute('stroke'),'#d44448');
  assert.equal(await path.getAttribute('stroke-width'),'8');
  const pen=await p.locator('.pad [data-ink=pen]').boundingBox();
  await p.mouse.move(pen.x+10,pen.y+10);await p.mouse.down();await p.waitForTimeout(420);await p.mouse.move(pen.x+50,pen.y+10);await p.mouse.up();
  assert.equal(await p.inputValue('.pad input[type=range]'),'12');
  assert(await p.evaluate(async()=>(await Manuscripts.snapshot()).some(doc=>doc.parts[0].pages[0].length)));
  await p.reload();
  await p.waitForSelector('.figure-surface path');
  assert.equal(await path.getAttribute('stroke'),'#d44448');
  const manual=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  manual.setDefaultTimeout(5000);
  manual.on('pageerror',e=>errors.push(e.message));
  await manual.goto(pathToFileURL(file).href);
  await manual.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}}));
  await manual.click('[data-action=import]');await manual.click('.doc-convert summary');
  await manual.click('#doc-copy');
  assert.match(await manual.evaluate(()=>window.copied),/figureIndex/);
  await manual.selectOption('#transcribe-mode','text');await manual.click('#doc-copy');
  assert.match(await manual.evaluate(()=>window.copied),/【原图位置/);
  assert.doesNotMatch(await manual.evaluate(()=>window.copied),/figureIndex/);
  const q={title:'如图',options:['甲','乙'],answer:'A'};
  const textOnly={...q,title:'如图【原图位置 · 图 2-3】'};
  await manual.fill('[name=converted]',JSON.stringify([textOnly]));await manual.click('#doc-apply');
  assert.equal(await manual.locator('.figure-index').count(),0);
  assert.match(await manual.innerText('.doc-question summary'),/原图位置/);
  await manual.click('.doc-convert summary');
  await manual.selectOption('#transcribe-mode','index');
  const reply={name:'手工配图',questions:[q,q],figureIndex:[{question:2,number:'3.1',page:28,figure:'图 3-1'},{question:2,number:'3.1',figure:'图 3-2'}]};
  await manual.fill('[name=converted]',JSON.stringify(reply));await manual.click('#doc-apply');
  await manual.click('[data-op=copy-index]');
  assert.match(await manual.evaluate(()=>window.copied),/3.1\t28\t图 3-1/);
  assert.equal(await manual.locator('.figure-index tbody tr').count(),2);
  await manual.setInputFiles('[data-ref="1"]',{name:'example.png',mimeType:'image/png',buffer:png});
  await manual.waitForSelector('.doc-question img');
  assert.match(await manual.innerText('.doc-question[open] .rendered'),/待配图.*图 3-1/);
  await manual.click('.save-bank');await manual.waitForFunction(()=>questions.length===2);
  assert(await manual.evaluate(()=>!questions[0].figures&&questions[1].figureRefs[1].imageIndex===0&&questions[1].figures[0].imageKey));
  await manual.reload();
  await manual.waitForFunction(()=>questions[1]?.figureRefs?.[1]?.imageIndex===0);
  await manual.evaluate(()=>start(questions.slice(1),'配图'));
  await manual.waitForSelector('.question-figure img');
  assert.match(await manual.innerText('.question-figure .figure-note'),/未标明.*图 3-2/);
  await manual.close();
  assert.deepEqual(errors,[]);console.log('PASS',file);await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
