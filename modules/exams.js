const Exams=(()=>{
  const live=()=>!!(active?.exam&&!active.exam.closed);
  const current=()=>Library.attempts().find(e=>e.run.exam&&!e.run.exam.closed);
  let closing=false,interval;
  function setup(){
    const types={single:'单选题',multiple:'多选题',...Assessment.types};
    const typeOf=q=>q.kind||(q.answer.length>1?'multiple':'single');
    openPanel('模拟考试',`<form class="exam-form">
      <div class="exam-fields">
        <h3>组卷范围</h3>
        <label>知识点<select name="scope" aria-label="选择知识点"><option value="-1">全部知识点</option>${sections.map((s,i)=>`<option value="${i}">${esc(s)}</option>`).join('')}</select></label>
        <div class="exam-mode nav-choice" role="radiogroup" aria-label="组卷方式">
          <label><input type="radio" name="mode" value="total" checked><span>按总量组卷</span></label>
          <label><input type="radio" name="mode" value="types"><span>按题型组卷</span></label>
        </div>
        <div class="exam-total">
          <label>题型<select name="kind" aria-label="选择题型">${typeOptions()}</select></label>
          <label>题量<input name="amount" type="number" min="1" required value="${Math.min(filteredPool().length,10)}"></label>
        </div>
        <div class="exam-quotas" hidden>
          <p>填写各题型的题量，留空或填 0 表示不选。</p>
          ${Object.entries(types).map(([key,title])=>`<label><b>${title}</b><small></small>
            <input type="number" inputmode="numeric" aria-label="${title}题量" data-quota="${key}" min="0" placeholder="0"></label>`).join('')}
        </div>
        <h3>考试规则</h3>
        <div class="exam-numbers">
          <label>时长（分钟）<input name="minutes" type="number" min="1" max="1440" required value="60"></label>
          <label>选择题每题分值<input name="points" type="number" min="0.5" step="0.5" max="1000" required value="1"></label>
        </div>
        <label class="calc-rule"><input type="checkbox" name="calculator">允许使用计算器</label>
      </div>
      <div class="exam-summary"><h3>${esc(course.name)}</h3><p class="exam-pool"></p>
        <div role="status"></div>
      </div>
      <div class="confirm-actions"><span>开始考试后计时</span><button class="primary">预览试卷 ${icon('arrow')}</button></div></form>`,'exam');
    const form=panel.querySelector('form'),f=form.elements,box=form.querySelector('[role=status]');
    f.kind.value=typeFilter;
    let selected=null;
    const submit=form.querySelector('.primary');
    const scopePool=()=>questions.filter(q=>+f.scope.value===-1||q.section===sections[+f.scope.value]);
    const quotas=Array.from(form.querySelectorAll('[data-quota]'));
    const custom=()=>f.mode.value==='types';
    let groups,pool,scope;
    const totals=new Map();
    for(const q of questions)totals.set(q.section,(totals.get(q.section)||0)+1);
    Array.from(f.scope.options).forEach((o,i)=>o.dataset.count=(i?totals.get(sections[i-1])||0:questions.length)+' 题');
    Choices.mount(f.scope);
    const updateKind=Choices.mount(f.kind);
    function reset(e){
      selected=null;
      submit.innerHTML='预览试卷 '+icon('arrow');
      let changedKind=false;
      const byType=custom();
      let adjusted=false;
      if(!e||e.target===f.scope){
        const previous=f.kind.value;
        scope=scopePool();
        groups=new Map(quotas.map(input=>[input,scope.filter(q=>typeOf(q)===input.dataset.quota)]));
        for(const [input,items] of groups){
          input.parentElement.hidden=!items.length;
          input.previousElementSibling.textContent='可选 '+items.length+' 题';
          input.max=items.length;
          if(+input.value>items.length){input.value=items.length||'';adjusted=byType;}
          if(!items.length)input.value='';
        }
        f.kind.innerHTML=typeOptions(scope);
        changedKind=previous&&!scope.some(q=>matchesType(q,previous));
        f.kind.value=changedKind?'':previous;
        updateKind();
      }
      if(!e||e.target===f.scope||e.target===f.kind){
        pool=scope.filter(q=>matchesType(q,f.kind.value));
        f.amount.max=pool.length;
        if(+f.amount.value>pool.length){f.amount.value=pool.length;adjusted=!byType||adjusted;}
      }
      form.querySelector('.exam-total').hidden=f.amount.disabled=byType;
      form.querySelector('.exam-quotas').hidden=!byType;
      for(const input of quotas)input.disabled=!byType||!groups.get(input).length;
      const chosen=quotas.filter(input=>!input.disabled&&+input.value>0);
      const total=byType?chosen.reduce((n,input)=>n+Number(input.value),0):+f.amount.value;
      const hasChoices=byType?chosen.some(input=>!groups.get(input)[0].kind):pool.some(q=>!q.kind);
      f.points.parentElement.hidden=f.points.disabled=!hasChoices;
      const invalid=quotas.find(input=>!input.disabled&&!input.validity.valid);
      const summary=byType?chosen.length+' 种题型 · 共 '+total+' 题':'可选 '+pool.length+' 题';
      form.querySelector('.exam-pool').textContent=summary;
      const issue=invalid?types[invalid.dataset.quota]+'题量须为 0 至 '+invalid.max+' 的整数。':
        !total?'请至少选择 1 题。':!byType&&!f.amount.validity.valid?'题量须为 1 至 '+pool.length+' 的整数。':'';
      box.textContent=issue||(adjusted?'已按当前范围的可用题数调整题量。':changedKind?'已切换为全部题型。':'预览后可核对题型和分值。');
      submit.disabled=!!issue;
    }
    form.oninput=reset;
    reset();
    form.onsubmit=e=>{
      e.preventDefault();
      if(selected){
        const now=Date.now(),marks=selected.map(q=>q.points||+f.points.value);
        start(selected,'模拟考试',{exam:{start:now,deadline:now+60000*f.minutes.value,calculator:f.calculator.checked,marks}});
        return;
      }
      if(submit.disabled)return;
      selected=custom()?quotas.flatMap(input=>!input.disabled&&+input.value?shuffled(groups.get(input)).slice(0,+input.value):[]):
        shuffled(pool).slice(0,+f.amount.value);
      box.innerHTML='<h3>'+selected.length+' 题 · '+selected.reduce((n,q)=>n+(q.points||+f.points.value),0)+' 分 · '+f.minutes.value+' 分钟</h3><div class="exam-list">'+selected.map((q,i)=>`<p>${i+1}. ${esc(q.type)} <b>${q.points||+f.points.value} 分</b></p>`).join('')+'</div>';
      submit.textContent='开始考试';
      box.scrollIntoView({block:'nearest'});
    };
  }
  async function ask(){
    if(!live())return;
    Written.flush();
    const run=active;
    const empty=[];
    for(const [index,id] of run.ids.entries()){
      const q=byId.get(id);
      if(q.kind){
        let doc;
        try{doc=await Manuscripts.read(run,q);}catch{return toast('无法读取原稿，请重试');}
        const blank=doc.parts.filter(a=>!Manuscripts.filled(a)).map(a=>a.id);
        if(blank.length)empty.push((index+1)+'（'+blank.join('、')+'）');
      }else if(!run.picks[id])empty.push(index+1);
    }
    if(!live()||closing||active!==run)return;
    openPanel('确认收卷？',`<p>${empty.length?'可能留白的题号：'+esc(empty.join('、'))+'。':''}交卷后无法修改，空白题记零分。</p><div class="confirm-actions"><button class="secondary" data-action="close">继续作答</button><button class="primary" id="exam-end">确认交卷</button></div>`);
    $('#exam-end').onclick=()=>finish();
  }
  function decorate(){
    if(!live())return;
    const root=main.querySelector('.work,.paper');
    root.insertAdjacentHTML('afterbegin',`<div class="exam-bar"><strong></strong>本题 ${active.exam.marks[active.index]} 分<button class="primary">整卷交卷</button></div>`);
    root.querySelector('.exam-bar button').onclick=ask;
    tick();
  }
  function tick(){
    if(!live())return;
    const left=Math.ceil((active.exam.deadline-Date.now())/1000);
    if(left<=0&&!closing)return finish();
    const clock=main.querySelector('.exam-bar strong');
    if(clock)clock.textContent=Math.max(0,Math.floor(left/60))+':'+String(Math.max(0,left%60)).padStart(2,'0');
  }
  function guard(open){
    clearInterval(interval);
    document.body.classList.toggle('exam-live',!!open);
    if(!open)return false;
    interval=setInterval(tick,500);
    if(open.run.exam.deadline<=Date.now()||open.run.exam.sealing){finish();return true;}
    return false;
  }
  async function finish(){
    if(closing||!live())return;
    closing=true;Written.flush();panel.close();
    const run=active,r=round;
    run.exam.sealing??=Math.min(Date.now(),run.exam.deadline);
    const time=run.exam.sealing;
    save();main.inert=true;
    try{
      for(const id of run.ids){
        const q=byId.get(id);
        if(!q.kind)continue;
        const doc=await Manuscripts.read(run,q);
        Written.lock(doc,q.parts,time,true);
        await Manuscripts.write(r,run,q,doc);
      }
      for(const id of run.ids){
        if(byId.get(id).kind)continue;
        run.answers[id]=run.picks[id]||'—';Assessment.record(r,run,id,time);
      }
      run.exam.closed=time;
      if(!save()){delete run.exam.closed;throw Error();}
      clearInterval(interval);document.body.classList.remove('exam-live');Logbook.reset();
      go('result/'+run.id);
    }catch{
      clearInterval(interval);
      main.innerHTML='<section class="box work">收卷保存失败，原稿已锁定。<button class="primary">重试收卷</button></section>';
      main.querySelector('button').onclick=finish;
    }finally{closing=false;main.inert=false;}
  }
  function score(run,map){
    let total=0,earned=0,pending=0;
    run.ids.forEach((id,i)=>{
      const q=map.get(id),mark=run.exam.marks[i];
      total+=mark;
      if(q.kind){
        const v=run.written?.[id]?.earned;
        if(v==null)pending++;else earned+=v;
      }else if(run.answers[id]===q.answer)earned+=mark;
    });
    return (pending?'已确定 '+earned+' 分 · 待评 '+pending+' 题':'总分 '+earned+' / '+total+' 分');
  }
  async function print(){
    const run=active;
    if(!run?.exam?.closed)return;
    const html=[];
    for(const [i,id] of run.ids.entries()){
      const q=byId.get(id);
      html.push(`<h2>${i+1}. ${rich(q.title)}（${run.exam.marks[i]} 分）</h2>${BankFigures.html(q)}`);
      if(!q.kind){
        const view=optionView(run,q);
        html.push(view.options.map(o=>'<p>'+o.label+'. '+rich(o.text)+'</p>').join(''),
          `<p>作答 ${esc(view.display(run.answers[id]))} · 答案 ${esc(view.display(q.answer))} · 得分 ${run.answers[id]===q.answer?run.exam.marks[i]:0}</p>${esc(view.key)}<p>${rich(q.explain||'')}</p>`);
      }else{
        const doc=await Manuscripts.read(run,q);
        doc.parts.forEach((a,j)=>{
          const p=q.parts[j];
          html.push('<h3>'+esc(p.id)+' · '+rich(p.prompt)+'</h3>',Written.original(a),Written.reference(p,a),
            ...p.rubric.map((r,k)=>'<p>'+rich(r.label)+' · '+(a.confirmed?.[k]??'待评')+' / '+r.points+'</p>'),
            '<p>错因 · '+esc(a.confirmedReason||'—')+'</p>');
        });
      }
    }
    if(active!==run)return;
    document.querySelector('#print-paper')?.remove();
    const article=document.createElement('article');article.id='print-paper';
    article.innerHTML='<h1>批改试卷 · '+esc(course.name)+'</h1><p>'+score(run,byId)+'</p>'+html.join('');
    document.body.append(article);
    // Load print-only math fonts before opening the platform dialog.
    article.style.cssText='display:block;position:fixed;visibility:hidden;width:180mm;top:0;left:0;';
    article.getBoundingClientRect();
    await document.fonts.ready;
    article.removeAttribute('style');
    if(!article.isConnected||active!==run)return;
    if(window.MarsAndroid?.printPaper)window.MarsAndroid.printPaper();else window.print();
  }
  document.addEventListener('beforeinput',e=>{
    if(live()&&Date.now()>=active.exam.deadline){e.preventDefault();finish();}
  },true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
  window.addEventListener('pageshow',tick);
  return {setup,current,live,decorate,guard,finish,score,print,tick};
})();
