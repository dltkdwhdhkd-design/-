// All drafting coordinates are cm in the local frame of an articulated joint.
// The many small sewn details are batched with their garment into one indexed mesh.
import * as THREE from './three.js';

const {sin,cos,PI,abs,pow,sqrt,max,min}=Math, TAU=PI*2, lerp=(a,b,t)=>a+(b-a)*t;
const white=0xfffaf5,ivory=0xffedcf,ink=0x252133,night=0x141124,navy=0x292544,
      hide=0x562f28,leather=0x925134,brass=0xd4964f,silver=0xced6ed,gold=0xffc453,
      steel=0x837d95,skin=0xffddc4,green=0x13744a,red=0xb52037,blue=0x293e98,
      rose=0xc71c71,orange=0xe8530e,violet=0x66308d;
const palette=[0x217779,orange,0x281925,blue,0x343878,0xc47c29,0x211d2a,0xab2534,0x582573,0x4b2875,0x73412a,0xf4eff2,0x284a38,0x37326c,
  0x1e3880,0x244daa,0x45336e,0x0b616e,0x4c246c];
const trousers=[0x272547,0x24222c,0x241927,0x282633,0x443442,0x26213a,0x302431,0x54333a,0x251d31,0x292334,0xb59777,0x24222f,0x2e2838,0x382a46,
  0x222339,0x182241,0x342b3b,0x202e49,0x292238];
