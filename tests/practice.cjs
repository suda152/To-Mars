// Run with node tests/practice.cjs. No packages, network or live user storage.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const sandbox=vm.createContext({window:{},assert,read,console});
for(const file of ['tests/fixture.js','modules/import.js','modules/library.js','modules/log.js','modules/stars.js','modules/tools.js','modules/updates.js','app.js']){
  new vm.Script(read(file),{filename:file});
}
for(const file of ['tests/fixture.js','modules/assessment.js','modules/bank-ai.js','modules/import.js','modules/library.js'])vm.runInContext(read(file),sandbox);
const app=read('app.js');
vm.runInContext(app.slice(app.indexOf('function stagesFor('),app.indexOf('function flightCard(')),sandbox);
vm.runInContext(`
const bank=ImportBank.parse(read('examples/course.json')), txt=ImportBank.parse(read('examples/questions.txt'));
assert.equal(bank.name,'高等数学');
assert.equal(bank.list[0].topic,'高斯积分');
assert.equal(bank.list[1].answer,'AB');
assert.equal(bank.list[1].section,'三角函数');
assert.equal(txt.list[0].section,'微分');
assert.equal(txt.list[1].answer,'AB');
assert.equal(txt.list[1].section,'积化和差');
const {batch,prompt}=BankAI.prepare(bank.list);
assert(!prompt.includes('"answer"')&&!prompt.includes('"explain"'));
const groups=[{name:'三角',numbers:[2],icon:'<svg onload="alert(1)">'},{name:'分析',numbers:[1],icon:'M2 2L22 22'}];
const applyAI=(items,token=batch)=>BankAI.classify(JSON.stringify({batch:token,groups:items}),bank.list,batch);
const classified=BankAI.classify('\x60\x60\x60json\\n'+JSON.stringify({batch,groups})+'\\n\x60\x60\x60',bank.list,batch);
assert.equal(classified.list[0].section,'分析');
assert.equal(classified.list[0].topic,'高斯积分');
assert.equal(classified.list[1].answer,'AB');
assert.equal(classified.list[1].section,'三角');
assert.equal(bank.list[0].section,'积分');
assert.equal(BankAI.diagram(classified.icons.get('三角')),'');
assert.equal(BankAI.diagram(undefined),'');
assert.match(BankAI.diagram(classified.icons.get('分析')),/<path d="M2 2L22 22"/);
assert.throws(()=>applyAI(groups,'old'),/不匹配/);
assert.throws(()=>applyAI([groups[0]]),/遗漏/);
assert.throws(()=>applyAI([{name:'分组',numbers:[1,1,2]}]),/重复/);
assert.throws(()=>applyAI([{name:'分组',numbers:[1,3]}]),/无效/);
for(const malformed of ['[]','{}','1. X','[{"title":"X","options":["A","B"],"answer":"C"}]']){
  assert.throws(()=>ImportBank.parse(malformed));
}
let subjects,sections,questions,byId,course,round,mode;
const today=new Date(),now=today.getTime();
const day=d=>(d||today).toDateString();
const count=r=>Object.keys(r.answers).length;
const score=r=>r.ids.filter(id=>r.answers[id]===byId.get(id).answer).length;
const earlier={id:'1',time:now-1,ids:['1-1'],answers:{'1-1':'C'}};
const newer={id:'2',time:now,ids:['1-1'],answers:{'1-1':'D'},times:{'1-1':now}};
const legacy={theme:'light',favorites:['1-1'],runs:[newer,earlier],latest:{'1-1':'D'},days:{[day()]:2}};
const store=new Map();
const localStorage={getItem:key=>store.get(key)};
assert.equal(Library.read().theme,'light');
store.set(Library.key,JSON.stringify({theme:'dark'}));
assert.equal(Library.read().theme,'dark');
store.delete(Library.key);
store.set('shuatiwang:'+window.bank.id,JSON.stringify(legacy));
assert.equal(Library.read().courses.length,0);
const imported={name:'量子力学',bank:window.bank,favorites:legacy.favorites,rounds:[{...legacy,started:1}]};
store.set(Library.key,JSON.stringify({theme:'light',current:1,courses:[{name:'量子力学'},imported]}));
assert.equal(Library.read().current,0);
assert.equal(Library.read().courses.length,1);
const profile=Library.read(),save=()=>store.set(Library.key,JSON.stringify(profile)),home=()=>{};
Library.resolve('home');
assert.equal(questions.length,110);
assert.equal(Library.reviewCount(course,false),1);
assert.equal(Library.reviewCount(course,true),0);
for(const bySet of [false,true]){
  const groups=Library.reviewGroups(questions,bySet);
  assert.equal(groups.length,bySet?4:9);
  assert.equal(new Set(groups.flatMap(g=>g.items)).size,110);
  for(const g of groups)assert.ok(g.items.every(q=>(bySet?q.subject.name:q.section)===g.label));
}
assert.equal(Library.reviewGroups([],false).length,0);
assert.equal(profile.theme,'light');
assert.equal(course.favorites.length,1);
assert.equal(Library.metric(round).hits,1);
const original=round;
course.rounds.push(Library.fresh());
Library.resolve('home');
assert.equal(Library.metric(round).total,0);
assert.equal(course.favorites.length,1);
assert.equal(Library.resolve('play','1').id,'1');
assert.equal(round,original);
Library.remove(Library.attempts().find(e=>e.run.id==='2'));
assert.equal(original.latest['1-1'],'C');
assert.equal(Library.metric(original).hits,0);
assert.equal(Library.reviewCount(course,true),0); // The error belongs to an older round.
assert.equal(Library.metric(original).today,1);
profile.courses.push({name:bank.name,rounds:[Library.fresh()],favorites:[],bank:{subjects:[{questions:bank.list}],sections:['积分','三角函数']}});
Library.choose(1);
assert.equal(questions.length,2);
assert.equal(Library.reviewGroups(questions,false).length,2);
assert.equal(Library.reviewGroups(questions,true).length,1);
assert.equal(Library.reviewCount(course,false),0);
assert.equal(round.latest['1-1'],undefined);
assert.equal(course.favorites.length,0);
assert.equal(Library.read().current,1);
assert.equal(Library.read().courses[0].rounds.length,2);
assert.equal(Library.resolve('play','1').id,'1');
assert.equal(byId.get('1-1').answer,'D');
for(let n=1;n<=110;n++){
  const stages=stagesFor(n),sizes=stages.map(s=>s.end-s.start);
  assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1);
  let prev=0;
  for(let i=0;i<n;i++){
    assert.equal(stages.filter(s=>i>=s.start&&i<s.end).length,1);
    const position=flightPosition(stages,i);
    assert.ok(position>prev&&position<1);
    assert.equal(Math.floor(position*4),stages.findIndex(s=>i<s.end));
    prev=position;
  }
}
console.log('PASS: imports, legacy data, course and round isolation, deletion, flight positions');
`,sandbox);
