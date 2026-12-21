const Logbook=(()=>{
  let chosen;
  const sameDay=(a,b)=>day(a)===day(b);
  const monthDays=(year,month)=>new Date(year,month,0).getDate();
  const pad=n=>String(n).padStart(2,'0');
  const numericDate=date=>[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('.');
  function render(){
    const entries=Library.attempts().sort((a,b)=>b.run.time-a.run.time);
    const maps=new Map();
    function grades(c,run){
      if(!maps.has(c))maps.set(c,new Map(c.bank.subjects.flatMap(s=>s.questions.map(q=>[q.id,q]))));
      return Assessment.describe(Assessment.stats([run],maps.get(c),true));
    }
    const today=new Date();
    if(!chosen)chosen=entries.length?new Date(entries[0].run.time):today;
    const first=2026;
    const last=Math.max(first,today.getFullYear(),new Date(entries[0]?.run.time||0).getFullYear());
    main.innerHTML=pageHead('学习记录','<button class="secondary" id="today">今天</button>')+
      `<section class="logbook">
        <div class="calendar-control box">
          <div class="wheels" role="group" aria-label="按日期查看记录"></div>
          <div class="log-nav"><button class="back" id="earlier">${icon('left',15)}上个练习日</button>
          <button class="back" id="later">下个练习日${icon('right',15)}</button></div>
        </div><section class="journal"></section></section>`;
    const container=main.querySelector('.wheels');
    function wheel(low,high,value,label,change){
      const el=document.createElement('div');
      el.className='wheel';
      el.setAttribute('aria-label',label);
      el.setAttribute('role','spinbutton');
      el.tabIndex=0;
      el.setAttribute('aria-valuemin',low);
      el.setAttribute('aria-valuemax',high);
      el.innerHTML=Array.from({length:high-low+1},(_,i)=>`<span data-number="${i+low}">${pad(i+low)}</span>`).join('');
      if(container.childElementCount)container.insertAdjacentHTML('beforeend','<b aria-hidden="true">.</b>');
      container.append(el);
      const height=el.firstElementChild.offsetHeight;
      let timer;
      function mark(n){
        el.setAttribute('aria-valuenow',n);
        el.querySelector('.centered')?.classList.remove('centered');
        el.children[n-low].classList.add('centered');
      }
      function set(n){
        if(!el.isConnected)return;
        n=Math.max(low,Math.min(high,n));
        mark(n);
        el.scrollTop=(n-low)*height;
        if(value!==n){value=n;change(n);}
      }
      el.onscroll=()=>{
        const n=Math.min(high,Math.max(low,Math.round(el.scrollTop/height)+low));
        mark(n);
        clearTimeout(timer);
        timer=setTimeout(()=>set(n),90);
      };
      el.onclick=e=>{if(e.target.dataset.number)set(+e.target.dataset.number);};
      el.onkeydown=e=>{
        if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();set(value+(e.key==='ArrowDown'?1:-1));}
      };
      let drag;
      el.onpointerdown=e=>{
        if(e.pointerType!=='mouse')return;
        drag={y:e.clientY,pos:el.scrollTop};
      };
      el.onpointermove=e=>{
        if(!drag||!e.buttons)return;
        if(Math.abs(e.clientY-drag.y)<4)return;
        el.setPointerCapture(e.pointerId);
        el.scrollTop=drag.pos+drag.y-e.clientY;
      };
      el.onpointerup=el.onpointercancel=()=>{drag=null;};
      set(value);
      return el;
    }
    function drawWheels(){
      container.replaceChildren();
      function setDate(y,m,d){
        chosen=new Date(y,m-1,Math.min(d,monthDays(y,m)));
        drawWheels();list();
      }
      const y=chosen.getFullYear(),m=chosen.getMonth()+1,d=chosen.getDate();
      // Older imported records stay reachable via the adjacent practice-day buttons.
      wheel(Math.min(y,first),last,y,'年',v=>setDate(v,m,d));
      wheel(1,12,m,'月',v=>setDate(y,v,d));
      wheel(1,monthDays(y,m),d,'日',v=>{chosen=new Date(y,m-1,v);list();});
    }
    function list(){
      const matches=entries.filter(e=>sameDay(chosen,new Date(e.run.time)));
      const past=entries.find(e=>!sameDay(chosen,new Date(e.run.time))&&e.run.time<chosen);
      const future=entries.slice().reverse().find(e=>!sameDay(chosen,new Date(e.run.time))&&e.run.time>chosen);
      for(const [id,entry] of [['earlier',past],['later',future]]){
        const button=main.querySelector('#'+id);
        button.disabled=!entry;
        button.onclick=()=>{chosen=new Date(entry.run.time);drawWheels();list();};
      }
      const journal=main.querySelector('.journal');
      journal.innerHTML=`<h2>${numericDate(chosen)} <small>共 ${matches.length} 次练习</small></h2>
        <section class="box rows">${matches.map(({c,ri,run},i)=>{
          const done=count(run)===run.ids.length;
          const time=new Date(run.time);
          return `<div class="log-entry"><button class="log-delete" aria-label="删除第 ${i+1} 条记录" tabindex="-1">删除</button>
            <div class="log-front">
              <a class="row" href="#${done?'result':'play'}/${run.id}">
                <div class="flexText"><small>${pad(time.getHours())}:${pad(time.getMinutes())} · ${esc(c.name)} · 第 ${ri+1} 轮</small>
                <b>${esc(run.title)}</b><small>已答 ${count(run)} / ${run.ids.length} 题 · ${grades(c,run)}</small></div>
                <span class="back">${done?'查看结果':'继续练习'}${icon('right',16)}</span>
              </a><button class="symbol more-log" aria-label="第 ${i+1} 条记录操作">•••</button>
            </div></div>`;
        }).join('')||'<p class="log-empty">当天没有练习记录</p>'}</section>
        ${matches.length?'<p class="log-tip">按最近作答日期归档，左滑记录可删除</p>':''}`;
      journal.querySelectorAll('.log-entry').forEach((row,i)=>wireRow(row,matches[i]));
    }
    $('#today').onclick=()=>{chosen=new Date();drawWheels();list();};
    drawWheels();list();
  }
  function wireRow(row,entry){
    const front=row.querySelector('.log-front'),del=row.querySelector('.log-delete');
    let drag,slid;
    function reveal(open){
      row.classList.toggle('revealed',open);
      del.tabIndex=open?0:-1;
      row.querySelector('.more-log').setAttribute('aria-expanded',String(open));
    }
    front.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,y:e.clientY};
      slid=false;
    };
    front.onpointermove=e=>{
      if(!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>10){drag=null;return;}
      if(Math.abs(dx)<12)return;
      slid=true;front.setPointerCapture(e.pointerId);
      if(Math.abs(dx)>=36)reveal(dx<0);
    };
    front.onpointerup=front.onpointercancel=()=>{drag=null;};
    front.ondragstart=e=>e.preventDefault();
    front.addEventListener('click',e=>{
      if(slid&&e.detail){e.preventDefault();e.stopPropagation();slid=false;}
      else if(e.target.closest('.more-log'))reveal(!row.classList.contains('revealed'));
      else if(row.classList.contains('revealed')){e.preventDefault();reveal(false);}
    },true);
    del.onclick=()=>{
      openPanel('删除这次练习？',`<p>${esc(entry.c.name)} · 第 ${entry.ri+1} 轮 · ${esc(entry.run.title)}</p>
        <p>整次练习的答案和进度都会移除，仪表盘和错题列表将随之更新。收藏保留。</p>
        <div class="confirm-actions"><button class="secondary" data-action="close">取消</button><button id="remove-run" class="primary">确认删除</button></div>`);
      $('#remove-run').onclick=()=>{Library.remove(entry);panel.close();render();};
    };
  }
  return {render,reset(){chosen=null;}};
})();
