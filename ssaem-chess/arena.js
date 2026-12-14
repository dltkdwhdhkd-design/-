// The game state stays in board coordinates. Presentation never changes a replay.
import { T, MONSTERS, monsterBoard } from './battle.js';

const tau = Math.PI * 2, {sin, cos, min, max, abs} = Math;
const clamp = x => max(0, min(1, x));
const lerp = (x,y,f) => x + (y-x) * f;
const ease = x => 1-(1-clamp(x))**3;
const gold='#ffd260', silver='#d3eeff', cream='#fff9db', mint='#62ebbe', red='#ff8176';
const font = 'Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const meta = id => id < 0 ? MONSTERS[id] : T[id];
const ink = id => id === 0 ? '#ffb44a' : id === 12 ? '#69ddff' : meta(id)?.light || meta(id)?.color || cream;
const shell = n => n >= 3 ? gold : n === 2 ? silver : '#c0884b';
const sideInk = foe => foe ? '#ff6b61' : '#5ad6a0';
function paint(c,border,fill,width=1){
  if(fill){c.fillStyle=fill;c.fill()}
  if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
}
function path(c,points,border,fill,width=1,close=false){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(close)c.closePath();
  paint(c,border,fill,width);
}
function oval(c,x,y,w,h,border,fill,width=1){
  c.beginPath();c.ellipse(x,y,abs(w),abs(h),0,0,tau);paint(c,border,fill,width);
}
function box(c,x,y,w,h,r,border,fill,width=1){
  c.beginPath();c.roundRect(x,y,w,h,r);paint(c,border,fill,width);
}
function star(c,x,y,r,n,fill,border,width=1){
  c.beginPath();
  for(let k=0;k<n*2;k++){
    let a=k*Math.PI/n, s=r*(k%2 ? (n===4?.28:.5) : 1);
    c.lineTo(x+s*sin(a),y-s*cos(a));
  }
  c.closePath();paint(c,border,fill,width);
}
function linear(c,x,y,X,Y,...stops){
  const gradient=c.createLinearGradient(x,y,X,Y);
  stops.forEach((v,i)=>gradient.addColorStop(i/(stops.length-1),v));
  return gradient;
}
function glow(c,x,y,r,color,alpha=.6){
  if(!(r>0 && alpha>0))return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');
  const a=c.globalAlpha;c.globalAlpha*=alpha;
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=a;
}
function text(c,s,x,y,size,col=cream,outline='#122720',maxWidth=999){
  c.font='800 '+size+'px '+font;
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;
  if(outline){
    c.strokeStyle=outline;c.lineWidth=max(2,size*.23);c.strokeText(s,x,y,maxWidth);
  }
  c.fillText(s,x,y,maxWidth);
}
function hex(c,x,y,dx,dy,border,fill,width){
  let a=dx*.5,b=dy/3;
  path(c,[x,y-2*b,x+a,y-b,x+a,y+b,x,y+2*b,x-a,y+b,x-a,y-b],border,fill,width,true);
}
function cell(layout,s){
  let row = Math.floor(s/7)+4;
  return {x:layout.ox+(s%7+(row&1)*.5)*layout.dx,y:layout.oy+row*layout.dy};
}
function geometry(w,h){
  const pad=max(6,min(w,h)*.025);
  const dx=min((w-2*pad)/7.5,h*.229),dy=min((h-2*pad)/8.45,dx*1.13);
  return {w,h,dx,dy,ox:w/2-dx*3.25,oy:h/2-dy*3.5,unit:min(dx,dy*1.49),small:dx<59};
}
// One cached layer for the chalk dust, woodcut ornaments and recessed playing surface.
function field(g,dpr,battle){
  const {w,h,dx,dy,ox,oy}=g, k=min(dx,dy);
  const elem=document.createElement('canvas');
  elem.width=Math.round(w*dpr);elem.height=Math.round(h*dpr);
  const c=elem.getContext('2d');
  c.scale(dpr,dpr);c.lineJoin='round';c.lineCap='round';
  let seed=4582;
  function rand(){ seed = Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296 }
  c.fillStyle=linear(c,0,0,w*.18,h,'#0d302f','#18504a','#114739','#0b322d');
  c.fillRect(0,0,w,h);
  glow(c,w*.54,h*.54,w*.54,'#4d9982',.28);
  glow(c,w*.39,h*.06,w*.65,'#0c162a',.39);
  // Eraser trails and sparse, deterministic flecks. Render only at resize.
  for(let i=0;i<90;i++){
    c.save();c.translate(rand()*w,rand()*h);c.rotate(rand()*1.5-.75);
    c.globalAlpha=rand()*.012;
    const l=w*(.08+rand()*.35);
    c.fillStyle=linear(c,-l,0,l,0,'#dcffec00',i%3?'#d2edd5':'#000d0c','#dcffec00');
    c.fillRect(-l,0,l*2,rand()*k*.9);
    for(let j=0;j<7;j++)c.fillRect(-l,rand()*k*.97,l*2,1+rand());
    c.restore();
  }
  for(let i=0;i<w*h/17;i++){
    c.fillStyle=(i%3)?'#f1f3c9':'#000a10';
    c.globalAlpha=.015+rand()*.07;
    c.fillRect(rand()*w,rand()*h,rand()*1.55+.45,rand()+.23);
  }
  c.globalAlpha=1;
  // Faded chalk sketches are confined to the corners, outside the focal area.
  function chalk(x,y,angle,draw){
    c.save();c.translate(x,y);c.scale(k/50,k/50);c.rotate(angle);
    c.globalAlpha=.16;c.strokeStyle='#f2edcd';c.fillStyle=c.strokeStyle;c.lineWidth=1.35;
    draw(c.strokeStyle);c.restore();
  }
  const px=max(42*k/50,(w-7.5*dx)*.49), py=max(39*k/50,(h-8.35*dy)*.44);
  chalk(px,py,-.46,col=>{
    oval(c,0,0,19,19,col,null,1.65);
    c.beginPath(); c.ellipse(0,0,36,6,0,-.98,Math.PI*1.315);c.stroke();
    path(c,[-13,-3,-11,-8,-8,-10],col,null,2);
    star(c,29,-15,5,4,col);star(c,-27,8,3,4,col);
    oval(c,33,15,2,2,null,col);
  });
  chalk(w-px,py,.24,col=>{
    path(c,[-20,-19,-10,-19,-10,-8,-24,14,-21,18,12,18,14,14,0,-8,0,-19,3,-19],col,null,1.7);
    path(c,[-10,-19,0,-19],col,null,1.7);
    path(c,[-15,3,-8,6,-1,3,6,3],col,null,1.5);
    for(let i=0;i<4;i++)oval(c,-9+i*7,-28+i%2*10+i*i*1.4,i%2?2:4,i%2?2:4,col);
    star(c,19,-11,6,4,col);
  });
  chalk(px,h-py,-.25,col=>{
    path(c,[-22,-14,-5,-11,0,-7,6,-11,22,-14,22,10,5,13,0,17,-6,13,-22,10],col,null,1.6,true);
    path(c,[0,-7,0,17],col,null,1.5);
    for(let i of [-1,1])for(let j=0;j<3;j++)path(c,[i*6,-4+j*5,i*(17-j*1.5),-7+j*5],col,null,1.3);
    star(c,20,-22,6,4,col);star(c,-12,-21,4,4,col);
  });
  chalk(w-px,h-py,.29,col=>{
    path(c,[-19,14,17,-21,22,-23,23,-17,-13,18,-23,22],col,null,1.5,true);
    path(c,[12,-15,17,-10,-13,18,-19,14],col,null,1.45);
    path(c,[-16,-7,-7,-16,-15,-24,-24,-15,-16,-7,-9,0],col,null,1.45);
    star(c,13,13,7,4,col);
  });
  for(let row=0;row<8;row++)for(let x=0;x<7;x++){
    const u=ox+dx*(x+(row&1)*.5), v=oy+dy*row;
    const lit=battle || row>=4;
    const shade=lit?linear(c,u,v-dy*.68,u,v+dy*.68,'#cefcd21a','#91f5bb0a','#2559500d'):'#0a252618';
    hex(c,u,v,dx*.974,dy*.974,'#011b244d','#072d2b22',1.4);
    hex(c,u,v-.6,dx*.966,dy*.966,lit?(battle?'#cfebcc4a':'#b1edd481'):'#cae3db40',shade,.9);
    oval(c,u,v,1.3,1.3,null,lit?'#cdffda40':'#9fd6d52b');
  }
  const mid=h*.5;
  const m=max(7,ox-dx*.73);
  const color=linear(c,m,0,w-m,0,'#ecbe6577','#ffefb2d9','#ecbe6577');
  c.setLineDash([5,6]);
  path(c,[m+8,mid,w*.5-11,mid],color,null,1.25);
  path(c,[w*.5+11,mid,w-m-8,mid],color,null,1.25);
  c.setLineDash([]);
  for(let u of [m,w*.5,w-m]){
    let r = u===w*.5?6.3:4.2;
    path(c,[u,mid-r,u+r,mid,u,mid+r,u-r,mid],'#e7cb81','#153734',1.1,true);
    star(c,u,mid,r*.62,4,'#ffe29c');
  }
  const edge=min(w,h)*.07;
  for(let i=0;i<4;i++){
    c.save();c.translate(i%2?w:0,i&2?h:0); c.scale(i%2?-1:1,i&2?-1:1);
    c.fillStyle=linear(c,0,0,0,edge,'#02171980','#05141600');
    c.fillRect(0,0,w*.5,edge);
    c.restore();
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(i%2?w:0,i&2?h:0);c.scale(i%2?-1:1,i&2?-1:1);
    c.fillStyle=linear(c,0,0,edge,0,'#00121677','#00121600');
    c.fillRect(0,0,edge,h*.5);
    const line=linear(c,0,0,22,22,'#ffcb6a88','#ffebaacc','#ffcb6a00');
    path(c,[5,43,5,17,17,5,43,5],line,null,1.1);
    star(c,7.5,7.5,4,4,'#ffde91d6'); c.restore();
  }
  return elem;
}
// The six classroom distractions are drawn in a local 100-unit square.
const outline='#172539';
function bubble(c,x,y,w,h,fill,dir=1){
  c.save();c.translate(x,y);c.scale(dir,1);
  box(c,-w/2,-h/2,w,h,h*.42,outline,fill,h*.07);
  path(c,[w*.11,h*.44,w*.31,h*.73,w*.29,h*.36],outline,fill,h*.07);
  for(let j=-1;j<2;j++)oval(c, w*.22*j,0,h*.075,h*.075,null,outline);
  c.restore();
}
function monster(c,key,t){
  c.save();c.translate(0,-45);
  switch(key){
    case 'doze': {
      const path1=new Path2D('M-26 27 C-50 26 -53 -7 -34 -9 C-34 -24 -20 -30 -9 -25 C3 -46 35 -32 34 -9 C53 -1 47 24 31 26 Q18 29 10 27 Q-1 35 -13 27 Z');
      c.fillStyle=linear(c,0,-38,0,38,'#fffdfb','#c9dff0','#93a9bd','#725e99'); c.strokeStyle=outline;c.lineWidth=3;
      c.fill(path1);c.stroke(path1);
      path(c,[-25,-14,-19,-20,-11,-20],cream,null,4);
      oval(c,9,-24,7,3,null,'#ffffffbf');
      for(let d of [-1,1]){
        oval(c,22*d,12,6,3,null,'#ff989bb7');
        oval(c,13*d,5,3.1,4.1,null,outline);
        path(c,[13*d-5,0,13*d+5,1],outline,null,3.4);
      }
      oval(c,0,14,4,4+2*sin(t*3),null,outline);
      for(let i=0;i<2;i++){
        let y=(t*.55+i*.5)%1;
        c.save();c.globalAlpha*=sin(y*Math.PI);c.translate(27+y*19,-12-y*27);c.rotate(.18);
        text(c,'Z',0,0,14+y*7,'#f3e9ff',outline);c.restore();
      }
      break;
    }
    case 'plane': {
      c.rotate(.18*sin(t*3)-.25);
      path(c,[-48,-29,47,1,-37,28,-22,4],outline,'#fffdf0',3.2,true);
      path(c,[-22,4,45,1,-7,16,-21,39],outline,'#afbad5',2.4,true);
      path(c,[-21,38,-8,16,-3,28],outline,'#7281a1',2.3,true);
      for(let i=0;i<4;i++){
        path(c,[-40+i*12,-26+i*3.95,-16+i*10,2],i===0?'#e7757b':'#9fb7d4',null,1.3);
      }
      path(c,[-21,3,1,5.5,11,6],outline,null,2);
      oval(c,-11,-5,3.5,5,null,outline);oval(c,4,-3,3,4,null,outline);
      break;
    }
    case 'phone': {
      c.rotate(.09*sin(t*25));box(c,-26,-43,52,83,10,outline,'#445268',4);
      box(c,-21,-36,42,64,7,outline,linear(c,0,-34,0,29,'#51d4eb','#636bde','#973ad1'),2.5);
      box(c,-7,-38,14,5,2,null,outline);
      oval(c,0,34,3,3,null,silver);
      for(let d of [-1,1]){
        c.save();c.scale(d,1);
        for(let j=0;j<2;j++){c.beginPath();c.arc(5,-7,30+j*7,-.52,.52);paint(c,gold,null,3)}
        c.restore();
      }
      c.save();c.translate(0,-6);c.rotate(sin(t*11)*.34);
      oval(c,0,11,3,3,null,'#ff9d1a');
      c.beginPath();c.moveTo(-14,8);c.bezierCurveTo(-8,1,-14,-13,0,-13);c.bezierCurveTo(14,-13,8,1,14,8);c.closePath();
      paint(c,cream,gold,2);c.restore();break;
    }
    case 'chat': {
      bubble(c,-16,-19,53,38,'#ab85c2',-1);
      bubble(c,18,-10,52,39,'#cea5ff');
      bubble(c,-5,12+sin(t*5)*3,69,42,'#edddff',-1); break;
    }
    case 'hw': {
      for(let i=0;i<5;i++){
        c.save();c.translate((i%2)*6-4,32-i*16);
        c.rotate((i%2?-.055:.04)+(i===4?sin(t*5)*.14:0));
        box(c,-35,-9,70,19,5,outline,['#5386a9','#bd7347','#538873','#d6aa53','#bc5650'][i],2.5);
        box(c,-30,-5,62,11,2,null,'#ffefd2');
        path(c,[-29,1,28,1],'#dbba96',null,1);
        if(i===1||i===3){
          const x=i===1?-27:20;
          path(c,[x,-5,x+10,-5,x+12,13,x+6,9,x,13],null,i===1?'#ef8d75':'#ffe25b');
        }
        if(i===4)for(let d of [-1,1]){
          oval(c,14*d,1,3,4,null,outline);
          path(c,[10*d,-2,20*d,-7],outline,null,3);
        }
        c.restore();
      }
      break;
    }
    case 'eve': {
      for(let i=0;i<5;i++){
        const r=10+i*6;
        oval(c,6*sin(t*6+i),45-i*9,r,r*.47,'#863453',i%2?'#ff8190':'#d54460',2);
      }
      c.save();c.rotate(sin(t*4)*.11-.13);
      box(c,-28,-35,56,50,6,outline,'#fff7cb',2.7);
      box(c,-28,-37,56,15,5,outline,'#e44e58',2.7);
      for(let d of [-1,1]){
        box(c,14*d-3,-42,6,11,2,outline,gold,1.6);
        path(c,[16*d,-14,10*d,-10,16*d,-7],outline,null,3.5);
        oval(c,18*d,0,4.3,2.3,null,'#fca490');
      }
      path(c,[-8,-3,8,-3,3,6,-3,6],outline,'#e64d69',2.2,true);
      c.restore();
      for(let d of [-1,1]){
        const y=sin(t*3+d)*9-8;
        path(c,[42*d,y,33*d,22],cream,null,1.5);
        oval(c,39*d,y,10,14,outline,d>0?gold:'#78e4fb',2.5);
        oval(c,39*d-3,y-6,3,4,null,cream);
      }
      for(let i=0;i<12;i++){
        let a=t*4+i*2.4;
        c.fillStyle=[mint,gold,red,silver][i%4];
        c.fillRect(cos(a)*46,sin(a)*40,4,4*sin(a*2));
      }
      break;
    }
  }
  c.restore();
}

