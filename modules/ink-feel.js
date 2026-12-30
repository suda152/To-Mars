const InkFeel=(()=>{
  const defaults={nib:'ball',smooth:50,lead:45,pressure:65,palm:true};
  const nibs={ball:'圆珠笔',fountain:'钢笔',pencil:'铅笔'};
  const sliders={smooth:'平滑度',lead:'笔尖预测',pressure:'压感'};
  function read(){
    const data=profile.ink||{},prefs={...defaults};
    if(Object.hasOwn(nibs,data.nib))prefs.nib=data.nib;
    for(const k of Object.keys(sliders)){
      if(Number.isFinite(data[k]))prefs[k]=Math.min(100,Math.max(0,data[k]));
    }
    prefs.palm=data.palm!==false;
    return prefs;
  }
  function mount(root,onPen){
    root.innerHTML=`<div class="nib-row" role="group" aria-label="笔型">
      ${Object.entries(nibs).map(([k,name])=>`<button type="button" data-nib="${k}" aria-label="${name}" title="${name}">${icon(k,20)}${root.closest('.ink-settings')?name:''}</button>`).join('')}
      </div>
      <details><summary>书写手感</summary>
        ${Object.entries(sliders).map(([key,name])=>`<label>${name}<input aria-label="${name}" data-feel="${key}" type="range" min="0" max="100" step="5"><output></output></label>`).join('')}
        <div class="palm-row"><label><input type="checkbox" data-feel="palm">防手掌误触</label>
          <button type="button" data-reset-ink>恢复默认</button></div>
        <p>圆珠笔等宽。钢笔和铅笔随速度和笔压变化。转弯时笔迹超前，可调低笔尖预测。</p>
      </details>`;
    const palm=root.querySelector('[data-feel=palm]');
    function refresh(){
      const prefs=read();
      root.querySelectorAll('[data-nib]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.nib===prefs.nib));
      for(const k of Object.keys(sliders)){
        const input=root.querySelector('[data-feel='+k+']');
        input.value=prefs[k];
        input.nextElementSibling.textContent=prefs[k]+'%';
        input.parentElement.hidden=k==='pressure'&&prefs.nib==='ball';
      }
      palm.checked=prefs.palm;
    }
    function commit(prefs){
      profile.ink=prefs;save();
      document.querySelectorAll('.ink-feel').forEach(el=>el.dispatchEvent(new Event('inkchange')));
    }
    root.addEventListener('inkchange',refresh);
    root.oninput=e=>{
      if(e.target.type==='range')e.target.nextElementSibling.textContent=e.target.value+'%';
    };
    root.onchange=e=>{
      const input=e.target;
      commit({...read(),[input.dataset.feel]:input===palm?input.checked:+input.value});
    };
    root.onclick=e=>{
      e.stopPropagation();
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.nib){commit({...read(),nib:b.dataset.nib});onPen?.();}
      else if(b.hasAttribute('data-reset-ink'))commit({...defaults});
    };
    refresh();
  }
  // A large contact is likely a resting hand. The short grace period also
  // covers devices that report the hand as a small touch between pen strokes.
  function guard(){
    let until=0;
    return e=>{
      if(e.pointerType==='pen'){until=performance.now()+240;return false;}
      return e.pointerType==='touch'&&read().palm&&
        (performance.now()<until||Math.max(e.width||0,e.height||0)>=36);
    };
  }
  return {read,mount,guard,nibName:key=>nibs[key]};
})();
