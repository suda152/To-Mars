// Keep form values and their existing change handlers on the original select.
const Choices=(()=>{
  let current;
  function close(restore=false){
    if(!current)return false;
    const {popup,trigger}=current;
    current=null;
    popup.remove();
    trigger.setAttribute('aria-expanded','false');
    trigger.removeAttribute('aria-controls');
    if(restore&&trigger.isConnected)trigger.focus({preventScroll:true});
    return true;
  }
  function open(select,trigger){
    if(current?.trigger===trigger){close(true);return;}
    close();
    const options=Array.from(select.options);
    const title=select.getAttribute('aria-label');
    const popup=document.createElement('div');
    popup.className='choice-popup';
    popup.id='choice-popup';
    popup.setAttribute('role','dialog');
    popup.setAttribute('aria-label',title);
    popup.innerHTML=`<div class="choice-head"><b>${esc(title)}</b><button type="button" aria-label="关闭筛选">${icon('close',16)}</button></div>
      ${options.length>=8?'<input type="search" placeholder="搜索选项" aria-label="搜索选项">':''}
      <div class="choice-list" role="listbox" aria-label="${esc(title)}"></div>`;
    const list=popup.querySelector('.choice-list'), search=popup.querySelector('input');
    popup.querySelector('button').onclick=()=>close(true);
    if(popup.showPopover)popup.setAttribute('popover','manual');
    (select.closest('dialog')||document.body).append(popup);
    popup.showPopover?.();
    trigger.setAttribute('aria-expanded','true');
    trigger.setAttribute('aria-controls',popup.id);
    current={popup,trigger,place};
    function place(){
      if(!trigger.isConnected)return close();
      const b=trigger.getBoundingClientRect(),v=window.visualViewport;
      const top=v?.offsetTop||0,h=v?.height||innerHeight,w=v?.width||innerWidth;
      const width=Math.min(w-24,Math.max(b.width,300));
      const above=b.top-top-18,below=h+top-b.bottom-18;
      const up=below<260&&above>below;
      popup.style.width=width+'px';
      popup.style.left=Math.max(12,Math.min(w-width-12,b.left))+'px';
      popup.style.maxHeight=Math.min(394,h-20,Math.max(190,up?above:below))+'px';
      popup.style.top=Math.max(top+10,Math.min(top+h-10-popup.offsetHeight,up?b.top-popup.offsetHeight-6:b.bottom+6))+'px';
    }
    function filter(){
      const term=search?.value.trim().toLowerCase();
      list.replaceChildren();
      options.forEach((opt,i)=>{
        if(term&&!opt.text.toLowerCase().includes(term))return;
        const row=document.createElement('button');
        row.type='button';
        row.setAttribute('role','option');
        row.setAttribute('aria-selected',String(opt.selected));
        row.disabled=opt.disabled;
        row.tabIndex=-1;
        const [text,count]=opt.text.split(/ · (?=\d+ 题$)/);
        row.innerHTML=`<span>${esc(text)}</span><small>${esc(opt.dataset.count??count??'')}</small>${opt.selected?icon('check',17):''}`;
        row.onclick=()=>{
          close(true);
          if(select.selectedIndex===i)return;
          select.selectedIndex=i;
          select.dispatchEvent(new Event('input',{bubbles:true}));
          select.dispatchEvent(new Event('change',{bubbles:true}));
          if(!trigger.isConnected){
            const replacement=document.getElementById(select.id);
            replacement?.nextElementSibling?.focus({preventScroll:true});
          }
        };
        list.append(row);
      });
      if(!list.childElementCount)list.innerHTML='<p>没有匹配的选项</p>';
      list.scrollTop=0;
      place();
    }
    filter();
    const available=()=>Array.from(list.querySelectorAll('button:enabled'));
    const selected=list.querySelector('[aria-selected=true]:enabled');
    selected?.scrollIntoView({block:'nearest'});
    const focusSearch=search&&!matchMedia('(pointer: coarse)').matches;
    (focusSearch?search:selected||available()[0]||popup.querySelector('button')).focus({preventScroll:true});
    if(search)search.oninput=filter;
    popup.onkeydown=e=>{
      if(e.isComposing)return;
      const rows=available(),i=rows.indexOf(e.target);
      if(e.key==='Tab'){close(true);return;}
      if(e.key==='Enter'&&e.target===search){e.preventDefault();rows[0]?.click();return;}
      if(!rows.length)return;
      let next;
      if(e.key==='ArrowDown')next=(i+1)%rows.length;
      else if(e.key==='ArrowUp')next=i<=0?rows.length-1:i-1;
      else if(e.key==='Home'&&e.target!==search)next=0;
      else if(e.key==='End'&&e.target!==search)next=rows.length-1;
      else return;
      e.preventDefault();rows[next].focus();
    };
  }
  function mount(select){
    if(!select||select.hidden)return;
    const trigger=document.createElement('span');
    trigger.className='choice-trigger';
    trigger.tabIndex=0;
    trigger.setAttribute('role','button');
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-expanded','false');
    trigger.innerHTML=icon('filter',17)+'<span></span>'+icon('down',15);
    select.hidden=true;
    select.after(trigger);
    function update(){
      const text=select.selectedOptions[0]?.text||'';
      trigger.querySelector('span').textContent=text;
      trigger.setAttribute('aria-label',select.getAttribute('aria-label')+'，'+text);
      trigger.classList.toggle('chosen',select.selectedIndex>0);
    }
    update();
    select.addEventListener('change',update);
    trigger.onclick=e=>{e.preventDefault();open(select,trigger);};
    trigger.onkeydown=e=>{
      if(['Enter',' ','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open(select,trigger);}
    };
    return update;
  }
  document.addEventListener('pointerdown',e=>{
    if(current&&!current.popup.contains(e.target)&&!current.trigger.contains(e.target))close();
  },true);
  document.addEventListener('keydown',e=>{
    if(current&&e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();close(true);}
  },true);
  document.addEventListener('close',e=>{if(current&&e.target.contains(current.popup))close();},true);
  document.addEventListener('scroll',e=>{
    if(current&&e.target.contains(current.trigger)&&e.target!==document)close();
  },true);
  window.addEventListener('scroll',()=>current?.place());
  window.addEventListener('resize',()=>current?.place());
  window.visualViewport?.addEventListener('resize',()=>current?.place());
  window.addEventListener('hashchange',()=>close());
  return {mount,close};
})();
