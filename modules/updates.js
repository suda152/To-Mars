// The Android bridge owns all network, folder, signature and installer operations.
(()=>{
  let local={}, online={}, announced='';
  window.marsNotice=message=>toast(message);
  window.openSettings=(initial='appearance')=>{
    const drawer=$('#settings-drawer');
    drawer.innerHTML=`<div class="modalHead"><h2 id="settings-title">设置</h2>
      <button class="symbol" data-action="close" aria-label="关闭设置">${icon('close')}</button></div>
      <div class="settings-nav">
        <button data-group="appearance">外观<span>与导航</span></button>
        <button data-group="api"><span>AI 与 </span>API</button>
        <button data-group="backup"><span>数据</span>备份</button>
        <button data-group="updates"><span>软件</span>更新</button>
        <button data-group="support">支持<span>作者</span></button>
      </div>
      <div class="update-panel">
      <div id="appearance">
      <div class="setting-row"><b>显示模式</b><button class="secondary" data-action="theme"></button></div>
      <div id="wallpaper">
        <b id="scenes-label">主页背景</b>
        <div class="scene-list" role="group" aria-labelledby="scenes-label"></div>
        <div class="setting-row">
          <b>自选图片</b>
          <input id="wall-file" type="file" accept="image/*" hidden>
          <button id="wall-pick" class="secondary">导入图片</button>
        </div>
        <div class="wall-preview" hidden>
          <button id="wall-use" class="secondary">使用图片</button>
          <button id="wall-clear" class="secondary" hidden>移除图片</button>
        </div>
        <p role="status"></p>
      </div>
      <div class="setting-row nav-setting">
        <b id="nav-label">导航栏位置</b>
        <div class="nav-choice" role="radiogroup" aria-labelledby="nav-label">
          <label><input type="radio" name="nav-layout" value="side"><span>${icon('rail')}侧边</span></label>
          <label><input type="radio" name="nav-layout" value="stack"><span>${icon('bars')}叠放</span></label>
        </div>
      </div>
      <p id="nav-hint"></p>
      <div class="setting-row nav-setting">
        <b id="progress-label">题库进度条</b>
        <div class="nav-choice" id="progress-choice" role="radiogroup" aria-labelledby="progress-label">
          <label><input type="radio" name="progress-bar" value="show"><span>显示</span></label>
          <label><input type="radio" name="progress-bar" value="hide"><span>隐藏</span></label>
        </div>
      </div>
      <label class="setting-row practice-switch"><b>答对后自动跳转下一题</b>
        <input type="checkbox" role="switch" id="auto-next"></label>
      <label class="setting-row practice-switch"><b>打乱选项顺序</b>
        <input type="checkbox" role="switch" id="shuffle-options"></label>
      <p>自动跳转仅用于选择题练习。选项顺序从新练习或新考试开始生效。</p>
      <div class="setting-row nav-setting">
        <b id="stem-label">大题沉浸模式</b>
        <div class="nav-choice" id="stem-choice" role="radiogroup" aria-labelledby="stem-label">
          <label><input type="radio" name="stem-layout" value="split"><span>分栏</span></label>
          <label><input type="radio" name="stem-layout" value="float"><span>悬浮窗</span></label>
        </div>
      </div>
      <p>悬浮窗可拖动标题栏，收起后可从顶部展开题干。</p>
      <div class="ink-settings"><b>手写笔</b><div class="ink-feel"></div></div>
      <label class="setting-row motto-row"><b>主页励志语</b>
        <input type="checkbox" role="switch" id="motto-on"></label>
      <div id="motto-fonts" role="group" aria-label="励志语字体">
        <button data-font="brush">手写</button><button data-font="serif">宋体</button><button data-font="sans">简黑</button>
      </div>
      <textarea id="motto-text" aria-label="主页励志语内容" rows="3" maxlength="200" placeholder="写一句鼓励自己的话，显示在仪表盘下方。" hidden></textarea>
      </div>
      <div id="api">
        <div class="setting-row"><b>模型服务</b><button class="primary" id="api-add">添加 API</button></div>
        <p>题库分类和练习提问共用当前服务。支持兼容 OpenAI Chat Completions 的接口。</p>
        <div class="api-list"></div>
        <form hidden autocomplete="off">
          <label>接口完整地址<input type="url" name="endpoint" required value="https://api.deepseek.com/chat/completions"></label>
          <label>模型 ID<input name="model" required placeholder="按服务商提供的名称填写"></label>
          <label>API Key<input name="secret" type="password" required autocomplete="new-password"></label>
          <label><input name="remember" type="checkbox"> 在本机记住密钥（明文存储）</label>
          <small>默认仅本次打开有效。测试会向上方接口发送密钥和一条简短提示，可能产生费用。</small>
          <div class="api-actions"><button type="button" name="test" class="secondary">测试连接</button>
          <button type="button" name="cancel" class="secondary">取消</button>
          <button class="primary">保存并启用</button></div>
        </form>
        <p role="status"></p>
      </div>
      <div id="backup"></div>
      <div id="updates"><section><div class="setting-row"><b>软件更新</b><span>To Mars 1.6.2</span></div>
      ${window.MarsAndroid?`<p>应用会自动从 GitHub 检查新版本，确认后才下载安装包。</p>
      <p id="online-report" role="status"></p>
      <div class="confirm-actions"><button class="secondary" id="check-online">检查更新</button>
      <button class="primary" id="download-apk" hidden></button></div></section>
      <details><summary>本地更新</summary>
      <p>选择存放 APK 的专用子文件夹。启动或返回应用时自动检查，离线也能安装。</p>
      <p id="update-report" role="status"></p>
      <div class="confirm-actions"><button class="secondary" id="choose-dir"></button>
      <button class="secondary" id="scan-dir">检查目录</button></div>
      <button id="install-apk" class="primary">安装更新</button></details>`:
      '<p>离线网页版请用新版网页替换原文件，保留文件名和打开位置。安卓客户端支持应用内更新。</p></section>'}
      </div>
      <article id="support" hidden>
        <h3>为火星之旅加油</h3>
        <button id="thanks-code" aria-expanded="false">
          <img src="./assets/thanks.jpg" width="1152" height="1152" alt="N&T 的微信赞赏码">
          <span>点击放大赞赏码</span>
        </button>
        <div class="thanks-note">赞赏完全自愿，不影响任何功能的使用。</div>
        <div class="author-letter">
          <h3>很高兴能帮到你！</h3>
          <p>如果你认可我的想法，你可以获得全部源代码（如果大家有需要，后面也可能公开）。</p>
          <p>你可以随时找一个泛二次元、游戏云购、音乐电影嘉豪、微鉴证、vibecoding 的 nerd 聊天吹水，交流学习。</p>
          <p>你可以参加任何形式的内部测试。如果你有任何对作品的建议，我都会优先认真考虑。</p>
          <p>如果你是一个厨子、认可我的审美、看好我的“完美主义”，那么只要告诉我你心中所想所爱。</p>
          <p class="author-contact">哔哩哔哩　苏打苏打氵<br>邮箱　misakain2020@163.com</p>
          <strong>火星探索铭记你的贡献！</strong>
        </div>
      </article></div>`;
    const code=drawer.querySelector('#thanks-code');
    code.onclick=()=>{
      const expanded=code.getAttribute('aria-expanded')!=='true';
      code.setAttribute('aria-expanded',expanded);
      code.querySelector('span').textContent=expanded?'点击收起赞赏码':'点击放大赞赏码';
      code.scrollIntoView({block:'nearest'});
    };
    const groups=drawer.querySelectorAll('[data-group]');
    function show(id){
      for(const button of groups){
        const current=button.dataset.group===id;
        button.setAttribute('aria-pressed',current);
        drawer.querySelector('#'+button.dataset.group).hidden=!current;
      }
      drawer.querySelector('.update-panel').scrollTop=0;
    }
    for(const button of groups)button.onclick=()=>show(button.dataset.group);
    let pressedOutside=false;
    const onBackdrop=e=>e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left;
    drawer.onpointerdown=e=>{pressedOutside=onBackdrop(e);};
    drawer.onclick=e=>{
      if(pressedOutside&&onBackdrop(e)){
        e.stopPropagation();
        drawer.close();
      }
      pressedOutside=false;
    };
    drawer.showModal();
    show(initial);
    MarsAPI.bind($('#api'));
    Backup.bind($('#backup'));
    Wallpaper.bind();
    const enabled=$('#motto-on'), motto=$('#motto-text');
    const fonts=$('#motto-fonts');
    function showFont(){
      const font=profile.mottoFont||'brush';
      fonts.hidden=!enabled.checked;
      motto.dataset.font=font;
      for(const b of fonts.children)b.setAttribute('aria-pressed',b.dataset.font===font);
    }
    fonts.onclick=e=>{
      if(!e.target.dataset.font)return;
      profile.mottoFont=e.target.dataset.font;
      showFont();refreshMotto();save();
    };
    enabled.checked=profile.showMotto===true;
    showFont();
    motto.hidden=!enabled.checked;
    motto.value=profile.motto||'';
    enabled.onchange=()=>{
      profile.showMotto=enabled.checked;
      showFont();
      motto.hidden=!enabled.checked;
      refreshMotto();
      save();
      if(enabled.checked)motto.focus();
    };
    motto.oninput=()=>{
      profile.motto=motto.value;
      refreshMotto();
    };
    motto.onchange=()=>save();
    drawer.addEventListener('close',()=>{if(motto.value!==motto.defaultValue)save();},{once:true});
    motto.defaultValue=motto.value;
    const stems=$('#stem-choice');
    InkFeel.mount(drawer.querySelector('.ink-feel'));
    const feel=drawer.querySelector('.ink-feel details');
    feel.ontoggle=()=>{
      if(!feel.open||!drawer.open||feel.querySelector('.ink-trial'))return;
      const trial=document.createElement('div');
      trial.className='ink-trial';
      feel.append(trial);
      InkPad.trial(trial);
    };
    for(const [id,key] of [['auto-next','autoNext'],['shuffle-options','shuffleOptions']]){
      const control=$('#'+id);
      control.checked=profile[key]===true;
      control.onchange=()=>{profile[key]=control.checked;save();};
    }
    const bars=$('#progress-choice');
    bars.querySelector(profile.hideProgress===true?'[value=hide]':'[value=show]').checked=true;
    bars.onchange=e=>{
      profile.hideProgress=e.target.value==='hide';
      document.body.classList.toggle('hide-progress',profile.hideProgress);
      save();
    };
    stems.querySelector(profile.floatingStem===true?'[value=float]':'[value=split]').checked=true;
    stems.onchange=e=>{
      profile.floatingStem=e.target.value==='float';
      document.querySelector('.written .work-split:not(.marked)')?.classList.toggle('floating',profile.floatingStem);
      save();
    };
    const choice=$('[aria-labelledby="nav-label"]');
    function describeLayout(){
      const side=profile.navLayout==='side';
      choice.querySelector(side?'[value="side"]':'[value="stack"]').checked=true;
      $('#nav-hint').textContent=side?'导航常驻左侧，窄屏或横向小窗时移到底部。':'点击左上角菜单展开导航，再次点击收起。';
    }
    describeLayout();
    choice.onchange=e=>{
      profile.navLayout=e.target.value;
      toggleNav(false);
      describeLayout();
      save();
      drawField();
    };
    if(window.MarsAndroid){
      $('#check-online').onclick=()=>MarsAndroid.checkOnline();
      $('#download-apk').onclick=()=>MarsAndroid.downloadUpdate();
      $('#choose-dir').onclick=()=>MarsAndroid.chooseFolder();
      $('#scan-dir').onclick=()=>{$('#update-report').textContent='正在检查…';MarsAndroid.checkUpdates();};
      $('#install-apk').onclick=()=>MarsAndroid.installUpdate();
      if(local.version)$('.update-panel details').open=true;
    }
    refreshSettings();
  };
  window.refreshSettings=()=>{
    const version=online.version||local.version;
    const gear=$('#settings');
    if(gear){
      gear.classList.toggle('available',!!version);
      gear.setAttribute('aria-label',version?'设置，有新版本 '+version:'设置');
    }
    if(!$('#settings-drawer').open||!$('.update-panel'))return;
    const dark=state.theme==='dark';
    Wallpaper.refresh();
    $('[data-action="theme"]').innerHTML=icon(dark?'sun':'moon')+(dark?'切换到日间':'切换到深色');
    if(!$('#online-report'))return;
    $('#online-report').textContent=(online.version?'To Mars '+online.version+' · ':'')+(online.message||'');
    $('#check-online').disabled=!!online.busy;
    const download=$('#download-apk');
    download.hidden=!online.version;
    download.disabled=!!online.busy;
    download.textContent='下载并安装 · '+(online.size/1048576).toFixed(1)+' MB';
    $('#update-report').textContent=local.version?'可更新至 To Mars '+local.version:
      local.message||(local.folder?'目录中未发现新版。':'尚未选择更新目录。');
    $('#choose-dir').textContent=local.folder?'更换目录':'选择更新目录';
    $('#scan-dir').hidden=!local.folder;
    $('#install-apk').hidden=!local.version;
    $('#install-apk').disabled=!!online.busy;
  };
  function changed(data){
    refreshSettings();
    if(data.version&&announced!==data.version){
      announced=data.version;
      if(!$('dialog[open]'))toast('发现 To Mars '+data.version+'，可在设置中更新');
    }
  }
  window.marsUpdate=data=>{
    local=data;
    changed(data);
    if(data.message&&!data.version&&!$('.update-panel details[open]'))toast(data.message);
  };
  window.marsOnline=data=>{online=data;changed(data);};
})();
