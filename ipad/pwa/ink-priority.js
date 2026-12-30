// Don't wait for a frame to show the tip. Only defer non-input work.
const InkPriority=(()=>{
  const pointers=new Set(),jobs=new Set();
  let timer;
  function drain(){
    clearTimeout(timer);timer=null;
    if(pointers.size)return;
    document.body.classList.remove('inking');
    for(const job of jobs)job();
    jobs.clear();
  }
  function later(job){
    if(timer||pointers.size)jobs.add(job);
    else job();
  }
  function end(e){
    if(!pointers.delete(e.pointerId)||pointers.size)return;
    timer=setTimeout(drain,140);
  }
  document.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.target.closest('.ink-scroll,.tool-ink'))return;
    pointers.add(e.pointerId);
    clearTimeout(timer);timer=null;
    if(document.body.classList.contains('inking'))return;
    document.body.classList.add('inking');
    // Finish the page transition before sampling SVG-relative coordinates.
    for(const screen of document.querySelectorAll('.page-screen')){
      for(const animation of screen.getAnimations?.()||[]){
        if(animation.playState==='running'&&Number.isFinite(animation.effect?.getTiming().duration))animation.finish();
      }
    }
  },true);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,end,true);
  function reset(){pointers.clear();drain();}
  window.addEventListener('blur',reset);
  window.addEventListener('pagehide',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});

  // Use a short bounded horizon. Reject a predicted event if it diverges
  // from the observed movement or belongs to another sample interval.
  function forecast(e,prev,last,lead,pixel){
    if(!prev||!lead||last.dt>30||last.speed<.08||last.alignment<.78)return;
    const confidence=Math.min(1,(last.alignment-.78)/.20);
    const speed=Math.min(last.speed,prev.speed*1.25);
    const horizon=Math.min(14,lead*.14+Math.min(4,last.dt*.25)*lead/100);
    const distance=Math.min(12,last.d*1.65,speed*horizon)*confidence;
    if(distance<.35)return;
    const dx=(last.x-prev.x)/last.d,dy=(last.y-prev.y)/last.d;
    if(e.pointerType==='pen'&&e.getPredictedEvents){
      let hint;
      try{hint=e.getPredictedEvents()?.[0];}catch{/* Fall back to the measured velocity. */}
      if(hint){
        const dt=hint.timeStamp-last.time,x=hint.clientX-last.x,y=hint.clientY-last.y;
        const d=Math.hypot(x,y);
        if(dt>0&&dt<=32&&d>.1&&x*dx+y*dy>.94*d){
          const k=Math.min(distance/d,horizon/dt*confidence);
          return pixel(last.x+x*k,last.y+y*k);
        }
      }
    }
    return pixel(last.x+distance*dx,last.y+distance*dy);
  }
  // Feed the same cubic handles as the vector original directly to Canvas.
  // Avoid formatting and then parsing an SVG string on every movement.
  function line(a,start,controls){
    const path=new Path2D();
    path.moveTo(a[start],a[start+1]);
    if(a.length===2)path.lineTo(a[0]+.01,a[1]+.01);
    else if(a.length===4)path.lineTo(a[2],a[3]);
    else for(let i=start;i<a.length-2;i+=2)path.bezierCurveTo(...controls(a,i));
    return path;
  }
  return {later,forecast,line};
})();
