const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname,'../..');
const output = path.join(root,'dist/To-Mars-PWA');
const release = require('./release.json');
const {baseline,version,build,notes} = release;
if(!/^[a-f0-9]{40}$/.test(baseline)||!/^\d+\.\d+\.\d+$/.test(version)||!Number.isInteger(build)||build<1||!notes.trim()) throw Error('Invalid release.json');
const tmp = path.join(root,'tmp');
fs.mkdirSync(tmp,{recursive:true});
const stage = fs.mkdtempSync(path.join(tmp,'pwa-'));
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8');
try {
  execFileSync('git',['-c','safe.directory='+root.replaceAll('\\','/'),'archive','--format=tar',
    '-o',path.join(stage,'source.tar'),baseline,'assets','modules','android/tablet.css',
    'android/navigation.js','build-offline.cjs','style.css','index.html','app.js','particles.js'],{cwd:root});
  execFileSync('tar',['-xf','source.tar'],{cwd:stage});
  require('./ink-build.cjs')(stage,read);
  execFileSync(process.execPath,['build-offline.cjs','--android'],{cwd:stage});
  let html = fs.readFileSync(path.join(stage,'android/build/assets/index.html'),'utf8');
  function change(from,to) {
    if(html.split(from).length!==2) throw Error('Check PWA integration: '+from);
    html = html.replace(from,()=>to);
  }
  change('To Mars '+version+'</span>', 'To Mars '+version+' · PWA '+build+'</span>');
  change('</head>', '<style>body.pwa-update #settings{position:relative}body.pwa-update #settings::after{content:"";position:absolute;right:4px;top:4px;width:9px;height:9px;border-radius:50%;background:#e44242;box-shadow:0 0 0 2px var(--paper)}#pwa-actions{display:flex;gap:8px;flex-wrap:wrap;margin-block:12px}#pwa-actions[hidden]{display:none}</style></head>');
  change('<head>',`<head>
  <link rel="manifest" href="./manifest.webmanifest">
  <link rel="apple-touch-icon" sizes="180x180" href="./orbit-180.png">
  <meta name="apple-mobile-web-app-title" content="To Mars">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">`);
  change('<body class="android">','<body class="android ipad pwa">');
  change('<p>离线网页版请用新版网页替换原文件，保留文件名和打开位置。安卓客户端支持应用内更新。</p>',
    `<p id="offline-state" role="status"></p>
      <p id="pwa-notes" hidden></p>
      <div id="pwa-actions" hidden><button class="primary" id="pwa-now">立即更新</button><button class="secondary" id="pwa-later">稍后更新</button></div>
      <button class="secondary" id="offline-check">检查离线资源与更新</button>
      <p id="install-help">在 iPad 的 Safari 中点「分享」→「添加到主屏幕」。首次从主屏幕打开时请保持联网，等这里显示离线已就绪后再断网。</p>
      <p>学习记录保存在当前设备。建议先从主屏幕启动再导入题库，定期在「数据备份」中导出，清除网站数据前务必备份。</p>`.replace(/\s*\n\s*/g,""));
  change('</body>','<script>\n'+read('client.js')+'\n</script>\n</body>');
  const files = ['index.html','manifest.webmanifest','orbit-180.png','orbit-192.png','orbit-512.png'];
  fs.mkdirSync(output,{recursive:true});
  const hash = createHash('sha256');
  for (const file of files) {
    const data = file==='index.html' ? html : fs.readFileSync(path.join(__dirname,file));
    fs.writeFileSync(path.join(output,file),data);
    hash.update(data);
  }
  const worker = read('sw.js').replace('__RELEASE__',()=>JSON.stringify({version,build,notes})).replace('__FILES__',JSON.stringify(files));
  const revision = hash.update(worker).digest('hex').slice(0,20);
  fs.writeFileSync(path.join(output,'sw.js'),worker.replace('__REVISION__',revision));
  fs.copyFileSync(path.join(__dirname,'_headers'),path.join(output,'_headers'));
  console.log(output,revision);
} finally {
  fs.rmSync(stage,{recursive:true,force:true});
}
