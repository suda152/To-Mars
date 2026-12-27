const Explore=(()=>{
  const glyphs={
    menu:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.5 7.5l-2.7 6.3-6.3 2.7 2.7-6.3Z',
    focus:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m6-3h4',
    exit:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
    pen:'M15 5l4 4M4 20l1-5L17 3a2.8 2.8 0 0 1 4 4L9 19Zm10 0h7',
    calc:'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm2 5h8M8 12h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2m3.8 0h.2',
    ask:'M20 3H4a1 1 0 0 0-1 1v17l5-4h12a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1ZM10 8a2.1 2.1 0 1 1 3 2l-1 1m0 2h.01',
  };
  const glyph=id=>`<svg class="icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[id]}"/></svg>`;
  const toolButton=(id,label,extra='')=>`<button type="button" data-tool="${id}" class="symbol" aria-label="${label}" title="${label}" ${extra}>${glyph(id)}</button>`;
  const button=()=>toolButton('menu','探索工具','aria-haspopup="dialog" aria-controls="panel" aria-expanded="false"');
  const focusTools=(label='')=>`<span class="focus-meta">${esc(label)}${button()}${toolButton('exit','退出沉浸模式')}</span>`;
  const pen=()=>focusTools(byId.get(active.ids[active.index]).type)+toolButton('pen','批注','aria-pressed="false"');
  const focused=()=>document.body.classList.contains('focus-play');
  let writtenSession,autoFocused=false;
  function focus(value){
    autoFocused=false;
    document.body.classList.toggle('focus-play',value);
  }
  function menu(trigger){
    const items=[
      ['focus',focused()?'退出沉浸模式':'沉浸刷题模式',focused()?'恢复导航和练习进度':page==='play'?'隐藏导航和进度，只看题目':'直接进入沉浸练习'],
      ['calc','科学计算器','三角函数、对数与乘方'],
      ['ask','提问',page==='play'?'使用 API 或分享题图':'进入练习后可用'],
    ];
    if(page==='play'&&(Exams.live()||byId.get(active.ids[active.index])?.kind))items.pop();
    if(Exams.live()&&!active.exam.calculator)items.splice(1,1);
    openPopover(trigger,'探索工具',`<div class="tool-menu">${items.map(([id,label,note])=>
      `<button data-tool="${id}" ${id==='ask'&&page!=='play'?'disabled':''}>${glyph(id)}<span><b>${label}</b><small>${note}</small></span>${icon('right')}</button>`).join('')}</div>`);
  }

  let ink=null;
  function clearPen(){
    if(!ink)return;
    ink.parentElement.classList.remove('drawing');
    const control=ink.parentElement.querySelector('[data-tool="pen"]');
    if(control){
      control.setAttribute('aria-pressed','false');
      control.setAttribute('aria-label','批注');
      control.title='批注';
    }
    ink.remove();
    ink=null;
  }
  function annotate(control){
    if(ink){clearPen();return;}
    const paper=control.closest('.paper');
    const ns='http://www.w3.org/2000/svg';
    const layer=document.createElementNS(ns,'svg');
    layer.setAttribute('aria-hidden','true');
    layer.setAttribute('class','tool-ink');
    paper.appendChild(layer);
    paper.classList.add('drawing');
    ink=layer;
    control.setAttribute('aria-pressed','true');
    control.setAttribute('aria-label','退出批注并清除');
    control.title='退出批注并清除';
    toast('黑笔已开启，再点一次清除批注');
    let stroke;
    const rejectPalm=InkFeel.guard();
    layer.onpointerdown=e=>{
      if(rejectPalm(e))return;
      if(stroke?.touch&&e.pointerType==='pen'){
        stroke.writer.finish(true);
        stroke.lines.forEach(node=>node.remove());
        stroke=null;
      }
      if(e.button!==0||stroke)return;
      e.preventDefault();
      layer.setPointerCapture(e.pointerId);
      const lines=['halo','ink'].map(kind=>{
        const line=document.createElementNS(ns,'path');
        line.setAttribute('class',kind);
        layer.appendChild(line);
        return line;
      });
      stroke={id:e.pointerId,touch:e.pointerType==='touch',lines,writer:InkCurve.writer(lines,[],layer.getBoundingClientRect())};
      stroke.writer.draw(e);
    };
    layer.onpointermove=e=>{
      if(e.pointerType==='pen')rejectPalm(e);
      if(!stroke||stroke.id!==e.pointerId)return;
      stroke.writer.draw(e);
    };
    layer.onpointerup=layer.onpointercancel=layer.onlostpointercapture=e=>{
      if(!stroke||stroke.id!==e.pointerId)return;
      if(e.pointerType==='pen')rejectPalm(e);
      if(e.type==='pointerup')stroke.writer.draw(e);
      stroke.writer.finish();stroke=null;
    };
  }
  function reset(q){
    clearPen();
    if(page!=='play'){writtenSession=null;focus(false);return;}
    if(!q)return;
    // A manual exit lasts through the current stretch of written questions.
    // Only undo automatic focus when returning to a choice question.
    const session=q.kind?(active.writtenSeries||active.id):null;
    if(session&&session!==writtenSession&&!focused()){
      focus(true);autoFocused=true;
    }else if(!session&&autoFocused)focus(false);
    writtenSession=session;
  }
  function back(){
    if(closeNav())return true;
    if(ink)clearPen();
    else if(focused())focus(false);
    else return false;
    return true;
  }

  function theme(control,apply){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||!document.documentElement.animate)return apply();
    const {x,y,width,height}=control.getBoundingClientRect();
    const cx=x+width/2, cy=y+height/2;
    const radius=Math.ceil(Math.hypot(Math.max(cx,innerWidth-cx),Math.max(cy,innerHeight-cy)));
    const mask=r=>`circle(${r}px at ${cx}px ${cy}px)`;
    if(document.startViewTransition){
      const root=document.documentElement;
      root.style.setProperty('--tool-origin',mask(0));
      root.style.setProperty('--tool-extent',mask(radius));
      document.startViewTransition(apply);
      return;
    }
    // Older WebView releases have clip-path but no View Transitions.
    const disk=document.createElement('div');
    disk.className='tool-disk';
    disk.style.background=state.theme==='dark'?'#e5e5dc':'#090d17';
    document.body.appendChild(disk);
    const fade=disk.animate([{clipPath:mask(0)},{clipPath:mask(radius)}],{duration:265,easing:'ease-out',fill:'forwards'});
    fade.onfinish=()=>{
      apply();
      disk.animate([{opacity:1},{opacity:0}],{duration:130}).onfinish=()=>disk.remove();
    };
  }

  // Recursive descent keeps expressions separate from executable JavaScript.
  function evaluate(input,degrees,answer){
    if(!input.trim()||input.length>160)throw Error('请输入算式');
    const text=input.toLowerCase().replace(/\s/g,'').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
    let i=0;
    const take=s=>text.startsWith(s,i)&&(i+=s.length);
    function number(){
      const match=text.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/);
      if(match){i+=match[0].length;return Number(match[0]);}
      if(take('π')||take('pi'))return Math.PI;
      if(take('ans'))return answer;
      if(take('e'))return Math.E;
      const name=['sin','cos','tan','sqrt','√','log','ln','abs'].find(n=>take(n));
      if(!take('('))throw Error('请检查算式');
      let value=sum();
      if(!take(')'))throw Error('缺少右括号');
      if(!name)return value;
      if(name==='√'||name==='sqrt')return Math.sqrt(value);
      if(name==='ln')return Math.log(value);
      if(name==='log')return Math.log10(value);
      if(name==='abs')return Math.abs(value);
      if(degrees)value*=Math.PI/180;
      if(name==='tan'&&Math.abs(Math.cos(value))<1e-14)throw Error('正切无定义');
      const trig=Math[name](value);
      return Math.abs(trig)<1e-15?0:trig;
    }
    function power(){
      if(take('-'))return -power();
      if(take('+'))return power();
      let a=number();
      if(take('%'))a/=100;
      return take('^')?Math.pow(a,power()):a;
    }
    function product(){
      let a=power();
      while(i<text.length){
        if(take('/'))a/=power();
        else if(take('*')||/[a-zπ√(]/.test(text[i]))a*=power();
        else break;
      }
      return a;
    }
    function sum(){
      let a=product();
      while(i<text.length){
        if(take('+'))a+=product();
        else if(take('-'))a-=product();
        else break;
      }
      return a;
    }
    const value=sum();
    if(i!==text.length)throw Error('请检查算式');
    if(!Number.isFinite(value))throw Error('结果超出实数范围');
    return Number(value.toPrecision(14));
  }
  let answer=0, degrees=false, expression='';
  function calculator(){
    const keys=['sin','cos','tan','ln','log','√','^','π','e','Ans','(',')','%','⌫','AC','7','8','9','÷','×','4','5','6','−','+','1','2','3','0','.'];
    openPanel('科学计算器',`<form class="tool-calc">
      <input aria-label="算式" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="none" maxlength="160" placeholder="0">
      <output aria-live="polite"></output>
      <div class="calc-keys">${keys.map(value=>`<button type="button" ${value==='⌫'?'aria-label="退格"':value==='AC'?'aria-label="清空"':''}>${value}</button>`).join('')}</div>
      <div class="calc-final"><button class="secondary" type="button" title="切换角度与弧度"></button><button class="primary" aria-label="计算结果">=</button></div>
    </form>`);
    const form=panel.querySelector('.tool-calc');
    const input=form.querySelector('input'),output=form.querySelector('output'),angle=form.querySelector('.secondary');
    input.value=expression;
    let solved=false;
    function refresh(){
      expression=input.value;
      angle.textContent=degrees?'角度 DEG':'弧度 RAD';
      try{output.textContent='= '+evaluate(expression,degrees,answer);}
      catch{output.textContent='';}
    }
    input.oninput=()=>{solved=false;refresh();};
    angle.onclick=()=>{degrees=!degrees;refresh();};
    form.querySelector('.calc-keys').onclick=e=>{
      if(e.target.tagName!=='BUTTON')return;
      const value=e.target.textContent;
      let start=input.selectionStart,end=input.selectionEnd;
      let insert=['sin','cos','tan','log','ln','√'].includes(value)?value+'(':value;
      if(solved&&start===0&&end===expression.length&&'+−×÷^%'.includes(value))start=end;
      solved=false;
      if(value==='AC'){start=0;end=expression.length;insert='';}
      if(value==='⌫'){if(start===end)start=Math.max(0,start-1);insert='';}
      if(expression.length-end+start+insert.length>160)return;
      input.setRangeText(insert,start,end,'end');
      input.focus({preventScroll:true});
      refresh();
    };
    form.onsubmit=e=>{
      e.preventDefault();
      try{
        answer=evaluate(expression,degrees,answer);
        output.textContent=expression+' =';
        expression=input.value=String(answer);
        solved=true;
        input.focus({preventScroll:true});
        input.select();
      }catch(error){output.textContent=error.message;}
    };
    refresh();
  }

  async function webImage(card,button){
    // Render only the question and the math fonts already bundled with the app.
    try{
      const width=card.offsetWidth,height=card.offsetHeight;
      const scale=Math.min(2,4096/width,4096/height);
      const rules=[];
      for(const sheet of document.styleSheets){
        try{
          for(const rule of sheet.cssRules){
            if(/^(?:\.katex|@font-face|\.ask-card)/.test(rule.cssText)&&!(/url\(/.test(rule.cssText)&&!rule.cssText.includes('data:')))rules.push(rule.cssText);
          }
        }catch{ /* A file: page may restrict stylesheet reads. */ }
      }
      if(!rules.length)throw Error();
      const clone=card.cloneNode(true);
      clone.style.cssText=`width:${width}px;box-sizing:border-box;left:0`;
      const style=document.createElement('style');
      style.textContent=rules.join('\n');
      clone.prepend(style);
      const xml=new XMLSerializer().serializeToString(clone);
      const content=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
      const image=new Image();
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(content);
      await image.decode();
      if(!card.isConnected)return;
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      button.href=canvas.toDataURL();
      button.textContent='保存题图';
      button.hidden=false;
    }catch{button.hidden=true;}
  }
  function ask(){
    if(page!=='play'||!active||Exams.live()||byId.get(active.ids[active.index])?.kind)return;
    const native=!!(window.MarsAndroid&&window.MarsAndroid.ask);
    const q=byId.get(active.ids[active.index]);
    const choices=optionView(active,q).options.map(o=>`${o.label}. ${o.text}`);
    const text=[q.title,q.note,...choices].filter(Boolean).join('\n');
    panel.classList.add('ask-dialog');
    openPanel('题目提问',`<div class="ask-fit"><div class="ask-card">
      <strong>${rich(q.title)}</strong>${q.note?`<p>${esc(q.note)}</p>`:''}
      ${choices.map(o=>`<p>${rich(o)}</p>`).join('')}</div></div>
      <p class="ask-hint muted">${native?'仅分享以上题图，请在目标应用内确认发送。':'保存题图或复制题目后，前往 DeepSeek 粘贴提问。'}</p>
      <div class="ask-actions">${native?'<button class="primary">分享题图</button>':
        '<button class="secondary">复制题目</button><a class="secondary" download="To-Mars.png" hidden></a><a class="primary" href="https://chat.deepseek.com/" target="_blank" rel="noopener noreferrer">打开 DeepSeek</a>'}</div>
      <div class="api-actions"><small></small><button class="secondary" id="ask-config"></button>
      <button class="primary" id="ask-send">用 API 提问</button></div>
      <div id="ask-answer" role="status"></div>`);
    const askButton=$('#ask-send'),answer=$('#ask-answer');
    MarsAPI.connect(askButton,$('#ask-config'));
    let pending;
    askButton.onclick=async()=>{
      if(pending){pending.abort();return;}
      const controller=pending=new AbortController();
      let timeout=false;
      const timer=setTimeout(()=>{timeout=true;controller.abort();},120000);
      askButton.textContent='停止等待';
      answer.textContent='正在请求解析…';
      try{
        const reply=await MarsAPI.request('请用中文分步解答这道题，公式用单个美元符号包裹。\\n'+text,controller.signal);
        if(!controller.signal.aborted)answer.innerHTML=rich(reply);
      }catch(err){
        answer.textContent=timeout?'请求超时。':controller.signal.aborted?'已停止等待。':err instanceof TypeError?'连接失败，请检查网络或跨域设置。':err.message;
      }finally{
        clearTimeout(timer);pending=null;
        askButton.textContent='用 API 提问';
        if(panel.open&&answer.isConnected)answer.scrollIntoView({block:'nearest'});
      }
    };
    const fit=panel.querySelector('.ask-fit'),card=fit.firstElementChild;
    const send=panel.querySelector('.ask-actions button'),hint=panel.querySelector('.ask-hint');
    function fitQuestion(){
      if(!card.isConnected||!panel.open)return;
      fit.style.height='auto';
      card.style.transform='none';
      card.style.width='720px';
      // A long, indivisible equation may need more room than typical prose.
      if(card.scrollWidth>card.offsetWidth)card.style.width=card.scrollWidth+24+'px';
      const available=panel.clientHeight-(panel.scrollHeight-fit.offsetHeight);
      const scale=Math.min(1,fit.clientWidth/card.offsetWidth,Math.max(80,available-2)/card.offsetHeight);
      card.style.transform=`translateX(-50%) scale(${scale})`;
      fit.style.height=Math.ceil(scale*card.offsetHeight)+'px';
    }
    fitQuestion();
    if(document.fonts)document.fonts.ready.then(fitQuestion);
    window.addEventListener('resize',fitQuestion);
    panel.addEventListener('close',()=>{
      pending?.abort();
      window.removeEventListener('resize',fitQuestion);
      panel.classList.remove('ask-dialog');
    },{once:true});
    if(native){
      send.onclick=()=>{
        const v=window.visualViewport,r=card.getBoundingClientRect();
        const x=r.left-(v?v.offsetLeft:0),y=r.top-(v?v.offsetTop:0);
        const w=v?v.width:innerWidth,h=v?v.height:innerHeight;
        if(x<0||y<0||x+r.width>w||y+r.height>h){
          hint.textContent='请缩小页面，让完整题图出现在屏幕内。';
          return;
        }
        window.MarsAndroid.ask(x,y,r.width,r.height,w);
      };
    }else{
      const download=panel.querySelector('[download]');
      if(document.fonts)document.fonts.ready.then(()=>webImage(card,download));
      else webImage(card,download);
      send.onclick=async()=>{
        try{
          await navigator.clipboard.writeText(text);
          hint.textContent='题目已复制，请到 DeepSeek 粘贴。';
        }catch{
          const box=document.createElement('textarea');
          box.setAttribute('aria-label','手动复制题目');
          box.readOnly=true;
          box.value=text;
          hint.replaceChildren('请手动复制以下题目。',box);
          box.select();
        }
      };
    }
  }
  window.marsScreenshotDone=()=>{
    if(panel.open&&panel.classList.contains('ask-dialog'))panel.close();
  };

  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-tool]');
    if(!control||control.disabled)return;
    const id=control.dataset.tool;
    if(id==='menu')return menu(control);
    if(id==='pen')return annotate(control);
    // Reuse the open modal for panels launched from this menu. Calling
    // close() first would queue a late close event on the screenshot preview.
    if(panel.open&&id!=='ask'&&id!=='calc')panel.close();
    switch(id){
      case 'focus':
        clearPen();
        if(page!=='play')window.practiceNow();
        if(page==='play'||location.hash.startsWith('#play/'))focus(!focused());
        break;
      case 'exit':clearPen();focus(false);break;
      case 'calc':if(!Exams.live()||active.exam.calculator)calculator();break;
      case 'ask':ask();break;
    }
  });
  document.addEventListener('keydown',e=>{
    if(!$('dialog[open]')&&e.key==='Escape'&&back())e.preventDefault();
  });
  return {button,focusTools,pen,reset,back,theme,drawing:()=>!!ink};
})();
