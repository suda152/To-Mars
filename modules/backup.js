const Backup=(()=>{
  const stars='to-mars:stars:v1',format='ToMars/1';
  const array=Array.isArray,str=v=>typeof v==='string';
  function check(ok){if(!ok)throw Error('无效备份');}
  function inspect(data,exporting=false){
    const {library,formulas,papers}=data;
    check(data.format===format&&Number.isFinite(data.date)&&array(library.courses)&&array(formulas)&&array(papers));
    check(formulas.every(f=>str(f.name)&&str(f.note)&&str(f.latex)));
    const courses=library.courses,keys=new Set();
    check(Number.isInteger(library.current)&&library.current>=0&&library.current<Math.max(1,courses.length));
    let total=0,runs=0;
    for(const c of courses){
      check(str(c.name)&&array(c.favorites)&&array(c.rounds)&&c.rounds.length&&array(c.bank.sections)&&array(c.bank.subjects));
      const ids=new Set();
      for(const s of c.bank.subjects){
        check(str(s.name)&&array(s.questions));
        for(const q of s.questions){
          check(str(q.id)&&!ids.has(q.id)&&str(q.title)&&c.bank.sections.includes(q.section));
          check(q.parts?array(q.parts)&&q.parts.every(p=>array(p.rubric)):array(q.options)&&q.options.every(str)&&str(q.answer));
          ids.add(q.id);total++;
        }
      }
      check(ids.size);
      for(const r of c.rounds){
        check(array(r.runs)&&r.latest&&r.days);
        for(const run of r.runs){
          check(str(run.id)&&array(run.ids)&&run.ids.every(id=>ids.has(id))&&run.answers);
          runs++;
          for(const id of Object.keys(run.written||{}))keys.add(Manuscripts.key(run,id));
        }
      }
    }
    if(exporting)data.papers=papers.filter(d=>keys.has(d.key));
    for(const d of data.papers){
      check(keys.delete(d.key)&&array(d.parts)&&d.parts.every(a=>str(a.text)&&str(a.result)&&array(a.pages)&&a.pages.every(array)));
    }
    check(!keys.size);
    return courses.length+' 个科目 · '+total+' 道题 · '+runs+' 次练习 · '+formulas.length+' 张星图卡片 · '+data.papers.length+' 份原稿';
  }
  async function digest(data){
    const bytes=new TextEncoder().encode(JSON.stringify(data));
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  }
  async function restore(data){
    const old=new Map();
    const library=structuredClone(data.library);
    await BankFigures.store(library.courses);
    try{
      await Manuscripts.replace(data.papers,()=>{
        for(const [key,value] of [[Library.key,library],[stars,data.formulas]]){
          old.set(key,localStorage.getItem(key));
          localStorage.setItem(key,JSON.stringify(value));
        }
      });
    }catch(e){
      await BankFigures.discard(library.courses).catch(()=>{});
      for(const [key,value] of [...old].reverse()){
        if(value===null)localStorage.removeItem(key);
        else localStorage.setItem(key,value);
      }
      throw e;
    }
    await BankFigures.discard(profile.courses).catch(()=>{});
    history.replaceState(null,'','#home');
    location.reload();
  }
  function bind(root){
    root.innerHTML=`<div class="setting-row"><b>学习数据</b><button class="primary" id="backup-save">导出数据</button></div>
      <p>保存为 JSON 文件，包含题库、收藏、错题、练习与考试记录、手写原稿、星图卡片和偏好设置。不会导出 API 配置、密钥或背景图片。</p>
      <section><div class="setting-row"><b>恢复备份</b><button class="secondary" id="backup-load">导入数据</button></div>
      <input hidden type="file" accept=".json,application/json" id="backup-file">
      <p>仅选择自己保存的 To Mars 备份。恢复会替换本机学习数据和偏好设置，建议先导出当前数据。</p>
      <p role="status"></p>
      <div class="confirm-actions" hidden><button class="secondary">取消</button><button class="primary">确认覆盖并恢复</button></div></section>`;
    const save=$('#backup-save'),load=$('#backup-load'),file=$('#backup-file');
    const status=root.querySelector('[role=status]'),actions=root.querySelector('.confirm-actions');
    let pending;
    function reset(message=''){
      pending=null;actions.hidden=true;file.value='';status.textContent=message;
    }
    function busy(value){save.disabled=load.disabled=value;}
    save.onclick=async()=>{
      reset('正在整理数据…');busy(true);
      try{
        const papers=await Manuscripts.snapshot();
        const data={format,date:Date.now(),library:structuredClone(profile),formulas:JSON.parse(localStorage.getItem(stars)||'[]'),papers};
        BankFigures.embed(data.library.courses);
        const summary=inspect(data,true);
        const text=JSON.stringify({data,sha256:await digest(data)});
        if(window.MarsAndroid){
          status.textContent='请在系统窗口选择保存位置。';
          window.marsBackupResult=message=>{status.textContent=message;busy(false);};
          window.MarsAndroid.saveBackup(text);
          return;
        }
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
        a.download='To-Mars-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
        status.textContent='已生成备份 · '+summary;
      }catch{reset('导出失败，请检查原稿保存状态和浏览器存储权限。');}
      busy(false);
    };
    load.onclick=()=>{reset();file.click();};
    file.onchange=async()=>{
      const selected=file.files[0];
      if(!selected)return;
      busy(true);reset('正在校验备份…');
      try{
        const {data,sha256}=JSON.parse(await selected.text());
        check(sha256===await digest(data));
        const summary=inspect(data);
        status.textContent=new Date(data.date).toLocaleString()+' · '+summary;
        pending=data;actions.hidden=false;actions.scrollIntoView({block:'nearest'});
      }catch{reset('文件不是有效的 To Mars 备份，或内容已损坏。本机数据未更改。');}
      busy(false);
    };
    actions.firstElementChild.onclick=()=>reset();
    actions.lastElementChild.onclick=async()=>{
      const data=pending;
      if(!data)return;
      busy(true);reset('正在恢复，请勿关闭页面…');
      try{await restore(data);}
      catch{reset('恢复失败，请检查本机可用空间和存储权限。');busy(false);}
    };
  }
  return {bind};
})();