const male=i=>[1,2,6,11,12,14,15,17].includes(i), broad=i=>i===1||i===12||i===14;
const width=i=>broad(i)?15.91:male(i)?13.92:11.87;
const rgb=new Map();
function color(c) {
  if(!rgb.has(c))rgb.set(c,new THREE.Color(c));
  return rgb.get(c);
}
class Pattern {
  positions=[]; colors=[]; faces=[];
  dot(c,x,y,z,light=1){
    const v=color(c);
    const foil=c===gold||c===silver||c===brass;
    if(foil)light*=.56+.62*pow(.5+.5*sin(x*.73+z*.25+y*.41),2)+.54*pow(.5+.5*sin(y*.66-x*.59),3);
    const l=max(.09,light),g=foil?.86+.28*l:.97+.035*l;
    this.colors.push(v.r*l,v.g*l*g,v.b*l*(foil?.73+.53*l:1.02-.031*l));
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
  // A continuous tube with a parallel-transported frame for edging, cord, stitching.
  seam(c,points,r=.32,n=4){
    let normal=new THREE.Vector3(0,0,1);
    const path=points.map(([x,y,z])=>new THREE.Vector3(x,y,z));
    const axes=path.map((p,i)=>{
      const axis=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      if(abs(normal.dot(axis))>.97)normal=abs(axis.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);
      const side=new THREE.Vector3().crossVectors(axis,normal).normalize();
      normal=new THREE.Vector3().crossVectors(side,axis);
      return [normal,side];
    });
    this.cloth(c,n,points.length,(f,i)=>{
      let radius=typeof r==='number'?r:r(i/(points.length-1));
      const p=path[i].clone().addScaledVector(axes[i][0],radius*cos(TAU*f)).addScaledVector(axes[i][1],radius*sin(TAU*f));
      return [p.x,p.y,p.z,.91+.28*cos(TAU*f)];
    },true);
  }
  curve(c,point,r=.32,m=10,n=4){this.seam(c,Array.from({length:m+1},(_,i)=>point(i/m)),r,n)}
  // Sculpt gathered cloth with both radial tension lines and slanted cross folds.
  // [height, X radius, Z radius, Z offset, light, shear, X offset]
  cut(c,rows,wrinkle=.3,n=16){
    const sample=(a,i,puff=0)=>{
      const [y,w,d=w,z=0,l=1,shear=0,x=0]=rows[i];
      const ripple=.54*cos(5*a-y*.107)+.25*cos(3*a+y*.16)+.21*cos(7*a+y*.04);
      const fold=wrinkle*ripple, yy=y+shear*(1.12*sin(a+.66)+.27*cos(a*3));
      return [x+(w+fold+puff)*sin(a),yy,z+(d+fold+puff)*cos(a),l*(.81+fold*.33+.135*cos(3*a-.42)+.37*pow(.5+.5*cos(5*a+y*.13),3))];
    };
    this.cloth(c,n,rows.length,(f,i)=>sample(TAU*f,i),true);
    return sample;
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

// Construction details shared by jacket, cuffs, belt bags and riding boots.
function clasp(p,c,x,y,z,w,h){
  const pts=[[.35,.5],[-.35,.5],[-.5,.28],[-.5,-.28],[-.35,-.5],[.35,-.5],[.5,-.28],[.5,.28],[.35,.5]];
  p.seam(c,pts.map(([a,b])=>[x+w*a,y+h*b,z]),h*.117,5);
  p.pipe(c,[x+w*.54,y,z],[x-.3,y,z+.36],h*.081,h*.061,5);
}
function stud(p,c,x,y,z,r=.82){
  p.pipe(ink,[x,y,z-.76],[x,y,z],r*1.25,r*1.14,7);
  p.ball(c,x,y,z,r,r,r*.64,7);
}
function satchel(p,c,metal,x,y,z,w,h){
  p.pocket(c,x,y,z,w,h,5.6);
  p.pocket(c,x,y+h*.22,z+1,w*1.04,h*.46,5.9);
  p.seam(metal,[-1,0,1].map(a=>[x+w*.42*a,y+h*(abs(a)*.13-.07),z+3.92-.8*abs(a)]),.18);
  p.pocket(hide,x,y,z+3.54,w*.225,h*.38,1.67);
  clasp(p,metal,x,y,z+4.4,w*.24,h*.16);
}
function watch(p,x,y,z,metal,r) {
  p.pipe(ink,[x,y,z-2],[x,y,z],r+.35,r+.35,14);
  p.pipe(metal,[x,y,z],[x,y,z+.85],r,r*.95,16);
  p.pipe(ivory,[x,y,z+.83],[x,y,z+1.08],r*.8,r*.79,16);
  p.seam(ink,[[x-r*.49,y+.27*r,z+1.2],[x,y,z+1.2],[x+.24*r,y+.64*r,z+1.2]],.19);
  p.ball(metal,x,y+r+.42,z,r*.27,r*.24,r*.41);
}
function scroll(p,c,edge,a,b,r) {
  p.pipe(c,a,b,r,r,10);
  const pos=t=>a.map((v,i)=>v+(b[i]-v)*t);
  for(const t of [0,.88])p.pipe(edge,pos(t),pos(t+.12),r+.25,r+.25,10);
}
function legs(rig,id,s,trim,material){
  const side=s<0?'R':'L',wide=[0,1,6,9,10,11,12,14].includes(id),tights=[4,7,13,16].includes(id);
  const c=trousers[id],trainer=id===1||id===3,heavy=broad(id)||[9,10].includes(id);
  const shoe=[hide,white,0x251521,white,0x251e37,hide,0x211827,hide,0x291731,0x292035,hide,0x292233,0x403846,0x231931,
    0x121e3b,0x2c1c26,0x4b336a,0x663629,0x21172b][id];
  const edge=trim||([0,5,10].includes(id)?brass:steel);
  const thigh=new Pattern(),shin=new Pattern(),foot=new Pattern();
  const w=tights?8.12:wide?10.06:8.71,k=tights?4.86:wide?7.7:5.89;
  const scrunch=wide?1:tights?0:.35, thighRows=[
    [-40,.37*k,.42*k,0,.66],[-38.5,.82*k,.83*k,.2,.84],
    [-36,k,k+.37,.14,.91],[-34.3,k+.15,k+.5,.15,1.08,scrunch],
    [-32.4,k-scrunch*.25,k+.54,.12,.68+.25*(1-scrunch),-.46*scrunch],
    [-29.6,k+.6+scrunch,k+.98+scrunch,.1,1.04,-1.38*scrunch],
    [-26.7,k+.53,k+.9,.08,.89,-scrunch],
    [-21.4,.85*w,.93*w,.05,1,.3*scrunch],
    [-15,.93*w,1.019*w,.28,1.05,-s*scrunch],
    [-11,.96*w,1.044*w,.23,.71+.14*(1-scrunch),s*(.36+scrunch)],
    [-9,.98*w,1.075*w,.18,1.03,s*(.74+scrunch)],
    [-5,w,1.08*w,.04,.94,0,-.91*s],
    [-1.7,1.006*w,1.105*w,-.15,.88,-.64*s,-1.16*s],
    [2.83,.99*w,1.079*w,-.31,.99,-.91*s,-1.47*s],
    [7.98,.87*w,1.01*w,-.18,.95,-.81*s,-1.86*s],
    [11.4,.74*w,.97*w,-.22,.92,-.21*s,-2.84*s],[15.36,.64*w,.83*w,-.32,.84,0,-3.09*s]];
  // Bring the inner trouser seams together in a saddle at the hip. This lets
  // either leg swing while keeping one continuous front across the fly.
  const leg=thigh.cut(c,thighRows,tights?0:wide?.69:.33);
  if(!tights)for(let i=0;i<thigh.positions.length;i+=3){
    const a=thigh.positions,y=a[i+1],u=max(0,min(1,(y+.06)/.103));
    const inner=max(0,min(1,(-s*a[i]+.013)/.085));
    a[i]-=s*u*inner*(wide?.013:.025);
    a[i+2]+=Math.sign(a[i+2])*u*inner*(wide?.018:.029);
  }
  const height=[17,0,0,0,15,32,13,10,11,22,13,12,14,0,28,0,11,22,0][id];
  const bootTop=-36+height;
  const ankle=tights?3.58:wide?5.73:4.41;
  let shinRows=[[-37.5,ankle,ankle+.6],[-34.5,ankle,ankle+.71],[-32.8,ankle+.06,ankle+.78,.19,.73,.5*scrunch],
    [-30.9,ankle+.42+scrunch*1.26,ankle+.83+scrunch,0,.98,1.36*scrunch],
    [-29.2,ankle+.7+scrunch*1.18,ankle+1.07+scrunch*1.24,-.4,1,-.44*scrunch],
    [-27.7,ankle+.65,ankle+1.05,-.62,.73,-1.34*scrunch],
    [-26,ankle+.91,ankle+1.23,-.9,.98,-1.97*scrunch],
    [-21.8,k,k+.76,-1.27,.92,-1.53*scrunch],[-14.8,k*1.1,k*1.13,-1.47,1.1],
    [-9,k*1.12,k*1.14,-1.23,1.04,.92*scrunch],[-5.35,k*1.07,k*1.04,-.61,.86,-.74*scrunch],
    [-3.8,k*1.07,k*1.08,-.33,1.04,.82*scrunch],[-1.25,k*.97,k,.12,.83],
    [1.39,k*.97,k,.16,.91],[3.7,.65*k,.73*k,.2,.73]];
  if(height){
    const y=bootTop,a=wide?7.65:6.04;
    shinRows=[ [y-4,a-2,a-1.94,-.4,.54],[y-.5,a-1,a-.86,-.5,.67],
      [y+.8,a+.07,a+.62,-.65,.8,1.04*scrunch],[y+2.35,a+.26+1.24*scrunch,a+.97+1.12*scrunch,-.9,1,-1.15*scrunch],
      ...shinRows.filter(row=>row[0]>y+3.4)];
  }
  const calf=shin.cut(c,shinRows,tights?0:wide?.76:.29);
  if(id===1||id===2||id===3&&trim||id===18&&trim){
    const stripes=id===1?[1.13,1.42]:[1.19];
    for(const a of stripes)for(const [fn,rows] of [[leg,thighRows],[calf,shinRows]]){
      // Keep piping on the appropriate side of each knee joint.
      (fn===leg?thigh:shin).seam(id===1?white:trim||0x804059,rows.map((_,i)=>fn(s*a,i,.12)),id===1?.52:.27,4);
    }
  }
  if([9,10].includes(id)){
    const bag=id===10?0x907051:id===9?0x34293f:0x372e3f;
    thigh.band(shoe,-13,2.8,w+.18,w+1.4);
    if(id===9||id===12)thigh.band(shoe,-23,2.4,w-.77,w+.57);
    satchel(thigh,bag,edge,s*8.3,-16,6.12,9.22,12);
    if(id===9&&s<0)for(let j=0;j<3;j++)scroll(thigh,ink,edge,[-5-2.55*j,-8,10-j*1.23],[-5-2.55*j,-.42,10-j*1.23],1.21);
  }
  const a=heavy?5.44:4.36,b=heavy?6.3:5.27;
  if(height){
    const y=bootTop,t=wide?7.77:6.45;
    shin.cut(shoe,[[-38,a+.44,b+.21],[-34,a+.79,b+.77],[-32,a+.15,b+.17,0,.66,.97],[-31,a+.66,b+.56,0,1.05,.77],
      [-29.7,a+.15,b+.21,-.22,.78,-.67],[y-1.95,t,t+.88,-.61],[y-.49,t+.15,t+1,-.61,.9],[y,t-.1,t+.62,-.61]],.18);
    shin.cut(shoe,[[y-3.7,t+.16,t+1.1,-.57,.57,.66],[y-3.14,t+.67,t+1.37,-.57,.87,.7],[y+.57,t+.42,t+1.33,-.57,1,.86]],.13);
    shin.band(edge,y-.15,.79,t+.62,t+1.55,-.52);
    if(height>=13){
      shin.band(id===5||id===0?leather:ink,-30.46,2.41,a+1.48,b+1.46,-.12);
      clasp(shin,edge,s*3.1,-30.45,b+.75,2.78,1.99);
      for(const sign of [-1,1]){
        const stitch=(f)=>[sign*lerp(a*.61,t*.56,f),lerp(-30,y-1,f),lerp(b-.18,t+.06,f)];
        shin.curve(edge,stitch,trim?.26:.17,6);
      }
      if([0,9,10,12,14,17].includes(id))for(let j=0;j<4;j++)for(const sign of [-1,1]){
        const v=j/4,x=lerp(a*.58,t*.52,v),Y=lerp(-30,y-3,v),z=lerp(b+.36,t+.15,v);
        shin.seam(trim||steel,[[sign*x,Y,z],[0,Y+1,z+.96],[-sign*x,Y+2,z+.31]],.23);
      }
    }
  }
  const toe=heavy?6.65:5.55,sole=trainer?-5.34:heavy?-4.64:-6.34;
  const outsole=trainer?0xb7b6c6:0x170e19;
  // Separate heel block, tread, welt and pitched toe box.
  foot.form(outsole,[[-8,toe-.4,6.1,-1.28],[-7.42,toe-.27,6.84,-1.28],[sole+.42,toe-.31,7.1,-1.08]],12);
  foot.form(outsole,[[-8.0,toe*.9,7.5,10,-s*.44],[-7.43,toe,8.3,10,-s*.44],[sole+.16,toe,9.1,10,-s*.44]],14);
  foot.form(trainer?white:shoe,[[sole-.43,toe,13.64,5.28],[sole,toe+.2,13.8,5.28],
    [sole+.69,toe+.07,13.65,5.28],[sole+1.7,toe-.01,13.39,5.04],[sole+2.84,toe-.28,12.52,4.42],
    [1.2,toe-.42,9.46,2.06],[3.71,a+.75,b+1.6,.5],[6.14,a+.69,b+.74,.3],[7.12,a+.14,b+.57,-.04]],16);
  foot.band(trim||outsole,sole+.48,.51,toe+.31,14,5.28,0,16);
  foot.band(trainer?white:shoe,5.8,1.9,a+1.31,b+1.44);
  if(trainer||[0,5,9,10,11,12,17].includes(id)){
    const lace=trim||(trainer?0xdfdcec:0x977979);
    for(let j=0;j<4;j++){
      const y=4.79-j*1.42,z=b+1.54+j*1.87;
      foot.seam(lace,[[-3.04,y-.27,z-.63],[0,y+.49,z+.22],[2.94,y-.58,z+.55]],.35);
    }
    foot.curve(trainer?id===1?orange:blue:leather,t=>[s*toe*(.9+.05*sin(t*PI)),.98-5*t,1+10*t],.55,5);
  }else {
    foot.curve(edge,t=>[5.32*sin((t-.5)*2.7),2.32*cos((t-.5)*3)-1.03,10.61-2.69*abs(t-.5)],.29);
    if(id===13||id===18||id===15)clasp(foot,id===13?edge:trim||gold,0,1.73,10.61,4,2);
  }
  if(id===14&&trim){
    // Six-sided knee guards echo the geometry of the shield.
    shin.form(0x244580,[[-11,3.5,1.6,6.6],[-7,7.2,3.8,6.4],[-1,8,4,6.6],[3,6,3,6.8]],8);
    for(const side of [-1,1]){
      shin.seam(trim||silver,[[side*6.5,1.6,8.1],[side*5.4,-6.4,9],[0,-10,9]],.58);
      shin.seam(0x69efff,[[side*4.9,-3,9.7],[0,-5.3,10.74]],.5);
    }
    foot.band(0x39dafa,sole+.58,.84,toe+.42,14.23,5.3,0,16);
  }
  thigh.finish(rig['thigh'+side],material);
  shin.finish(rig['shin'+side],material);
  foot.finish(rig['foot'+side],material);
}

// Draft a flared cloth on rulings running from waist / shoulder to the hem.
// A hem biased toward one side, deepening pleats and a curling leading edge
// provide volume even seen in profile. The lining follows the same cut.
function fall(p,c,lining,metal,shape) {
  const { top=0,length:L,span:W,depth:D,sweep=7,start:a0,end:a1,w0=15,d0=11,
    waves=5,flare=4,drift=0,phase=0,closed=false,order=1,pleat=0,apron=false,star=1,
    pattern=0,edgeWidth=1.07,accent=metal,twirl=1,short=false,tilt=0,materialId=-1,orbit=false }=shape;
  const n=max(16,Math.round(waves*(pleat?5:shape.compact?7:9))),rows=short?6:shape.compact?9:12;
  const point=(u,t,offset=0)=>{
    const a=lerp(a0,a1,u),s=sin(a),k=cos(a), q=u*TAU*waves+phase;
    const flutter=sin(3*a+t*5.44)*t;
    const ripple=cos(q+(.72+.31*sin(3*a))*t+twirl*t*t*1.5+.41*flutter)+.19*cos(2*q+t*.68);
    const wave=pleat?(.8*sin(q)+.34*sin(2*q)):ripple;
    const v=pow(t,1.29),corner=closed||apron?0:pow(abs(2*u-1),3);
    const rippleScale=(pleat?1.97:apron?1.74:W*.139)*(.07+.63*t+.3*v);
    const billow=t*(1-t),wrinkle=rippleScale*wave+offset;
    const angle=a+(pleat?.031:apron?.041:.123)*t*sin(a*3.0+twirl*t*3.1);
    const x=sin(angle)*(lerp(w0,W,v)+wrinkle+billow*W*.13)+drift*v;
    const z=cos(angle)*(lerp(d0,D,v)+wrinkle+billow*D*.14)-sweep*t*t;
    const h=flare*corner+(pleat?1.39:apron?1.77:W*.11)*wave+sin(3*a+phase)*(apron?1.42:W*.094);
    const y=top-L*t+(h+tilt*cos(a))*v;
    const shade=.76+.37*wave+.13*cos(3*a)-.22*pow(1-t,4)+.26*v+.16*flutter;
    return [x,y,z,shade];
  };
  const flipped=a1<a0;
  p.cloth(c,n,rows+1,(f,i)=>point(f,1-i/rows),false,flipped);
  if(lining&&lining!==c){
    p.cloth(lining,n,rows+1,(f,i)=>point(f,1-i/rows,-.38),false,!flipped);
    p.cloth(accent||c,n,2,(f,i)=>point(f,1,-.38*(1-i)),false,flipped);
  }
  if(!metal)return;
  const offset=.28,hem=edgeWidth/L;
  // Sew colours into the same sampled positions as the pleats to avoid clipping.
  const stripe=(col,v,thick,off)=>p.cloth(col,n,2,(f,i)=>point(f,1-(v+i*thick)*hem,off),false,flipped!== (off<0));
  stripe(metal,.05,1.73,offset);
  if(star>1||apron||pattern)stripe(accent,3.1,.53,offset+.15);
  if(lining&&lining!==c){
    stripe(metal,.07,1.71,-.72);
    if(star>1)stripe(accent,3.12,.52,-.82);
  }
  if(!closed)for(const edge of [0,1]){
    const line=(col,u,r)=>p.curve(col,t=>point(abs(edge-u),t,.04),r,rows,5);
    line(materialId===14?accent:metal,0,(materialId===14?1.32:.62)*edgeWidth);
    if(star>1||pattern)line(accent,1.2/n,.19);
  }
  // The architect's geometry, the professor's compass rose, and the
  // painter's stains are embroidered on the fabric in its deformed space.
  if(orbit){
    const center=.21;
    for(const radius of [1,.58])p.curve(metal,t=>point(center+.105*radius*cos(TAU*t),.73+.15*radius*sin(TAU*t),.72),.43,24);
    for(let j=0;j<8;j++){
      const a=PI*j/4;
      p.curve(metal,t=>point(center+.12*t*cos(a),.73+.17*t*sin(a),.72),.27,5);
    }
  }
  if(materialId===17){
    for(let i=0;i<15;i++){
      const u=.115+.29*(1+cos(i*6.76)),t=.36+.54*abs(sin(i*2.59));
      const paint=[0xffc721,0xd9283e,0xe535a2,0x23c7ff,0x42eac7][i%5];
      // Follow the folds instead of putting round beads on a curved surface.
      const pt=(x,y)=>point(u+x,t+y,.68);
      for(let j=0;j<10;j++){
        const at=k=>{
          const a=k*TAU/10,r=k%2?.017:.04+.023*cos(a*2+i);
          return pt(r*(cos(a)-.61*sin(a)),r*1.4*sin(a));
        };
        p.panel(paint,pt(0,0),at(j),at(j+1));
      }
      p.panel(paint,pt(-.033,-.004),pt(.021,.018),pt(-.068,.061));
    }
    if(apron&&a0<0){
      p.cloth(0xea3892,3,10,(f,i)=>point(.37+i*.041+.053*f,.87-i*.04+.01*sin(5*f+i),.83));
    }
  }else if(materialId>=14){
    for(let i=0;i<3;i++){
      const angle=i*PI*.68;
      p.curve(metal,t=>{
        const a=angle+t*TAU,r=.102*(1-t*.86);
        return point(.139+(r*cos(a)+.059*cos(angle))*.64,.852+r*sin(a)+.047*sin(angle),.78);
      },t=>.51-.21*t,13,4);
    }
  }
  if(star<2||short||!pattern)return;
  // Stylised silk embroidery at the corners, and starbursts between pleats.
  for(const off of closed||apron?[1]:[1,-1])for(let i=0;i<waves;i++){
    const center=(i+.46)/waves,a=.277/waves,sz=min(1,54/L);
    const pt=(u,v)=>point(center+u*a,1-v*sz,off>0?.84:-1.64);
    p.panel(accent,pt(0,.11),pt(-.36,.173),pt(0,.27),pt(.36,.173));
    if(star===3||pattern===2){
      for(const dir of [-1,1])p.curve(metal,t=>{
        const angle=TAU*t*1.07;
        const x=.66-(1-t)*.64*cos(angle),y=.21+(1-t)*.084*sin(angle)+t*.078;
        return pt(dir*x,y);
      },t=>.43-.25*t,8,3);
      p.panel(accent,pt(0,.24),pt(-.15,.31),pt(0,.4),pt(.15,.31));
    }
  }
}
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
  const c=palette[id],wealth=star-1;
  // Opening angle; length; half-span; depth; silk lining; sweep; raised hem; edge.
  const coat={
    2:[1.57,77,39,23,0xd31d71,13,-2,0xa25c75],
    5:[.42,72,44,29,0xe6a64b,9,8,0xeabe80],
    6:[.63,78,41,26,0x911934,7,15,0x534050],
    7:[.71,81,47,29,0x881934,9,12,0xe69366],
    8:[.63,80,43,28,0x79359d,9,11,0xbb7c9d],
    11:[.75,69,42,28,0x0e6848,8,15,0x99a7a1],
    12:[.42,57,35,25,0xbbaec6,8,8,0xe3dfe6],
    14:[.42,61,41,26,0x184599,7,3,gold],
    15:[.39,92,43,29,0x162454,10,14,gold],
    16:[.67,73,43,34,0x9564b0,7,12,0xe3c4d5],
    17:[1.04,64,39,29,0x13454b,8,11,0xd39047],
    18:[.97,63,39,30,0x87223b,11,14,0xe9b9bd],
  }[id];
  if(coat)for(const s of [-1,1]){
    const [open,L,W,D,lining,sweep,flare,base]=coat;
    const shorter=id===8&&s>0,asymmetric=id===15&&s<0,outer=id===12?white:c;
    const m=trim||base;
    clothJoint(rig,s>0?'coatL':'coatR',rig.hips,24,mat,p=>{
      fall(p,outer,lining,m,{
        length:shorter?31:asymmetric?81:L,span:shorter?27:W+wealth*4,depth:shorter?18:D+wealth*2,
        start:s*(shorter?.33:asymmetric?.87:open),end:s*(PI-(id===2||id===18?.18:0)),w0:width(id)+1.45,
        d0:11.46,waves:shorter?2:3,sweep:sweep+wealth*2,flare:shorter?6:flare,star,
        phase:s*.89,pattern:1,twirl:.93*s,accent:star===3?ivory:id===14?0x65e7ff:m,
        compact:id>=14,materialId:id,tilt:id===18?10:id===16?6:0,
      });
      if(id===15||id===18||id===16)fall(p,id===15?0x2a56b6:id===16?0x583d82:0x5a267d,lining,m,{
        length:id===15?(asymmetric?44:65):id===16?45:22,span:id===15?39:id===16?36:24,depth:id===15?28:id===16?28:17,
        start:s*(id===15?.5:id===16?1.06:.64),end:s*(PI-.22),w0:width(id)+2.11,d0:12.33,
        waves:3,flare:id===15?-4:6,phase:-1.6*s,sweep:4,star,short:true,
        compact:true,orbit:id===15});
      if(id===8||id===2||id===7)fall(p,outer,lining,m,{
        length:id===2?17:29,span:24,depth:16.7,start:s*(id===8?.45:open-.16),end:s*PI,
        w0:width(id)+1.98,d0:12.1,waves:3,flare:id===8?-6:3,phase:.9*s,sweep:2,star,short:true
      });
    });
  }
  // Anchored to the shoulders. A separate set of shorter panels forms the mantle.
  const cape={
    0:[1.13,46,42,27,ivory,0xeac993,9],
    1:[1.31,108,53,33,0xc4440f,0xf68326,12],
    3:[1.27,103,53,34,0x263f93,0x0d2485,15],
    4:[.96,star===3?95:55,43,26,0x364997,0x22225f,10],
    5:[1.0,59,42,23,ivory,0xf4c479,10],
    8:[1.53,102,52,33,0x53236e,0x9a44ac,12],
    9:[1.28,101,52,32,0x612b7c,0x793ba1,12],
    10:[1.32,93,49,32,0x784428,0xb16f2b,13],
    12:[1.5,94,51,32,0x39254e,0x5d4072,14],
    13:[.97,star===3?101:80,43,29,0x35306f,0x6858ab,14],
    14:[1.59,84,47,29,0x152e69,0x3699cf,15],
    15:[1.28,109,54,35,0x14275f,0x2754be,15],
    16:[1.41,81,47,31,0x7261bf,0xb8a4f0,14],
    17:[1.48,87,46,32,0x085359,0x13b4a1,12],
    18:[1.61,97,51,31,0x441d77,0x9743ac,15],
  }[id];
  if(!cape||!(id===4||id===13||(id===5||id>=14)&&star>=2||star===3))return;
  clothJoint(rig,'cape',rig.chest,32,mat,p=>{
    const [open,length,W,D,outer,lining,sweep]=cape;
    const L=id>=14&&star===2?39:length;
    const start=id===5?2.59:open,end=id===4?3.46:TAU-open,half=id===4||id===5;
    const metal=trim||silver;
    const mantle=id>=14&&star===2;
    fall(p,mantle?silver:outer,mantle?ivory:lining,metal,{length:L,span:mantle?40:W+wealth*3,
      depth:mantle?22:D,sweep,start,end,waves:half?3:6,short:mantle,compact:id>=14,
      w0:19.7,d0:9.9,drift:id===4?9:id===5?-6:2.1,flare:7.5,star,pattern:2,
      accent:star===3?ivory:0xbcb5f4,edgeWidth:1.16});
    if(id===13||star===3||id===4)fall(p,outer,lining,metal,{
      top:1,length:L*.49,span:W*.83,depth:D*.83,start:start-.05,end:end+.05,waves:half?3:6,sweep:sweep*.59,
      w0:20,d0:10.3,drift:id===4?8:0,flare:6,phase:1.2,star,short:true,edgeWidth:.88});
  });
}

function arms(rig,id,s,star,trim,mat){
  const side=s<0?'R':'L',arm=new Pattern(),fore=new Pattern(),hand=new Pattern();
  const coat=palette[id],glove=id===11&&s<0;
  const rolled=[0,1,9,10,12].includes(id),light=[4,7,9,13].includes(id);
  const c=id===12?0x7e7882:[4,9,13].includes(id)?white:coat;
  const r=broad(id)?7.26:male(id)?6.16:5.7;
  const end=rolled?-23.4:-24.42,bell=id===6?10.98:id===7?9.17:id===15?16.8:0,metal=trim||brass;
  const rows=[[-29.2,.38*r,.47*r,-.2,.53],[-27,r*.76,r*.78,-.1,.78],
    [-25.52,.9*r,.94*r,0,.89],[end,r+.17,r+.42,0,1,.41],
    [-20.5,r+.56,r+.73,0,.75,.95],[-19,r+1.15,r+1.29,0,.99,-.24],
    [-16.82,r+.22,r+.46,.04,.78,-1.26],[-15,r+.69,r+.86,.17,1.08,.14],
    [-10.6,r+.35,r+.83,.28,.95,1],[-7.67,r+.6,r+1,.19,.89,-.9],
    [-4,r+.96,r+1.21,.13,1,-.51],[-.53,r+.91,r+1.25],[2.58,r+.32,r+.83,0,1.06],
    [5.12,r-.77,r-.28,0,1,-.3,-s*.64],[6.84,r*.61,r*.62,0,.93,-.12,-s*1.27],
    [7.54,1.8,2.03,0,.91,0,-s*1.74]];
  const sleeve=arm.cut(c,rows,rolled?.58:.42);
  if(rolled){
    const cuff=id===0?ivory:id===10?leather:c;
    arm.cut(cuff,[[end-1.2,r+.51,r+.75,0,.66,.37],[end-.78,r+1.03,r+1.31,0,.87,.43],
      [end+2.39,r+1.33,r+1.45,0,1,.16],[end+3.72,r+.79,r+.89,0,.73,-.61],[end+4.74,r+1.45,r+1.5,0,1,-.72]],.32);
    arm.band(trim||c,end+.34,.72,r+1.45,r+1.67);
  }
  if(id===1)for(const a of [1.03,1.34,1.66]){
    arm.seam(white,rows.map((_,j)=>sleeve(s*a,j,.21)).slice(5),.57);
  }
  if(id===4)arm.band(ink,-12,3.4,r+1.26,r+1.53);
  if(id===9)arm.cut(coat,[[-11,7.72,8.11],[-9.7,7.88,8.54,.16,.92],[-4,7.66,8.51],[0,7.44,8.3],[4,6.32,7.39],[6.7,4.24,4.68]],.3);
  if(id===13||id===4&&s>0)fall(arm,coat,0x554c91,trim||silver,{
    top:6,length:19,span:12.5,depth:12,start:.11,end:TAU-.11,waves:4,sweep:.4,
    w0:5.12,d0:6.25,flare:4,short:true,star,edgeWidth:.71});
  if(id===5&&s>0||trim&&[1,2,3,6,9,10,12,15,16,17,18].includes(id)||star===3&&[0,7,8,11].includes(id)){
    const plate=id>=15?trim:id===12?0x785f54:id===1||id===9?trim:id===0?ivory:coat;
    const layers=id>=15?2:[1,2,5,9].includes(id)?3:1;
    for(let j=layers-1;j>=0;j--){
      const h=-j*3.7,w=r+2.47-j*.63;
      arm.cut(plate,[[h-3.8,w,w+.58,0,.68,-s*.7],[h-3.11,w+.42,w+.83,0,1,-s*.7],
        [h+1,w-.18,w+.47,0,1.05,-s*.84],[h+4.5,w-1.1,w-1,0,1.09,-s*.41],
        [h+7.08,w*.57,w*.62,0,1,0,-s*.87],[h+8.07,1.46,2.74,0,1,0,-s*1.65]],.12);
      arm.curve(metal,t=>[(w+.55)*sin(TAU*t),h-3.19-.69*s*sin(TAU*t+.66),(w+.97)*cos(TAU*t)],.56,16);
    }
    if(id===2||id===10)for(let j=0;j<10;j++){
      const a=j*.28;
      arm.pipe(metal,[s*8.54*sin(a),-4,9.27*cos(a)],[s*8.59*sin(a),-9-1.61*sin(a),9.54*cos(a)],.59,.32,4);
    }
    stud(arm,metal,s*2.24,-.42,r+3.1,1.39);
  }
  const exposed=rolled&&!glove;
  const fc=glove?0x185c41:exposed?skin:bell?(id===6?0x72142b:ivory):c;
  const a=exposed||glove?(broad(id)?3.93:3.19):light?4.34:4.77,b=broad(id)?5.94:exposed?4.53:5.65;
  fore.cut(fc,[[-25.4,a*.82,a*.89],[-23.53,a,a+.41],[-21,a+.22,a+.49],[-17,a+.74,a+.88],
    [-12,b-.39,b+.12,-.22],[-7,b+.23,b+.61,-.69],[-4,b+.51,b+.73,-.45],[-1,b+.26,b+.45,-.21],
    [1,b-.08,b+.31,0,.86],[3.44,b*.59,b*.64,0,.69]],exposed?.08:.29);
  if(bell){
    fall(fore,c,id===6?0x9d1129:ivory,trim||(id===15?gold:0xf2c991),{
      top:2,length:24,span:bell,depth:bell+2.23,start:id===15?.73:.33,end:TAU-(id===15?.73:.33),
      w0:b+.04,d0:b+.66,waves:3,sweep:id===15?12:4.19,flare:4,star,pattern:1,edgeWidth:.75});
  }else if(exposed){
    if(id===1)fore.band(orange,-3,7,7.62);
    if(s>0||trim){
      const wrap=id===1?orange:id===0?ivory:hide;
      fore.band(wrap,-19.98,4.68,a+1.17,a+1.38);
      fore.band(metal,-21.86,.75,a+1.44,a+1.65);
      if(id===1||id===10)watch(fore,0,-19.86,a+1.6,metal,2.49);
    }
  }else{
    if(light||id===3||glove)fore.cut(glove?white:c,[[-19,a+1.02,a+1.26,0,.7],
      [-17,a+2.46,a+2.96,0,1,.83],[-15,a+2.97,a+3.51,0,.95,-1.26],[-13,a+2.11,a+2.29,0,.81,.8],
      [-11,b+1.66,b+1.87,0,1,1.1],[-6,b+1.31,b+1.68,-.44,.95,-1.17],[-3,b+1.07,b+1.32,-.27,1,.61],[1,b+.31,b+.76]],.48);
    const cuff=id===17?ivory:id===16?0xdfd6e9:id===14?0xe4dfef:id===18?0x734c87:glove?green:id===2||light?white:id===3?0x1b2043:c;
    fore.cut(cuff,[[-23.32,a+.51,a+.67],[-22.83,a+.95,a+1.12],[-18.82,a+1.37,a+1.51],[-18.3,a+1.11,a+1.31]],.09);
    fore.band(trim||(id===14?gold:c),-22.46,.88,a+1.19,a+1.42);
    stud(fore,metal,1.86,-20.41,a+1.36,.77);
    if(id===8&&s>0)watch(fore,0,-20,a+1.27,trim||silver,2.92);
  }
  if(id===14){
    // Tiered white shoulder shells and matching vambraces.
    const edge=trim||silver;
    for(let j=star>1?2:1;j>=0;j--){
      const y=-5*j,w=11.1-.83*j;
      arm.form(j===1?0x28488e:trim||0xe1dfef,[[y-5.3,w-.68,w-.17],[y-4.47,w+.32,w+.86],
        [y+1.3,w-.19,w+.64],[y+6.1,w*.74,w*.84,0,-s*1.08],[y+8.4,3,4,0,-s*1.89]],8);
      arm.band(j===1?0x64f7ff:edge,y-4.26,1.57,w+.51,w+1.1,0,0,8);
    }
    gem(arm,edge,0x33cbff,0,.1,11.65,2.9);
    fore.form(0x163771,[[-23.04,6.2,6.41],[-18,6.4,6.73],[-6,7.86,8],[-4,7.11,7.8]],8);
    for(const y of [-8,-6]){
      fore.band(white,y,4.2,8.18,8.28,0,0,8);
      fore.band(edge,y-1.86,.73,8.23,8.34,0,0,8);
    }
    fore.seam(0x56eaff,[[0,-21.74,6.86],[0,-9,8.41]],.55);
  }
  if(id===15||id===16||id===18){
    const edge=trim||(id===16?0xc3baff:gold);
    fore.band(white,-23.77,1.53,a+.13,a+.62);
    fore.band(edge,-18.62,.97,a+1.55,a+1.66);
    if(id===15)for(let j=0;j<16;j++){
      const x=6.36*sin(j*PI/8),z=6.57*cos(j*PI/8);
      fore.pipe(edge,[x,-18.75,z],[x,-19.86-(j%2?0:1.25),z],.21,.17,4);
    }
    if(id===18)for(let j=0;j<3;j++)stud(fore,edge,s*3.16,-17+j*2.22,4.84,.55);
  }
  if(id===17){
    fore.cut(ivory,[[-19.47,5.83,6.17],[-18.76,6.86,7.22],[-15.64,6.92,7.31,0,.87,.52],
      [-14.55,6.52,6.88,0,.64,.38],[-13.15,6.96,7.21,0,1,-.62],[-12,6.41,6.54]],.31);
    fore.band(trim||0xe7bd92,-18.74,.86,7,7.37);
    daub(arm,s>0?0xffcf29:0xfe4e38,s*2,-9,7.41,1.87);
    daub(arm,s>0?0xfc4738:0xffce1c,-s*1.3,-15.62,6.99,1.34);
    daub(fore,s>0?0x2861db:0xe6276e,s*2.1,-15,6.91,1.23);
  }
  // Curled fingertips and an opposed thumb around the grip at y=-4.5.
  const palm=glove?green:id===2?white:[9,12,14].includes(id)?ink:skin;
  const scale=male(id)?1:.9;
  const relaxed=s>0&&[0,1,3,4,8,11].includes(id),gesture=id===16||s>0&&[2,6,7,13,15,18].includes(id);
  if(relaxed||gesture){
    hand.form(palm,[[-8.42,1.22,3.13],[-7.67,1.58,4.03],[-5.21,1.88,4.01],[-2.71,2.17,3.74],[.45,2.67,3.22],[1.33,2.39,2.72]]);
    for(let j=0;j<4;j++){
      const len=[5.77,7.1,7.88,7.16][j],z=(j-1.5)*1.88;
      const side=(j-1.5)*(gesture?1.14:.47),curl=gesture?1.16+.87*cos(2*j):2.76;
      const path=[[0,-7.22,z],[-.24,-8.64,z+side*.21],[-.19*curl,-7.62-len*.58,z+side*.73],
        [-.69*curl,-7.68-len*.89,z+side*.94],[-curl,-7.61-len,z+side]];
      hand.seam(palm,path,t=>1.09-.39*t,7);
      hand.ball(palm,...path[4],.64,.71,.64,6);
    }
    const thumb=[[-.45,-2.16,2.44],[-1.14,-3.76,3.77],[-2.14,-5.41,4.71],
      [-2.69,-6.44,gesture?6.32:5.94],[-3.11,-7.83,gesture?6.97:6.02]];
    hand.seam(palm,thumb,t=>1.56-.72*t,7);
    hand.ball(palm,...thumb[4],.79,.85,.79,6);
    // Orient the left palm at the hip, up under the book, or outward to conduct.
    const v=(...a)=>new THREE.Vector3(...a);
    const y=(relaxed?v(.19,.83,.52):id===7||id===16||id===18?v(-.45,.82,.44):id===13?v(-.77,.57,.31):v(-.72,.69,-.05)).normalize();
    const x=relaxed?v(.86,-.11,.49):v(-.06,.16,-1);
    const z=x.clone().cross(y).normalize();x.crossVectors(y,z).normalize();
    for(let i=0;i<hand.positions.length;i+=3){
      const a=hand.positions;
      const point=v().addScaledVector(x,a[i]).addScaledVector(y,a[i+1]).addScaledVector(z,a[i+2]).multiplyScalar(scale);
      if(s<0)point.x*=-1;
      point.toArray(a,i);
    }
    if(s<0)for(let k=0;k<hand.faces.length;k+=3){
      const a=hand.faces;
      [a[k],a[k+1]]=[a[k+1],a[k]];
    }
  }else {
    hand.form(palm,[[-10.4,1.84,3.13,0,1.72*s,.77],[-8.39,2.51,4.41,0,1.83*s],
      [-4.52,2.51,4.81,0,1.62*s],[-1.4,2.94,4.27,0,.5*s],[1.6,3.02,3.44]]);
    for(let j=0;j<4;j++){
      const z=(j-1.5)*2.18*scale,y=-8.95+.32*abs(j-1);
      hand.seam(palm,[[s*2.41,y+2.6,z],[s*2,y,z],[s*.07,y-.58,z],[-s*2.11,y+.28,z],[-s*2.4,y+2.34,z]],
        t=>(1.27-.31*t)*scale,7);
    }
    hand.seam(palm,[[.23*s,-1.49,2.92],[-1.87*s,-3.12,3.9],[-3.23*s,-4.93,3.56],[-3.18*s,-6.4,1.14]],t=>1.92-.67*t,7);
  }
  // Drop the outside shoulder seam and taper the fit into the shoulder.
  for(let i=0;i<arm.positions.length;i+=3){
    const a=arm.positions,v=max(0,min(1,(a[i+1]+.15)/.18));
    a[i]-=s*v*(broad(id)?0:male(id)?.006:.013);
    a[i+1]-=s*a[i]*v*.19;
  }
  arm.finish(rig['upper'+side],mat);
  fore.finish(rig['fore'+side],mat);
  hand.finish(rig['hand'+side],mat);
}

function waist(p,id,star,trim){
  const c=palette[id],w=width(id),h=male(id)?18.91:17.44;
  const fabric=id===7?ivory:id===6?ink:trousers[id],metal=trim||([0,3,4,9,11,12,13,14,16].includes(id)?silver:brass);
  const hipRows=[[5.41,h-5.73,5.73,-.56,.81],[7.81,h-1.39,9.79,-.47,.94],
    [10,h-.67,10.97,-.29,1],[17,w+1.3,10.13,.01,.98],[22,w+.56,9.75],[25,w-.18,8.84]];
  p.cut(fabric,id===1?hipRows.slice(0,3):hipRows,.21,20);
  if([2,3,8,9,10,11,14,15,17,18].includes(id)){
    const piping=id===10?0x8a6749:0x100f20;
    p.seam(piping,[[0,20,10.27],[0,11,10.99],[.12,8,9.51],[-1.37,6.1,6.61]],.16);
    for(const s of [-1,1]){
      p.seam(piping,[[s*8.74,19,8.96],[s*12.31,12,8.09],[s*16.46,7,5.47]],.19);
      p.seam(fabric,[[s*9.4,20,8.51],[s*12.9,12,7.89],[s*16.44,7.6,5.55]],.44);
    }
  }
  if([0,2,5,8,12,14,15,17].includes(id)){
    const z=id===12?0x314538:id===14||id===15?0x18213f:c;
    const low=id===12?17:7;
    p.cut(z,[[low,h+.06,11.44,-.3,.74],[low+1.66,h+.11,11.53,-.27,.96],
      [low+3.3,h+.21,11.69,-.18,.86,.92],[21,w+1.14,10.73,.07,1.05,.32],[25,w+.53,10.15]],.38);

  }
  if([4,7,13].includes(id)){
    const full=id===7;
    fall(p,full?0xffead7:c,full?0xd4a998:navy,id===4&&!trim?0x1d1d43:metal,{
      top:26,length:full?85:id===4?45:56,span:full?36:id===4?30:35,depth:full?29:id===4?22:24,
      w0:w+.51,d0:10.6,waves:full?19:id===4?15:12,start:0,end:TAU,sweep:1.2,
      star,closed:true,pleat:1,edgeWidth:full?.63:.97,pattern:star===3?1:0});
  }
  if(id===0){
    fall(p,0xffeed8,ivory,trim||c,{top:24,length:59,span:29,depth:20,sweep:-.77,start:-1.97,end:1.97,
      w0:w+1.56,d0:11.27,waves:4,star,apron:true,pattern:1,accent:c,edgeWidth:1.28,phase:.2});
    for(let j=0;j<3;j++){
      const x=-13+j*5.52,y=7+2*sin(j*1.67),z=16.42-(x*x)*.027;
      p.pipe(leather,[x+2,y-12,z+2.51],[x,y,z],.57,.91);
      p.ball(j===1?0xad6438:0xca8042,x,y+2,z,2.21,3.86,.94,9);
    }
    p.pocket(ivory,-5.85,-4.48,16.67,17.87,14.33,5.58);
    p.seam(0xc59671,[[-14.5,2,16.33],[-13,-10,18.2],[-4,-11,19.36],[2,-10,18.47],[2,2,16.9]],.31);
    p.seam(0xfffcf0,[[-14.5,2,16.33],[-6,1.16,18.8],[2,2,16.9]],.66);
    if(trim)watch(p,-11.87,16.05,9.92,metal,3.51);
  }
  if(id===15){
    // Narrow, dark academic undergown framed by pale silk.
    fall(p,0x18254d,navy,trim||0x233465,{
      top:24,length:86,span:25.66,depth:19,w0:w+.73,d0:11.02,
      waves:9,start:0,end:TAU,sweep:1,star,closed:true,pleat:1,compact:true});
    for(const s of [-1,1])fall(p,0xffeddf,0xe0c9c8,null,{
      top:23,length:s>0?87:69,span:38,depth:25,w0:w+1.1,d0:11.16,
      waves:2,compact:true,start:s*.37,end:s*1.77,sweep:5,star,phase:.43*s,flare:6});
  }
  if(id===16){
    fall(p,0x553778,0xa387c9,trim||0x9775b2,{
      top:24,length:69,span:34,depth:25,w0:w+.73,d0:11.01,tilt:9,
      waves:11,start:0,end:TAU,sweep:1.17,star,closed:true,pleat:1,compact:true,pattern:1});
  }
  if(id===17){
    fall(p,0x633922,0x412e23,trim||0xcc8451,{
      top:23,length:59,span:28,depth:20,sweep:.1,start:.05,end:1.63,
      w0:w+1.44,d0:11.11,waves:3,star,apron:true,drift:4,phase:.72,compact:true,materialId:17});
    fall(p,0x74462e,0x432130,trim||0xe1984f,{
      top:24,length:49,span:27,depth:22,sweep:-.72,start:-1.87,end:.95,compact:true,materialId:17,
      w0:w+1.58,d0:11.28,waves:4,star,apron:true,drift:-5,phase:.21});
    // The kit sits behind a stitched open pocket.
    for(let j=0;j<3;j++){
      const x=-11+j*4.39,y=8+3*sin(j*1.68),z=16-(x*x)*.027;
      p.pipe(0xe4a261,[x+2,-7,z+2.88],[x,y,z],.59,.74);
      p.pipe(silver,[x,y,z],[x-.42,y+2.23,z-.47],.85,1);
      p.pipe([red,0xfbbc21,0x309dff][j],[x-.42,y+2.23,z-.47],[x-1.2,y+6.2,z-1],1.21,.11);
    }
    p.pocket(0x62351f,-5.74,-3.57,16.82,17.85,15.1,5.64);
    p.seam(0xf9bf6e,[[-14,2.54,16.51],[-13,-9.4,18],[-5,-10.8,19.71],[2,-9.4,18.05],[2,2.54,16.51]],.34);
    p.seam(leather,[[-14,2.94,16.49],[-5.2,2.25,19.37],[2,2.51,16.8]],.81);
    daub(p,0x30f4c7,-8.2,-2.92,19.36,1.95);
    daub(p,0xffb621,-3.8,-5.82,19.59,1.3);
    daub(p,0xff384a,5.42,-15,19.24,2.11);
    if(trim)satchel(p,leather,trim,13,11.1,10.3,9,12);
  }
  // Curved, high-waisted belts and layered sashes.
  const sash=[0,6,12].includes(id);
  const belt=id===16?0x302976:id===0?ivory:id===6?0xa8142f:id===12?white:[1,3,4,8,9,13,14,15,18].includes(id)?night:hide;
  const y=id===1?12:22.97,bw=id===1?h+.17:w+1.51,bd=id===1?11.77:11.2;
  const bh=id===6?10.5:id===12?8.2:id===1?3.7:id===5?7:5;
  if(id!==1)p.cut(belt,[[y-bh*.5,bw+.58,bd+.33,0,.67],[y-bh*.42,bw+.69,bd+.45,0,.94],
    [y,bw+.26,bd+.41,0,1],[y+bh*.43,bw+.04,bd+.36,0,1.04],[y+bh*.5,bw,bd+.13]],.09,24);
  if(sash){
    const offset=id===0?8.61:-1.68;
    for(const s of [-1,1]){
      p.curve(belt,t=>[bw*sin(TAU*t),y+s*bh*.26+1.23*sin(TAU*t), (bd+.62)*cos(TAU*t)],.74,20);
      const L=(id===0?28:id===6?43:30)+s*6.2;
      const flap=(f,t)=>[offset+s*(3+3*sin(3*t)+3*t)+(f-.5)*(4.45+2.3*t),
        y-t*L+2*(f-.5)*t,13.43+3.59*sin(2.53*t)+1.74*t+1.1*sin(TAU*f-.82*t),
        .89+.22*cos(TAU*f+t)];
      p.cloth(belt,6,8,(f,i)=>flap(f,1-i/7));
      p.cloth(trim||belt,6,2,(f,i)=>flap(f,.988-i*.043).map((x,k)=>k===2?x+.32:x));
      if(id===0)p.ball(belt,offset+s*3.83,y+1.6,11.3,4.73,2.7,2.4);
    }
    p.ball(belt,offset,y,12.87,3.61,3.38,3.11);
    if(id===6){
      for(let j=0;j<6;j++)p.ball(j%2?metal:red,11+j*.61,22-3.33*j,10.7,.99,1.7,.91);
      p.pipe(red,[14.7,3.2,10.7],[16,-8.3,11],1.04,2.87);
    }
  }else if(id!==1){
    clasp(p,metal,0,y,bd+.99,7.79,bh*.96);
    for(const s of [-1,1]){
      p.pocket(belt,s*8.46,y,bd-.73,1.66,bh+1.66,2.53);
      stud(p,metal,s*6.37,y,bd+.14,.52);
      if(star===3||[2,8,13].includes(id)||s<0&&[15,16,18].includes(id)){
        const chain=t=>[s*(2.75+13.75*t),y-1-6.83*sin(PI*t),12.33+1.83*sin(PI*t)-7.96*t*t];
        p.curve(metal,chain,.28,16);
        const [x,Y,z]=chain(.58);
        p.seam(metal,[[x,Y,z],[x,Y-3.42,z+.25]],.19);
        p.ball(metal,x,Y-4.1,z+.35,.86,1.56,.72,5);
      }
    }
  }
  if(id===3){
    scroll(p,navy,metal,[-18.5,1.8,6.13],[-15.57,20,8.85],3.41);
    for(let j=0;j<4;j++)p.band(j%2?gold:0x77e8ff,22+j*.28,6,.67,.67,9+1.55*cos(TAU*j/4),-15.74+1.87*sin(TAU*j/4),6);
  }
  if(id===5||id===6){
    const s=id===5?-1:1;
    scroll(p,id===5?hide:0xc9b27a,metal,[20*s,id===5?-9:-14,6],[16*s,20,8],3.2);
  }
  if(id===8||id===9||id===11)watch(p,id===11?-12:11.6,15.26,11.21,metal,4.1);
  if(id===9||id===10||id===13)satchel(p,hide,metal,id===13?13:-13,13.78,9.17,8.61,11.4);
}

function corsage(p,x,y,z){
  for(const s of [-1,1]){
    p.panel(0x26502f,[x,y,z],[x+s*6.83,y-2,z-.33],[x+s*2.55,y-3.97,z-.22]);
    p.pipe(gold,[x,y,z-.64],[x+s*1.91,y-7.33,z],.56,.88,5);
  }
  for(let j=0;j<3;j++){
    const n=9-2*j,r=2.98-j*.93;
    for(let i=0;i<n;i++){
      const a=i*TAU/n+j*.27;
      p.ball([0xa51431,0xd61630,0xf13037][j],x+r*sin(a),y+r*cos(a),z+.84*j,1.48,1.49,1.6,5);
    }
  }
}
function bow(p,c,y,z,L){
  for(const s of [-1,1]){
    p.cloth(c,4,6,(f,i)=>{
      const t=1-i/5;
      return [s*(1+4.37*t+sin(t*PI)*1.45)+(f-.5)*(2.63+1.18*t),y-L*t+
        1.14*(f-.5)*t,z+.66*sin(PI*t)+.54*cos(TAU*f),.93+.19*sin(TAU*f)];
    });
    p.pipe(c,[s*.5,y,z],[s*6.27,y+.81,z-.82],1.45,3.37,8);
    p.ball(c,s*6.45,y+.84,z-.81,1.07,3.34,2.82);
    p.seam(c,[[s*1.76,y,z+1.16],[s*3.51,y+.43,z+1.58],[s*6.4,y+1.42,z+2.21]],.49);
  }
  p.ball(c,0,y,z+1.2,2.36,2.45,2.29);
}
// Small sculpted droplets, with the colour and position fixed for every pose.
function daub(p,c,x,y,z,r){
  p.ball(c,x,y,z,r,.87*r,.38*r,6);
  p.pipe(c,[x-.15*r,y,z],[x+.39*r,y-1.8*r,z],.48*r,.11*r,5);
  p.ball(c,x+.87*r,y+1.08*r,z,.34*r,.37*r,.2*r,5);
}
function gem(p,edge,c,x,y,z,r){
  p.pipe(edge,[x,y,z-1],[x,y,z+.17],r,r,6);
  p.pipe(c,[x,y,z+.16],[x,y,z+.8],r*.77,r*.49,6);
  p.pipe(c,[x,y,z+.8],[x,y,z+1.1],r*.49,.08,6);
}
function jacket(p,id,star,trim){
  const big=broad(id),man=male(id),c=id===4?0x231f36:palette[id];
  const inner=id===14?0x17203a:id===15?0x162445:id===17||id===18?0xffeaca:
    id===2?0xab1658:[1,8,11].includes(id)?0x211b29:[7,10].includes(id)?ivory:id===12?0x746e7e:white;
  const metal=trim||([1,3,4,6,11,13,14,16].includes(id)?silver:id===15||id===18?gold:brass);
  const w=big?21.06:man?18.54:16.44,d=big?13.13:man?11.74:11.69,b=width(id),n=man?4.84:4.19;
  p.form(skin,[[28,n*1.73,n*1.49,0,0,.7],[32.6,n*1.26,n*1.16,0,0,.76],[36.9,n,n+.03,0,0,.79],[41.87,n-.01,n+.08,0,0,.58],
    [45,n-.17,n+.05,0,0,.49]],16);
  const rows=[[-5.1,b+.23,9.63,-.19,.73],[-2.64,b+.69,9.97,-.17,.91],[.19,b+.27,9.63,0,.93],
    [2.72,b+.43,9.51,0,.85],[4.19,b+1.17,9.9,.12,1.08],[7.02,b+1.48,9.94,0,.91],
    [10.6,w-1.04,d-.61,.19,.93],[14.35,w-.34,d+.05,.52,.98],[17.8,w,d+.38,.74,1.05],
    [21.05,w+.48,d+.27,.55,1],[24.19,w+.87,d-.11,.2,.98],[27,w+1.51,d-.88,.07,1],
    [29.05,w+1.61,d-1.66,0,1],[31.12,18.25,9.01,0,1.07],[32.79,12,7.66,0,.88],[34.2,6.17,6.1,0,.74]];
  const base=c;
  p.cut(base,rows,.23,24);
  if(id===1){
    p.cut(c,[[-13,19.04,12.27],[-11.75,19.63,12.42,.18,.92],[-9.45,19.35,12.31,.1,.75,.78],
      [-6.59,19.46,12.11,.23,.97,1.16],[-3.45,18.02,11.12,.17,.89,-.61],[2.44,16.71,10.01,.11,.91],[5.35,16.77,9.84]],.28,24);
    p.band(0xab350e,-11.27,2.92,19.53,12.86,.18);
    p.seam(ink,[[0,-12.67,13.21],[0,-6.32,12.77],[0,-3,11.68],[0,2.45,10.97],[0,5.41,10.67]],.38);
  }
  // Sample the front of the actual chest sections to lay in the shirt, seams,
  // folded lapels, straps and buttons. Separate depths keep the layers legible.
  function face(x,y,lift=0){
    let i=1;
    while(i<rows.length-1&&rows[i][0]<y)i++;
    const a=rows[i-1],r=rows[i],v=max(0,min(1,(y-a[0])/(r[0]-a[0])));
    const z=lerp(a[3],r[3],v)+lerp(a[2],r[2],v)*sqrt(max(.14,1-(x/lerp(a[1],r[1],v))**2));
    return [x,y,z+lift];
  }
  const studAt=(x,y,r=.82,lift=1.51)=>stud(p,metal,...face(x,y,lift),r);
  const collar=id===15?white:[0,1].includes(id)?c:id===2?white:inner;
  p.cut(collar,[[28.9,n+3.17,n+3.76],[32.4,n+2.52,n+2.34,0,1],
    [35.5,n+1.91,n+1.48,0,.9],[36.81,n+1.66,n+1.41]],.09);
  if(trim||id===0)p.band(trim||0x9adde0,36.35,.68,n+2,n+1.67);
  const bibWidth={
    1:[0,0,0,.2,3,6],2:[6,6.3,7.6,8.3,7.5,6.3],3:[7.21,7.16,8.6,8.61,7.94,6.6],
    4:[0,0,0,2.38,7.52,6.3],5:[2.1,1.66,3.77,6.1,7,5.62],6:[6.89,6.06,7.51,8.46,8.12,6.82],
    7:[6.58,6.87,8.01,8.54,8.11,6.42],8:[5.32,5.15,6.89,7.91,7.51,5.64],
    9:[0,0,.01,2.29,6.33,5.91],10:[6.6,6.28,7.02,8.18,7.52,6.37],
    11:[9.31,10.66,11.29,11.81,9.37,6.42],12:[0,0,0,2.57,7.12,6.87],
    13:[0,0,.16,5.68,8.92,6.48],
    14:[6.11,6.26,6.32,6.71,6.62,6.29],15:[5.1,5.6,6.5,8.3,7.5,6.3],
    16:[.82,1.1,3.2,5.6,7.2,6.5],17:[9,9.42,9.47,9.4,8.2,6],18:[5.22,5.79,6.13,6.78,7.34,6.3],
  }[id];
  if(bibWidth){
    const H=[.31,7,14,21,27,32];
    const opening=y=>{
      let i=1;
      while(i<H.length-1&&H[i]<y)i++;
      return lerp(bibWidth[i-1],bibWidth[i],max(0,min(1,(y-H[i-1])/(H[i]-H[i-1]))));
    };
    
    p.cloth(inner,10,14,(f,i)=>{
      const y=.24+31.91*i/13,x=(f*2-1)*max(.045,opening(y));
      return [...face(x,y,.64+.14*cos(5*PI*f)),.89+.15*cos(TAU*f*3)];
    });
    if(id===2)p.cloth(white,7,7,(f,i)=>face((f*2-1)*(.41+i*1.01),15.06+2.72*i,1.21));
    const tailored=![1,4,9,12].includes(id);
    for(const s of [-1,1]){
      const lapel=id===14?0x11377b:id===15?0x285cbd:id===16?0x5f488a:id===17?0x076f7a:id===18?0x603872:
        [2,4].includes(id)?night:id===3?0x1d2868:id===6?0x372432:id===10?hide:c;
      const cut=[[id===10?.36:.05,1.51],[5.6,2.55],[10.1,3.61],[14.31,4.28],[18,5.07],
        [21,6.48],[23.54,6.23],[24.41,3.29],[25.21,6.11],[27.63,5.68],[30.31,3.63],[32.39,1.86]];

      const fold=(f,i,lift=0)=>{
        const [y,span]=cut[i],x=s*(opening(y)+f*span-.17);
        return face(x,y,1.05+.52*sin(PI*f)+lift);
      };
      if(tailored){
        p.cloth(lapel,4,cut.length,(f,i)=>[...fold(f,i),.87+.24*sin(PI*f)+.15*f],false,s<0);
        p.seam(trim||(id===14?0x58eeff:id===15?gold:[6,7,8,10].includes(id)?0xcd8662:lapel),cut.map((_,i)=>fold(.05,i,.29)),trim?.5:.33);
        p.seam(trim||lapel,cut.map((_,i)=>fold(.99,i,.13)),.27);
        if(trim)for(const i of [6,9]){
          const [x,y,z]=fold(.52,i,.61);
          p.panel(metal,[x,y+1.72,z],[x+.93,y,z+.08],[x,y-1.52,z],[x-.97,y,z-.16]);
        }
      }else{
        p.curve(trim||night,t=>face(s*opening(14+t*18),14+t*18,.91),.33,10);
      }
      if([2,3,4,7,9,10,12,13,14,15,16,17,18].includes(id)){
        const col=id===12?0x7c7880:white;
        p.panel(col,face(s*6.16,34,1.03),face(s*8.13,29,1.5),face(s*4.34,23.16,2.16),face(0,29.61,2.35));
      }
    }
  }
  if([0,4,5,6,13].includes(id)){
    for(const s of [-1,1]){
      p.curve(id===0?0x165462:trim||c,t=>face(s*(6.31+3.41*t+2.09*t*t),1.71+t*27,.53),.26,10);
      for(let j=0;j<(id===0?3:2);j++)studAt(s*(5.61+j*.74),5.33+j*6.31,.89,id===0?.97:1.33);
    }
  }
  if(id===0)p.seam(trim||0x9ad7cb,[[4.21,35.4,5.4],face(7.5,28,.58),face(7,20,.62),face(6.4,13,.52),face(5.33,2,.42)],.3);
  if([1,9,12].includes(id)){
    p.curve(ink,t=>face(0,.61+21.46*t,.65),.63,10);
    p.curve(steel,t=>face(0,1.06+20.91*t,1.12),.21,10);
    if(id!==1)for(const s of [-1,1]){
      p.pocket(c,s*8.46,14,d-.73,10.96,10.9,4.33);
      p.pocket(id===9?0x5e367e:0x385242,s*8.46,17,d+.51,11.61,4.47,3.5);
      studAt(s*8.63,15.73,.73,3.35);
    }
  }
  if(id===3){
    p.cloth(navy,4,7,(f,i)=>face((f*2-1)*[.3,2.96,2.67,2.23,1.94,1.66,1.73][i],2.91+4.19*i,2.01+.36*cos(f*TAU)),false);
    p.ball(navy,...face(0,27.09,2.18),2.5,2.77,1.87);
  }
  if([2,4,7,13].includes(id))bow(p,id===2?white:id===7?red:navy,28.28,d+1.31,id===2?5.16:11.15);
  if(id===2){
    for(let j=0;j<3;j++)studAt(0,3.81+4.15*j,.74,1.33);
    p.panel(rose,face(9,16,2),face(8.71,21.76,2.4),face(11.3,19.53,2.6),face(14,21.14,2),face(13.8,16.5,2));
  }
  if(id===5){
    p.cut(ivory,[[24.75,8.54,9.15,2.7,.67,1.46],[26.67,11.55,10.41,1.44,1,1.84],
      [28.42,10.54,10.71,1.47,.78,-1.42],[30.53,11.27,10.38,1.83,1.08,-2.85],[33,10.08,9.87,1,.91,-2.63],
      [34.92,9.73,8.43,0,1.02,1.14],[37.33,7.31,7.35,0,.91,1.66]],.56,24);
    for(const s of [-1,1]){
      const end=s===1?66:47;
      const scarf=(f,t)=>[4+6.2*s+3.47*sin(PI*t)+1.77*t+(f-.5)*(6.42+4.46*t),29-end*t+1.62*(f-.5),
        11.58+5.16*t+1.24*sin(PI*t*2)+.78*sin(TAU*f*1.43),.94+.12*cos(TAU*f*1.43)];
      p.cloth(ivory,8,11,(f,i)=>scarf(f,1-i/10));
      for(const x of [0,1])p.curve(metal,t=>scarf(x,t),.29,10);
      for(let i=0;i<=8;i++){
        const q=scarf(i/8,1);
        p.pipe(metal,q,[q[0]+.26,q[1]-3.21,q[2]+.15],.35,.09,4);
      }
    }
  }
  if(id===1||id===10&&star===3){
    for(const s of [-1,1])p.curve(id===1?ink:gold,t=>face(s*(8.54-8.54*t),31-18*t,1.66+1.11*t),.47);
    if(id===1){
      p.pipe(metal,[0,14,d+2.75],[0,8.75,d+3],1.24,1.69);
      p.ball(metal,0,12,d+3,2.11);
      if(star===3)p.pipe(gold,[0,9.5,d+2],[0,9.5,d+4],3.74,3.74,12);
    }else for(const s of [-1,1])p.pipe(gold,[0,11,d+3],[0,11+3*s,d+3],.5,2.25);
  }
  if(id===0&&star>=2||id===10||id===12){
    for(const s of id===10?[1]:[-1,1]){
      const strap=(f,t,h=0)=>{
        const x=(id===10?-12.47+25.11*t:s*(11.13+2.99*t))+(f-.5)*3.28;
        return face(x,1.34+30.1*t,2.94+h);
      };
      p.cloth(hide,3,13,(f,i)=>strap(f,i/12));
      for(const a of [0,1])p.curve(leather,t=>strap(a,t,.16),.24,12);
      const point=strap(.5,.68,.57);
      clasp(p,metal,...point,4.11,3.56);
      p.seam(hide,[strap(.5,1),[s*14,33.54,.22],[s*13,30.73,-9.13],[s*10.61,6.25,-12]],1.37,6);
    }
  }
  if(id===14){
    const glow=0x5eeaff;
    for(const s of [-1,1]){
      const lines=[[7.76,2],[8.33,9],[9.46,16],[11.56,21],[15,27]];
      p.seam(0x103068,lines.map(([x,y])=>face(s*x,y,1.42)),1.18);
      p.seam(glow,lines.map(([x,y])=>face(s*x,y,2.42)),.62);
      p.seam(trim||gold,[face(s*5,18,1.92),face(s*9,22,2.12),face(s*11,28,2.32)],.42);
    }
    gem(p,trim||gold,glow,...face(11,23,2.34),2.66);
    for(let y=4.42;y<22;y+=4.77)stud(p,trim||gold,...face(0,y,1.52),.73);
  }
  if(id===15){
    // Layered cravat under a sapphire pin, with gold compass arcs.
    for(let j=0;j<3;j++)p.cloth(white,10,7,(u,i)=>{
      const v=1-i/6,x=(2*u-1)*(2.27+v*(3.13-.66*j)),y=30-v*(15-3.83*j)+v*1.11*cos(2*TAU*u);
      return [...face(x,y,1.48+j*.93+v*.85+.53*cos(3*TAU*u)),.88+.17*cos(3*TAU*u)];
    });
    gem(p,metal,0x158cdf,...face(0,30,4.18),2.58);
    for(const s of [-1,1]){
      p.curve(metal,t=>face(s*(5.8+11.4*t),7+14*t*t,1.99),.32,13);
      for(let i=0;i<4;i++){
        const t=i/4+.13,x=s*(5.8+11.4*t),y=7+14*t*t;
        p.pipe(metal,face(x,y,2),face(x-s*1.3,y+1,2),.26,.13);
      }
    }
    for(let y=4.6;y<14;y+=4.2)studAt(0,y,.91);
  }
  if(id===16){
    bow(p,0xc3a2ff,26.74,15.98,14.77);
    gem(p,metal,0x7854c4,0,26.74,19.43,2.02);
    for(const s of [-1,1]){
      for(let j=0;j<2;j++)studAt(s*(5.57+j*.83),5.52+j*5.31,.92,1.82);
      p.curve(0xb4acf8,t=>face(s*(10.91+4.1*t),4.39+22*t,.94),.32);
    }
  }
  if(id===17){
    for(let y=4.6;y<22;y+=4.2)studAt(0,y,.73);
    for(const s of [-1,1]){
      p.curve(trim||brass,t=>face(s*(10.5+3*t),2.2+t*23.5,2.06),.38);
      daub(p,s<0?0xffc62a:0xe83257,...face(s*13.22,18.8,2.58),1.2);
    }
    const scarlet=0xd61d20;
    p.cut(scarlet,[[24.5,8.92,10.21,4.8,.76,1.2],[27,10.74,11.63,3.6,1,1.36],
      [29,10.74,10.64,3.6,.76,-1.78],[31.3,10.33,9.99,2.94,1.04,-.54],
      [34.8,8.24,8.43,.45,.86,1.06],[36.5,7.47,7.59,0,1,-.89]],.58);
    for(const s of [-1,1])p.cloth(scarlet,5,8,(u,i)=>{
      const t=1-i/7;
      return [-3.8+s*(t*5.53+1.3)+5.18*(u-.5),27-t*(14.92+s*3.1)+3.17*t*(u-.5),
        16.19+1.45*sin(PI*t)+.77*cos(TAU*u),.87+.2*cos(TAU*u)];
    });
    p.ball(red,-3.71,26.13,15.88,3.79,3.83,2.75);
  }
  if(id===18){
    bow(p,0x941532,26.65,16.12,13.94);
    gem(p,metal,0xfab539,0,26.65,19.55,2.61);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)studAt(s*(8.34+j*.92),4.55+j*4.71,.88,1.86);
      p.seam(metal,[[s*6,31],[s*9.77,28],[s*12.17,25.66],[s*7.59,24.38],[s*10.97,23.46],
        [s*7.31,17.85],[s*5.68,14.2]].map(([x,y])=>face(x,y,1.84)),.34);
    }
    for(let j=0;j<2;j++)p.curve(metal,t=>face(7.12+7.49*t,15.24+t*4.34-(4.44-j*1.74)*sin(t*PI),2.38),.21);
  }
  if(id>=14&&trim){
    if(star===2)for(const y of [4.71,9.56,14.41]){
      const w=id===16?3.43:4.86;
      p.curve(trim,t=>face((2*t-1)*w,y+.48*sin(PI*t),2.49),.41,6);
      for(const s of [-1,1])gem(p,trim,0x917cc4,...face(s*w,y,2.68),.91);
    }
    // The shoulder brooch anchors the mantle and clasp tassel.
    const [x,y,z]=face(-13,24,3.67);
    gem(p,trim,id<16?0x298be0:id===17?0x10cfb9:0x8a4cbd,x,y,z,2.86);
    p.pipe(trim,[x,y-2,z],[x,y-7,z+.7],.35,.44);
    p.pipe(trim,[x,y-7,z+.7],[x,y-11,z+.88],.46,1.37);
  }
  if(star===3)corsage(p,...face(id===12?-12.41:12.07,22.47,id===11||id===12?6:4.42));
}
export function dress(rig,id,star=1){
  const trim=star===3?gold:star===2?silver:null;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.53,side:THREE.DoubleSide});
  material.name='T'+String(id+1).padStart(2,'0')+'_M_Cloth';
  for(const s of [-1,1]){
    legs(rig,id,s,trim,material);
    arms(rig,id,s,star,trim,material);
  }
  const hips=new Pattern(),chest=new Pattern();
  waist(hips,id,star,trim);
  jacket(chest,id,star,trim);
  hips.finish(rig.hips,material);
  for(let i=0;i<chest.positions.length;i+=3){
    const a=chest.positions,y=a[i+1];
    const lift=min(1,max(0,(y-.2)/.117),max(0,(.445-y)/.068));
    a[i+1]+=lift*(.0165+.0094*max(0,1-abs(a[i])/.141));
  }
  chest.finish(rig.chest,material);
  drape(rig,id,star,trim,material);
}
