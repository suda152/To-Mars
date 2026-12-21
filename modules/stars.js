// Cross-subject memory cards. Formula data and all image recognition stay on this device.
const Stars=(()=>{
  const bank=[
    ['德布罗意波长','量子力学 · 物质波', 'lambda 动量','\\lambda=\\frac{h}{p}'],
    ['光量子能量','量子力学 · 波粒二象性','普朗克 photon','E=h\\nu=\\hbar\\omega'],
    ['波函数归一化','量子力学 · 波函数','概率密度 归一条件','\\int_{\\mathbb R^3}|\\psi|^2\\,d^3r=1'],
    ['算符期望值','量子力学 · 归一态','平均值 期望','\\langle A\\rangle=\\langle\\psi|\\hat A|\\psi\\rangle'],
    ['动量算符','量子力学 · 位置表象','微分算符','\\hat{\\boldsymbol p}=-i\\hbar\\nabla'],
    ['含时薛定谔方程','量子力学 · 时间演化','哈密顿量 Schrodinger','i\\hbar\\frac{\\partial\\psi}{\\partial t}=\\hat H\\psi'],
    ['定态薛定谔方程','量子力学 · 能量本征态','本征值 Schrodinger','\\hat H\\psi_n=E_n\\psi_n'],
    ['正则对易关系','量子力学 · 坐标与动量','对易子','[\\hat x,\\hat p_x]=i\\hbar'],
    ['海森堡不确定关系','量子力学 · 标准差','测不准 原理 不确定性','\\Delta x\\,\\Delta p_x\\geq\\frac{\\hbar}{2}'],
    ['一维无限深势阱','量子力学 · 阱宽 L，n 从 1 起','能级 粒子箱','E_n=\\frac{n^2\\pi^2\\hbar^2}{2mL^2}'],
    ['一维谐振子能级','量子力学 · n 从 0 起','零点能 简谐振子','E_n=\\hbar\\omega\\left(n+\\frac12\\right)'],
    ['角动量对易关系','量子力学 · 轨道角动量','对易子','[\\hat L_x,\\hat L_y]=i\\hbar\\hat L_z'],
    ['角动量平方本征值','量子力学 · 球谐函数','轨道角动量','L^2=\\hbar^2 l(l+1)'],
    ['氢原子能级','量子力学 · 忽略精细结构','玻尔 氢光谱','E_n\\approx-\\frac{13.6}{n^2}\\,\\mathrm{eV}'],
    ['非简并一级能量修正','量子力学 · 定态微扰','微扰论','E_n^{(1)}=\\langle n^{(0)}|\\hat V|n^{(0)}\\rangle'],
    ['自旋分量','量子力学 · 自旋 1/2','泡利矩阵','\\hat S_i=\\frac{\\hbar}{2}\\sigma_i'],
    ['正弦乘正弦','积化和差','三角函数 sin sin','2\\sin x\\sin y=\\cos(x-y)-\\cos(x+y)'],
    ['余弦乘余弦','积化和差','三角函数 cos cos','2\\cos x\\cos y=\\cos(x-y)+\\cos(x+y)'],
    ['正弦乘余弦','积化和差','三角函数 sin cos','2\\sin x\\cos y=\\sin(x+y)+\\sin(x-y)'],
    ['余弦乘正弦','积化和差','三角函数 cos sin','2\\cos x\\sin y=\\sin(x+y)-\\sin(x-y)'],
    ['正弦之和','和差化积','三角函数 sin sin','\\sin x+\\sin y=2\\sin\\frac{x+y}{2}\\cos\\frac{x-y}{2}'],
    ['正弦之差','和差化积','三角函数 sin sin','\\sin x-\\sin y=2\\cos\\frac{x+y}{2}\\sin\\frac{x-y}{2}'],
    ['余弦之和','和差化积','三角函数 cos cos','\\cos x+\\cos y=2\\cos\\frac{x+y}{2}\\cos\\frac{x-y}{2}'],
    ['余弦之差','和差化积','三角函数 cos cos','\\cos x-\\cos y=-2\\sin\\frac{x+y}{2}\\sin\\frac{x-y}{2}'],
    ['高斯积分','数学 · a > 0','gauss 高斯函数 无穷 正态','\\int_{-\\infty}^{\\infty}e^{-ax^2}\\,dx=\\sqrt{\\frac{\\pi}{a}}'],
    ['半轴高斯积分','数学 · a > 0','gauss 正半轴','\\int_0^\\infty e^{-ax^2}\\,dx=\\frac12\\sqrt{\\frac{\\pi}{a}}'],
    ['高斯积分一阶矩','数学 · a > 0','gauss 正半轴','\\int_0^\\infty x e^{-ax^2}\\,dx=\\frac{1}{2a}'],
    ['高斯积分二阶矩','数学 · a > 0','gauss 二次矩','\\int_{-\\infty}^\\infty x^2 e^{-ax^2}\\,dx=\\frac{\\sqrt{\\pi}}{2a^{3/2}}'],
    ['含线性项的高斯积分','数学 · a > 0，b 为实数','gauss 配方法','\\int_{\\mathbb R}e^{-ax^2+bx}\\,dx=\\sqrt{\\frac{\\pi}{a}}e^{\\frac{b^2}{4a}}'],
    ["电场高斯定律", "真空 · SI", "麦克斯韦方程组 电荷密度", "\\nabla\\cdot\\mathbf E=\\frac{\\rho}{\\varepsilon_0}", "电动力学"],
    ["磁场高斯定律", "SI", "麦克斯韦方程组 无磁单极子", "\\nabla\\cdot\\mathbf B=0", "电动力学"],
    ["法拉第电磁感应定律", "SI", "麦克斯韦方程组 旋度", "\\nabla\\times\\mathbf E=-\\frac{\\partial\\mathbf B}{\\partial t}", "电动力学"],
    ["安培–麦克斯韦定律", "真空 · SI", "麦克斯韦方程组 位移电流", "\\nabla\\times\\mathbf B=\\mu_0\\mathbf J+\\frac{1}{c^2}\\frac{\\partial\\mathbf E}{\\partial t}", "电动力学"],
    ["电荷连续性方程", "局域电荷守恒", "电流密度", "\\frac{\\partial\\rho}{\\partial t}+\\nabla\\cdot\\mathbf J=0", "电动力学"],
    ["洛伦兹力", "点电荷 · SI", "带电粒子", "\\mathbf F=q(\\mathbf E+\\mathbf v\\times\\mathbf B)", "电动力学"],
    ["磁矢势", "SI", "矢量势 磁感应强度", "\\mathbf B=\\nabla\\times\\mathbf A", "电动力学"],
    ["电场与电磁势", "SI", "标势 矢势", "\\mathbf E=-\\nabla\\varphi-\\frac{\\partial\\mathbf A}{\\partial t}", "电动力学"],
    ["泊松方程", "真空静电场 · SI", "电势 拉普拉斯", "\\nabla^2\\varphi=-\\frac{\\rho}{\\varepsilon_0}", "电动力学"],
    ["坡印廷矢量", "真空 · SI", "能流密度 Poynting", "\\mathbf S=\\frac{\\mathbf E\\times\\mathbf B}{\\mu_0}", "电动力学"],
    ["电磁场能量密度", "真空 · SI", "场能", "u=\\frac{\\varepsilon_0 E^2}{2}+\\frac{B^2}{2\\mu_0}", "电动力学"],
    ["电场波动方程", "无源真空", "电磁波 光速", "\\nabla^2\\mathbf E=\\frac{1}{c^2}\\frac{\\partial^2\\mathbf E}{\\partial t^2}", "电动力学"],
  ].map(([name,note,tags,latex,subject=note.startsWith('量子力学 ·')?'量子力学':'数学'])=>({name,note,tags,latex,subject}));
  const key='to-mars:stars:v1';
  let mine=[], query='', active='', expanded=false, featured;
  // A batch is local to this visit. Filtering doesn't discard checked formulas.
  let batch=null;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(saved))mine=saved.filter(s=>s&&typeof s.name==='string'&&typeof s.latex==='string'&&typeof s.note==='string');
  }catch{}
  function category(card){
    return (typeof card.subject==='string'&&card.subject.trim())||
      bank.find(item=>item.latex===card.latex.trim())?.subject||'未分类';
  }
  function categories(){
    return [...new Set([...bank,...mine].map(category))];
  }
  function commit(list){
    try{localStorage.setItem(key,JSON.stringify(list));}
    catch{return false;}
    mine=list;
    return true;
  }
  function formula(value){
    return katex.renderToString(value,{trust:false,displayMode:true,maxExpand:300,maxSize:5,strict:'ignore',throwOnError:true});
  }
  function math(value){
    try{return formula(value);}
    catch{return esc(value);}
  }
  function feature(){
    const all=[...mine,...bank];
    if(!featured)featured=all[Math.floor(Math.random()*all.length)];
    return `<a class="stars-feature" href="#stars" aria-label="查看公式 · ${esc(featured.name)}">
      <div class="stars-equation">${math(featured.latex)}</div>
      <div class="stars-door"><h2>${esc(featured.name)}</h2>${icon('right',15)}</div>
      <small>${esc(featured.note)}</small>
    </a>`;
  }
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  function match(card){
    if(active&&category(card)!==active)return false;
    const hay=norm([category(card),card.name,card.note,card.tags,card.latex].join(' '));
    return query.trim().split(/\s+/).every(term=>{
      let pos=0;
      for(const ch of norm(term)){
        const at=hay.indexOf(ch,pos);
        if(at<0)return false;
        pos=at+ch.length;
      }
      return true;
    });
  }
  function render(){
    batch=null;
    const options=['',...categories()];
    if(!options.includes(active))active='';
    main.innerHTML=pageHead('公式',`<button class="primary" id="stars-new">${icon('pen',17)}新建卡片</button>`)+`
      <section class="stars" aria-label="记忆卡片">
        <label class="stars-search">${icon('search')}<input type="search" autocomplete="off" maxlength="80" placeholder="搜索卡片与内置公式，如 高斯积分" aria-label="搜索卡片与内置公式"></label>
        <div class="stars-subjects" role="group" aria-label="科目">
          ${options.map(name=>`<button aria-pressed="${active===name}">${esc(name||'全部')}</button>`).join('')}
        </div>
        <div class="stars-batch" hidden></div>
        <div class="stars-results"></div>
      </section>`;
    const input=main.querySelector('.stars-search input');
    const buttons=main.querySelectorAll('.stars-subjects button');
    buttons.forEach((button,i)=>button.onclick=()=>{
      active=options[i];
      if(active&&!mine.some(match))expanded=true;
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      results();
    });
    input.value=query;
    input.oninput=()=>{query=input.value;results();};
    main.querySelector('#stars-new').onclick=()=>editor();
    results();
  }
  function batchBar(choices){
    const bar=main.querySelector('.stars-batch');
    bar.hidden=!batch;
    if(!batch)return;
    const checked=choices.length>0&&choices.every(card=>batch.has(card));
    bar.innerHTML=`<button class="back" data-bulk="cancel">取消</button>
      <button class="secondary" data-bulk="all" ${choices.length?'':'disabled'}>${checked?'取消全选':query.trim()?'全选结果':'全选'}</button>
      <button class="primary" data-bulk="add" ${batch.size?'':'disabled'}>添加到我的公式 · ${batch.size}</button>`;
    bar.querySelector('[data-bulk=cancel]').onclick=()=>{batch=null;results();};
    bar.querySelector('[data-bulk=all]').onclick=()=>{
      choices.forEach(card=>checked?batch.delete(card):batch.add(card));
      updateChecks(choices);
    };
    bar.querySelector('[data-bulk=add]').onclick=()=>{
      const additions=[...batch].map(({name,latex,note,subject})=>({name,latex,note,subject}));
      if(!commit([...additions,...mine]))return toast('本地存储不可用或空间不足，未添加卡片');
      if(additions.some(card=>card.subject!==active))active='';
      query='';expanded=false;render();scrollToStart();
      toast('已添加 '+additions.length+' 张卡片');
    };
  }
  function updateChecks(choices){
    main.querySelectorAll('[data-select-card]').forEach(button=>{
      const selected=batch.has(bank[Number(button.dataset.selectCard)]);
      button.setAttribute('aria-pressed',String(selected));
      button.closest('article').classList.toggle('marked',selected);
    });
    batchBar(choices);
  }
  function results(){
    const el=main.querySelector('.stars-results');
    if(!el)return;
    const search=!!query.trim();
    const own=mine.filter(match), builtin=bank.filter(match);
    const existing=new Set(mine.map(card=>card.latex.trim()));
    const choices=builtin.filter(card=>!existing.has(card.latex.trim()));
    function control(card,personal){
      if(personal||!batch)return `<button class="symbol" data-star-index="${personal?mine.indexOf(card):bank.indexOf(card)}" data-personal="${personal}" aria-label="${personal?'编辑':'复制到我的公式'} · ${esc(card.name)}">${icon(personal?'pen':'notes',20)}</button>`;
      if(existing.has(card.latex.trim()))return '<small class="star-added">已添加</small>';
      return `<button class="symbol check-card" data-select-card="${bank.indexOf(card)}" aria-label="选择 · ${esc(card.name)}">${icon('check',18)}</button>`;
    }
    function list(cards,personal){
      return `<div class="box stars-grid">${cards.map(card=>`
        <article>
          <div class="stars-row"><h3>${esc(card.name)}</h3>
            ${control(card,personal)}
          </div>
          <div class="stars-equation">${math(card.latex)}</div>
          <small>${esc(card.note.startsWith(category(card)+' · ')?card.note:[category(card),card.note].filter(Boolean).join(' · '))}</small>
        </article>`).join('')}</div>`;
    }
    el.innerHTML=`${batch?'':`<div class="sectionTitle"><h2>我的卡片 <span class="total">${own.length}</span></h2>
        <button id="stars-toggle" aria-expanded="${search||expanded}" class="back" ${search?'hidden':''}>${expanded?'收起':'展开'}内置库 ${icon('layers')}</button></div>
      ${own.length?list(own,true):!search?`<div class="box stars-empty"><b>${active?"本科目还没有个人卡片":"第一张卡片，从一道公式开始"}</b><p>用 LaTeX 输入、拍照识别，或把内置公式复制到这里。</p></div>`:''}
      `}
      ${(expanded||search||batch)&&builtin.length?`<div class="sectionTitle"><h2>内置公式 <span class="total">${builtin.length}</span></h2>
        ${batch?'':'<button id="stars-select" class="secondary">多选添加</button>'}</div>${list(builtin,false)}`:''}
      ${(search||batch)&&(batch||!own.length)&&!builtin.length?'<p class="stars-empty">没有匹配的卡片，试试更短的关键词。</p>':''}`;
    if(batch){
      el.querySelectorAll('[data-select-card]').forEach(button=>{
        const card=bank[Number(button.dataset.selectCard)];
        button.closest('article').onclick=()=>{
          if(batch.has(card))batch.delete(card);
          else batch.add(card);
          updateChecks(choices);
        };
      });
      updateChecks(choices);
      return;
    }
    batchBar([]);
    el.querySelector('#stars-toggle').onclick=()=>{expanded=!expanded;results();};
    const select=el.querySelector('#stars-select');
    if(select)select.onclick=()=>{batch=new Set();results();scrollToStart();};
    el.querySelectorAll('[data-star-index]').forEach(btn=>{
      const personal=btn.dataset.personal==='true';
      btn.onclick=()=>editor((personal?mine:bank)[Number(btn.dataset.starIndex)]);
    });
  }
  // Convert unambiguous symbols only. OCR cannot reconstruct a two-dimensional formula layout.
  function toLatex(text){
    const symbols={'π':'pi','∞':'infty','∫':'int','∑':'sum','∂':'partial','α':'alpha','β':'beta',
      'γ':'gamma','ω':'omega','ψ':'psi','λ':'lambda','θ':'theta','ℏ':'hbar','×':'times',
      '÷':'div','±':'pm','≠':'ne','≤':'le','≥':'ge','≈':'approx','→':'to'};
    return text.replace(/([一-龥])\s+(?=[一-龥])/g,'$1')
      .replace(/[π∞∫∑∂αβγωψλθℏ×÷±≠≤≥≈→]/g,ch=>'\\'+symbols[ch]+' ')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,digits=>'^{' + digits.normalize('NFKC') + '}')
      .replace(/[₀₁₂₃₄₅₆₇₈₉]+/g,digits=>'_{' + digits.normalize('NFKC') + '}')
      .replace(/−/g,'-').replace(/[＝（）＋]/g,ch=>ch.normalize('NFKC'));
  }
  function editor(card){
    const editing=mine.includes(card);
    openPanel(editing?'编辑卡片':'新建卡片',`<form class="stars-form">
      <label>科目<input name="subject" list="star-subject-list" maxlength="40" placeholder="选择或输入科目"></label>
      <datalist id="star-subject-list">${categories().map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
      <label>名称<input name="titleText" maxlength="64" placeholder="如 归一化条件" required autofocus></label>
      <div class="stars-row"><b>LaTeX</b><div>
        <button type="button" data-capture="camera" class="back">拍照识别</button>
        <button type="button" data-capture="album" class="back">从相册选</button></div></div>
      <input hidden type="file" name="camera" accept="image/*" capture="environment">
      <input hidden type="file" name="album" accept="image/*">
      <textarea name="source" rows="3" maxlength="1200" spellcheck="false" placeholder="例如 E=mc^2，无需加美元符号" required aria-label="LaTeX 公式"></textarea>
      <small role="status">照片仅在本机识别。复杂公式请对照原图校正。</small>
      <img hidden class="stars-original" alt="原图">
      <div class="stars-equation" aria-label="预览"></div>
      <label>备注<input name="note" maxlength="200" placeholder="适用条件或记忆提示"></label>
      <div class="stars-row">${editing?'<button type="button" class="back stars-delete">删除</button>':'<span></span>'}<button class="primary">保存卡片</button></div>
    </form>`,'editor');
    const form=panel.querySelector('.stars-form'), fields=form.elements;
    const source=fields.source, status=form.querySelector('[role=status]'),preview=form.querySelector('.stars-equation');
    const image=form.querySelector('img'),submit=form.querySelector('.primary');
    const controller=new AbortController();
    panel.addEventListener('close',()=>{
      controller.abort();
      if(image.src)URL.revokeObjectURL(image.src);
      form.remove();
    },{once:true});
    fields.subject.value=card?category(card):active;
    fields.titleText.value=card?.name||'';
    source.value=card?.latex||'';
    fields.note.value=card?.note||'';
    function update(){
      const value=source.value.trim();
      try{
        preview.innerHTML=value?formula(value):'公式预览';
        submit.disabled=!value;
      }catch{
        submit.disabled=true;
        preview.textContent='无法预览，请检查 LaTeX 命令和括号。';
      }
    }
    source.oninput=update;
    update();
    const buttons=form.querySelectorAll('[data-capture]');
    buttons.forEach(btn=>{
      const input=fields[btn.dataset.capture];
      btn.onclick=()=>input.click();
      input.onchange=async()=>{
        const file=input.files[0];
        if(!file)return;
        input.value='';
        if(file.size>20*1024*1024){status.textContent='请选择 20 MB 以下的图片。';return;}
        if(image.src)URL.revokeObjectURL(image.src);
        image.src=URL.createObjectURL(file);
        image.hidden=false;
        if(!window.Worker||!window.WebAssembly||!window.DecompressionStream){
          status.textContent='此浏览器不支持离线识别，请更新浏览器或系统 WebView。';return;
        }
        buttons.forEach(b=>b.disabled=true);
        status.textContent='正在本机识别图片…';
        try{
          const text=await readLocalImage(file,controller.signal);
          if(controller.signal.aborted)return;
          if(!text){status.textContent='未识别到文字，请裁剪后重试。';return;}
          const next=(source.value+' '+toLatex(text)).trim();
          if(next.length>1200){status.textContent='内容过长，请裁剪图片，只保留一道公式。';return;}
          source.value=next;
          update();
          status.textContent='已追加识别文字，请对照原图校正符号、上下标和分式。';
        }catch{
          if(!controller.signal.aborted)status.textContent='识别失败，请换用清晰图片，或手动输入。';
        }finally{buttons.forEach(b=>b.disabled=false);}
      };
    });
    if(editing){
      const del=form.querySelector('.stars-delete');
      del.onclick=()=>{
        del.textContent='确认删除';
        del.onclick=()=>{
          if(!commit(mine.filter(s=>s!==card))){status.textContent='本地存储不可用，删除失败。';return;}
          if(featured===card)featured=null;
          panel.close();render();
        };
      };
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(submit.disabled)return;
      const entry={subject:fields.subject.value.trim()||'未分类',name:fields.titleText.value.trim(),latex:source.value.trim(),note:fields.note.value.trim()};
      if(!entry.name){status.textContent='请填写名称。';fields.titleText.focus();return;}
      const list=editing?mine.map(s=>s===card?entry:s):[entry,...mine];
      if(!commit(list)){status.textContent='本地存储不可用或空间不足，保存失败。';return;}
      if(editing&&featured===card)featured=entry;
      panel.close();
      if(active)active=entry.subject;
      query='';expanded=false;render();
      toast('已保存到我的公式');
    };
  }
  return {render,feature};
})();