function medallion(c,p,t){
  const {x,foot:y,rad:r,star:n,foe,id}=p;
  const band=id<0?'#8e6aa2':shell(n);
  const color=meta(id).color;
  c.save();c.translate(x,y);
  oval(c,0,r*.17,r*1.13,r*.44,null,'#030e19a6');
  if(n===3){
    glow(c,0,-r*.45,1.9*r,gold,.35);
    c.save();c.scale(1,.43);c.rotate(t*.27);
    for(let i=0;i<12;i++){
      c.rotate(tau/12);
      path(c,[-.21*r,-.98*r,0,-1.43*r,.21*r,-.98*r],'#ffe091cc','#ffca3d55',1,true);
    }
    c.restore();
  }
  oval(c,0,2,r,r*.42,'#182234','#20202e',1.2);
  oval(c,0,0,r,r*.41,sideInk(foe),linear(c,-r,0,r,0,'#614736',band,'#fffbd6',band,'#73583f'),1.65);
  oval(c,0,-1,r*.90,r*.326,band,linear(c,0,-r*.26,0,r*.28,'#142735',color,'#183232'),1);
  oval(c,0,-1,r*.65,r*.22,null,'#00121b8a');
  c.restore();
}
function regalia(c,p,t){
  const {x,foot:y,rad:r,star:n,high:h}=p;
  if(n<2)return;
  const col=shell(n);
  for(let i=0;i<(n===3?10:5);i++){
    const a=t*.9+i*2.432;
    const Y=(i*.357+t*.65)%1;
    const u=x+r*cos(a)*1.1, v=y-h*Y;
    const size=(n===3?.17:.135)*r*sin(Math.PI*Y);
    glow(c,u,v,size*2,col,.82);star(c,u,v,size,4,cream);
  }
}
function protection(c,p,t){
  const {x,foot,high:h,rad:r}=p;
  const y=foot-h*.46, R=max(h*.54,r*1.38);
  const stroke=p.id===12?'#59d9f9':p.id===5?'#ffca67':'#98ccff';
  const aura=c.createRadialGradient(x,y,0,x,y,R);
  aura.addColorStop(.55,stroke+'00');aura.addColorStop(.93,stroke+'47');aura.addColorStop(1,stroke+'99');
  oval(c,x,y,R,R,stroke,aura,1);
  c.save();c.beginPath();c.arc(x,y,R,0,tau);c.clip();
  c.globalAlpha*=.5;
  if(p.id===12){
    c.translate(x,y);c.rotate(-.3);
    for(let i=0;i<3;i++)oval(c,0,0,R*abs(sin(t*2+i)),R,stroke,null,.9);
  }else{
    for(let i=-3;i<=3;i++)for(let j=0;j<3;j++){
      const a=R*.46;
      hex(c,x+a*(i+(j&1)*.5),y+R-a*.87*(j+t%1),a,a*.87,stroke,null,.8);
    }
  }
  c.restore();
}
// Prefer labels below the base, but keep names clear of the next row's faces.
function namePosition(p,g,points,placed,width,ht) {
  const below=p.foot+g.dy*.25, above=p.foot-p.high-ht*.61;
  let best=Infinity, answer;
  for(const y of [below,above]){
    for(const f of [0,-.14,.14,-.24,.24]){
      const x=p.x+g.dx*f;
      if(x<width*.5 || g.w-x<width*.5 || y<ht*.63 || g.h-y<ht*.53)continue;
      let cost=abs(f)*70+(y===above?(p.foe?3:19):0);
      for(const q of points)if(p!==q){
        const v=q.foot-q.high*.78;
        const a=width*.5+q.high*(q.foe?.38:.21)-abs(q.x-x);
        const b=q.high*.19+ht*.5-abs(v-y);
        if(a>0 && b>0)cost+=a*b;
        const hit=width*.5+q.rad*.71-abs(q.x-x);
        if(hit>0&&y>v&&y<q.foot+ht*.51)cost+=hit*(q.foe?2:1.22);
      }
      for(const q of placed){
        const a=(q.width+width)*.5+1-abs(x-q.x),b=ht+1-abs(y-q.y);
        if(a>0&&b>0)cost+=a*b*10;
      }
      if(cost<best){best=cost;answer={x,y,width}}
    }
  }
  answer??={x:p.x,y:below,width};
  placed.push(answer);
  return answer;
}
function unitTag(c,p,g,prep,t,points,placed){
  const {x,foot:y,high:h,foe,id,star:n}=p,u=p.u,d=meta(id);
  const lvl=n===3?gold:n===2?silver:'#ffe2a0';
  const size=min(13,max(9,g.dy*.214)), w=min(g.dx*.9, max(34,g.dx*.68));
  if(prep){
    const width=min(g.dx*.97,max(w*.82,size*(d.name.length+(id<0?.82:.85+n*.77))));
    const ht=size+4;
    const {x:u,y:v}=namePosition(p,g,points,placed,width,ht);
    box(c,u-width*.5,v-ht*.5,width,ht,ht/2,n>=2?lvl:foe?'#d08f97':'#87bca9',foe?'#361e2df2':'#081f25f5',n>=2?1.5:.8);
    let span=id<0?0:min(width*.36,size*.79*n);
    if(id>=0)for(let j=0;j<n;j++)star(c,u-width*.5+3+span*(j+.5)/n,v,min(size*.47,span*.55/n),5,lvl);
    text(c,d.name,u+span*.5,v+.35,size,cream,null,width-span-6);
  }else{
    const H=min(10,max(6,g.dy*.16));
    const top=Math.round(y+g.dy*.117);
    box(c,x-w*.5-1,top-1,w+2,H+2,2.4,'#03131a','#0c1926',1.3);
    const hp=clamp(u.hp/u.maxHp), shield=clamp(u.shield/u.maxHp);
    c.fillStyle=sideInk(foe);c.fillRect(x-w*.5,top,hp*w,u.maxMp?H*.58:H);
    c.fillStyle='#ffffff61';c.fillRect(x-w*.5,top,hp*w,1);
    if(shield){c.fillStyle=silver;c.fillRect(x-w*.5+w*max(0,min(1-shield,hp)),top,w*shield,H*.58)}
    if(u.maxMp){
      c.fillStyle='#59bfff';c.fillRect(x-w*.5,top+H*.7,clamp(u.mp/u.maxMp)*w,H*.3);
    }
    if(n>1)for(let j=0;j<n;j++)star(c,x+(j-(n-1)/2)*7,top-2.8,4.15,5,lvl,'#231f23',.7);
    if(u.boosted)text(c,'↑',x+w*.49,top,12,'#abeefa');
    if(u.broken)text(c,'↓',x-w*.49,top,12,'#ff7862');
  }
  if(u.stunned)for(let i=0;i<3;i++){
    const a=t*5+i*tau/3;
    star(c,x+cos(a)*p.rad*.71,y-h-3+sin(a)*4,max(3.4,h*.074),5,gold,'#794017',.85);
  }
}

