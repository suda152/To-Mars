// Existing large-bank UI scenarios need an explicitly imported test fixture.
module.exports=async page=>{
 const sandbox={window:{}};
 require('node:vm').runInNewContext(require('node:fs').readFileSync('tests/fixture.js','utf8'),sandbox);
 await page.addInitScript(bank=>{
   const key='tomars:library:v1';
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({theme:'light',current:0,courses:[
     {name:'测试科目',bank,favorites:[],rounds:[{started:Date.now(),runs:[],latest:{},days:{}}]}
   ]}));
 },sandbox.window.bank);
};
