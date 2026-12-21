const Organizer=(()=>{
  function bankOf(c){
    return c.bank;
  }
  function commit(courses,current,message){
    const next={...profile,courses,current};
    try{localStorage.setItem(Library.key,JSON.stringify(next));}
    catch{$('#organize-error').textContent='本地空间不足，未保存任何更改。';return false;}
    profile=next;
    Library.use(current);
    reviewFilters.clear();
    mode='topics';typeFilter='';
    panel.close();render();toast(message);return true;
  }
  // Keep paper keys stable even when a previously merged course is merged again.
  function merge(target,source){
    const a=bankOf(target),b=bankOf(source);
    const icons=new Map(a.sections.map((s,i)=>[s,a.icons?.[i]||'']));
    b.sections.forEach((s,i)=>{if(!icons.get(s))icons.set(s,b.icons?.[i]||'');});
    const ids=new Map(),used=new Set(a.subjects.flatMap(s=>s.questions.map(q=>q.id)));
    let n=0;
    const incoming=b.subjects.map(s=>({...s,name:s.name==='导入题库'?source.name:s.name,questions:s.questions.map(q=>{
      let id=q.id;
      while(used.has(id))id='m'+(++n);
      used.add(id);ids.set(q.id,id);
      return {...q,id};
    })}));
    const bank={sections:[...icons.keys()],icons:[...icons.values()],subjects:[
      ...a.subjects.map(s=>s.name==='导入题库'?{...s,name:target.name}:s),...incoming
    ].map((s,i)=>({...s,code:String(i+1).padStart(2,'0')}))};
    const rename=id=>ids.get(id)??id;
    const remap=obj=>Object.fromEntries(Object.entries(obj||{}).map(([id,v])=>[rename(id),v]));
    function migrate(run){
      const copy={...run,ids:run.ids.map(rename)};
      for(const key of ['answers','times','picks','written'])if(run[key])copy[key]=remap(run[key]);
      if(run.paperKey)copy.paperIds=Object.fromEntries(run.ids.map(id=>[rename(id),run.paperIds?.[id]??id]));
      return copy;
    }
    // Align the current rounds, then pair earlier rounds backwards.
    const length=Math.max(target.rounds.length,source.rounds.length);
    const rounds=Array.from({length},(_,i)=>{
      const x=target.rounds.at(i-length),y=source.rounds.at(i-length);
      if(!y)return x;
      const r={...(x||y),started:Math.min(x?.started??Infinity,y.started),days:{...x?.days},
        runs:[...(x?.runs||[]),...y.runs.map(migrate)].sort((a,b)=>b.time-a.time)};
      for(const [date,count] of Object.entries(y.days))r.days[date]=(r.days[date]||0)+count;
      for(const key of ['latest','reasons','marks'])r[key]={...x?.[key],...remap(y[key])};
      return r;
    });
    return {...target,bank,rounds,favorites:[...target.favorites,...source.favorites.map(rename)]};
  }
  function combine(index){
    const target=profile.courses[index];
    openPanel('合并科目',`<form id="combine">
      <label>选择要并入的科目<select id="incoming">${profile.courses.map((c,i)=>c===target?'':`<option value="${i}">${esc(c.name)} · ${bankOf(c).subjects.reduce((n,s)=>n+s.questions.length,0)} 题</option>`).join('')}</select></label>
      <p>并入「${esc(target.name)}」后，来源科目不再单独显示。同名知识点合并，重复题保留。两边从当前轮往前逐轮合并，保留练习记录和收藏。</p>
      <p id="organize-error" role="alert"></p>
      <div class="confirm-actions"><button type="button" data-action="close" class="secondary">取消</button><button class="primary">确认合并</button></div></form>`);
    $('#incoming').setAttribute('aria-label','选择科目');
    Choices.mount($('#incoming'));
    $('#combine').onsubmit=e=>{
      e.preventDefault();
      const i=Number($('#incoming').value),courses=profile.courses.slice();
      courses[index]=merge(target,courses[i]);
      courses.splice(i,1);
      commit(courses,index-Number(i<index),'科目已合并');
    };
  }
  function rename(index){
    const entry=profile.courses[index];
    openPanel('修改科目名称',`<form id="rename-course">
      <label>科目名称<input required maxlength="40" value="${esc(entry.name)}"></label>
      <p id="organize-error" role="alert"></p>
      <div class="confirm-actions"><button type="button" class="secondary" data-action="close">取消</button><button class="primary">保存名称</button></div></form>`,'editor');
    const field=$('#rename-course input');
    field.select();
    $('#rename-course').onsubmit=e=>{
      e.preventDefault();
      const name=field.value.trim();
      if(!name||profile.courses.some((c,i)=>i!==index&&c.name===name)){
        $('#organize-error').textContent=name?'已有同名科目，请换一个名称。':'请输入科目名称。';
        return field.focus();
      }
      const courses=profile.courses.slice();
      courses[index]={...entry,name};
      commit(courses,profile.current,'科目名称已更新');
    };
  }
  const symbols=[
    ['书本','M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20'],
    ['函数','M3 12H21M12 3V21M3 17C10 17 14 7 21 7'],
    ['波动','M2 12Q7 -3 12 12T22 12M2 12H22'],
    ['能量','M14 2L4 14H11L10 22L20 10H13Z'],
    ['几何','M3 20L12 4L21 20ZM7 13H17M12 4V20'],
    ['实验','M9 3H15M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16'],
    ['地球','M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M3 12H21M12 3C6 7 6 17 12 21C18 17 18 7 12 3'],
    ['求和','M19 7V4H5L13 12L5 20H19V17'],
    ['星星','M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z'],
    ['笔记','M5 3H19V21H5ZM9 8H15M9 12H15M9 16H12'],
    ['时钟','M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M12 6V12L16 14'],
    ['清空','']
  ];
  function edit(i=0){
    const original=course.bank.icons?.[i]||'';
    const choices=symbols.some(([,d])=>d===original)?symbols:[['原图标',original],...symbols];
    let selectedIcon=original;
    const name=sections[i],items=sectionQuestions(i);
    const options=sections.map((s,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(s)}</option>`).join('');
    openPanel('编辑知识点',`<form id="organize">
      <label>当前知识点<select id="from-section" aria-label="当前知识点">${options}</select></label>
      <label>知识点名称<input id="section-name" required maxlength="80" value="${esc(name)}"></label>
      <details class="topic-icons"><summary>知识点图标 <span></span></summary>
        <div>${choices.map(([label,d],j)=>`<button type="button" data-symbol="${j}" aria-label="${label}" title="${label}">${BankAI.diagram(d)||'留白'}</button>`).join('')}</div>
      </details>
      <label class="check-line"><input type="checkbox" id="all-items"><span>全选 · 共 ${items.length} 题</span></label>
      <div class="topic-items">${items.map((q,j)=>`<div class="topic-row">
        <label class="check-line"><input type="checkbox" value="${j}"><span><small>${source(q)}</small><span class="stem">${rich(q.title)}</span></span></label>
        <button type="button" class="symbol" aria-label="编辑第 ${j+1} 个题干" data-stem="${j}">${icon('pen')}</button>
      </div>`).join('')}</div>
      <label id="move-label" hidden>将勾选的题移至<select id="destination" aria-label="移动到"><option value="-1">新知识点</option>${options}</select></label>
      <input id="new-section" hidden maxlength="80" placeholder="新知识点名称" aria-label="新知识点名称">
      <p id="organize-error" role="alert"></p>
      <div class="confirm-actions"><button type="button" class="secondary" data-action="close">取消</button><button class="primary">保存修改</button></div></form>`,'editor');
    panel.scrollTop=0;
    const iconsBox=$('.topic-icons');
    function previewIcon(){
      iconsBox.querySelector('span').innerHTML=BankAI.diagram(selectedIcon)||'留白';
      iconsBox.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',choices[b.dataset.symbol][1]===selectedIcon));
    }
    iconsBox.onclick=e=>{
      const button=e.target.closest('[data-symbol]');
      if(!button)return;
      selectedIcon=choices[button.dataset.symbol][1];
      previewIcon();
    };
    previewIcon();
    const edits=new Map();
    $('.topic-items').onclick=e=>{
      const button=e.target.closest('[data-stem]');
      if(!button)return;
      const row=button.parentElement,q=items[button.dataset.stem];
      const field=row.querySelector('textarea');
      if(field){
        const title=field.value.trim();
        if(!title)return field.focus();
        edits.set(q.id,title);
        row.querySelector('.stem').innerHTML=rich(title);
        field.remove();
        button.innerHTML=icon('pen');
      }else{
        const input=document.createElement('textarea');
        input.value=edits.get(q.id)??q.title;
        input.required=true;
        input.setAttribute('aria-label','题干');
        input.rows=4;
        input.oninput=()=>{input.setCustomValidity(input.value.trim()?'':'请填写题干');edits.set(q.id,input.value.trim());};
        row.append(input);
        button.innerHTML=icon('check');
        input.focus();
      }
    };
    $('#from-section').onchange=e=>{
      if(selectedIcon!==original||edits.size||selected().length||$('#section-name').value!==name){
        e.target.value=String(i);
        $('#organize-error').textContent='当前有未保存的修改，请先保存或取消。';
      }else edit(+e.target.value);
    };
    const boxes=[...panel.querySelectorAll('.topic-items input')],all=$('#all-items'),dest=$('#destination');
    dest.querySelector(`[value="${i}"]`).remove();
    Choices.mount($('#from-section'));
    Choices.mount(dest);
    const selected=()=>boxes.filter(b=>b.checked);
    function update(){
      const n=selected().length;
      all.checked=n===items.length;all.indeterminate=n>0&&!all.checked;
      $('#move-label').hidden=!n;
      $('#new-section').hidden=!n||dest.value!=='-1';
      $('#organize .primary').textContent=n?'保存并移动 '+n+' 题':'保存修改';
    }
    all.onchange=()=>{boxes.forEach(b=>b.checked=all.checked);update();};
    $('.topic-items').onchange=dest.onchange=update;
    $('#organize').onsubmit=e=>{
      e.preventDefault();
      const title=$('#section-name').value.trim(),move=new Set(selected().map(b=>items[b.value].id));
      const to=sections[+dest.value]??$('#new-section').value.trim();
      if(!title||move.size&&!to)return $('#organize-error').textContent='请填写知识点名称。';
      const old=bankOf(course);
      const subjects=old.subjects.map(s=>({...s,questions:s.questions.map(q=>{
        if(q.section!==name)return q;
        const section=move.has(q.id)?to:title;
        return {...q,title:edits.get(q.id)??q.title,section,topic:q.topic===name?section:q.topic};
      })}));
      const icons=new Map(sections.map((s,j)=>[s,old.icons?.[j]||'']));
      icons.set(name,selectedIcon);
      const labels=new Set(sections.map(s=>s===name?title:s));
      if(move.size===items.length&&!sections.some(s=>s===title&&s!==name))labels.delete(title);
      if(move.size)labels.add(to);
      const bank={subjects,sections:[...labels],icons:[...labels].map(s=>icons.get(s)??(s===title||move.size===items.length?icons.get(name):''))};
      const courses=profile.courses.slice();
      courses[profile.current]={...course,bank};
      commit(courses,profile.current,'知识点已更新');
    };
  }
  function removeCourse(index){
    const entry=profile.courses[index],runs=entry.rounds.flatMap(r=>r.runs);
    const count=entry.bank.subjects.reduce((n,s)=>n+s.questions.length,0);
    openPanel('删除科目？',`<p class="delete-note">「${esc(entry.name)}」的 ${count} 道题、${entry.favorites.length} 个收藏、${runs.length} 次练习及相关手写稿将永久删除，无法恢复。</p>
      <p id="organize-error" role="alert"></p>
      <div class="confirm-actions"><button class="secondary" data-action="close" autofocus>取消</button><button class="primary" id="delete-course">确认删除</button></div>`);
    $('#delete-course').onclick=async()=>{
      const courses=profile.courses.slice();
      if(courses[index]!==entry)return;
      courses.splice(index,1);
      const next=profile.current===index?Math.max(0,Math.min(index,courses.length-1)):profile.current-Number(index<profile.current);
      if(!commit(courses,next,'科目已删除'))return;
      await BankFigures.discard([entry]).catch(()=>toast('部分题图未能清理'));
      const results=await Promise.allSettled(runs.filter(r=>r.paperKey).map(r=>Manuscripts.remove(r)));
      if(results.some(r=>r.status==='rejected'))toast('科目已删除，部分手写稿未能清理');
    };
  }
  function courseMenu(item){
    if(panel.open||document.querySelector('.course-menu'))return;
    Choices.close();
    const index=Number(item.dataset.i),entry=profile.courses[index];
    const menu=document.createElement('dialog');
    menu.className='course-menu';
    menu.setAttribute('aria-label','管理科目');
    menu.innerHTML=`<b>${esc(entry.name)}</b>
      <button data-action="rename-course">${icon('pen')}修改科目名称</button>
      <button data-action="merge" ${profile.courses.length<2?'disabled':''}>${icon('layers')}合并科目</button>
      <button class="remove-course"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>删除科目</button>`;
    document.body.append(menu);
    const dismiss=()=>menu.close();
    menu.onclose=()=>{menu.remove();window.removeEventListener('hashchange',dismiss);window.removeEventListener('resize',dismiss);};
    window.addEventListener('hashchange',dismiss);
    window.addEventListener('resize',dismiss);
    menu.showModal();
    const rect=item.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(rect.left,innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,rect.bottom+menu.offsetHeight+14>innerHeight?rect.top-menu.offsetHeight-6:rect.bottom+6)+'px';
    menu.onclick=e=>{
      const button=e.target.closest('button');
      if(!button){if(e.target===menu)dismiss();return;}
      e.stopPropagation();dismiss();
      if(button.dataset.action==='rename-course')rename(index);
      else if(button.dataset.action==='merge')combine(index);
      else removeCourse(index);
    };
  }
  function bind(root){
    let hold;
    const cancel=()=>{clearTimeout(hold?.timer);hold=null;};
    const selector='[data-action=course], .topics .chapter>a, .library [data-action=topics]';
    root.addEventListener('pointerdown',e=>{
      cancel();
      const item=e.target.closest(selector);
      if(!item||!e.isPrimary||e.button!==0||Exams.live())return;
      hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
        cancel();
        if(!item.isConnected)return;
        // A touch release can target a checkbox that just appeared under the finger.
        function clear(){
          document.removeEventListener('click',suppress,true);
          document.removeEventListener('pointerdown',clear,true);
        }
        function suppress(event){
          clear();
          if(!event.detail)return;
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        document.addEventListener('click',suppress,true);
        document.addEventListener('pointerdown',clear,true);
        if(item.dataset.action==='course')courseMenu(item);
        else edit(Number(item.dataset.section||0));
      },550)};
    });
    root.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10)cancel();});
    for(const type of ['pointerup','pointercancel','pointerleave'])root.addEventListener(type,cancel);
    root.addEventListener('contextmenu',e=>{
      if(e.target.closest(selector))e.preventDefault();
      const item=e.target.closest('[data-action=course]');
      if(item&&!hold&&!panel.open&&!document.querySelector('.course-menu'))courseMenu(item);
    });
    root.addEventListener('keydown',e=>{
      const item=e.target.closest('[data-action=course]');
      if(item&&(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)){
        e.preventDefault();courseMenu(item);
      }
    });
    root.addEventListener('click',e=>{if(panel.open&&e.target.closest(selector)){e.preventDefault();e.stopPropagation();}},true);
  }
  return {edit,bind};
})();
