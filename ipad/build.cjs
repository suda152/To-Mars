const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const baseline = 'HEAD';
const output = path.join(root, 'dist', 'To-Mars-iPad');
const scratch = path.join(root, 'tmp');
fs.mkdirSync(scratch, {recursive:true});
const dir = fs.mkdtempSync(path.join(scratch,'ipad-build-'));
try {
  // Never read shared sources from an in-progress checkout.
  execFileSync('git', ['-c','safe.directory='+root.replaceAll('\\','/'),'archive',
    '--format=tar','-o',path.join(dir,'source.tar'),baseline,'assets','modules','android/tablet.css',
    'android/navigation.js','build-offline.cjs','style.css','index.html','app.js','particles.js'], {cwd:root});
  execFileSync('tar',['-xf','source.tar'],{cwd:dir});
  execFileSync(process.execPath,['build-offline.cjs','--android'],{cwd:dir});
  let html = fs.readFileSync(path.join(dir,'android/build/assets/index.html'),'utf8');
  function change(from,to) {
    if(html.split(from).length!==2) throw Error('Check iPad integration point: '+from);
    html=html.replace(from,()=>to);
  }
  change('<body class="android">','<body class="android ipad">');
  change('离线网页版请用新版网页替换原文件，保留文件名和打开位置。安卓客户端支持应用内更新。',
    'iPad 版请通过原安装渠道更新。更换设备或卸载前，请在「数据备份」中导出学习记录。');
  change('if(window.MarsAndroid){\n          status.textContent=',`if(window.webkit?.messageHandlers?.mars){
          status.textContent='请选择备份保存位置。';
          status.textContent=await window.webkit.messageHandlers.mars.postMessage({action:'backup',text});
          busy(false);
          return;
        }
        if(window.MarsAndroid){
          status.textContent=`);
  change('else window.print();',`else if(window.webkit?.messageHandlers?.mars)
      window.webkit.messageHandlers.mars.postMessage({action:'print'}).catch(()=>toast('无法打开打印窗口'));
    else window.print();`);
  change('const native=!!(window.MarsAndroid&&window.MarsAndroid.ask);',
    'const bridge=window.webkit?.messageHandlers?.mars; const native=!!bridge;');
  change('window.MarsAndroid.ask(x,y,r.width,r.height,w);',`bridge.postMessage({action:'share',x,y,width:r.width,height:r.height,viewport:w})
          .catch(()=>{hint.textContent='无法分享，请让题图完整显示后重试。';});`);
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'index.html'),html);
  for(const file of ['App.swift','project.yml','README.md']) fs.copyFileSync(path.join(__dirname,file),path.join(output,file));
  console.log(output);
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
