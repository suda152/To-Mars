// Adapt only the archived Android sources. Fail closed on a changed integration
// point so a future baseline cannot silently ship a partial storage adapter.
const fs=require('node:fs'),path=require('node:path');
module.exports=function install(stage,read){
  function adapt(file,edits,prepend=''){
    const name=path.join(stage,'modules',file);
    let source=fs.readFileSync(name,'utf8').replaceAll('\r\n','\n');
    for(const [from,to] of edits){
      if(source.split(from).length!==2)throw Error('Check PWA ink integration: '+file+' '+from);
      source=source.replace(from,()=>to);
    }
    fs.writeFileSync(name,prepend+'\n'+source);
  }
  adapt('manuscripts.js',[
    ["transaction('readonly',s=>s.get(k))","InkStore.read(transaction,k)"],
    ['structuredClone(doc),w=summary(snapshot)','InkStore.capture(doc),w=summary(doc)'],
    ['s.put(snapshot,k);','InkStore.put(s,index,snapshot);'],
    ['s.delete(k);i.delete(k);','s.delete(k);s.delete(InkStore.range(k));i.delete(k);'],
    ["return transaction('readonly',s=>s.getAll());","return InkStore.flatten(await transaction('readonly',s=>s.getAll()));"]
  ],read('ink-store.js'));
  adapt('ink-curve.js',[
    ['step=radii?48:128','step=live?(radii?20:32):(radii?48:128)'],
    ['const d=path(a,from,a.length-2,sizes);',
     'const d=live&&!sizes?InkPriority.line(a,from,controls):path(a,from,a.length-2,sizes);'],
    ["e.type==='pointermove'&&forecast()",
     "e.type==='pointermove'&&(live?InkPriority.forecast(e,prev,last,prefs.lead,pixel):forecast())"]
  ],read('ink-priority.js'));
  adapt('ink-live.js',[
    ['const geometry=new Path2D(d);',"const geometry=typeof d==='string'?new Path2D(d):d;"],
    ['ctx.restore();\n        ctx.clearRect(0,0,pw,ph);','if(dirty)ctx.clearRect(...dirty);\n        ctx.restore();']
  ],read('ink-history.js'));
  adapt('inkpad.js',[
    ['for(const svg of stack.children)svg.setAttribute', "for(const svg of stack.querySelectorAll('svg.ink-page'))svg.setAttribute"],
    ['observer.observe(port);','observer.observe(port);InkHistory.mount(port);'],
    ['redo.length=0;sync();changed();',"redo.length=0;tool('undo').disabled=false;tool('redo').disabled=true;changed();"],
    ['requestAnimationFrame(fitHeight)','requestAnimationFrame(()=>InkPriority.later(fitHeight))']
  ]);
  adapt('written.css',['blank','grid','dots'].map(pattern=>{
    const selector=pattern==='blank'?'.ink-stack:not([data-pattern=blank])':'.ink-stack[data-pattern='+pattern+']';
    return [selector+' .ink-page{background-image',selector+' :is(.ink-page,.ink-sheet){background-image'];
  }));
  fs.appendFileSync(path.join(stage,'modules/written.css'),read('ink.css'));
};
