const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,window:{addEventListener(){}},document:{addEventListener(){}},assert,day:()=>1,
  raw:fs.readFileSync('examples/mixed.json','utf8')});
for(const name of ['assessment','import','bank-ai','grading','written','exams','library'])
 vm.runInContext(fs.readFileSync('modules/'+name+'.js','utf8'),ctx);
vm.runInContext(`
const bank=ImportBank.parse(raw),[choice,q]=bank.list, [a,b]=q.parts, n=b.numeric;
const msg=BankAI.prepare(bank.list).prompt;
assert(msg.includes(b.prompt.split('，').pop())&&!msg.includes('2.92')&&!msg.includes('rubric'));
for(const f of [p=>p[1].id='a',p=>p[1].numeric.absTol=-1,p=>p[1].numeric.unitFactors.eV=0,p=>p[1].rubric[0].points=1,p=>p[0].solution='',p=>p[0].kind='unknown']){
 const data=JSON.parse(raw);f(data.questions[1].parts);
 assert.throws(()=>ImportBank.parse(JSON.stringify(data)),/第 2 题/);
}
for(const x of ['73/25','2.921','2.92e0'])assert.equal(Assessment.compare(x,'eV',n),true);
assert.equal(Assessment.compare('2920','meV',n),true);
assert.equal(Assessment.compare('2930','meV',n),false);
assert.equal(Assessment.compare('1','unknown',n),null);
for(const x of ['','1/0','1/1/2','Math.exp(1)','1e999'])assert.equal(Assessment.compare(x,'eV',n),null);
assert.throws(()=>Assessment.grade(b,[3,1.5]));assert.throws(()=>Assessment.grade(a,[4,null]));
assert.equal(Assessment.grade(a,[3.5,0]),3.5);
const id=q.id,r=Library.fresh(),map=new Map([[id,q]]);
const make=(time,earned)=>({id:String(time),time,ids:[id],answers:{},written:{[id]:{submitted:time,earned,max:10}}});
const old=make(1,7),recent=make(2,undefined);r.runs.push(old,recent);
for(const run of [old,recent,recent])Assessment.record(r,run,id,run.time);
assert.equal(r.days[1],2);assert.equal(Assessment.stats(r.runs,map).max,10);
assert(Assessment.wrong(r,q));recent.written[id].earned=10;
Assessment.record(r,recent,id,2);assert(!Assessment.wrong(r,q));
old.written[id].earned=5;Assessment.record(r,old,id,1);assert(!Assessment.wrong(r,q));
assert.equal(r.days[1],2);
const save=()=>true;Library.remove({r,run:recent});assert(Assessment.wrong(r,q));assert.equal(r.days[1],1);
const d={parts:[{scores:[4,0]},{scores:[3,0]}]};Written.lock(d,q.parts,12);Written.lock(d,q.parts,45);assert.equal(d.submitted,12);
const context={requestId:'xx',questionId:id,partId:'b',version:23,runId:'run'};
const valid={...context,items:[{id:'b1',earned:3,needsReview:false,evidence:'ok'},{id:'b2',earned:null,needsReview:true,evidence:'看不清'}],firstError:'',correction:''};
const validate=data=>Grading.validate(JSON.stringify(data),context,b);
assert.equal(validate(valid).items[1].earned,null);
for(const mutate of [v=>v.items.pop(),v=>v.items[0].earned=4,v=>v.items[1].id='b1',v=>v.version=3,v=>v.items[0].evidence='a'.repeat(1501),v=>v.requestId='other']){
 const data=JSON.parse(JSON.stringify(valid));mutate(data);assert.throws(()=>validate(data));
}
assert.throws(()=>Grading.validate('not json',context,b));
console.log('PASS schema, numeric checks, late grading, deletion, AI validation');
`,ctx);
