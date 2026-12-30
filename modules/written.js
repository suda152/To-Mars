const Written=(()=>{
  let showSheet=false,split=36,flushText;
  const lastPart=new WeakMap();
  function flush(){
    InkPad.finish();
    flushText?.();
  }
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  const reasons=['计算失误','公式遗忘','思路错误','证明不严谨','单位错误'];
  function original(a){
    return `<div class="original">${a.pages.some(s=>s.length)?InkPad.pages(a):''}<p>${rich(a.text)}</p><p>${rich(a.result)} ${a.result?esc(a.unit):''}</p>${Manuscripts.filled(a)?'':'纸上作答或留白'}</div>`;
  }
  function reference(p,a){
    const check=Assessment.compare(a.result,a.unit,p.numeric);
    return `<h3>参考解答</h3><p>${rich(p.solution)}</p>${p.numeric&&a.result?`<p>数值核对 · ${check===null?'请人工核对':check?'结果相符，过程另评':'结果不符'}</p>`:''}`;
  }
  function totals(doc,parts){
    const missing=[];
    parts.forEach((p,i)=>p.rubric.forEach((r,j)=>{if(doc.parts[i].scores[j]==null)missing.push(p.id+' · '+r.label);}));
    if(missing.length)throw Error('未评：'+missing.join('、'));
    const scores=parts.map((p,i)=>Assessment.grade(p,doc.parts[i].scores));
    return scores.reduce((s,v)=>s+v,0);
  }
  function confirm(doc,parts){
    doc.earned=totals(doc,parts);
    doc.parts.forEach(a=>{a.confirmed=[...a.scores];a.confirmedReason=a.reason;});
  }
  function lock(doc,parts,time,exam=false){
    if(doc.submitted)return;
    doc.submitted=time;doc.max=parts.reduce((n,p)=>n+p.points,0);
    if(exam&&!doc.parts.some(Manuscripts.filled)){
      doc.parts.forEach(a=>a.scores.fill(0));confirm(doc,parts);
    }
  }
  function rubric(p,a){
    return p.rubric.map((r,i)=>`<div class="criterion">
      <label>${rich(r.label)} · ${r.points} 分<input type="number" min="0" max="${r.points}" step="0.5" data-score="${i}" placeholder="未评" value="${a.scores[i]??''}"></label>
      <button data-full="${i}">满分</button><button data-zero="${i}">零分</button></div>`).join('');
  }
  function suggestion(a){
    const s=a.suggestion;
    if(!s)return '';
    return `<div class="advice"><h3>AI 建议</h3>${s.items.map(i=>`<p>${i.needsReview?'待复核':i.earned+' 分'} · ${esc(i.evidence)}</p>`).join('')}
      <p>首处错误 · ${esc(s.firstError)}</p><p>修正 · ${esc(s.correction)}</p>
      <button id="adopt">采用建议</button><button id="discard">舍弃</button></div>`;
  }
  async function compare(run,q,p,root){
    const history=course.rounds.flatMap(r=>r.runs).filter(r=>r!==run&&r.written?.[q.id]?.submitted&&(!r.part||r.part===p.id));
    if(!history.length)return;
    const area=root.querySelector('.past');
    area.innerHTML=`<select aria-label="对照原稿"><option value="">对照历次原稿</option>${history.map((r,i)=>`<option value="${i}">${new Date(r.written[q.id].submitted).toLocaleString()} · ${r.written[q.id].earned??'待评'}</option>`).join('')}</select><div></div>`;
    const select=area.firstElementChild;
    select.onchange=async()=>{
      const i=select.value,box=area.lastElementChild;
      box.innerHTML='';
      if(i==='')return;
      try{
        const old=await Manuscripts.read(history[i],q);
        const a=old.parts.find(a=>a.id===p.id);
        if(select.value===i&&old.submitted&&a)box.innerHTML='<h3>历史原稿</h3>'+original(a);
      }catch{box.textContent='无法读取历史原稿';}
    };
  }
  function textAnswer(a){
    return `<details class="text-answer"><summary>${icon('notes',17)}文字作答${icon('down',14)}</summary>
      <label>文字或公式（选填）<textarea id="answer-text" rows="3">${esc(a.text)}</textarea></label><div class="math-preview">${rich(a.text)}</div></details>`;
  }
  const fontSizes=[{label:'小',scale:.875},{label:'标准',scale:1},{label:'大',scale:1.2},{label:'特大',scale:1.4}];
  function setupFontSize(root){
    const trigger=root.querySelector('.written-size');
    let current=fontSizes.find(size=>size.scale===profile.writtenFontScale)||fontSizes[1];
    function apply(){
      root.style.setProperty('--reading-scale',current.scale);
      trigger.title='字体大小 · '+current.label;
    }
    apply();
    trigger.onclick=()=>{
      openPopover(trigger,'字体大小',`<div class="written-sizes" role="group" aria-label="字体大小">
        ${fontSizes.map(size=>`<button aria-pressed="${size===current}" style="font-size:${size.scale}em">${size.label}</button>`).join('')}
      </div>`);
      panel.querySelectorAll('.written-sizes button').forEach((button,i)=>{
        button.onclick=()=>{
          if(current!==fontSizes[i]){
            current=fontSizes[i];
            apply();
            profile.writtenFontScale=current.scale;
            save();
          }
          panel.close();
        };
      });
    };
  }
  function setupStemWindow(layout,toggle){
    const box=layout.querySelector('.work-left');
    layout.classList.toggle('floating',profile.floatingStem===true);
    box.insertAdjacentHTML('afterbegin',`<div class="stem-bar">
      <b>题干</b><button type="button" aria-label="收起悬浮题干">收起</button></div>`);
    const bar=box.firstElementChild;
    bar.querySelector('button').onclick=()=>{toggle.click();toggle.focus({preventScroll:true});};
    let drag;
    bar.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||e.target.closest('button'))return;
      const rect=box.getBoundingClientRect();
      drag={x:e.clientX-rect.left,y:e.clientY-rect.top};
      bar.setPointerCapture(e.pointerId);
    };
    // Relative travel keeps the window inside the paper after rotation or text reflow.
    bar.onpointermove=e=>{
      if(!bar.hasPointerCapture(e.pointerId))return;
      const area=layout.getBoundingClientRect(),rect=box.getBoundingClientRect();
      const fraction=(offset,range)=>Math.max(0,Math.min(1,offset/Math.max(1,range)));
      box.style.setProperty('--stem-x',fraction(e.clientX-drag.x-area.left,area.width-rect.width));
      box.style.setProperty('--stem-y',fraction(e.clientY-drag.y-area.top-50,area.height-rect.height-50));
    };
  }
  // Each single-question attempt keeps its own grading and paper. Only reuse
  // attempts reached from this particular starting point, never an older retry.
  function navigation(run,q){
    const single=run.ids.length===1&&!run.exam;
    const ids=single?q.subject.questions.filter(item=>item.kind).map(item=>item.id):run.ids;
    const index=ids.indexOf(q.id),series=run.writtenSeries||run.id;
    const attempts=new Map();
    if(single)for(const r of course.rounds)for(const other of r.runs){
      if((other.writtenSeries||other.id)===series)attempts.set(other.ids[0],other);
    }
    function move(i){
      if(i<0||i>=ids.length||i===index||active!==run||run.exam?.sealing&&!run.exam.closed)return;
      flush();
      if(!single)return jump(i);
      const saved=attempts.get(ids[i]);
      if(saved)return go('play/'+saved.id,page==='play');
      const item=byId.get(ids[i]);
      start([item],item.subject.name+' · 第 '+item.no+' 题',{writtenSeries:series});
    }
    function picker(trigger){
      const grid=single?'<div class="sheet">'+ids.map((id,i)=>
        sheetButton(attempts.get(id),id,i,byId.get(id).no,i===index)).join('')+'</div>':answerSheet();
      let draft=-1;
      const missing=ids.findIndex((id,i)=>{
        if(i===index)return false;
        const target=single?attempts.get(id):run;
        if(!target)return true;
        if(Assessment.submitted(target,id))return false;
        if(!target.written?.[id]?.filled&&!target.picks?.[id])return true;
        if(!run.exam&&draft<0)draft=i;
        return false;
      });
      const number=i=>single?byId.get(ids[i]).no:i+1;
      const resume=missing<0?draft:missing;
      openPopover(trigger,single?'同组大题':'答题卡',`<div class="written-sheet">
        <p class="muted">${single?esc(q.subject.name):esc(run.title)} · 共 ${ids.length} 题</p>
        ${grid}
        ${resume<0?'':`<button class="secondary" data-i="${resume}">${missing<0?'继续未交':'去未答'}的第 ${esc(number(resume))} 题${icon('arrow')}</button>`}</div>`);
      const sheet=panel.querySelector('.written-sheet');
      sheet.onclick=e=>{
        const button=e.target.closest('button[data-i]');
        if(!button||!sheet.contains(button))return;
        e.stopPropagation();panel.close();move(+button.dataset.i);
      };
    }
    const number=single?'第 '+q.no+' 题':(index+1)+' / '+ids.length;
    return {number,picker,series,index,prev:index>0?()=>move(index-1):null,next:index+1<ids.length?()=>move(index+1):null};
  }
  function questionBar({number,prev,next}){
    return `<div class="written-nav" role="group" aria-label="切换题目">
      <button class="written-prev" aria-label="上一题" title="上一题" ${prev?'':'disabled'}>${icon('left',20)}</button>
      <button class="question-number" aria-haspopup="dialog" aria-controls="panel" aria-expanded="false" aria-label="${esc(number)}，选择题号" title="选择题号"><span>${esc(number)}</span>${icon('down',14)}</button>
      <button aria-label="下一题" title="下一题" ${next?'class="written-next"':'disabled'}>${icon('right',20)}</button>
    </div>`;
  }
  // Single-question practice replaces the route but stays in the same series.
  function sameSeries(run){
    return !!run&&main.querySelector('.written .work')?.dataset.series===(run.writtenSeries||run.id);
  }
  function turn(root,direction,entering){
    const surface=root.querySelector('.work-split'),label=root.querySelector('.question-number span');
    if(!surface||!label)return;
    const offset=direction*(entering?1:-1);
    const timing=entering?{duration:180,easing:'cubic-bezier(.16,.76,.25,1)'}:
      {duration:85,easing:'ease-in',fill:'forwards'};
    function slide(node,distance){
      const center={opacity:1,transform:'translateX(0)'};
      const edge={opacity:0,transform:'translateX('+offset*distance+'px)'};
      return node.animate(entering?[edge,center]:[center,edge],timing);
    }
    root.classList.add('turning');
    const paper=slide(surface,Math.min(72,root.clientWidth*.12)),number=slide(label,14);
    // A pen stroke must start against a stationary coordinate system.
    const finish=()=>{paper.finish();number.finish();};
    if(entering)root.addEventListener('pointerdown',finish,true);
    return paper.finished.catch(()=>{}).then(()=>{
      root.classList.remove('turning');
      root.removeEventListener('pointerdown',finish,true);
    });
  }
  async function playWritten(q,tab,from){
    flush();
    const run=active,r=round,index=run.index,parts=Manuscripts.parts(run,q);
    const nav=navigation(run,q),previous=sameSeries(run)?main.querySelector('.written .work'):null;
    const origin=previous?Number(previous.dataset.position):from;
    const direction=main.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?
      Math.sign(nav.index-(origin??nav.index)):0;
    let root=previous;
    function prepare(){
      main.innerHTML=pageHead(run.title)+`<div class="quiz written"><section class="work box">正在读取原稿…</section></div>`;
      root=main.querySelector('.work');
      root.dataset.series=nav.series;
      root.dataset.position=nav.index;
    }
    const leaving=direction&&previous?turn(previous,direction,false):null;
    if(leaving)previous.inert=true;
    else prepare();
    const live=()=>main.contains(root)&&active===run&&index===run.index;
    let doc;
    try{
      doc=await Manuscripts.read(run,q);
      if(leaving)await leaving;
    }
    catch{
      if(live()){
        if(leaving)prepare();
        root.innerHTML=`读取失败，未覆盖原稿。<button>重试</button>${Explore.focusTools()}`;
        root.querySelector('button').onclick=()=>playWritten(q,tab);
      }
      return;
    }
    if(!live()||run.exam?.sealing&&!run.exam.closed)return;
    if(leaving)prepare();
    tab??=lastPart.get(doc)??0;
    lastPart.set(doc,tab);
    const p=parts[tab],a=doc.parts[tab],locked=!!doc.submitted;
    if(locked&&Exams.live())return Exams.finish();
    const quiz=root.parentElement;
    root.style.setProperty('--split',split+'%');
    root.innerHTML=`<div class="meta">${questionBar(nav)}<span class="question-info">${esc(q.type)} · ${parts.reduce((s,p)=>s+p.points,0)} 分</span>
      <div class="work-controls"><button class="symbol written-size" aria-label="字体大小" aria-haspopup="dialog" aria-controls="panel" aria-expanded="false">Aa</button>
        <button id="sheet-toggle">答题卡</button>${star(q)}${Explore.focusTools()}</div></div>
      <div class="part-bar">${parts.map((part,i)=>`<button data-part="${i}" aria-pressed="${tab===i}">${esc(part.id)}<span> · ${part.points} 分 · <span class="part-status"></span></span></button>`).join('')}</div>
      <details open class="stem"><summary>题干</summary><p>${rich(q.title)}</p>${BankFigures.html(q,true)}</details>
      <h3 class="part-prompt">${rich(p.prompt)}</h3>
      <div class="compare-tabs"><button>我的原稿</button><button>参考解答</button></div>
      <div class="work-split ${locked?'marked':''}">
        <div class="work-left">${locked?original(a)+'<div class="past"></div>':''}</div>
        <div class="splitter" role="separator" aria-label="调整宽度"></div>
        <div class="work-right">${locked?reference(p,a)+rubric(p,a)+`
          <label>错因（可自填）<input id="reason" maxlength="80" list="reason-list" value="${esc(a.reason)}"></label>
          <datalist id="reason-list">${reasons.map(v=>`<option>${v}</option>`).join('')}</datalist>
          <button id="ask-grade">AI 辅助批改</button>${suggestion(a)}`:'<div class="pad"></div>'}</div>
      </div>
      <div class="work-status" role="alert"><button id="save-paper" hidden>保存失败，重试</button><span></span></div>
      ${locked?'':textAnswer(a)}
      <div class="work-actions">
      ${Exams.live()?'':'<button class="explain-written">AI 解析</button>'}
      ${Exams.live()?'':locked?`<button id="grade" class="primary">${doc.earned==null?'确认评分':'更新评分 · '+doc.earned+' 分'}</button>`:'<button id="hand-in" class="primary">交卷</button>'}
      ${!Exams.live()&&count(run)===run.ids.length?'<button data-action="finish">查看结果</button>':''}</div>`;
    const find=s=>root.querySelector(s),retry=find('#save-paper'),note=find('.work-status span');
    const layout=find('.work-split'),divider=find('.splitter');
    if(direction)turn(root,direction,true);
    let serial=0,busy=false,saving;
    async function navigate(action){
      if(!live()||busy||main.inert)return;
      flush();
      let saved=true;
      if(saving){
        busy=true;root.inert=true;
        saved=await saving;
        busy=false;root.inert=false;
      }
      if(!live()||main.inert)return;
      if(!saved||Manuscripts.failed.has(doc.key))return toast('原稿保存失败，请重试后再切题');
      action();
    }
    const next=nav.next&&(()=>navigate(nav.next));
    if(nav.prev)find('.written-prev').onclick=()=>navigate(nav.prev);
    if(next)find('.written-next').onclick=next;
    const numberButton=find('.question-number');
    numberButton.onclick=()=>navigate(()=>nav.picker(numberButton));
    setupFontSize(root);
    if(!Exams.live())find('.explain-written').onclick=()=>WrittenTutor.open(run,q,p,next);
    if(!locked){
      const stem=find('.stem'),summary=stem.querySelector('summary');
      find('.work-left').append(stem);stem.append(find('.part-prompt'));find('.compare-tabs').remove();
      const toggle=document.createElement('button');toggle.id='toggle-stem';
      summary.hidden=true;find('.work-controls').prepend(toggle);
      const update=()=>{
        layout.classList.toggle('hide-stem',!stem.open);
        toggle.innerHTML=`<span>${stem.open?'收起':'展开'}</span>题干`;
        toggle.setAttribute('aria-label',toggle.textContent);
        toggle.setAttribute('aria-expanded',stem.open);
      };
      toggle.onclick=()=>{stem.open=!stem.open;update();};update();
      setupStemWindow(layout,toggle);
    }
    else{
      compare(run,q,p,root);
      find('.compare-tabs').onclick=e=>layout.classList.toggle('show-original',e.target===find('.compare-tabs button'));
    }
    divider.onpointerdown=e=>divider.setPointerCapture(e.pointerId);
    divider.onpointermove=e=>{
      if(!divider.hasPointerCapture(e.pointerId))return;
      const rect=layout.getBoundingClientRect();
      split=Math.max(24,Math.min(62,(e.clientX-rect.left)*100/rect.width));
      root.style.setProperty('--split',split+'%');
    };
    function toggle(){
      quiz.querySelector('.flight')?.remove();
      const visible=showSheet&&run.ids.length>1;
      quiz.classList.toggle('expanded',!visible);
      if(visible){quiz.insertAdjacentHTML('beforeend',flightCard());syncAnswerSheet();}
      find('#sheet-toggle').hidden=run.ids.length===1;
      find('#sheet-toggle').textContent=showSheet?'收起答题卡':'答题卡';
    }
    toggle();find('#sheet-toggle').onclick=()=>{showSheet=!showSheet;toggle();};
    quiz.onclick=e=>{
      const button=e.target.closest('.flight [data-action=jump]');
      if(!button)return;
      e.stopPropagation();navigate(()=>jump(+button.dataset.i));
    };
    const bar=find('.part-bar');
    bar.hidden=parts.length===1;
    const buttons=bar.querySelectorAll('[data-part]'),selected=buttons[tab];
    function describePart(i){
      const b=buttons[i],filled=Manuscripts.filled(doc.parts[i]);
      if(b.title&&b.classList.contains('filled')===filled)return;
      b.classList.toggle('filled',filled);
      b.querySelector('.part-status').textContent=filled?'已写':'未写';
      b.title=b.textContent;b.setAttribute('aria-label',b.title);
    }
    buttons.forEach((b,i)=>{
      describePart(i);
      if(b!==selected)b.onclick=()=>navigate(()=>playWritten(q,i));
    });
    if(tab)requestAnimationFrame(()=>{
      bar.scrollLeft=selected.offsetLeft-(bar.clientWidth-selected.offsetWidth)/2;
    });
    function persist(){
      return saving=writePaper();
    }
    async function writePaper(){
      const ticket=++serial;
      retry.disabled=true;
      describePart(tab);
      try{
        await Manuscripts.write(r,run,q,doc);
        if(ticket===serial){
          retry.hidden=true;
          if(live()&&showSheet&&Exams.live())toggle();
        }
        return true;
      }catch{
        if(ticket===serial)retry.hidden=false;
        return false;
      }finally{if(ticket===serial){saving=null;retry.disabled=false;}}
    }
    retry.hidden=!Manuscripts.failed.has(doc.key);
    retry.onclick=persist;
    if(!locked){
      let timer;
      function changed(){
        clearTimeout(timer);
        flushText=()=>{clearTimeout(timer);flushText=null;persist();};
        timer=setTimeout(flushText,180);
      }
      InkPad.mount(find('.pad'),a,persist);
      find('#answer-text').oninput=e=>{a.text=e.target.value;find('.math-preview').innerHTML=rich(a.text);changed();};
      if(Exams.live())return Exams.decorate();
      find('#hand-in').onclick=()=>{
        if(busy||doc.submitted)return;
        flush();
        const blank=doc.parts.filter(a=>!Manuscripts.filled(a)).map(a=>a.id);
        openPanel('提交整题？',`<p>${blank.length?'未写小问：'+esc(blank.join('、'))+'。':''}交卷后原稿将锁定，所有小问一起核分。</p><div class="confirm-actions"><button class="secondary" data-action="close">返回补写</button><button class="primary" id="confirm-paper">确认交卷</button></div>`);
        $('#confirm-paper').onclick=async()=>{
          if(busy||!live()||doc.submitted)return;
          busy=true;panel.close();root.inert=true;
          lock(doc,parts,Date.now());
          const ok=await persist();
          if(!ok&&!run.written?.[q.id]?.submitted){delete doc.submitted;root.inert=false;busy=false;return;}
          if(live())playWritten(q,tab);
        };
      };
    }else{
      root.querySelectorAll('[data-score]').forEach((input,i)=>{
        input.oninput=()=>{a.scores[i]=input.value===''?null:input.valueAsNumber;persist();};
        for(const [key,v] of [['full',p.rubric[i].points],['zero',0]])find('[data-'+key+'="'+i+'"]').onclick=()=>{input.value=v;input.oninput();};
      });
      find('#reason').oninput=e=>{a.reason=e.target.value;persist();};
      find('#grade').onclick=async()=>{
        if(busy)return;
        try{confirm(doc,parts);}catch(err){note.textContent=err.message;return;}
        busy=true;
        if(await persist()&&live()){
          toast('已评分 '+doc.earned+' / '+doc.max);
          if(count(run)===run.ids.length)go('result/'+run.id);else playWritten(q,tab);
        }
        busy=false;
      };
      function suggest(s){
        if(!live())return;
        a.suggestion=s;persist();playWritten(q,tab);
      }
      find('#ask-grade').onclick=()=>Grading.offer(run,q,p,a,doc,suggest);
      if(a.suggestion){
        find('#discard').onclick=()=>suggest(null);
        find('#adopt').onclick=()=>{a.suggestion.items.forEach((v,i)=>{if(!v.needsReview)a.scores[i]=v.earned;});suggest(a.suggestion);};
      }
    }
  }
  async function report(root,run,q){
    const doc=await Manuscripts.read(run,q),parts=Manuscripts.parts(run,q);
    if(!root.isConnected||active!==run||!doc.submitted)return;
    root.innerHTML=`<h3>${rich(q.title)} · ${doc.earned==null?'待评':doc.earned+'/'+doc.max+' 分 · '+(doc.earned===doc.max?'完全掌握':doc.earned?'部分掌握':'未掌握')}</h3>`+
      parts.map((p,i)=>{
        const a=doc.parts[i],points=a.confirmed?.reduce((s,v)=>s+v,0);
        return `<section><h4>${esc(p.id)} · ${rich(p.prompt)} · ${points??'—'} / ${p.points}</h4>
          ${p.rubric.map((r,j)=>`<p class="${a.confirmed?.[j]<r.points?'loss':''}">${rich(r.label)} · ${a.confirmed?.[j]??'—'} / ${r.points}</p>`).join('')}
          ${a.confirmedReason?'<p>错因 · '+esc(a.confirmedReason)+'</p>':''}
          <button data-explain-part="${i}">AI 解析</button>
          ${points<p.points?`<button data-repeat="${i}">单练第 ${esc(p.id)} 问</button>`:''}</section>`;
      }).join('')+`<button data-action="jump" data-i="${run.ids.indexOf(q.id)}">${doc.earned==null?'继续评分':'查看原稿与改分'}</button><button class="repeat-all">重练整题</button>`;
    root.querySelector('.repeat-all').onclick=()=>start([q],q.type+' · 重练');
    const {next}=navigation(run,q);
    if(next&&run.ids.length===1){
      const button=document.createElement('button');
      button.className='written-next';
      button.textContent='下一题';
      button.onclick=next;
      root.append(button);
    }
    root.querySelectorAll('[data-explain-part]').forEach(b=>b.onclick=()=>
      WrittenTutor.open(run,q,parts[+b.dataset.explainPart],next));
    root.querySelectorAll('[data-repeat]').forEach(b=>b.onclick=()=>{
      const part=parts[+b.dataset.repeat].id;
      start([q],'单练第 '+part+' 问',{part,sourceRun:run.id});
    });
  }
  return {flush,play:playWritten,sameSeries,lock,report,original,reference,reasons};
})();
