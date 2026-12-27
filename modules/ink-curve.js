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
  // Sweep a circular nib along each cubic. Every segment has the same winding,
  // so overlapping joins and backtracking remain solid in both SVG and Canvas.
  function outline(a,radii,start,end){
    const r=i=>Math.min(24,Math.max(.08,Number(radii[i/2])||.08));
    if(!end){
      const radius=r(0),arc='a'+radius+' '+radius+' 0 1 0 ';
      return 'M'+(a[0]-radius)+' '+a[1]+arc+2*radius+' 0'+arc+(-2*radius)+' 0Z';
    }
    let d='';
    for(let i=start;i<end;i+=2){
      const x=a[i],y=a[i+1],u=a[i+2],v=a[i+3];
      const [p,q,s,t]=a.length===4?[x+(u-x)/3,y+(v-y)/3,u-(u-x)/3,v-(v-y)/3]:controls(a,i);
      const [ax,ay]=direction(y-q,p-x),[bx,by]=direction(t-v,u-s);
      const m=r(i),n=r(i+2);
      const point=(x,y)=>round(x)+' '+round(y);
      const side=(x,y,k,w)=>point(x+k*(ax*(1-w)+bx*w),y+k*(ay*(1-w)+by*w));
      const c1=(2*m+n)/3,c2=(m+2*n)/3;
      d+='M'+side(x,y,m,0)+'C'+side(p,q,c1,1/3)+' '+side(s,t,c2,2/3)+' '+side(u,v,n,1)
        +'A'+n+' '+n+' 0 0 0 '+side(u,v,-n,1)
        +'C'+side(s,t,-c2,2/3)+' '+side(p,q,-c1,1/3)+' '+side(x,y,-m,0)
        +'A'+m+' '+m+' 0 0 0 '+side(x,y,m,0)+'Z';
    }
    return d;
  }
  function path(a,start=0,end=a.length-2,radii){
    if(radii)return outline(a,radii,start,end);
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
  function writer(nodes,xy,rect,sx=1,sy=1,stroke,live){
    const prefs=InkFeel.read(),radii=stroke?.radii;
    let last,prev,start=0,tail=nodes,timeout,length=0,pressure=.5;
    const chunks=[],frozen=[],step=radii?48:128;
    // An SVG centerline has one initial move. Filled nib segments are
    // independent closed contours, so they can be joined without editing.
    const continuation=(d,from)=>!radii&&from?d.slice(d.indexOf('C')):d;
    const pixel=(x,y)=>[round((x-rect.left)*sx),round((y-rect.top)*sy)];
    function radius(e,speed,dt){
      const force=e.pointerType==='pen'&&e.pressure>0?e.pressure:.5;
      if(e.type!=='pointerup')pressure+=Math.min(1,dt/14)*(force-pressure);
      const strength=(pressure-.5)*prefs.pressure/100;
      const pencil=stroke.nib==='pencil';
      const flow=pencil ? .76+strength*.8 : 1.14+strength*1.45;
      const taper=pencil?1:.62+.38*Math.min(1,length/5);
      const velocity=1-Math.min(.32,speed*.22)*(pencil ? .45 : 1);
      return round(stroke.width*.5*Math.max(.22,flow*velocity*taper));
    }
    function add(e,final=false){
      const x=e.clientX,y=e.clientY;
      const distance=last?Math.hypot(x-last.x,y-last.y):Infinity;
      if(distance===0||(!final&&distance<(e.pointerType==='touch'?1:.6)))return;
      const dt=last?Math.max(1,e.timeStamp-last.time||8):16;
      const speed=last?distance/dt:0;
      let alignment=0;
      if(prev){
        const dx=last.x-prev.x,dy=last.y-prev.y;
        alignment=(dx*(x-last.x)+dy*(y-last.y))/(last.d*distance);
        // Centered smoothing removes small jitter without delaying the tip.
        const span=Math.max(distance,last.d);
        const fine=Math.max(0,Math.min(1,(4-span)/2));
        const gain=prefs.smooth/50*(1+.24*Math.min(1,speed)*fine);
        const k=Math.min(.48,gain*Math.min(.32,6/span**2))*Math.max(0,Math.min(1,(alignment-.12+.8*fine)*2));
        const t=last.d/(last.d+distance);
        const mx=prev.x+(x-prev.x)*t,my=prev.y+(y-prev.y)*t;
        const [u,v]=pixel(last.x+k*(mx-last.x),last.y+k*(my-last.y));
        xy[xy.length-2]=u;xy[xy.length-1]=v;
      }
      if(last)length+=distance;
      if(radii)radii.push(radius(e,speed,dt));
      xy.push(...pixel(x,y));
      prev=last;last={x,y,d:distance,time:e.timeStamp,speed,alignment,dt};
    }
    function forecast(){
      if(!prev||!prefs.lead||last.dt>32||last.alignment<.75||last.speed<.08)return;
      const confidence=Math.min(1,(last.alignment-.75)*5);
      const speed=Math.min(last.speed,prev.speed*1.3);
      const ahead=Math.min(10,prefs.lead*.12*speed,last.d*1.5)*confidence;
      if(ahead<.35)return;
      return pixel(last.x+ahead*(last.x-prev.x)/last.d,last.y+ahead*(last.y-prev.y)/last.d);
    }
    function render(prediction){
      // A prediction lives exclusively in this short-lived display buffer.
      const offset=Math.max(0,start-2);
      const a=prediction?xy.slice(offset):xy;
      const sizes=prediction?radii?.slice(offset/2):radii;
      const from=prediction?start-offset:start;
      if(prediction){a.push(...prediction);sizes?.push(sizes[sizes.length-1]);}
      const d=path(a,from,a.length-2,sizes);
      if(live)live.draw(d,a,from);
      else for(const node of tail)node.setAttribute('d',d);
    }
    function draw(e){
      const before=xy.length;
      if(e.type==='pointerup')add(e,true);
      else samples(e,add);
      if(xy.length===before)return;
      clearTimeout(timeout);
      // Freeze older chunks while writing. Reparse at most a short tail per event.
      while(xy.length-start>step+8){
        const d=path(xy,start,start+step,radii);
        frozen.push(continuation(d,start));
        tail=tail.map(node=>{
          node.setAttribute('d',d);
          const more=node.cloneNode(false);
          chunks.push(more);
          node.after(more);
          return more;
        });
        start+=step;
      }
      const prediction=e.type==='pointermove'&&forecast();
      render(prediction);
      if(prediction)timeout=setTimeout(()=>render(),32);
    }
    function finish(discard=false){
      clearTimeout(timeout);
      if(!discard){
        if(stroke?.nib==='fountain'&&length>5){
          let distance=0;
          for(let i=radii.length-1;i>0&&distance<5;i--){
            if(2*i<=start){frozen.pop();start-=step;}
            radii[i]=round(radii[i]*(.46+.54*distance/5));
            distance+=Math.hypot((xy[2*i]-xy[2*i-2])/sx,(xy[2*i+1]-xy[2*i-1])/sy);
          }
        }
        const d=frozen.join('')+continuation(path(xy,start,xy.length-2,radii),start);
        for(const node of nodes)node.setAttribute('d',d);
      }
      live?.close();
      for(const node of chunks)node.remove();
    }
    return {draw,finish};
  }
  return {writer,path,hitPoints};
})();
