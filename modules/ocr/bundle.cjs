// The same script can be loaded lazily by index.html, even from file://.
module.exports=()=>require('node:fs').readFileSync(require('node:path').join(__dirname,'data.js'),'utf8');
