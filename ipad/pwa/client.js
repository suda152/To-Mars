(() => {
  const panel = document.querySelector('#settings-drawer');
  const get = id => panel.querySelector('#'+id);
  const sw = navigator.serviceWorker;
  let reg, pending, info, busy=false, applying=false, postponed=false;
  let message='正在准备离线资源…';
  const safe = () => page==='home' && !Exams.live() && !document.querySelector('dialog[open]:not(#settings-drawer)');
  function render() {
    document.body.classList.toggle('pwa-update',!!pending);
    if (!get('offline-state')) return;
    get('offline-state').textContent=message;
    get('offline-check').disabled=busy || applying;
    get('pwa-actions').hidden=!pending || postponed;
    get('pwa-now').disabled=busy || applying;
    get('pwa-notes').hidden=!info;
    get('pwa-notes').textContent=info ? 'To Mars '+info.version+' · PWA '+info.build+'　'+info.notes : '';
    get('install-help').hidden=!!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  }
  const scheduleRender=()=>InkPriority.later(render);
  new MutationObserver(scheduleRender).observe(panel,{childList:true});
  function ask(worker,action) {
    return new Promise((resolve,reject)=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>{channel.port1.close();reject(Error('timeout'));},5000);
      channel.port1.onmessage=e=>{
        clearTimeout(timer);
        channel.port1.close();
        resolve(e.data);
      };
      worker.postMessage(action,[channel.port2]);
    });
  }
  async function announce(worker) {
    if (!worker || worker===pending) return;
    pending=worker;
    postponed=false;
    message='新版已下载。回到首页后可立即更新。';
    render();
    const details=await ask(worker,'info').catch(()=>null);
    if (pending===worker) {info=details;render();}
  }
  const tracked=new WeakSet();
  function watch(worker) {
    if (!worker || tracked.has(worker)) return;
    tracked.add(worker);
    function changed() {
      if (worker.state==='installed' && reg.active) announce(worker);
      if (worker.state==='redundant') {
        if (pending===worker) { pending=null;info=null; }
        message='更新未完成，当前页面仍可使用。请联网重试。';
        render();
      }
    }
    worker.addEventListener('statechange',changed);
    changed();
  }
  async function prepare() {
    if (busy || applying) return;
    if (!window.isSecureContext || !sw || !window.caches) {
      message='请用 Safari 打开受信任的 HTTPS 网址以启用离线模式。';
      render();return;
    }
    busy=true;
    postponed=false;
    message='正在检查离线资源与更新…';
    render();
    try {
      if (!reg) {
        reg=await sw.register('./sw.js',{updateViaCache:'none'});
        reg.addEventListener('updatefound',()=>watch(reg.installing));
      }
      watch(reg.installing);
      let failed=false;
      if (reg.active && !reg.installing && !reg.waiting) {
        await reg.update().catch(()=>{failed=true;});
      }
      const worker=reg.installing;
      if (worker) {
        watch(worker);
        await new Promise(resolve=>{
          function changed() {
            if (worker.state!=='installing') {
              worker.removeEventListener('statechange',changed);
              resolve();
            }
          }
          worker.addEventListener('statechange',changed);
          changed();
        });
        if (worker.state==='redundant') failed=true;
      }
      if (reg.waiting && reg.active) await announce(reg.waiting);
      if (pending) message='新版已下载。回到首页后可立即更新。';
      else {
        const prefix='tomars-pwa:'+reg.scope+':';
        const names=(await caches.keys()).filter(name=>name.startsWith(prefix));
        const ready=await Promise.all(names.map(async name=>!!await (await caches.open(name)).match(reg.scope)));
        if (!ready.some(Boolean)) throw Error();
        message='离线已就绪，可断网练习。'+(failed?'更新检查未完成，请联网重试。':'AI 提问需联网。');
      }
    } catch {
      message='未能确认离线资源，请检查网络和可用空间后重试。';
    } finally {busy=false;render();}
  }
  sw?.addEventListener('controllerchange',()=>{
    if (applying && safe()) {location.reload();return;}
    if (pending || applying) {
      pending=info=null;
      applying=false;
      message='新版已启用。请保存当前内容后重新打开应用。';
      render();
    }
  });
  panel.addEventListener('click',async event=>{
    const id=event.target.id;
    if (id==='offline-check') return prepare();
    if (!pending || applying) return;
    if (id==='pwa-later') {
      postponed=true;
      message='已推迟。点检查按钮可再次选择，关闭全部窗口后自动生效。';
      render();return;
    }
    if (id!=='pwa-now') return;
    if (!safe()) {
      message='请先保存作答、结束考试或退出编辑，回到首页再更新。';
      render();return;
    }
    applying=true;
    message='正在切换新版…';
    render();
    const result=await ask(pending,'apply').catch(()=>'请关闭全部窗口后重新打开。');
    if (result!=='ok') {applying=false;message=result;render();}
  });
  InkPriority.later(prepare);
})();
