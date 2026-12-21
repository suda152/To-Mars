// Import and practice share the first (active) connection.
const MarsAPI=(()=>{
  const storage='mars.api.v1';
  let list=[];
  try{
    const saved=JSON.parse(localStorage.getItem(storage));
    if(Array.isArray(saved))list=saved.filter(c=>{
      if(!c||typeof c.endpoint!=='string'||typeof c.model!=='string'||typeof c.key!=='string')return false;
      try{validate({...c,key:c.key||'temporary'});return true;}catch{return false;}
    });
  }catch{}
  const pending=new Map();
  window.marsBankReply=(id,status,body)=>pending.get(id)?.({status,body});
  function nativeRequest(url,key,body,signal,grading){
    return new Promise((resolve,reject)=>{
      const id=Math.random().toString(36).slice(2);
      pending.set(id,result=>{pending.delete(id);resolve(result);});
      signal.addEventListener('abort',()=>{pending.delete(id);reject(Error('请求已取消或超时。'));},{once:true});
      try{if(grading)window.MarsAndroid.gradePaper(id,url,key,body);else window.MarsAndroid.classifyBank(id,url,key,body);}
      catch(e){pending.delete(id);reject(e);}
    });
  }
  function validate({endpoint,model,key}){
    let url;
    try{url=new URL(endpoint);}catch{}
    if(url?.protocol!=='https:'||url.username||url.password||url.hash||url.search)throw Error('请填写完整的 HTTPS 接口地址，不含账号、查询参数或片段。');

    if(!model||!key||/[\r\n]/.test(key))throw Error('请填写模型和 API Key。');
    return url;
  }
  async function request(prompt,signal,config=list[0],grading=false){
    if(!config?.key)throw Error('请先在设置里添加 API 或补填密钥。');
    const url=validate(config),{model,key}=config;
    const body=JSON.stringify({model,stream:false,messages:[{role:'user',content:prompt}]});
    let response;
    if(window.MarsAndroid){
      response=await nativeRequest(url.href,key,body,signal,grading);
    }else{
      const res=await fetch(url.href,{method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body,signal});
      response={status:res.status,body:res.ok?await res.text():''};
    }
    if(response.status===-1)throw Error('已取消发送。');
    if(!response.status)throw Error('连接失败，请检查接口或网络。');
    if(response.status<200||response.status>=300)throw Error('接口返回 HTTP '+response.status+'，请检查地址、密钥、模型或额度。');
    let content;
    try{content=JSON.parse(response.body)?.choices?.[0]?.message?.content;}catch{}
    if(typeof content!=='string'||!content)throw Error('未收到有效的 Chat Completions 回复。');
    return content;
  }

  function bind(root){
    const rows=root.querySelector('.api-list'), form=root.querySelector('form');
    const f=form.elements, status=root.querySelector('[role=status]');
    let editing,active;
    function stop(){
      active?.abort();active=null;
      f.test.textContent='测试连接';
    }
    function cancel(){
      stop();form.reset();form.hidden=true;status.textContent='';
      root.querySelector('#api-add').hidden=false;
    }
    function edit(item){
      cancel();editing=item;
      root.querySelector('#api-add').hidden=true;
      form.hidden=false;
      if(item){
        f.endpoint.value=item.endpoint;f.model.value=item.model;
        f.secret.value=item.key||'';f.remember.checked=!!item.remember;
      }
      (item&&!item.key?f.secret:f.model).focus();
      form.scrollIntoView({block:'start'});
    }
    function commit(next){
      try{
        localStorage.setItem(storage,JSON.stringify(next.map(c=>({...c,key:c.remember?c.key:''}))));
      }catch{status.textContent='无法写入本机存储，请检查可用空间或浏览器权限。';return;}
      list=next;cancel();draw();
      document.dispatchEvent(new Event('mars-api-change'));
    }
    function draw(){
      rows.replaceChildren();
      list.forEach((item,i)=>{
        const row=document.createElement('div');
        row.className='api-row';
        const info=document.createElement('div');
        info.textContent=(i?'':'当前 · ')+item.model;
        const detail=document.createElement('small');
        detail.textContent=item.endpoint+' · '+(!item.key?'需补填密钥':item.remember?'已记住密钥':'临时密钥');
        info.append(detail);row.append(info);
        function action(label,fn){
          const b=document.createElement('button');
          b.className='secondary';b.textContent=label;b.onclick=fn;row.append(b);
        }
        const rest=list.filter(c=>c!==item);
        if(i)action('启用',()=>commit([item,...rest]));
        action('编辑',()=>edit(item));
        action('删除',()=>{
          if(confirm('删除 '+item.model+' 及其密钥？'))commit(rest);
        });
        rows.append(row);
      });
    }
    function read(){
      const endpoint=f.endpoint.value.trim(),key=f.secret.value.trim();
      const item={endpoint,model:f.model.value.trim(),key,remember:f.remember.checked};
      validate(item);return item;
    }
    root.querySelector('#api-add').onclick=()=>edit();
    f.cancel.onclick=cancel;
    f.endpoint.oninput=()=>{if(editing&&editing.key===f.secret.value)f.secret.value='';};
    form.oninput=()=>{stop();status.textContent='';};
    form.onsubmit=e=>{
      e.preventDefault();
      try{commit([read(),...list.filter(c=>c!==editing)]);}
      catch(err){status.textContent=err.message;status.scrollIntoView({block:'nearest'});}
    };
    f.test.onclick=async()=>{
      if(active)return stop();
      const controller=active=new AbortController();
      const timer=setTimeout(()=>controller.abort(),30000);
      try{
        f.test.textContent='停止测试';
        await request('请只回复 OK',controller.signal,read());
        if(active===controller)status.textContent='连接成功，已收到模型回复。';
      }catch(err){
        if(active===controller)status.textContent=controller.signal.aborted?'连接超时。':err instanceof TypeError?'连接失败，请检查网络或跨域设置。':err.message;
      }finally{
        clearTimeout(timer);
        if(active===controller){stop();status.scrollIntoView({block:'nearest'});}
      }
    };
    root.closest('dialog').addEventListener('close',cancel,{once:true});
    draw();
  }
  function connect(button,settings){
    function refresh(){
      const item=list[0];
      button.disabled=!item?.key;
      settings.textContent=!item?'添加 API':!item.key?'补填密钥':'切换 API';
      settings.onclick=()=>openSettings('api');
      const note=settings.parentElement.querySelector('small');
      note.textContent=item?item.model+' · '+new URL(item.endpoint).host+' · 发送可能产生费用':'在设置中添加 API 后即可直接发送。';
    }
    refresh();
    document.addEventListener('mars-api-change',refresh);
    panel.addEventListener('close',()=>document.removeEventListener('mars-api-change',refresh),{once:true});
  }
  return {bind,connect,request,service:()=>list[0]?.key?list[0].model+' · '+list[0].endpoint:''};
})();
