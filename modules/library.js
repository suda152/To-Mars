// Persistent data is separate from the built-in question bank. A course owns
// favorites, while answers, streaks and resumable attempts belong to a round.
const Library=(()=>{
  const key='tomars:library:v1';
  const fresh=()=>({started:Date.now(),runs:[],latest:{},days:{}});
  function read(){
    const stored=localStorage.getItem(key);
    if(!stored){
      const old=JSON.parse(localStorage.getItem('shuatiwang:quantum-homework-110-v1')||'{}');
      return {theme:old.theme||'light',current:0,courses:[]};
    }
    const data=JSON.parse(stored),courses=data.courses||[];
    const current=courses[data.current];
    // Only the bundled course referenced an external bank.
    data.courses=courses.filter(c=>c.bank);
    data.current=Math.max(0,data.courses.indexOf(current));
    const builtin=courses.find(c=>!c.bank);
    if(builtin)data.retiredPractice=builtin;
    return data;
  }
  function use(index,roundIndex){
    course=profile.courses[index]||{name:'题库',bank:{subjects:[],sections:[]},favorites:[],rounds:[fresh()]};
    round=course.rounds[roundIndex]||course.rounds[course.rounds.length-1];
    const bank=course.bank;
    subjects=bank.subjects;
    sections=bank.sections;
    questions=subjects.flatMap(subject=>subject.questions.map(q=>({...q,subject})));
    byId=new Map(questions.map(q=>[q.id,q]));
  }
  function attempts(){
    return profile.courses.flatMap((c,index)=>c.rounds.flatMap((r,ri)=>
      r.runs.map(run=>({c,index,ri,r,run}))));
  }
  function resolve(route,id){
    const entry=(route==='play'||route==='result')&&attempts().find(e=>e.run.id===id);
    if(entry){
      profile.current=entry.index;
      use(entry.index,entry.ri);
      return entry.run;
    }
    use(profile.current);
  }
  function choose(index,onChange=()=>home(true)){
    if(!profile.courses[index])return;
    profile.current=index;
    use(index);
    save();
    mode='topics';if(typeof typeFilter!=='undefined')typeFilter='';
    onChange();
  }
  function reviewGroups(qs,bySet){
    const groups=new Map((bySet?subjects:sections).map((key,index)=>
      [key,{index,label:bySet?key.name:key,items:[]}]));
    for(const q of qs)groups.get(bySet?q.subject:q.section).items.push(q);
    return [...groups.values()].filter(group=>group.items.length);
  }
  function reviewCount(c,wrongOnly){
    if(!wrongOnly)return c.favorites.length;
    const r=c.rounds[c.rounds.length-1];
    return c.bank.subjects.reduce((n,s)=>n+s.questions.filter(q=>Assessment.wrong(r,q)).length,0);
  }
  function metric(r){
    const stats=Assessment.stats(r.runs,byId);
    let date=new Date(),streak=0;
    if(!r.days[day()])date.setDate(date.getDate()-1);
    while(r.days[day(date)]){streak++;date.setDate(date.getDate()-1);}
    return {...stats,streak,today:r.days[day()]||0};
  }
  function history(){
    const rows=course.rounds.map((r,i)=>{
      const data=metric(r),{streak}=data;
      const n=questions.filter(q=>r.latest[q.id]||Assessment.history(r,q).pending).length;
      return `<div class="round-report"><div><b>第 ${i+1} 轮${r===round?' · 当前':''}</b>
        <small>${new Date(r.started).toLocaleDateString('zh-CN')} 起</small></div>
        <div>已练 ${n} / ${questions.length} 题 · ${Assessment.describe(data)}
        <small>共提交 ${data.total} 次 · 连续学习 ${streak} 天</small></div></div>`;
    }).reverse();
    openPanel('历次仪表盘',`<div class="rounds"><h3>${esc(course.name)}</h3>${rows.join('')}</div>
      <button class="primary" data-action="new-round">开始新一轮 ${icon('arrow')}</button>`);
  }
  function next(){
    openPanel('开始第 '+(course.rounds.length+1)+' 轮',`<p>「${esc(course.name)}」的仪表盘和错题列表将从零开始。收藏会保留，之前的练习仍可在学习记录查看和继续。</p>
      <div class="confirm-actions"><button class="secondary" data-action="close">取消</button><button class="primary" id="begin-round">开始新一轮</button></div>`);
    $('#begin-round').onclick=()=>{
      course.rounds.push(fresh());
      panel.close();choose(profile.current);
    };
  }
  function remove(entry){
    const {r,run}=entry;
    r.runs=r.runs.filter(other=>other!==run);
    for(const id of run.ids){
      if(!Assessment.submitted(run,id))continue;
      // v1.4 recorded only a session's last update time.
      const stamp=day(new Date(run.times?.[id]||run.time));
      if(r.days[stamp]>0)r.days[stamp]--;
      Assessment.rebuild(r,id);
    }
    if(!r.runs.length)r.days={};
    if(save()&&run.paperKey)Manuscripts.remove(run).catch(()=>toast("原稿清理失败"));
  }
  return {key,read,fresh,use,resolve,choose,reviewGroups,reviewCount,attempts,metric,history,next,remove};
})();
