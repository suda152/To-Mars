// Flatten only the settled prefix of dense, visible pages. Keep the original
// SVG paths off the render tree so zoom, recolouring and eviction are lossless.
const InkHistory=(()=>{
  const batch=64,keep=12,maxPixels=3400000;
  function mount(port){
    if(!window.IntersectionObserver||!window.Path2D)return;
    const stack=port.firstElementChild,near=new Set(),layers=new Map();
    let timer,working,closed=false;
    function release(svg){
      const layer=layers.get(svg);
      if(!layer)return;
      layers.delete(svg);
      if(working===layer)working=null;
      const {sheet,canvas,paths}=layer;
      if(sheet&&stack.contains(sheet)){
        svg.prepend(paths);
        sheet.replaceWith(svg);
      }
      canvas.width=canvas.height=0;
    }
    function request(){
      if(closed||timer)return;
      timer=setTimeout(()=>{timer=null;InkPriority.later(run);},working?12:80);
    }
    function create(svg){
      const {width,height}=svg.getBoundingClientRect();
      if(!width||!height||width*height>maxPixels)return;
      const dpr=Math.min(devicePixelRatio||1,3,Math.sqrt(maxPixels/(width*height)));
      const canvas=document.createElement('canvas');
      canvas.className='ink-history';canvas.setAttribute('aria-hidden','true');
      canvas.width=Math.ceil(width*dpr);canvas.height=Math.ceil(height*dpr);
      const ctx=canvas.getContext('2d');
      if(!ctx||ctx.isContextLost?.())return;
      ctx.scale(canvas.width/svg.viewBox.baseVal.width,canvas.height/svg.viewBox.baseVal.height);
      ctx.lineJoin=ctx.lineCap='round';
      const layer={svg,canvas,ctx,width,height,paths:document.createDocumentFragment()};
      layers.set(svg,layer);
      canvas.oncontextlost=()=>{if(layers.get(svg)===layer)release(svg);};
      return layer;
    }
    function paint(ctx,node){
      const fill=node.getAttribute('fill'),color=fill||node.getAttribute('stroke');
      ctx.fillStyle=ctx.strokeStyle=color==='#172d50'&&document.documentElement.classList.contains('dark')?'#d5e7ff':color;
      ctx.globalAlpha=Number(node.getAttribute('fill-opacity')||1);
      const d=new Path2D(node.getAttribute('d'));
      if(fill)ctx.fill(d);
      else {ctx.lineWidth=Number(node.getAttribute('stroke-width'));ctx.stroke(d);}
    }
    function run(){
      if(closed||!port.isConnected||document.hidden)return;
      // At most two full page buffers. High zoom uses the original vectors.
      for(const [svg,layer] of layers){
        if(!stack.contains(svg)||!near.has(svg)||Math.abs(svg.clientWidth-layer.width)>1||
            Math.abs(svg.clientHeight-layer.height)>1)release(svg);
      }
      if(!working){
        for(const svg of near){
          if(svg.childElementCount<batch+keep||!stack.contains(svg))continue;
          const layer=layers.get(svg)||(layers.size<2&&create(svg));
          if(layer){working=layer;break;}
        }
      }
      if(!working)return;
      const layer=working,{svg,ctx,canvas,paths}=layer;
      const until=performance.now()+2;
      try{
        while(svg.childElementCount>keep&&performance.now()<until){
          const node=svg.firstElementChild;
          if(!node.matches('path[d]')){release(svg);return;}
          paint(ctx,node);
          paths.append(node);
        }
        if(!layer.sheet){
          const sheet=layer.sheet=document.createElement('div');
          sheet.className='ink-sheet';
          svg.replaceWith(sheet);
          sheet.append(canvas,svg);
        }
        if(svg.childElementCount<=keep)working=null;
      }catch{
        // A memory-limited canvas or unsupported path must leave SVG usable.
        if(!layer.sheet)svg.prepend(paths);
        release(svg);return;
      }
      request();
    }
    const visibility=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(isIntersecting)near.add(target);else near.delete(target);
      }
      request();
    },{root:port});
    const resize=new ResizeObserver(()=>{
      if(!port.isConnected){
        closed=true;
        clearTimeout(timer);visibility.disconnect();resize.disconnect();changes.disconnect();theme.disconnect();
        for(const svg of layers.keys())release(svg);
        return;
      }
      request();
    });
    function observe(svg){visibility.observe(svg);resize.observe(svg);}
    resize.observe(port);
    for(const svg of stack.children)observe(svg);
    // Undo, erasing and clearing replace the whole page. Never replay a cache
    // from an old page over a replacement with the same page number.
    const changes=new MutationObserver(mutations=>{
      for(const m of mutations){
        for(const node of m.removedNodes){
          const svg=node.matches('svg')?node:node.querySelector('svg');
          if(!svg||stack.contains(svg))continue;
          near.delete(svg);release(svg);visibility.unobserve(svg);resize.unobserve(svg);
        }
        for(const node of m.addedNodes)if(node.matches('svg'))observe(node);
      }
      request();
    });
    changes.observe(stack,{childList:true});
    const theme=new MutationObserver(()=>{
      for(const svg of layers.keys())release(svg);
      request();
    });
    theme.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    port.addEventListener('pointerup',request,true);
    port.addEventListener('pointercancel',request,true);
  }
  return {mount};
})();