// All timing comes from the replay clock, including projectiles and cast cues.
function trail(c,a,b,u,col,w) {
  const x=lerp(a.x,b.x,u), y=lerp(a.cy,b.cy,u);
  path(c,[a.x,a.cy,x,y],linear(c,a.x,a.cy,x,y,col+'00',col),null,w);
}
function beam(c,x,y,w,h,col) {
  const grad=linear(c,0,y-h,0,y,col+'00',col+'2e',col+'bb');
  path(c,[x-w*.7,y-h,x+w*.7,y-h,x+w*.4,y,x-w*.4,y],null,grad);
  glow(c,x,y,w,col,.84);
}
function projectile(c,a,b,id,p,s,power,i) {
  const col=ink(id),x=lerp(a.x,b.x,p),curve=(id===11||id===13||id===0||id===7)?s*(power?1.1:.57):0;
  const y=lerp(a.cy,b.cy,p)-sin(p*Math.PI)*curve;
  const angle=Math.atan2((b.cy-a.cy)-Math.PI*curve*cos(p*Math.PI),b.x-a.x);
  const R=s*(power?.187:.117)*(id===8?.85**i:1);
  c.save();
  c.beginPath();c.moveTo(x,y);
  let last;
  for(let j=1;j<=5;j++){
    const t=max(0,p-j*.063);
    last={x:lerp(a.x,b.x,t),y:lerp(a.cy,b.cy,t)-sin(t*Math.PI)*curve};
    c.lineTo(last.x,last.y);
  }
  paint(c,linear(c,last.x,last.y,x,y,col+'00',col),null,R*.58);
  glow(c,x,y,R*2.5,col,.88);c.translate(x,y);c.rotate(angle);c.scale(R,R);
  switch(id){
    case 2:text(c,'♪',0,0,2.4,cream,null);break;
    case -2:case 3:
      path(c,[-1.8,-.6,1.35,0,-1.8,.6,-.75,0],cream,col,.17,true);break;
    case 4:
      c.beginPath();c.arc(-.6,0,1.2,-1.2,1.2);paint(c,cream,null,.36);break;
    case 7:
      path(c,[-1.3,.25,.7,-.4,1.6,-.18,-.7,.34],null,cream);break;
    case -4:case 8:
      if(power||id===-4){
        c.rotate(-angle);bubble(c,0,0,2.35,1.69,'#d4c0ff');
      }else for(let j=0;j<3;j++)oval(c,j*.59-.55,0,.27,.65+j*.27,cream,null,.18);
      break;
    case 11:
      c.rotate(p*tau);
      path(c,[-.3,-1,.3,-1,.26,-.3,.83,.56,.74,.93,-.74,.93,-.83,.56,-.26,-.3],cream,'#3de9a8',.2,true);
      path(c,[-.43,-1,.43,-1],cream,null,.3);break;
    case 13:
      c.rotate(p*tau);box(c,-.64,-1,1.28,2,.09,cream,'#4c62d8',.16);
      if(power)text(c,['あ','い','う'][i],0,0,1.13,cream,null);
      else star(c,0,0,.49,4,cream);break;
    default:oval(c,0,0,.72,.73,col,cream,.23);
  }
  c.restore();
}
function sweep(c,a,b,id,p,s) {
  c.save();c.translate(a.x,a.cy);c.rotate(Math.atan2(b.cy-a.cy,b.x-a.x));
  const col=ink(id), R=min(s*.92,Math.hypot(b.x-a.x,b.cy-a.cy)*.87);
  c.globalAlpha*=sin(Math.PI*p);
  if(id===10 || id===12){
    for(let d of [-1,1]) {
      path(c,[0,d*s*.35,R*.45,d*s*.07,R*.49,id===12?d*s*.28:0,R*1.15,-d*s*.29],col,null,.082*s);
      path(c,[0,d*s*.35,R*.45,d*s*.07,R*1.15,-d*s*.29],cream,null,.019*s);
    }
  }else if(id===9 || id===-1 || id===-3){
    for(let j=0;j<2;j++)oval(c,R*p-j*s*.16,0,s*.11,s*.36,col,null,2);
  }else{
    const theta=2.2*p-1.1;
    c.beginPath();c.arc(0,0,R,-1.1,theta);c.arc(0,0,R*.86,theta,-1.1,true);c.closePath();
    paint(c,id===6?col:cream,id===6?'#191024':col,1.4);
  }
  c.restore();
}
function spell(c,e,d,m,s,labels) {
  const a=m[e.from],b=m[e.to];if(!a||!b||e.cancelAt<=e.t+d)return;
  const id=a.id,col=ink(id), power=e.type==='skill', z=d-e.delay;
  s*=e.star===3?1.4:e.star===2?1.18:1;
  if(power&&z<0){
    let p=clamp(d/e.delay);
    glow(c,a.x,a.cy,s*.7,col,p*.53);
    oval(c,a.x,a.foot,s*(.5-p*.35),s*(.19-p*.12),col,null,1.85);
    for(let i=0;i<6;i++){
      const ang=i*tau/6+d*6;
      star(c,a.x+s*(.58-p*.26)*cos(ang),a.cy+s*(.41-p*.15)*sin(ang),s*.056*p,4,i%2&&e.star===3?gold:col);
    }
    // Named skill callout above the caster.
    labels.push({
      label:meta(id).skill,x:a.x,y:a.foot-a.high-10-d*8,size:min(15,max(10,s*.2)),
      color:col,alpha:1,priority:3,maxW:s*1.45
    });
    if(id===4)for(let j of [-1,1]){
      c.beginPath();c.arc(b.x+j*s*.14,b.cy,s*.31,-Math.PI*.5,p*tau-Math.PI*.5);
      paint(c,col,null,1.8);
    }
    if(id===1){
      const y=b.cy-s*2.8*(1-p);
      path(c,[b.x-s*.16,y-s*.24,b.x,y,b.x+s*.16,y-s*.24],cream,col,2,true);
      glow(c,b.x,y,s*.23,col);
    }
    return;
  }
  if(e.flight){
    for(let i=0;i<e.targets.length;i++){
      if(power&&id===11&&i>0)break;
      const p=(z-i*e.interval)/e.flight;
      if(p<0||p>1)continue;
      const source=id===8&&i?m[e.targets[i-1]]:a;
      const dest=m[e.targets[i]];
      if(source&&dest)projectile(c,source,dest,id,p,s,power,i);
    }
  }else if(!power&&z>=-.068&&z<=.19){
    sweep(c,a,b,id,clamp((z+.068)/.258),s);
  }
  if(!power||z<0)return;
  let f=(z-e.flight)/.55;
  if(f>=0&&f<1){
    c.save();c.globalAlpha*=1-f;
    const r=s*ease(f);
    switch(id){
      case 1:
        oval(c,b.x,b.foot,r,.53*r,col,null,3);
        for(let i=0;i<6;i++){
          const x=r*.72*cos(i*tau/6),y=r*.48*sin(i*tau/6);
          path(c,[b.x,b.foot,b.x+x*.57-3,b.foot+y*.63+3,b.x+x,b.foot+y],gold,null,1.3);
        }
        break;
      case 2:case 9:case 12:{
        const w=id===2?r*6:r*1.95;
        for(let i=0;i<(id===2?5:3);i++)oval(c,a.x,a.cy,w+i*3,(w+i*3)*.72,col,null,i===0?3:1);
        if(id===2)for(let j of e.targets)text(c,'♪',m[j].x+9,m[j].cy-r*.55,s*.44,'#ff98da');
        break;
      }
      case 4:case 6:
        path(c,[b.x+s*.16,b.cy-s,b.x-s*.16,b.cy+s],col,null,s*(1-f)*.21);
        path(c,[b.x+s*.16,b.cy-s,b.x-s*.16,b.cy+s],id===4?cream:'#221b2b',null,s*(1-f)*.12);
        if(id===6)box(c,b.x-s*.2,b.cy-s*.2,s*.4,s*.4,2,red,'#6d2238',2.5);break;
      case 5:
        hex(c,a.x,a.foot,2*r,r,col,null,3);break;
      case 7:case 0:
        for(let v of e.targets){
          const p=m[v];
          beam(c,p.x,p.foot,s*.55,s, id===7?'#ffb3c4':'#ffbf52');
          for(let i of [0,1])oval(c,p.x,p.foot-(.12*i+.55*f)*s,s*.43,s*.14,i?gold:mint,null,1.8);
        }
        break;
      case 10:trail(c,a,b,ease(f),gold,6);break;
      case 11:
        glow(c,b.x,b.cy,r*1.3,mint,1);hex(c,b.x,b.cy,2.1*r,1.6*r,mint,'#62edac29',2.8);
        for(let j=0;j<6;j++)oval(c,b.x+cos(j*tau/6)*r,b.cy+sin(j*tau/6)*r*.8,r*.1,r*.1,cream,mint);break;
    }
    c.restore();
  }
  if(id===13||id===8)for(let j=0;j<e.targets.length;j++){
    const dest=m[e.targets[j]], k=f-j*e.interval/.55;
    if(k>=0&&k<1){
      c.save();c.globalAlpha*=1-k;
      if(id===8)oval(c,dest.x,dest.cy,s*.65*ease(k),s*.59*ease(k),col,null,2.6);
      else box(c,dest.x-s*.26,dest.cy-s*.37,s*.52,s*.74,2,col,'#5566dd45',2.5);
      text(c,(id===8?'ABC':'あいう')[j],dest.x,dest.cy-s*.47*k,s*.33,silver);
      c.restore();
    }
  }
}
function pop(c,e,d,m,s,idx,labels){
  const b=m[e.to];if(!b)return;
  const x=b.x,y=b.cy;
  const col=e.type==='heal'?mint:e.type==='shield'?silver:ink(e.id);
  const p=clamp(d/.66), amt=clamp(d/.29);
  if(e.type==='death'){
    if(d<1){
      c.save();c.globalAlpha*=1-d;
      for(let i=0;i<9;i++){
        let a=i*2.37;
        if(b.id===-6){c.fillStyle=[mint,red,gold][i%3];c.fillRect(x+cos(a)*d*s,y+sin(a)*s*d+s*d*d*.3,s*.1,s*.065)}
        else oval(c,x+cos(a)*d*s*.61,y+sin(a)*d*s*.5-d*s*.38,s*.16*d,s*.16*d,null,'#e3f5f9b3');
      }
      c.restore();
    }
    return;
  }
  if(!['heal','shield','hit'].includes(e.type)||p>=1)return;
  const boosted=e.skill||e.crit;
  if(amt<1){
    c.save();c.globalAlpha*=1-amt;
    glow(c,x,y,s*(boosted?.7:.43),col,.85);
    if(e.type==='hit'){
      const R=(boosted?.73:.37)*s*ease(amt);
      star(c,x,y,R*.8,e.crit?5:4,cream,col,1);
      for(let i=0;i<7;i++){
        const a=i*2.41+idx,b=x+R*cos(a),Y=y+R*sin(a);
        if(e.id===13||e.id===3||e.blocked){
          c.fillStyle=e.blocked?silver:col;c.fillRect(b,Y,4,4);
        }else path(c,[b,Y,x+R*.63*cos(a),y+R*.63*sin(a)],i%2&&e.star===3?gold:col,null,2.2);
      }
    }else if(e.type==='heal'){
      for(let i=-1;i<=1;i++)text(c,'+',x+i*s*.33,y-s*.44*amt,s*.29,mint,null);
    }
    c.restore();
  }
  const label=(e.type==='heal'?'+':e.type==='shield'?'◇':'')+Math.round(e.value)+(e.crit?'!':'');
  const color=e.type!=='hit'?col:e.crit?gold:e.blocked?silver:e.skill?col:b.foe?cream:'#ff9787';
  const size=(boosted?1.27:1)*min(17,max(10,s*.245))*(1+.18*sin(amt*Math.PI));
  labels.push({
    label,x:x+s*((idx%3)-1)*.24,y:y-s*(.28+.45*ease(p))-(idx%2)*9,
    size,color,alpha:clamp((1-p)*3),priority:(boosted?2:1)-d,maxW:s*1.1
  });
}
// Reserve room for skill names before fitting simultaneous damage and heal ticks.
function floatLabels(c,labels,g) {
  const slots=[];
  labels.sort((a,b)=>b.priority-a.priority);
  c.save();
  for(const item of labels){
    const {label,size,color,alpha,maxW}=item;
    c.font='800 '+size+'px '+font;
    const w=min(g.w-4,maxW,c.measureText(label).width)+4, h=size*1.17;
    const x=max(w/2,min(g.w-w/2,item.x));
    let found=false;
    for(let offset of [0,-1,1,-2,2]){
      const y=max(h*.55,min(g.h-h*.55,item.y+h*offset));
      if(slots.some(q=>abs(x-q.x)<(q.w+w)/2 && abs(y-q.y)<(q.h+h)*.49))continue;
      slots.push({x,y,w,h});
      c.globalAlpha=alpha;
      text(c,label,x,y,size,color,'#0b1b27',maxW);
      found=true;
      break;
    }
    if(!found&&item.priority>=2){
      c.globalAlpha=alpha*.65;
      text(c,label,x,max(h*.55,item.y),size,color,'#0b1b27',maxW);
    }
  }
  c.restore();
}

