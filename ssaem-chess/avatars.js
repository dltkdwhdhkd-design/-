// Measurements are in centimetres, in the local frame of each articulated joint.
// Build directly into one indexed, vertex-coloured surface per joint.
import * as THREE from './three.js';

const TAU=Math.PI*2, sin=Math.sin,cos=Math.cos;
const white=0xfffbf4,ivory=0xfff3d6,ink=0x252839,night=0x141627,navy=0x293354,
      hide=0x6c3726,leather=0x995739,brass=0xe7ad56,silver=0xd3dbe3,gold=0xf7c843,
      steel=0x758198,skin=0xffe1c4,green=0x16996a,red=0xd9483f,blue=0x2f74e0,
      rose=0xd63f8c,orange=0xe2641a,violet=0x7d52e6;
const palette=[0x0e9a9a,orange,0x2d2a35,blue,blue,0xc08400,0x26262c,red,violet,violet,0x9a5a22,white,green,0x4c62d8];
const rgb=new Map();
function color(c) {
  if(!rgb.has(c))rgb.set(c,new THREE.Color(c));
  return rgb.get(c);
}
class Pattern {
  positions=[]; colors=[]; faces=[];
  dot(c,x,y,z,light=1){
    const v=color(c);
    this.colors.push(v.r*light,v.g*light,v.b*light);
    return this.positions.push(x*.01,y*.01,z*.01)/3-1;
  }
  // Rulings go from the lower edge to the upper, wrapping clockwise from +Z.
  cloth(c,n,rows,point,cap=false,reverse=false){
    const first=this.positions.length/3, m=cap?n:n+1;
    for(let r=0;r<rows;r++){
      for(let j=0;j<m;j++){
        const a=this.dot(c,...point(j/n,r));
        if(r){
          const b=j+1===m?a-j:a+1;
          if(j<n) {
            if(reverse)this.faces.push(a-m,a,b-m,a,b,b-m);
            else this.faces.push(a-m,b-m,a,a,b-m,b);
          }
        }
      }
    }
    if(cap){
      const end=first+m*(rows-1);
      for(let j=1;j<m-1;j++)this.faces.push(first,first+j+1,first+j,end,end+j,end+j+1);
    }
  }
  // Elliptical sections [height, width radius, depth radius, front offset, side offset, shade]
  form(c,sections,n=12) {
    this.cloth(c,n,sections.length,(f,r)=>{
      let [y,w,d=w,z=0,x=0,l=1]=sections[r];
      return [x+w*sin(f*TAU),y,z+d*cos(f*TAU),l];
    },true);
  }
  band(c,y,h,w,d=w,z=0,x=0,n=12){
    this.form(c,[[y-h/2,w,d,z,x,.8],[y+h/2,w,d,z,x]],n);
  }
  ball(c,x,y,z,w,h=w,d=w,n=8){
    this.form(c,[[-.98,.18],[-.52,.84],[.1,1],[.65,.76],[.99,.15]].map(([v,s])=>[y+v*h,w*s,d*s,z,x,.89+.11*v]),n);
  }
  pipe(c,p,q,r,t=r,n=7){
    const u=new THREE.Vector3(...p),v=new THREE.Vector3(...q).sub(u).normalize();
    const a=new THREE.Vector3(0,0,1);
    if(Math.abs(v.z)>.96)a.set(1,0,0);
    const b=new THREE.Vector3().crossVectors(v,a).normalize();
    a.crossVectors(b,v);
    this.cloth(c,n,2,(f,i)=>{
      const s=sin(f*TAU)*(i?t:r),k=cos(f*TAU)*(i?t:r),m=i?q:p;
      return [m[0]+a.x*k+b.x*s,m[1]+a.y*k+b.y*s,m[2]+a.z*k+b.z*s];
    },true);
  }
  panel(c,...points){
    const a=this.dot(c,...points[0]);
    for(let i=1;i<points.length;i++){
      const b=this.dot(c,...points[i]);
      if(i>1)this.faces.push(a,b-1,b);
    }
  }
  pocket(c,x,y,z,w,h,d){
    this.form(c,[[-.5,.84,.64,.68],[-.37,1,1,.9],[.36,1,1,1],[.5,.84,.77,.78]].map(([v,a,b,s])=>[y+v*h,a*w*.5,b*d*.5,z,x,s]),8);
  }
  finish(group,material){
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    geom.setIndex(this.faces);
    geom.computeVertexNormals();
    const mesh=new THREE.Mesh(geom,material);
    mesh.name='Costume';
    group.add(mesh);
  }
}
// Lined flared cloth. The same edges drive the inner lining and the outer trim.
function skirt(p,c,lining,trim,top,low,width,depth,start=0,end=TAU,waves=6,swing=0,flare=0,w0=16,d0=11) {
  const n=Math.max(12,Math.round((end-start)*6)), closed=end-start>=TAU-.001;
  function surface(f,v,inset=0){
    const a=start+f*(end-start), pleat=cos(a*waves);
    const ripple=v*(.06*pleat+.035*cos(a*3));
    const w=w0+(width-w0)*v, d=d0+(depth-d0)*v;
    const scallop=flare*Math.abs(f*2-1)+1.5*pleat;
    return [sin(a)*(w*(1+ripple)+inset),top+(low-top+scallop)*v,cos(a)*(d*(1+ripple)+inset)-swing*v*v,.91+.09*pleat];
  }
  const rows=[0,.19,.55,.84,1];
  p.cloth(c,n,rows.length,(f,i)=>surface(f,rows[rows.length-1-i]));
  if(lining!==c)p.cloth(lining,n,rows.length,(f,i)=>surface(f,rows[rows.length-1-i],-.38),false,true);
  if(!trim)return;
  const hem=1.5/(top-low);
  p.cloth(trim,n,2,(f,i)=>surface(f,1-i*hem,.32));
  if(trim===gold&&top-low>22) {
    p.cloth(trim,n,2,(f,i)=>surface(f,1-(2.5+i*.39)*hem,.4));
    for(let j=1;j<n;j+=3){
      const f=j/n;
      p.panel(trim,surface(f,1-2.8*hem,.55),surface(f-.43/n,1-4*hem,.61),surface(f,1-6.5*hem,.54),surface(f+.43/n,1-4*hem,.61));
    }
  }
  if(!closed)for(const e of [0,1]){
    p.cloth(trim,1,rows.length,(f,i)=>surface(e+(f-e)*1.4/((end-start)*width),rows[rows.length-1-i],.37));
  }
}
function flower(p,x,y,z){
  for(const s of [-1,1]){
    p.panel(0x3a9d5d,[x,y,z],[x+s*5,y-2,z-.3],[x+s*2,y-3,z-.4]);
    p.pipe(gold,[x,y,z-.3],[x+s*1.5,y-6,z],.53,.8,5);
  }
  for(let i=0;i<7;i++){
    const a=TAU*i/7;
    p.ball(i%2?0xb01733:0xe0344a,x+1.8*sin(a),y+1.8*cos(a),z,1.6,1.65,1.35,6);
  }
  p.ball(0xff5257,x,y,z+1.1,1.8,1.8,1.2,7);
}
function ribbon(p,c,y,z,long){
  for(const s of [-1,1]){
    p.panel(c,[0,y,z],[s*4,y-long,z],[s*8,y-long-2,z],[s*3,y,z-.3]);
    p.pipe(c,[0,y,z+1],[s*6.8,y+.7,z],1.6,3.2,6);
  }
  p.ball(c,0,y,z+1.4,2.3,2,1.4);
}
function watch(p,x,y,z,metal,r){
  p.pipe(ink,[x,y,z-2],[x,y,z],r+.35,r+.35,12);
  p.pipe(metal,[x,y,z],[x,y,z+.7],r,r,12);
  p.pipe(white,[x,y,z+.7],[x,y,z+.95],r*.76,r*.76,12);
  p.pipe(ink,[x,y,z+1],[x+.4*r,y+.46*r,z+1],.21);
}
function scroll(p,c,band,a,b,r) {
  p.pipe(c,a,b,r,r,10);
  const pos=t=>a.map((v,i)=>v+(b[i]-v)*t);
  for(const t of [0,.88])p.pipe(band,pos(t),pos(t+.12),r+.25,r+.25,10);
}
function legs(rig,id,s,trim,material){
  const side=s<0?'R':'L',wide=[0,1,6,9,10,11,12].includes(id), tights=[4,7,13].includes(id);
  const trouser=id===10?0x847b56:[0,5].includes(id)?navy:tights?0x383246:ink;
  const shoe=[0,5,7,10].includes(id)?hide:[1,3].includes(id)?white:[11,12].includes(id)?0x565869:night;
  const thigh=new Pattern(),shin=new Pattern(),foot=new Pattern();
  const w=wide?10.8:tights?8.3:9.2, k=wide?8.1:tights?5.7:6.55;
  thigh.form(trouser,[[-40,3.7,4],[-36,k,k],[-31,k*.99,k*1.05],[-28,k*1.13,k*1.15,.4,0,.79],[-12,w*.97,w*1.03],[1,w,w],[6,w*.8,w*.87,0,0,.68]]);
  shin.form(trouser,[[-38,5.2,5.4],[-31,wide?6.1:4.9,5.8],[-28,k,k,0,0,.84],[-25,k*.98,k*1.03],[-13,k*1.15,k*1.25,-1],[-6,k*.96,k*1.04,-.4],[0,k,k],[4,k*.8,k*.8]]);
  if(id===1){
    thigh.pipe(orange,[s*7.6,-36,0],[s*10.8,0,0],1.2,1.4);
    shin.pipe(orange,[s*6.6,-31,0],[s*8.8,-8,0],1.2);
    shin.pipe(orange,[s*8.8,-8,0],[s*7.8,0,0],1.2);
  }
  if([9,10,12].includes(id)){
    thigh.pocket(id===10?0x726747:0x363747,s*8.2,-17,3,8.7,13,10);
    thigh.pocket(id===10?hide:night,s*8.2,-13,4,9.2,4.8,10);
    thigh.ball(trim||steel,s*8.2,-13,9,1,1,.5);
    if(id===9&&s<0)for(let j=0;j<3;j++)thigh.band(ivory,-9,8,1.3,1.3,4,-6-j*2.6,7);
  }
  if(id===12||(id===10&&s<0)){
    thigh.band(hide,-33,4,k+1,k+1);
    thigh.pocket(id===12?steel:hide,0,-34,7.5,13,13,5.5);
    thigh.pocket(id===12?ink:leather,0,-34,9,10,10,4);
  }
  const boot=[15,0,0,0,11,30,10,11,12,19,14,7,15,0][id];
  if(boot){
    const top=boot-36, a=boot>=19?8.7:7.3;
    shin.form(shoe,[[-37,6.9,7.3],[-31,7.1,7.2],[-29,6.7,7,-.3,0,.67],[top-1,a,a+.9,-.5],[top,a-.3,a,-.5]]);
    shin.band(trim||([0,5,10].includes(id)?leather:steel),top-1.2,2.25,a+.36,a+1.18,-.5);
    if(boot>=11){
      shin.band([0,5,10].includes(id)?leather:ink,-29,3,7.4,7.9);
      shin.pocket(trim||brass,s*4,-29,6.7,3,3,1.8);
    }
  }else if(wide)shin.band(night,-30,4.5,6.9,7.25);
  const toe=id===1||id===12?8.1:7.35, sole=id===12?-3:id===1?-4.5:-5.3;
  foot.form(id===1?orange:id===3?0xb9c5db:0x151324,[[-8,toe-.55,13.2,5.2],[-7.3,toe,14,5.2],[sole,toe,14,5.2]],14);
  foot.form(shoe,[[sole-.1,toe,13.9,5.2],[-2,toe,13.4,4.9],[1,toe*.95,11.9,3.7],[4,6.9,8.6,1.2],[7,6.4,6.7,.3]],14);
  if([0,1,3,9,10,12].includes(id))for(let i=0;i<3;i++){
    foot.pipe(id===3?blue:id===1?0xdbe1f3:trim||leather,[-4,5.3-i*1.4,8+i*2.2],[4,5.3-i*1.4,8+i*2.2],.59);
  }
  thigh.finish(rig['thigh'+side],material);
  shin.finish(rig['shin'+side],material);
  foot.finish(rig['foot'+side],material);
}
function arms(rig,id,s,trim,mat){
  const side=s<0?'R':'L',arm=new Pattern(),fore=new Pattern(),hand=new Pattern();
  const c=palette[id], glove=id===11&&s<0,rolled=[0,1,9,10].includes(id);
  const cloth=glove?skin:id===9||id===4?white:id===12?0x8a929b:c;
  const big=id===1||id===12,r=big?7.7:glove?5.15:6.5;
  const bell=id===6?11:id===7?9:id===13?8:5.2;
  const cuff=glove?green:id===3||id===4?ink:cloth;
  arm.form(cloth,[[-29,3,3],[-25.5,r*.82,r*.86],[-21,r*.93,r],[-18,r*1.05,r*1.04,0,0,.82],[-9,r*1.08,r*1.15],[-3,r*1.12,r*1.18],[1,r*1.05,r*1.12],[4,r*.82,r*.92],[6,r*.39,r*.52]],8);
  if(rolled)arm.band(id===0?ivory:cloth,-22,5,r*1.2,r*1.17);
  if(id===1)for(const z of [-1.35,1.35]){
    arm.pipe(white,[s*6,2,z],[s*8.1,-6,z],1.02);
    arm.pipe(white,[s*8.1,-6,z],[s*7.55,-19.5,z],1.02);
  }
  if(id===3&&s>0){
    for(let k=0;k<7;k++)arm.pipe(white,[2,-6-k*2,7],[k%3?4:6,-6-k*2,k%3?5.9:3.4],.36);
  }
  if(id===4)arm.band(ink,-13,4,7.6,7.8);
  if(id===12&&trim)for(let k=0;k<3;k++)arm.band(0xc57242,-6+k*3,1.6,10-k*.6,10.3-k*.6);
  if(id===13||id===4&&s>0){
    skirt(arm,c,navy,trim||silver,3,-19,12,11,.26,TAU-.26,5,2,4,7,7);
  }
  if(id===5&&s>0){
    for(let j=2;j>=0;j--){
      const y=-j*5, a=10-j*.85;
      arm.form(c,[[y-5,a,a],[y+1,a-.5,a-.3],[y+5,a*.75,a*.8],[y+7,a*.3,a*.4]],10);
      arm.band(trim||brass,y-4.6,1.3,a+.1);
    }
  } else if((id===10&&s>0)||(trim&&(id!==1&&id!==9||s<0))){
    const plate=id===10?hide:id===12?steel:c;
    arm.form(plate,[[-4,r+2,r+2.4],[1,r+1.8,r+2.1],[5,r+1,r+1.3],[7,r*.58,r*.68]],10);
    arm.band(trim||brass,-4,1.6,r+2.4,r+2.7);
    if(id===2||id===10)for(let j=0;j<7;j++){
      const a=j*.38;
      arm.pipe(trim||brass,[s*8.4*sin(a),-4,8.6*cos(a)],[s*8.4*sin(a),id===2?-11:-7,8.6*cos(a)],.66,.39,5);
    }
  }
  const sleeve=glove?green:rolled?skin:cloth;
  const wrist=rolled?4:bell, elbow=big?6.5:rolled?5:6;
  fore.form(sleeve,[[-24,4.1,4],[-22,wrist,wrist],[-17,wrist*1.07,wrist*1.02],[-9,elbow*1.04,elbow*1.11,-.3],[-3,elbow*1.09,elbow*1.08],[0,elbow,elbow],[3,elbow*.76,elbow*.8]],8);
  if(!rolled)fore.band(cuff,-21,4.7,wrist+.5);
  if(trim)(rolled?arm:fore).band(trim,rolled?-24:-22.7,1.5,rolled?r*1.2+.35:wrist+.75);
  if(glove)fore.band(trim||0x0c5b46,-3,4,7.25);
  if(id===1){
    fore.band(orange,-3.5,7.5,7.6);
    if(s>0)fore.band(orange,-19.6,6.1,5.1);
  }
  if(id===8&&s>0){
    fore.band(silver,-19,5.3,6.75);
    watch(fore,0,-19,6,silver,3.4);
  }
  const palm=glove?green:id===2?white:[9,12].includes(id)?ink:skin;
  hand.form(palm,[[-11,2.7,3.8],[-10,4.2,5.35],[-6,4.65,5.8],[-2,4.54,5.32],[1.5,3.87,4.3]],8);
  hand.ball(palm,-s*3.1,-6,.4,2.73,4.4,5.44,7);
  hand.pipe(palm,[-s*1.1,-2,3.65],[-s*5,-6,2.7],2.4,2.2);
  arm.finish(rig['upper'+side],mat);
  fore.finish(rig['fore'+side],mat);
  hand.finish(rig['hand'+side],mat);
}
// Articulated panels are local to the waist or the shoulder line.
function clothJoint(rig,name,parent,y,mat,draw){
  const g=rig[name]=new THREE.Bone();
  rig.joints?.push(g);
  g.name=name==='cape'?'cape_01':name==='coatL'?'coat.L':'coat.R';
  g.position.y=y*.01;
  parent.add(g);
  const p=new Pattern();
  draw(p);
  p.finish(g,mat);
}
function drape(rig,id,star,trim,mat){
  const c=palette[id];
  // opening angle, length, span, depth, lining, swept-back distance, split hem
  const shape={
    2:[1.95,57,31,20,rose,16,17],
    5:[.27,49,35,22,0x875019,6,4],
    6:[.67,74,38,25,red,9,2],
    7:[.84,89,43,30,0x952a3d,7,7],
    8:[.54,57,34,25,0x492c86,10,9],
    11:[.8,64,34,23,green,7,4],
    12:[1.1,57,34,23,0xb8c5d7,8,10],
    13:[.77,42,33,23,navy,7,6],
  }[id];
  if(shape)for(const s of [-1,1]){
    if(s>0&&id===8)continue;
    const [open,length,w,d,lining,swing,flare]=shape;
    const split=id===2?.15:id===5?.035:0;
    const a=s>0?open:Math.PI+split,b=s>0?Math.PI-split:TAU-open;
    clothJoint(rig,s>0?'coatL':'coatR',rig.hips,23,mat,p=>{
      skirt(p,id===12?white:c,lining,trim||lining,0,-length,w+(star-1)*3,d,a,b,8,swing+(star-1)*3,flare);
      if(star===3&&id===2)for(let i=0;i<5;i++){
        const angle=(a+b)/2+(i-2)*.085;
        p.pipe(i===2?gold:rose,[35*sin(angle),-47,19*cos(angle)-19],[42*sin(angle),-73+i*2,20*cos(angle)-48],.68,.15,5);
      }
    });
  }
  if(id===4||id===5&&star>=2||star===3&&[0,1,3,8,9,10,12,13].includes(id)){
    clothJoint(rig,'cape',rig.chest,29,mat,p=>{
      const short=id===0, half=id===4||id===5;
      const length=short?30:half?(star===3?85:id===5?50:45):88;
      const outer=short?white:id===5?ivory:c;
      const a=id===4?.96:id===5?3.02:1.36,b=id===4?3.27:id===5?5.32:TAU-1.36;
      const w=length>50?50:37;
      skirt(p,outer,short?ivory:id===5?0x965626:id===4?0x1755ac:navy,trim||silver,0,-length,w,w*.64,a,b,8,length*.33,9);
      if(id===4){
        for(let j=1;j<6;j++){
          const angle=1+j*.32;
          p.pipe(white,[16*sin(angle),-2,11*cos(angle)],[w*sin(angle),-length+4,w*.64*cos(angle)-length*.33],.29,.34,5);
        }
      }
    });
  }
}
function waist(p,id,star,trim) {
  const c=palette[id], color=id===10?0x847b56:[0,5].includes(id)?navy:ink;
  p.form(color,[[-5,13,9,-1],[-1,17.8,11,-.5],[8,18,11.4,-.5],[19,15.8,10.2],[27,14.3,9.7]],14);
  if([0,1,5,6,7,8,13].includes(id)){
    const coat=id===6?white:id===7?ivory:c, bottom=[1,8].includes(id)?11:3;
    p.form(coat,[[bottom,18.9,12],[13,17.6,11.8],[25,15.3,10.5]],14);
    if(trim)p.band(trim,bottom,1.55,19.25,12.35);
  }
  if([4,7,13].includes(id)){
    skirt(p,id===4?blue:id===7?ivory:navy,id===7?ivory:navy,trim,23,id===4?-30:id===7?-60:-36,id===7?33:30,id===7?25:22,0,TAU,id===13?7:16);
  }
  if(id===0){
    skirt(p,ivory,ivory,trim||c,23,-25,25,21,-1.62,1.62,7,-.5);
    p.pocket(0xf7e6be,-3,2,17.4,16,11,4.4);
    for(let j=0;j<3;j++){
      const x=-7+4.3*j;
      p.pipe(leather,[x,6,18],[x-1,13,16],.7);
      p.ball(j===1?silver:brass,x-1,13.5,16.1,1.7,2.8,.85,6);
    }
    watch(p,-14,15,10,silver,3.1);
    p.pipe(silver,[18,-3,8],[16,18,8],1.37);
    for(const s of [-1,1])p.pipe(silver,[16,17,8],[16+2*s,20,8],1.25,1);
  }
  const belt=id===6?red:id===12?white:[1,3,4,8,9].includes(id)?night:hide;
  p.band(belt,21, id===5||id===12?6:4.1,16.6,11.6,0,0,16);
  if(id===6||id===12){
    p.ball(belt,0,21,12,4.3,4.3,3.7);
    for(const s of [-1,1])p.pipe(belt,[s*1.5,21,13],[s*7,s===1?-9:1,16],2.8,3.5,6);
  }else{
    p.pocket(trim||brass,0,21,11.6,8,5.1,1.9);
    p.pocket(hide,0,21,12.4,5.5,2.9,1.3);
  }
  if(id===3){
    scroll(p,navy,trim||brass,[-19,-3,5],[-16,20,8],3.75);
    for(let i=0;i<5;i++)p.band(0x6ed9ff,21+i*.38,5,.96,.96,8+2*cos(TAU*i/5),-16+2*sin(TAU*i/5),6);
  }
  if(id===5||id===6){
    const s=id===5?-1:1;
    scroll(p,id===5?hide:0xc9b27a,trim||brass,[20*s,id===5?-9:-14,6],[16*s,20,8],3.2);
  }
  if(id===7){
    p.ball(0x951d38,12,14,11,2.9,3.4,2.6);
    p.band(brass,17.1,3,1.9,1.9,11,12);
  }
  if(id===9)watch(p,13,15,10,silver,3.45);
  if(id===10){
    p.pocket(hide,-14,14,9,12,14,8);
    for(const s of [-1,1])scroll(p,ivory,leather,[15+s*2,3,10],[13+s*2,21,10],2);
    p.pipe(leather,[-14,14,11],[-17,27,11],.9);
    p.pipe(steel,[-20,26,11],[-14,28,11],1.4);
    p.pipe(brass,[-11,14,11],[-10,27,11],.87,1.35);
    p.pipe(ivory,[-10,27,11],[-10,30,11],1.35,1.75);
  }
  if(id===11)for(let j=0;j<3;j++){
    p.ball([green,0x46bdd3,violet][j],10+3*j,14,11-j,1.85,2.7,2,6);
    p.band(brass,17,2,1.1,1.1,11-j,10+3*j,6);
  }
  if(id===13)for(const s of [-1,1]){
    p.pocket(hide,s*12,15,10,8,11,4.3);
    p.pocket(trim||leather,s*12,18,11,8,4,4.1);
    p.ball(trim||brass,s*12,16.4,13,.9,1,.5,6);
  }
}
function pack(p,id,star,trim){
  if(id===0&&star>=2){
    for(const s of [-1,1])p.pipe(hide,[s*10,29,-6],[s*9,3,-15],1.7);
    const back=star===3?-25:-16;
    p.ball(ink,0,11,back,14,13,10,14);
    p.band(trim,17,2,13.8,10,back);
    p.ball(steel,0,19,back,12.8,3.5,9,12);
    p.band(hide,22,4,3,2.8,back);
  } else if(id===4||id===10&&star>=2){
    const k=id===4?1:1.2;
    scroll(p,id===4?ink:ivory,id===4?blue:hide,[-18*k,-6*k,-23],[18*k,29*k,-13],4*k);
    p.pipe(hide,[-10,6,-7],[10,22,-10],2.5);
  } else if(id===12||id===11&&star>=2){
    const gen=id===12, frame=trim||steel, winding=gen?0xc66833:0x6fdfcb;
    p.pocket(ink,0,12,-14,gen?28:30,gen?34:40,14);
    for(const s of [-1,1]){
      const x=s*8.5;
      scroll(p,gen?0x814332:green,frame,[x,-2,-20],[x,26,-20],6.1);
      for(let j=0;j<6;j++)p.band(winding,3+j*3.45,2.1,6.58,6.58,-20,x,9);
      p.pipe(winding,[x,26,-20],[x*1.84,19,-9],1.37);
    }
    p.ball(0x57f8b2,0,13,-22,3,5,2.4);
  }
}
function jacket(p,id,star,trim){
  const broad=id===1||id===12, man=broad||[2,6,11].includes(id);
  const c=id===4?navy:palette[id], inner=[1,8,11].includes(id)?night:[7,10].includes(id)?ivory:white;
  const w=broad?20.5:man?18.9:16.5, d=broad?12.9:man?11.65:10.75, waist=man?16:14.5;
  
  const low=id===10?5:-4;
  p.form(skin,[[27,6.95,6.42],[31,5.51,5.32],[37,5.5,5.3],[39,6.9,6.5]],12);
  if(id===10)p.band(ivory,2,11,15.3,10.65);
  p.form(c,[[low,waist+1,10.7],[low+2,waist+.6,10.45,0,0,.86],[9,w-1,d-.55],[17,w,d],[24,w+.25,d-.53],[28,19.3,9.4],[31,11,7],[31.8,6.3,6.3]],16);
  if(id===3)p.band(ink,-1.5,5,waist+1.7,11);
  if(trim)p.band(trim,low+1,1.5,waist+1.3,11,0,0,16);
  const top=[0,1].includes(id)?c:id===5?navy:inner;
  p.form(top,[[27,8.6,8.4],[32,7.9,7.1],[34.4,7.55,6.96]],12);
  if(trim)p.band(trim,33.4,1.5,7.95,7.2);
  const double=[0,5,13].includes(id), armored=[9,12].includes(id);
  if(id!==0&&!armored){
    // Stitch the lapel and shirt to the same curved chest sections.
    const tucked=[1,4,5,13].includes(id);
    const rows=[...tucked?[[12,.3,2,d+.56]]:[[id===10?5:-2,5.7,6,11.39],[9,6,8.3,d+.48]],
      [17,tucked?3:6.4,11.8,d+.85],[21,6.4,13,d+.58],[23.5,6.6,10.3,d+.36],[26,6.4,13.4,d+.18],[28,6,10.3,10.4],[30.3,5.1,7.2,9.36]];
    const point=(x,y,z,level=0)=>[x,y,z+level-z*.44*(x/w)**2];
    p.cloth(id===2?rose:inner,6,rows.length,(f,i)=>{
      const [y,x,,z]=rows[i];return point((f*2-1)*x,y,z);
    });
    if(id===2){
      p.panel(rose,[-5.7,-2,11.45],[0,-7,11.9],[5.7,-2,11.45]);
      p.panel(white,[-5.8,29,11],[0,29,11.67],[5.8,29,11],[0,15,d+1.8]);
    }
    for(const s of [-1,1]){
      const lapel=[2,8].includes(id)?night:id===3?0x184ba8:id===6?ink:c;
      p.cloth(lapel,3,rows.length,(f,i)=>{
        const [y,x,r,z]=rows[i]; return point(s*(x+(r-x)*f-.25),y,z,.52);
      });
      p.cloth(trim||lapel,1,rows.length,(f,i)=>{
        const [y,x,,z]=rows[i]; return point(s*(x+f*1.25-.45),y,z,.81);
      });
      if([2,3,4,7,10,13].includes(id))p.panel(white,[s*6,31,9.6],[s*8,27,11.1],[s*4,22,d+1.76],[0,28,11.5]);
    }
  }
  if(double||id===4||id===2){
    const count=id===5?3:id===4?4:id===2?3:2;
    for(let j=0;j<count;j++)for(const s of double?[-1,1]:[0]){
      const y=(id===4?11:id===2?10:id===0?20:13)-j*(id===0?11:5.4);
      p.ball(id===0?white:trim||([5,13].includes(id)?silver:brass),s*6,y,double?11.17:id===2?(j===2?11.85:12.45):10.98,1.22,1.22,.87,6);
    }
  }
  if(armored||id===1){
    p.pipe(ink,[0,-1,11.1],[0,13,d+1],.84);
    p.pipe(silver,[0,9,d+1.1],[0,14,d+1.1],.67);
    if(armored)for(const s of [-1,1]){
      p.pipe(ink,[s*12,28,7],[s*9,17,d-.55],2.32);
      p.pocket(id===12?0x106954:0x58369a,s*8.35,14,d-1,id===12?15:12,id===12?20:11,7.9);
      p.pocket(c,s*8.35,17,d+1,id===12?14.8:13,id===12?12:5,5);
      p.ball(trim||silver,s*8.35,16,d+3.4,1.25,1.25,.8,6);
    }
  }
  if(id===3){
    p.panel(navy,[-2.25,26,12.6],[2,26,12.6],[3,5,13.3],[.4,1,13.3],[-3,5,13.3]);
    p.ball(navy,0,26,12.2,2.7,3,2.2);
  }
  if(id===2||id===7||id===13)ribbon(p,id===2?white:id===7?red:navy,27,d+1.2,id===2?4:9);
  if(id===2){
    p.panel(rose,[8,17,11.5],[9,22,11],[11,19,10],[14,21,8],[13,16,9]);
    if(trim){
      p.pipe(trim,[-11,22,11],[-11,16,12],.48);
      p.ball(trim,-12,17,11.9,1.45,1,1.1,6);
    }
  }
  if(id===5){
    p.ball(navy,0,28,4,11.2,5.2,7.9,12);
    p.pipe(navy,[0,27,11],[3,10,13],3.25,2.42);
    p.pipe(navy,[0,27,11],[-3,17,13],3,2.42);
  }
  if(id===1||id===10&&star===3){
    for(const s of [-1,1])p.pipe(id===1?ink:gold,[s*8.7,29,8.5],[0,14,d+2.75],.53);
    if(id===1){
      p.pipe(star===3?gold:silver,[0,14,d+2.75],[0,9,d+3],1.22,1.53);
      p.ball(star===3?gold:silver,0,12,d+3,2.15);
      if(star===3)p.pipe(gold,[0,8,d+2],[0,8,d+4],3.5,3.5,12);
    }else for(const s of [-1,1])p.pipe(gold,[0,11,d+3],[0,11+3*s,d+3],.5,2.25);
  }
  if(id===11){
    const liquid=[0xff334b,0xffce3f,0x36eca0,0x53bcff,0xb75aff,0xff7822];
    for(let row=0;row<(star>=2?2:1);row++){
      const h=star>=2?3+row*11:10;
      p.panel(hide,[-15,h-9,13.3],[-15,h-2,13.3],[15,h+14,13.3],[15,h+7,13.3]);
      for(let j=0;j<6;j++){
        const x=-11.5+j*4.6,y=h+j*2.4-4;
        p.pipe(liquid[j],[x+1,y-4,14.6],[x-1.2,y+3.9,14.6],1.28,1.49,7);
        p.pipe(trim||silver,[x-1.2,y+3.9,14.6],[x-1.55,y+5.2,14.6],1.61,1.65,7);
      }
    }
  }
  pack(p,id,star,trim);
  if(star===3)flower(p,11.3,21,id===11?16.6:armored?d+4:d+1.9);
}
export function dress(rig,id,star=1){
  const trim=star===3?gold:star===2?silver:null;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide});
  material.name='T'+String(id+1).padStart(2,'0')+'_M_Cloth';
  for(const s of [-1,1]){
    legs(rig,id,s,trim,material);
    arms(rig,id,s,trim,material);
  }
  const hips=new Pattern(),chest=new Pattern();
  waist(hips,id,star,trim);
  jacket(chest,id,star,trim);
  hips.finish(rig.hips,material);
  chest.finish(rig.chest,material);
  drape(rig,id,star,trim,material);
}
