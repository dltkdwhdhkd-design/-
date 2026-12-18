// The game state stays in board coordinates. Presentation never changes a replay.
import {reel, expose, warmAttack, warmSkill} from './film.js';
import {Live3D} from './live3d.js';
import {facingTracks,face} from './facing.js';
import { T, MONSTERS, monsterBoard, itemById, equipment } from './battle.js';
import {icon} from './icons.js';

const tau = Math.PI * 2, {sin, cos, min, max, abs} = Math;
const clamp = x => max(0, min(1, x));
const lerp = (x,y,f) => x + (y-x) * f;
const ease = x => 1-(1-clamp(x))**3;
const gold='#ffd260', silver='#d3eeff', cream='#fff9db', mint='#62ebbe', red='#ff8176';
const font = 'Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const meta = id => id < 0 ? MONSTERS[id] : T[id];
const accent = {0:'#ffb44a',12:'#69ddff',14:'#69f1ff',15:'#87ccff',16:'#f3b6ff',18:'#dcc0ff'};
const ink = id => accent[id] || meta(id)?.light || meta(id)?.color || cream;
const pigments = ['#ff546e','#ff9636','#ffe953','#43fac2','#43adff','#c786ff'];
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
function geometry(w,h,battle=false,scout=false){
  const pad=max(6,min(w,h)*.025);
  const dx=min((w-2*pad)/7.5,h*.229),hud=0;
  const top=min(31,h*.084);
  // Give the far rank room for full-height models and the opponent caption.
  const dy=max(1,min(dx*1.13,battle?(h-top-6)/9.55:scout?(h-top*2)/10.1:(h-2*pad)/8.45));
  const oy=battle?top+(h-top-6)/2-dy*2.965:h/2-dy*3.5;
  return {w,h,dx,dy,ox:w/2-dx*3.25,oy,unit:min(dx,dy*(battle?1.57:1.49)),small:dx<59,hud,battle,scout};
}
// One cached layer for the chalk dust, woodcut ornaments and recessed playing surface.
function field(g,dpr,battle){
  const {w,h,dx,dy,ox,oy}=g, k=min(dx,dy);
  const elem=document.createElement('canvas');
  // A restored 2D context has an empty backing store, even at the same size.
  elem.addEventListener?.('contextlost',()=>{elem.lost=true});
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
  for(let i=0;i<(g.light?24:90);i++){
    c.save();c.translate(rand()*w,rand()*h);c.rotate(rand()*1.5-.75);
    c.globalAlpha=rand()*.012;
    const l=w*(.08+rand()*.35);
    c.fillStyle=linear(c,-l,0,l,0,'#dcffec00',i%3?'#d2edd5':'#000d0c','#dcffec00');
    c.fillRect(-l,0,l*2,rand()*k*.9);
    for(let j=0;j<7;j++)c.fillRect(-l,rand()*k*.97,l*2,1+rand());
    c.restore();
  }
  const flecks=g.light?min(4096,w*h/75):w*h/17;
  for(let i=0;i<flecks;i++){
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
  const mid=oy+3.5*dy;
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
export function monster(c,key,t){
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

// Small floor insignias share the same artwork as the transparent aura sheets.
function insignia(c,id,x,y,r,t){
  c.save();c.translate(x,y);c.scale(r,r*.45);c.rotate(t*.42);
  const col='#ffcc57',light=ink(id),w=.044;
  oval(c,0,0,.98,.98,col,null,w);
  switch(id){
    case 0:
      for(let i=0;i<8;i++){c.rotate(tau/8);path(c,[0,.81,0,1.032],col,null,.11)}
      for(const side of [-1,1]){
        c.save();c.rotate(side*.7);path(c,[0,.62,0,-.42],light,null,.079);
        if(side===1)oval(c,0,-.47,.117,.21,null,light);
        else for(let j=-1;j<=1;j++)path(c,[0,-.32,j*.137,-.42,j*.137,-.66],light,null,w);
        c.restore();
      }
      break;
    case 1:
      box(c,-.73,-.43,1.46,.86,.02,light,null,.059);
      path(c,[0,-.48,0,.48],col,null,.074);break;
    case 2:case 9:
      for(let i=0;i<(id===2?5:3);i++){
        const rad=.82-i*(id===2?.116:.23);
        oval(c,0,0,rad,rad,i%2?light:col,null,w);
      }
      if(id===2)note(c,0,-.57,.51,cream);break;
    case 3:
      for(let i=0;i<2;i++){
        c.rotate(tau/4);path(c,[-.84,0,.84,0],col,null,.07);
        for(let j=-3;j<=3;j++)path(c,[j*.21,-.1,j*.21,.1],light,null,w);
      }
      break;
    case 4:
      for(let j=0;j<6;j++){c.rotate(tau/6);oval(c,.45,0,.45,.45,j%2?col:light,null,w)}
      break;
    case 5:
      star(c,0,0,.88,4,col,cream,w);star(c,0,0,.35,4,light);break;
    case 6:
      arc(c,0,0,.74,0,tau-.25,'#ff5e53',.22);
      arc(c,0,0,.74,0,tau-.25,'#17101c',.151);
      star(c,.68,-.17,.16,4,col);break;
    case 7:
      for(let i=0;i<2;i++){
        c.rotate(tau/4);
        for(let j=-2;j<=2;j++)path(c,[j*.31,-.62,j*.31,.62],i?col:light,null,w);
      }
      break;
    case 8:
      for(let j=-1;j<=1;j++){
        const v=j*.31;
        curve(c,-.81,v,-.38,v-.48,0,v,j?col:light,.068);
        curve(c,0,v,.38,v+.48,.81,v,j?col:light,.068);
      }
      break;
    case 10:
      for(let j=0;j<5;j++)oval(c,.18-j*.04,.022*j,.15+j*.173,.134+j*.177,j%2?light:col,null,w);
      break;
    case 11:
      for(let j=0;j<6;j++){c.rotate(tau/6);hex(c,.51,0,.5,.43,j%2?light:col,null,w)}
      break;
    case 12:
      for(let j=-2;j<=2;j++)curve(c,-.58,0,0,j*.78,.58,0,j%2?col:light,w);
      for(const side of [-1,1])oval(c,side*.58,0,.16,.16,cream,side===-1?'#ed5745':light,w);
      break;
    case 13:
      for(let j=0;j<4;j++){c.rotate(tau/4);box(c,-.164,.29,.328,.509,.037,light,col+'9f',w)}
      break;
    case 14:
      hex(c,0,0,1.61,1.4,light,null,.073);
      for(let j=0;j<3;j++){path(c,[0,0,0,.93],light,null,w);c.rotate(tau/3)}
      break;
    case 15:protractor(c,0,0,.89,1);break;
    case 16:crane(c,0,0,.63,.9);break;
    case 17:
      for(const hue of pigments){oval(c,0,.86,.14,.14,cream,hue,w);c.rotate(tau/6)}
      break;
    case 18:seal(c,0,0,.89);break;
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
    insignia(c,id,0,0,r*1.44,t);
  }
  oval(c,0,2,r,r*.42,'#182234','#20202e',1.2);
  oval(c,0,0,r,r*.41,sideInk(foe),linear(c,-r,0,r,0,'#614736',band,'#fffbd6',band,'#73583f'),1.65);
  oval(c,0,-1,r*.90,r*.326,band,linear(c,0,-r*.26,0,r*.28,'#142735',color,'#183232'),1);
  oval(c,0,-1,r*.65,r*.22,null,'#00121b8a');
  c.restore();
}
function regalia(c,p,t,light){
  const {x,foot:y,rad:r,star:n,high:h}=p;
  if(n<2)return;
  const col=shell(n);
  const count=(n===3?2:1)*(light?2:5);
  for(let i=0;i<count;i++){
    const a=t*.9+i*2.432;
    const Y=(i*.357+t*.65)%1;
    const u=x+r*cos(a)*1.1, v=y-h*Y;
    const size=(n===3?.17:.135)*r*sin(Math.PI*Y);
    if(!light)glow(c,u,v,size*2,col,.82);
    star(c,u,v,size,4,light?col:cream);
  }
}
function protection(c,p,t){
  const {x,foot,high:h,rad:r}=p;
  const y=foot-h*.46, R=max(h*.54,r*1.38);
  const kind=p.shieldKind??p.id;
  c.save();
  if(p.shieldAge<.25){
    c.beginPath();c.rect(x-R,y+R-2*R*ease(p.shieldAge/.25),2*R,2*R);c.clip();
  }
  if(p.shieldKind===14){
    // The back edges are dimmer so the teacher remains readable through the glass.
    c.translate(x,y);c.scale(R,R);
    const line=ink(14),pulse=.54+.25*sin(5*t);
    path(c,[-.78,.69,0,.43,0,-.98,0,.43,.78,.69],line+'58',null,.022);
    path(c,[-.78,-.69,0,-.98,.78,-.69,0,-.42],line,'#5cfbff2d',.028,true);
    for(const side of [-1,1]){
      const X=side*.78;
      path(c,[0,-.42,X,-.69,X,.69,0,.96],line,
        linear(c,0,0,X,0,'#4975ff07','#488eff21','#47d9ff64'),.032,true);
      path(c,[X,-.53,X,.69,side*.45,.8],cream,null,.016);
      for(const Y of [-.69,.69]){
        glow(c,X,Y,.34,line,pulse);
        star(c,X,Y,.094,4,cream);
      }
    }
    star(c,0,.96,.12,4,cream);
    c.restore();return;
  }
  const stroke=kind===12?'#59d9f9':kind===5?'#ffca67':'#98ccff';
  const aura=c.createRadialGradient(x,y,0,x,y,R);
  aura.addColorStop(.55,stroke+'00');aura.addColorStop(.93,stroke+'47');aura.addColorStop(1,stroke+'99');
  oval(c,x,y,R,R,stroke,aura,1);
  c.save();c.beginPath();c.arc(x,y,R,0,tau);c.clip();
  c.globalAlpha*=.5;
  if(kind===12){
    c.translate(x,y);c.rotate(-.3);
    for(let i=0;i<3;i++)oval(c,0,0,R*abs(sin(t*2+i)),R,stroke,null,.9);
  }else{
    for(let i=-3;i<=3;i++)for(let j=0;j<3;j++){
      const a=R*.46;
      hex(c,x+a*(i+(j&1)*.5),y+R-a*.87*(j+t%1),a,a*.87,stroke,null,.8);
    }
  }
  c.restore();c.restore();
}
// Prefer labels below the base, but keep names clear of the next row's faces.
function namePosition(p,g,points,placed,width,ht) {
  const below=p.foot+g.dy*.25, above=p.foot-p.high-ht*.61;
  // Keep an equipped teacher's label and gear together on staggered rows.
  if(p.kit.length){
    const label={x:p.x,y:below,width};
    placed.push(label);
    return label;
  }
  let best=Infinity, answer;
  for(const y of [below,above]){
    for(const f of [0,-.14,.14,-.24,.24]){
      const x=p.x+g.dx*f;
      if(x<width*.5 || g.w-x<width*.5 || y<ht*.63 || g.h-y<ht*.53)continue;
      let cost=abs(f)*70+(y===above?(p.foe?3:19):0);
      if(cost>=best)continue;
      for(const q of points)if(p!==q){
        if(q.kit.length&&abs(q.x-x)<(width+g.dx)*.5&&abs(q.foot+g.dy*.25-y)<g.dy-.1)cost+=1e4;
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
    const width=min(g.dx*.94,max(w*.82,size*(d.name.length+(id<0?.82:.85+n*.77))));
    const ht=min(size+4,max(8,g.dy*.5));
    const {x:u,y:v}=namePosition(p,g,points,placed,width,ht);
    equipmentMarks(c,p,g,v-ht*.5-1,min(8.8,max(2.8,(g.dy-ht-2.5)*.5)));
    box(c,u-width*.5,v-ht*.5,width,ht,ht/2,n>=2?lvl:foe?'#d08f97':'#87bca9',foe?'#361e2df2':'#081f25f5',n>=2?1.5:.8);
    let span=id<0?0:min(width*.36,size*.79*n);
    if(id>=0)for(let j=0;j<n;j++)star(c,u-width*.5+3+span*(j+.5)/n,v,min(size*.47,span*.55/n),5,lvl);
    text(c,d.name,u+span*.5,v+.35,min(size,ht-1),cream,null,width-span-6);
  }else{
    const H=min(10,max(6,g.dy*.16));
    const top=Math.round(y+g.dy*.117);
    const compact=g.dy<28&&n>1&&p.kit.length;
    if(compact){
      // Fit stars and items on one line on short landscape boards.
      const r=min(4.5,g.dx*.09,g.dy*.19),B=top-r-2;
      const edge=x+g.dx*.45;
      p.kit.forEach((id,i)=>equipmentMark(c,id,edge-r-(p.kit.length-i-1)*(2*r+1),B,r));
      const a=min(3.8,g.dx*.05);
      for(let j=0;j<n;j++)star(c,x-g.dx*.45+a*(1+j*2),B,a,5,lvl,'#231f23',.7);
    }else equipmentMarks(c,p,g,top-(n>1?8.5:3),min(8.8,g.dy*.22));
    box(c,x-w*.5-1,top-1,w+2,H+2,2.4,'#03131a','#0c1926',1.3);
    const hp=clamp(u.hp/u.maxHp), shield=clamp(u.shield/u.maxHp);
    if(p.loss){c.fillStyle='#fff1ce';c.fillRect(x-w*.5,top,w*clamp(hp+p.loss/u.maxHp),u.maxMp?H*.58:H)}
    c.fillStyle=sideInk(foe);c.fillRect(x-w*.5,top,hp*w,u.maxMp?H*.58:H);
    c.fillStyle='#ffffff61';c.fillRect(x-w*.5,top,hp*w,1);
    if(shield){c.fillStyle=silver;c.fillRect(x-w*.5+w*max(0,min(1-shield,hp)),top,w*shield,H*.58)}
    if(u.maxMp){
      c.fillStyle='#59bfff';c.fillRect(x-w*.5,top+H*.7,clamp(u.mp/u.maxMp)*w,H*.3);
    }
    if(n>1&&!compact)for(let j=0;j<n;j++)star(c,x+(j-(n-1)/2)*7,top-2.8,4.15,5,lvl,'#231f23',.7);
    if(u.boosted)text(c,'↑',x+w*.49,top,12,'#abeefa');
    if(u.broken)text(c,'↓',x-w*.49,top,12,'#ff7862');
  }
  if(u.crane)oval(c,x,y-h*.44,p.rad*1.12,h*.56,'#f5b7ffb3',null,1.6);
  if(u.stunned)dizzy(c,x,y-h-3,p.rad,t);
  else if(u.silenced||u.slowed||u.warded){
    const label=[u.silenced&&'침묵',u.slowed&&'둔화',u.warded&&'결계'].filter(Boolean).join(' ');
    text(c,label,x,y-h-6,11,u.warded?silver:u.silenced?'#e4bdff':'#ffcb81');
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
// Offensive effects use projected coordinates. All distances are fractions of one cell.
// Replaying at another speed scales the impact, flight and recovery together.
function arc(c,x,y,r,start,end,col,w){
  c.beginPath();c.arc(x,y,r,start,end,end<start);paint(c,col,null,w);
}
function curve(c,x,y,u,v,X,Y,color,width){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,X,Y);paint(c,color,null,width);
}
function card(c,x,y,h,ang,glyph){
  c.save();c.translate(x,y);c.rotate(ang);c.scale(h,h);
  box(c,-.335,-.5,.67,1,.09,'#e4eeff','#475cd3',.07);
  if(glyph)text(c,glyph,0,0,.51,'#fff7cf',null);
  else star(c,0,0,.245,4,'#fff7cf');
  c.restore();
}
function note(c,x,y,r,col){
  c.save();c.translate(x,y);c.rotate(.15);
  oval(c,-r*.24,r*.31,r*.25,r*.18,null,col);
  path(c,[-.045*r,.31*r,-.045*r,-.5*r,.41*r,-.31*r],col,null,.13*r);
  c.restore();
}
function steam(c,x,y,s,t,col){
  for(let i=-1;i<=1;i++){
    const r=s*(1-.16*abs(i)),X=x+i*.17*r;
    curve(c,X,y,X+.15*r*sin(t*8+i),y-r*.2,X+.06*r*sin(t*9-i),y-r*.45,col,max(.9,r*.036));
  }
}
// Shared motifs are drawn directly in board space in both renderers.
function protractor(c,x,y,r,k){
  c.save();c.translate(x,y);c.scale(r,r);
  const end=Math.PI*(1+k);
  arc(c,0,0,1,Math.PI,end,gold,.059);
  arc(c,0,0,.77,Math.PI,end,ink(15),.029);
  path(c,[-1,0,1,0],gold,null,.043);
  for(let i=0;i<=16*k;i++){
    const a=Math.PI*(1+i/16),h=i%4?.88:.72;
    path(c,[h*cos(a),h*sin(a),cos(a),sin(a)],i%4?gold:cream,null,.031);
  }
  path(c,[0,0,cos(end),sin(end)],cream,null,.034);
  star(c,cos(end),sin(end),.126,4,cream);
  c.restore();
}
function crane(c,x,y,r,wing){
  c.save();c.translate(x,y);c.scale(r,r);
  const pink='#ffbadd',edge='#fff6ff';
  path(c,[-.57,.2,-.93,-wing*.93,.48,.08,-.14,.46],edge,'#bc8dff',.064,true);
  path(c,[-1.36,-.39,.34,.04,.94,-.74,1.35,-.44,.99,-.48,.58,.35,-.29,.54],edge,pink,.068,true);
  path(c,[-.48,.47,.14,-wing*1.11,.58,.35],edge,'#fff1fa',.061,true);
  path(c,[-.48,.47,.14,-wing*1.11,.04,.32],null,'#d4aaff');
  path(c,[-1.36,-.39,-.48,.47,-.54,.07],null,'#fff5fa');
  c.restore();
}
function seal(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);c.rotate(-.17);
  oval(c,0,0,1,1,gold,'#592699cd',.094);
  oval(c,0,0,.83,.83,'#ffc6ff',null,.042);
  path(c,[-.57,.38,-.21,-.47,.11,.38],cream,null,.135);
  path(c,[-.46,.14,.024,.14],cream,null,.114);
  path(c,[.14,-.17,.62,-.17],gold,null,.122);
  path(c,[.38,-.41,.38,.07],gold,null,.122);
  c.restore();
}
function paintSplash(c,x,y,r,p){
  c.save();c.translate(x,y);
  for(let i=0;i<12;i++){
    c.rotate(tau/12);
    const hue=pigments[i%6],z=r*(.76+.23*cos(9*i)),w=z*(.12-.056*p);
    path(c,[z*.18,0,z*.81,-w,z*.91,w],null,hue);
    oval(c,z*.84,0,w*1.5,w,cream,hue,.68);
    oval(c,z*1.16,w*.53,w*.55,w*.55,null,hue);
  }
  c.restore();
}
// Straight columns would hide the parabola behind its own return path.
// Keep the preview and the shot on the same arc, including on the far rank.
function orbArc(a,b,s){
  const column=a.foe===!!a.u.side?a.u.px:6.5-a.u.px;
  const ay=a.cy-s*.36,sign=column<1?1:column>5.5?-1:a.foe?-1:1;
  const bend=s*.68*sign*clamp(1-abs(a.x-b.x)/s);
  const rise=max(0,min(s*.92,(ay+b.cy)*.43-s*.26));
  return {ay,bend,rise};
}
function projectile(c,a,b,id,p,s,power,i,n) {
  const col=id===17&&!power?pigments[n%6]:ink(id),sig=a.foe?-1:1;
  let ax=a.x,ay=a.cy,X=b.x,Y=b.cy;
  let rise=0,bend=0;
  switch(id){
    case 0:rise=s*.35;break;
    case 7:rise=s*(power?.65:.25);bend=s*(i%2?.46:-.46);break;
    case 11:rise=s*(power?.91:.22);ay-=power?s*.48:s*.13;break;
    case 13:
      if(power){
        ax+=(i-1)*s*.32;ay-=s*(i===1?.95:.77);rise=s*.53;bend=(i-1)*s*.3;
        Y=b.foot-.13*s;
      }else{rise=s*.21;bend=s*.19*sig}
      break;
    case 15:
      if(power)({ay,bend,rise}=orbArc(a,b,s));
      else rise=s*.12;
      break;
    case 16:
      rise=s*(power?.62:.2);bend=s*(i%2?1:-1)*(a===b?.51:.29);
      if(power){ax+=s*(i%2?.32:-.32);ay-=s*.26}
      break;
    case 17:rise=s*(power?.39:.21);bend=s*(power?.33:.11)*sig;break;
  }
  // Constant horizontal velocity and uniform acceleration for the flask.
  // A separate bezier offset makes the three cards fan out then descend.
  const at=(u)=>[lerp(ax,X,u)+4*bend*u*(1-u),lerp(ay,Y,u)-4*rise*u*(1-u)];
  const [x,y]=at(p);
  const angle=Math.atan2(Y-ay-4*rise*(1-2*p),X-ax+4*bend*(1-2*p));
  const R=s*(power?.178:.112)*(id===8?.85**i:1);
  c.save();
  c.beginPath();c.moveTo(x,y);
  let tail;
  for(let j=1;j<=6;j++){
    tail=at(max(0,p-j*(power&&id===7?.094:.053)));c.lineTo(...tail);
  }
  const trailCol=power&&id===7?'#ffaca2':col;
  paint(c,linear(c,...tail,x,y,trailCol+'00',trailCol),null,R*(power&&id===7?.29:.58));
  if(id===15&&power){
    c.beginPath();c.moveTo(ax,ay);
    for(let j=1;j<=18;j++)c.lineTo(...at(p*j/18));
    paint(c,gold,null,R*.19);paint(c,cream,null,R*.062);
    for(let j=.1;j<p;j+=.16)star(c,...at(j),R*.29,4,cream);
  }
  if(id===17&&power){
    // Offset each strand along the local normal of the painted arc.
    for(const [j,hue] of pigments.entries()){
      c.beginPath();
      for(let q=0;q<=9;q++){
        const v=max(0,p-q*.064),[u,w]=at(v),z=4*(1-2*v);
        const a=Math.atan2(Y-ay-rise*z,X-ax+bend*z),offset=(j-2.5)*R*.32*(1-q*.052);
        c.lineTo(u-sin(a)*offset,w+cos(a)*offset);
      }
      paint(c,linear(c,...at(max(0,p-.576)),x,y,hue+'00',hue,hue),null,R*.36);
    }
  }
  if(id===11||id===3||id===0){
    for(let j=1;j<=4;j++){
      if(j*.071>p)break;
      const [tx,ty]=at(p-j*.071),r=R*(.3-.042*j);
      if(id===3){c.fillStyle=j%2?col:cream;c.fillRect(tx,ty+sin(7*j)*R*.5,r,r)}
      else oval(c,tx,ty+sin(6.8*j)*R*.7,r,r,cream,col,.6);
    }
  }
  glow(c,x,y,R*2.5,col,.85);c.translate(x,y);c.rotate(angle);c.scale(R,R);
  switch(id){
    case 0:
      c.rotate(-.45);oval(c,0,0,.76,.6,'#ffda76','#ed972d',.16);
      oval(c,.2,-.18,.28,.16,null,cream);break;
    case 2:note(c,0,0,1.8,'#ffd4fc');break;
    case -2:path(c,[-1.8,-.6,1.35,0,-1.8,.6,-.75,0],cream,col,.17,true);break;
    case 3:{
      const growth=power?1.5**min(2,n):1;
      c.scale(.92,.77*growth);
      path(c,[-1.66,-.18,.29,-.18,.11,-.67,1.62,0,.11,.67,.29,.18,-1.66,.18,-1.15,0],cream,col,.12,true);
      break;
    }
    case 4:
      c.beginPath();c.arc(-.6,0,1.2,-1.25,1.25);c.quadraticCurveTo(.95,0,-.22,-1.13);
      paint(c,cream,col,.11);break;
    case 7:
      path(c,[-1.12,.3,.65,-.44,1.15,-.22,.86,.08,-.77,.4],null,'#ffdad3');
      path(c,[-.33,-.4,.3,.49,.14,.64,-.52,-.22],null,cream);break;
    case -4:case 8:
      if(power||id===-4){
        c.rotate(-angle);bubble(c,0,0,2.35,1.69,'#d4c0ff');
      }else for(let j=0;j<3;j++)oval(c,j*.59-.55,0,.22+.08*p,(.49+j*.19)*(.8+p*.7),cream,null,.17);
      break;
    case 11:
      c.rotate(p*tau-angle+.5);
      if(power){
        oval(c,0,.23,.82,.82,cream,'#0b835b',.13);
        box(c,-.27,-1.21,.54,.95,.08,cream,'#18756c',.11);
        oval(c,0,.39,.66,.53,null,'#adff6b');oval(c,-.35,-.07,.22,.14,null,cream);
        path(c,[-.4,-1.19,.4,-1.19],cream,null,.25);
      }else{
        box(c,-.37,-1.05,.74,2.11,.33,cream,'#387a92',.15);
        box(c,-.25,-.22,.5,1.15,.22,null,'#87ff67');
        path(c,[-.47,-1.04,.47,-1.04],cream,null,.23);
      }
      break;
    case 13:
      card(c,0,0,power?1.69:1.88,p*tau-angle,power?'あいう'[i]:'');break;
    case 15:
      if(power){
        oval(c,0,0,.91,.91,gold,linear(c,0,-1,0,1,'#fff8c7','#5bcfff','#345cfb'),.13);
        c.rotate(p*tau);oval(c,0,0,1.36,.44,cream,null,.087);
        star(c,-.16,-.16,.67,4,cream);
      }else{
        path(c,[-.87,-.87,1.14,0,-.87,.87],gold,'#3787eb',.19);
        path(c,[-.51,-.44,.49,0,-.51,.44],cream,null,.14);
      }
      break;
    case 16:
      if(power){
        c.rotate(-angle+.26*sin(p*tau));if(X<ax)c.scale(-1,1);
        crane(c,0,0,1.15,.59+.51*cos(p*tau*2));
      }else{
        c.rotate(.2*sin(p*tau));
        path(c,[-1.31,-.41,1,-.51,1,.5,-1.1,.35],cream,'#fff1fc',.11,true);
        path(c,[-.75,-.37,-.69,.36],'#af87ff',null,.3);
        path(c,[-.22,-.21,.53,-.21],'#9758d2',null,.105);
        curve(c,-.22,.07,-.28,.34,.56,.22,'#9758d2',.105);
      }
      break;
    case 17:
      if(power){
        for(let j=0;j<6;j++)oval(c,.48*cos(j-2.5),.32*(j-2.5),.51,.32,null,pigments[j]);
      }else{
        path(c,[-1.63,-.21,.16,-.73,.21,.58],null,col);
        oval(c,.23,-.05,.85,.68,cream,col,.1);
        oval(c,-.97,.49,.36,.27,null,pigments[(n+3)%6]);
      }
      oval(c,.42,-.26,.29,.14,null,cream);break;
    default:oval(c,0,0,.72,.73,col,cream,.23);
  }
  c.restore();
}
// Strokes are laid down progressively. Damage belongs to the simulation,
// even when a second non-damaging afterimage crosses the target.
function stroke(c,x,y,ang,len,w,u,body,edge,brush=false){
  if(u<=0)return;
  c.save();c.translate(x,y);c.rotate(ang);c.scale(len,w);
  const end=clamp(u)-.5;
  path(c,[-.5,-.05,-.36,-.44,end,-.3,end-.08,-.14,end+.065,.01,end-.025,.08,end+.03,.29,-.31,.45],null,body);
  c.restore();
  c.save();c.translate(x,y);c.rotate(ang);
  path(c,[-len*.5,0,-len*.35,-.4*w,end*len,-.33*w],edge,null,max(1,w*.14));
  if(brush)for(let j=0;j<3;j++)
    path(c,[-.22*len,(.32+j*.11)*w,(end+.04*cos(2*j))*len,(.34+j*.11)*w],j===1?edge:body,null,max(.65,w*.075));
  c.restore();
}
function sweep(c,a,b,e,d,s) {
  const id=a.id,col=ink(id),n=e.variant||0;
  const frame=(d-e.delay)/e.duration*meta(id).attackFrames;
  const p=clamp((frame+2)/2),fade=clamp(1-frame/(id===6?9:id===10?8:6));
  if(!p||!fade)return;
  const ang=Math.atan2(b.cy-a.cy,b.x-a.x),R=min(s*.89,Math.hypot(b.x-a.x,b.cy-a.cy)*.85);
  const x=lerp(a.x,b.x,.81),y=lerp(a.cy,b.cy,.81);
  c.save();c.globalAlpha*=fade;
  if(id===6){
    const angle=[0,Math.PI/2,Math.PI*.76][n%3];
    stroke(c,x,y,angle,.87*s,.132*s,p,'#151021','#ff6853',true);
    c.restore();return;
  }
  if(id===10){
    const sign=a.foe?-1:1;
    for(let j=0;j<2;j++){
      const written=j?clamp((frame+1.5)/1.5):p;
      if(j)c.globalAlpha=clamp(1-(frame-3)/5)*.9;
      stroke(c,x,y,sign*(j?-.79:.79),s*.72,s*.069,written,'#deb473','#8de5c6');
    }
    c.restore();return;
  }
  c.translate(a.x,a.cy);c.rotate(ang);
  if(id===14){
    for(let j=-1;j<=1;j++)
      path(c,[s*.04,j*s*.08,R*p,j*s*.182],j?col:cream,null,s*.024);
    hex(c,R*p,0,.26*s,.44*s,cream,'#36bffe91',1.6);
    hex(c,R*p,0,.19*s,.32*s,col,null,1.4);
  }else if(id===18){
    path(c,[0,-s*.08,R*p,0,0,s*.08],null,linear(c,0,0,R,0,col+'00',col));
    c.translate(R*p,0);c.rotate(-ang);
    seal(c,0,0,s*.174);
  }else if(id===12){
    const hand=(n%2?-1:1)*(a.foe?-1:1);
    const points=[s*.06,s*.2*hand,R*.34*p,s*.09*hand,R*.51*p,s*.17*hand,R*p,0];
    path(c,points,'#3ebfff',null,s*.074);
    path(c,points,'#e2faff',null,s*.03);
    oval(c,R*p,0,s*.09,s*.135,cream,col,1);
  }else if(id===9){
    c.translate(R*p,0);c.rotate(-ang);
    box(c,-s*.17,-s*.31,s*.34,s*.62,s*.056,'#f0ddff','#b79cff82',1.75);
    for(let j of [-1,1])oval(c,0,j*s*.135,s*.12,s*.12,cream,null,1.45);
  }else if(id===-1||id===-3){
    for(let j=0;j<2;j++)oval(c,R*p-j*s*.16,0,s*.11,s*.36,col,null,2);
  }else{
    if(id===1&&n%2)c.scale(1,-1);
    const spread=id===5?.68:Math.PI/3;
    const theta=2*spread*p-spread;
    c.beginPath();c.arc(0,0,R,-spread,theta);c.arc(0,0,R*.86,theta,-spread,true);c.closePath();
    paint(c,cream,id===1?'#ff803b':col,1.3);
  }
  c.restore();
}
function windup(c,a,b,e,d,s,col){
  const id=a.id,k=clamp(d/e.delay),n=e.variant||0;
  const x=a.x,y=a.cy,foot=a.foot,face=a.foe?-1:1;
  const aim=Math.atan2(b.cy-y,b.x-x);
  c.save();
  glow(c,x,y,s*.63,col,k*.41);
  switch(id){
    case 0:{
      const Y=foot-a.high*1.09;
      oval(c,x,Y,s*.29,s*.1,'#ffce79',null,1.55);
      star(c,x+cos(k*tau)*s*.29,Y+sin(k*tau)*s*.1,s*.085,4,cream);
      break;
    }
    case 1:{
      const r=s*(.55-k*.42);
      oval(c,x,foot,r,r*.43,'#ff8828',null,2);
      if(k<.65)break;
      const Y=b.cy-s*1.85*(1-k)/.35;
      glow(c,b.x,Y,s*.31,col);
      path(c,[b.x-s*.14,Y-s*.26,b.x-s*.056,Y,b.x+s*.056,Y,b.x+s*.14,Y-s*.26],cream,'#ffd899a8',1,true);
      oval(c,b.x,Y,s*.058,s*.062,'#ffa956',cream,.9);break;
    }
    case 2:
      for(let j=0;j<5;j++){
        const r=s*(.26+j*.044);
        oval(c,x,foot,r,r*.42,'#ff96cdbb',null,1);
      }
      note(c,x+s*.39*cos(k*tau),foot+s*.16*sin(k*tau),s*.23,'#ffd0ec');break;
    case 3:{
      c.translate(x,y);c.rotate(aim);
      const count=min(3,n+1);
      for(let j=0;j<count;j++){
        const h=s*.2*clamp(k*(count+1)-j);
        if(h>0)oval(c,s*(.28+j*.17),0,h*.28,h,col,null,1.8);
      }
      break;
    }
    case 4:{
      oval(c,x,foot,s*.24*k,s*.11*k,col,null,1.4);
      for(const j of [-1,1]){
        const done=clamp((d-e.delay+.4-(j+1)*.1)/.2);
        arc(c,b.x+j*s*.135,b.cy,s*.28,-tau*.25,done*tau-tau*.25,col,1.7);
      }
      break;
    }
    case 5:hex(c,x,foot,s*k,s*k*.52,col,null,1.5);break;
    case 6:
      arc(c,x,y,s*.41,-tau*.25,min(1,k*1.9)*tau-tau*.25,'#f25a46',s*.085);
      arc(c,x,y,s*.41,-tau*.25,min(1,k*1.9)*tau-tau*.25,'#111426',s*.059);break;
    case 7:beam(c,x+s*.15*face,y,s*.16,s*.66*k,'#ffa4a2');break;
    case 8:{
      const X=x+s*.29*cos(aim),Y=y+s*.29*sin(aim);
      for(let j=0;j<8;j++){
        const r=s*.39*(1-((k+j*.24)%1));
        star(c,X+cos(j*2.4)*r,Y+sin(j*2.4)*r,s*.04,4,'#ead4ff');
      }
      glow(c,X,Y,s*.3,col,k);break;
    }
    case 9:
      if(e.delay-d<.15)oval(c,x,y,s*1.4,s*.99,null,'#09032640');
      break;
    case 10:
      c.translate(x,foot);c.rotate(aim);
      for(let j=0;j<5;j++)
        path(c,[0,0,-s*k*(.4+.34*abs(sin(j*4))),s*cos(j*2)*.22],j%2?'#bf8a53':'#dbbb78',null,1.6);
      break;
    case 11:{
      const X=x-s*.24*face;
      for(let j=0;j<6;j++){
        const u=(j*.36+k*1.5)%1,r=s*(.05-.032*u);
        oval(c,X+.1*s*sin(u*4+j),y-s*(.08+.61*u),r,r,'#d6ff9b','#5adb8d',.9);
      }
      break;
    }
    case 12:{
      const r=s*(.39-.33*clamp((k-.39)/.61));
      for(let j=0;j<6;j++){
        const h=s*(j-2.5)*.197;
        curve(c,x-r,y,x,y+h,x+r,y,'#72e1ff',1.16);
      }
      for(const side of [-1,1])glow(c,x+side*r,y,s*.18,'#befbff',.96);
      break;
    }
    case 13:{
      const up=ease(k*2.3);
      for(let j=0;j<3;j++){
        const X=x+s*.32*(j-1),Y=y-(j===1?.95:.77)*s*up;
        glow(c,X,Y,s*.21,'#a6baff',up);card(c,X,Y,s*.218,(j-1)*.22,'あいう'[j]);
      }
      break;
    }
    case 14:{
      const r=s*(.37+.18*ease(k));
      for(let j=0;j<3;j++){
        const Y=foot-s*max(0,k-.18*j)*.81;
        hex(c,x,Y,r*1.7,r*.57,j?col:cream,'#39d5ff0c',1.3);
        for(const side of [-1,1])star(c,x+side*r*.85,Y,r*.071,4,cream);
      }
      break;
    }
    case 15:{
      const {ay:Y,bend,rise}=orbArc(a,b,s);
      protractor(c,x,Y,s*.41,k);
      for(let j=1;j<=16*k;j++){
        const f=j/16,z=4*f*(1-f),X=lerp(x,b.x,f)+z*bend,H=lerp(Y,b.cy,f)-z*rise;
        oval(c,X,H,s*.018,s*.018,null,j%4?col:gold);
      }
      glow(c,x,Y,s*.22,col);
      star(c,x,Y,s*.129*k,4,cream);break;
    }
    case 16:
      for(let j=0;j<e.targets.length;j++){
        const side=j?1:-1,X=x+side*s*.32*ease(k),Y=y-s*.26*ease(k);
        glow(c,X,Y,s*.245,col,k);
        c.save();c.translate(X,Y);c.scale(side,1);
        crane(c,0,0,s*.18*ease(k),.67+.33*cos(2*tau*k));c.restore();
      }
      break;
    case 17:
      c.translate(x,y);c.rotate(aim);
      for(const [j,hue] of pigments.entries()){
        const theta=-2.42+2.42*k,r=s*(.21+j*.048);
        arc(c,0,0,r,theta-.78*k,theta,hue,.048*s);
        oval(c,r*cos(theta),r*sin(theta),s*.049,s*.045,cream,hue,.68);
      }
      break;
    case 18:{
      const fall=clamp((k-.65)/.35)**2,Y=b.cy-s*.63*(1-fall);
      const r=s*(.13+.18*ease(k*2));
      c.globalAlpha*=ease(k*2);
      for(let j=-1;j<=1;j++){
        const X=b.x+j*r*.73;
        path(c,[X,Y-s*.52*fall,X,Y],linear(c,X,Y-s*.55,X,Y,col+'00',gold),null,.033*s);
      }
      glow(c,b.x,Y,r*1.67,col);
      seal(c,b.x,Y,r);break;
    }
  }
  c.restore();
}
function bowl(c,b,u,s){
  const x=b.x,y=b.foot-b.high-s*(.13+.65*(1-ease(u)));
  glow(c,x,y,s*.41,'#ffb44a',.9);
  c.beginPath();c.arc(x,y,s*.145,0,Math.PI);
  paint(c,cream,'#ff9125',1.5);
  oval(c,x,y,s*.146,s*.05,cream,gold,1);
  steam(c,x,y-s*.04,s*.66,u,'#fff0c1');
}
function spark(c,x,y,r,col){
  for(let i=0;i<4;i++){
    c.save();c.translate(x,y);c.rotate(i*tau*.25+.28);
    const points=[0,0,r*.44,-r*.16,r*.52,r*.06,r,0];
    path(c,points,col,null,max(2,r*.135));path(c,points,cream,null,max(1,r*.06));
    c.restore();
  }
  star(c,x,y,r*.38,4,cream);
}
function burst(c,x,y,id,p,s,boosted=false,crit=false){
  const col=ink(id),r=s*ease(p)*(boosted?.57:.35),white='#fffef2';
  glow(c,x,y,s*(boosted?.58:.38),col,.89);
  if(id===12){spark(c,x,y,r,col);return}
  if(id===17){paintSplash(c,x,y,r,p);return}
  if(id===18){seal(c,x,y,s*.21+r*.14);return}
  if(id===9){
    for(let j=0;j<2;j++)oval(c,x,y,r*(1-j*.35),r*(1-j*.35),j?white:col,null,1.9);
    return;
  }
  if(id===8){
    text(c,'!',x,y-r*.54,s*.37,white,'#994bbe');return;
  }
  if(id===4){
    for(const j of [-1,1])arc(c,x+r*.12,y+j*r*.46,r*.73,j*.09,j*1.55,col,max(1.4,s*.034));
    return;
  }
  if(id===1||id===3||crit)star(c,x,y,max(s*.11,r*.82),id===3?4:5,white,col,1.26);
  if(id===1)return;
  if(id===13&&p<.37)card(c,x,y,s*.28,.32);
  if(id===0)curve(c,x,y,x-s*.18,y-r*.47,x,y-r,col,1.42);
  const n=id===5?4:id===6?5:6;
  for(let i=0;i<n;i++){
    const a=i*tau/n+.29,R=r*(.89+.12*cos(i*4)),X=x+R*cos(a),Y=y+R*sin(a);
    const w=max(1,s*(.04+sin(i*3.2)*.01)*(1-p*.5));
    switch(id){
      case 0:case 11:{
        const hue=id===0?'#ffbc42':'#7bfd8c';
        oval(c,X,Y+r*p*.5,w,w*1.22,white,hue,.78);
        if(id===11&&i<3)oval(c,X,Y-r*.63,r*.2,r*.23,null,'#ddffe292');
        break;
      }
      case 5:
        hex(c,X,Y,w*2.7,w*2,col,'#e39745',.94);
        path(c,[X,Y,x+R*.4*cos(a),y+R*.4*sin(a)],col,null,1.1);break;
      case 6:oval(c,X,Y,w,w*1.35,'#ff816a','#0f0a21',.58);break;
      case 7:star(c,X,Y,w*1.44,4,'#ff7378');break;
      case 14:hex(c,X,Y,w*2.9,w*2.5,white,col,.68);break;
      case 15:star(c,X,Y,w*1.51,4,i%2?col:gold,white,.51);break;
      case 2:case 3:case 10:case 13:case 16:{
        if(id===10)oval(c,X,Y,w*2.39,w*1.62,null,'#deab6691');
        c.save();c.translate(X,id===3&&boosted?Y-r*.59:Y);c.rotate(a+3*p);
        c.fillStyle=id===10?'#ae8157':i%2?col:white;
        c.fillRect(-w,-w,id===13?w*1.13:w*2,w*2);c.restore();break;
      }
      default:
        path(c,[X,Y,x+R*.53*cos(a),y+R*.53*sin(a)],i%2?white:col,null,1.84);
    }
  }
}
function shattered(c,x,y,s,p){
  const r=s*(.36+.25*ease(p));
  for(let j=0;j<8;j++){
    c.save();c.translate(x+r*cos(j*2.4),y+r*sin(j*2.4)+p*p*s*.24);c.rotate(j+6*p);
    path(c,[0,-s*.08,s*.044,s*.071,-s*.048,s*.022],silver,'#9defffbb',.75,true);c.restore();
  }
}
// One primary effect per cast, with separate target effects for area spells.
function release(c,a,b,id,p,s){
  const col=ink(id),x=b.x,y=b.cy,r=s*ease(p);
  switch(id){
    case 1:
      oval(c,x,b.foot,r*.84,.42*r,col,null,2.4);
      for(let i=0;i<6;i++){
        const dx=r*.69*cos(i*tau/6),dy=r*.36*sin(i*tau/6);
        path(c,[x,b.foot,x+dx*.57-3,b.foot+dy*.63+3,x+dx,b.foot+dy],gold,null,1.42);
      }
      break;
    case 2:case 9:{
      const count=id===2?5:3;
      for(let j=0;j<count;j++){
        const w=id===2?s*(.16+4*p+j*.065):s*(.1+.94*ease(p)+j*.1);
        oval(c,a.x,a.cy,w,w*.74,j===1?cream:col,null,j===0?2.36:1.12);
      }
      break;
    }
    case 4:{
      for(const side of [-1,1])oval(c,x+side*s*.135,y,s*.28,s*.28,col,null,1.7);
      const v=y+s*(-.83+1.66*clamp(p*5));
      path(c,[x,y-s*.83,x,v],col,null,s*.12);
      path(c,[x,y-s*.83,x,v],cream,null,s*.061);break;
    }
    case 5:hex(c,a.x,a.foot,2*r,r,col,null,2);break;
    case 6:stroke(c,x,y,Math.PI*.5,s*1.25,s*.215,clamp(p*5),'#141220','#ff572f',true);break;
    case 10:
      trail(c,a,b,ease(p*6),gold,s*.128);trail(c,a,b,ease(p*6),cream,s*.043);
      star(c,x,y,s*.31,4,cream,gold,1);break;
    case 11:{
      const R=s*(.42+.59*ease(p));
      glow(c,x,y,R,'#40fc90',.96);
      hex(c,x,y,2.13*R,1.66*R,mint,'#62edac29',2.32);
      for(let j=0;j<6;j++)oval(c,x+cos(j*tau/6)*R,y+sin(j*tau/6)*R*.8,s*.061,s*.061,cream,mint);
      const Y=y-.63*r;
      oval(c,x,y-.3*r,r*.1,r*.41,null,'#beffdd8f');
      for(let j=-1;j<=1;j++)oval(c,x+r*j*.18,Y+abs(j)*.06*r,r*.215,r*.153,null,'#ceffdb9e');
      break;
    }
    case 12:{
      const X=a.x,Y=a.cy,q=clamp(p*2.6);
      glow(c,X,Y,s*.33,'#c8f5ff',.95);
      for(const side of [-1,1]){
        const x0=X+side*s*.2,y0=Y+s*.17;
        const x1=X-side*.175*s*q,y1=Y-s*.17*q;
        path(c,[x0,y0,x1,y1],col,null,s*.084);
        path(c,[x0,y0,x1,y1],cream,null,s*.026);
      }
      oval(c,X,Y,s*.16+r,s*.11+r*.71,col,null,2.9);break;
    }
    case 14:
      hex(c,a.x,a.foot,r*1.94,r*.88,col,'#5bccff1e',2);
      hex(c,a.x,a.foot,r*1.55,r*.71,cream,null,1.15);
      break;
    case 15:{
      const R=s*.27+r*.71;
      c.save();c.translate(x,b.foot);c.scale(1,.55);
      oval(c,0,0,R,R,col,'#498fff29',2.3);
      for(let j=0;j<2;j++){protractor(c,0,0,R*.96,1);c.rotate(Math.PI)}
      c.restore();
      beam(c,x,b.foot,s*.59*(1-p),s*1.45,col);
      for(let j=0;j<10;j++){
        const a=j*tau/10,X=x+R*cos(a),Y=y+s*(.33*p*p-.36*p)+R*sin(a)*.75;
        star(c,X,Y,s*(j%2?.055:.082),4,j%2?cream:gold);
      }
      break;
    }
    case 17:
      paintSplash(c,x,y,r*.92,p);break;
    case 18:{
      oval(c,x,b.foot,r*.84,.39*r,gold,null,2.5);
      oval(c,x,b.foot,r*.69,.32*r,col,null,1.6);
      for(let j=0;j<8;j++){
        const a=j*tau/8;
        star(c,x+r*.69*cos(a),y+r*.56*sin(a),s*.062,4,j%2?gold:cream);
      }
      const R=s*(.34+.08*sin(p*tau));
      glow(c,x,y,R*1.71,col);
      seal(c,x,y-p*s*.33,R);break;
    }
  }
}
function targetEffect(c,b,id,p,s,j){
  const x=b.x,y=b.cy,col=ink(id),r=s*ease(p);
  switch(id){
    case 0:
      for(let i of [0,1])oval(c,x,b.foot-(.12*i+.61*p)*s,s*.38,s*.136,i?gold:mint,null,1.8);
      break;
    case 3:case 12:burst(c,x,y,id,p,s,true);break;
    case 4:
      glow(c,x,y,s*.39,'#ffffff',1);
      for(const side of [-1,1])path(c,[x+side*.17*r,y-.39*s,x+side*.17*r,y+.41*s],cream,null,1.58);
      break;
    case 6:{
      // The seal lands on frame 26, eight frames after the ink strike.
      const k=(p*.55-8/30)*6;if(k<0)return;
      const w=s*(.22+.21*(1-ease(k)));
      box(c,x-w/2,y-w/2,w,w,1,'#ff654e','#8e2531',2.3);
      path(c,[x-.28*w,y-.22*w,x+.21*w,y-.22*w,x+.21*w,y+.16*w,x-.28*w,y+.16*w],cream,null,1);
      break;
    }
    case 7:
      beam(c,x,b.foot,s*.49,s*.95,'#ffa09a');
      beam(c,x,b.foot,s*.18,s*.97,'#ffe283');
      for(let j=0;j<3;j++){
        const X=x+.26*s*sin(2.45*j),Y=b.foot-r*(.42+.17*j);
        path(c,[X-.061*s,Y,X+.04*s,Y-.052*s],j%2?gold:cream,null,1.88);
      }
      break;
    case 8:
      oval(c,x,y,r*.53,r*.48,col,null,2.56);
      for(let i=0;i<4;i++)oval(c,x+.5*r*cos(1.57*i),y+.47*r*sin(1.57*i),.041*s,.032*s,cream,col,.82);
      text(c,'ABC'[j],x,y-s*.41*p,s*.35,silver);break;
    case 10:
      path(c,[x-.29*s,b.foot,x+.29*s,b.foot],gold,null,2.15);
      path(c,[x,b.foot-s*.16,x,b.foot+s*.055],cream,null,1.85);break;
    case 11:
      glow(c,x,y,.51*s,mint,.9);burst(c,x,y,id,p,s,true);break;
    case 13:
      box(c,x-s*.17,b.foot-s*.39,s*.34,s*.44,2,col,'#6462e591',2.27);
      burst(c,x,b.foot-s*.18,id,p,s*.74,true);
      text(c,'あいう'[j],x,b.foot-s*(.21+.4*p),s*.239,cream);
      break;
    case 14:
      for(const side of [-1,1]){
        const X=x+side*s*.38;
        beam(c,X,b.foot,.11*s,r*1.14,col);
        star(c,X,b.foot-r*1.14,s*.098,4,cream);
      }
      break;
    case 15:burst(c,x,y,id,p,s*.82,true);break;
    case 16:
      for(let i=0;i<6;i++){
        const a=tau*i/6+p*2.5,w=s*(i%2?.047:.072);
        const X=x+cos(a)*s*.397,Y=b.foot+sin(a)*s*.13-r*.89;
        path(c,[X,Y-w*1.48,X+w,Y,X,Y+w*1.48,X-w,Y],cream,i%2?'#50baff':col,.84,true);
      }
      oval(c,x,b.foot-.16*r,r*.57,r*.18,col,null,1.72);
      break;
    case 17:
      if(j)paintSplash(c,x,y,r*.35,p);
      break;
  }
}
function impactPoint(g,side,cell){
  const i=side?55-cell:cell,r=Math.floor(i/7);
  const x=g.ox+(i%7+.5*(r&1))*g.dx,foot=g.oy+(r+.195)*g.dy;
  return {x,foot,cy:foot-.12*g.unit};
}
function spell(c,e,d,m,s,labels,g,side) {
  const a=m[e.from],b=e.cell!=null?impactPoint(g,side,e.cell):m[e.to];if(!a||!b||e.cancelAt<=e.t+d)return;
  const id=a.id,col=ink(id),power=e.type==='skill',z=d-e.delay;
  s*=e.star===3?1.2:e.star===2?1.1:1;
  if(power&&z<0){
    windup(c,a,b,e,d,s,col);
    labels.push({
      unit:e.from,family:'skill',label:e.kind==='ambush'?meta(id).openingSkill:meta(id).skill,x:a.x,y:a.foot-a.high-10-d*8,size:min(15,max(10,s*.2)),
      color:col,alpha:1,priority:7,maxW:max(68,s*1.55)
    });
    return;
  }
  if(e.flight){
    for(let i=0;i<e.targets.length;i++){
      if(power&&i&&(id===11||id===15||id===17))break;
      const bounce=(id===8||id===3)&&i>0;
      const u=1+(z-e.flight-i*e.interval)/(bounce?e.interval:e.flight);
      if(u<0||u>=1)continue;
      const source=bounce?m[e.targets[i-1]]:a,dest=e.cell!=null?b:m[e.targets[i]];
      if(power&&id===0)bowl(c,b,u,s);
      else if(source&&dest)projectile(c,source,dest,id,u,s,power,i,e.variant||0);
    }
  }else if(!power)sweep(c,a,b,e,d,s);
  const age=z-e.flight;
  if(!power||age<0)return;
  const length=id===2?.5:id===9?.4:id===12?.3:.55;
  const f=age/length;
  if(f<1){
    c.save();c.globalAlpha*=1-f;
    release(c,a,b,id,f,s);
    if(id===6&&e.targets.length>1){
      for(const k of e.targets.slice(1)){
        const other=m[k];
        if(other)stroke(c,other.x,other.cy,other.x<a.x?-.65:.65,s*.94,s*.14,clamp(f*6),'#211628','#ff8768',true);
      }
    }
    c.restore();
  }
  if(id===11&&e.cell!=null)return; // Actual occupants are recorded on each pulse.
  for(let i=0;i<e.targets.length;i++){
    const p=(age-i*e.interval)/.55,dest=m[e.targets[i]];
    if(p<0||p>=1||!dest||dest===a&&id===12)continue;
    c.save();c.globalAlpha*=1-p;
    targetEffect(c,dest,id,p,s,i);
    c.restore();
  }
}
function indicator(c,b,id,s,t,count=1){
  const {x,cy:y,foot,high,foe}=b;
  switch(id){
    case 0:
      steam(c,x,foot,s*.78,t,'#ffa042ce');break;
    case 2:{
      const theta=t*6;
      note(c,x+s*.2,foot-high-s*(.073+.043*sin(theta)),s*.23,'#ff99d3');break;
    }
    case 6:{
      const X=x+s*.24,w=s*.096;
      path(c,[X-w,y-w,X+w,y-w,X+w,y,X,y+w,X-w,y],red,'#572832',1.53,true);
      path(c,[X+w*.33,y-w,X-w*.36,y-.16*w,X+.21*w,y,X,y+w],cream,null,1.18);break;
    }
    case 9:{
      const Y=foot-high-s*.17,w=s*.092;
      path(c,[x-w*1.18,Y-w*.44,x-w*.6,Y-w*.44,x+w*.38,Y-w,x+w*.38,Y+w,x-w*.6,Y+w*.44,x-w*1.18,Y+w*.44],outline,'#decdff',1,true);
      arc(c,x,Y,w*.99,-.58,.58,cream,1.33);
      path(c,[x-w,Y+w,x+w,Y-w],red,null,2.05);
      break;
    }
    case 10:
      for(let j=0;j<min(5,count);j++)
        oval(c,x+(foe?-1:1)*s*.203,y+s*(.08-j*.041),s*.076,s*.025,gold,null,max(.98,s*.022));
      break;
  }
}
// Derive status displays from the same replay whenever the viewer seeks.
function attachStatuses(list,t,m){
  for(const e of list){
    if(t<e.t)break;
    const age=t-e.t-e.delay-e.flight;
    if(age<0||age>=statusTime[e.id])continue;
    const targets=e.id===10?[e.from]:e.id===6?[e.to]:e.targets;
    for(const uid of targets){
      const b=m[uid];if(!b||b.dead>=0||(e.id===9&&!b.u.stunned))continue;
      if(e.id===5||e.id===12||e.id===14){
        if(e.id!==12||uid===e.from){b.shieldKind=e.id;b.shieldAge=age}
      }else{
        b.status??={};
        b.status[e.id]=(e.variant||0)+1;
      }
    }
  }
}
const statusTime={0:4,2:5,5:4,6:4,9:1.5,10:Infinity,12:4,14:4};
function dizzy(c,x,y,r,t){
  for(let i=0;i<3;i++){
    const a=t*5+i*tau/3;
    star(c,x+cos(a)*r*.71,y+sin(a)*r*.18,max(3.4,r*.22),5,gold,'#794017',.85);
  }
}
function recover(c,x,y,s,p){
  for(let i=-1;i<=1;i++){
    const X=x+i*s*.273,Y=y-s*.47*p+abs(i)*s*.081,w=s*(i?.061:.094);
    glow(c,X,Y,w*2,mint);
    path(c,[X-w,Y,X+w,Y],mint,null,w*.62);
    path(c,[X,Y-w,X,Y+w],mint,null,w*.62);
  }
}
function rise(c,x,y,s,p){
  beam(c,x,y,s*.72,s*1.7,gold);
  for(let j=0;j<16;j++){
    const a=j*2.49;
    star(c,x+s*.69*cos(a)*p,y-s*.5+s*sin(a)*p,s*.071,4,gold);
  }
}
function down(c,x,y,s,p,confetti=false){
  for(let i=0;i<9;i++){
    const a=i*2.37;
    if(confetti){
      c.fillStyle=[mint,red,gold][i%3];c.fillRect(x+cos(a)*p*s,y+sin(a)*s*p+s*p*p*.3,s*.1,s*.065);
    }else oval(c,x+cos(a)*p*s*.61,y+sin(a)*p*s*.5-p*s*.38,s*.16*p,s*.16*p,null,'#e3f5f9b3');
  }
}
// Contacts use local motion only. The same grid and scale stay visible throughout combat.
const evaded=e=>e.type==='dodge'||e.type==='miss'||e.type==='evade';
const intercepted=e=>e.type==='hit'&&e.blocked>=e.value;
const hpLoss=e=>e.hpBefore!=null?e.hpBefore-e.hpAfter:e.value-(e.blocked||0);
// Frontmost point of each contact pose in model-height units. Project it
// with the atlas camera so a long reach and a short reach land on the same
// target. Only visual offsets are changed, never pathing or a replay event.
const contact={
  1:[[-.059,.649,.963],[.036,.674,.912]],5:[[-.049,.568,.587]],
  6:[[0,.627,1.085],[.083,.593,1.088],[.083,.679,1.076]],
  9:[[.018,.575,.621]],10:[[-.035,.66,.573]],
  12:[[.031,.595,.657],[-.031,.596,.657]],14:[[0,.621,.601]],18:[[-.037,.631,.80]]
};
function stageFight(points,m,fx,g,still){
  for(const [e,d] of fx){
    const b=m[e.to];
    if(!b)continue;
    if(e.type==='hit'){
      if(d<.56)b.loss=(b.loss||0)+hpLoss(e)*clamp((.56-d)/.41);
      if(e.covered!=null&&d<.36)b.guard={ward:m[e.covered],d};
      if(d<.39&&(!b.struck||d<.06||e.crit))b.struck={e,d};
    }else if(e.type==='leap'&&d<e.duration&&m[e.from])m[e.from].jump=d/e.duration;
    else if(evaded(e)&&d<.4)b.struck={e,d};
    else if(e.type==='heal'&&d<.26)b.healing=d;
  }
  for(const p of points){
    const h=p.high,a=p.action;
    let dx=0,dy=0;
    if(!still&&a&&p.dead<0){
      const {event:e,age}=a,b=m[e.to],skill=e.type==='skill';
      if(b&&b!==p&&b.foe!==p.foe){
        const x=b.x-p.x,y=b.cy-p.cy,d=Math.hypot(x,y)||1;
        const strike=meta(p.id).range===1&&!e.flight;
        const span=e.duration-e.delay,z=age-e.delay;
        const hold=min(span*.36,skill?.083:.072);
        const fraction=age/max(.001,e.delay);
        const prep=sin(Math.PI*clamp(fraction/.78));
        const extend=clamp((fraction-.45)/.55);
        const recovery=clamp((z-hold)/max(.001,span-hold));
        const stride=extend*extend*(3-2*extend)*(1-recovery*recovery*(3-2*recovery));
        const pull=(strike?.123:.066)*h*prep;
        dx=-pull*x/d;dy=-pull*y/d+h*prep*.037;
        const tips=strike&&!skill&&contact[p.id];
        if(tips){
          const [tx,ty,tz]=tips[(e.variant||0)%tips.length];
          // Adjust reach in the current view, never rotate the entire body
          // back and forth to compensate for alternating hands.
          const yaw=p.yaw;
          const vx=x-h*(tx*cos(yaw)+tz*sin(yaw));
          const vy=y-h*(.47-.9874*ty+.158*(tz*cos(yaw)-tx*sin(yaw)));
          const gap=Math.hypot(vx,vy)||1;
          const reach=max(0,gap-.055*b.high);
          const run=min(d*.75,h*1.10,reach)*stride;
          // If both actors step in, share the closing distance. Compute
          // both offsets before applying either to keep the view symmetric.
          p.contact={target:b.key,x:run*vx/gap,y:run*vy/gap,weight:stride};
        }else{
          const thrust=(strike?min(h*.46,d*.39):min(h*.115,d*.15))*stride;
          dx+=thrust*x/d;dy+=thrust*y/d-h*stride*(strike?.053:.017);
        }
        p.dash=strike?sin(extend*Math.PI)*stride:0;
        if(strike&&z>=0)a.age=e.delay+span*recovery;
      }
    }
    const hit=p.struck;
    if(hit){
      const {e,d}=hit,from=m[e.from]||p;
      const strong=e.crit||e.skill||p.dead>=0;
      const dodge=evaded(e),block=intercepted(e);
      const x=p.x-from.x,y=p.cy-from.cy,dist=Math.hypot(x,y)||1;
      const impulse=ease(d/.068)*(1-ease((d-.075)/.284));
      const kick=h*(strong?.205:.128)*impulse*(block?.36:1);
      if(!still&&!dodge&&p.action){
        p.flinch=impulse*(strong?1:.77)*(block?.4:1);
        p.bank=-p.flinch*x/dist;
      }
      if(!still){
        if(dodge){
          dx-=y/dist*kick*1.35;dy+=x/dist*kick*.74-h*.087*impulse;
        }else{
          dx+=x/dist*kick+(strong?sin(142*d)*h*.023*impulse:0);
          dy+=y/dist*kick-h*(strong?.123:.055)*impulse;
        }
      }
      if(!dodge){
        p.flash=(still?.24:strong?.76:.53)*clamp(1-d/(strong?.207:.139));
        p.tint=block?'#9ceaff':d<.043?'#fff9ed':e.crit?'#ffd04f':'#ff604c';
      }
    }else if(p.healing!=null){
      p.flash=.52*clamp(1-p.healing/.225);p.tint=mint;
    }
    if(!still&&p.jump!=null&&p.dead<0)dy-=p.high*.68*4*p.jump*(1-p.jump);
    p.dx=dx;p.dy=dy;
  }
  for(const p of points){
    if(p.contact){
      const a=p.contact,b=m[a.target],other=b.contact;
      const factor=other?.target===p.key?1/(1+other.weight):1;
      const x=b.x-p.x,y=b.cy-p.cy,d=Math.hypot(x,y)||1;
      // Keep a visible torso width between the actors as their feet cross.
      const closing=(a.x*x+a.y*y)/d;
      const k=closing>0?min(factor,max(0,d-.37*min(p.high,b.high))/closing):factor;
      p.dx+=k*a.x;p.dy+=k*a.y;
    }
  }
  for(const p of points){
    p.base={...p};
    p.x=max(7,min(g.w-7,p.x+p.dx));
    p.foot+=p.dy;p.cy+=p.dy;
  }
}
// Draw under the actors. Surface only tiles named by a cast, and mark the
// outer edge of a one-hex splash even if part of that area is unoccupied.
function skillTiles(c,g,m,fx,side){
  const dx=g.dx,dy=g.dy;
  for(const [e,d] of fx){
    if(e.type==='pool'&&d<(e.value===2 ? .32 : .6)){
      const p=impactPoint(g,side,e.cell),y=p.foot-.195*dy;
      c.save();
      c.globalAlpha*=e.value===2?clamp(1-d/.32):1;
      for(let i=0;i<7;i++){
        const X=p.x+dx*[0,1,.5,-.5,-1,-.5,.5][i],Y=y+dy*[0,0,1,1,0,-1,-1][i];
        if(Y<g.oy-1||Y>g.oy+7*dy+1||X<g.ox-1||X>g.w-g.ox+1)continue;
        hex(c,X,Y,.94*dx,.94*dy,'#a8ee6ba1','#96ee473e',1.2);
        oval(c,X+sin(i*4)*dx*.23,Y-dy*d*.4,dx*(.022+d*.04),dx*(.022+d*.04),'#ddff96',null,1);
      }
      c.restore();
    }
    if(e.type!=='skill'||e.cancelAt<=d+e.t)continue;
    const a=m[e.from],land=e.delay+e.flight,age=d-land;
    if(e.id===18&&age>=0&&age<1){
      const b=m[e.to];
      if(b){
        c.save();c.translate(b.base.x,b.base.foot+dy*.13);c.scale(1,.5);
        c.globalAlpha*=.94*clamp((1-age)*3.5);
        seal(c,0,0,g.unit*(.42+.15*ease(age*6)));
        c.restore();
      }
    }
    const chain=(e.targets.length-1)*e.interval;
    if(!a||age>.23+chain)continue;
    const supportive=[0,2,5,7,14,16].includes(e.id),tone=supportive?'#6debbd':a.foe?'#ff8576':'#ffc777';
    const center=e.cell!=null?{base:impactPoint(g,side,e.cell)}:[11,15,17].includes(e.id)?m[e.to]:[5,9,12].includes(e.id)?a:null;
    const cast=clamp(d/Math.max(.01,land)),fade=clamp(1-(age-chain)/.23);
    const x=a.base.x,y=a.base.foot-dy*.195;
    c.save();c.globalAlpha*=fade;
    if(age<.05){
      const r=.35+.11*cast,angle=-Math.PI/2;
      c.save();c.translate(x,y+dy*.16);c.scale(1,.47);
      oval(c,0,0,g.unit*r,g.unit*r,ink(a.id),ink(a.id)+'30',1.6);
      c.beginPath();c.arc(0,0,g.unit*(r+.07),angle,angle+tau*cast);paint(c,cream,null,2.3);
      c.restore();
    }
    if(center){
      const X=center.base.x,Y=center.base.foot-dy*.195;
      c.save();c.globalAlpha*=.24+.36*cast;
      for(let j=0;j<6;j++){
        const cx=X+dx*[1,.5,-.5,-1,-.5,.5][j],cy=Y+dy*[0,1,1,0,-1,-1][j];
        if(cy<g.oy-1||cy>g.oy+7*dy+1||cx<g.ox-1||cx>g.w-g.ox+1)continue;
        hex(c,cx,cy,dx*.93,dy*.93,tone,tone+'16',1.05);
      }
      c.restore();
    }
    if(e.id===3&&e.targets.length>1){
      const last=m[e.targets.at(-1)];
      if(last)path(c,[x,y,last.base.x,last.base.foot-dy*.195],'#96dfffad',null,2.5);
    }
    for(const [j,k] of e.targets.entries()){
      if(e.cell!=null)break;
      const b=m[k];if(!b||b.dead>=.2||b===a&&e.id===12)continue;
      const q=age-j*e.interval;
      if(q>.23)continue;
      const X=b.base.x,Y=b.base.foot-dy*.195;
      c.save();c.globalAlpha*=clamp(1-q/.23)*(.32+cast*.68);
      const r=.94-.13*cast+.15*ease(q/.2);
      hex(c,X,Y,dx*r,dy*r,tone,tone+(q>=0?'48':'21'),q>=0?2.4:1.6);
      const dist=dx*r*.5;
      for(const dir of [-1,1]){
        const x=X+dir*dist;
        path(c,[x,Y-dy*.15,x-dir*dx*.08,Y,x,Y+dy*.15],null,q>=0?cream:tone);
      }
      c.restore();
    }
    c.restore();
  }
}
function groundFX(c,points,g){
  const s=g.unit;
  for(const p of points){
    if(p.guard?.ward){
      const ally=p.guard.ward;
      c.save();c.globalAlpha*=1-p.guard.d/.36;
      path(c,[ally.x,ally.cy,p.x,p.cy],'#bfeeff',null,max(2,s*.048));
      oval(c,ally.x,ally.cy,s*.34,s*.43,'#bfeeff','#74c7ff40',1.9);
      c.restore();
    }
    const struck=p.struck;
    if(struck&&!evaded(struck.e)){
      const {d,e}=struck,q=clamp(d/.35),heavy=e.crit||e.skill||p.dead>=0;
      if(q===1)continue;
      const r=s*(heavy?.82:.48)*(.37+.63*ease(q)),x=p.base.x,y=p.base.foot;
      c.save();c.globalAlpha*=1-q;
      const col=intercepted(e)?silver:e.crit?gold:'#ff9673';
      oval(c,x,y,r,r*.41,col,null,(heavy?3:1.5)*(1-q*.7));
      if(heavy){
        oval(c,x,y,r*.88,r*.36,cream,null,1.35);
        for(let j=0;j<10;j++){
          const a=j*2.4,dx=r*cos(a),dy=r*.42*sin(a);
          path(c,[x+dx*.55,y+dy*.55,x+dx,y+dy,x+dx*1.29,y+dy*1.29],col,null,max(.8,s*.019));
        }
      }
      c.restore();
    }
  }
}
// Reuse one mask per resolution for contact flashes and dash trails.
// Masking never affects other units or the battlefield behind the actor.
const masks=new Map();
function silhouette(c,p,strip,m,t,art,light){
  if(!(p.flash>0||p.dash>.08)||p.high<=0)return;
  const side=light?160:320;
  let stamp=masks.get(side);
  if(!stamp){
    const a=document.createElement('canvas');a.width=a.height=side;stamp=a.getContext('2d');
    masks.set(side,stamp);
  }
  const h=p.high,k=side*.375/h,r=side*.5/k;
  stamp.save();stamp.clearRect(0,0,side,side);stamp.scale(k,k);stamp.translate(r,r+h*.54);
  if(p.live){
    const {image,x,y,size,left,top,span}=p.live;
    stamp.drawImage(image,x,y,size,size,left*h,-top*h,span*h,span*h);
  }else if(strip)expose(stamp,p,m,strip);
  else if(p.id<0){stamp.scale(h/100,h/100);monster(stamp,meta(p.id).key,t)}
  else{
    const image=art(p.id,p.star);
    if(image?.complete&&image.naturalWidth){
      const w=h*image.naturalWidth/image.naturalHeight;
      if(p.reverse??p.foe)stamp.scale(-1,1);
      stamp.drawImage(image,-w/2,-h,w,h);
    }
  }
  stamp.restore();
  stamp.save();
  stamp.globalCompositeOperation='source-in';
  stamp.fillStyle=p.flash>0?p.tint:ink(p.id);
  stamp.fillRect(0,0,side,side);
  stamp.restore();
  const draw=(a,dx,dy)=>{
    c.save();c.globalAlpha*=a;
    c.drawImage(stamp.canvas,p.x-r+dx,p.foot-r-h*.54+dy,r*2,r*2);c.restore();
  };
  if(p.flash>0)return ()=>draw(p.flash,0,0);
  draw(.23*p.dash,-p.dx*.43,-p.dy*.43);
}
function strikeFX(c,a,b,e,d,s){
  const q=clamp(d/.32),critical=e.crit,block=intercepted(e);
  const heavy=critical||e.skill||e.reaction||b.dead>=0;
  const col=block?silver:critical?gold:e.reaction?'#56e9ff':b.foe?'#ff995f':'#ff6868';
  const theta=Math.atan2(b.cy-a.cy,b.x-a.x);
  c.save();c.translate(b.x,b.cy);c.rotate(theta);
  c.globalAlpha*=1-q;
  if(e.reaction&&!block&&q<.79){
    // The second gauntlet hit sends a double arc away from the impact point.
    c.save();
    const reach=s*(.21+.42*ease(q));
    c.globalAlpha*=1-q;
    for(const h of [-1,1]){
      const v=sin(17*q+h)*.067;
      const arc=[-reach*.52,h*reach*.08,-reach*.16,h*reach*(.21+v),-.04*reach,h*reach*.115,reach*.26,h*reach*(.39-v),reach*.19,h*reach*.22,reach*.77,h*reach*.46];
      path(c,arc,'#209cf0',null,s*.061);
      path(c,arc,'#ccffff',null,s*.022);
    }
    c.restore();
  }
  if(block){
    const r=s*(.28+.18*ease(q));
    path(c,[-r*.8,-r*.46,-r*.33,-r,-r*.04,0,-r*.33,r,-r*.8,r*.46,-r,0],silver,'#8ecbff63',2,true);
  }else{
    if(heavy){
      const R=s*(.13+.61*ease(q));
      const shaft=linear(c,-R*1.53,0,R*.86,0,col+'00',col,'#fffbdb',col+'00');
      path(c,[-R*1.53,-s*.07,R*.93,0,-R*1.53,s*.07],null,shaft);
    }
    const R=s*(heavy?.58:.36);
    glow(c,0,0,R*(1.07-q*.68),col,.88);
    for(let j=0;j<(heavy?12:6);j++){
      const angle=j*2.40+e.from*.89;
      c.save();c.rotate(angle);
      const l=R*(.72+.28*cos(j*19))*(.46+ease(q));
      const inner=l*ease(q*.94),w=max(.9,s*(j%3?.018:.037)*(1-q));
      path(c,[inner,-w,l,0,inner,w],null,j%2?cream:col);
      c.restore();
    }
    c.rotate(.36+.61*q);
    star(c,0,0,R*.84*(1-q),4,'#fff7ce',col,1.36);
    if(critical){c.rotate(.67);star(c,0,0,R*1.28*(1-q),4,cream,gold,1.94)}
  }
  c.restore();
}
function finalBlow(c,p,d,s){
  c.save();
  c.translate(p.x,p.cy);
  const q=clamp(d/.58),color=sideInk(p.foe);
  c.globalAlpha*=clamp(1-d);
  if(q<1){
    const u=ease(q);
    c.save();c.rotate(-.65);
    const grad=linear(c,-s,0,s,0,color+'00','#fff4ce',color+'00');
    path(c,[-s*u,0,0,-s*.059*(1-q),s*u,0,0,s*.059*(1-q)],null,grad);
    c.restore();
    glow(c,0,0,s*(.67-q*.4),color,.9*(1-q));
  }
  for(let j=0;j<14;j++){
    const a=j*2.39,r=s*(.23+.42*q)*(1-.31*sin(j*5));
    const x=r*cos(a),y=r*sin(a)-s*d*.84;
    c.save();c.translate(x,y);c.rotate(j+d*4.22);
    const w=s*(.021+abs(cos(j))*.036)*(1-d*.77);
    path(c,[0,-w*1.57,w,0,0,w,-w,0],null,j%2?color:cream);
    c.restore();
  }
  c.restore();
}
const gearColors={sweep:'#ffa95a',split:'#68e1ff',discharge:'#b1a1ff',echoHit:'#ef93ff'};
// Only one ground effect per sweep or discharge. Bolts use their actual flight time.
function gearFX(c,e,d,a,b,s){
  const col=gearColors[e.kind],x=b.x,y=b.cy;
  if(!col||d>=(e.flight||0)+.32)return;
  c.save();
  if(e.flight){
    const t=clamp(d/e.flight),trail=max(0,t-.4),bend=(x<a.x?-1:1)*s*.34;
    const X=lerp(a.x,x,t)+bend*sin(t*Math.PI),Y=lerp(a.cy,y,t)-s*.28*sin(t*Math.PI);
    const tx=lerp(a.x,x,trail)+bend*sin(trail*Math.PI),ty=lerp(a.cy,y,trail)-s*.28*sin(trail*Math.PI);
    c.globalAlpha*=clamp(1-(d-e.flight)*6);
    path(c,[tx,ty,X,Y],col,null,s*.052);
    path(c,[tx,ty,X,Y],cream,null,s*.016);
    glow(c,X,Y,s*.20,col,.8);
    if(e.kind==='echoHit')star(c,X,Y,s*.14,4,cream,col,s*.025);
    else{
      c.translate(X,Y);c.rotate(Math.atan2(Y-ty,X-tx));
      path(c,[s*.12,0,-s*.07,-s*.063,-s*.035,0,-s*.07,s*.063],col,cream,s*.014,true);
    }
  }else{
    const t=clamp(d/.32),r=s*(.28+.85*ease(t));
    c.globalAlpha*=(1-t)*.96;
    c.translate(x,y);c.scale(1,.63);
    if(e.kind==='sweep'){
      c.rotate(t*3);
      for(let j=0;j<2;j++){
        c.rotate(Math.PI);
        c.beginPath();c.arc(0,0,r,-1.42,1.06);
        c.arc(0,0,r*.87,1.06,-1.42,true);c.closePath();
        paint(c,cream,col,s*.014);
      }
    }else{
      const pts=[];
      for(let j=0;j<=36;j++){
        const angle=j*tau/36,radius=r*(1+.12*sin(j*2.97+t*11));
        pts.push(radius*cos(angle),radius*sin(angle));
      }
      path(c,pts,col,null,s*.081,true);
      path(c,pts,cream,null,s*.022,true);
    }
  }
  c.restore();
}
const notices={crane:'스킬 방어',silence:'침묵',slow:'공속 감소',resist:'제어 방어',cleanse:'정화',leap:'기습'};
function pop(c,e,d,m,s,labels){
  const a=m[e.from],b=m[e.to];if(!b||!a)return;
  if(e.type==='gear')return gearFX(c,e,d,a,b,s);
  const x=b.x,y=b.cy;
  if(e.type==='counter'&&d<.38){
    c.save();
    c.globalAlpha*=clamp((.38-d)/.2);
    const k=clamp(d/e.flight),pathPoints=[a.x,a.cy];
    for(let j=1;j<=9;j++){
      const f=k*j/9;
      pathPoints.push(lerp(a.x,x,f),lerp(a.cy,y,f)+(j<9?sin(40*d+4*j)*s*.077:0));
    }
    path(c,pathPoints,'#4dbfff',null,s*.074);
    path(c,pathPoints,'#deffff',null,s*.026);
    c.restore();
  }
  if(notices[e.type]&&d<.68){
    labels.push({unit:b.key,family:'skill',label:e.guarded?'기습 방어':notices[e.type],
      x,y:b.foot-b.high-11-d*13,size:min(14,max(10,s*.19)),color:e.type==='cleanse'||e.type==='resist'?mint:gold,
      alpha:clamp((.68-d)*4),priority:6,maxW:max(64,s*1.46)});
    return;
  }
  const col=e.type==='heal'?mint:e.type==='shield'?silver:ink(e.id);
  if(e.type==='death'){
    if(d<1){
      finalBlow(c,b,d,s);
      if(b.id===-6)down(c,x,y,s,d,true);
    }
    return;
  }
  const dodge=evaded(e),block=intercepted(e),support=e.type==='heal'||e.type==='shield';
  if((!dodge&&!support&&e.type!=='hit')||d>=.72)return;
  const special=e.kind==='counter'?'반격 ':e.kind==='ambush'?'기습 ':'';
  const featured=e.type==='hit'&&(e.crit||e.hpAfter===0||special);
  const boosted=e.skill||e.crit||featured;
  const p=clamp(d/.72),amt=clamp(d/.32);
  if(amt<1){
    c.save();c.globalAlpha*=featured?1:e.skill?.89:.72;
    if(e.type==='hit'){
      if(gearColors[e.kind])glow(c,x,y,s*.32,gearColors[e.kind],1-amt);
      else strikeFX(c,a,b,e,d,s*(featured?1:e.skill?.89:.69));
      c.globalAlpha*=1-amt;
      if(b.u.painted&&!e.skill&&!block&&e.id!==17)paintSplash(c,x,y,s*.29*ease(amt),amt);
      if(!e.skill&&!e.crit&&!block&&!gearColors[e.kind])burst(c,x,y,e.id,amt,s*.78,false,false);
      if(e.blocked&&b.u.shield===0)shattered(c,x,y,s,amt);
    }else if(dodge){
      c.globalAlpha*=1-amt;
      for(let j=0;j<3;j++){
        const w=s*(.32+.25*amt),Y=y+(j-1)*s*.11;
        path(c,[x-w,Y,x+w,Y-.07*s],linear(c,x-w,Y,x+w,Y,silver+'00',cream,silver+'00'),null,max(1,s*.031));
      }
    }else{
      c.globalAlpha*=1-amt;
      if(e.type==='heal'){
        glow(c,x,y,s*.62,mint,.8);recover(c,x,y,s,amt);
        oval(c,x,b.foot-.45*s*amt,s*.37,s*.12,mint,null,1.8);
      }else glow(c,x,y,s*.48,col,.75);
    }
    c.restore();
  }
  const amount=dodge?0:Math.round(e.type==='hit'?hpLoss(e):e.value);
  const label=dodge?'회피':block?'방어':(e.type==='heal'?'+':e.type==='shield'?'◇':'−')+amount+(e.crit?'!':'');
  const color=dodge||block?silver:support?col:gearColors[e.kind]||(e.crit?gold:e.reaction?'#91f5ff':b.foe?'#fff9e1':'#ff9082');
  const size=(featured?1.32:boosted?1.01:.94)*min(20,max(11,s*.222))*(1+.16*sin(amt*Math.PI));
  const side=b.x>a.x?1:-1;
  labels.push({
    label:special+label,x:x+s*side*.27,y:y-s*(.21+.51*ease(p)),size,color,
    alpha:clamp((1-p)*3),priority:(featured?8:e.crit?6:e.skill?4:support?1:2)-d,
    maxW:s*1.5,unit:b.key,family:e.type,dodge,block,heavy:e.crit&&!block
  });
}
// Keep the strongest current number per target and category. Try nearby spaces
// before dropping a secondary readout. Never stack two numbers on a face.
function floatLabels(c,labels,g,points){
  const slots=[],used=new Set();
  labels.sort((a,b)=>b.priority-a.priority);
  c.save();
  for(const item of labels){
    if(slots.length>=min(8,max(4,Math.floor(g.w*g.h/46000))))break;
    const {label,size,color,alpha,maxW}=item;
    const key=item.unit+'-'+item.family;
    if(used.has(key))continue;
    c.font='800 '+size+'px '+font;
    const w=min(g.w-4,maxW,c.measureText(label).width)+6,h=size*1.23;
    const edge=min(28,g.h*.077);
    let best,score=Infinity;
    for(const v of [0,-1,1,-2,2])for(const u of [0,-.83,.83]){
      let cost=abs(u)*2+abs(v);
      if(cost>=score)continue;
      const x=max(w/2,min(g.w-w/2,item.x+u*w));
      const y=max(edge+h*.55,min(g.h-g.hud-h*.57,item.y+v*h));
      if(slots.some(q=>abs(x-q.x)<(q.w+w)*.5&&abs(y-q.y)<(q.h+h)*.5))continue;
      for(const p of points)if(p.dead<0){
        if(abs(x-p.x)<w*.5+p.high*.109&&abs(y-p.foot+p.high*.897)<h*.51+p.high*.128)cost+=5;
        if(abs(x-p.base.x)<w*.5+p.rad&&abs(y-p.base.foot-g.dy*.2)<h*.55+4)cost+=3;
      }
      if(cost<score){score=cost;best={x,y,w,h}}
    }
    if(!best||score>4&&item.priority<5)continue;
    const {x,y}=best;
    slots.push(best);used.add(key);
    c.globalAlpha=alpha;
    if(item.family==='skill'){
      const a=w*.5+4;
      box(c,x-a,y-h*.5,a*2,h,3,color,'#07131df4',1.12);
      path(c,[x-4,y+h*.5,x+4,y+h*.5,x,y+h*.5+4],null,color);
      text(c,label,x,y,size,cream,null,maxW);
    }else if(item.heavy){
      c.save();c.translate(x,y);c.rotate(-.085);
      const a=w*.68,b=h*.54;
      path(c,[-a,-b*.43,-a*.35,-b,a,-b*.69,a*.72,0,a,b*.54,-a*.65,b],gold,'#652323',1.28,true);
      text(c,label,0,0,size,color,'#341011',maxW);c.restore();
    }else text(c,label,x,y,size,color,'#081119',maxW);
  }
  c.restore();
}
// Anchor gear to the same base as the name and health bar, even during a dash.
// Leave a gap between adjacent icons and reserve room for the row of stars.
function equipmentMarks(c,p,g,bottom,limit){
  const ids=p.kit;
  if(!ids.length)return;
  const r=min(limit,g.dx*.131,max(4.5,p.rad*.38));
  const y=min(p.foot+p.rad*.1,bottom-1)-r;
  const edge=min(g.dx*.46-r,max(r*1.35,p.rad*.91));
  for(let i=0;i<ids.length;i++){
    const dx=ids.length===3?(i-1)*(2*r+1.6):ids.length===2?(2*i-1)*edge:edge;
    equipmentMark(c,ids[i],p.x+dx,y,r);
  }
}
// Reuse the bag's vector symbols and cache each path across units and frames.
const badgePaths=new Map();
function equipmentMark(c,id,x,y,r){
  const item=itemById(id);
  if(!item)return;
  const key=item.icon;
  if(!badgePaths.has(key)){
    const svg=icon(key),d=svg.match(/<path d="([^"]+)"/)?.[1];
    badgePaths.set(key,{path:d&&typeof Path2D!=='undefined'?new Path2D(d):null,filled:svg.includes('fill="currentColor"')});
  }
  const {path:shape,filled}=badgePaths.get(key);
  box(c,x-r,y-r,2*r,2*r,r*.46,'#10202c',item.color,min(1.4,r*.26));
  if(!shape){star(c,x,y,r*.73,4,cream);return}
  c.save();c.translate(x,y);c.scale(r/14,r/14);c.translate(-12,-12);
  c.fillStyle=c.strokeStyle='#081d23';c.lineWidth=filled?1.6:2.9;
  if(filled)c.fill(shape);
  c.stroke(shape);
  c.restore();
}
function scoutingTitle(p){
  const d=meta(p.id);
  const header=[d.name,d.roleName||d.role,d.specialty].filter(Boolean).join(' · ');
  return [header,...equipment(p.u).map(id=>{
    const gear=itemById(id);
    return gear.name+' · '+gear.desc;
  })].join('\n');
}
function present(c,p,m,t,g,art,still,legacy,student){
  const {u,id,x,foot,high,dead,action,impact,lift}=p;
  if(dead>=1)return;
  // A short worker delay is normal. Keep the previous 3D frame across
  // pose boundaries. If a device really stalls, use the matching sprite
  // for the rest of this fight instead of alternating camera angles.
  const tile=p.live;
  const stalled=tile&&g.battle&&(t-tile.t>.38||t-tile.t>.14&&performance.now()-tile.sent>185);
  // A new 3D atlas starts empty. Use the small portrait while it warms,
  // instead of downloading every fallback animation on every student PC.
  // Keep real sheet mode immediate and recover if combat poses are late.
  const missing=!tile&&(!student||g.battle&&t>=.2);
  const backup=(legacy||missing||stalled||p.useSheet)&&reel(p,t,still);
  if(backup){
    // A cold first draw includes shader compilation. Give the worker a
    // chance to send a current pose before measuring sustained overload.
    if(stalled&&tile.stable)p.sheet=true;
    p.live=null;
  }
  const strip=!p.live&&backup;
  let ly=0,lean=0;
  if(!still){
    if(id<0){
      if(dead>=0)lean=(p.foe?-1:1)*1.35*ease(dead*1.5);
      else if(u.stunned)lean=-.15;
      else if(u.moving)ly-=high*.087*abs(sin(t*19));
      else if(!action)ly-=high*.06*sin(t*3+id);
    }
    if(p.selected)ly-=5+sin(5*t)*1.25;
  }
  c.save();
  if(dead>=0)c.globalAlpha*=clamp((1-dead)*3);
  medallion(c,p.base||p,t);
  if(p.selected)glow(c,x,p.cy,high*.82,'#ffe079',.65);
  else glow(c,x,p.cy,high*.63,ink(id),.18);
  if(p.promo>=0&&p.promo<1){
    c.save();c.globalAlpha*=1-p.promo;
    rise(c,x,foot,high,p.promo);
    c.restore();
  }
  const flash=silhouette(c,p,strip,m,t,art,g.light);
  c.save();c.translate(x,foot+ly);c.rotate(lean);
  if(p.live){
    const {image,x,y,size,left,top,span}=p.live;
    c.drawImage(image,x,y,size,size,left*high,-top*high,span*high,span*high);
  }else if(strip)expose(c,p,m,strip);
  else if(id<0){
    const s=high/100;
    c.scale(s,s);monster(c,meta(id).key,t);
  }else{
    const img=art(id,p.star);
    if(img && (img.naturalWidth||img.width) && img.complete!==false){
      const ratio=(img.naturalWidth||img.width)/(img.naturalHeight||img.height);
      const h=min(high,(g.dx*.99)/ratio), w=h*ratio;
      if(p.reverse??p.foe)c.scale(-1,1);
      c.drawImage(img,-w/2,-h,w,h);
    }else{
      const R=high*.31, data=meta(id);
      oval(c,0,-R*1.3,R,R,cream,linear(c,0,-R*2.3,0,-R*.3,data.light,data.color,data.dark),2);
      text(c,data.subject,0,-R*1.3,max(10,R*.71),cream,outline,R*1.78);
    }
  }
  c.restore();
  flash?.();
  regalia(c,p,t,g.light);
  if(u.shield>0&&dead<0)protection(c,p,t);
  if(dead<0){
    if(u.painted){
      const r=p.rad;
      for(const [j,hue] of pigments.entries()){
        const a=.13+(j/5)*2.88;
        oval(c,x+r*.96*cos(a),p.foot+r*.37*sin(a),r*.28,r*.143,'#183047',hue,.68);
      }
    }
  }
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
  for(let i=0;i<(g.light?7:25);i++){
    const x=((i*.618)%1)*w+sin(t*.85+i)*6, y=h*((999+i*.4725-t*.05)%1);
    const S=clamp(.5+.5*sin(t*1.7+i*3.42));
    c.globalAlpha=S*.55;
    if(i%6===2)star(c,x,y,2.6*S,4,'#ffefad');
    else oval(c,x,y,1.2*S,1.2*S,null,i%2?gold:'#cbffe3');
  }
  c.globalAlpha=1;
  if(arena.replay)return;
  const {selected,hover,tactic}=arena;
  if(tactic&&['focus','charge','flank','cover'].includes(tactic.plan)){
    const own=tactic.plan==='cover',col=own?'#65e6ce':'#ffc466';
    for(let i=0;i<28;i++){
      const x=i%7,band=x<2?0:x<5?1:2;
      if(band!==+tactic.lane)continue;
      const p=cell(g,own?i:i+6-x*2);
      const X=own?p.x:w-p.x,Y=own?p.y:h-p.y;
      hex(c,X,Y,dx*.96,dy*.96,col+'9e',col+'29',1.25);
      const k=min(dy,dx)*.14;
      for(const side of [-1,1]){
        const q=X+side*dx*.39;
        path(c,[q+side*k*.36,Y-k*.52,q-side*k*.15,Y,q+side*k*.36,Y+k*.52],col+'bc',null,max(1,k*.23));
      }
    }
  }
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
    this.live=new Live3D();
    this.art=art;
    this.bindCanvas(canvas,canvas.getContext('2d',{alpha:false}));
    this.still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.clock=0;this.run=0;this.last=0;this.light=false;
    this.update=now=>{
      this.run=requestAnimationFrame(this.update);
      // Only limit drawing. Replay actions and sound follow the session clock.
      // Light 3D only produces five idle poses per second. Avoid repainting
      // identical poses between updates while the student shops. Selection,
      // placement and promotion still get the normal interactive cadence.
      const idle=this.student&&this.light&&!this.replay&&this.selected<0&&this.hover<0&&now>=this.activeUntil;
      const prepStep=this.still?240:idle?(this.wave||this.live.mode==='fallback'?120:199):this.light?80:38;
      const fightStep=this.light?32:15;
      const finished=this.light&&this.replay&&this.clock>=this.replay.duration+.5;
      const step=finished?250:this.replay?fightStep:prepStep;
      if(document.hidden||now-this.last<step)return;
      this.last=now;this.paint(now);
    };
  }
  bindCanvas(canvas,context){
    this.canvas=canvas;
    this.c=context;
    this.contextLost=false;
    this.g=this.cache=null;
    this.last=0;
    canvas.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch'||event.buttons||this.replay||!this.scouts)return;
      const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
      let title='';
      for(let i=this.scouts.length-1;i>=0;i--){
        const p=this.scouts[i];
        if(abs(x-p.x)<p.rad*1.35&&y>p.foot-p.high&&y<p.foot+p.rad*.48){
          title=scoutingTitle(p);break;
        }
      }
      if(canvas.title!==title)canvas.title=title;
    },{passive:true});
    canvas.addEventListener('pointerleave',()=>{canvas.title=''});
    canvas.addEventListener('contextlost',()=>{
      if(this.canvas===canvas)this.loseBoard();
    });
    canvas.addEventListener('contextrestored',()=>{
      if(this.canvas!==canvas)return;
      this.contextLost=false;
      this.g=this.cache=null;
      this.last=0;
    });
  }
  loseBoard(){
    if(this.contextLost)return;
    this.contextLost=true;
    this.recoverAt=performance.now()+250;
    this.cache=null;
    masks.clear();
    this.live.fail();
    this.light=true;
  }
  recoverBoard(now){
    // Some browsers never restore a lost 2D surface. Replace just the
    // canvas. Document-level input, the room, replay and clock stay live.
    this.loseBoard();
    if(now<this.recoverAt||!this.canvas.isConnected)return false;
    this.recoverAt=now+1500;
    const fresh=this.canvas.cloneNode(false);
    fresh.width=fresh.height=1;
    const context=fresh.getContext('2d',{alpha:false,willReadFrequently:true});
    if(!context||context.isContextLost?.())return false;
    this.canvas.replaceWith(fresh);
    this.bindCanvas(fresh,context);
    return true;
  }
  prep(board,selectedSlot=-1,hoverSlot=-1,monsterRound=0,enemyBoard=null,tactic=null){
    const now=performance.now();
    let redraw=!this.light||!this.running||!!this.replay||selectedSlot!==this.selected||hoverSlot!==this.hover;
    if(!this.running||this.replay){
      if(this.replay)this.live?.resetTiles?.();
      this.replay=null;this.promo=[];this.old=[];this.wave=0;this.enemyBoard=null;this.enemies=[];
    }
    if(monsterRound!==this.wave||this.enemyBoard!==enemyBoard){
      this.wave=monsterRound;this.enemyBoard=enemyBoard;
      this.enemies=this.wave?monsterBoard(this.wave):enemyBoard||[];
    }
    // Keep the same board and hit boxes while the opponent rearranges.
    // A temporarily empty enemy formation still occupies the top half.
    this.scouting=!!(monsterRound||enemyBoard);
    this.tactic=tactic;
    this.board=board;this.selected=selectedSlot;this.hover=hoverSlot;
    board.forEach((u,i)=>{
      if(this.old[i]?.id!==u?.id||this.old[i]?.star!==u?.star)redraw=true;
      if(u&&u.star>1&&this.old[i]&&this.old[i].id===u.id&&u.star>this.old[i].star)this.promo[i]=now;
      this.old[i]=u&&{id:u.id,star:u.star};
    });
    // Room updates can arrive faster than idle frames. Keep local input immediate.
    if(redraw){
      this.activeUntil=now+1000;
      this.start();
    }
  }
  play(replay,side=0){
    this.scouts=null;this.canvas.title='';
    this.replay=replay;this.side=side;this.clock=0;
    this.falls={};
    this.sheetActors=new Set();
    this.live?.resetTiles?.();
    this.cheerAt=replay.frames.at(-1).t;
    if(!this.student||this.live.mode==='fallback'){
      for(const u of replay.frames[0].units){
        warmAttack(u.id);
        if(this.live?.mode==='fallback')warmSkill(u.id,u.star);
      }
    }
    this.aims=replay.frames[0].units.map(()=>[]);
    for(const e of replay.events)if(e.type==='attack'||e.type==='skill'){
      this.aims[e.from].push(e);
      if(e.cancelAt==null&&replay.frames[0].units[e.from].side===replay.winner)
        this.cheerAt=max(this.cheerAt,e.t+e.duration);
    }
    this.facing=facingTracks(replay.frames,this.aims,side,this.cheerAt,replay.winner);
    this.statuses=replay.events.filter(e=>e.type==='skill'&&e.kind!=='ambush'&&e.cancelAt==null&&statusTime[e.id]);
    for(const e of replay.events)if(e.type==='death')this.falls[e.to]=e.t;
    this.start();
  }
  seek(t){
    const next=max(0,min((this.replay?.duration||0)+.5,t));
    // A missed frame on a student device is still the same fight. Repeatedly
    // discarding in-flight poses here can starve the renderer after a stall.
    if(next<this.clock-.12||(!this.light&&next>this.clock+.6))this.live?.resetTiles?.();
    this.clock=next;
  }
  start(){
    this.last=0;
    if(this.running)return;
    this.running=true;this.run=requestAnimationFrame(this.update);
  }
  clear(){
    this.scouts=null;this.canvas.title='';
    this.live.clear();
    cancelAnimationFrame(this.run);this.running=false;this.run=0;
    this.replay=null;this.cache=null;this.g=null;
    this.c?.clearRect(0,0,this.canvas.width,this.canvas.height);
  }
  slot(clientX,clientY){
    const r=this.canvas.getBoundingClientRect();
    if(r.width<5||r.height<5)return -1;
    const g=geometry(r.width,r.height,false,this.scouting);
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
    if((!this.c||this.contextLost||this.c.isContextLost?.()===true)&&!this.recoverBoard(now))return;
    const r=this.canvas.getBoundingClientRect(), {width:w,height:h}=r;
    if(w<20||h<20)return;
    const battle=!!this.replay, dpr=min(this.light?1:2,window.devicePixelRatio||1,
      Math.sqrt((this.light?1200000:2400000)/(w*h)),4096/w,4096/h);
    const scout=!battle&&this.scouting;
    if(!this.g||this.g.w!==w||this.g.h!==h||this.dpr!==dpr||this.g.battle!==battle||this.g.scout!==scout||this.g.light!==this.light){
      this.g=geometry(w,h,battle,scout);this.dpr=dpr;this.g.light=this.light;
      const width=Math.round(w*dpr),height=Math.round(h*dpr);
      if(this.canvas.width!==width)this.canvas.width=width;
      if(this.canvas.height!==height)this.canvas.height=height;
      this.cache=[];
    }
    const c=this.c,g=this.g;
    if(!this.cache[+battle]||this.cache[+battle].lost)this.cache[+battle]=field(g,dpr,battle);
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
      const p={u,x,foot,cy:foot-high*.47,high,rad,key,foe,id,star,kit:equipment(u),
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
        const p=add(u,this.side?w-x:x,this.side?2*g.oy+7*g.dy-y:y,u.uid,this.side!==u.side);
        p.dead=t-(this.falls[u.uid]??Infinity);
        p.victory=u.side===winner?t-this.cheerAt:-1;
        p.lift=u.side===winner?sin(clamp(p.victory/.72)*Math.PI):0;
      });
      for(const p of points){
        face(p,this.facing[p.key],t);
        p.useSheet=this.sheetActors.has(p.key);
      }
      attachStatuses(this.statuses,t,m);
      const end=lookup(events,t);
      for(let i=lookup(events,t-1.8);i<end;i++){
        const e=events[i],d=t-e.t;
        if(e.hpAfter!=null&&e.t>a.t){
          const target=m[e.to];
          target.u={...target.u,hp:e.hpAfter,shield:e.shieldAfter};
        }
        if(e.type==='attack'||e.type==='skill'){
          const actor=m[e.from];
          // An already released projectile survives its caster, even when
          // release and defeat share a tick. Only a cancelled windup fizzles.
          if(e.cancelAt!=null&&t>=e.cancelAt)continue;
          if(actor.dead<0&&d<e.duration)actor.action={event:e,age:d};
        }else if(e.type==='hit')m[e.to].impact=d;
        fx.push([e,d,i]);
      }
    }
    c.save();
    if(battle){
      stageFight(points,m,fx,g,this.still);
      skillTiles(c,g,m,fx,this.side);
      groundFX(c,points,g);
    }
    this.live.render(points,m,t,this.still,battle,dpr);
    points.sort((a,b)=>a.foot-b.foot);
    if(!battle)this.scouts=points;
    for(const p of points){
      if(!battle&&!this.student&&p.id>=0)warmAttack(p.id);
      present(c,p,m,t,g,this.art,this.still,this.live.mode==='fallback',this.student);
      if(p.sheet)this.sheetActors.add(p.key);
    }
    for(const p of points)if(p.status)for(const id in p.status)indicator(c,p,+id,g.unit,t,p.status[id]);
    const labels=[];
    for(let [e,d] of fx)if(e.type==='attack'||e.type==='skill'){
      c.save();
      spell(c,e,d,m,g.unit,labels,g,this.side);
      c.restore();
    }
    for(const [e,d] of fx)pop(c,e,d,m,g.unit,labels);
    const placed=[];
    for(let p of points)if(p.dead<0)unitTag(c,p.base||p,g,!battle,t,points,placed);
    floatLabels(c,labels,g,points);
    c.restore();
  }
}
