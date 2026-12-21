const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const types=new Map([['index.html','text/html; charset=utf-8'],['sw.js','text/javascript'],
  ['manifest.webmanifest','application/manifest+json'],...[180,192,512].map(n=>['orbit-'+n+'.png','image/png'])]);
module.exports=function serve(prefix='/') {
  return http.createServer((req,res)=>{
    const url=req.url.split('?')[0];
    if(url===prefix+'index.html'){res.writeHead(308,{Location:prefix}).end();return;}
    const file=url===prefix?'index.html':url.slice(prefix.length);
    if(!url.startsWith(prefix)||!types.has(file)||!['HEAD','GET'].includes(req.method)){
      res.writeHead(404).end();return;
    }
    const name=path.join(__dirname,'../../dist/To-Mars-PWA',file);
    if(!fs.existsSync(name)){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':types.get(file),'Content-Length':fs.statSync(name).size,
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();
    else fs.createReadStream(name).pipe(res);
  });
};
if(require.main===module) {
  const server=module.exports();
  server.listen(8765,'127.0.0.1',()=>console.log('http://127.0.0.1:8765/'));
}
