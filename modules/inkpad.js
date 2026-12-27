const InkPad=(()=>{
  const width=900,height=1160,ovalSteps=96;
  const palette=['#172d50','#225fc5','#009985','#258238','#d44448','#df7419','#804dce','#be317d'];
  const names=['墨黑','蓝','青','绿','红','橙','紫','玫红'];
  let finger=false,weight=3,color=0,pattern='lines',finishActive,finishPhoto;
  const paperViews=new WeakMap();
  const variable=s=>s.curve&&Array.isArray(s.radii)&&s.radii.length*2===s.xy.length;
  function path(s){
    const xy=s.xy.map(Number);
    if(s.curve)return InkCurve.path(xy,0,xy.length-2,variable(s)?s.radii:null);
    if(s.oval&&xy.length===2*(ovalSteps+1)){
      // Opposite points give the two diameters. Keep xy for legacy readers.
      const rx=Math.abs(xy[0]-xy[ovalSteps])/2,ry=Math.abs(xy[ovalSteps/2+1]-xy[ovalSteps*1.5+1])/2;
      const arc='A'+rx+' '+ry+' 0 0 1 ';
      return 'M'+xy[0]+' '+xy[1]+arc+xy[ovalSteps]+' '+xy[1]+arc+xy[0]+' '+xy[1];
    }
    return 'M'+xy.join(' ')+'l.01 .01';
  }
  const paint=s=>Number.isInteger(s.color)&&palette[s.color]?palette[s.color]:palette[0];
  const appearance=s=>variable(s)?
    {stroke:'none',fill:paint(s),'fill-opacity':s.nib==='pencil' ? .72 : 1}:
    {stroke:paint(s),'stroke-width':Number(s.width)};
  function markup(s){
    const attrs=Object.entries(appearance(s)).map(([k,v])=>k+'="'+v+'"').join(' ');
    return '<path d="'+path(s)+'" '+attrs+'/>';
  }
  function beginStroke(svg,rect,h,stroke,preview,photo){
    if(preview){
      stroke.curve=true;
      const {nib}=InkFeel.read();
      if(nib!=='ball'){stroke.nib=nib;stroke.radii=[];}
    }
    const node=document.createElementNS('http://www.w3.org/2000/svg','path');
    for(const [key,value] of Object.entries(appearance(stroke)))node.setAttribute(key,value);
    svg.append(node);
    if(!preview)return {node};
    const sx=width/rect.width,sy=h/rect.height;
    const ink=!photo&&stroke.color===0&&document.documentElement.classList.contains('dark')?'#d5e7ff':paint(stroke);
    const writer=InkCurve.writer([node],stroke.xy,rect,sx,sy,stroke,preview(rect,sx,sy,stroke,ink));
    return {node,writer};
  }
  // The settings pad has no document, history or autosave.
  function trial(root){
    const h=390;
    root.innerHTML=`<div class="palm-row"><b>试写区 · 不保存</b><button type="button">清空</button></div>
      <div class="ink-scroll"><div class="ink-stack" data-pattern="dots">${page([],0,h)}</div></div>`;
    const port=root.querySelector('.ink-scroll'),svg=port.querySelector('svg');
    svg.setAttribute('aria-label','用手指或笔试写');
    const preview=InkLive.layer(port),rejectPalm=InkFeel.guard();
    let current;
    function end(discard){
      if(!current)return;
      current.writer.finish(discard);
      if(discard)current.node.remove();
      current=null;
    }
    port.onpointerdown=e=>{
      if(e.button!==0||rejectPalm(e))return;
      if(current?.touch&&e.pointerType==='pen')end(true);
      if(current)return;
      e.preventDefault();port.setPointerCapture(e.pointerId);
      const stroke={xy:[],color:0,width:7};
      current={id:e.pointerId,touch:e.pointerType==='touch',...beginStroke(svg,svg.getBoundingClientRect(),h,stroke,preview)};
      current.writer.draw(e);
    };
    port.onpointermove=e=>{
      if(e.pointerType==='pen')rejectPalm(e);
      if(current?.id===e.pointerId)current.writer.draw(e);
    };
    port.onpointerup=port.onpointercancel=port.onlostpointercapture=e=>{
      if(current?.id!==e.pointerId)return;
      if(e.type==='pointerup')current.writer.draw(e);
      end(false);
    };
    const clear=()=>{end(true);svg.replaceChildren();};
    root.querySelector('button').onclick=clear;
    root.closest('dialog').addEventListener('close',()=>{clear();root.remove();},{once:true});
  }
  function page(strokes,index,h=height,photo=''){
    return `<svg class="ink-page" viewBox="0 0 ${width} ${Number(h)}" data-page="${index}" aria-label="原稿第 ${index+1} 页">${photo?`<image href="${esc(photo)}" width="900" height="${Number(h)}" preserveAspectRatio="none"/>`:''}${strokes.map(markup).join('')}</svg>`;
  }
  const paperHeight=a=>Math.min(3600,Math.max(height,Number(a.paperHeight)||height));
  const pages=a=>a.pages.map((s,i)=>page(s,i,paperHeight(a))).join('');
  const overlay=a=>page(a.pages[0],0,a.height);
  function images(a){
    const height=paperHeight(a);
    return a.pages.map(strokes=>{
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
      ctx.lineJoin=ctx.lineCap='round';
      for(const s of strokes){
        ctx.fillStyle=ctx.strokeStyle=paint(s);ctx.lineWidth=s.width;
        ctx.globalAlpha=s.nib==='pencil' ? .72 : 1;
        const geometry=new Path2D(path(s));
        if(variable(s))ctx.fill(geometry);else ctx.stroke(geometry);
      }
      return c.toDataURL('image/png');
    });
  }
  const shapes={free:'手写',line:'直线',arrow:'箭头',circle:'圆',ellipse:'椭圆',rect:'矩形',triangle:'三角形'};
  // All tools emit the same page coordinates as pen strokes for erasing and export.
  function geometry(type,a,b,x,y){
    const dx=x-a,dy=y-b,r=Math.hypot(dx,dy);
    if(type==='line')return [a,b,x,y];
    if(type==='rect')return [a,b,x,b,x,y,a,y,a,b];
    if(type==='triangle')return [a,b,x,b,Math.round((x+a)/2),y,a,b];
    if(type==='arrow'){
      const k=Math.min(.35,24/(r||1)),u=x-dx*k,v=y-dy*k;
      return [a,b,x,y,u+dy*k*.5,v-dx*k*.5,x,y,u-dy*k*.5,v+dx*k*.5].map(Math.round);
    }
    const circle=type==='circle',cx=circle?a:a+dx/2,cy=circle?b:b+dy/2;
    const rx=circle?r:dx/2,ry=circle?r:dy/2,points=[];
    for(let i=0;i<ovalSteps;i++){
      const t=2*i*Math.PI/ovalSteps;
      points.push(Math.round((cx+rx*Math.cos(t))*100)/100,Math.round((cy+ry*Math.sin(t))*100)/100);
    }
    return [...points,points[0],points[1]];
  }
  function mount(root,a,changed,photo=''){
    let h=photo?a.height:paperHeight(a);
    root.innerHTML=`<div class="ink-tools">
      <button data-ink="pen" aria-expanded="false" title="点按选择笔色，长按左右滑动调粗细"><i></i><span></span>${icon('down',13)}</button>
      <button data-ink="shape" aria-expanded="false" aria-label="绘图工具"><span></span>${icon('down',13)}</button>
      <div class="ink-popup shape-options" hidden>
        ${Object.entries(shapes).map(([key,name])=>'<button type="button" data-shape="'+key+'">'+name+'</button>').join('')}
        <span>从圆心向外拖动画圆，其他图形从起点拖到终点。选手写恢复自由书写。</span>
      </div>
      <button data-ink="erase" aria-pressed="false">橡皮</button>
      <button data-ink="undo" aria-label="撤销">${icon('undo',19)}</button><button data-ink="redo" aria-label="重做">${icon('redo',19)}</button>
      <button data-ink="more-tools" aria-expanded="false">更多${icon('down',13)}</button><small></small>
      <div class="ink-popup pen-options" hidden>
        <div class="pen-row">${palette.map((v,i)=>`<button data-color="${i}" style="--swatch:${v}" aria-label="${names[i]}色笔"></button>`).join('')}</div>
        <div class="pen-row">${[1,3,5,8,12].map(n=>`<button data-size="${n}" aria-label="笔粗 ${n}"><i style="height:${n}px"></i></button>`).join('')}</div>
        <div class="pen-row"><input type="range" min="1" max="16" step=".5" aria-label="笔粗"><output></output></div>
        <div class="ink-feel"></div>
      </div>
      <div class="ink-popup extra-options" hidden>
        <select aria-label="纸张" ${photo?'hidden':''}><option value="lines">横线</option><option value="grid">方格</option><option value="dots">点阵</option><option value="blank">空白</option></select>
        <button data-ink="finger"></button><button data-ink="less" aria-label="缩小">−</button><button data-ink="fit">适宽</button><button data-ink="more" aria-label="放大">＋</button>
        <button data-ink="add" ${photo?'hidden':''}>＋ 加页</button><button data-ink="clear">清页</button>
      </div></div>
      <div class="ink-scroll"><div class="ink-stack">${photo?page(a.pages[0],0,h,photo):pages(a)}</div></div>`;
    const port=root.querySelector('.ink-scroll'),stack=port.firstElementChild;
    const preview=InkLive.layer(port),rejectPalm=InkFeel.guard();
    let resizeAfterStroke;
    if(!photo){
      // Grow the writing surface in portrait mode without shifting old strokes.
      function fitHeight(){
        if(!port.isConnected){observer.disconnect();return;}
        if(drawing){resizeAfterStroke=fitHeight;return;}
        if(!port.clientWidth)return;
        const target=Math.min(3600,Math.ceil(width*port.clientHeight/port.clientWidth));
        if(target>h+1){
          a.paperHeight=h=target;
          for(const svg of stack.children)svg.setAttribute('viewBox','0 0 '+width+' '+h);
        }
      }
      // A new viewBox can itself change the scrollport's intrinsic height.
      const observer=new ResizeObserver(()=>requestAnimationFrame(fitHeight));
      observer.observe(port);
    }
    let shape='free',zoom=1,eraser=false,drawing,gesture,selected=0;
    const fingers=new Map(),undo=[],redo=[];
    const tool=id=>root.querySelector('[data-ink="'+id+'"]');
    const size=root.querySelector('input'),paper=root.querySelector('select'),pen=tool('pen');
    const paletteBox=root.querySelector('.pen-options'),extra=root.querySelector('.extra-options');
    const shapeBox=root.querySelector('.shape-options');
    InkFeel.mount(root.querySelector('.ink-feel'),()=>{eraser=false;shape='free';sync();});
    function show(box){
      shapeBox.hidden=box!==shapeBox;
      tool('shape').setAttribute('aria-expanded',!shapeBox.hidden);
      paletteBox.hidden=box!==paletteBox;extra.hidden=box!==extra;
      pen.setAttribute('aria-expanded',!paletteBox.hidden);
      tool('more-tools').setAttribute('aria-expanded',!extra.hidden);
    }
    function setWidth(n){
      weight=Math.min(16,Math.max(1,Math.round(n*2)/2));eraser=false;sync();
    }
    size.oninput=()=>setWidth(+size.value);
    let hold,startX,startY,initial,drag=false;
    pen.onpointerdown=e=>{
      if(e.button||!e.isPrimary)return;
      drag=false;startX=e.clientX;startY=e.clientY;initial=weight;pen.setPointerCapture(e.pointerId);
      hold=setTimeout(()=>{drag=true;show(paletteBox);pen.classList.add('adjusting');},350);
    };
    pen.onpointermove=e=>{
      if(drag&&pen.hasPointerCapture(e.pointerId))setWidth(initial+(e.clientX-startX+startY-e.clientY)/10);
    };
    pen.onpointerup=pen.onpointercancel=pen.onlostpointercapture=()=>{clearTimeout(hold);pen.classList.remove('adjusting');};
    paper.value=pattern;stack.dataset.pattern=photo?'blank':pattern;
    paper.onchange=()=>{stack.dataset.pattern=pattern=paper.value;show();};
    function sync(){
      size.value=weight;
      tool('shape').querySelector('span').textContent=shape==='free'?'图形':shapes[shape];
      tool('shape').setAttribute('aria-pressed',!eraser&&shape!=='free');
      shapeBox.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shape===shape));
      pen.style.setProperty('--swatch',palette[color]);
      pen.querySelector('span').textContent=weight;
      root.querySelector('output').textContent=weight+' px';
      root.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.color===color));
      root.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===weight));
      pen.setAttribute('aria-pressed',!eraser);
      tool('erase').setAttribute('aria-pressed',eraser);
      tool('finger').textContent=finger?'手指可写':'仅笔书写';
      tool('undo').disabled=!undo.length;tool('redo').disabled=!redo.length;
      root.querySelector('small').textContent=photo?'':(selected+1)+' / '+a.pages.length+' 页';
    }

    function scale(value,x=port.clientWidth/2,y=port.clientHeight/2){
      const before=zoom;
      zoom=Math.min(4,Math.max(1,value));stack.style.width=zoom*100+'%';
      port.scrollLeft=(port.scrollLeft+x)*zoom/before-x;
      port.scrollTop=(port.scrollTop+y)*zoom/before-y;
    }
    function remember(index,before){
      undo.push({index,before});if(undo.length>80)undo.shift();
      redo.length=0;sync();changed();
    }
    function redraw(i){stack.children[i].outerHTML=page(a.pages[i],i,h,photo);}
    function showPage(index){
      // SVG pages do not expose HTMLElement.offsetTop.
      port.scrollTop=stack.children[index].getBoundingClientRect().top-stack.getBoundingClientRect().top;
    }
    function restore(from,to){
      if(!from.length)return;
      const {index,before}=from.pop();
      to.push({index,before:a.pages[index]});a.pages[index]=before;redraw(index);
      showPage(index);sync();changed();
    }
    port.onscroll=()=>{
      selected=Math.max(0,Math.min(a.pages.length-1,Math.floor((port.scrollTop+port.clientHeight/2)/(stack.firstElementChild.clientHeight+12))));
      sync();
    };
    root.querySelector('.ink-tools').onclick=e=>{
      finish();
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.color!==undefined){color=+b.dataset.color;eraser=false;sync();return;}
      if(b.dataset.size){setWidth(+b.dataset.size);return;}
      if(b===pen){if(drag){drag=false;return;}eraser=false;show(paletteBox.hidden?paletteBox:null);sync();return;}
      if(b===tool('shape')){show(shapeBox.hidden?shapeBox:null);return;}
      if(b.dataset.shape){shape=b.dataset.shape;eraser=false;}
      if(b===tool('more-tools')){show(extra.hidden?extra:null);return;}
      show();
      switch(b.dataset.ink){
        case 'erase':eraser=!eraser;break;
        case 'finger':finger=!finger;break;
        case 'undo':restore(undo,redo);break;
        case 'redo':restore(redo,undo);break;
        case 'clear':{const before=a.pages[selected];a.pages[selected]=[];redraw(selected);remember(selected,before);break;}
        case 'add':a.pages.push([]);stack.insertAdjacentHTML('beforeend',page([],a.pages.length-1,h));showPage(a.pages.length-1);changed();break;
        case 'fit':scale(1);break;
        case 'less':scale(zoom/1.25);break;
        case 'more':scale(zoom*1.25);break;
      }
      sync();
    };
    function finish(discard=false){
      if(!drawing)return;
      const {index,before,writer,pen}=drawing;drawing=null;
      if(pen)rejectPalm({pointerType:'pen'});
      writer?.finish(discard);
      if(discard){a.pages[index]=before;redraw(index);}
      else remember(index,before);
      if(resizeAfterStroke){requestAnimationFrame(resizeAfterStroke);resizeAfterStroke=null;}
    }
    if(!photo)finishActive=()=>{
      finish();
      if(port.isConnected)paperViews.set(a,{zoom,x:port.scrollLeft,y:port.scrollTop});
    };
    else{
      finishPhoto=finish;
      root.closest('dialog')?.addEventListener('close',()=>{
        finish(true);
        if(finishPhoto===finish)finishPhoto=null;
      },{once:true});
    }
    function intersects(s,x,y){
      const xy=InkCurve.hitPoints(s);
      for(let i=0;i<xy.length;i+=2){
        const u=xy[i],v=xy[i+1],dx=(xy[i+2]??u)-u,dy=(xy[i+3]??v)-v;
        const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
        if(Math.hypot(u+t*dx-x,v+t*dy-y)<19)return true;
      }
      return false;
    }
    function point(e){
      const {rect,index,stroke,node,writer}=drawing;
      if(writer)return writer.draw(e);
      const x=Math.round((e.clientX-rect.left)*width/rect.width),y=Math.round((e.clientY-rect.top)*h/rect.height);
      if(eraser){
        const old=a.pages[index];
        a.pages[index]=old.filter(s=>!intersects(s,x,y));
        if(old.length!==a.pages[index].length)redraw(index);
      }else{
        drawing.anchor??=[x,y];
        stroke.xy=geometry(shape,...drawing.anchor,x,y);
        if(shape==='circle'||shape==='ellipse')stroke.oval=true;
        node.setAttribute('d',path(stroke));
      }
    }
    function measure(){
      const [a,b=a]=fingers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
    }
    port.onpointerdown=e=>{
      if(rejectPalm(e)||drawing?.pen)return;
      show();
      if(Exams.live()&&Date.now()>=active.exam.deadline)return Exams.finish();
      const svg=e.target.closest('svg');
      if(!svg||e.button!==0)return;
      e.preventDefault();port.setPointerCapture(e.pointerId);
      if(e.pointerType==='touch'){
        fingers.set(e.pointerId,e);
        if(!finger||fingers.size>1){finish(true);gesture=measure();return;}
      }
      if(e.pointerType==='pen'){finish(true);fingers.clear();gesture=null;}
      if(drawing)return;
      const rect=svg.getBoundingClientRect();
      const index=+svg.dataset.page,before=a.pages[index],stroke={width:weight,color,xy:[]};
      drawing={index,before,stroke,rect,id:e.pointerId,pen:e.pointerType==='pen'};
      if(!eraser){
        Object.assign(drawing,beginStroke(svg,rect,h,stroke,shape==='free'?preview:null,photo));
        a.pages[index]=[...before,stroke];
      }
      selected=index;point(e);
    };
    port.onpointermove=e=>{
      if(e.pointerType==='pen')rejectPalm(e);
      if(fingers.has(e.pointerId))fingers.set(e.pointerId,e);
      if(gesture&&fingers.has(e.pointerId)){
        const next=measure(),rect=port.getBoundingClientRect();
        if(gesture.d&&next.d)scale(zoom*next.d/gesture.d,next.x-rect.left,next.y-rect.top);
        port.scrollBy(gesture.x-next.x,gesture.y-next.y);gesture=next;
      }else if(drawing?.id===e.pointerId)point(e);
    };
    port.onlostpointercapture=port.onpointerup=port.onpointercancel=e=>{
      if(drawing?.id===e.pointerId){
        if(e.type==='pointerup')point(e);
        finish(!!drawing.anchor&&e.type==='pointercancel');
      }
      if(fingers.delete(e.pointerId))gesture=fingers.size?measure():null;
    };
    const view=paperViews.get(a);
    if(view){
      scale(view.zoom,0,0);
      port.scrollTo(view.x,view.y);
    }
    sync();
  }
  return {mount,trial,pages,overlay,images,finish:()=>{finishPhoto?.();finishActive?.();}};
})();