function present(c,p,m,t,g,art,still){
  const {u,id,x,foot,high,dead,action,impact,lift}=p;
  if(dead>=1)return;
  let lx=0,ly=0,lean=0;
  if(!still){
    if(dead>=0){
      lean=(p.foe?-1:1)*1.35*ease(dead*1.5);
    }else if(u.stunned){
      lean=-.15;
    }else if(action){
      const {event:e,age}=action;
      const to=m[e.to],d=Math.hypot(to.x-x,to.cy-p.cy)||1;
      const f=age/e.delay;
      const melee=meta(id).range===1;
      const swing=f<.55?-.12*sin(f/.55*Math.PI*.5):f<1?lerp(-.12,1,ease((f-.55)/.45)):
        1-ease((age-e.delay)/max(.01,e.duration-e.delay));
      const reach=min(d*.35,high*.31)*(melee?1:.23);
      lx=(to.x-x)/d*swing*reach;ly=(to.cy-p.cy)/d*swing*reach;
      if(e.type==='skill')ly-=high*.16*sin(clamp(age/e.duration)*Math.PI);
      lean=(to.x-x)/d*swing*(melee?.19:.08);
    }else if(u.moving){
      ly-=high*.087*abs(sin(t*19));lean=.1*sin(t*19);
    }else if(id<0){
      ly-=high*.06*sin(t*3+id);
    }else{
      lean=.017*sin(t*3+p.key);
    }
    if(impact>=0&&impact<.26){
      const r=sin(Math.PI*ease(impact/.26));
      lean+=(p.foe?1:-1)*.17*r;ly+=(p.foe?-1:1)*high*.087*r;
    }
    if(lift)ly-=high*.14*lift;
    if(p.selected)ly-=5+sin(5*t)*1.25;
  }
  c.save();
  if(dead>=0)c.globalAlpha*=clamp((1-dead)*2.4);
  medallion(c,p,t);
  if(p.selected)glow(c,x,p.cy,high*.82,'#ffe079',.65);
  else glow(c,x,p.cy,high*.63,ink(id),.18);
  if(p.promo>=0&&p.promo<1){
    c.save();c.globalAlpha*=1-p.promo;
    beam(c,x,foot,high*.72,high*1.7,gold);
    for(let j=0;j<16;j++){
      const a=j*2.49;
      star(c,x+high*.69*cos(a)*p.promo,p.cy+high*sin(a)*p.promo,high*.079,4,gold);
    }
    c.restore();
  }
  c.save();c.translate(x+lx,foot+ly);c.rotate(lean);
  if(id<0){
    const s=high/100;
    c.scale(s,s);monster(c,meta(id).key,t);
  }else{
    const img=art(id,p.star);
    if(img && (img.naturalWidth||img.width) && img.complete!==false){
      const ratio=(img.naturalWidth||img.width)/(img.naturalHeight||img.height);
      const h=min(high,(g.dx*.99)/ratio), w=h*ratio;
      if(p.foe)c.scale(-1,1);
      c.drawImage(img,-w/2,-h,w,h);
    }else{
      const R=high*.31, data=meta(id);
      oval(c,0,-R*1.3,R,R,cream,linear(c,0,-R*2.3,0,-R*.3,data.light,data.color,data.dark),2);
      text(c,data.subject,0,-R*1.3,max(10,R*.71),cream,outline,R*1.78);
    }
  }
  c.restore();
  regalia(c,p,t);
  if(u.shield>0&&dead<0)protection(c,p,t);
  c.restore();
}
function hint(c,g,t,selection){
  const {dx,dy,w,h}=g;
  c.save();
  c.translate(w*.5,h*.5+dy*1.76);
  const pulse=.5+.5*sin(3*t), r=min(17,dy*.32);
  glow(c,0,-r*.1,r*2.35,'#75ffd8',.2+pulse*.14);
  c.translate(0,-r*.26);
  oval(c,0,0,r*(1+pulse*.25),r*(1+pulse*.25),'#a9ffce66',null,1);
  oval(c,0,0,r,r,'#c4f9ddc9','#104f40ee',1.4);
  path(c,[-r*.45,0,r*.45,0],'#deffec',null,2);
  path(c,[0,-r*.45,0,r*.45],'#deffec',null,2);
  const size=min(16,max(11,dx*.177)), top=r+size*1.12;
  text(c,selection?'배치할 칸을 선택하세요':'이곳에 배치하세요',0,top,size,'#e3ffeb','#0e3c32');
  c.restore();
}
function motions(c,arena,g,t){
  const {dx,dy,w,h}=g;
  for(let i=0;i<25;i++){
    const x=((i*.618)%1)*w+sin(t*.85+i)*6, y=h*((999+i*.4725-t*.05)%1);
    const S=clamp(.5+.5*sin(t*1.7+i*3.42));
    c.globalAlpha=S*.55;
    if(i%6===2)star(c,x,y,2.6*S,4,'#ffefad');
    else oval(c,x,y,1.2*S,1.2*S,null,i%2?gold:'#cbffe3');
  }
  c.globalAlpha=1;
  if(arena.replay)return;
  const {selected,hover}=arena;
  if(selected>=0){
    for(let i=0;i<28;i++){
      const {x,y}=cell(g,i);
      hex(c,x,y,dx*.94,dy*.94,'#9bffd381','#5cd3a21a',1);
    }
  }
  for(const slot of [selected,hover])if(slot>=0&&slot<28){
    const {x,y}=cell(g,slot);
    const focus=slot===selected;
    const tone=focus?gold:'#acffe2';
    glow(c,x,y,min(dx,dy)*.82,tone,.32);
    hex(c,x,y,dx*.96,dy*.96,tone,tone+'30',2);
    hex(c,x,y,dx*.86,dy*.86,tone+'88',null,.9);
  }
  if(!arena.board.some(Boolean)&&hover<0)hint(c,g,t,selected>=0);
}
function lookup(list,t){
  let a=0,b=list.length;
  while(a<b){
    const mid=(a+b)>>>1;
    if(list[mid].t<=t)a=mid+1;else b=mid;
  }
  return a;
}

