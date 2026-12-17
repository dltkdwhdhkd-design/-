// Procedural, articulated classroom equipment. Dimensions are in metres.
// Y is the long axis, local Z faces the viewer or follows the hand's aim.
import * as T from './three.js';

const {PI:P,cos:C,sin:S,sqrt,abs,pow}=Math, F=P*2, signs=[-1,1];
const vec=([x=0,y=0,z=0])=>new T.Vector3(x,y,z), UP=vec([0,1]);
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));
const metal=0,lit=1,haze=2,satin=3,glass=4;
const tint=(c,kind)=>c+kind*0x1000000;
const light=c=>tint(c,lit),mist=c=>tint(c,haze),silk=c=>tint(c,satin),clear=c=>tint(c,glass);
const gold=0xffbd42,brass=0xab5a16,cream=0xffe7a0,silver=0xc5c4d2,nickel=0x64586b,
 gun=0x332a3c,black=silk(0x261e2d),white=light(0xfffbef),yellow=light(0xffdb5a),
 rose=light(0xff449b),lavender=light(0xb674ff),blue=light(0x38baff),aqua=light(0x87faff),
 ruby=light(0xef2356),paper=silk(0xffefd5),leather=silk(0x693724);

function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
function put(p,c,geom,x=0,y=0,z=0){
  const transform=group(p,x,y,z);transform.geom=geom;transform.color=c;return transform;
}
function box(p,c,x,y,z,w,h,d){return put(p,c,new T.BoxGeometry(w,h,d),x,y,z)}
function orb(p,c,x,y,z,w,h=w,d=w,n=12){
  const o=put(p,c,new T.SphereGeometry(1,n,Math.max(4,Math.floor(n*.6))),x,y,z);
  o.scale.set(w,h,d);return o;
}
function jewel(p,c,x,y,z,r,h=r,d=r){
  const g=put(p,c,new T.OctahedronGeometry(1),x,y,z);g.scale.set(r,h,d);return g;
}
function bar(p,c,x,y,z,r,h,r2=r,n=16,open=false){
  return put(p,c,new T.CylinderGeometry(r2,r,h,n,1,open),x,y,z);
}
function disc(p,c,x,y,z,r,h,n=20){
  const b=bar(p,c,x,y,z,r,h,r,n);b.rotation.x=P/2;return b;
}
function ring(p,c,x,y,z,r,t=.004,n=28,arc=F){
  return put(p,c,new T.TorusGeometry(r,t,5,n,arc),x,y,z);
}
function band(p,c,y,r,t=.005,n=20){const g=ring(p,c,0,y,0,r,t,n);g.rotation.x=P/2;return g}
function link(p,c,a,b,r,r2=r,n=6){
  const u=vec(a),v=vec(b),m=u.clone().lerp(v,.5);
  const g=bar(p,c,m.x,m.y,m.z,r,u.distanceTo(v),r2,n,true);
  g.quaternion.setFromUnitVectors(UP,v.sub(u).normalize());return g;
}
// A swept section with a custom colour per profile ring.
function lathe(p,c,points,n=20){
  const g=new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n);
  if(points.some(v=>v[2]!==undefined))g.palette=points.map(v=>v[2]??c);
  return put(p,c,g);
}
function line(p,c,points,r=.004,n=12,k=4){
  const path=new T.CatmullRomCurve3(points.map(vec));
  return put(p,c,new T.TubeGeometry(path,n,r,k));
}
function streak(p,c,points,r=.004,n=14){
  line(p,light(c),points,r,n);line(p,mist(c),points,r*3.1,n);
}
function poly(p,c,pts,d=.008,z=0,bevel=0,hole=null){
  const path=a=>a.map(([x,y])=>new T.Vector2(x,y));
  const sh=new T.Shape(path(pts));sh.closePath();
  if(hole)sh.holes.push(new T.Path(path(hole)));
  const g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
  return put(p,c,g,0,0,z-d/2);
}
function plate(p,c,w,h,d,b,x=0,y=0,z=0,bevel=.002){
  const u=w/2,v=h/2;
  const g=poly(p,c,[[-u+b,-v],[u-b,-v],[u,-v+b],[u,v-b],[u-b,v],[-u+b,v],[-u,v-b],[-u,-v+b]],d,z,bevel);
  g.position.x=x;g.position.y=y;return g;
}
function outline(p,c,pts,z=0,width=.003){
  for(let i=0;i<pts.length;i++)link(p,c,[...pts[i],z],[...pts[(i+1)%pts.length],z],width,width,4);
}
// A continuous sheet in space, used for the spiral staves and trails.
function strip(p,c,a,b){
  const g=new T.BufferGeometry(),xyz=[],ix=[];
  for(let i=0;i<a.length;i++){
    xyz.push(...a[i],...b[i]);const j=2*i;
    if(i)ix.push(j-2,j-1,j,j,j-1,j+1);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(ix);g.computeVertexNormals();
  return put(p,c,g);
}
function flare(p,x,y,z,r=.03,color=yellow){
  const t=group(p,x,y,z);
  jewel(t,color,0,0,0,r*.12,r,r*.12);jewel(t,white,0,0,0,r*.7,r*.085,r*.085);
  orb(t,mist(color%0x1000000),0,0,0,r*.35,r*.43,r*.35,6);
}
function star(p,x,y,z,r,c=gold,t=4){
  const g=group(p,x,y,z);
  for(let i=0;i<t;i++){
    const a=P*i/t,v=i%2?.58:1;
    jewel(g,c,0,0,0,.14*r,v*r,.108*r).rotation.z=a;
  }
  disc(g,brass,0,0,r*.048,.2*r,r*.16,10);
  orb(g,white,0,0,r*.15,.112*r,.112*r,.078*r,8);
}
function finial(p,c,y,r){
  const g=group(p,0,y,0);g.scale.setScalar(r);
  lathe(g,c,[[.72,-.83],[1,-.68],[.96,-.41],[.86,-.32],[.86,.42],[1,.52],[1,.72],[.74,.84]],16);
  for(const s of signs)band(g,c===gold?cream:silver,.53*s,1,.067,16);
  for(let j=0;j<8;j++){
    const t=group(g);t.rotation.y=j*P/4;
    jewel(t,c===gold?brass:gun,0,.02,.876,.201,.342,.068);
  }
}
function coil(p,c,y0,y1,r,w,count=5){
  const path=series(9*count+1,u=>[r*S(u*F*count),y0+u*(y1-y0),r*C(u*F*count)]);
  line(p,c,path,w,10*count,5);
}
function scroll(p,c,x,y,z,sx,sy){
  const pts=[[-.02,-.01],[.12,.15],[.58,.43],[.78,.76],[.59,.98],[.27,.86],[.29,.61],[.46,.57],[.53,.68]];
  line(p,c,pts.map(([u,v])=>[x+u*sx,y+v*sy,z]),Math.min(abs(sx),abs(sy))*.054,12);
}
function halo(p,c,r,tilt=.3,depth=.34,n=48){
  const g=group(p);g.rotation.z=tilt;g.rotation.x=P/2-depth;
  ring(g,light(c),0,0,0,r,.006,n);ring(g,mist(c),0,0,0,r,.017,n);
  ring(g,white,0,0,0,r+.009,.002,n);return g;
}

// Batch per moving attachment, preserving the rig and named animation pivots.
// Reflective streaks on metal are painted into the vertex colours so the
// glTF and WebGL versions share their highlights without an environment map.
function finish(parts){
  const materials=[],colors=new Map();
  function material(k){
    if(!materials[k]){
      const opt={side:T.DoubleSide,vertexColors:true};
      if(k===haze||k===glass)Object.assign(opt,{transparent:true,depthWrite:false,opacity:k===haze?.21:.51});
      materials[k]=k===satin||k===metal?
        new T.MeshStandardMaterial({...opt,metalness:k===metal?.25:.02,roughness:k===metal?.24:.61}):
        new T.MeshBasicMaterial(opt);
    }
    return materials[k];
  }
  const M=new T.Matrix4(),N=new T.Matrix3(),v=new T.Vector3(),u=new T.Vector3(),base=new T.Matrix4();
  for(const part of parts){
    const buckets=[];
    part.updateWorldMatrix(true,true);base.copy(part.matrixWorld).invert();
    function join(o){
      if(o!==part&&parts.has(o))return;
      if(o.geom){
        const g=o.geom,kind=Math.floor(o.color/0x1000000);
        const {xyz,nor,rgb,idx}=buckets[kind]??={xyz:[],nor:[],rgb:[],idx:[]};
        const pos=g.attributes.position,normal=g.attributes.normal,offset=xyz.length/3;
        M.multiplyMatrices(base,o.matrixWorld);N.getNormalMatrix(M);
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(M);
          u.fromBufferAttribute(normal,i).applyNormalMatrix(N);
          const key=(g.palette?g.palette[i%g.palette.length]:o.color)%0x1000000;
          if(!colors.has(key))colors.set(key,new T.Color(key));
          const col=colors.get(key);
          let f=1,t=0;
          if(kind===metal){
            const a=u.x*.83+u.y*.35-u.z*.16;
            const stripe=pow(Math.max(0,1-abs(a+.51)*4.8),2)+pow(Math.max(0,1-abs(a-.54)*6),2);
            f=.66+stripe*.82+.36*Math.max(0,u.y+.4*u.z)+.12*S(12*a);
            t=stripe*.39;
          }
          xyz.push(v.x,v.y,v.z);nor.push(u.x,u.y,u.z);rgb.push(Math.min(1,col.r*f+t),Math.min(1,col.g*f+t),Math.min(1,col.b*f+t*.97));
        }
        const ix=g.index?.array;
        for(let j=0;j<(ix?ix.length:pos.count);j++)idx.push(offset+(ix?ix[j]:j));
      }
      for(const child of o.children)join(child);
    }
    join(part);
    for(const child of [...part.children])if(!parts.has(child))part.remove(child);
    buckets.forEach(({xyz,nor,rgb,idx},k)=>{
      const geom=new T.BufferGeometry();geom.setIndex(idx);
      for(const [name,a] of [['position',xyz],['normal',nor],['color',rgb]])geom.setAttribute(name,new T.Float32BufferAttribute(a,3));
      const mesh=new T.Mesh(geom,material(k));mesh.name=part.name+'_'+k;
      part.add(mesh);
    });
  }
}

