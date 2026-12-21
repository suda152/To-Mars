// Requires Playwright, Chrome, fflate and cfb (see modules/readers/pack.cjs).
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {zipSync,strToU8}=require('fflate'),{pathToFileURL}=require('node:url');
const paragraph=t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>';
const sample=['模拟试卷','1. 以下哪项正确？','A. 甲    B. 乙    C. 丙','2. 可同时选择两项吗？','A. 可以 B. 当然 C. 不可','参考答案','1. B  2. AC'];
const word=xml=>Buffer.from(zipSync({
 '[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
 '_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
 'word/document.xml':strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+xml+'</w:body></w:document>')
}));
function legacy(text){
 const CFB=require('cfb'),doc=Buffer.alloc(1024),table=Buffer.alloc(21);
 doc.writeUInt16LE(0xa5ec,0);doc.writeUInt32LE(text.length,76);doc.writeUInt32LE(21,422);doc.write(text,512,'utf16le');
 table[0]=2;table.writeUInt32LE(16,1);table.writeUInt32LE(text.length,9);table.writeUInt32LE(512,15);
 const file=CFB.utils.cfb_new();CFB.utils.cfb_add(file,'WordDocument',doc);CFB.utils.cfb_add(file,'0Table',table);
 return CFB.write(file,{type:'buffer'});
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const creator=await browser.newPage();
 await creator.setContent('<meta charset="utf-8"><body style="font:21px/2 Microsoft YaHei,sans-serif">'+sample.join('<br>')+'</body>');
 const pdf=await creator.pdf({format:'A4'});
 await creator.setContent('<canvas width="1000" height="620"></canvas>');
 await creator.evaluate(()=>{
  const c=document.querySelector('canvas'),g=c.getContext('2d');c.style.width='680px';g.font='38px Arial';
  ['1. What is two plus two?', 'A. Three','B. Four','Answer: B'].forEach((t,i)=>g.fillText(t,40,80+i*70));
 });
 const photo=await creator.locator('canvas').screenshot();
 const scan=await creator.pdf({format:'A4'});await creator.close();
 for(const file of ['index.html','量子力学刷题-离线版.html','android/build/assets/index.html']){
   const p=await browser.newPage({viewport:{width:file==='index.html'?360:1024,height:760},reducedMotion:'reduce'});
   const errors=[],network=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/^https?:/,route=>{network.push(route.request().url());route.abort();});
   p.setDefaultTimeout(5000);
   await p.goto(pathToFileURL(file).href);
   await p.click('[data-action=import]');
   async function load(name,buffer){
     await p.setInputFiles('[name=sourceFile]',{name,buffer,mimeType:'application/octet-stream'});
     await p.waitForFunction(()=>document.querySelector('#read-stop').hidden,null,{timeout:100000});
     const raw=await p.inputValue('[name=raw]'),status=await p.innerText('.bank-status');
     if(!status.includes('共 ')&&!status.includes('缺答案'))console.log(name,raw.slice(0,240),status,await p.innerText('.file-progress'),errors);
     return raw;
   }
   for(const [name,data] of [['模拟.docx',word(sample.map(paragraph).join(''))],['旧格式.doc',legacy(sample.join('\r'))],['模拟.pdf',pdf]]){
     const raw=await load(name,data);
     assert.equal(await p.locator('.doc-question').count(),2,raw);
     assert.match(await p.locator('.doc-question').last().textContent(),/答案 · AC/);
   }
   const table='<w:tbl>'+[['题干','A','B','答案'],['日出方向','东','西','A']].map(row=>'<w:tr>'+row.map(t=>'<w:tc>'+paragraph(t)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
   await load('表格.docx',word(table));assert.match(await p.innerText('.bank-status'),/共 1 题/);
   {
     const raw=await load('扫描.pdf',scan);assert.match(raw,/Four/i);
     assert.match(await p.innerText('.file-progress'),/OCR/);
     assert.match(await p.locator('.doc-question').textContent(),/答案 · B/);
   }
   await p.setInputFiles('[name=photo]',{name:'photo.png',buffer:photo,mimeType:'image/png'});
   await p.waitForFunction(()=>document.querySelector('#read-stop').hidden,null,{timeout:100000});
   assert.match(await p.inputValue('[name=raw]'),/Four/i);
   assert.match(await p.locator('.doc-question').textContent(),/答案 · B/);
   const mixed=['1. 计算题（5分）求 2+2？','解答：4','2、判断对错（B）','A. 对 B. 错'];
   await load('混合.docx',word(mixed.map(paragraph).join('')));
   assert.match(await p.locator('.doc-question').first().textContent(),/计算题.*5 分/);
   assert.match(await p.locator('.doc-question').last().textContent(),/答案 · B/);
   await p.click('#read-original');assert.equal(await p.inputValue('[name=raw]'),mixed.join('\n'));
   await p.click('.doc-convert summary');
   await p.fill('[name=converted]','{"questions":[]}');await p.click('#doc-apply');
   assert.match(await p.innerText('.bank-status'),/需修改/);
   await p.fill('[name=converted]',require('node:fs').readFileSync('examples/mixed.json','utf8'));await p.click('#doc-apply');
   assert.match(await p.locator('.doc-question').last().textContent(),/综合题/);
   assert(await p.evaluate(()=>document.querySelector('#panel').scrollWidth<=document.querySelector('#panel').clientWidth));
   const heading=n=>'<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>'+n+'</w:t></w:r></w:p>';
   const frac='<w:p><m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath></w:p>';
   await load('教材.docx',word(heading('例1.1')+paragraph('求比值。')+paragraph('解：')+frac+heading('1.2')+paragraph('公共题干 (1) 证明结论 (2) 计算结果')+heading('1.3')+paragraph('求……（照片未收录）')));
   const book=await p.evaluate(()=>[...document.querySelectorAll('.doc-question')].map(d=>d.textContent));
   assert.equal(book.length,2);assert.match(book[0],/frac/);
   assert.match(book[1],/2 问/);
   assert.match(await p.innerText('.bank-status'),/未作为题目导入/);
   const paper=['说明','1. 本卷分三节','一、单项选择题','1. ∇·(A×B)=（ ）','(1) 第一条','(2) 第二条','A. ∇×A','B. ∇×B','答案：B（原卷标注为A）','2. 无答案','A. 甲','B. 乙','答案：原卷未标注','二、填空题','3. 填写____。','三、简答题','4. 解释现象。'];
   await load('分区.txt',Buffer.from(paper.join('\r\n')));
   await p.click('#tidy');
   assert.equal(await p.locator('.doc-question').count(),4);
   const first=await p.locator('.rendered').first().textContent();
   assert.match(first,/∇[·⋅]\(A×B\)/);assert.match(first,/\(2\) 第二条/);assert.match(first,/答案 · B　原卷标注为A/);
   assert.match(await p.locator('.rendered annotation').first().textContent(),/\\nabla.*\\cdot.*\\times/);
   await p.click('[data-op=self]');assert.match(await p.innerText('.save-bank'),/保存并切换/);
   await p.click('[data-op=undo]');assert.match(await p.innerText('[data-op=skip]'),/3 题/);
   await load('缺答案.docx',word(['1. 一加一等于几？','A. 一 B. 二'].map(paragraph).join('')));
   await p.fill('[data-row="0"]','B');
   await p.click('.bank-review .save-bank');await p.waitForFunction(()=>course.name==='缺答案');
   assert.equal(await p.evaluate(()=>questions[0].answer),'B');
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log('PASS',file);await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
