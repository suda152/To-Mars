// Keep the existing v1 stores. A string key holds an ordinary paper and
// [key, revision] holds a small edit in the same transaction as its index.
const InkStore=(()=>{
  const committed=new WeakMap();
  const range=k=>IDBKeyRange.bound([k],[k,[]]);
  // InkPad replaces page arrays on edit. Finished strokes are immutable.
  // Retain references only to the last committed version and queued edits.
  function version(doc){
    return {revision:doc.revision,pages:doc.parts.map(p=>p.pages.map(page=>page.slice()))};
  }
  function capture(doc){
    const meta=structuredClone({...doc,parts:doc.parts.map(p=>({...p,pages:[]}))});
    return {doc,meta,state:version(doc)};
  }
  function put(store,index,{doc,meta,state}){
    const key=meta.key,prev=committed.get(doc);
    // Read the index before the queued puts in this same IDB transaction.
    // Two open windows must never fork the log or overwrite a newer paper.
    const guard=index.get(key);
    guard.onsuccess=()=>{
      if((guard.result?.revision??0)!==(prev?.revision??0)){
        store.transaction.abort();
        toast('其他窗口已更改原稿。请先保留本页未保存的内容，再重新打开。');
      }
    };
    // A long text answer should not be duplicated in every pen record.
    state.header=JSON.stringify({...meta,revision:0});
    const edits=[];
    let full=!prev||meta.submitted||state.pages.length!==prev.pages.length;
    if(!full)for(const [part,list] of state.pages.entries()){
      if(list.length!==prev.pages[part].length){full=true;break;}
      for(const [page,after] of list.entries()){
        const before=prev.pages[part][page];
        // Clearing, erasing or replacing a page checkpoints the document,
        // reclaiming its old log. Ordinary strokes append just the new ink.
        if(after.length<before.length){full=true;break;}
        let n=0;
        while(n<before.length&&before[n]===after[n])n++;
        if(n!==before.length){full=true;break;}
        if(after.length>n)edits.push({part,page,from:n,strokes:after.slice(n)});
      }
      if(full)break;
    }
    if(full||!edits.length){
      meta.parts.forEach((p,i)=>p.pages=state.pages[i]);
      store.put(meta,key);
      store.delete(range(key));
    }else{
      const row={paper:key,previous:prev.revision,revision:state.revision,edits};
      if(prev.header!==state.header)row.meta=meta;
      store.add(row,[key,state.revision]);
    }
    // An abort must leave the comparison point unchanged, including when
    // another stroke is already queued or the user retries the failed save.
    store.transaction.addEventListener('complete',()=>committed.set(doc,state),{once:true});
  }
  function replay(doc,rows){
    for(const row of rows){
      if(!doc||row.paper!==doc.key||row.previous!==doc.revision||row.revision<=doc.revision)
        throw Error('原稿增量不连续');
      const next=row.meta||doc;
      if(row.meta){
        if(next.key!==doc.key||next.parts.length!==doc.parts.length)throw Error('原稿信息不一致');
        next.parts.forEach((p,i)=>p.pages=doc.parts[i].pages);
      }
      next.revision=row.revision;
      for(const {part,page,from,strokes} of row.edits){
        const list=next.parts[part].pages[page];
        if(list.length!==from)throw Error('笔迹位置不一致');
        for(const stroke of strokes)list.push(stroke);
      }
      doc=next;
    }
    return doc;
  }
  async function read(transaction,key){
    let rows;
    const base=await transaction('readonly',store=>{
      rows=store.getAll(range(key));
      return store.get(key);
    });
    const doc=replay(base,rows.result);
    if(doc)committed.set(doc,version(doc));
    return doc;
  }
  function flatten(records){
    const docs=new Map();
    // IDB orders all string keys before array keys, then by revision.
    for(const entry of records){
      if(typeof entry.key==='string')docs.set(entry.key,entry);
      else docs.set(entry.paper,replay(docs.get(entry.paper),[entry]));
    }
    return [...docs.values()];
  }
  return {capture,put,read,flatten,range};
})();