export function props(rig,id,tier=1){
  const parts=new Set(),up=tier>=2,high=tier===3;
  const attach=(parent,name,...pos)=>{
    const g=group(parent||rig.root,...pos);g.name=name;parts.add(g);return g;
  };
  const trim=high?gold:silver,edge=high?cream:0xf7f6ff,shadow=high?brass:nickel;
  const a=attach(rig.gearR,'tool_R'),b=attach(rig.gearL,'tool_L');
  const fx=attach(rig.root,'orbit');
  switch(id){
    case 0:{ // Silver soup ladle and hammered pot
      lathe(a,trim,[[.022,-.203],[.026,-.176],[.025,.084],[.019,.11],[.018,.471],[.023,.509]],20);
      for(const y of [-.192,-.158,.069,.091,.489])band(a,edge,y,.024,.004);
      ring(a,trim,0,-.226,0,.028,.009,20);
      if(up)for(let j=0;j<3;j++)finial(a,trim,.147+j*.102,.026);
      const bowl=group(a,0,.667,0);
      bowl.quaternion.setFromUnitVectors(UP,vec([-.943,.047,.336]).normalize());
      link(a,trim,[0,.479,0],[.069,.601,-.027],.021,.029,10);
      lathe(bowl,trim,[[0,-.116],[.055,-.109],[.101,-.088],[.136,-.061],[.151,-.021],[.152,0,edge],[.147,.004],[.142,-.004],[.136,-.05],[.092,-.081],[.032,-.103],[0,-.104]],32);
      band(bowl,edge,0,.15,.005,32);
      if(up)for(let j=0;j<10;j++){
        const fil=group(bowl);fil.rotation.y=j*P/5;
        scroll(fil,edge,-.021,-.063,.144,.05,.045);
      }
      bar(bowl,light(0xffac19),0,-.021,0,.143,.008,.143,32);
      band(bowl,yellow,-.018,.136,.005);
      for(let i=0;i<23;i++){
        const r=.118*sqrt(i/23),x=r*S(i*2.4),z=r*C(i*2.4);
        orb(bowl,[yellow,white,silk(0x2e9362),light(0xff7318)][i%4],x,-.015,z,.011,.005,.008,6);
      }
      if(high){
        for(let i=-1;i<=1;i++){
          const x=.101*i,y=.159-.067*abs(i);
          orb(bowl,0xff9215,x,y,0,.035);orb(bowl,mist(0xffba1f),x,y,0,.046);flare(bowl,x-.011,y+.018,.023,.021);
        }
        halo(bowl,0xffc838,.188,.22,.15);
        streak(a,0xffde4f,[[.035,-.093,0],[.083,-.039,.088],[.07,.115,.08],[.017,.115,-.045],[-.008,.028,-.011]],.003);
      }else if(up){
        const pot=attach(rig.chest,'stockpot',.172,.128,-.223);pot.rotation.z=-.16;
        lathe(pot,gun,[[0,-.102],[.123,-.096],[.137,-.08],[.156,.078],[.145,.099],[.08,.122],[.03,.123],[0,.125]],20);
        for(const y of [-.084,.078,.094])band(pot,silver,y,y<0?.137:.151,.006);
        orb(pot,nickel,0,.135,0,.04,.017,.03);
        for(const s of signs)ring(pot,nickel,.156*s,.034,0,.036,.009,14);
      }
      break;
    }
    case 1:{ // Orange enamel racket, crossed strings, trailing sparks
      const orange=0xff6f13,frame=up?trim:orange;
      bar(a,black,0,-.043,0,.023,.216,.022);
      coil(a,silk(0x4a3541),-.144,.039,.023,.003,9);
      for(const y of [-.155,.061])bar(a,up?trim:gun,0,y,0,.028,.02);
      lathe(a,frame,[[.014,.06],[.019,.098],[.015,.332],[.022,.39],[.016,.43]],14);
      for(const s of signs){
        line(a,frame,[[0,.307,0],[.024*s,.395,0],[.082*s,.493,0],[.117*s,.545,0]],.013,12,6);
        link(a,edge,[s*.008,.075,.012],[s*.011,.357,.012],.002);
      }
      const rim=group(a,0,.664,0);rim.rotation.x=-.22;rim.rotation.y=.275;
      for(const [c,r,t,z] of [[frame,.137,.014,0],[high?brass:gun,.141,.004,.009],[high?cream:silver,.127,.003,.009],[frame,.137,.005,-.012]]){
        ring(rim,c,0,0,z,r,t,44).scale.y=1.33;
      }
      const thread=up?light(0xffaf45):silk(0xfff2e6);
      for(let j=-9;j<=9;j++){
        const x=j*.0134,y=.17*sqrt(1-(x/.13)**2);
        link(rim,thread,[x,-y,0],[x,y,0],.00145,.00145,4);
      }
      for(let j=-12;j<=12;j++){
        const y=j*.0135,x=.131*sqrt(1-(y/.17)**2);
        link(rim,j%3===0&&up?yellow:thread,[-x,y,.002],[x,y,.002],.0015,.0015,4);
      }
      if(up)orb(rim,mist(0xff7218),0,0,0,.129,.174,.007,18);
      if(high)for(let i=0;i<8;i++){
        const a=i*P/4;
        const trail=series(12,u=>{
          const r=.152+.034*S(u*P)+.015*S(8*u+i);
          return [r*C(a+u),1.26*r*S(a+u)-.065*u*u,.009+S(7*u)*.02];
        });
        streak(rim,i%2?0xff6816:0xffba24,trail,.005);
        strip(rim,clear(0xff4a0d),trail,trail.map(([x,y,z],j)=>[x*(1-.127*S(j*P/11)),y*(1-.094*S(j*P/11)),z]));
        if(i%2)flare(rim,...trail[3],.029);
      }
      break;
    }
    case 2:{ // Conductor, five continuous staff lines weaving around the body
      lathe(a,high?gold:0xbb2369,[[.009,-.048],[.016,-.019],[.013,.054],[.007,.08],[.002,.327]],12);
      band(a,edge,.069,.012,.004);link(a,rose,[0,.063,.007],[0,.318,.002],.004,.0016);
      if(high){orb(a,mist(0xff29a0),0,.187,0,.02,.125,.02);flare(a,0,.183,.021,.051)}
      const points=[
        [-.317,1.254,-.14],[-.54,1.136,-.046],[-.583,1.018,.174],[-.451,.971,.276],
        [-.201,1.044,.332],[.134,1.119,.355],[.412,1.257,.308],[.535,1.399,.155],
        [.514,1.483,-.044],[.346,1.507,-.166],[.174,1.478,-.138],[.072,1.402,-.055]
      ];
      const path=new T.CatmullRomCurve3((up?points:points.slice(5)).map(vec));
      const flow=(u,j)=>{
        const q=path.getPointAt(u),s=.018*(.94+.23*S(u*F))*Math.min(1,18*u,14*(1-u));
        return [q.x+.47*j*s*S(7*u),q.y+j*s,q.z+.41*C(9*u)*j*s];
      };
      const N=up?59:39;
      for(const j of [-2,-1,0,1,2])line(fx,j%2===0?light(0xffa3d2):light(0xffc7e3),series(N,u=>flow(u,j)),.0021,N);
      for(const j of [2.35,2.64,3.28])strip(fx,j<2.5?clear(0xff198a):mist(0xff1d8b),series(N,u=>flow(u,-j)),series(N,u=>flow(u,j)));
      for(let i=0;i<(up?13:6);i++){
        const u=(i+.57)/(up?13:6),p=flow(u,((i*5)%3)-1.5);
        const note=group(fx,...p);note.rotation.z=.25*S(7*u)-.16;
        if(!high)note.scale.setScalar(.8);
        const pair=i%3===1;
        for(const x of pair?[0,.057]:[0]){
          orb(note,white,x,0,0,.019,.012,.007,8).rotation.z=.45;
          orb(note,mist(0xff90f7),x,0,0,.03,.022,.012,8);
          box(note,white,x+.015,.039,0,.004,.079,.004);
        }
        if(pair)box(note,white,.044,.076,0,.061,.011,.005);
        else line(note,white,[[.014,.078,0],[.031,.066,0],[.044,.05,0],[.042,.037,0]],.003);
        if(i%4===3)flare(note,-.024,.046,.008,.024,rose);
      }
      break;
    }
    case 3:{ // Triangular acrylic set squares and rotating celestial sphere
      function ruler(g,s,len,w){
        const verts=[[0,s*.04],[w,s*(.043+len*.446)],[0,s*len]];
        const inner=f=>verts.map(([x,y])=>[w/3+(x-w/3)*f,s*.454*len+(y-s*.454*len)*f]);
        poly(g,0x1550d1,verts,.018,0,.004,inner(.5));
        poly(g,blue,inner(.926),.029,0,0,inner(.56));
        outline(g,up?edge:aqua,verts,.013,.004);
        outline(g,high?gold:0xa9edff,inner(.53),.016,.004);
        outline(g,high?gold:aqua,inner(.69),.016,.002);
        for(let i=0;i<(len-.11)/.019;i++)
          box(g,i%5?white:edge,.011,s*(.078+.019*i),.018,i%5?.014:.024,.0025,.002);
        if(high){
          for(const [x,y] of verts){jewel(g,gold,x,y,.012,.015,.031,.01);jewel(g,aqua,x,y,.021,.007,.016,.006)}
          for(const h of signs)scroll(g,gold,.029,s*(.42*len+.031*h),.02,.04,h*.077);
        }
      }
      ruler(a,1,.473,.205);ruler(a,-1,.702,.204);
      bar(a,gun,0,0,0,.02,.13);for(const s of signs)band(a,trim,.07*s,.023,.005);
      rig.string=attach(a,'bowstring');
      for(const y of [.47,-.70])link(rig.string,light(0xbefaff),[0,y,0],[-.41,0,0],.0036);
      const arrow=rig.arrow=attach(a,'power_arrow');
      rig.joints.push(arrow);
      link(arrow,aqua,[-.5,0,0],[.21,0,0],.012);
      for(const side of signs){
        link(arrow,white,[.21,0,0],[.106,side*.053,0],.012);
        link(arrow,blue,[-.47,0,0],[-.4,side*.026,0],.011);
      }
      arrow.scale.setScalar(.0001);
      rig.string.scale.x=.18;
      if(up&&!high){
        const m=group(fx,-.505,1.26,.061);m.scale.setScalar(.293);m.rotation.z=-.37;ruler(m,1,.473,.205);
        const globe=group(fx,.47,1.126,-.097);
        orb(globe,0x1753d5,0,0,0,.104,.104,.104,18);
        for(let i=0;i<5;i++){const q=ring(globe,i%2?aqua:blue,0,0,0,.104,.002,24);q.rotation.set(.31,P*i/5,.5)}
        halo(globe,0x398afb,.145,.33);flare(globe,-.031,.039,.101,.056,aqua);
        streak(fx,0x236dff,[[.47,1.127,-.12],[.39,.981,-.082],[.31,.946,-.04],[.216,.96,-.027]]);
      }
      if(high)for(const s of signs){
        const zig=[[0,s*.03,-.052],[-.069,s*.15,.018],[-.111,s*.201,.061],[-.062,s*.279,.099],[.083,s*.333,.081],[.12,s*.381,-.041]];
        if(s<0)for(const p of zig)p[1]*=1.48;
        streak(a,0x59d8ff,zig,.006,21);
        line(a,blue,zig.map(([x,y,z])=>[x*1.08,y*1.05,z]),.002);
      }
      break;
    }
    case 4:{ // Full-length compass with two separately articulated legs
      lathe(a,gun,[[.02,-.141],[.024,-.081],[.025,.104],[.019,.124],[0,.126]],14);
      for(let j=0;j<6;j++)band(a,j%2?shadow:trim,.065+.009*j,.025,.003);
      band(a,edge,-.062,.024,.005);
      const hinge=attach(a,'drawing_pivot',0,-.14,0);hinge.rotation.z=.172;
      const arm=rig.compass=attach(hinge,'compass');arm.rotation.z=-.335;
      for(const [g,s] of [[arm,-1],[hinge,1]]){
        const z=.014*s;
        const frame=[[-.035,-.025],[.027,-.025],[.022,-.351],[.019,-.933],[0,-1.016],[-.021,-.933],[-.028,-.353]];
        poly(g,trim,frame,.028,z,.005);outline(g,edge,frame,z+.021,.003);
        for(const side of signs)link(g,shadow,[.023*side,-.091,z+.021],[.014*side,-.935,z+.021],.003,.002);
        link(g,edge,[0,-.07,z+.022],[0,-.948,z+.022],.006,.003);
        bar(g,0x11377c,0,-1.061,z,.001,.145,.019,8);
        jewel(g,blue,0,-1.039,z+.01,.013,.094,.006);link(g,white,[0,-1.113,z+.015],[0,-.999,z+.021],.001,.003);
        for(const y of [-.345,-.801]){
          link(g,shadow,[-.039,y,z],[.044,y,z],.017);
          orb(g,gold,.032*s,y,z,.018,.031,.025,10);
          ring(g,gold,.03*s,y,z+.017,.017,.003,12);
        }
        if(up)for(let j=0;j<4;j++){
          const t=-.204-.223*j;
          jewel(g,trim,0,t,z+.018,.036,.065,.014);
          jewel(g,shadow,0,t,z+.032,.022,.046,.005);
          jewel(g,edge,0,t,z+.038,.017,.035,.006);
          scroll(g,trim,.012,t+.043,z+.026,-.031,.055);
        }
      }
      link(a,trim,[-.075,-.482,0],[.074,-.482,0],.011,.011,10);
      for(let j=-3;j<=3;j++)link(a,j===0?edge:shadow,[j*.006,-.482,0],[j*.006+.003,-.482,0],.024-abs(j)*.003);
      disc(a,shadow,0,-.14,0,.089,.086,32);
      if(up)for(let i=0;i<16;i++){
        const t=F*i/16;
        box(a,trim,.09*C(t),-.14+.09*S(t),0,.031,.021,.068).rotation.z=t;
      }
      for(const s of signs){
        ring(a,trim,0,-.14,s*.044,.074,.017);ring(a,edge,0,-.14,s*.052,.054,.005);
        orb(a,0x1355c3,0,-.14,.052*s,.045,.045,.025);
        jewel(a,blue,0,-.14,.072*s,.025,.035,.012);
        flare(a,-.01,-.121,.079*s,.026,aqua);
      }
      if(up){
        const dial=group(fx,0,1.436,-.182);
        const arc=(r,n=33)=>series(n,u=>[r*C(P*u),r*S(P*u),0]);
        strip(dial,mist(high?0xffbd42:0x628cff),arc(.302),arc(.065));
        for(const r of [.192,.265,.301])ring(dial,high?yellow:blue,0,0,0,r,.004,40,P);
        for(let j=0;j<=48;j++){
          const t=P*j/48,r=j%4===0?.092:.281;
          link(dial,j%4===0?edge:trim,[r*C(t),r*S(t),0],[.3*C(t),.3*S(t),0],.002);
          if(j%8===1)flare(dial,.305*C(t),.305*S(t),.002,.023,high?yellow:aqua);
        }
      }
      if(high)for(const s of signs){
        streak(a,0xffda63,series(27,u=>[s*(.117+.056*S(u*F*1.3)),.068-.681*u,.094*C(u*F*1.3)]),.003);
      }
      break;
    }
    case 5:{ // Magistrate's gavel and a convex world atlas
      const wood=high?gold:0x844026;
      lathe(a,wood,[[.015,-.137],[.019,-.121],[.013,-.102],[.013,.073],[.018,.087],[.012,.155]],14);
      for(const y of [-.121,.08,.105])band(a,gold,y,.018,.003);
      const top=group(a,0,.151,0);top.rotation.z=P*.5;
      bar(top,wood,0,0,0,.046,.154);
      for(const s of signs){
        bar(top,up?trim:wood,0,.07*s,0,.051,.029);
        for(const y of [.028,.05,.083])band(top,up?trim:gold,y*s,.049,.005);
      }
      bar(top,gold,0,0,0,.048,.05);
      star(top,0,0,.051,.023,cream);
      if(high)streak(top,0xffd872,[[-.038,.064,-.054],[-.119,.103,0],[-.135,.055,.055],[-.117,.036,.049]],.002);
      const map=group(b,0,0,.088),r=.23;
      disc(map,gun,0,0,-.024,r,.057,36);
      orb(map,0x193976,0,0,0,r,r,.102,32);
      ring(map,gold,0,0,.003,r,.014,40);
      ring(map,up?trim:brass,0,0,.035,.22,.005,40);
      const surface=(x,y)=>.105*sqrt(Math.max(0,1-(x*x+y*y)/r/r));
      const land=(xy)=>{
        const v=xy.map(([x,y])=>new T.Vector2(x*r,y*r)),ts=T.ShapeUtils.triangulateShape(v,[]),xyz=[];
        const mid=(a,b)=>a.clone().lerp(b,.5);
        const triangle=(a,b,c,n)=>{
          if(n){
            const d=mid(a,b),e=mid(b,c),f=mid(c,a);
            triangle(a,d,f,n-1);triangle(d,b,e,n-1);triangle(e,c,f,n-1);triangle(f,d,e,n-1);
          }else for(const {x,y} of [a,b,c])xyz.push(x,y,surface(x,y)+.002);
        };
        for(const ids of ts)triangle(...ids.map(i=>v[i]),2);
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();put(map,gold,g);
      };
      land([[-.72,.53],[-.45,.826],[-.311,.727],[-.05,.86],[.284,.697],[.196,.587],[.364,.53],[.195,.378],[.029,.313],[-.089,.174],[.074,.072],[-.026,.031],[-.204,.135],[-.376,.326],[-.416,.474],[-.59,.565]]);
      land([[.008,.065],[.15,.03],[.315,-.094],[.445,-.131],[.439,-.251],[.356,-.338],[.296,-.459],[.15,-.602],[.094,-.849],[.023,-.583],[.036,-.414],[-.129,-.229],[-.111,-.095]]);
      land([[.37,.67],[.398,.756],[.604,.577],[.371,.345],[.309,.426]]);
      land([[.741,.32],[.858,.231],[.887,.076],[.796,.11],[.693,.071],[.64,.202]]);
      for(let i=-3;i<=3;i++){
        const path=series(23,u=>{const t=(u-.5)*P*.96,x=.061*i*C(t),y=.224*S(t);return[x,y,surface(x,y)+.004]});
        line(map,0xe2ae50,path,.00155,23);
        line(map,0xe2ae50,path.map(([x,y,z])=>[y,x*.898,z]),.00155,23);
      }
      for(let j=0;j<28;j++){
        const t=F*j/28;
        orb(map,j%4?cream:shadow,r*C(t),r*S(t),.016,.005,.005,.004,6);
      }
      const orbit=group(map);orbit.rotation.z=up?.33:-.124;
      if(up)halo(orbit,0xffce65,.319,0,.32);else ring(orbit,gold,0,0,0,.235,.009).rotation.x=1.06;
      if(high){
        halo(map,0xffb82b,.282,-.452,.365);
        for(const t of [.12,1.17,3.6,5.48]){
          const x=.278*C(t),y=.267*S(t);
          orb(map,gold,x,y,.018,.025);flare(map,x,y,.044,.035);
        }
      }
      const x=high?-.222:.11,y=high?-.06:-.026,z=surface(x,y)+.022;
      ring(map,gold,x,y,z,.043,.006);star(map,x,y,z+.007,.087,up?cream:gold);
      if(up)flare(map,x,y,z+.024,.036);
      break;
    }
    case 6:{ // Lacquered brush. Graduated tufts become a vermilion flourish.
      const red=light(0xc41326),fitting=up?trim:gold;
      lathe(a,0x32212c,[[.023,-.315],[.026,-.293],[.021,.052],[.023,.227],[.033,.262],[.047,.315]],18);
      for(const y of [-.29,-.239,.118,.242])band(a,fitting,y,.026,.006);
      finial(a,fitting,-.286,.036);
      const ferrule=group(a,0,.294,0);
      lathe(ferrule,fitting,[[.026,-.062],[.045,-.048],[.049,.001],[.057,.015],[.061,.064],[.067,.087]],20);
      for(const y of [-.048,-.033,.016,.059,.077])band(ferrule,up?edge:cream,y,.053+.175*y,.006);
      if(up)band(ferrule,high?gold:red,.073,.064,.007);
      for(let i=0;i<9;i++){
        const t=group(ferrule);t.rotation.y=i*F/9;
        jewel(t,up?shadow:brass,0,.039,.061,.014,.019,.004);
      }
      const hair=lathe(a,silk(0xfffcf3),[[.061,.374],[.076,.406],[.081,.456,0xfff4ea],[.074,.503,0xe8d7d3],[.061,.549,0x908088],[.042,.599,0x392338],[.028,.645,0x291421],[.002,.711,0x960e1f]],26);
      const pos=hair.geom.attributes.position;
      for(let j=0;j<pos.count;j++)pos.setX(j,pos.getX(j)+.091*pow((pos.getY(j)-.374)/.337,2.4));
      hair.geom.computeVertexNormals();
      for(let i=0;i<18;i++){
        const t=i*F/18,pts=series(9,u=>{const r=.074*(1-u**2.35)+.012*S(F*u);return [.091*pow(u,2.4)+r*C(t),.378+.327*u,r*S(t)]});
        line(a,i%3?0x805465:paper,pts.slice(0,6),.0019);
        line(a,i%3?red:0x7e1325,pts.slice(5),.003);
      }
      const trail=[[.089,.668,0],[.141,.762,.005],[.272,.809,.009],[.487,.823,.021],[.591,.846,.028],[.624,.895,.03],[.571,.909,.021]];
      const stroke=new T.CatmullRomCurve3(trail.map(vec));
      const edgePath=s=>series(30,u=>{
        const q=stroke.getPointAt(u),t=stroke.getTangentAt(u);
        const w=.026*(1-u)+.006*S(P*u*5);
        return [q.x-t.y*w*s,q.y+t.x*w*s,q.z];
      });
      strip(a,red,edgePath(1),edgePath(-1));
      for(const s of [-1.54,-1,-.65,.65,1,1.32])line(a,high&&abs(s)===1?yellow:abs(s)>1?red:light(0xff4336),edgePath(s),.0027,28);
      if(high)streak(a,0xff8335,edgePath(.13),.004,26);
      if(high||!up){
        line(a,ruby,[[.016,-.292,0],[.076,-.334,.049],[.103,-.275,.081],[.112,-.243,.082]],.005);
        orb(a,gold,.112,-.243,.082,.014);
        bar(a,silk(0xc50f28),.124,-.206,.082,.009,.083,.029,10).rotation.z=-.25;
      }
      if(high)for(const [x,y,z,t] of [[.262,1.64,-.04,.61],[.447,1.484,-.129,-.31],[.355,.722,.052,.436],[-.52,1.261,-.168,.34]]){
        const sheet=group(fx,x,y,z);sheet.rotation.z=t;
        const side=s=>series(11,u=>[.132*u-.066,s*.082+.024*S(F*u),.037*C(P*u)]);
        strip(sheet,paper,side(1),side(-1));
        for(let j=-3;j<=3;j++)line(sheet,0xd6ab63,side(.18*j).slice(1,-1),.0016);
      }
      break;
    }
    case 7:{ // Goose quill, gilded codex and loose flying pages
      bar(a,gold,0,.034,0,.006,.151,.003);
      jewel(a,brass,0,-.052,0,.008,.023,.007);
      for(const s of signs){
        const vane=group(a);vane.rotation.y=s*.19;
        const contour=series(12,u=>[s*.032*pow(S(P*u),.7)+.015*u*u,.047+.217*u]);
        contour.push([.003,.141]);
        poly(vane,paper,contour,.004);
        for(let j=1;j<11;j++){
          const u=j/11;
          link(vane,silk(j%3?0xe3ccb7:0xc5997e),[.012*u*u,.045+.19*u,.004],[...contour[j],.004],.0013,.0006);
        }
      }
      line(a,0x8c6558,[[0,.037,.004],[.001,.143,.004],[.015,.265,.004]],.0026);
      const book=attach(b,'codex',0,.135,0);book.rotation.x=-.689;
      for(const s of signs){
        const side=group(book);side.rotation.z=.33*s;
        const cover=group(side,.091*s,.004,0);cover.rotation.x=P/2;
        plate(cover,up?trim:gold,.18,.239,.014,.009);
        plate(cover,silk(0x971d20),.169,.226,.014,.01,0,0,.005);
        outline(cover,up?trim:gold,[[-.073,-.098],[.073,-.098],[.073,.098],[-.073,.098]],.014,.002);
        ring(cover,gold,0,0,.014,.044,.002);star(cover,0,0,.014,.061,up?trim:gold);
        for(const u of signs)for(const v of signs)scroll(cover,gold,.067*u,.083*v,.015,-u*.039,-v*.035);
        box(side,0xddbc86,.087*s,.024,0,.167,.033,.218);
        for(let j=0;j<5;j++){
          const edge=v=>series(11,u=>[s*(.002+u*.17*C(j*.136)),.028+.003*j+u*.005*j+.017*S(P*u)+u*S(.13*j)*.103,.109*v]);
          strip(side,j%2?paper:light(0xffe7b9),edge(-1),edge(1));
          line(side,0xdca256,edge(1),.0014);
        }
      }
      disc(book,0x98312b,0,.011,0,.017,.24,12);
      for(let j=-2;j<=2;j++)ring(book,gold,0,.01,j*.046,.017,.002);
      if(!up)halo(b,0xffd366,.213,.308,.294).position.y=.147;
      if(up)for(const [x,y,z,t] of [[.396,high?1.046:1.674,-.127,-.445],[.482,1.213,.028,.69],[.432,.893,.172,-.423],[-.481,1.274,-.065,.54]]){
        const leaf=group(fx,x,y,z);leaf.rotation.z=t;
        const edge=v=>series(9,u=>[.147*u-.074,.079*v+.022*S(P*u),.036*C(P*u)]);
        strip(leaf,paper,edge(-1),edge(1));
        for(let j=-2;j<3;j++)line(leaf,0xc89962,edge(.246*j).slice(1,-1),.0012);
      }
      if(high){
        const moon=group(fx,.014,1.411,-.197);moon.rotation.z=-P*.814;
        const outer=series(35,u=>[.394*C(P*(.315+1.37*u)),.394*S(P*(.315+1.37*u))]);
        const inner=series(33,u=>[.067+.361*C(5.135-3.99*u),.361*S(5.135-3.99*u)]);
        poly(moon,light(0xffda6e),[...outer,...inner],.022);outline(moon,white,[...outer,...inner],.014,.003);
        for(const [x,y] of [[-.252,1.681],[-.162,1.738],[.281,1.727],[.418,1.554]])flare(fx,x,y,-.064,.047);
        for(let j=0;j<17;j++){
          const t=1.424+j*.214,r=.353+.017*S(4*j);
          flare(moon,r*C(t),r*S(t),.017,j%4===0?.022:.008,white);
        }
        streak(fx,0xffcb58,[[-.498,.716,-.047],[-.517,.943,.04],[-.18,1.071,.218],[.262,1.152,.211],[.485,1.215,.062]],.006);
      }
      break;
    }
    case 8:{ // Pearl enamel sound horn with airborne satellite speakers
      const violet=0x732994,rim=up?trim:0x9a78ce;
      bar(a,gun,0,.024,0,.021,.193,.029,10);
      for(const y of [-.065,.075,.095])band(a,rim,y,.026,.005);
      const horn=group(a,0,.145,.039);horn.rotation.x=P/2;
      lathe(horn,violet,[[0,-.113],[.056,-.113],[.067,-.091],[.071,.03],[.075,.077],[.088,.129],[.117,.181],[.161,.235],[.182,.252]],32);
      lathe(horn,high?0x79378a:up?0x8659b4:0xf7f1ff,[[.072,.028],[.077,.073],[.092,.124],[.106,.157],[.126,.191],[.163,.233],[.18,.251]],32);
      lathe(horn,0x331240,[[.178,.249,0xb16cff],[.147,.217,0x8239b2],[.108,.165,0x421363],[.083,.119,0x200730],[.02,.119]],32);
      for(const [y,r] of [[-.103,.065],[-.078,.071],[.03,.077],[.045,.075],[.21,.144],[.25,.18]])band(horn,rim,y,r,y>.199?.009:.006,32);
      bar(horn,up?trim:silver,0,.168,0,.023,.118,.044);
      band(horn,lavender,.227,.044,.005);
      bar(horn,up?lavender:paper,0,.226,0,.038,.003);
      band(horn,lavender,.256,.171,.005,40);band(horn,mist(0xdb5dff),.252,.164,.017,40);
      if(up)for(const y of [.137,.151,.192])band(horn,lavender,y,y*.581,.002,32);
      for(let i=0;i<6;i++){
        const h=group(horn);h.rotation.y=F*i/6;
        jewel(h,up?trim:0x703197,0,.13,.103,.035,.05,.011).rotation.x=.469;
        jewel(h,high?lavender:trim,0,.13,.111,.019,.034,.009).rotation.x=.469;
        if(high)for(const s of signs)line(h,gold,[[0,.04,.076],[s*.034,.106,.077],[s*.066,.157,.086],[s*.085,.211,.123],[s*.09,.244,.144]],.004);
      }
      if(high)halo(horn,0xffcf5e,.219,.21,.99).position.y=.25;
      if(up)for(let i=0;i<(high?3:1);i++){
        const satellite=group(fx,[.46,-.449,-.261][i],[1.38,1.624,1.03][i],-.046);
        satellite.rotation.set([.17,-.22,.16][i],-.471,.14-i*.19);
        const body=group(satellite);body.rotation.x=P/2;
        lathe(body,0x502a6b,[[0,-.062],[.056,-.061],[.077,-.046],[.078,.027],[.069,.057],[.061,.056],[.013,.021],[0,.021]],16);
        for(const y of [-.048,.044])band(body,trim,y,.075,.008);
        ring(satellite,lavender,0,0,.058,.063,.005,18);
        orb(satellite,violet,0,0,.038,.026,.026,.023);
        halo(satellite,high?0xffc43a:0xb668ff,.114,.42,.29,20);
      }
      break;
    }
    case 9:{ // Twin monitors, baton, meter bars and tier-three ear ornaments
      bar(a,gun,0,.07,0,.009,.266,.006);band(a,trim,.041,.012,.006);
      orb(a,lavender,0,.213,0,up?.017:.012,.022,.013);
      if(up)orb(a,mist(0xff57f3),0,.213,0,.026);
      const cab=group(b,0,-.047,.108),w=.344,h=.727;
      plate(cab,shadow,w,h,.131,.052,0,0,0,.008);
      plate(cab,trim,w-.013,h-.013,.025,.054,0,0,.073,.006);
      plate(cab,black,w-.051,h-.071,.017,.047,0,0,.083,.003);
      for(const s of signs){
        const g=group(cab,0,.142*s,.096);
        disc(g,0x191120,0,0,0,.137,.021);
        const speaker=group(g);speaker.rotation.x=P/2;
        lathe(speaker,0x4e275b,[[.022,.025,0x281136],[.061,.008,0x311931],[.097,.014,0x472250],[.11,.023,0x944aab],[.121,.02,0x25142d]],24);
        ring(g,up?trim:0x7a5d92,0,0,.015,.131,.01,32);
        ring(g,lavender,0,0,.021,.112,.005,32);
        ring(g,mist(0xea47ff),0,0,.019,.109,.017,32);
        ring(g,0x7e3496,0,0,.026,.043,.004,24);
        orb(g,0x29152f,0,0,.029,.041,.041,.024);
        for(const d of signs){
          const stud=group(cab,d*.126,s*.315,.104);
          stud.rotation.z=-s*d*.759;
          plate(stud,trim,.068,.084,.017,.015);
          if(up){
            jewel(stud,shadow,0,0,.016,.027,.042,.01);
            jewel(stud,lavender,0,0,.023,.012,.023,.005);
          }else disc(stud,nickel,0,0,.013,.009,.003,8);
        }
        if(up)for(const u of signs){
          plate(cab,trim,u*.001+.022,.176,.11,.01,u*.175,s*.135,0);
          for(let i=0;i<7;i++)box(cab,i%2?rose:lavender,u*.177,.1*s+s*i*.014,.061,.017,.008,.005);
          if(high)scroll(cab,gold,u*.147,s*.02,.102,-u*.05,s*.075);
        }
      }
      for(const s of signs){
        box(cab,gun,.063*s,0,-.082,.019,.248,.03);
        box(cab,trim,.063*s,.09,-.082,.024,.042,.046);
        box(cab,trim,.063*s,-.09,-.082,.024,.042,.046);
      }
      if(up&&!high)for(let j=-4;j<=4;j++){
        const h=.024+.112*(1-.223*abs(j))*(.77+.23*C(3*j));
        box(cab,lavender,j*.027,.367+h/2,0,.019,h,.014);
        for(let k=.01;k<h;k+=.017)box(cab,rose,j*.027,.367+k,.009,.019,.009,.003);
      }
      if(high)for(const s of signs){
        const wing=attach(rig.head,'aural_wing_'+s,.129*s,.155,-.014);
        for(let j=0;j<6;j++){
          const side=(v)=>series(14,u=>[s*(u*(.239+.012*j)+.05*S(P*u)),.013-(5-j)*u*.017+.238*u*u*(j/5)+v*.034*S(P*u),-.016*j+.02*u]);
          strip(wing,clear(0xbd55fa),side(-1),side(1));line(wing,lavender,side(1),.0032);
          line(wing,light(0xf39dff),side(-1),.0015);
        }
      }
      break;
    }
    case 10:{ // Bronze leaf artefacts. Satchel, parchment rolls and survey tube.
      for(const hand of [a,b]){
        const bronze=high?gold:0xb79355;
        bar(hand,leather,0,0,0,.013,.131);
        for(const s of signs)band(hand,bronze,.049*s,.017,.005);
        ring(hand,bronze,0,-.068,0,.017,.005,12);
        const form=[[0,.044],[.039,.053],[.078,.096],[.082,.133],[.063,.163],[.026,.203],[0,.244],[-.026,.203],[-.063,.163],[-.082,.133],[-.078,.096],[-.039,.053]];
        poly(hand,high?0x8d6b35:0x457663,form,.013,0,.003);
        for(const side of signs){
          const z=.01*side;
          outline(hand,bronze,form,z,.006);
          outline(hand,up?trim:0x83552f,form.map(([x,y])=>[x*.84,.127+(y-.127)*.77]),z,.0025);
          link(hand,bronze,[0,.036,z],[0,.226,z],.006,.002);
          for(let j=0;j<3;j++)for(const s of signs){
            const y=.078+j*.033,x=s*(.063-j*.012);
            line(hand,bronze,[[0,y,z],[.39*x,y+.02,z],[.78*x,y+.021,z],[x,y+.04,z]],.0034,7);
            jewel(hand,high?cream:0x85a48b,x*.69,y+.035,z,.008,.013,.005).rotation.z=-s*.69;
          }
          jewel(hand,up?trim:bronze,0,.072,z,.015,.022,.007);
        }
      }
      const satchel=attach(rig.hips,'map_case',-.244,.035,.058);
      satchel.rotation.set(.07,-.48,-.229);
      plate(satchel,silk(0x482623),.195,.206,.113,.019,0,0,0,.009);
      plate(satchel,leather,.184,.102,.022,.012,0,.051,.064);
      plate(satchel,leather,.157,.079,.023,.012,0,-.05,.059);
      for(const s of signs){
        box(satchel,silk(0x3e2720),.055*s,.019,.077,.023,.151,.009);
        plate(satchel,up?trim:gold,.034,.043,.008,.006,.055*s,.022,.084);
        plate(satchel,leather,.021,.031,.008,.003,.055*s,.022,.09);
        disc(satchel,gold,.055*s,-.039,.084,.005,.003,8);
      }
      line(satchel,leather,[[-.092,.042,0],[-.119,.147,-.009],[-.073,.188,-.024],[.074,.135,0]],.011);
      for(let j=-1;j<2;j++){
        const roll=group(satchel,.043*j,.104,0);roll.rotation.z=-j*.186;roll.rotation.x=.173;
        const y=.147-.04*abs(j);
        bar(roll,silk(0xe3bd8e),0,.5*y,0,.026,y,.028,12,true);
        band(roll,paper,y,.028,.002,14);
        line(roll,0x9a755d,series(23,u=>[.026*u*S(14*u),y-.001,.026*u*C(14*u)]),.002,28);
        band(roll,leather,.066,.027,.003);
      }
      if(up&&!high){
        const tube=attach(rig.chest,'survey_roll',.011,.221,-.182);tube.rotation.set(.07,.094,-1.12);
        bar(tube,silk(0x8f5637),0,0,0,.094,.922,.105,24);
        for(const s of signs){
          for(const y of [.148,.312,.422,.449])band(tube,y===.148?leather:trim,s*y,.102,.011);
          bar(tube,nickel,0,s*.451,0,.104,.044);
          band(tube,trim,.473*s,.092,.012);band(tube,gold,.478*s,.049,.006);
        }
      }
      if(high){
        const clock=attach(rig.chest,'hourglass',.054,.049,.167);
        for(const s of signs){
          bar(clock,gold,0,s*.082,0,.052,.013);band(clock,cream,s*.089,.053,.004);
          link(clock,clear(0xffd754),[0,s*.072,0],[0,0,0],.042,.004,14);
          link(clock,yellow,[0,s*.054,0],[0,0,0],.034,.002,14);
          link(clock,gold,[s*.048,.08,0],[s*.048,-.08,0],.004);
        }
        flare(clock,0,.002,.009,.031);
        // Continuous helix of hour marks around the lower body.
        const pos=(u,v=0)=>{
          const t=12.8*u+.13,fade=Math.min(1,u*15,(1-u)*15);
          return [.482*S(t),.502+1.249*u+v*fade,.337*C(t)];
        };
        const edge=s=>series(88,u=>pos(u,s*.031));
        strip(fx,clear(0xffb626),edge(-1),edge(1));for(const s of signs)line(fx,yellow,edge(s),.003,93);
        for(let j=1;j<33;j++){
          const u=j/33;
          link(fx,white,pos(u,-.02),pos(u,.02),.0022);
          if(j%3===0)link(fx,cream,pos(u+.002,-.02),pos(u+.002,.02),.0024);
          if(j%2===0)for(const s of signs)link(fx,yellow,pos(u-.005+s*.0019,-.02),pos(u-.005-s*.0019,.02),.002);
        }
      }
      break;
    }
    case 11:{ // Laboratory glass, stoppered reagent bottles, portable condenser
      function vial(p,y,color,r=.013,h=.09){
        const g=group(p,0,y,0);
        bar(g,clear(0xd9fdff),0,0,0,r,h,r,12,true);
        bar(g,light(color),0,-h*.09,0,r*.86,h*.74,r*.86,10);
        orb(g,light(color),0,-h*.44,0,r*.86,r*.78,r*.86,8);
        band(g,trim,h*.48,r*1.05,r*.16,12);
        bar(g,0x8b6350,0,h*.57,0,r*.78,h*.154,r*.87,10);
        link(g,white,[-.42*r,-h*.38,.887*r],[-.44*r,h*.32,.887*r],r*.071);
      }
      function flask(p,r,color){
        const g=group(p);g.scale.setScalar(r);
        lathe(g,mist(0xe0ffff),[[.02,-1],[.47,-.889],[.707,-.717],[.943,-.354],[1,0],[.95,.3],[.775,.61],[.41,.913],[.309,1],[.324,1.83]],26);
        lathe(g,light(color),[[.01,-.938,0x338d09],[.47,-.813,0x50c401],[.761,-.529,color],[.923,-.253,0xaffc19],[.955,.09,0xeaff6b],[.946,.141,color],[.26,.141,color],[0,.141,0xbefe1d]],26);
        band(g,light(0xcfff84),.14,.944,.024,26);
        band(g,white,1.617,.335,.027,20);
        for(const y of [1.08,1.63,1.837])band(g,trim,y,y>1.8?.393:.332,.06,18);
        bar(g,0x695252,0,1.946,0,.287,.286,.335);
        bar(g,trim,0,2.064,0,.36,.098,.32);
        for(const s of signs){
          const lineArc=series(19,u=>[s*.991*C(-1.52+2.62*u),.991*S(-1.52+2.62*u),.102]);
          line(g,high?gold:white,lineArc,.027);
          if(high)line(g,gold,[[s*.377,1.379,0],[s*.206,1.096,.44],[s*.662,.668,.354],[s*.983,.161,.184],[s*.914,-.403,.162],[s*.362,-.933,.094],[0,-1.033,.065]],.063);
        }
        orb(g,white,-.44,.441,.771,.081,.183,.023,10).rotation.z=-.677;
        for(let j=1;j<11;j++){
          const x=.641*S(j*4),y=-.242+.42*C(j*2.8),z=sqrt(Math.max(.1,.94-x*x-y*y));
          orb(g,j%3?white:light(0xe8ff55),x,y,z,.024+(j%4)*.011,undefined,undefined,6);
        }
        orb(g,mist(0x68ff01),0,-.311,0,1.21,.869,1.104,12);
        if(high){finial(g,gold,1.207,.426);band(g,gold,-.87,.485,.091);flare(g,.562,-.436,.765,.233)}
      }
      flask(group(a,0,-.166,0),.129,high?0x91f400:0x54da00);
      vial(b,.001,0xff9212,.018,.146);
      const rack=attach(rig.chest,'vial_rack',0,.064,.148);rack.rotation.z=.31;
      const colors=[0xff406e,0xffae1f,0xb16dfc,0x26f8e0,0xa259ff];
      for(let j=0;j<(tier===2?2:1);j++){
        const row=group(rack,0,-.097*j,.003*j);
        plate(row,leather,.241,.079,.014,.009,0,0,-.022);
        for(let i=0;i<5;i++)vial(group(row,(i-2)*.046,0,0),0,colors[(i+j+1)%colors.length],.016,.096);
        for(const y of [-.042,.024])box(row,trim,0,y,.016,.243,.009,.008);
      }
      if(up&&!high){
        const tank=attach(rig.chest,'laboratory_pack',.232,.244,-.182);
        plate(tank,gun,.247,.341,.13,.037,0,-.047,0);
        flask(group(tank,.049,.057,.09),.123,0x76ff27);
        const tower=group(tank,.195,.113,0);
        bar(tower,mist(0x99ff7e),0,0,0,.056,.32,.056,16,true);
        bar(tower,light(0x70e60e),0,0,0,.031,.315);
        coil(tower,silver,-.139,.139,.049,.009,7);
        for(const s of signs)bar(tower,silver,0,s*.154,0,.071,.04,.07,14);
        line(tank,silver,[[.05,.303,.084],[.09,.375,.026],[.191,.366,0],[.195,.262,0]],.014,13,6);
        line(tower,nickel,[[.019,.039,0],[.116,.012,0],[.117,-.154,0]],.014);
        const violet=group(tower,.114,-.213,0);
        orb(violet,clear(0xa46edd),0,0,0,.073);
        orb(violet,light(0xa328e0),0,-.019,0,.069,.048,.069);
        bar(violet,trim,0,.067,0,.031,.04);
      }
      if(high)for(const s of signs){
        const stream=group(fx,.192*s,1.176,-.264);
        for(let j=0;j<5;j++){
          const edge=v=>series(36,u=>{
            const width=v*.066*S(P*u),dx=.329*u+.058*u*S(3.42*P*u+j*.47);
            const dy=(.359-.166*j)*u+.028*S(F*u+j*.5);
            return [s*(dx+.87*width*C(P*u)),dy+width*S(P*u),.09*S(u*5+j)];
          });
          strip(stream,mist(0x67ed52),edge(-1),edge(1));
          line(stream,clear(0xaff36f),edge(.1),.002,34);
        }
        const molecule=group(fx,.386*s,1.205+.369*s,-.013);
        orb(molecule,gold,0,0,0,.039);
        for(const t of [1.43,3.4,5.64]){
          const d=[.102*C(t),.102*S(t),.026*C(3*t)];
          link(molecule,cream,[0,0,0],d,.006);orb(molecule,gold,...d,.016);
        }
      }
      break;
    }
    case 12:{ // Copper windings, generator, magnet hands and electrical corona
      const copper=high?0xd56b19:0xc45b37,flash=high?0xffb51f:0x4996ff;
      function winding(parent,r,h,n){
        const core=group(parent);
        bar(core,0x5c2c2b,0,0,0,r*.906,h,r*.906,22);
        coil(core,copper,-.45*h,.45*h,.925*r,.071*r,n);
        coil(core,high?0xffc238:0xff996b,-.447*h,.453*h,.98*r,.018*r,n);
        for(const s of signs){
          bar(core,shadow,0,s*.534*h,0,r*1.108,.052,r*1.108,18);
          bar(core,trim,0,s*.531*h,0,r*1.132,.034,r*1.132,18);
          band(core,edge,s*.604*h,r*1.11,.004,18);
          for(let j=0;j<8;j++){
            const panel=group(core);panel.rotation.y=j*F/8;
            disc(panel,shadow,0,s*.531*h,r*1.127,.009,.008,6);
            disc(panel,edge,0,s*.531*h,r*1.16,.004,.003,6);
          }
        }
      }
      const pack=attach(rig.chest,'generator',.108,.186,-.223);
      plate(pack,gun,.368,.427,.129,.061,0,-.021,0);
      for(const s of signs){
        const g=group(pack,s*.134,.094,-.084);
        winding(g,.115,.263,8);
        orb(g,nickel,0,.165,0,.117,.067,.117,16);
        band(g,trim,.154,.123,.008);
        orb(g,up?light(flash):copper,0,.207,0,.058,.027,.057);
        line(g,trim,[[0,.203,0],[-s*.042,.265,-.022],[-s*.135,.266,-.022]],.013);
      }
      for(const [fist,arm,s] of [[a,rig.foreR,-1],[b,rig.foreL,1]]){
        const cuff=attach(arm,'gauntlet_'+s,0,-.147,0);
        winding(cuff,.129,.214,6);
        const joint=group(cuff,0,-.157,0);
        bar(joint,gun,0,0,0,.12,.07,.118,18);
        band(joint,trim,-.034,.123,.011);
        for(let j=0;j<8;j++){
          const tab=group(joint);tab.rotation.y=j*P/4;
          plate(tab,shadow,.071,.046,.011,.008,0,0,.12);
          plate(tab,up?light(flash):silver,.057,.019,.009,.004,0,0,.127);
        }
        const magnet=group(fist,0,0,.088);magnet.rotation.x=P/2;
        magnet.scale.set(1.14,1.19,1.28);
        const pole=s===-1?light(0xff6146):light(0x57edff);
        const red=s===-1?0xff3521:0x1962dc,body=high?0xd85219:0x22374a;
        for(const h of [-.33,.33])band(cuff,pole,h*.214,.136,.009,18);
        const form=[[-.111,.17],[-.111,.022],[-.068,-.055],[.068,-.055],[.111,.022],[.111,.17],[.048,.17],[.048,.044],[.024,.009],[-.024,.009],[-.048,.044],[-.048,.17]];
        poly(magnet,body,form,.093,0,.006);
        for(const d of signs){
          poly(magnet,red,[[0,-.059],[.069*s,-.059],[.113*s,.02],[.113*s,.145],[.046*s,.145],[.046*s,.043],[.021*s,.009],[0,.009]],.005,.053*d);
          outline(magnet,high?gold:0xddd9e2,form,.054*d,.002);
          plate(magnet,high?0xf83316:silver,.067,.052,.106,.004,.079*d,.162);
          plate(magnet,pole,.061,.014,.101,.002,.079*d,.19);
        }
        // Both ends of each visible hose move with its metal housing.
        const hose=[[.106*s,.041,.021],[.181*s,.111,.016],[.172*s,.216,-.073],[.081*s,.219,-.123],[.006,.135,-.118]];
        line(cuff,gun,hose,.016,20,7);
        line(cuff,trim,hose.map(([x,y,z])=>[x+.006*s,y+.006,z+.012]),.004,20);
        const cable=[[s*.135,.122,-.15],[s*.306-.106,.129,-.115],[s*.424-.106,.058,.016],
          [s*.401-.106,-.108,.081],[s*.269-.106,-.168,.048],[s*.145,-.141,.006]];
        line(pack,gun,cable,.016,26,6);
        line(pack,trim,cable.map(([x,y,z])=>[x+.007*s,y,z+.014]),.003,26);
        if(up){
          for(let j=0;j<2;j++){
            const pulse=series(38,(u,k)=>{
              const t=(u+j*.5)*F,r=.156+.013*S(54*u+2*j);
              return [C(t)*r,S(t)*r,.115+.108*C(t*2)+.038*S(k*7.9)];
            });
            streak(fist,flash,pulse,.0043,43);
            line(fist,white,pulse,.0013,43);
          }
          streak(magnet,flash,[[-.071,.188,.032],[-.043,.218,.012],[-.036,.207,.029],[.01,.232,0],[.043,.212,-.032],[.076,.19,-.031]],.004);
        }
      }
      if(high){
        const field=group(fx,0,1.497,-.367);field.scale.z=.368;
        for(let j=0;j<2;j++){
          const orbit=halo(field,0xffc455,.482,j?.124:-.122,.441);orbit.rotation.order="ZXY";
          for(const t of [.44,2.86,4.35]){
            const x=.482*C(t),y=.482*S(t);
            orb(orbit,silver,x,y,0,.036);ring(orbit,gold,x,y,0,.043,.003,12);
          }
        }
      }
      break;
    }
    case 13:{ // Karuta cards with hand-cut compass roses on both faces
      function card(parent,x,y,z,angle,i,size=1){
        const leaf=group(parent,x,y,z);leaf.rotation.z=angle;leaf.scale.setScalar(size);
        const ink=light(high?0xffc250:up?0xd4b5ff:0xe0dbff),core=light([0x452a8c,0x382167,0x482975][i%3]);
        plate(leaf,ink,.091,.136,.005,.007,0,0,0,.001);
        plate(leaf,core,.084,.129,.006,.005,0,0,0,.001);
        for(const s of signs){
          const face=group(leaf);if(s<0)face.rotation.y=P;
          outline(face,high?ink:lavender,[[-.034,-.038],[0,-.059],[.034,-.038],[.034,.038],[0,.059],[-.034,.038]],.0048,.0012);
          ring(face,ink,0,0,.005,.022,.0012,12);
          for(let j=0;j<4;j++)jewel(face,j%2?ink:high?yellow:light(0xbe99ff),0,0,.005,.005,j===0?.046:j===2?.033:.024,.002).rotation.z=j*P/4;
          jewel(face,i%2?white:yellow,0,0,.007,.009,.015,.004);
        }
        if(high&&size>1)orb(leaf,mist(0xffb73b),0,0,0,.041,.044,.014,8);
      }
      for(let i=-1;i<=1;i++)card(a,i*.054,.101-.017*abs(i),i*.012,-i*.408,i+1,1.1);
      const count=high?9:up?5:3;
      const arc=[[.358,1.644,-.062],[.498,1.514,-.02],[.429,1.389,-.024],[-.489,1.151,-.011],[.392,.852,.182]];
      rig.cards=[];
      for(let j=0;j<count;j++){
        const t=(j/(count-1)-.5)*P*.843;
        const home=high?[.429*S(t),1.381+.354*C(t),-.2]:up?arc[j]:[.139+.028*j,.972-.011*j,.119+j*.011];
        const sheet=attach(rig.root,'float_'+String(j+1).padStart(2,'0'),...home);
        sheet.userData.home=home;rig.cards.push(sheet);
        card(sheet,0,0,0,high?-t:up?-.33*j+.814:-.23*j,j,up?.924:.65);
      }
      if(high){
        const orbit=halo(fx,0xffd04e,.509,.121,.624);orbit.position.set(0,1.503,-.319);orbit.scale.y=.43;
        for(const s of signs)flare(fx,s*.349,1.672,-.052,.047);
      }else if(up){
        for(const [x,y,z,r,t] of [[.32,1.519,-.091,.223,-.29],[-.322,1.128,-.046,.219,.47],[.254,.816,.031,.26,.224]])
          halo(fx,0xba67ff,r,t,.244).position.set(x,y,z);
      }
      break;
    }
    case 14:{ // A cube in isometric projection inscribed in a six-sided glass shield
      const sapphire=0x143f9a,steel=0x537598;
      const frame=group(b,0,0,.11),radius=.31+(tier-1)*.03;
      frame.scale.set(.953,1.09,1);
      const hex=r=>series(6,(_,i)=>[r*S(i*P/3),r*C(i*P/3)]);
      // Grip, two mounting brackets and a transparent central plate.
      bar(b,black,0,0,0,.018,.175);
      for(const s of signs){
        box(b,steel,0,.076*s,.053,.056,.023,.129);
        plate(b,sapphire,.105,.045,.019,.01,0,.076*s,.087);
      }
      poly(frame,clear(0x1345a4),hex(radius-.035),.011,0);
      const inside=radius-.053;
      for(let i=0;i<3;i++){
        const grid=group(frame);grid.rotation.z=i*P/3;
        for(let j=-3;j<=3;j++){
          const x=j*inside*.207,y=inside-Math.abs(x)/Math.sqrt(3);
          link(grid,mist(0x32caff),[x,-y,.01],[x,y,.01],.0018,.0018,4);
        }
      }
      poly(frame,steel,hex(radius),.036,0,.004,hex(radius-.042));
      poly(frame,trim,hex(radius-.005),.011,.022,.003,hex(radius-.031));
      outline(frame,blue,hex(radius-.041),.027,.006);
      outline(frame,aqua,hex(radius-.055),.018,.0025);
      for(let i=0;i<6;i++){
        const t=group(frame);t.rotation.z=i*P/3;
        const peak=group(t,0,radius,0);
        poly(peak,trim,[[-.061,-.027],[0,.008],[.061,-.027],[0,-.071]],.019,.029,.002);
        jewel(peak,sapphire,0,-.026,.042,.022,.032,.009);
        jewel(peak,high?yellow:aqua,0,-.026,.048,.01,.021,.009);
        for(const s of signs)link(peak,edge,[0,-.062,.041],[.05*s,-.026,.041],.003);
        if(up){
          const tab=group(t);tab.rotation.z=P/6;
          const y=radius*.866;
          plate(tab,gun,.109,.026,.015,.007,0,y-.014,.032);
          plate(tab,high?yellow:aqua,.086,.007,.003,.002,0,y-.014,.041,0);
          jewel(peak,trim,0,.01,.012,.026,.044,.021);
        }
      }
      // The three translucent surfaces retain the outlines of the far edges.
      const faces=[0x194caf,0x146bdb,0x269de9],cube=group(frame,0,0,.036);
      cube.rotation.z=.058;
      const pts=hex(.14+.018*(tier-1));
      for(let i=0;i<3;i++){
        const p=pts[2*i],q=pts[2*i+1],r=pts[(2*i+2)%6];
        poly(cube,clear(faces[i]),[[0,0],p,q,r],.014,0);
        link(cube,aqua,[0,0,.009],[...q,.009],.005);
        link(cube,blue,[0,0,-.009],[...p,-.009],.004);
      }
      outline(cube,aqua,pts,.012,.005);
      outline(cube,mist(0x40deff),pts,.012,.015);
      jewel(cube,white,0,0,.016,.013);
      if(high){
        outline(frame,aqua,hex(radius+.037),.005,.004);
        outline(frame,mist(0x65c5ff),hex(radius+.037),.005,.014);
        for(const [x,y] of hex(radius+.037)){
          jewel(frame,cream,x,y,0,.019,.021,.011);
          flare(frame,x,y,.024,.038,aqua);
        }
        for(const s of signs){
          const p=group(fx,s*.397,1.414+.111*s,-.203);p.rotation.set(.57,.785,.05);
          box(p,clear(0x409bff),0,0,0,.106,.106,.106);
          for(const j of signs)for(const k of signs)for(let i=0;i<3;i++){
            const lo=[.053*j,.053*k],hi=lo.slice();lo.splice(i,0,-.053);hi.splice(i,0,.053);
            link(p,aqua,lo,hi,.003);
          }
        }
      }
      break;
    }
    case 15:{ // Graduated semicircular protractor over a lacquered professor's staff
      const alloy=up?trim:gold,glint=up?edge:cream;
      const shaft=0x153173,bronze=tier===2?nickel:0xbc6921,enamel=0x174fa7;
      const low=-1.027-.032*(tier-1),top=.325+.041*(tier-1);
      lathe(a,shaft,[[0,low],[.022,low+.032],[.014,low+.125],[.017,-.148],[.021,-.103],[.022,.083],[.016,.13],[.019,top-.133],[.035,top-.082],[.032,top-.034],[.019,top]],14);
      lathe(a,alloy,[[0,low-.026],[.029,low+.014],[.014,low+.075],[.026,low+.115],[.019,low+.136],[.017,low+.153]],12);
      lathe(a,alloy,[[.019,top-.152],[.027,top-.129],[.038,top-.082],[.041,top-.026],[.026,top-.016]],16);
      for(const y of [low+.018,low+.11,top-.073,top-.059])band(a,glint,y,y>0?.041:.026,.003);
      bar(a,black,0,-.01,0,.022,.195);
      coil(a,bronze,-.108,.091,.022,.0023,6);
      for(const y of [low+.042,-.116,.1,top-.103])finial(a,alloy,y,.025);
      for(const y of [low+.09,low+.104,top-.13,top-.15])band(a,alloy,y,.02,.003);
      for(const s of signs){
        line(a,alloy,[[0,top-.124,0],[.05*s,top-.059,0],[.121*s,top-.015,0]],.009,9);
        line(a,blue,[[.008*s,top-.117,.011],[.046*s,top-.073,.013],[.123*s,top-.016,.013]],.003,10);
      }
      const g=group(a,0,top,0);
      g.scale.setScalar(.95+(tier-1)*.088);
      const sector=(r,n=32)=>series(n+1,u=>[C(P*u)*r,S(P*u)*r]);
      const rim=[...sector(.228),...sector(.146).reverse()];
      poly(g,bronze,rim,.031,0,.003);
      poly(g,alloy,[...sector(.224),...sector(.152).reverse()],.01,.017);
      for(const d of signs){
        ring(g,glint,0,0,.023*d,.225,.004,32,P);
        ring(g,up?aqua:glint,0,0,.023*d,.149,.004,32,P);
        for(let i=1;i<36;i++){
          const t=i*P/36,length=i%6===0?.055:i%2===0?.037:.019;
          const y=.216-length/2;
          box(g,gun,y*C(t),y*S(t),.024*d,i%6===0?.009:.005,length,.003).rotation.z=t-P/2;
          if(i%6===0)jewel(g,enamel,.154*C(t),.154*S(t),.028*d,.008,.012,.004).rotation.z=t-P/2;
        }
      }
      plate(g,alloy,.483,.04,.042,.013);
      for(const d of signs){
        box(g,shaft,0,0,.022*d,.452,.019,.005);
        link(g,glint,[-.219,0,.026*d],[.219,0,.026*d],.002);
      }
      for(const x of [-.214,.214])jewel(g,blue,x,0,.028,.012,.014,.008);
      // The luminous radius and armillary rings pivot at the orb.
      link(g,alloy,[0,0,.023],[-.083,.136,.023],.006,.009);
      link(g,aqua,[0,0,.03],[-.083,.136,.03],.003);
      link(g,alloy,[0,0,.023],[.127,.192,.023],.009,.006);
      jewel(g,alloy,.137,.206,.023,.019,.048,.011).rotation.z=-.56;
      ring(g,blue,0,0,.033,.105,.003,22,2*P/3);
      const gem=group(g,0,.009,.012);
      ring(gem,alloy,0,0,0,.113,.007).rotation.x=.39;
      ring(gem,glint,0,0,0,.101,.004).rotation.set(.31,.87,.61);
      const tassel=group(g,.114,-.014,0);
      link(tassel,alloy,[0,0,0],[0,-.043,0],.003);
      orb(tassel,alloy,0,-.045,0,.014);
      lathe(tassel,shaft,[[.008,-.052],[.012,-.078],[.022,-.147],[0,-.143]],9);
      band(tassel,alloy,-.069,.012,.003);
      for(const s of signs)link(tassel,enamel,[0,-.066,.009],[.012*s,-.144,.015],.002,.004);
      ring(gem,alloy,0,0,0,.071,.011);
      orb(gem,enamel,0,0,0,.067);
      orb(gem,blue,0,.006,.015,.06,.058,.059,16);
      orb(gem,aqua,-.015,.023,.054,.031,.031,.019);
      flare(gem,-.024,.031,.075,.027,white);
      if(up){
        orb(gem,mist(0x7adfff),0,0,0,.103);
        jewel(gem,trim,0,-.096,0,.019,.046,.018);
        ring(g,blue,0,0,0,.247,.004,32,P);
        for(const s of signs)star(g,.245*s,0,0,.042,trim);
      }
      if(high){
        ring(g,mist(0x8aefff),0,0,0,.247,.016,32,P);
        for(const t of [P/4,P/2,3*P/4])flare(g,.248*C(t),.248*S(t),0,.037,aqua);
        const trail=series(25,u=>[u*.54-.27,.274-1.63*(u-.5)**2,.019-.118*u]);
        streak(g,0xfec648,trail,.003,32);
        for(const j of [1,4,19,22])jewel(g,glint,...trail[j],.014,.025,.011);
        halo(gem,0x60dcff,.148,.16,.34);
      }
      break;
    }
    case 16:{ // Floating vocabulary notebook and a faceted folded paper crane
      const violet=0x3d318a,lav=0x9970ef,pink=0xf45198;
      const book=group(b,0,.154,0);book.rotation.x=-1.006;
      book.scale.setScalar(1+(tier-1)*.101);
      disc(book,violet,0,0,0,.021,.271,12);
      for(const s of signs){
        const page=group(book);page.rotation.z=.254*s;
        const cover=group(page,.096*s,.001,0);cover.rotation.x=P/2;
        plate(cover,violet,.193,.27,.019,.011);
        const gilt=up?trim:gold;
        plate(cover,gilt,.18,.258,.004,.007,0,0,.013);
        plate(cover,silk(0x46389d),.171,.249,.005,.004,0,0,.019);
        ring(cover,gilt,0,0,.023,.055,.0027,24);
        star(cover,0,0,.027,.079,gilt);
        jewel(cover,rose,0,0,.039,.008,.012,.005);
        for(const dx of signs)for(const dy of signs){
          const corner=group(cover,.064*dx,.104*dy,.024);corner.rotation.z=-dx*dy*.785;
          jewel(corner,gilt,0,0,0,.007,.022,.005);
        }
        box(page,silk(0xe6cca7),s*.092,.021,0,.177,.028,.246);
        const point=(u,v,j=3)=>[s*(.004+.176*u),.032+j*.004+.012*S(P*u)+.017*j*u/3,.12*v];
        for(let j=0;j<4;j++){
          const edge=v=>series(11,u=>point(u,v,j));
          strip(page,j===3?paper:silk(j%2?0xf6e5ce:0xcbaf94),edge(-1),edge(1));
          line(page,up?trim:cream,edge(1),.0013,10);
        }
        const stroke=(u,v,w,c,r)=>{
          const pts=series(8,t=>{const p=point(u+t*w,v);p[1]+=.003;return p});
          line(page,c,pts,r,8);
        };
        stroke(.15,-.789,.64,violet,.005);
        for(let j=0;j<5;j++){
          const v=-.51+j*.293;
          stroke(.128,v,.107,j%2?pink:lav,.004);
          stroke(.29,v,j%3===0?.43:.527,0x8c7592,.0022);
          stroke(.29,v+.083,.321,0xc48980,.0014);
        }
        for(const [v,c] of [[-.69,pink],[-.345,lav],[0,0x4488fb]])
          box(page,c,s*.188,.025,v*.127,.027,.005,.037);
      }
      const ribbon=group(book,-.031,.058,.071);
      const path=x=>[[x,0,-.15],[x,.003,.043],[x+.01,-.029,.087],[x-.008,-.105,.105],[x+.004,-.143,.126]];
      strip(ribbon,silk(pink),path(-.015),path(.015));
      line(ribbon,cream,path(-.014),.0019,9);
      jewel(ribbon,gold,.005,-.138,.126,.019,.023,.006);
      // Independent folded faces retain sharp creases even on the small board.
      function crane(parent,size){
        const g=group(parent);g.scale.setScalar(size);
        const fold=(color,A,B,D)=>{
          const geom=new T.BufferGeometry();
          geom.setAttribute('position',new T.Float32BufferAttribute([...A,...B,...D],3));
          geom.computeVertexNormals();put(g,light(color),geom);
        };
        const belly=[0,-.041,0],ridge=[0,.072,0],front=[0,.002,.067],rear=[0,.005,-.07];
        const neck=[0,.135,.134],beak=[0,.082,.211],tail=[0,.085,-.196];
        for(const s of signs){
          const stem=[.059*s,.009,.005],tip=[.212*s,.093,-.046],base=[.04*s,.015,-.067];
          const crease=[.117*s,.068,-.029],throat=[.012*s,.102,.151];
          fold(0xa775df,belly,stem,front);fold(0x8659c7,belly,stem,rear);
          fold(0xf2ceff,front,ridge,stem);fold(0xd7a4fd,rear,stem,ridge);
          fold(0xf8efff,front,tip,crease);fold(0xffaedf,front,crease,stem);
          fold(0xbc85ef,stem,crease,base);fold(0xe7bdff,base,crease,tip);
          fold(0xb087e0,base,rear,stem);fold(0xdfaeff,stem,rear,tail);
          fold(0xfcddff,base,tail,rear);fold(0xe1acff,stem,front,neck);
          fold(0xb676ed,belly,front,throat);fold(0xffdbff,throat,front,neck);
          fold(0xff8fcf,neck,throat,beak);
          link(g,white,tip,front,.002,.002,4);
          if(up)link(g,high?yellow:rose,crease,tip,.003,.002,4);
        }
      }
      const bird=group(a,0,.137,0);bird.rotation.y=-.55;
      crane(bird,.93+(tier-1)*.147);
      if(up){
        halo(a,0xe382ff,.132,-.15,.54,28).position.y=.054;
        for(const s of signs)flare(a,.121*s,.126+.034*s,.121,.026,rose);
      }
      if(high){
        for(const [x,y,z,d] of [[-.363,1.683,-.09,-.69],[.402,1.435,-.064,.817]]){
          const follower=group(fx,x,y,z);
          follower.rotation.set(-.11,d,d*.3);crane(follower,.47);
          flare(follower,.031,.066,.071,.023,yellow);
        }
        halo(book,0xffd28d,.225,.33,.082).position.y=.072;
        streak(a,0xff93de,[[-.223,.157,-.01],[-.089,.066,.047],[.13,.101,.065],[.207,.232,.014]],.004);
      }
      break;
    }
    case 17:{ // Broad flat brush, wet rainbow bristles and a hardwood thumb palette
      const alloy=up?trim:gold,glint=up?edge:cream;
      const teal=0x087779,wood=0xa65c2c,copper=tier===2?nickel:0xba662a;
      const pigments=[0xf82f4d,0xff831b,0xffdb27,0x40da69,0x28c6e0,0x3371ed,0xb244ed];
      const brush=group(a);brush.scale.y=1+(tier-1)*.118;
      lathe(brush,leather,[[0,-.23],[.019,-.218],[.028,-.15],[.021,-.068],[.022,.053],[.033,.129],[.043,.151],[.022,.182]],12);
      lathe(brush,alloy,[[0,-.25],[.023,-.22],[.024,-.19],[.021,-.18]],12);
      for(let j=0;j<3;j++)band(brush,light(pigments[j*2+1]),-.18+j*.007,.026,.003);
      for(const y of [-.152,-.123,.089,.134])band(brush,alloy,y,y<0?.028:y<.1?.028:.037,.004);
      plate(brush,copper,.217,.069,.056,.021,0,.211,0,.003);
      poly(brush,alloy,[[-.033,.131],[-.097,.189],[.097,.189],[.033,.131]],.05,0,.005);
      plate(brush,alloy,.236,.117,.078,.011,0,.286,0,.004);
      for(const y of [.222,.24,.331])plate(brush,glint,.24,.008,.092,.003,0,y,0,.001);
      for(const s of signs){
        for(const sign of signs){
          scroll(brush,copper,.044*sign,.276,s*.042,.079*sign,.045);
          jewel(brush,teal,.091*sign,.269,s*.044,.013,.009,.004);
        }
        jewel(brush,teal,0,.291,s*.044,.048,.03,.007);
        jewel(brush,high?rose:up?blue:glint,0,.291,s*.05,.032,.019,.006);
      }
      for(let j=0;j<pigments.length;j++){
        const x=(j-3)*.033,h=.542+.018*C(j*.536-1.61)+.008*S(j*4.1),v=.44+.019*S(j*2.1),c=pigments[j];
        const tuft=group(brush,x,.34,0);
        tuft.rotation.z=-x*.48;
        const stripe=[[-.016,0],[.016,0],[.017,v-.327],[-.017,v-.312]];
        poly(tuft,silk(0xe9c595),stripe,.06);
        poly(brush,light(c),[[1.047*x-.019,v],[1.047*x+.019,v-.021],[1.104*x+.019,h-.002],[1.104*x+.008,h+.007],[1.104*x-.003,h],[1.104*x-.019,h+.006]],.064);
        for(const s of signs){
          const z=s*.034;
          for(let i=-1;i<2;i++){
            const u=x+.009*i;
            link(brush,i?0xb98346:glint,[u,.346,z],[u+.047*x,v-.004,z],.0018,.0008,4);
            const bottom=v+.012*S(i*7.9+j*2);
            const tone=i>0?white:light(c);
            link(brush,tone,[u+.047*x-.003,bottom,z],[u+.104*x+.002,h+.009*s,z],i>0?.002:.005,.001,4);
          }
        }
        orb(brush,light(c),x,v-.006,.032,.014,.026,.007,7);
        if(j===1||j===5){
          orb(brush,light(c),x,v-.043,.034,.008,.024,.005,7);
          link(brush,white,[x-.004,v-.056,.039],[x-.004,v-.026,.039],.0012);
        }
        if(up&&j%2===0){
          const y=h+.028+.022*C(j);
          orb(brush,light(c),x,y,0,.01,.016,.01,8);flare(brush,x,y,.01,.01,white);
        }
      }
      const pal=group(b,.069,.059,.081);pal.rotation.z=.193;
      pal.scale.setScalar(1+(tier-1)*.095);
      const oval=series(42,(_,j)=>{const t=j*F/42;return [.225*C(t)*(1-.085*S(t)),.171*S(t)-.014*C(2*t)]});
      const hole=series(19,(_,j)=>{const t=-j*F/19;return [-.091+.043*C(t),-.058+.031*S(t)]});
      poly(pal,silk(wood),oval,.027,0,.004,hole);
      outline(pal,up?trim:glint,oval,.018,up?.008:.0034);
      outline(pal,up?trim:glint,hole,.018,.0025);
      for(let i=0;i<5;i++){
        const grain=series(9,u=>[.004+.158*u,-.066+.031*i-.013*S(3*u+.45*i),.018]);
        line(pal,0xe0a064,grain,.0017,8);
      }
      for(const [x,y,t,c] of [[.127,-.083,.25,white],[.086,-.069,.4,light(0xef7cd9)],[.056,.056,-.14,light(0xffad42)],[-.041,.045,.5,light(0xfb6b3a)]]){
        const smear=group(pal,x,y,.02);smear.rotation.z=t;
        orb(smear,c,0,0,0,.046,.011,.006,8);
        orb(smear,c,.004,-.011,0,.032,.008,.005,7);
      }
      for(let j=0;j<pigments.length;j++){
        const t=P*1.059-j*.605,x=.182*C(t),y=.131*S(t)-.014*C(2*t);
        const dab=group(pal,x,y,.023);
        dab.rotation.z=t-.8;
        const c=pigments[j];
        orb(dab,light(c),0,0,0,.032,.028,.014,9);
        orb(dab,light(c),-.017,-.016,0,.021,.017,.009,8);
        orb(dab,light(c),-.046,-.022,0,.006,.006,.005,6);
        line(dab,white,[[-.017,.004,.011],[-.008,.01,.014],[.008,.008,.014]],.002,5);
      }
      if(up){
        star(pal,.021,.006,.025,.042,trim);
        ring(pal,alloy,.021,.006,.023,.044,.002,18);
      }
      if(high){
        for(let j=0;j<7;j++){
          const arc=series(16,u=>[.135*C(u*F+.3),.085+.419*u+j*.013,.101*S(u*F+.3)]);
          line(brush,light(pigments[j]),arc,.005,22);
        }
        for(const [j,x,y,z] of [[1,-.294,1.607,-.212],[3,.445,1.213,-.127],[5,.351,1.533,-.166]]){
          const bead=group(fx,x,y,z);bead.rotation.z=.67*S(j);
          orb(bead,light(pigments[j]),0,0,0,.029,.034,.029);
          link(bead,light(pigments[j]),[0,0,0],[0,.082,0],.029,.002);
          flare(bead,-.012,.015,.02,.022,white);
        }
      }
      break;
    }
    case 18:{ // Teacher's A+ seal. Raised glyphs remain legible from either side.
      const rim=up?trim:gold,glint=up?edge:cream;
      const violet=0x6624a7,purple=0x4c1468,grape=0x9511ce;
      const headY=.366+.029*(tier-1);
      lathe(a,violet,[[0,-.185],[.023,-.168],[.025,-.14],[.02,.078],[.037,.147],[.057,headY-.13],[.059,headY-.088]],16);
      for(const y of [-.159,-.132,.074,.103])band(a,rim,y,y<.09?.025:.03,.004);
      finial(a,rim,headY-.144,.051);
      coil(a,silk(0x9d51be),-.12,.07,.023,.0028,7);
      const stamp=group(a,0,headY,0);stamp.scale.setScalar(.89+(tier-1)*.106);
      stamp.rotation.z=-P/10;
      // A turned violet crown on the back of the stamp body, brass cartridge below.
      const crown=group(stamp,0,0,-.038);crown.rotation.x=-P/2;
      lathe(crown,violet,[[.118,0],[.148,.044],[.143,.076],[.125,.101],[.093,.121],[.08,.128],[.09,.15],[.065,.17],[0,.17]],24);
      for(const [r,y] of [[.15,.039],[.144,.071],[.089,.147]])band(crown,rim,y,r,.008,24);
      for(let j=0;j<10;j++){
        const mark=group(crown);mark.rotation.y=F*j/10;
        jewel(mark,glint,0,.097,.126,.012,.021,.011).rotation.x=-.61;
      }
      disc(stamp,violet,0,0,.002,.168,.14,32);
      for(const z of [-.056,.026,.061,.085])ring(stamp,rim,0,0,z,.168,.008,32);
      disc(stamp,rim,0,0,.068,.171,.051,32);
      for(let i=0;i<12;i++){
        const tab=group(stamp);tab.rotation.z=i*F/12;
        jewel(tab,i%2?glint:rim,0,.168,-.015,.029,.012,.023);
        jewel(tab,grape,0,.172,.057,.014,.006,.019);
      }
      disc(stamp,grape,0,0,.102,.153,.029,32);
      disc(stamp,light(purple),0,0,.12,.15,.019,32);
      ring(stamp,lavender,0,0,.131,.145,.003,32);
      // Two laurel sprays and a small four-pointed star frame the seal.
      const ink=high?yellow:light(0xffd8ff);
      for(const s of signs){
        const stem=t=>[s*.119*S(t),-.119*C(t),.134];
        line(stamp,ink,series(16,u=>stem(.19+2.59*u)),.0024,16);
        for(let j=0;j<11;j++){
          const t=.33+.241*j,sprig=group(stamp,...stem(t));
          sprig.rotation.z=s*(t-P/2);
          for(const d of signs)jewel(sprig,ink,s*d*.008,0,.001,.0048,.015,.004).rotation.z=-s*d*.62;
        }
      }
      flare(stamp,0,-.119,.135,.019,ink);
      flare(stamp,0,.119,.135,.019,ink);
      function mark(parent,scale,depth){
        const seal=group(parent,0,0,depth);seal.scale.setScalar(scale);
        const glyph=[[-.112,-.068],[-.096,-.064],[-.04,.082],[-.019,.082],[.035,-.064],[.048,-.068],[.048,-.077],[-.016,-.077],[-.016,-.068],[.001,-.064],[-.011,-.029],[-.062,-.029],[-.076,-.064],[-.059,-.068],[-.059,-.077],[-.112,-.077]];
        poly(seal,ink,glyph,.012,0,.001,[[-.058,-.012],[-.016,-.012],[-.036,.045]]);
        const cross=group(seal,.067,.022,0);
        plate(cross,ink,.083,.02,.014,.003);
        plate(cross,ink,.02,.083,.014,.003,0,0,.001);
      }
      mark(stamp,.828,.136);
      const back=group(stamp);back.rotation.y=P;mark(back,.42,.212);
      if(up){
        for(let i=0;i<6;i++){
          const t=group(stamp);t.rotation.z=i*P/3;
          jewel(t,glint,0,.174,-.014,.041,.026,.044);
          jewel(t,high?lavender:blue,0,.19,-.014,.029,.019,.028);
          jewel(t,white,-.005,.206,-.013,.006,.003,.009);
        }
        for(const s of signs)flare(stamp,.125*s,.103,.116,.027,lavender);
      }
      if(high){
        const h=halo(stamp,0xe2aeff,.243,.296,.323,30);h.position.y=.08;
        for(const v of [.7,2.83,4.25,5.77])flare(h,.243*C(v),.243*S(v),0,.037,yellow);
        for(const s of signs){
          const badge=group(fx,s*.39,1.492+.129*s,-.109);
          badge.rotation.z=s*.44;
          disc(badge,light(0x7139c9),0,0,0,.083,.011,18);
          ring(badge,rim,0,0,0,.081,.008,18);
          mark(badge,.46,.013);
        }
      }
      break;
    }
  }
  finish(parts);
}
