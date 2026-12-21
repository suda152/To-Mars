// Word archives and PDF pages are read locally. Only the extracted text reaches the form.
const BankDocuments=(()=>{
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const inflate=s=>new Response(new Blob([decode(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const script=bytes=>URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  let library;
  async function pdfLibrary(){
    if(!library){
      const url=script(await inflate(MarsReaders.pdf));
      try{library=await import(url);}finally{URL.revokeObjectURL(url);}
    }
    return library;
  }
  class Maps{
    async fetch({name}){
      if(!Object.hasOwn(MarsReaders.maps,name))throw Error('缺少字体映射');
      return {cMapData:decode(MarsReaders.maps[name]),isCompressed:true};
    }
  }
  function lines(items,viewport){
    const spans=items.filter(i=>i.str?.trim()).map(i=>{
      const [x,y]=viewport.convertToViewportPoint(i.transform[4],i.transform[5]);
      return {x,y,w:i.width,h:i.height||12,text:i.str};
    }).sort((a,b)=>a.y-b.y);
    const rows=[];
    for(const span of spans){
      const row=rows.at(-1);
      if(row&&span.y-row.y<Math.max(2,Math.min(span.h,row.h)*.45))row.spans.push(span);
      else rows.push({y:span.y,h:span.h,spans:[span]});
    }
    return rows.map(row=>{
      let line='',right;
      for(const s of row.spans.sort((a,b)=>a.x-b.x)){
        if(right!==undefined&&s.x-right>Math.max(1,s.h*.14))line+=' ';
        line+=s.text;right=s.x+s.w;
      }
      return line.trim();
    }).join('\n');
  }
  async function scan(page,signal,visual=false){
    const base=page.getViewport({scale:1});
    const viewport=page.getViewport({scale:Math.min(3,1950/Math.max(base.width,base.height))});
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const task=page.render({canvasContext:canvas.getContext('2d'),viewport});
    const stop=()=>task.cancel();
    signal.addEventListener('abort',stop,{once:true});
    try{
      await task.promise;
      if(visual)return canvas.toDataURL("image/png");
      const blob=await new Promise(resolve=>canvas.toBlob(resolve));
      return await readLocalImage(blob,signal);
    }finally{
      signal.removeEventListener('abort',stop);canvas.width=canvas.height=1;
    }
  }
  async function pdf(bytes,signal,progress,force,visual){
    const lib=await pdfLibrary(),url=script(await inflate(MarsReaders.worker));
    const port=new Worker(url),worker=new lib.PDFWorker({port});
    const task=lib.getDocument({data:bytes,worker,CMapReaderFactory:Maps,useWorkerFetch:false,
      isEvalSupported:false,enableXfa:false,maxImageSize:16000000,useSystemFonts:true});
    let interrupt,timer;
    const failure=new Promise((_,reject)=>{interrupt=()=>reject(Error('PDF 读取中断'));});
    const stop=()=>{interrupt();port.terminate();};
    port.onerror=stop;
    signal.addEventListener('abort',stop,{once:true});
    const pictures=[];
    const pages=[],scanned=[],missing=[];
    let length=0;
    try{
      signal.throwIfAborted();
      timer=setTimeout(stop,30000);
      const document=await Promise.race([task.promise,failure]);
      clearTimeout(timer);
      if(document.numPages>200)throw Error('PDF 超过 200 页，请按章节拆分。');
      for(let n=1;n<=document.numPages;n++){
        signal.throwIfAborted();
        const count=n+' / '+document.numPages;
        progress('正在读取 PDF · '+count+' 页');
        const page=await Promise.race([document.getPage(n),failure]);
        let text='';
        try{
          if(!force){
            const content=await Promise.race([page.getTextContent().catch(()=>({items:[]})),failure]);
            text=lines(content.items,page.getViewport({scale:1})).replace(/^第\s*\d+\s*页(?:\s*共\s*\d+\s*页)?$/gm,'').trim();
          }
          if(visual){
            const url=await scan(page,signal,true);
            pictures.push({id:'P'+n,url,page:true,text});
            if(pictures.reduce((sum,p)=>sum+p.url.length,0)>64000000)throw Error('PDF 超过图像内存限制，请分批导入。');
            text='【P'+n+'】\n'+text;
          }else if(force||!text.replace(/[\d\s\-—]/g,'')||text.includes('�')){
            progress('本机识别扫描页 · '+count+'，请稍候');
            scanned.push(n);
            const recognized=await Promise.race([scan(page,signal).catch(()=>''),failure]);
            if(recognized)text=recognized;else missing.push(n);
          }
          pages.push(text);length+=text.length;
          if(length>1500000)throw Error('提取文字过多，请分批导入。');
        }finally{page.cleanup();}
      }
      return {pictures,text:pages.join('\n'),note:pages.length+' 页'+(scanned.length?'，OCR '+scanned.length+' 页':'')+(missing.length?'，第 '+missing.join('、')+' 页识别不完整':'')};
    }catch(err){
      if(err.name==='PasswordException')throw Error('PDF 有密码，请先在本机解密再导入。');
      if(err.message?.startsWith('PDF 超过')||err.message?.startsWith('提取文字'))throw err;
      throw Error('PDF 读取失败，请检查文件是否完整，或改用复制文本。');
    }finally{
      signal.removeEventListener('abort',stop);
      clearTimeout(timer);task.destroy().catch(()=>{});worker.destroy();port.terminate();URL.revokeObjectURL(url);
    }
  }
  // Isolate binary Word readers in a disposable worker. Never load document scripts or links.
  function unpack(){
    self.onmessage=({data})=>{
      try{
        if(data.type==='docx'){
          let total=0;
          const files=fflate.unzipSync(data.bytes,{filter:file=>{
            if(data.visual&&/^word\/(?:_rels\/document\.xml\.rels|media\/[^/]+\.(?:png|jpeg|jpg|webp|gif))$/i.test(file.name)){
              total+=file.originalSize;if(total>48000000)throw Error('Word 图片过大，请分批导入。');return true;
            }
            if(!/^word\/(document|numbering|styles)\.xml$/.test(file.name))return false;
            total+=file.originalSize;
            if(total>(data.visual?48000000:12582912))throw Error('Word 正文过大，请分批导入。');
            return true;
          }});
          if(!files['word/document.xml'])throw Error('未找到 Word 正文，请另存为 DOCX。');
          return postMessage({files});
        }
        // Word 97–2003 main story, decoded via FIB -> CLX -> PlcPcd.
        const cfb=CFB.read(data.bytes,{type:'array'});
        const stream=name=>{const data=CFB.find(cfb,name)?.content;return data&&Uint8Array.from(data);};
        const doc=stream('WordDocument');
        if(!doc)throw Error('文件加密或格式不兼容，请在 Word 中另存为未加密 DOCX。');
        const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
        const fib=view(doc),flags=fib.getUint16(10,true);
        if(flags&256)throw Error('请先移除 Word 文档密码。');
        const table=stream(flags&512?'1Table':'0Table'),t=view(table);
        const limit=fib.getUint32(76,true);
        let offset=fib.getUint32(418,true);
        while(table[offset]===1)offset+=3+t.getUint16(offset+1,true);
        if(table[offset]!==2)throw Error('旧版 DOC 排版不兼容，请另存为 DOCX。');
        const count=(t.getUint32(offset+1,true)-4)/12;
        if(!Number.isInteger(count)||count<1||count>100000)throw Error();
        offset+=5;
        let text='';
        for(let i=0;i<count;i++){
          const start=t.getUint32(offset+4*i,true),end=Math.min(limit,t.getUint32(offset+4*i+4,true));
          if(start>=limit)break;
          const fc=t.getUint32(offset+4*(count+1)+8*i+2,true),single=!!(fc&0x40000000);
          const pos=(fc&0x3fffffff)/(single?2:1);
          if(end<start||end>1500000||pos+(end-start)*(single?1:2)>doc.length)throw Error();
          text+=new TextDecoder(single?'windows-1252':'utf-16le').decode(doc.subarray(pos,pos+(end-start)*(single?1:2)));
        }
        postMessage({text:text.replace(/[\r\v\f\x07]/g,'\n').replace(/[\x00-\x08\x0e-\x1f]/g,'')});
      }catch(e){postMessage({error:/[\u4e00-\u9fff]/.test(e.message)?e.message:'Word 文档读取失败，请另存为 DOCX 或粘贴文字。'});}
    };
  }
  async function word(bytes,type,signal,visual){
    const url=script(new Blob([await inflate(MarsReaders[type]),'\n;('+unpack.toString()+')();']));
    const worker=new Worker(url);
    let timer;
    try{
      const result=await new Promise((resolve,reject)=>{
        signal.throwIfAborted();
        signal.addEventListener('abort',()=>reject(Error('读取已取消')),{once:true});
        timer=setTimeout(()=>reject(Error('Word 解包超时，请分批导入。')),20000);
        worker.onerror=()=>reject(Error('无法启动 Word 读取器。'));
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
        worker.postMessage({bytes,type,visual},[bytes.buffer]);
      });
      return result.files?xmlText(result.files,visual):{text:result.text,note:'旧版 Word 正文'};
    }finally{worker.terminate();clearTimeout(timer);URL.revokeObjectURL(url);}
  }
  function xmlText(files,visual){
    const parse=name=>{
      const data=files['word/'+name+'.xml'];
      if(!data)return null;
      const xml=new DOMParser().parseFromString(new TextDecoder().decode(data),'application/xml');
      if(xml.querySelector('parsererror')||xml.doctype)throw Error('Word 正文 XML 无法读取，请重新另存。');
      return xml;
    };
    const doc=parse('document'),numbering=parse('numbering'),styles=parse('styles');
    const all=(node,tag)=>Array.from(node?.getElementsByTagNameNS('*',tag)||[]);
    const first=(node,tag)=>node?.getElementsByTagNameNS('*',tag)[0];
    const attr=(node,k='val')=>node?.getAttribute('w:'+k)??node?.getAttribute(k);
    const pictures=[],links=new Map();
    if(visual){
      const rels=files['word/_rels/document.xml.rels'];
      if(rels)for(const rel of all(new DOMParser().parseFromString(new TextDecoder().decode(rels),'application/xml'),'Relationship')){
        const path=rel.getAttribute('Target')?.replace(/^\/?word\//,'');
        if(!path?.startsWith('media/')||!files['word/'+path])continue;
        const id='I'+(links.size+1),bytes=files['word/'+path];
        links.set(rel.getAttribute('Id'),{id,bytes,type:'image/'+path.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')});
      }
    }
    const styleIds=new Map(all(styles,'style').map(s=>[attr(s,'styleId'),first(s,'numPr')]));
    const defs=new Map(all(numbering,'abstractNum').map(s=>[attr(s,'abstractNumId'),s]));
    const nums=new Map(all(numbering,'num').map(s=>[attr(s,'numId'),s]));
    const counters=new Map();
    function prefix(p){
      const pr=first(p,'numPr')||styleIds.get(attr(first(p,'pStyle')));
      const id=attr(first(pr,'numId')),level=attr(first(pr,'ilvl'))||'0',key=id+'/'+level;
      if(!id||id==='0')return '';
      const num=nums.get(id),def=defs.get(attr(first(num,'abstractNumId')));
      const lvl=all(def,'lvl').find(v=>attr(v,'ilvl')===level);
      const kind=attr(first(lvl,'numFmt'))||'decimal';
      if(!['decimal','upperLetter','lowerLetter'].includes(kind))return '';
      const n=counters.get(key)??(Number(attr(first(num,'startOverride'))||attr(first(lvl,'start')))||1);
      counters.set(key,n+1);
      if(kind==='decimal')for(const k of counters.keys())if(k.startsWith(id+'/')&&Number(k.split('/')[1])>Number(level))counters.delete(k);
      return (kind==='decimal'?n:String.fromCharCode(65+(n-1)%26))+'. ';
    }
    function contents(n){
      switch(n.localName){
        case 'oMath':return Textbook.math(n);
        case 't':return n.textContent;
        case 'tab':return ' ';
        case 'br':case 'cr':return '\n';
        case 'del':return '';
        case 'drawing':case 'pict':{
          if(!visual)return '';
          const ref=first(n,'blip')?.getAttribute('r:embed')||first(n,'imagedata')?.getAttribute('r:id');
          const item=links.get(ref);
          if(!item)return '【无法提取的图形】';
          if(!pictures.includes(item))pictures.push(item);
          return '【'+item.id+'】';
        }
        case 'f':return '('+contents(first(n,'num'))+')/('+contents(first(n,'den'))+')';
        case 'sup':return '^('+Array.from(n.children,contents).join('')+')';
        case 'sub':return '_('+Array.from(n.children,contents).join('')+')';
        default:return Array.from(n.children,contents).join('');
      }
    }
    const tableText=new Map();
    for(const table of all(doc,'tbl')){
      const rows=all(table,'tr').map(tr=>all(tr,'tc').map(c=>all(c,'p').map(contents).join(' ').trim()));
      const header=rows[0]||[],title=header.findIndex(h=>/^(题干|题目|问题)$/.test(h));
      const cols=header.map(h=>h.replace(/^选项/,'').toUpperCase());
      if(title<0||!cols.includes('A')||!cols.includes('B'))continue;
      const paragraphs=all(table,'p');
      for(const p of paragraphs)tableText.set(p,'');
      tableText.set(paragraphs[0],rows.slice(1).map((cells,i)=>{
        const lines=[(cells[cols.indexOf('题号')]||i+1)+'. '+cells[title]];
        for(const key of 'ABCDEFGH'){
          const value=cells[cols.indexOf(key)];
          if(value)lines.push(key+'. '+value);
        }
        for(const field of ['答案','正确答案','解析','分类','知识点']){
          const value=cells[cols.indexOf(field)];
          if(value)lines.push(field+'：'+value);
        }
        return lines.join('\n');
      }).join('\n'));
    }
    const paragraphs=[];
    const blocks=all(doc,'p').filter(p=>p.namespaceURI?.includes('wordprocessingml')).map(p=>{
      if(tableText.has(p))return tableText.get(p);
      const line=contents(p).trim();
      const style=attr(first(p,'pStyle'))||'';
      const heading=style.match(/^(?:heading|标题)\s*(\d+)$/i)?.[1];
      paragraphs.push({text:line,style,heading,list:!!first(p,'numPr')});
      return line?prefix(p)+line:'';
    });
    const images=all(doc,'drawing').length+all(doc,'imagedata').length;
    const book=tableText.size?null:Textbook.extract(paragraphs);
    return {pictures,text:blocks.filter(Boolean).join('\n'),book,note:'Word 正文'+(images?'，含 '+images+' 个未导入的图片或对象':'')};
  }
  async function read(file,signal,progress,force=false,visual=false){
    if(file.size>30*1024*1024)throw Error('文档超过 30 MB，请按章节拆分。');
    const bytes=new Uint8Array(await file.arrayBuffer());
    signal.throwIfAborted();
    const header=String.fromCharCode(...bytes.slice(0,1024));
    const kind=header.includes('%PDF-')?'pdf':header.startsWith('PK')?'docx':bytes[0]===208&&bytes[1]===207?'doc':'';
    if(!kind)throw Error('请使用 DOC、DOCX 或 PDF 原文件，不能只修改扩展名。');
    const result=kind==='pdf'?await pdf(bytes,signal,progress,force,visual):await word(bytes,kind,signal,visual);
    if(!result.text.trim()&&!result.pictures?.length)throw Error('未提取到文字。图片版 Word 可先导出 PDF，再使用本机扫描识别。');
    if(result.text.length>1500000)throw Error('提取文字过多，请分批导入。');
    return {...result,kind};
  }
  return {read};
})();
