// Home scenes are drawn once at a fixed resolution. Only the current full-size
// artwork and the small setting thumbnails are retained.
const HomeArt=(()=>{
  const scenes={
    contour:[1050,360,contour],jade:[1000,400,jade],
    ridges:[1280,380,ridges],wave:[850,250,wave]
  };
  const previews=new Map();
  let current,art;
  function render(id,scale){
    const [w,h,draw]=scenes[id],canvas=document.createElement('canvas');
    canvas.width=w*scale;canvas.height=h*scale;
    const c=canvas.getContext('2d');
    c.scale(scale,scale);
    draw(c,w,h);
    return canvas;
  }
  function paint(canvas,id){
    if(current!==id){art=render(id,2);current=id;}
    canvas.width=art.width;canvas.height=art.height;
    canvas.getContext('2d').drawImage(art,0,0);
  }
  function preview(canvas,id){
    canvas.width=180;canvas.height=106;
    if(!previews.has(id)){
      const source=id===current?art:render(id,1);
      const target=document.createElement('canvas');
      target.width=canvas.width;target.height=canvas.height;
      const c=target.getContext('2d');
      const crop={contour:.28,ridges:.55,wave:.54,jade:.77}[id];
      const w=source.width*crop,h=source.height*(id==='contour' ? .54 : 1);
      const left=(source.width-w)*(id==='ridges' ? .17 : .5);
      c.drawImage(source,left,0,w,h,0,0,canvas.width,canvas.height);
      previews.set(id,target);
    }
    canvas.getContext('2d').drawImage(previews.get(id),0,0);
  }

  // Smooth, closed contour lines from a multi-scale elevation field.
  function contour(c,w,h){
    let state=217;
    const grid=Float32Array.from({length:128*128},()=>{
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    });
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y),index=j*128+i;
      let u=x-i,v=y-j;
      u*=u*(3-2*u);v*=v*(3-2*v);
      return (1-v)*((1-u)*grid[index]+u*grid[index+1])+
             v*((1-u)*grid[index+128]+u*grid[index+129]);
    }
    const step=2,n=w/step+1;
    function row(y){
      const values=new Float32Array(n);
      for(let i=0;i<n;i++){
        const x=i*step;
        const u=x*1.31+54+32*noise(x/44,y/44)+9*noise(x/14,y/14);
        const v=y*1.31+35+32*noise(x/39+3,y/39+6)+8*noise(x/14+10,y/14);
        values[i]=noise(u/109,v/109)*8+noise(u/47,v/47)*3.7+
          noise(u/23,v/23)*1.6+noise(u/13,v/13)*.59;
      }
      return values;
    }
    c.beginPath();
    let top=row(0);
    for(let y=0;y<h;y+=step){
      const bottom=row(y+step);
      for(let i=0;i<n-1;i++){
        const a=top[i],b=top[i+1],d=bottom[i],e=bottom[i+1],x=i*step;
        const max=Math.max(a,b,d,e);
        for(let level=Math.floor(Math.min(a,b,d,e))+1;level<=max;level++){
          const points=[];
          if((a<level)!==(b<level))points.push(x+step*(level-a)/(b-a),y);
          if((b<level)!==(e<level))points.push(x+step,y+step*(level-b)/(e-b));
          if((d<level)!==(e<level))points.push(x+step*(level-d)/(e-d),y+step);
          if((a<level)!==(d<level))points.push(x,y+step*(level-a)/(d-a));
          for(let p=0;p<points.length;p+=4){
            c.moveTo(points[p],points[p+1]);c.lineTo(points[p+2],points[p+3]);
          }
        }
      }
      top=bottom;
    }
    c.lineCap='round';c.strokeStyle='#758385';c.lineWidth=1.25;c.stroke();
  }

  // Each ridge is a cubic spline lit by a separate band of colour.
  function jade(c,w,h){
    // Keep the sky transparent so the mountains share the page's base colour.
    function layer(points,colors,shadows=[]){
      c.save();c.beginPath();c.moveTo(...points[0]);
      for(let i=1;i<points.length;i++){
        const a=points[i-2]||points[0],b=points[i-1],d=points[i],e=points[i+1]||d;
        c.bezierCurveTo(b[0]+(d[0]-a[0])*.15,b[1]+(d[1]-a[1])*.15,
                        d[0]-(e[0]-b[0])*.15,d[1]-(e[1]-b[1])*.15,...d);
      }
      c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.clip();
      const grad=c.createLinearGradient(0,0,w,0);
      for(const [x,col] of colors)grad.addColorStop(x,col);
      c.fillStyle=grad;c.fillRect(0,0,w,h);
      for(const [x,y,r,col] of shadows){
        const spot=c.createRadialGradient(x,y,0,x,y,r);
        spot.addColorStop(0,col);spot.addColorStop(1,col.slice(0,7)+'00');
        c.fillStyle=spot;c.fillRect(0,0,w,h);
      }
      c.restore();
    }
    layer([[0,155],[78,147],[137,108],[176,139],[198,123],[231,162],[288,169],[352,138],[399,81],[427,71],[460,78],[482,75],[518,114],[577,143],[614,190],[670,200],[718,230],[800,167],[906,109],[956,70],[1000,101]],
      [[0,'#6d939449'],[.33,'#80a4a737'],[.56,'#71939d46'],[.87,'#67959951'],[1,'#60908d54']]);
    layer([[0,204],[67,182],[112,143],[153,148],[201,181],[236,174],[290,130],[326,154],[378,174],[416,219],[465,193],[498,214],[581,233],[667,255],[730,229],[824,193],[904,140],[945,156],[1000,117]],
      [[0,'#86ada391'],[.14,'#89b0a893'],[.27,'#75989674'],[.47,'#7c9ea47c'],[.68,'#779b9b73'],[1,'#8cadab95']]);
    layer([[0,172],[32,158],[62,169],[108,139],[134,147],[178,183],[210,185],[241,209],[276,209],[319,171],[350,193],[374,199],[430,239],[477,210],[504,224],[540,193],[566,222],[601,215],[672,262],[744,227],[787,198],[828,182],[877,140],[923,169],[1000,127]],
      [[0,'#618f87'],[.13,'#679a90'],[.24,'#88ada6'],[.32,'#a4bdb7'],[.43,'#87a8a4'],[.55,'#79a39c'],[.68,'#659290'],[.91,'#639d94'],[1,'#78a399']],
      [[196,300,182,'#325d5da6'],[370,262,95,'#3d6c719c'],[840,314,216,'#3768678a']]);
    layer([[0,297],[79,257],[134,218],[170,199],[209,223],[239,222],[288,253],[327,248],[369,257],[409,234],[482,247],[546,277],[618,308],[667,267],[705,249],[737,242],[759,216],[810,205],[843,229],[894,256],[919,231],[969,161],[1000,145]],
      [[0,'#609d92'],[.18,'#528e83'],[.33,'#50877f'],[.6,'#588582'],[.77,'#5b8b83'],[1,'#537f7a']],
      [[249,321,161,'#1d494bc9'],[690,390,214,'#163443ee'],[990,181,108,'#99c2b386']]);
    layer([[0,293],[62,279],[127,272],[180,259],[235,303],[291,286],[312,291],[330,267],[365,210],[392,198],[444,226],[470,224],[504,253],[532,295],[564,378],[612,440]],
      [[0,'#527e7b'],[.35,'#3b8076'],[.53,'#2c7066'],[.7,'#345f65'],[1,'#153d46']],
      [[494,397,163,'#092c3dc7'],[390,202,135,'#a7ceac58'],[70,367,240,'#1447538a']]);
    layer([[0,269],[41,249],[81,251],[134,282],[198,298],[231,290],[261,296],[312,281],[348,313],[427,346],[479,347],[510,367],[541,369],[592,426]],
      [[0,'#24585b'],[.28,'#245953'],[.46,'#375f5c'],[1,'#245865']],
      [[62,223,126,'#69a38c99'],[210,357,165,'#1c5d5973']]);
    layer([[0,359],[60,340],[112,306],[157,309],[236,357],[276,423]],
      [[0,'#153843'],[.18,'#164e4b'],[1,'#285457']],[[117,287,98,'#82b49c5c']]);
    layer([[0,405],[317,407],[408,360],[466,368],[530,430]],
      [[0,'#1d494b'],[.38,'#274f55'],[.52,'#133d42'],[1,'#226a60']]);
  }


  function ridges(c,w,h){
    c.lineJoin=c.lineCap='round';
    let seed=38917;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function fracture(a,b,x,y,rough){
      const len=Math.hypot(x-a,y-b);
      if(len<4){c.lineTo(x,y);return}
      const r=.37+rnd()*.26;
      const d=(rnd()-.5)*Math.min(len,44)*rough;
      const mx=a+(x-a)*r-(y-b)*d/len,my=b+(y-b)*r+(x-a)*d/len;
      fracture(a,b,mx,my,rough);
      fracture(mx,my,x,y,rough);
    }
    function line(coords,opacity=.52,weight=1,rough=.12,opaque=false){
      c.beginPath();
      c.moveTo(coords[0],coords[1]);
      for(let i=2;i<coords.length;i+=2)fracture(coords[i-2],coords[i-1],coords[i],coords[i+1],rough);
      c.strokeStyle='rgba(57,89,103,'+opacity+')';c.lineWidth=weight;c.stroke();
      if(opaque){
        c.lineTo(w,h);c.lineTo(0,h);c.closePath();
        c.globalCompositeOperation='destination-out';
        c.fillStyle='#000';c.fill();
        c.globalCompositeOperation='source-over';c.stroke();
      }
    }
    function alpine(x,y,scale,mirror=1){
      c.save();c.translate(x,y);c.scale(mirror*scale,scale);
      line([0,0,-4,14,-13,22,-10,27,-30,47,-42,54,-61,74],.65,1.24,.15);
      line([-9,25,-8,34,-18,51,-20,59],.45,1,.14);
      line([-24,20,-31,33,-41,37,-56,52,-74,61],.5,1,.17);
      line([0,0,11,25,21,32,36,58,54,71],.5,1.3,.12);
      line([12,26,14,40,28,59,39,64],.46,.95,.13);
      line([36,32,47,49,70,67],.45,1,.12);
      line([46,47,74,59,78,64,110,80],.42,.94,.17);
      line([-4,38,6,52,6,61,18,80],.34,.95,.14);
      line([-16,54,-41,80,-68,91],.45,.98,.14);
      for(let j=0;j<7;j++){
        const t=j*3;
        line([3+t*.3,15+t,1+t*.22,26+t,4+t*.5,30+t],.29,.83,.16);
        line([31+t,37+t*.8,44+t,57+t*.65],.3,.92,.12);
      }
      c.restore();
    }
    c.beginPath();c.arc(304,64,27,0,2*Math.PI);
    c.strokeStyle='#b88c5f';c.lineWidth=1.35;c.stroke();
    line([-10,123,50,98,95,110,151,84,193,90,232,56,247,62,269,55,299,78,337,72,403,100,514,77,552,45,571,53,612,36,674,61,730,51,807,31,843,41,883,44,911,69,940,57,996,82,1046,66,1116,101,1202,89,1290,62],.42,1.12,.16,true);
    alpine(807,31,.65,-1);
    line([-10,99,45,116,87,133,142,109,178,121,209,98,249,111,301,84,321,86,338,69,354,70,383,48,394,50,424,22,442,38,457,44,475,62,489,65,517,91,532,93,559,112,590,118,641,100,692,81,718,81,749,66,777,84,840,93,913,45,932,61,961,70,979,94,1064,127,1131,139,1178,125,1220,99,1238,102,1261,79,1290,88],.83,1.4,.145,true);
    alpine(424,22,1.08);alpine(913,45,.73,-1);alpine(1261,79,.75);
    line([383,48,362,81,331,99,295,110],.6,1.03,.16);
    line([476,65,495,96,516,111,526,127,552,144],.74,1.25,.15);
    line([495,96,523,113,545,120,558,134],.48,.95,.17);
    line([424,90,466,132,509,160,533,164,552,182],.44,.93,.1);
    line([0,169,30,150,80,169,152,185,241,155,310,193,364,176,412,140,451,151,480,136,534,159,588,195,639,206,698,171,754,160,813,188,864,141,980,205,1104,192,1185,151,1210,143,1245,113,1280,120],.68,1.25,.105,true);
    alpine(1245,113,.93,-1);
    line([480,136,502,162,534,185,560,197],.56,1,.15);
    line([1245,113,1221,153,1176,188],.48,.94,.15);
    line([-10,196,47,219,85,210,163,243,250,197,299,211,387,174,453,212,512,216,590,254,668,271,786,229,846,241,957,216,1062,254,1164,181,1199,201,1232,172,1250,174,1289,146],.6,1.36,.103,true);
    line([-10,229,50,203,127,230,198,234,252,261,352,237,379,239,441,207,467,230,493,236,514,258,542,263,580,288,651,298,716,281,762,277,869,312,971,252,1020,266,1118,209,1141,221,1181,207,1228,210,1290,188],.84,1.48,.091,true);
    line([441,207,459,239,489,254,506,274,576,305],.51,1.24,.13);
    line([456,224,474,245,499,254,515,273,571,292],.44,1,.11);
    line([-10,261,60,249,119,268,220,275,319,245,357,261,433,270,477,287,519,309,581,291,617,297,668,315,750,326,817,310,887,310,971,274,1015,279,1081,241,1118,258,1160,251,1202,226,1223,230,1289,202],.75,1.29,.08,true);
    line([-10,277,41,293,131,286,208,323,282,290,367,288,454,319,508,324,612,301,697,326,773,352,890,320,1056,315,1103,291,1155,283,1208,244,1247,248,1289,230],.67,1.15,.068,true);
    line([-10,322,77,288,134,304,230,321,363,318,415,307,531,350,733,347,805,364,1003,306,1130,328,1289,251],.54,1.1,.068,true);
  }
  function wave(c){
    c.translate(510,125);
    function line(x,y,u,v){
      c.moveTo(x,y); c.lineTo(u,v);
    }
    c.strokeStyle='rgba(57,98,132,.12)';
    c.lineWidth=.8;
    c.beginPath();
    for(let i=-17;i<=11;i++)line(i*30,-125,i*30,125);
    for(let i=-4;i<=4;i++)line(-510,i*30,340,i*30);
    c.stroke();

    c.strokeStyle='rgba(37,79,118,.56)';
    c.lineWidth=1;
    c.beginPath();
    line(-450,0,305,0); line(298,-3,305,0); line(298,3,305,0);
    line(-240,96,-240,-96); line(-243,-89,-240,-96); line(-237,-89,-240,-96);
    for(let x=-420;x<=285;x+=15)line(x,0,x,x%30===0?6:3);
    for(let y=-75;y<=75;y+=15)line(-240,y,y%30===0?-246:-243,y);
    c.stroke();
    c.font='italic 19px Georgia, serif';
    c.fillStyle='#375e80';
    c.fillText('ψ(x, t)',-229,-82);
    c.fillText('x',310,5);

    const envelope=x=>99*Math.exp(-((x/148)**2));
    function trace(fn,ink,width){
      c.beginPath();
      for(let x=-420;x<=285;x++)c.lineTo(x,fn(x));
      c.strokeStyle=ink;
      c.lineWidth=width;
      c.stroke();
    }
    c.setLineDash([5,5]);
    for(const side of [-1,1])trace(x=>side*envelope(x),'#6789a6',1.1);
    c.setLineDash([]);
    const wave=(x,t)=>-envelope(x)*Math.cos(x*Math.PI/68+t);
    const ink=c.createLinearGradient(-210,0,200,0);
    ink.addColorStop(0,'#277a94');
    ink.addColorStop(.55,'#215894');
    ink.addColorStop(1,'#4c5b99');
    for(let i=28;i>=1;i--){
      c.globalAlpha=.12+.42*(1-i/28);
      trace(x=>wave(x,i*.066),ink,.95);
    }
    c.globalAlpha=1;
    trace(x=>wave(x,0),ink,2.1);
    for(let x=-136;x<=136;x+=68){
      c.beginPath();
      c.arc(x,wave(x,0),3.6,0,Math.PI*2);
      c.fillStyle='#dce7ea';
      c.fill();
      c.lineWidth=2;
      c.stroke();
    }
  }
  return {paint,preview};
})();
