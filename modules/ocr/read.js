const readLocalImage=(()=>{
  // The worker owns the WASM heap. Terminating it releases both image and model memory.
  function workerCode(){
    self.onmessage=async ({data})=>{
      const inflate=async encoded=>{
        const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      };
      try{
        const [engine,wasm,eng,chi]=data.files;
        const url=URL.createObjectURL(new Blob([await inflate(engine)],{type:'text/javascript'}));
        try{importScripts(url);}finally{URL.revokeObjectURL(url);}
        const core=await self.TesseractCore({wasmBinary:await inflate(wasm),printErr:()=>{}});
        core.FS.writeFile('eng.traineddata',await inflate(eng));
        core.FS.writeFile('chi_sim.traineddata',await inflate(chi));
        const api=new core.TessBaseAPI();
        if(api.Init(null,'eng+chi_sim',1)!==0)throw Error();
        api.SetPageSegMode(6);
        const buf=core._malloc(data.pixels.length);
        core.HEAPU8.set(data.pixels,buf);
        api.SetImage(buf,data.width,data.height,4,data.width*4);
        if(api.Recognize(null)!==0)throw Error();
        self.postMessage({text:api.GetUTF8Text()});
      }catch{self.postMessage({error:true});}
    };
  }
  async function readImage(file,signal){
    if(!window.MarsOCR){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='./modules/ocr/data.js';
        script.onload=resolve;script.onerror=reject;
        document.head.append(script);
      });
    }
    if(signal.aborted)throw Error();
    const image=new Image();
    image.src=URL.createObjectURL(file);
    try{await image.decode();}finally{URL.revokeObjectURL(image.src);}
    if(signal.aborted)throw Error();
    const ratio=Math.min(1.5,2300/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    const width=canvas.width=Math.round(image.width*ratio),height=canvas.height=Math.round(image.height*ratio);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    ctx.drawImage(image,0,0,width,height);
    const pixels=ctx.getImageData(0,0,width,height).data;
    canvas.width=canvas.height=1;
    const src=`(${workerCode.toString()})();`;
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    let worker,timer;
    try{
      worker=new Worker(url);
      return await new Promise((resolve,reject)=>{
        timer=setTimeout(reject,90000);
        signal.addEventListener('abort',()=>reject(),{once:true});
        worker.onmessage=e=>e.data.error?reject():resolve(e.data.text.trim());
        worker.onerror=reject;
        worker.postMessage({files:window.MarsOCR,pixels,width,height},[pixels.buffer]);
      });
    }finally{
      clearTimeout(timer);
      if(worker)worker.terminate();
      URL.revokeObjectURL(url);
    }
  }
  return readImage;
})();