export class Arena {
  constructor(canvas,art){
    this.canvas=canvas;this.art=art;
    this.c=canvas.getContext('2d',{alpha:false});
    this.still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.clock=0;this.run=0;this.last=0;
    this.update=now=>{
      this.run=requestAnimationFrame(this.update);
      // Reduce idle GPU use in a full classroom.
      const step=this.replay?15:this.still?240:38;
      if(document.hidden||now-this.last<step)return;
      this.last=now;this.paint(now);
    };
  }
  prep(board,selectedSlot=-1,hoverSlot=-1,monsterRound=0){
    const now=performance.now();
    if(!this.running||this.replay){
      this.replay=null;this.promo=[];this.old=[];this.wave=0;this.enemies=[];
    }
    if(monsterRound!==this.wave){
      this.wave=monsterRound;
      this.enemies=this.wave?monsterBoard(this.wave):[];
    }
    this.board=board;this.selected=selectedSlot;this.hover=hoverSlot;
    board.forEach((u,i)=>{
      if(u&&u.star>1&&this.old[i]&&this.old[i].id===u.id&&u.star>this.old[i].star)this.promo[i]=now;
      this.old[i]=u&&{id:u.id,star:u.star};
    });
    this.start();
  }
  play(replay,side=0){
    this.replay=replay;this.side=side;this.clock=0;
    this.falls={};
    for(const e of replay.events)if(e.type==='death')this.falls[e.to]=e.t;
    this.start();
  }
  seek(t){this.clock=max(0,min(this.replay?.duration||0,t))}
  start(){
    this.last=0;
    if(this.running)return;
    this.running=true;this.run=requestAnimationFrame(this.update);
  }
  clear(){
    cancelAnimationFrame(this.run);this.running=false;this.run=0;
    this.replay=null;this.cache=null;this.g=null;
    this.c.clearRect(0,0,this.canvas.width,this.canvas.height);
  }
  slot(clientX,clientY){
    const r=this.canvas.getBoundingClientRect();
    if(r.width<5||r.height<5)return -1;
    const g=geometry(r.width,r.height);
    const px=clientX-r.left,py=clientY-r.top;
    // A tap on the portrait also selects the figure when no unit is in hand.
    if(!this.replay&&this.selected<0){
      for(let i=27;i>=0;i--){
        if(!this.board?.[i])continue;
        const {x,y}=cell(g,i);
        if(abs(px-x)<g.dx*.22 && py>y-g.unit*.81 && py<y+g.dy*.54)return i;
      }
    }
    for(let i=0;i<28;i++){
      const {x,y}=cell(g,i);
      const u=abs(px-x)/g.dx,v=abs(py-y)/g.dy;
      if(u<=.5&&v<=2*(1-u)/3)return i;
    }
    return -1;
  }
  paint(now){
    const r=this.canvas.getBoundingClientRect(), {width:w,height:h}=r;
    if(w<20||h<20)return;
    const battle=!!this.replay, dpr=min(2,window.devicePixelRatio||1);
    if(!this.g||this.g.w!==w||this.g.h!==h||this.dpr!==dpr){
      this.g=geometry(w,h);this.dpr=dpr;
      this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);
      this.cache=[];
    }
    const c=this.c,g=this.g;
    if(!this.cache[+battle])this.cache[+battle]=field(g,dpr,battle);
    c.setTransform(1,0,0,1,0,0);c.drawImage(this.cache[+battle],0,0);
    c.setTransform(dpr,0,0,dpr,0,0);c.lineJoin='round';c.lineCap='round';
    let t=battle?this.clock:this.still?0:now/1000;
    motions(c,this,g,t);
    const points=[], m={}, fx=[];
    const add=(u,x,y,key,foe)=>{
      const id=u.id,star=u.star||1;
      const area=g.unit;
      const foot=y+g.dy*.195;
      const high=min(foot-2,area*(id===-6?1.25:id===-5?1.04:id<0?.88:.983*(1+.1*(star-1))));
      const rad=area*(id===-6?.43:id<0?.3:.31+.014*star);
      const p={u,x,foot,cy:foot-high*.47,high,rad,key,foe,id,star,
        impact:-1,dead:-1,promo:-1,selected:false,lift:0};
      points.push(p);m[key]=p;return p;
    };
    if(!battle){
      this.board.forEach((u,i)=>{
        if(!u)return;
        const pos=cell(g,i), p=add(u,pos.x,pos.y,i,false);
        p.selected=this.selected===i;
        p.promo=this.promo[i]?(now-this.promo[i])/1000:-1;
      });
      this.enemies.forEach((u,i)=>{
        if(!u)return;
        const pos=cell(g,i);add(u,w-pos.x,h-pos.y,i+28,true);
      });
    }else{
      const {frames,events,winner}=this.replay;
      const n=lookup(frames,t),a=frames[max(0,n-1)],b=frames[min(n,frames.length-1)];
      const f=a===b?0:clamp((t-a.t)/(b.t-a.t));
      a.units.forEach((u,i)=>{
        const next=b.units[i];
        const x=g.ox+lerp(u.px,next.px,f)*g.dx,y=g.oy+lerp(u.py,next.py,f)*g.dy;
        const p=add(u,this.side?w-x:x,this.side?h-y:y,u.uid,this.side!==u.side);
        p.dead=t-(this.falls[u.uid]??Infinity);
        p.lift=u.side===winner?sin(clamp((t-frames.at(-1).t)/.72)*Math.PI):0;
      });
      const end=lookup(events,t);
      for(let i=lookup(events,t-1.8);i<end;i++){
        const e=events[i],d=t-e.t;
        if(e.type==='attack'||e.type==='skill'){
          const actor=m[e.from];
          if(t>=e.cancelAt||actor.dead>=0&&e.t+e.delay>=this.falls[e.from])continue;
          if(d<e.duration)actor.action={event:e,age:d};
        }else if(e.type==='hit')m[e.to].impact=d;
        fx.push([e,d,i]);
      }
    }
    points.sort((a,b)=>a.foot-b.foot);
    for(let p of points)present(c,p,m,t,g,this.art,this.still);
    const placed=[];
    for(let p of points)if(p.dead<0)unitTag(c,p,g,!battle,t,points,placed);
    const labels=[];
    for(let [e,d] of fx)if(e.type==='attack'||e.type==='skill')spell(c,e,d,m,g.unit,labels);
    for(let [e,d,i] of fx)pop(c,e,d,m,g.unit,i,labels);
    floatLabels(c,labels,g);
  }
}
