// Freehand samples are stored in page coordinates. Only the live input filter
// works in CSS pixels, so zooming or reopening a page never refilters a stroke.
const InkCurve=(()=>{
  const round=x=>Math.round(x*100)/100;
  function samples(e,accept){
    const batch=e.getCoalescedEvents?.();
    if(batch)for(const sample of batch)accept(sample);
    const last=batch?.[batch.length-1];
    if(!last||last.clientX!==e.clientX||last.clientY!==e.clientY)accept(e);
  }
  function direction(x,y){
    const d=Math.hypot(x,y)||1;
    return [x/d,y/d];
  }
  // Bisect the adjacent unit directions, independent of variations in speed.
  // A pronounced turn gets independent handles, preserving pen reversals.
  function handle(x,y,u,v,end){
    const dot=x*u+y*v;
    if(dot<=.25)return [x,y];
    const blend=Math.min(1,(dot-.25)/.35)*(end?-1:1);
    return direction(x+(u-x)*blend/2,y+(v-y)*blend/2);
  }
  function controls(a,i){
    const x=a[i],y=a[i+1],u=a[i+2],v=a[i+3];
    const [dx,dy]=direction(u-x,v-y);
    const before=i?direction(x-a[i-2],y-a[i-1]):null;
    const after=i+4<a.length?direction(a[i+4]-u,a[i+5]-v):null;
    const [ax,ay]=handle(dx,dy,...(before||after),!before);
    const [bx,by]=handle(dx,dy,...(after||before),!after);
    const d=Math.hypot(u-x,v-y)/3;
    return [round(x+ax*d),round(y+ay*d),round(u-bx*d),round(v-by*d),u,v];
  }
  function path(a,start=0,end=a.length-2){
    let d='M'+Number(a[start])+' '+Number(a[start+1]);
    if(!end)return d+'l.01 .01';
    if(a.length===4)return d+'L'+a[2]+' '+a[3];
    for(let i=start;i<end;i+=2)d+='C'+controls(a,i).join(' ');
    return d;
  }
  // Cache only the erase hit-test polyline, never a second copy in storage.
  const hitCache=new WeakMap();
  function hitPoints(stroke){
    const a=stroke.xy;
    if(!stroke.curve||a.length<6)return a;
    if(hitCache.has(stroke))return hitCache.get(stroke);
    const points=a.slice(0,2);
    for(let i=0;i<a.length-2;i+=2){
      const [x,y,u,v,b,c]=controls(a,i);
      const n=Math.min(64,Math.ceil(Math.hypot(b-a[i],c-a[i+1])/10));
      for(let j=1;j<n;j++){
        const t=j/n,s=1-t;
        points.push(s**3*a[i]+3*s*s*t*x+3*s*t*t*u+t**3*b,s**3*a[i+1]+3*s*s*t*y+3*s*t*t*v+t**3*c);
      }
      points.push(b,c);
    }
    hitCache.set(stroke,points);
    return points;
  }
  function writer(nodes,xy,rect,sx=1,sy=1){
    let last,prev,start=0,tail=nodes;
    const chunks=[];
    const pixel=(x,y)=>[round((x-rect.left)*sx),round((y-rect.top)*sy)];
    function add(e,final=false){
      const x=e.clientX,y=e.clientY;
      const distance=last?Math.hypot(x-last.x,y-last.y):Infinity;
      if(distance===0||(!final&&distance<(e.pointerType==='touch'?1:.6)))return;
      if(prev){
        const dx=last.x-prev.x,dy=last.y-prev.y;
        const dot=(dx*(x-last.x)+dy*(y-last.y))/(last.d*distance);
        // Centered smoothing removes small jitter without delaying the tip.
        const span=Math.max(distance,last.d);
        const fine=Math.max(0,Math.min(1,(4-span)/2));
        const k=Math.min(.32,6/span**2)*Math.max(0,Math.min(1,(dot-.12+.8*fine)*2));
        const t=last.d/(last.d+distance);
        const mx=prev.x+(x-prev.x)*t,my=prev.y+(y-prev.y)*t;
        const [u,v]=pixel(last.x+k*(mx-last.x),last.y+k*(my-last.y));
        xy[xy.length-2]=u;xy[xy.length-1]=v;
      }
      xy.push(...pixel(x,y));
      prev=last;last={x,y,d:distance};
    }
    function draw(e){
      const before=xy.length;
      if(e.type==='pointerup')add(e,true);
      else samples(e,add);
      if(xy.length===before)return;
      // Freeze older chunks while writing. Reparse at most a short tail per event.
      while(xy.length-start>136){
        const d=path(xy,start,start+128);
        tail=tail.map(node=>{
          node.setAttribute('d',d);
          const more=node.cloneNode(false);
          chunks.push(more);
          node.after(more);
          return more;
        });
        start+=128;
      }
      const d=path(xy,start);
      for(const node of tail)node.setAttribute('d',d);
    }
    function finish(){
      if(!start)return;
      const d=path(xy);
      for(const node of nodes)node.setAttribute('d',d);
      for(const node of chunks)node.remove();
    }
    return {draw,finish};
  }
  return {writer,path,hitPoints};
})();
