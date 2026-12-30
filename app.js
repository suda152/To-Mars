let subjects,sections,questions,byId,course,round;
const sectionQuestions = i => questions.filter(q=>q.section===sections[i]);
const $ = s => document.querySelector(s);
const main = $('main'), panel = $('#panel');
const android = document.body.classList.contains('android');
const navigation = android ? createTabletNavigation(main) : null;
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formulas = new Map();
function renderFormula(part,display,automatic=false){
  const key=(automatic?'auto':display?'block':'inline')+part;
  if(!formulas.has(key)){
    let html;
    try{
      html=katex.renderToString(part,{displayMode:display,throwOnError:true,trust:false,maxSize:10,maxExpand:500});
    }catch{
      if(automatic)return '';
      html='<span class="katex-error">'+esc(part)+'</span>';
    }
    if(formulas.size>=2000)formulas.delete(formulas.keys().next().value);
    formulas.set(key,'<span class="formula'+(display?' block-math':'')+'">'+html+'</span>');
  }
  return formulas.get(key);
}
function rich(text){
  const raw=String(text??'');
  const token=/(?<!\\)(\$\$?|\\\(|\\\[)/g;
  let out='',start=0,m;
  while((m=token.exec(raw))){
    const open=m[0],close=open==='\\('? '\\)':open==='\\['?'\\]':open;
    let end=raw.indexOf(close,token.lastIndex);
    while(end>0&&raw[end-1]==='\\')end=raw.indexOf(close,end+1);
    out+=MathText.render(raw.slice(start,m.index),renderFormula);
    if(end<0){
      const tail=raw.slice(token.lastIndex);
      const repaired=tail&&!/[\u3400-\u9fff\n]/.test(tail)&&renderFormula(tail,open==='$$'||open==='\\[',true);
      return out+'<span class="math-unclosed">'+(repaired||esc(raw.slice(m.index)))+'</span>';
    }
    const display=open==='$$'||open==='\\[',part=raw.slice(token.lastIndex,end);
    out+=renderFormula(part,display);
    start=token.lastIndex=end+close.length;
  }
  return out+MathText.render(raw.slice(start),renderFormula);
}

const source = q => esc(q.subject.name)+' · 第 '+q.no+' 题';
const paths = {
  filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  down:'m5 9 7 7 7-7',
  undo:'m8 5-5 5 5 5M3 10h11a6 6 0 0 1 6 6v3',
  redo:'m16 5 5 5-5 5M21 10H10a6 6 0 0 0-6 6v3',
  upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  bars:'M3 6h18M3 12h13M3 18h18',
  rail:'M3 4h18v16H3ZM9 4v16M6 8v.1M6 12v.1M6 16v.1',
  settings:'M10 2h4l.6 2.5 2 .9L19 4l2 3.5-2 2 .3 2.5 2.2 1.5-1.5 4-2.8-.3-2 1.6L14 22h-4l-1-3.2-2-1.6-2.8.3-1.5-4L5 12l.3-2.5-2-2L5.5 4 8 5.4l1.5-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  stars:'m4 16 6-11 10 4-5 10-11-3Zm6-11 5 14M6 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM22 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  home:'M3 10 12 3l9 7v10H3ZM9 20v-7h6v7',
  book:'M5 3h15v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 16a2 2 0 0 1 2-2h15M9 3v8l3-2 3 2V3',
  star:'m12 2 3.1 6.5 7 1-5.1 5 1.2 7L12 18l-6.2 3.5 1.2-7-5.1-5 7-1Z',
  history:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l3 2',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l6 6',
  moon:'M21 14A9.5 9.5 0 0 1 10 3 9.5 9.5 0 1 0 21 14Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  arrow:'M4 12h16m-7-7 7 7-7 7', right:'m9 5 7 7-7 7', left:'m15 5-7 7 7 7',
  shuffle:'M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2q2.5 0 4.5-3M14 9q2-3 4-3h3m-3-3 3 3-3 3',
  award:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 12l3 3 5-6',
  calendar:'M3 5h18v16H3ZM8 3v4m8-4v4M3 10h18M8 14h1m5 0h1m-7 3h1',
  pen:'m15 5 4 4m-15 7L17 3q1-1 2 0l2 2q1 1 0 2L8 20l-6 2Z M14 21h8',
  ball:'M6 15 17.5 3.5a2.12 2.12 0 0 1 3 3L9 18l-5 2 2-5Zm0 0 3 3M4 20l-1 1M10 7l4-4 2 2',
  fountain:'m3 21 3-12 8-3 4 4-3 8-12 3Zm0 0 7-7m2.5-1a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM13 5l3-3 6 6-3 3Z',
  pencil:'m3 21 1.5-6.5L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9.5 19.5 3 21Zm1.5-6.5 5 5M14 5l5 5M7 17l9.5-9.5',
  eraser:'m3 14 10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-9 9H7l-4-4a2 2 0 0 1 0-3Zm5-5 8 8M12 21h9',
  shapes:'m12 2 5 8H7l5-8ZM3 14h7v7H3Zm18.5 3.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  line:'M4 20 20 4',diagonalArrow:'M4 20 20 4M8 4h12v12',
  circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
  ellipse:'M22 12a10 6.5 0 1 1-20 0 10 6.5 0 1 1 20 0Z',
  rect:'M3 5h18v14H3Z',triangle:'M12 3 22 20H2Z',
  more:'M5 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0Zm7.7 0a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0Zm7.7 0a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0Z',
  notes:'M6 3h14v18H4V3Zm3 0v18m3-13h5m-5 4h4',
  target:'M20.5 9A9 9 0 1 1 15 3.5M17 12a5 5 0 1 1-5-5m0 5 5-5V4l3-2v3h3l-3 3h-4',
  flame:'M12 2c.5 5-6 6-6 12q-1-1-1-4C-1 26 24 26 20 11q-.5 3-2 3 1-7-6-12Zm0 11q-6 7 0 8 6-1 0-8Z',
  grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  close:'m5 5 14 14M5 19 19 5',check:'m4 12 5 5L20 6',
  layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2'
};
const icon = (name,size=18) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
let profile,warn=false,timer;
try { profile=Library.read(); }
catch {
  warn=true;
  profile={theme:'light',current:0,courses:[]};
}
// Existing practice logic works against the selected scope, never all courses.
const state={
  get theme(){return profile.theme;},set theme(value){profile.theme=value;},
  get favorites(){return course.favorites;},set favorites(value){course.favorites=value;},
  get days(){return round.days;},get latest(){return round.latest;},
  get runs(){return round.runs;},set runs(value){round.runs=value;}
};
function save(){
  try {localStorage.setItem(Library.key,JSON.stringify(profile));warn=false;return true;}
  catch {warn=true;toast('本地存储空间不足，进度仅在本页保留');return false;}
}
function toast(msg){
  $('#toast').textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(()=>$('#toast').textContent='',2200);
}
const day = (date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');

const correct=q=>Assessment.correct(q,state.latest[q.id]);
const wrong=()=>questions.filter(q=>Assessment.wrong(round,q));
const favorite = q => state.favorites.includes(q.id);
const completed=qs=>qs.filter(q=>state.latest[q.id]||q.kind&&Assessment.history(round,q).pending).length;
const count=Assessment.count;
let typeFilter='';
const matchesType=(q,k=typeFilter)=>!k||(k==='choice'?!q.kind:k==='written'?!!q.kind:q.kind===k);
const filteredPool=()=>questions.filter(q=>matchesType(q));
function typeOptions(pool=questions){
  return Object.entries({'':'全部题型',choice:'选择题',written:'大题',...Assessment.types}).map(([v,t])=>{
    const count=pool.filter(q=>matchesType(q,v)).length;
    return `<option value="${v}" data-count="${count} 题" ${typeFilter===v?'selected':''} ${count?'':'disabled'}>${t}</option>`;
  }).join('');
}
const percent = (a,b)=>b ? Math.round(100*a/b)+'%' : '0%';
const progress = (a,b)=>`<div class="track"><i style="width:${percent(a,b)}"></i></div>`;
const getSubject = s => questions.filter(q=>q.subject === s);
const nav = {home:['主页','home'],wrong:['错题','book'],favorites:['收藏','star'],stars:['公式','stars'],history:['学习记录','history']};
let page, arg, active, view, mode='topics';
function toggleNav(open){
  const button=$('#nav-toggle'), menu=$('#sections');
  const side=profile.navLayout==='side';
  document.body.classList.toggle('side-nav',side);
  const visible=side||open;
  button.setAttribute('aria-expanded',String(open));
  button.setAttribute('aria-label',open?'收起导航':'展开导航');
  button.innerHTML=icon(open?'close':'bars',23);
  menu.setAttribute('aria-hidden',String(!visible));
  menu.querySelectorAll('a').forEach(a=>a.tabIndex=visible?0:-1);
}
function closeNav(){
  if($('#nav-toggle')?.getAttribute('aria-expanded')!=='true')return false;
  if($('#sections').contains(document.activeElement))$('#nav-toggle').focus();
  toggleNav(false);
  return true;
}
document.addEventListener('click',e=>{
  if(e.target.closest('#nav-toggle')){
    if(!closeNav())toggleNav(true);
  }else closeNav();
});
document.addEventListener('focusin',e=>{
  if(!e.target.closest('#nav-toggle,#sections'))closeNav();
});
function header(){
  document.body.classList.toggle('hide-progress',profile.hideProgress===true);
  const dark = state.theme==='dark';
  document.documentElement.classList.toggle('dark',dark);
  $('meta[name="theme-color"]').content=dark?'#090d17':'#e5e5dc';
  if(!$('.top nav')) {
    $('.top').innerHTML = `<button id="nav-toggle" class="symbol" aria-controls="sections"></button>
    <nav id="sections" aria-label="主要功能">${Object.entries(nav).map(([id,[title,glyph]],i)=>`<a style="--i:${i}" href="#${id}">${icon(glyph,22)}${title}</a>`).join('')}</nav>
    <a class="brand" href="#home" title="返回主页"><img src="./assets/orbit.svg" alt=""><span>To Mars</span></a>
    <div class="tools">${Explore.button()}<button id="settings" class="symbol" data-action="settings" aria-label="设置" title="设置">${icon('settings',22)}</button></div>`;
    toggleNav(false);
  }
  const section=navigation ? navigation.section : nav[page]?page:'home';
  const selected=$(`nav a[href="#${section}"]`);
  const previous=$('nav a[aria-current]');
  if(previous!==selected){
    if(previous)previous.removeAttribute('aria-current');
    selected.setAttribute('aria-current','page');
  }
}
function dial(label,amount,base,caption,glyph){
  const fraction=base?amount/base:0;
  const ticks=Array.from({length:51},(_,i)=>
    `<path d="M110 11v${i%5===0?11:5}" transform="rotate(${i*5.4-135} 110 110)"/>`).join('');
  return `<div class="dial" data-fraction="${fraction}">
    <svg class="gauge" viewBox="0 0 220 220" aria-hidden="true" fill="none" stroke="currentColor">
      <g stroke-width="1.4" opacity=".54">${ticks}</g>
      <g transform="rotate(135 110 110)" stroke-width="6" stroke-linecap="round">
        <circle cx="110" cy="110" r="81" pathLength="400" stroke-dasharray="300 400" opacity=".16"/>
        <circle class="arc-progress" cx="110" cy="110" r="81" pathLength="400" stroke-dasharray="${300*fraction} 400"/>
        <path class="needle" d="M191 110h14" stroke-width="3" transform="rotate(${270*fraction} 110 110)"/>
        <circle class="pointer" cx="191" cy="110" r="4.7" transform="rotate(${270*fraction} 110 110)" fill="currentColor" stroke-width="0"/>
      </g>
    </svg>
    <div class="dial-face"><b>${label}</b><strong>${base?Math.round(100*fraction)+'<small>%</small>':'—'}</strong>
      <span>${caption}</span>${icon(glyph,20)}</div></div>`;
}
function dashboard({choices:total,hits,streak}){
  const done=completed(questions);
  const week=Array.from({length:7},(_,i)=>{
    const date=new Date();
    date.setDate(date.getDate()-6+i);
    return `<i class="${state.days[day(date)]?'studied':''}"></i>`;
  }).join('');
  return `<button class="dials" data-action="rounds" aria-label="查看历次仪表盘">
    ${dial('题库进度',done,questions.length,`${done} / ${questions.length} 题`,'book')}
    ${dial('正确率',hits,total,`答对 ${hits} 题`,'target')}
    <div class="dial streak"><div class="dial-face">${icon('flame',26)}
      <b>连续学习</b><strong>${streak}<small>天</small></strong>
      <span class="week" aria-label="近七天练习记录">${week}</span></div></div>
  </button>`;
}
const sectionHeading = title=>`<h1 class="section-heading"><span>${esc(title)}</span></h1>`;
function catalog(){
  const groups = mode==='topics' ? sections.map((name,i)=>[name,sectionQuestions(i)]) : subjects.map(s=>[s.name,getSubject(s)]);
  const pool=filteredPool();
  return `<div class="kind-controls"><button class="secondary" data-action="organize">${icon("pen",16)}编辑知识点</button><select aria-label="练习题型" id="kind-filter">${typeOptions()}</select><button class="secondary" data-action="exam">模拟考试</button></div>
    <div class="sectionTitle"><h2>练习题库<span class="total">共 ${pool.length} 题</span></h2><button class="back shuffle-all" data-action="random">${icon('shuffle',18)}随机练习</button><div class="tabs">${[['topics','grid','按知识点'],['sets','book','按顺序']].map(([id,g,t])=>`<button data-action="${id}" aria-pressed="${mode===id}">${icon(g,16)}${t}</button>`).join('')}</div></div>
    ${pool.length&&mode==='sets'?`<button class="sequence-start" data-action="sequence">从第 1 题开始 · 共 ${pool.length} 题 ${icon('arrow',18)}</button>`:''}
    <section class="catalog ${mode}">${pool.length?groups.map(([title,qs],i)=>{const items=qs.filter(q=>matchesType(q));return items.length?card(title,i,items):"";}).join(""):"当前范围没有此题型"}</section>`;
}
function refreshMotto(){
  const line=main.querySelector('.home-motto');
  if(!line)return;
  const text=profile.showMotto===true&&typeof profile.motto==='string'?profile.motto.trim():'';
  line.dataset.font=profile.mottoFont||'brush';
  line.textContent=text;
  line.hidden=!text;
}
function home(animate=false){
  document.title='To Mars · '+course.name;
  const data=Library.metric(round);
  const resume=state.runs.find(r=>count(r)<r.ids.length);
  main.innerHTML = `<section class="base">
    <div class="home-art">
    <canvas class="field" aria-hidden="true"></canvas>
    <div class="wrap">
    <div class="board-head">${sectionHeading(nav.home[0])}
    <div class="counts"><span>今日 <b>${data.today}</b> 题</span><span>本轮 <b>${data.total}</b> 题</span></div></div>
    <div class="dashboard">
      <div class="star-slot">${Stars.feature()}</div>
      <div class="instruments">${dashboard(data)}${questions.some(q=>q.kind)?`<small class="mixed-stat">${Assessment.describe(data)}</small>`:""}
        <button class="round-link" data-action="rounds">${esc(course.name)} · 第 ${course.rounds.length} 轮　历次数据 ${icon('right',14)}</button>
      </div>
    </div>
    </div>
    </div>
    <p class="home-motto" hidden></p>
    ${resume?`<a class="wrap resume" href="#play/${esc(resume.id)}">${icon('history',21)}<span>${esc(resume.title)}<small>已答 ${count(resume)} / ${resume.ids.length} 题</small></span><b>继续练习 ${icon('arrow')}</b></a>`:''}
    </section>
    <div class="wrap course-strip"><div class="course-list" aria-label="切换科目">
    ${profile.courses.map((c,i)=>`<button data-action="course" aria-haspopup="dialog" title="长按或右键管理科目" data-i="${i}" aria-pressed="${c===course}">${esc(c.name)}</button>`).join('')}
    <button class="add-course" data-action="import">＋ 导入科目</button></div>
    <button class="back" data-action="new-round">${icon('history',17)}新一轮</button></div>
    <div class="wrap library">${catalog()}</div>`;
  Choices.mount(main.querySelector('#kind-filter'));
  refreshMotto();
  drawField();
  const picked=main.querySelector('.course-list [aria-pressed=true]');
  picked.parentElement.scrollLeft=picked.offsetLeft-12;
  if(animate)animateDials();
}
function animateDials(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const gauges=Array.from(main.querySelectorAll('[data-fraction]'),el=>({
    el,arc:el.querySelector('.arc-progress'),hand:el.querySelectorAll('.needle,.pointer'),value:Number(el.dataset.fraction)
  }));
  const begin=performance.now();
  function frame(now){
    const t=Math.max(0,Math.min(1,(now-begin)/490));
    const p=1+(t-1)**2*(2.4*(t-1)+1.4);
    for(const {el,arc,hand,value} of gauges){
      if(!el.isConnected)return;
      const f=Math.min(1,value*p);
      arc.setAttribute('stroke-dasharray',300*f+' 400');
      hand.forEach(node=>node.setAttribute('transform',`rotate(${270*f} 110 110)`));
    }
    if(t<1)requestAnimationFrame(frame);
  }
  frame(begin);
}
function drawField(){
  Wallpaper.render(main.querySelector('.home-art'));
}
function card(title,i,qs){
  const done=completed(qs), topic=mode==='topics';
  return `<div class="chapter"><a data-section="${i}" href="#${topic?'topic':'subject'}/${i}">
    <div class="diagram">${topic?BankAI.diagram(course.bank.icons?.[i]):esc(subjects[i].code)}</div>
    <div class="details"><h3>${esc(title)}</h3>
    <div class="ratio">已练 ${done} / ${qs.length} 题 ${progress(done,qs.length)}</div></div></a>
    <button class="symbol shuffle-set" data-action="shuffle-set" data-i="${i}" aria-label="${esc(title)}随机练习" title="随机练习">${icon('shuffle',20)}</button></div>`;
}
// These two compact panels share the dialog's focus handling and Android back action.
let panelAnchor;
function clearAnchor(){
  if(!panelAnchor)return;
  panelAnchor.setAttribute('aria-expanded','false');
  panelAnchor=null;
  panel.classList.remove('anchored');
  for(const name of ['left','top','max-height','transform-origin'])panel.style.removeProperty(name);
}
function positionPanel(){
  if(!panelAnchor||!panel.open)return;
  const box=panelAnchor.getBoundingClientRect();
  if(!box.width||box.bottom<0||box.top>innerHeight){panel.close();return;}
  const gap=8,edge=10,cx=box.left+box.width/2,cy=box.top+box.height/2;
  const below=innerHeight-box.bottom-gap-edge,above=box.top-gap-edge;
  panel.style.removeProperty('max-height');
  const up=below<panel.offsetHeight&&above>below;
  panel.style.maxHeight=Math.max(0,up?above:below)+'px';
  const x=Math.max(edge,Math.min(cx-panel.offsetWidth/2,innerWidth-edge-panel.offsetWidth));
  const y=up?box.top-gap-panel.offsetHeight:box.bottom+gap;
  panel.style.left=x+'px';
  panel.style.top=y+'px';
  panel.style.transformOrigin=(cx-x)+'px '+(cy-y)+'px';
  const grid=panel.querySelector('.sheet'),current=grid?.querySelector('.current');
  if(current)grid.scrollTop=current.offsetTop-(grid.clientHeight-current.offsetHeight)/2;
}
function openPopover(trigger,title,body){
  openPanel(title,body);
  panelAnchor=trigger;
  trigger.setAttribute('aria-expanded','true');
  panel.classList.add('anchored');
  positionPanel();
}
window.addEventListener('resize',positionPanel);
panel.addEventListener('close',()=>{if(!panel.open)clearAnchor();});
panel.addEventListener('click',e=>{
  if(!panelAnchor||e.target!==panel)return;
  const r=panel.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
});
function openPanel(title,body,layout=''){
  clearAnchor();
  Choices.close();
  panel.dataset.layout=layout;
  panel.classList.toggle('task-drawer',!!layout);
  panel.innerHTML = `<div class="modalHead"><h2 id="panelTitle">${title}</h2><button class="symbol" data-action="close" aria-label="关闭">${icon('close')}</button></div>${body}`;
  if(!panel.open){
    if(layout)panel.show();
    else panel.showModal();
  }
  panel.scrollTop=0;
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.isComposing&&panel.open&&panel.dataset.layout&&!$('#settings-drawer').open){
    e.preventDefault();panel.close();
  }
});
let drawerOutside=false;
window.addEventListener('pointerdown',e=>{
  drawerOutside=panel.open&&panel.dataset.layout&&!$('#settings-drawer').open&&!panel.contains(e.target)&&!panel.querySelector('.choice-popup');
},true);
document.addEventListener('click',e=>{
  if(!panel.open||!panel.dataset.layout||$('#settings-drawer').open||panel.contains(e.target)||e.target.closest('#settings-drawer,.choice-popup'))return;
  if(drawerOutside)panel.close();
  drawerOutside=false;
  e.stopPropagation();
  e.preventDefault();
},true);
function shuffled(items){
  const list=[...items];
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
function randomPanel(scope=null,title=''){
  const n=scope?scope.length:questions.length;
  openPanel('随机抽题',`<form id="randomForm">${scope?`<p>${esc(title)}</p>`:`<label>选择作业<select name="scope" aria-label="选择作业"><option value="-1">全部作业</option>${subjects.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('')}</select></label>`}
  <label>抽题数量<input name="amount" type="number" min="1" max="${n}" required value="${scope?n:Math.min(5,n)}"></label>
  <p id="limit">可抽取 ${n} 题，不重复抽取</p><button class="primary">开始练习 ${icon('arrow')}</button></form>`);
  const form=$('#randomForm');
  if(!scope)Choices.mount(form.scope);
  const pool=()=>scope||(subjects[form.scope.value]?getSubject(subjects[form.scope.value]):questions);
  if(!scope)form.scope.onchange=()=>{
    const n=pool().length;
    form.amount.max=n; form.amount.value=Math.min(n,form.amount.value);
    $('#limit').textContent=`可抽取 ${n} 题，不重复抽取`;
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const list=shuffled(pool());
    start(list.slice(0,Number(form.amount.value)),scope?title+' · 随机练习':'随机抽题');
  };
}
function empty(text){
  return `<div class="empty">${icon(nav[page][1],48)}<p>${text}</p><a href="#home" class="primary">选择练习 ${icon('arrow')}</a></div>`;
}
function listRows(qs,withWrong=false){
  return qs.map(q=>{
    const h=Assessment.history(round,q),index=questions.indexOf(q);
    return `<div class="row">
    ${state.latest[q.id]&&!h.marked&&!h.pending&&!h.draft?`<span class="status ${correct(q)?'good':'bad'}" aria-label="${correct(q)?'答对':'答错'}">${icon(correct(q)?'check':'close',15)}</span>`:''}
    <button data-action="single" data-i="${questions.indexOf(q)}" class="flexText">
      <small>${source(q)} · ${esc(q.topic)} · ${q.type} · ${q.points||1} 分 · ${h.pending?'待评':h.draft?'草稿':h.marked?'已会':state.latest[q.id]?(correct(q)?'已答对':'待复习'):'未答'}</small><span class="questionText">${rich(q.title)}</span>
    </button><button class="symbol" data-action="shuffle-related" data-i="${questions.indexOf(q)}" title="同知识点随机练习" aria-label="${esc(q.section)}第 ${q.no} 题同知识点随机练习">${icon('shuffle',20)}</button>${star(q)}</div>${withWrong?`<div class="wrong-tools"><span>共答 ${h.total} 次 · 错 ${h.errors} 次${h.pending?" · 待评 "+h.pending+" 次":""}${h.reason?' · '+esc(h.reason):''}</span>
      <button data-action="reason" data-i="${index}">${icon("pen",15)}错因</button>${h.marked?`<button data-action="restore-wrong" data-i="${index}">恢复错题</button>`:`<button data-action="known" data-i="${index}">${icon("check",17)}已会</button>`}</div>`:''}`;
  }).join('');
}
const back = `<a class="back" href="#home">${icon('left',16)}主页</a>`;
function pageHead(title,action=''){
  if(nav[page])return `<div class="board-head">${sectionHeading(title)}${action}</div>`;
  return back+`<div class="sectionTitle sub"><h2>${esc(title)}</h2>${action}</div>`;
}
function practiceButtons(qs){
  return `<div class="practice-actions"><button class="secondary" data-action="shuffle-list">${icon('shuffle')}随机练习</button><button class="primary" data-action="all">全部练习 · ${qs.length} 题</button></div>`;
}
function library(){
  const s = page==='subject'? subjects[arg] : null;
  const qs=(s?getSubject(s):sectionQuestions(arg)).filter(q=>matchesType(q));
  if(!qs.length) return go('home');
  const title=s?s.name:sections[arg];
  mode=s?'sets':'topics';
  view={qs,title};
  main.innerHTML=pageHead(title,practiceButtons(qs))+
    `<section class="box rows">${listRows(qs)}</section>`;
}
const reviewFilters=new Map();
Organizer.bind(main);
function review(){
  const wrongOnly=page==='wrong';
  const archived=wrongOnly?questions.filter(q=>Assessment.history(round,q).marked):[];
  const key=page+'/'+profile.current;
  const filter=reviewFilters.get(key)||{bySet:false,index:-1};
  reviewFilters.set(key,filter);
  if(!archived.length)filter.archived=false;
  const all=wrongOnly?(filter.archived?archived:wrong()):questions.filter(favorite);
  const reasons=new Map();
  if(wrongOnly)for(const q of all){
    const reason=Assessment.history(round,q).reason;
    if(reason)reasons.set(reason,(reasons.get(reason)||0)+1);
  }
  if(!reasons.has(filter.reason))filter.reason='';
  const groups=Library.reviewGroups(all.filter(q=>!filter.reason||Assessment.history(round,q).reason===filter.reason),filter.bySet);
  const selected=groups.find(g=>g.index===filter.index);
  if(!selected)filter.index=-1;
  const visible=selected?[selected]:groups;
  const qs=visible.flatMap(g=>g.items);
  const title=nav[page][0];
  view={qs,title:selected?title+' · '+selected.label:title};
  main.innerHTML=pageHead(title,qs.length?practiceButtons(qs):'')+`
    <div class="course-strip"><div class="course-list" aria-label="切换科目">
      ${profile.courses.map((c,i)=>`<button data-action="course" aria-haspopup="dialog" title="长按或右键管理科目" data-i="${i}" aria-pressed="${c===course}">${esc(c.name)} <small>${Library.reviewCount(c,wrongOnly)}</small></button>`).join('')}
    </div>${wrongOnly?`<small>第 ${course.rounds.length} 轮</small>`:''}</div>
    ${archived.length?`<button id="wrong-archive" class="back">${filter.archived?'返回待复习':'查看已会 · '+archived.length}</button>`:''}
    ${all.length?`<div class="review-filters">
      <div class="tabs">
        <button data-group="topics" aria-pressed="${!filter.bySet}">${icon('grid',16)}按知识点</button>
        <button data-group="sets" aria-pressed="${filter.bySet}">${icon('book',16)}按顺序</button>
      </div>
      ${reasons.size?`<select id="reason-filter" aria-label="错因筛选"><option value="" data-count="${all.length} 题">全部错因</option>${Array.from(reasons,([v,n])=>`<option value="${esc(v)}" data-count="${n} 题" ${filter.reason===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`:''}
      <select id="group-filter" aria-label="筛选${filter.bySet?'作业':'知识点'}">
        <option value="-1">全部${filter.bySet?'作业':'知识点'} · ${groups.reduce((n,g)=>n+g.items.length,0)} 题</option>
        ${groups.map(g=>`<option value="${g.index}" ${g===selected?'selected':''}>${esc(g.label)} · ${g.items.length} 题</option>`).join('')}
      </select>
      ${filter.reason||selected?'<button class="back reset-review">清除筛选</button>':''}
    </div>
    ${visible.map(g=>`<section class="review-group"><h2>${esc(g.label)} <small>${g.items.length} 题</small></h2>
      <div class="box rows">${listRows(g.items,wrongOnly)}</div></section>`).join('')}`:
    `<section class="box rows">${empty(wrongOnly?'本科目本轮还没有错题。':'本科目还没有收藏，点击题目旁的星星即可收藏。')}</section>`}`;
  const picked=main.querySelector('.course-list [aria-pressed=true]');
  picked.parentElement.scrollLeft=picked.offsetLeft-12;
  if(archived.length)main.querySelector('#wrong-archive').onclick=()=>{filter.archived=!filter.archived;filter.index=-1;filter.reason='';review();};
  if(!all.length)return;
  main.querySelectorAll('[data-group]').forEach(btn=>btn.onclick=()=>{
    const bySet=btn.dataset.group==='sets';
    if(filter.bySet===bySet)return;
    filter.bySet=bySet;filter.index=-1;review();
  });
  if(reasons.size)main.querySelector('#reason-filter').onchange=e=>{filter.reason=e.target.value;filter.index=-1;review();};
  main.querySelector('.reset-review')?.addEventListener('click',()=>{
    filter.reason='';filter.index=-1;review();
    main.querySelector('.choice-trigger')?.focus({preventScroll:true});
  });
  main.querySelector('#group-filter').onchange=e=>{
    filter.index=Number(e.target.value);review();
  };
  main.querySelectorAll('.review-filters select').forEach(Choices.mount);
}
function go(route,replace=false){
  if(location.hash==='#'+route) render();
  else if(replace)location.replace('#'+route);
  else location.hash=route;
}
const score=run=>Assessment.stats([run],byId).hits;
const optionLetter=i=>String.fromCharCode(65+i);
// Keep picks, scores and history in the bank's original lettering.
function optionView(run,q){
  const original=q.options.map((_,i)=>optionLetter(i)).join('');
  const saved=run.optionOrders?.[q.id];
  const order=typeof saved==='string'&&[...saved].sort().join('')===original?saved:original;
  const options=[...order].map((letter,i)=>{
    const index=letter.charCodeAt(0)-65;
    return {index,letter,label:optionLetter(i),text:q.options[index]};
  });
  const display=value=>value==='—'?value:options.filter(o=>value.includes(o.letter)).map(o=>o.label).join('');
  const key=order===original?'':'原题选项对照：'+options.map(o=>o.label+' 对应原 '+o.letter).join('，');
  return {options,display,key};
}
function start(qs,title,extra={}){
  if(!qs.length||Exams.live()) return;
  if(panel.open) panel.close();
  const run={...extra,id:Assessment.uuid(),time:Date.now(),ids:qs.map(q=>q.id),title,times:{},answers:{},index:0,picks:{}};
  if(profile.shuffleOptions===true){
    run.optionOrders=Object.fromEntries(qs.filter(q=>!q.kind).map(q=>{
      const letters=q.options.map((_,i)=>optionLetter(i));
      const order=shuffled(letters);
      if(order.every((v,i)=>v===letters[i]))order.push(order.shift());
      return [q.id,order.join('')];
    }));
  }
  // New practice always counts toward the latest round, including retries from the log.
  const latest=course.rounds[course.rounds.length-1];
  if(qs.some(q=>q.kind))Manuscripts.identify(course,latest,run);
  latest.runs.unshift(run);
  if(!save()&&(run.paperKey||run.exam)){latest.runs.shift();return toast('无法保存本次练习，请释放本机空间');}
  Logbook.reset();go('play/'+run.id,!!extra.writtenSeries&&page==='play');
}
function star(q){
  return `<button class="symbol fav" aria-label="${favorite(q)?'取消收藏':'收藏题目'}" aria-pressed="${favorite(q)}" data-action="star" data-i="${questions.indexOf(q)}">${icon('star',22)}</button>`;
}
function stagesFor(total){
  const labels=['发射','巡航','入轨','着陆'];
  const n=Math.floor(total/labels.length), extra=total%labels.length;
  return labels.map((label,i)=>{
    const start=i*n+Math.min(i,extra);
    return {label,start,end:start+n+(i<extra?1:0)};
  });
}
function sheetButton(run,id,i,number,current){
  const outcome=run&&!Exams.live()&&Assessment.outcome(run,byId.get(id));
  const status=outcome||(run?.picks?.[id]||run?.written?.[id]?.filled?'draft':'');
  const label=({good:'答对',bad:'答错',pending:'待评',draft:'已写'})[status]||'未答';
  return `<button data-action="jump" data-i="${i}" aria-label="第 ${esc(number)} 题，${label}" ${current?'aria-current="step"':''} class="${status} ${current?'current':''}">${esc(number)}</button>`;
}
function answerSheet(){
  const buttons=active.ids.map((id,i)=>sheetButton(active,id,i,i+1,page==='play'&&active.index===i));
  return `<div class="sheet">${buttons.join('')}</div>`;
}
// The rocket follows the quadratic arc in the chart's 400 × 100 coordinate space.
function flightPosition(stages,index){
  const i=stages.findIndex(stage=>index<stage.end);
  const {start,end}=stages[i];
  const center=(i+.5)/4;
  if(end-start===1)return center;
  // Leave space for the nose and exhaust beside the two planets.
  const left=Math.max(.085,center-.075), right=Math.min(.915,center+.075);
  return left+(right-left)*(index-start)/(end-start-1);
}
function flightPoint(t){
  return {left:t*100+'%',top:(76-216*t*(1-t))+'%'};
}
function flightCard(){
  const stages=stagesFor(active.ids.length);
  const current=stages.find(s=>active.index<s.end);
  const t=flightPosition(stages,active.index), point=flightPoint(t);
  const stops=stages.map((s,i)=>{
    const empty=s.start===s.end;
    const range=empty?'—':s.start+1===s.end?s.end:`${s.start+1}–${s.end}`;
    const complete=!empty&&active.ids.slice(s.start,s.end).every(id=>Assessment.submitted(active,id));
    const label=s.label+' '+range+(complete?'，已完成':'');
    return `<button class="stop" data-action="jump" data-i="${s.start}" aria-label="${label}" title="${label}" ${empty?'disabled':''} ${current===s?'aria-current="step"':''}>
      <i class="waypoint${complete?' complete':''}" style="top:${flightPoint((i+.5)/4).top}"></i></button>`;
  }).join('');
  return `<aside class="box flight" aria-label="答题卡">
    <div class="route">
      <div class="sky">
        <svg aria-hidden="true" class="arc" viewBox="0 0 400 100" preserveAspectRatio="none" fill="none">
          <path d="M0 76Q200 -32 400 76" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 5"/>
          <path d="M0 76Q200 -32 400 76" stroke="#96dcff" stroke-width="2.5" pathLength="1" stroke-dasharray="${t} 1"/>
        </svg>
        <svg aria-hidden="true" class="earth" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#77baff"/></svg>
        <svg aria-hidden="true" class="mars" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#ff926e"/></svg>
        <div class="stops">${stops}</div>
        <div aria-hidden="true" class="craft" style="left:${point.left};top:${point.top}">
          <svg viewBox="0 0 52 36" style="transform:rotate(${(t-.5)*64}deg)">
            <path d="M3 18L16 14V22Z" fill="#ffac72"/>
            <path d="M12 4L49 18L12 32L20 18Z" fill="#fff"/>
          </svg>
        </div>
      </div>

    </div>
    <div class="numbers"><div class="flight-title"><h3>答题卡</h3><small>${Exams.live()?'已写 '+active.ids.filter(id=>active.picks[id]||active.written?.[id]?.filled).length:'已答 '+count(active)} / ${active.ids.length}</small></div>
      ${answerSheet()}
      <small>${Exams.live()?'':`<span class="legend good">答对</span><span class="legend bad">答错</span>`}<span class="sheet-hint" hidden>上下滑动选题</span></small>
      ${count(active)===active.ids.length&&active.index<active.ids.length-1?'<button class="secondary" data-action="finish">查看结果</button>':''}
    </div></aside>`;
}
function animateQuestion(from){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!main.animate)return;
  const stages=stagesFor(active.ids.length);
  const a=flightPosition(stages,from), b=flightPosition(stages,active.index);
  const craft=main.querySelector('.craft');
  if(!craft||!main.querySelector('.paper'))return;
  const timing={duration:320,easing:'cubic-bezier(.25,.72,.24,1)'};
  craft.animate(Array.from({length:17},(_,i)=>flightPoint(a+(b-a)*i/16)),timing);
  craft.firstElementChild.animate([{transform:`rotate(${(a-.5)*64}deg)`},{transform:`rotate(${(b-.5)*64}deg)`}],timing);
  main.querySelector('.paper').animate([{transform:`translateX(${a<b?100:-100}%)`,opacity:.64},{transform:'none',opacity:1}],{...timing,duration:245});
}
function play(from){
  const {index,ids,answers,picks} = active;
  const q=byId.get(ids[index]);
  Explore.reset(q);
  if(q.kind){Written.play(q,undefined,from);return;}
  const submitted=answers[q.id], chosen=submitted||picks[q.id]||'', ok=submitted===q.answer;
  const view=optionView(active,q);
  const last=index===ids.length-1;
  const finished=count(active)===ids.length;
  main.innerHTML=pageHead(active.title,`<span class="muted">${Exams.live()?"考试中":"已答 "+count(active)+" / "+ids.length+" 题"}</span>`)+
  `<div class="quiz"><section class="box paper">
  <div class="meta"><b>${index+1} / ${ids.length}</b> ${q.type} · ${source(q)}${Explore.pen()}${star(q)}</div>
  <h3>${rich(q.title)}</h3>${BankFigures.html(q,true)}
  ${q.note?`<p class="note">${esc(q.note)}</p>`:''}
  ${!submitted&&q.answer.length>1?'<div class="multi-hint">再次点已选项即提交<button data-action="clear-picks">清空重选</button></div>':''}
  <div class="options">${view.options.map(({index:i,letter:l,label,text:o})=>{
    const selected=chosen.includes(l);
    const mark=submitted?(q.answer.includes(l)?'good':selected?'bad':''):selected?'chosen':'';
    return `<button class="option ${mark}" aria-pressed="${selected}" data-action="pick" data-i="${i}" ${submitted?'disabled':''}><b>${label}</b><span class="questionText">${rich(o)}</span>${submitted&&mark?icon(mark==='good'?'check':'close'):''}</button>`;
  }).join('')}</div>
  ${submitted?`<section class="explain ${ok?'good':'bad'}"><b>${ok?'回答正确':'回答错误'}　正确答案 ${view.display(q.answer)}　你的答案 ${view.display(submitted)}</b>${view.key?`<p><small>${esc(view.key)}</small></p>`:''}<p>${rich(q.explain)}</p><small>${esc(q.topic)}${q.page?` · 原卷第 ${q.page} 页`:''}</small></section>`:''}
  <div class="foot"><button data-action="prev" class="secondary" ${index===0?'disabled':''}>${icon('left',16)}上一题</button>
  ${ids.length>1?'<span class="swipe-tip">左右滑动换题</span>':''}
  ${Exams.live()?`<button class="primary" data-action="jump" data-i="${index+1}" ${last?'disabled':''}>下一题</button>`:submitted?`<button class="primary" data-action="next">${last?(finished?'查看结果':'继续未答题'):'下一题'}${icon('arrow')}</button>`:`<button class="primary" data-action="submit" ${chosen?'':'disabled'}>提交答案</button>`}</div></section>
  ${flightCard()}</div>`;
  syncAnswerSheet();
  if(Exams.live())Exams.decorate();
}
function syncAnswerSheet(){
  const sheet=main.querySelector('.numbers .sheet');
  if(!sheet)return;
  const current=sheet.querySelector('.current');
  main.querySelector('.sheet-hint').hidden=sheet.scrollHeight<=sheet.clientHeight;
  // Scroll only the number grid, never the page containing the question.
  sheet.scrollTop=current.offsetTop-(sheet.clientHeight-current.offsetHeight)/2;
}
window.addEventListener('resize',syncAnswerSheet);
function select(i){
  const q=byId.get(active.ids[active.index]);
  if(Exams.live()&&Date.now()>=active.exam.deadline)return Exams.finish();
  if(q.kind||active.answers[q.id]||!q.options[i])return;
  const l=String.fromCharCode(65+i), old=active.picks[q.id]||'';
  if(old.includes(l)&&!Exams.live())return submit();
  active.picks[q.id]=old.includes(l)?old.replace(l,""):q.answer.length===1?l:[...old,l].sort().join('');
  save();
  // Keep the controls in place so selection feedback, focus and scroll survive.
  main.querySelectorAll('.option').forEach(btn=>{
    const selected=active.picks[q.id].includes(optionLetter(+btn.dataset.i));
    btn.classList.toggle('chosen',selected);
    btn.setAttribute('aria-pressed',String(selected));
  });
  if(Exams.live()){
    main.querySelector('.flight').outerHTML=flightCard();syncAnswerSheet();return;
  }
  $('[data-action="submit"]').disabled=!active.picks[q.id];
}
function submit(){
  const id=active.ids[active.index], picked=active.picks[id];
  if(Exams.live()||byId.get(id).kind||active.answers[id]||!picked)return;
  active.answers[id]=picked;
  state.latest[id]=picked;
  state.days[day()]=(state.days[day()]||0)+1;
  active.time=Date.now();
  if(!active.times)active.times={};
  active.times[id]=active.time;
  Logbook.reset();
  state.runs=[active,...state.runs.filter(r=>r!==active)];
  save();play();
  if(profile.autoNext===true&&picked===byId.get(id).answer&&active.index<active.ids.length-1){
    const feedback=main.querySelector('.explain');
    setTimeout(()=>{
      if(feedback?.isConnected&&profile.autoNext&&page==='play'&&!document.hidden&&!document.querySelector('dialog[open]'))advance();
    },650);
  }
}
function result(){
  const run=active,data=Assessment.stats([run],byId,true);
  const mixed=run.ids.filter(id=>byId.get(id).kind);
  main.innerHTML=pageHead(run.title)+`<div class="box summary">
    ${icon('award',54)}<h2>${data.pending?'已交卷 · 待评 '+data.pending+' 题':'练习完成'}</h2>
    <p>${mixed.length?Assessment.describe(data):'答对 '+data.hits+' / '+data.choices+' 题　正确率 '+percent(data.hits,data.choices)}</p>
    ${run.exam?`<h3>${Exams.score(run,byId)}</h3><button id="print-exam" class="secondary">打印批改试卷 / 保存 PDF</button>`:''}
    ${answerSheet()}<small>点击题号查看答案与解析</small>
    ${mixed.map(()=>'<div class="written-report"></div>').join('')}
    <div class="actions"><a href="#home" class="secondary">回到主页</a><button class="primary" data-action="retry">${run.part?'再练本问':run.ids.some(id=>Assessment.outcome(run,byId.get(id))==='bad')?'重练错题':'再练一次'}${icon('arrow')}</button></div></div>`;
  if(run.exam)main.querySelector('#print-exam').onclick=()=>Exams.print().catch(()=>toast('试卷读取失败'));
  main.querySelectorAll('.written-report').forEach((root,i)=>Written.report(root,run,byId.get(mixed[i])).catch(()=>root.textContent='原稿读取失败'));
}
function jump(i){
  if(Exams.live()&&active.exam.sealing)return;
  if(i<0||i>=active.ids.length)return;
  Written.flush();
  const from=active.index;
  if(page==='play'&&from===i)return;
  active.index=i;save();
  if(page!=='play')go('play/'+active.id);
  else {play(from);scrollToStart();animateQuestion(from);}
}
function scrollToStart(){
  if(navigation)navigation.scrollToStart();
  else window.scrollTo(0,0);
}
function render(){
  Written.flush();
  document.querySelector('#print-paper')?.remove();
  if(panel.open)panel.close();
  [page,arg]=location.hash.slice(1).split('/');
  page = page || 'home';
  Explore.reset();
  const exam=Exams.current();
  if(exam&&(page!=='play'||arg!==exam.run.id)){location.replace('#play/'+exam.run.id);return;}
  active=Library.resolve(page,arg);
  if(Exams.guard(exam))return;
  if(navigation)navigation.begin(page,Object.keys(nav),page==='play'&&Written.sameSeries(active));
  main.classList.toggle('home-screen',page==='home');
  header();
  document.title='To Mars · '+(page==='home'?course.name:nav[page]?nav[page][0]:'练习');
  $('footer').textContent=warn?'存储不可用，进度仅在本页保留':android?'学习记录保存在本机':'学习记录保存在当前浏览器';
  if(!profile.courses.length&&['home','wrong','favorites'].includes(page)){
    const empty='<section class="box empty">'+icon('book',42)+'<h2>导入第一份题库</h2><p>选择 Word、PDF 或 JSON 文件，也可以粘贴题目。</p><button class="primary" style="margin-inline:auto" data-action="import">＋ 导入科目</button><p class="home-motto" hidden></p></section>';
    const heading=sectionHeading(nav[page][0]);
    main.innerHTML=page==='home'?`<div class="home-art"><canvas class="field" aria-hidden="true"></canvas><div class="wrap">${heading}${empty}</div></div>`:heading+empty;
    if(page==='home')drawField();
    refreshMotto();
  }else if(page==='home')home();
  else if(page==='subject'||page==='topic')library();
  else if(page==='wrong'||page==='favorites')review();
  else if(page==='history')Logbook.render();
  else if(page==='stars')Stars.render();
  else if(page==='play'&&active)play();
  else if(page==='result'&&active&&count(active)===active.ids.length)result();
  else go('home');
  const heading=main.querySelector('.section-heading');
  if(heading)heading.classList.add('arrive');
  if(navigation)navigation.finish();
  else scrollToStart();
}
// Only a deliberate horizontal drag changes questions. Keep taps and native scrolling intact.
let swipe, suppressClick=false;
main.addEventListener('pointerdown',e=>{
  swipe=null;
  suppressClick=false;
  if(page!=='play'||Explore.drawing()||e.target.closest('[data-tool]')||!e.isPrimary||e.button!==0||e.clientX<22||innerWidth-e.clientX<22)return;
  const surface=e.target.closest('.paper,.route,.numbers');
  if(!surface||e.target.closest(".work,.exam-bar")||e.target.closest('.numbers .sheet,.foot,.fav,[data-action="finish"]'))return;
  const formula=e.target.closest('.formula');
  if(formula&&formula.scrollWidth>formula.clientWidth+1)return;
  swipe={surface,x:e.clientX,y:e.clientY,id:e.pointerId};
});
main.addEventListener('pointermove',e=>{
  if(!swipe||swipe.id!==e.pointerId)return;
  const dx=Math.abs(e.clientX-swipe.x),dy=Math.abs(e.clientY-swipe.y);
  if(dy>12&&dy>dx){swipe=null;return;}
  if(dx>12&&dx>dy*1.5&&!suppressClick){
    suppressClick=true;
    swipe.surface.setPointerCapture(e.pointerId);
  }
});
main.addEventListener('pointercancel',()=>{swipe=null;});
main.addEventListener('pointerup',e=>{
  if(!swipe||swipe.id!==e.pointerId)return;
  const {x,y,surface}=swipe;
  swipe=null;
  const dx=e.clientX-x;
  if(!surface.isConnected||Math.abs(dx)<48||Math.abs(dx)<Math.abs(e.clientY-y)*1.5)return;
  suppressClick=true;
  if(dx<0&&active.answers[active.ids[active.index]])advance();
  else jump(active.index+(dx<0?1:-1));
});
main.addEventListener('click',e=>{
  if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation();}
  suppressClick=false;
},true);
function advance(){
  if(active.index<active.ids.length-1)jump(active.index+1);
  else if(Exams.live())return;
  else if(count(active)===active.ids.length)go('result/'+active.id);
  else jump(active.ids.findIndex(id=>!Assessment.submitted(active,id)));
}
window.practiceNow=()=>{
  const resume=state.runs.find(r=>count(r)<r.ids.length);
  if(['wrong','favorites'].includes(page)&&!view.qs.length){toast('当前列表没有可练习的题目');return;}
  if(page==="home"&&typeFilter)start(filteredPool(),course.name);
  else if(view&&['wrong','favorites','topic','subject'].includes(page)&&view.qs.length)start(view.qs,view.title);
  else if(resume)go('play/'+resume.id);
  else start(questions,course.name);
};
window.marsBack=()=>Explore.back();
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');
  if(!b)return;
  if(Exams.live()&&!['jump','prev','pick','close','clear-picks'].includes(b.dataset.action))return;
  const i=+b.dataset.i;
  switch(b.dataset.action){
    case 'settings': openSettings();break;
    case 'close': b.closest('dialog').close();break;
    case 'theme':
      Explore.theme(b,()=>{
        state.theme=state.theme==='dark'?'light':'dark';save();header();drawField();
        refreshSettings();
      });
      break;
    case 'course':Library.choose(i,page==='home'?undefined:review);break;
    case 'organize':Organizer.edit();break;
    case 'rounds':Library.history();break;
    case 'new-round':Library.next();break;
    case 'import':ImportBank.open();break;
    case 'shuffle-set':
      if(mode==='topics')randomPanel(sectionQuestions(i).filter(q=>matchesType(q)),sections[i]);
      else randomPanel(getSubject(subjects[i]).filter(q=>matchesType(q)),subjects[i].name);
      break;
    case 'shuffle-list':randomPanel(view.qs,view.title);break;
    case 'shuffle-related':{
      const group=questions[i].section;
      const pool=!panel.open&&['wrong','favorites'].includes(page)?view.qs:!panel.open&&['subject','topic'].includes(page)?filteredPool():questions;
      randomPanel(pool.filter(q=>q.section===group),group);
      break;
    }
    case 'clear-picks':delete active.picks[active.ids[active.index]];save();play();break;
    case 'topics': case 'sets':
      if(mode!==b.dataset.action){
        mode=b.dataset.action;main.querySelector('.library').innerHTML=catalog();Choices.mount(main.querySelector('#kind-filter'));
        const current=$('.tabs [aria-pressed="true"]');
        current.classList.add('switched');
        current.focus({preventScroll:true});
      }
      break;
    case 'exam':Exams.setup();break;
    case 'reason':{
      const q=questions[i];
      openPanel('记录错因',`<input id="edit-reason" maxlength="80" list="reason-list" value="${esc(Assessment.history(round,q).reason)}"><datalist id="reason-list">${Written.reasons.map(v=>`<option>${v}</option>`).join('')}</datalist><button class="primary" id="save-reason">保存</button>`);
      $('#save-reason').onclick=()=>{(round.reasons??={})[q.id]=$('#edit-reason').value.trim();save();panel.close();review();};break;
    }
    case 'restore-wrong':delete round.marks[questions[i].id];save();review();break;
    case 'known':{
      const q=questions[i];
      (round.marks??={})[q.id]={time:Date.now(),status:'known'};
      save();review();toast('已标记为已会，保留历史记录');break;
    }
    case 'sequence':start(filteredPool(),course.name+' · 顺序练习');break;
    case 'random':if(typeFilter){const pool=filteredPool();if(pool.length)randomPanel(pool,'当前题型');else toast('此题型暂无题目');}else randomPanel();break;
    case 'single':start([questions[i]],questions[i].subject.name+' · 第 '+questions[i].no+' 题');break;
    case 'all':start(view.qs,view.title);break;
    case 'star':{
      const q=questions[i];
      if(favorite(q))state.favorites=state.favorites.filter(id=>id!==q.id);
      else state.favorites.push(q.id);
      save();toast(favorite(q)?'已收藏':'已取消收藏');
      document.querySelectorAll(`[data-action="star"][data-i="${i}"]`).forEach(btn=>{
        btn.setAttribute('aria-pressed',String(favorite(q)));
        btn.setAttribute('aria-label',favorite(q)?'取消收藏':'收藏题目');
        btn.classList.toggle('starred',favorite(q));
      });
      if(page==='favorites')review();
      break;
    }
    case 'pick':select(i);break;
    case 'submit':submit();break;
    case 'jump':jump(i);break;
    case 'prev':jump(active.index-1);break;
    case 'next':advance();break;
    case 'finish':go('result/'+active.id);break;
    case 'retry':{
      const qs=active.ids.map(id=>byId.get(id)), errors=qs.filter(q=>Assessment.outcome(active,q)==='bad');
      start(errors.length?errors:qs,active.part?active.title:errors.length?'错题重练':active.title,active.part?{part:active.part,sourceRun:active.id}:{});break;
    }
  }
});
document.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(page==='play'&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    const next=e.key==='ArrowRight';
    if(byId.get(active.ids[active.index]).kind){
      if(!e.repeat&&!main.inert)main.querySelector(next?'.written-nav .written-next':'.written-prev')?.click();
    }else jump(active.index+(next?1:-1));
  }
  else if(page==='play'&&/^[a-hA-H]$/.test(e.key))select(e.key.toUpperCase().charCodeAt(0)-65);
});
main.addEventListener('change',e=>{
  if(e.target.id==='kind-filter'){typeFilter=e.target.value;main.querySelector('.library').innerHTML=catalog();Choices.mount(main.querySelector('#kind-filter'));}
});
function launchPractice(){
  window.addEventListener('hashchange',render);
  render();
  // The header is created by the first render, after any asynchronous recovery.
  const logo=$('.brand img');
  if(!logo||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const launch=document.createElement('div');
  launch.className='launch';
  launch.setAttribute('aria-hidden','true');
  launch.innerHTML='<div class="launch-word"><span>To Mars</span></div>';
  launch.prepend(logo.cloneNode());
  document.body.appendChild(launch);
  const dismiss=()=>launch.remove();
  launch.addEventListener('pointerdown',dismiss,{once:true});
  launch.addEventListener('animationend',e=>{if(e.target===launch)dismiss();});
  setTimeout(dismiss,1000);
}
const pendingStartup=[];
const loadingImages=BankFigures.load(profile.courses);
if(loadingImages)pendingStartup.push(loadingImages.catch(()=>toast('部分题图未能读取，请检查存储')));
if(Library.attempts().some(e=>e.run.paperKey))pendingStartup.push(Manuscripts.recover().catch(()=>toast('原稿索引恢复失败，请检查存储')));
if(pendingStartup.length)Promise.all(pendingStartup).then(launchPractice);
else launchPractice();
