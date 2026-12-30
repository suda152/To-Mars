// One reusable transparent surface per pad. Its size follows the viewport,
// independent of the number of pages and the paper zoom.
const InkLive=(()=>{
  function layer(port){
    // Keep the desktop preview in the browser's normal composition pass.
    // Showing/hiding a desynchronized surface can flash the whole paper.
    const direct=document.body.classList.contains('android');
    const canvas=document.createElement('canvas');
    canvas.className='ink-live';
    if(direct)canvas.hidden=true;
    canvas.setAttribute('aria-hidden','true');
    port.append(canvas);
    let ctx;
    return (rect,sx,sy,stroke,color)=>{
      const w=port.clientWidth,h=port.clientHeight;
      if(!w||!h||typeof Path2D==='undefined')return;
      ctx??=canvas.getContext('2d',{alpha:true,desynchronized:direct});
      if(!ctx||ctx.isContextLost?.())return;
      const box=port.getBoundingClientRect();
      const x=rect.left-box.left-port.clientLeft,y=rect.top-box.top-port.clientTop;
      const ratio=Math.min(devicePixelRatio||1,3,Math.sqrt(3400000/(w*h)));
      const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
      if(canvas.width!==pw)canvas.width=pw;
      if(canvas.height!==ph)canvas.height=ph;
      canvas.style.left=port.scrollLeft+'px';
      canvas.style.top=port.scrollTop+'px';
      if(direct)canvas.hidden=false;
      ctx.save();
      ctx.setTransform(pw/w/sx,0,0,ph/h/sy,x*pw/w,y*ph/h);
      ctx.beginPath();ctx.rect(0,0,rect.width*sx,rect.height*sy);ctx.clip();
      ctx.lineCap=ctx.lineJoin='round';
      ctx.strokeStyle=ctx.fillStyle=color;
      ctx.lineWidth=stroke.width;
      ctx.globalAlpha=stroke.nib==='pencil' ? .72 : 1;
      let dirty;
      function draw(d,xy,start){
        if(dirty)ctx.clearRect(...dirty);
        let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,pad=stroke.width*2+3*sx;
        for(let i=start;i<xy.length;i+=2){
          const u=xy[i],v=xy[i+1];
          l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
          if(i>start)pad=Math.max(pad,Math.hypot(u-xy[i-2],v-xy[i-1])*.4+stroke.width*2+3*sx);
        }
        dirty=[l-pad,t-pad,r-l+pad*2,b-t+pad*2];
        const geometry=new Path2D(d);
        if(stroke.radii)ctx.fill(geometry);
        else ctx.stroke(geometry);
      }
      function close(){
        ctx.restore();
        ctx.clearRect(0,0,pw,ph);
        if(direct)canvas.hidden=true;
        // A scrolled preview must not keep the paper wide after zooming out.
        canvas.style.left=canvas.style.top='0px';
      }
      return {draw,close};
    };
  }
  return {layer};
})();
