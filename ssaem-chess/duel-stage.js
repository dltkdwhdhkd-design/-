// The vaulted assembly hall. All coordinates are in the cutscene's 1280 × 640 frame.
const W=1280,H=640,PI=Math.PI,TAU=2*PI,{sin,cos}=Math;
let cache;
function sheet(){
  const el=typeof OffscreenCanvas==='function'?new OffscreenCanvas(W,H):document.createElement('canvas');
  el.width=W;el.height=H;
  return el;
}
function paint(){
  const src=sheet(), c=src.getContext('2d');
  let seed=987;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const grad=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g;
  };
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const poly=(col,...points)=>{
    c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=col;c.fill();
  };
  const line=(col,width,...points)=>{
    c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.strokeStyle=col;c.lineWidth=width;c.stroke();
  };
  const oval=(x,y,r,h,fill,stroke,w=1)=>{
    c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  };
  function glow(x,y,r,h,col){
    c.save();c.translate(x,y);c.scale(r,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');
    rect(-1,-1,2,2,g);c.restore();
  }
  function arch(x,y,w,bottom){
    c.beginPath();c.moveTo(x-w,bottom);c.lineTo(x-w,y+w*1.71);
    c.bezierCurveTo(x-w,y+w*.71,x-w*.37,y+w*.3,x,y);
    c.bezierCurveTo(x+w*.37,y+w*.3,x+w,y+w*.71,x+w,y+w*1.71);
    c.lineTo(x+w,bottom);
  }
  function frame(x,y,w,h,shade,thickness){
    arch(x,y,w,h);c.strokeStyle=shade;c.lineWidth=thickness;c.stroke();
  }
  // Leaded lancets. Each pane has variations in sunset colour and glass tint.
  function windowBay(x,y,w,bottom){
    const lead='#112e44';
    frame(x,y-27,w+17,bottom,'#071223',26);
    frame(x,y-33,w+22,bottom,'#37506a',4);
    frame(x,y-20,w+12,bottom,'#284157',14);
    frame(x,y-13,w+8,bottom,'#a7754e',2.5);
    frame(x,y,w,bottom,'#0b202e',12);
    c.save();arch(x,y,w,bottom);c.clip();
    const amber=x<650;
    rect(x-w,y,w*2,bottom-y,grad(x,y,x,bottom,'#195a78','#468999',amber?'#f7d69c':'#85c0c4',amber?'#ec905e':'#ecad6b','#495570'));
    for(let i=-6;i<=6;i++)for(let j=0;j<17;j++){
      const u=x+i*w/5+(j%2)*w/10,v=y+j*21;
      poly(['#e9f2ce24','#fff6cd14','#2b527434','#20566c44','#f6b06e4d'][Math.floor(random()*5)],
        u-w/10,v,u,v-21,u+w/10,v,u,v+21);
    }
    for(const q of [-1,1])for(let k=-13;k<=13;k++)
      line('#082d4455',1,x+k*23,y,x+k*23+q*180,y+320);
    for(let j=-1;j<=1;j++){
      const b=x+j*w*.64;
      frame(b,y+w*(j===0?.84:1.36),w*.314,bottom,lead,6);
      frame(b,y+w*(j===0?.92:1.44),w*.26,bottom,'#ecbb6e96',1.4);
      for(let k=0;k<3;k++){
        const v=bottom-33-k*50;
        poly(k===1?'#345f7388':'#d8a05270',b-9,v,b,v-16,b+9,v,b,v+16);
        line(lead,2,b-9,v,b,v-16,b+9,v,b,v+16,b-9,v);
      }
    }
    for(let j=0;j<4;j++)rect(x-w,bottom-j*50-7,w*2,3,lead);
    for(const q of [-1,1]){
      oval(x+q*w*.33,y+w*.97,.22*w,.22*w,'#0c516f7a',lead,4);
      oval(x+q*w*.33,y+w*.97,.13*w,.13*w,null,'#edba73',1.5);
    }
    oval(x,y+w*.48,w*.17,w*.17,'#ffdf9d',lead,4);
    c.restore();
    rect(x-w-15,bottom,2*w+30,13,'#172e41');
    rect(x-w-21,bottom,2*w+42,3,'#d49a58');
  }
  function column(x,w,base){
    const body=grad(x-w,0,x+w,0,'#090e23','#263f59','#192c44','#0b192b','#071223');
    rect(x-w,-5,w*2,base+5,body);
    for(let i=-2;i<=2;i++){
      rect(x+i*w*.315-2,14,4,base-33,'#05112581');
      rect(x+i*w*.315,14,1.8,base-33,'#a6bbbd38');
    }
    rect(x-w+1,0,2,base,'#d29455a0');
    for(const h of [base-68,base-57,base-20,base-9,50,57]){
      rect(x-w-5,h,2*w+10,8,'#09182f');
      rect(x-w-5,h,2*w+10,2.2,'#a8814c');
    }
    for(const a of [-1,1])poly('#1a3042',x+a*w,base-46,x+a*(w+11),base-25,x+a*(w+11),base,x+a*w,base);
  }
  function pennant(x,w,y){
    c.save();c.translate(x,y);
    const banner=grad(-w,0,w,0,'#072234','#134461','#0a2940','#113954','#071f32');
    poly(banner,-w,-400,w,-400,w,0,0,62,-w,0);
    for(const q of [-1,1]){
      line('#a57848',2,q*(w-6),-385,q*(w-6),-4,0,50);
      line('#c99554',1,q*(w-12),-385,q*(w-12),-9,0,40);
      poly('#926739',q*4,-132,q*33,-153,q*21,-128,q*4,-116);
      poly('#b18753',q*4,-110,q*19,-119,q*12,-103,q*4,-98);
    }
    poly('#d59f58',0,-189,7,-151,0,-118,-7,-151);
    poly('#6b5339',0,-85,8,-38,0,19,-8,-38);
    c.restore();
  }
  rect(0,0,W,H,grad(0,0,0,455,'#081328','#132b45','#114259','#0c1c34'));
  for(const s of [-1,1]){
    windowBay(640+s*570,-30,74,350);
    windowBay(640+s*431,12,50,329);
    windowBay(640+s*197,16,48,338);
    column(640+s*498,17,413);
    column(640+s*291,39,411);
    pennant(640+s*322,60,289);
    column(640+s*136,19,389);
  }
  // Recessed apse and its central stained-glass rose.
  frame(640,-87,141,366,'#071728',22);
  frame(640,-87,137,366,'#be855a',2);
  rect(509,0,262,370,grad(0,0,0,360,'#10233c','#17506b','#0d2a40','#08182e'));
  c.save();c.translate(640,168);
  const lit=grad(0,-108,0,106,'#147a92','#5bb5be','#fcd48e','#e49158');
  oval(0,0,123,123,'#0d2137','#896844',3);
  oval(0,0,115,115,lit,'#31617a',3);
  for(let j=0;j<16;j++){
    c.rotate(TAU/16);
    c.beginPath();c.moveTo(0,-20);
    c.bezierCurveTo(-16,-47,-23,-73,0,-108);
    c.bezierCurveTo(23,-73,16,-47,0,-20);
    c.fillStyle=j%2?'#286c91a3':'#f9c88548';c.fill();
    c.strokeStyle='#15364a';c.lineWidth=4;c.stroke();
    poly(j%2?'#f3d397a6':'#3481918c',0,-49,-6,-71,0,-91,6,-71);
    oval(0,-100,4,4,'#ffdda8','#173e53',2);
    line('#b57d46',2,0,-116,0,-121);
  }
  for(const r of [34,42,93,111])oval(0,0,r,r,null,'#16384b',4);
  oval(0,0,35,35,'#163a50','#d6aa63',2);
  for(let i=0;i<8;i++){c.rotate(PI/4);poly('#d3aa6b',0,-29,-4,-7,0,1,4,-7)}
  oval(0,0,8,8,'#ffe19c');
  c.restore();
  // The rail at the far end of the hall recedes towards the apse.
  for(const s of [-1,1]){
    for(let k=0;k<22;k++){
      const q=k/22,x=640+s*q*665,y=322+38*q*q,w=8+q*6,d=55+q*q*40;
      rect(x-w/2,y,w,d,'#09152a');
      oval(x,y+18,w*.67,6,'#182c3b','#846443',1);
      rect(x-w*.78,y+39,w*1.56,4,'#385060');
    }
    for(const [v,col,w] of [[0,'#071025',12],[-6,'#b58a53',2.1],[4,'#263749',3],[48,'#081427',20],[36,'#96683d',1.4],[72,'#071127',35],[87,'#a27848',2]]){
      c.beginPath();c.moveTo(640,322+v);c.quadraticCurveTo(640+s*340,322+v,640+s*660,366+v);
      c.strokeStyle=col;c.lineWidth=w;c.stroke();
    }
    column(640+s*622,36,457);
  }
  // Foreshortened checkerboard. Preserve the wall in a separate image for reflections.
  const wall=sheet();wall.getContext('2d').drawImage(src,0,0);
  const vp=351,near=536,far=407;
  const ground=(u,y)=>640+u*(y-vp)/(near-vp);
  rect(0,far,W,H-far,grad(0,far,0,H,'#20394a','#132b40','#071329'));
  c.save();c.beginPath();c.rect(0,far,W,H-far);c.clip();
  for(let i=0;i<12;i++){
    const a=vp+732/(13-i),b=vp+732/(12-i);
    for(let k=-20;k<20;k++){
      const x=k*131;
      poly((i+k)%2?'#37596d70':'#030e2660',ground(x,a),a,ground(x+131,a),a,ground(x+131,b),b,ground(x,b),b);
      line('#acb7ad2d',1,ground(x,a),a,ground(x,b),b);
    }
    rect(0,a,W,1,'#cdd6d84a');
  }
  c.save();c.translate(0,far);c.scale(1,-.65);c.translate(0,-far);
  c.globalAlpha=.23;c.filter='blur(6px)';c.drawImage(wall,0,0);c.restore();
  for(let i=0;i<210;i++){
    const x=random()*W,y=far+random()*(H-far);
    rect(x,y,12+random()*92,.35+random()*.68,random()>.51?'#ffc77e26':'#0412245c');
  }
  // The compass inlaid in the parquet around both fighters.
  for(const r of [199,209,444,459,482,565,575]){
    oval(640,535,r,r*.185,null,r===459?'#e4a25d96':'#d696535e',r===459?3:1.3);
  }
  for(let j=0;j<72;j++){
    const a=TAU*j/72;
    const at=(q,r)=>[640+r*cos(q),535+r*.185*sin(q)];
    poly('#ddb37973',...at(a,479),...at(a+.017,471),...at(a,j%3?463:450),...at(a-.017,471));
    if(j%6===0)poly('#f3c37f42',...at(a,444),...at(a+.025,420),...at(a,320),...at(a-.025,420));
  }
  c.restore();
  // Slanting sunset through the tracery, softened by dust in the room.
  c.save();c.globalCompositeOperation='screen';
  for(const [x,w,dx,alpha] of [[34,181,441,.25],[201,48,360,.15],[424,105,383,.22],[595,63,282,.145],[807,69,380,.12],[1025,59,376,.12]]){
    for(let i=0;i<6;i++){
      const u=x+random()*w,t=1+random()*w*.64;
      c.globalAlpha=alpha*(i===0?1:.2+random()*.43);
      poly(grad(x,70,x+dx,570,'#fedc9900','#ffb35c','#ed985f00'),u,33,u+t,33,u+dx+t*1.8,615,u+dx,615);
    }
  }
  c.globalAlpha=1;
  glow(143,195,341,352,'#ffc16d54');
  glow(626,174,290,271,'#ffa95247');
  glow(448,172,116,147,'#ff993070');
  glow(613,244,132,93,'#ff9a4284');
  glow(500,450,150,27,'#ffbb6e59');
  glow(789,473,177,29,'#ffa95947');
  glow(1072,227,274,290,'#f7cd7140');
  glow(652,418,611,67,'#45c5d755');
  glow(613,537,609,118,'#e6aa7230');
  c.restore();
  // Hold contrast behind both silhouettes and leave headroom for the interface.
  rect(0,0,W,H,grad(0,0,0,640,'#020b20ad','#03112743','#02122861','#08162735','#0007238a'));
  for(const x of [298,966])glow(x,282,219,309,'#0310229e');
  const vignette=c.createRadialGradient(633,323,260,635,316,735);
  vignette.addColorStop(0,'#06112600');vignette.addColorStop(1,'#010717bf');
  rect(0,0,W,H,vignette);
  const out=sheet(),dc=out.getContext('2d');
  dc.fillStyle='#071429';dc.fillRect(0,0,W,H);
  dc.filter='blur(1.5px)';dc.drawImage(src,0,0);
  return out;
}
const motes=Array.from({length:66},(_,i)=>({
  x:((i+.63)*.61803398875%1)*W,y:((i+.34)*.41421356237%1)*460+58,
  speed:4+12*(.5+.5*sin(i*28.9)),r:.52+.88*(.5+.5*cos(i*91.7))
}));
export function drawStage(c,{time=0,skill=false,id=0,crit=false,kill=false,heal=false,guard=false}={}){
  if(!cache)cache=paint();
  c.save();
  c.drawImage(cache,0,0,W,H);
  c.globalCompositeOperation='screen';
  const pulse=Math.exp(-Math.abs(time)*8);
  if(pulse>.007){
    c.globalAlpha=pulse*((skill||crit||kill) ? .16 : .08);
    c.fillStyle=heal?'#77d5ae':guard?'#86dbe5':'#ffc885';c.fillRect(0,0,W,H);
  }
  c.fillStyle='#ffdf99';
  for(let i=0;i<motes.length;i++){
    const {x,y,speed,r}=motes[i],phase=i*17+id*.13+time*1.07;
    c.globalAlpha=.11+.37*(.5+.5*sin(phase*2.81));
    c.beginPath();c.arc(x+sin(phase)*5+time*speed*.56,y+cos(phase)*2.8-time*speed,r,0,TAU);c.fill();
  }
  c.restore();
}
