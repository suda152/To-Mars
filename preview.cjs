const http = require('node:http');
const fs = require('node:fs');
const file = require('node:path').join(__dirname, '量子力学刷题-离线版.html');
http.createServer((req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(500).end();
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'});
    res.end(data);
  });
}).listen(5173, '127.0.0.1');
