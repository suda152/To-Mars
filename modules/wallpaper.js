// Keep the image outside the localStorage record rewritten on every answer.
const Wallpaper=(()=>{
  let url='', busy=true, message='';
  const presets={contour:'等高线',jade:'青绿群山',ridges:'群山线稿',wave:'波函数',plain:'纯色'};
  const key='tomars:appearance:scene';
  let selected;
  try{selected=localStorage.getItem(key);}catch{}
  function current(){
    if(Object.hasOwn(presets,selected))return selected;
    if(url)return 'photo'; // Existing installs may only have the photo, with no preference.
    return document.documentElement.classList.contains('dark')?'plain':'contour';
  }
  function render(panel=document.querySelector('.home-art')){
    const scene=current();
    document.body.dataset.wall=scene;
    document.body.classList.toggle('custom-bg',scene==='photo');
    if(!panel||panel.dataset.scene===scene)return;
    panel.dataset.scene=scene;
    const canvas=panel.querySelector('.field');
    canvas.hidden=scene==='photo'||scene==='plain';
    if(!canvas.hidden)HomeArt.paint(canvas,scene);
  }
  function select(scene){
    selected=scene;
    try{
      if(scene)localStorage.setItem(key,scene);
      else localStorage.removeItem(key);
    }catch{message='背景已切换，当前浏览器无法保存选择。';}
    render();
    refresh();
  }
  async function storage(value){
    const db=await new Promise((resolve,reject)=>{
      const request=indexedDB.open('tomars-appearance',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('images');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    try{
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('images',value===undefined?'readonly':'readwrite');
        const store=tx.objectStore('images');
        const request=value===undefined?store.get('background'):
          value===null?store.delete('background'):store.put(value,'background');
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=()=>reject(tx.error);
      });
    }finally{db.close();}
  }
  async function compress(file){
    if(file.size>25*1024*1024)throw Error('请选择 25 MB 以内的图片。');
    if(!/^image\/(jpeg|png|webp|avif|gif|heic|heif)$/i.test(file.type)&&file.type)
      throw Error('请选择 JPG、PNG 或 WebP 等照片文件。');
    const image=new Image();
    const source=URL.createObjectURL(file);
    try{
      await new Promise((resolve,reject)=>{
        image.onload=resolve;
        image.onerror=()=>reject(Error('图片无法打开，请换一张试试。'));
        image.src=source;
      });
      const scale=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      return await new Promise((resolve,reject)=>canvas.toBlob(
        blob=>blob?resolve(blob):reject(Error('图片处理失败，请换一张试试。')),'image/webp',.86));
    }finally{URL.revokeObjectURL(source);}
  }
  function display(blob){
    const previous=url;
    url=blob?URL.createObjectURL(blob):'';
    if(url)document.body.style.setProperty('--wallpaper','url("'+url+'")');
    else document.body.style.removeProperty('--wallpaper');
    if(previous)URL.revokeObjectURL(previous);
    render();
  }
  function refresh(){
    const row=document.querySelector('#wallpaper');
    if(!row)return;
    const choose=row.querySelector('#wall-pick'), clear=row.querySelector('#wall-clear');
    const use=row.querySelector('#wall-use'),active=current();
    for(const button of row.querySelectorAll('[data-background]')){
      button.setAttribute('aria-pressed',button.dataset.background===active);
    }
    use.disabled=busy||active==='photo';
    use.textContent=active==='photo'?'使用中':'使用图片';
    choose.textContent=url?'更换图片':'导入图片';
    clear.hidden=!url;
    choose.disabled=clear.disabled=busy;
    row.querySelector('.wall-preview').hidden=!url;
    row.querySelector('[role=status]').textContent=message||'图片仅保存在本机。';
  }
  async function change(file){
    if(busy)return;
    busy=true;
    message=file?'正在处理图片…':'正在恢复默认背景…';
    refresh();
    try{
      const blob=file?await compress(file):null;
      await storage(blob).catch(()=>{throw Error('无法保存背景，请检查本机存储空间或浏览器权限。');});
      display(blob);
      message=blob?'图片已保存在本机。':'图片已移除。';
      if(blob)select('photo');
      else if(selected==='photo')select(null);
    }catch(error){message=error.message;}
    finally{busy=false;refresh();}
  }
  function bind(){
    const list=document.querySelector('#wallpaper .scene-list');
    for(const [id,title] of Object.entries(presets)){
      const button=document.createElement('button');
      button.type='button';
      button.dataset.background=id;
      button.innerHTML=`<canvas aria-hidden="true"></canvas><span>${title}</span>`;
      if(id!=='plain')HomeArt.preview(button.firstElementChild,id);
      button.onclick=()=>{message='';select(id);};
      list.append(button);
    }
    const input=document.querySelector('#wall-file');
    document.querySelector('#wall-use').onclick=()=>{message='';select('photo');};
    document.querySelector('#wall-pick').onclick=()=>input.click();
    document.querySelector('#wall-clear').onclick=()=>change(null);
    input.onchange=()=>{
      const file=input.files[0];
      input.value='';
      if(file)change(file);
    };
    refresh();
  }
  storage().then(display).catch(()=>{message='无法读取背景，请检查本机存储权限。';})
    .finally(()=>{busy=false;refresh();});
  return {bind,render,refresh};
})();
