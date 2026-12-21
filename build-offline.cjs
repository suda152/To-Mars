const fs = require('node:fs');
const path = require('node:path');
const android = process.argv.includes('--android');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const embed = (name, type) => 'data:' + type + ';base64,' + fs.readFileSync(path.join(__dirname, name)).toString('base64');
const svg = name => embed('assets/' + name + '.svg', 'image/svg+xml');
const css = read('assets/katex/katex.min.css').replace(/url\((fonts\/[^)]+\.woff2)\)/g,
  (_,file) => 'url(' + embed('assets/katex/' + file,'font/woff2') + ')');
const template=read('index.html');
const styles=['style.css',...(android?['android/tablet.css']:[]),'modules/base.css','modules/stars.css','modules/written.css','modules/tools.css','modules/workspace.css'];
const scripts=Array.from(template.matchAll(/<script defer src="\.\/([^"?]+)/g),m=>m[1]);
if(android)scripts.splice(scripts.indexOf('app.js'),0,'android/navigation.js');
const sources=scripts.map(read);
sources.splice(scripts.indexOf('modules/stars.js'),0,require('./modules/ocr/bundle.cjs')());
const html = template
  .replace('<body>', android ? '<body class="android">' : '<body>')
  .replace(/  <link rel="stylesheet".*\r?\n/g,'')
  .replace(/  <script defer.*\r?\n/g,'')
  .replace('</head>', () => '<style>' + css + '\n' + styles.map(read).join('\n') + '</style>\n</head>')
  .replace('../assets/mashanzheng/MaShanZheng-Regular.ttf',()=>embed('assets/mashanzheng/MaShanZheng-Regular.ttf','font/ttf'))
  .replace('</head>',()=> '<!-- Ma Shan Zheng\n'+read('assets/mashanzheng/OFL.txt')+' -->\n</head>')
  .replace('</body>', () => sources.map(s => '<script>\n' + s.replace(/<\/script/gi,'<\\/script') + '\n</script>').join('\n') + '\n</body>')
  .replace('./assets/thanks.jpg',()=>embed('assets/thanks.jpg','image/jpeg'))
  .replace(/\.\/assets\/([\w-]+)\.svg/g,(_,name) => svg(name));
if (/\.\/assets\/|<script[^>]+src=|<link[^>]+stylesheet/.test(html)) throw Error('Offline asset missing');
const output = path.join(__dirname, android ? 'android/build/assets/index.html' : '量子力学刷题-离线版.html');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,html);
console.log(output, fs.statSync(output).size);
