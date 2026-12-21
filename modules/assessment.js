// All scores are derived from submitted work. A pending mark has no numeric value.
const Assessment=(()=>{
  const uuid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  const types={calculation:'计算题',proof:'证明题',short_answer:'简答题',composite:'综合题'};
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  const text=v=>typeof v==='string'&&v.trim().length>0;
  function parse(q,no,section){
    function check(ok,field){if(!ok)throw Error('第 '+no+' 题 · '+field+' 无效');}
    check(typeof q.kind==='string'&&Object.hasOwn(types,q.kind),'kind');
    check(text(q.title),'title');
    check(Array.isArray(q.parts)&&q.parts.length&&(q.kind==='composite'||q.parts.length===1),'parts');
    const ids=new Set();
    const parts=q.parts.map((p,i)=>{
      const at='小问 '+(i+1)+' · ';
      check(text(p?.id)&&!ids.has(p.id),at+'id');ids.add(p.id);
      check(typeof p.kind==='string'&&Object.hasOwn(types,p.kind)&&p.kind!=='composite'&&(q.kind==='composite'||p.kind===q.kind),at+'kind');
      check(text(p.prompt)||(q.parts.length===1&&p.prompt===undefined),at+'prompt');
      check(positive(p.points),at+'points');
      check(text(p.solution),at+'solution');
      const rubric=p.rubric===undefined?[{id:'total',label:'整问得分',points:p.points}]:p.rubric;
      check(Array.isArray(rubric)&&rubric.length,at+'rubric');
      const seen=new Set();
      for(const r of rubric){
        check(text(r?.id)&&!seen.has(r.id)&&positive(r.points)&&text(r.label),at+'rubric.id / label / points');
        seen.add(r.id);
      }
      check(rubric.reduce((s,r)=>s+r.points,0)===p.points,at+'rubric 分值合计');
      let numeric;
      if(p.numeric!==undefined){
        const n=p.numeric;
        check(p.kind==='calculation'&&Number.isFinite(n?.value),at+'numeric.value');
        const {value,absTol=0,relTol=0,unit='',unitFactors={}}=n;
        check([absTol,relTol].every(v=>Number.isFinite(v)&&v>=0)&&Number.isFinite(relTol*value),at+'numeric 容差');
        check(typeof unit==='string'&&(!unit||text(unit))&&unitFactors&&typeof unitFactors==='object'&&!Array.isArray(unitFactors)
          &&Object.entries(unitFactors).every(([k,v])=>unit&&text(k)&&Number.isFinite(v)&&v>0&&(k!==unit||v===1)),at+'numeric.unitFactors');
        numeric={value,absTol,relTol,unit,unitFactors:{[unit]:1,...unitFactors}};
      }
      return {id:p.id,kind:p.kind,prompt:p.prompt||'',points:p.points,solution:p.solution,numeric,rubric:rubric.map(({id,label,points})=>({id,label,points}))};
    });
    const points=parts.reduce((s,p)=>s+p.points,0);
    check(positive(points),'总分');
    return {id:'1-'+no,no,title:q.title.trim(),kind:q.kind,type:types[q.kind],section,topic:String(q.topic||section),points,parts};
  }
  function compare(raw,unit,n){
    const tokens=raw.trim().split('/').map(s=>s.trim());
    if(!n||!Object.hasOwn(n.unitFactors,unit)||tokens.length>2||tokens.some(s=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(s)||!Number.isFinite(+s)))return null;
    const actual=+tokens[0]/+(tokens[1]??1)*n.unitFactors[unit];
    if(!Number.isFinite(actual))return null;
    return Math.abs(actual-n.value)<=Math.max(n.absTol,n.relTol*Math.abs(n.value))+Number.EPSILON*Math.max(Math.abs(actual),Math.abs(n.value))*4;
  }
  function grade(part,values){
    if(values.length!==part.rubric.length)throw Error('评分点数量不符');
    return part.rubric.reduce((sum,r,i)=>{
      const v=values[i];
      if(typeof v!=='number'||!Number.isInteger(v*2)||v<0||v>r.points)throw Error(part.id+' · '+r.label+' 请按 0.5 分填写 0 至 '+r.points+' 分');
      return sum+v;
    },0);
  }
  const submitted=(run,id)=>!!(run.answers[id]||run.written?.[id]?.submitted);
  const count=run=>Object.keys(run.answers).length+Object.values(run.written||{}).filter(w=>w.submitted).length;
  function outcome(run,q){
    const w=run.written?.[q.id];
    if(q.kind)return w?.submitted?w.earned==null?'pending':w.earned===w.max?'good':'bad':'';
    return run.answers[q.id]?run.answers[q.id]===q.answer?'good':'bad':'';
  }
  function stats(runs,map,includeParts=false){
    let choices=0,hits=0,earned=0,max=0,pending=0,total=0;
    for(const r of runs){
      total+=count(r);
      if(r.part&&!includeParts)continue;
      for(const [id,a] of Object.entries(r.answers)){choices++;if(a&&a===map.get(id)?.answer)hits++;}
      for(const w of Object.values(r.written||{})){
        if(!w.submitted)continue;
        if(w.earned==null)pending++;
        else{earned+=w.earned;max+=w.max;}
      }
    }
    return {choices,hits,earned,max,pending,total};
  }
  function describe(s){
    return '选择题 '+(s.choices?Math.round(100*s.hits/s.choices)+'%':'—')+' · 大题 '+(s.max?s.earned+'/'+s.max+' 分（'+Math.round(100*s.earned/s.max)+'%）':'—')+(s.pending?' · 待评 '+s.pending+' 题':'');
  }
  function rebuild(r,id){
    let best=-1,value;
    for(const run of r.runs){
      if(run.part||!submitted(run,id))continue;
      const w=run.written?.[id],time=run.times?.[id]||run.time;
      if(w&&w.earned==null)continue;
      if(time>best){best=time;value=w?{earned:w.earned,max:w.max,reason:w.reason||''}:run.answers[id];}
    }
    if(value)r.latest[id]=value;else delete r.latest[id];
  }
  function record(r,run,id,time){
    run.times??={};
    if(!run.times[id]){
      run.times[id]=time;
      const stamp=day(new Date(time));
      r.days[stamp]=(r.days[stamp]||0)+1;
      run.time=Math.max(run.time,time);
    }
    rebuild(r,id);
  }
  function history(r,q){
    let total=0,errors=0,last=0,reason='',pending=0,draft=false;
    for(const run of r.runs){
      if(run.part)continue;
      const status=outcome(run,q);
      if(!status){if(run.written?.[q.id]?.filled||run.picks?.[q.id])draft=true;continue;}
      total++;
      if(status==='pending'){pending++;continue;}
      if(status==='bad')errors++;
      const time=run.times?.[q.id]||run.time;
      if(time>last){last=time;reason=run.written?.[q.id]?.reason||'';}
    }
    const mark=r.marks?.[q.id];
    return {total,errors,last,pending,draft,marked:mark?.status==='known'&&mark.time>=last?mark.status:'',reason:r.reasons?.[q.id]??reason};
  }
  function correct(q,value){return !!value&&(q.kind?value.earned===value.max:value===q.answer);}
  function wrong(r,q){return !!r.latest[q.id]&&!correct(q,r.latest[q.id])&&!history(r,q).marked;}
  return {uuid,types,parse,compare,grade,submitted,count,outcome,stats,describe,rebuild,record,history,correct,wrong};
})();
