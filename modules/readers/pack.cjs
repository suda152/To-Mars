// Regenerate only when updating dependencies. No network is needed at runtime.
// npm install --prefix tmp/bank-tests --ignore-scripts pdfjs-dist@4.10.38 fflate@0.8.2 cfb@1.2.2
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'../../tmp/bank-tests/node_modules');
const read=file=>fs.readFileSync(path.join(root,file));
const encode=file=>zlib.gzipSync(read(file),{level:9}).toString('base64');
const maps={};
for(const file of fs.readdirSync(path.join(root,'pdfjs-dist/cmaps')).sort()){
  if(file.endsWith('.bcmap'))maps[file.slice(0,-6)]=read('pdfjs-dist/cmaps/'+file).toString('base64');
}
// A classic blob worker also runs from file://. The worker registers itself;
// remove the module-only export that no one imports in this dedicated worker.
const worker=read('pdfjs-dist/legacy/build/pdf.worker.min.mjs').toString().replace(/export\{\w+ as WorkerMessageHandler\};\s*$/,'');
if(worker.includes('export{'))throw Error('Check PDF.js worker exports');
const data={pdf:encode('pdfjs-dist/legacy/build/pdf.min.mjs'),worker:zlib.gzipSync(worker,{level:9}).toString('base64'),
  docx:encode('fflate/umd/index.js'),doc:encode('cfb/dist/cfb.min.js'),maps};
const notices=['pdfjs-dist/LICENSE','pdfjs-dist/cmaps/LICENSE','fflate/LICENSE','cfb/LICENSE'].map(f=>f+'\n'+read(f)).join('\n');
fs.writeFileSync(path.join(__dirname,'vendor.js'),'/* '+notices.replaceAll('*/','* /')+' */\nwindow.MarsReaders='+JSON.stringify(data)+';\n');
