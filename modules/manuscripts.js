// Store each question as a versioned document with independently numbered pages per part.
// The small index is committed in the same transaction, so localStorage can be repaired.
const Manuscripts=(()=>{
  let opening;
  const cache=new Map(),queues=new Map(),failed=new Set();
  function database(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open('tomars.manuscripts',1);
      req.onupgradeneeded=()=>{for(const name of ['papers','index'])req.result.createObjectStore(name);};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    }).catch(e=>{opening=null;throw e;});
    return opening;
  }
  async function transaction(mode,fn){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['papers','index'],mode);
      const result=fn(tx.objectStore('papers'),tx.objectStore('index'));
      tx.oncomplete=()=>resolve(result?.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  function identify(c,r,run){
    c.uid??=Assessment.uuid();r.uid??=Assessment.uuid();
    run.paperKey??=[c.uid,r.uid,run.id].join('/');
  }
  function key(run,id){return run.paperKey+'/'+(run.paperIds?.[id]??id);}
  function parts(run,q){return q.parts.filter(p=>!run.part||p.id===run.part);}
  function blank(p){return {id:p.id,pages:[[]],text:'',result:'',unit:p.numeric?.unit||'',scores:p.rubric.map(()=>null),reason:''};}
  function filled(a){return !!(a.text.trim()||a.result.trim()||a.pages.some(p=>p.length));}
  async function read(run,q){
    const k=key(run,q.id);
    if(cache.has(k))return cache.get(k);
    const saved=await transaction('readonly',s=>s.get(k));
    if(!saved&&run.written?.[q.id])throw Error('未找到原稿');
    const doc=saved||{key:k,revision:0,parts:parts(run,q).map(blank)};
    if(!cache.has(k))cache.set(k,doc);
    return cache.get(k);
  }
  function summary(doc){
    return {revision:doc.revision,submitted:doc.submitted,earned:doc.earned,max:doc.max,
      filled:doc.parts.some(filled),reason:[...new Set(doc.parts.map(a=>a.confirmedReason).filter(Boolean))].join('、')};
  }
  function apply(r,run,id,w){
    run.written??={};
    run.written[id]=w;
    if(w.submitted)Assessment.record(r,run,id,w.submitted);
  }
  function write(r,run,q,doc){
    const k=doc.key;
    doc.revision++;
    const snapshot=structuredClone(doc),w=summary(snapshot);
    const task=(queues.get(k)||Promise.resolve()).catch(()=>{}).then(async()=>{
      if(!r.runs.includes(run))return;
      await transaction('readwrite',(s,index)=>{s.put(snapshot,k);index.put(w,k);});
      if(!r.runs.includes(run))return;
      const previous=run.written?.[q.id];
      apply(r,run,q.id,w);
      // The durable index repairs newer revisions without rewriting the entire
      // localStorage profile on every pen stroke.
      const changed=!previous||['filled','submitted','earned','reason'].some(field=>previous[field]!==w[field]);
      if((changed||failed.has(k))&&!save())throw Error('索引写入失败');
      failed.delete(k);
    }).catch(e=>{failed.add(k);throw e;});
    queues.set(k,task);
    return task;
  }
  async function recover(){
    const entries=Library.attempts().filter(e=>e.run.paperKey);
    if(!entries.length)return;
    const [keys,values]=await Promise.all([transaction('readonly',(_,s)=>s.getAllKeys()),transaction('readonly',(_,s)=>s.getAll())]);
    const index=new Map(keys.map((k,i)=>[k,values[i]]));
    let changed=false;
    for(const {r,run} of entries)for(const id of run.ids){
      const w=index.get(key(run,id));
      if(w&&w.revision>(run.written?.[id]?.revision||0)){apply(r,run,id,w);changed=true;}
    }
    if(changed)save();
  }
  async function remove(run){
    if(!run.paperKey)return;
    const keys=run.ids.map(id=>key(run,id));
    await Promise.allSettled(keys.map(k=>queues.get(k)));
    await transaction('readwrite',(s,i)=>{for(const k of keys){s.delete(k);i.delete(k);cache.delete(k);failed.delete(k);queues.delete(k);}});
  }
  async function settle(){
    Written.flush();
    await Promise.all(queues.values());
    if(failed.size)throw Error('原稿尚未保存');
  }
  async function snapshot(){
    await settle();
    if(!Library.attempts().some(e=>e.run.paperKey))return [];
    return transaction('readonly',s=>s.getAll());
  }
  async function replace(docs,commit){
    await settle();
    await transaction('readwrite',(s,i)=>{
      try{
        s.clear();i.clear();
        for(const doc of docs){s.add(doc,doc.key);i.add(summary(doc),doc.key);}
        commit();
      }catch(e){s.transaction.abort();throw e;}
    });
    cache.clear();queues.clear();
  }
  return {identify,parts,read,write,remove,recover,filled,failed,snapshot,replace,key};
})();
