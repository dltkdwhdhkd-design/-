// School subjects as stylized miniature props. Palm origins are the hand joints.
// Vertical props point toward local Y. The faces of displays and shields look along Z.
import * as THREE from './three.js';

const pi = Math.PI, tau = 2*pi, X = new THREE.Vector3(0, 1, 0);
const steel=0xc6d9e6, ivory=0xfff8de, gold=0xffcb54, amber=0xdd873b,
      ink=0x202032, violet=0x7857db, copper=0xb76640, azure=0x5cdfff;
function mount(parent,child,x=0,y=0,z=0){
  child.position.set(x,y,z); parent.add(child); return child;
}
function group(p,...xyz){return mount(p,new THREE.Group(),...xyz)}
function mesh(p,g,material,...xyz){return mount(p,new THREE.Mesh(g,material),...xyz)}
function box(p,m,x,y,z,a,b,c){return mesh(p,new THREE.BoxGeometry(a,b,c),m,x,y,z)}
function sphere(p,m,x,y,z,a,b=a,c=a,n=10){
  const s=mesh(p,new THREE.SphereGeometry(1,n,Math.max(4,n/2|0)),m,x,y,z);
  s.scale.set(a,b,c);return s;
}
function gem(p,m,x,y,z,s){return mesh(p,new THREE.OctahedronGeometry(s),m,x,y,z)}
function bar(p,m,x,y,z,w,h,r=w,n=10,open=false){
  return mesh(p,new THREE.CylinderGeometry(r,w,h,n,1,open),m,x,y,z);
}
function disc(p,m,x,y,z,r,h,n=14){
  const v=bar(p,m,x,y,z,r,h,r,n);v.rotation.x=pi/2;return v;
}
function loop(p,m,x,y,z,r,width,n=20){
  return mesh(p,new THREE.TorusGeometry(r,width,5,n),m,x,y,z);
}
function segment(p,m,a,b,r,end=r,n=6){
  const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), mid=A.clone().lerp(B,.5);
  const s=bar(p,m,mid.x,mid.y,mid.z,r,A.distanceTo(B),end,n,true);
  s.quaternion.setFromUnitVectors(X,B.sub(A).normalize());return s;
}
function ribbon(p,m,v,r,steps=13,edges=4){
  const curve=new THREE.CatmullRomCurve3(v.map(a=>new THREE.Vector3(...a)));
  return mesh(p,new THREE.TubeGeometry(curve,steps,r,edges),m);
}
function polygon(p,m,pts,depth=.012,z=0){
  const path=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2(x,y)));
  path.closePath();
  return mesh(p,new THREE.ExtrudeGeometry(path,{depth,bevelEnabled:false,steps:1,curveSegments:1}),m,0,0,z-depth/2);
}
function plaque(p,m,w,h,d,b,x=0,y=0,z=0){
  const u=w/2,v=h/2;
  const result=polygon(p,m,[[-u+b,-v],[u-b,-v],[u,-v+b],[u,v-b],[u-b,v],[-u+b,v],[-u,v-b],[-u,-v+b]],d,z);
  result.position.x=x; result.position.y=y;return result;
}
function cutout(p,m,vertices,ratio,depth){
  const center=vertices.reduce((out,[x,y])=>[out[0]+x/vertices.length,out[1]+y/vertices.length],[0,0]);
  const shape=new THREE.Shape(vertices.map(([x,y])=>new THREE.Vector2(x,y)));
  const hole=new THREE.Path(vertices.slice().reverse().map(([x,y])=>new THREE.Vector2(
    center[0]+(x-center[0])*ratio,center[1]+(y-center[1])*ratio)));
  shape.holes.push(hole);
  return mesh(p,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),m,0,0,-depth/2);
}

export function props(rig,id,star=1){
  const R=rig.gearR,L=rig.gearL,root=rig.root;
  const k=1+.15*(star-1),up=star>1,high=star>2;
  const materials=new Map();
  function mat(color,kind=0){
    const key=color+'/'+kind;
    if(!materials.has(key)){
      const metal=kind===1,glow=kind===2;
      const m=new THREE.MeshStandardMaterial({
        color,metalness:metal?.37:.04,roughness:metal?.32:.55,
        emissive:glow?color:0,emissiveIntensity:glow?(high?.93:.57):0
      });
      materials.set(key,m);
    }
    return materials.get(key);
  }
  const light=c=>mat(c,2), alloy=c=>mat(c,1);
  const trim=alloy(high?gold:steel),dark=mat(ink),leather=mat(0x663e32),
        brass=alloy(gold),white=mat(ivory),ruby=mat(0xca3640);
  const rose=light(0xff6ebd),blue=light(azure),purple=light(0xaf82ff);
  const a=group(R), b=group(L);
  a.scale.setScalar(k); b.scale.setScalar(k);
  const halo=(r,y,z,material,angle=0)=>{
    const ring=loop(root,material,0,y,z,r,.009,28);ring.rotation.x=angle;return ring;
  };
  switch(id){
    case 0: { // Soup ladle
      bar(a,high?brass:mat(0xb47b4c),0,.198,0,.021,.985,.017);
      bar(a,mat(0x147f81),0,-.125,0,.024,.195);
      for(const y of [-.24,.103,.61])bar(a,trim,0,y,0,.025,.028);
      loop(a,trim,0,-.328,0,.039,.01,12);
      if(up)for(let i=0;i<3;i++)bar(a,trim,0,.315+.058*i,0,.025,.019);
      const bowl=group(a,0,.763,0);bowl.rotation.x=.85;
      const shell=mesh(bowl,new THREE.SphereGeometry(.136,16,5,0,tau,pi/2,pi/2),trim);
      shell.scale.y=.78;
      loop(bowl,trim,0,.002,0,.136,.012).rotation.x=pi/2;
      sphere(bowl,light(0xffad36),0,-.004,0,.133,.015,.132,16);
      for(let i=0;i<5;i++)sphere(bowl,i%2?white:mat(0x3aa46f),.078*Math.cos(i*2.4),.01,.078*Math.sin(i*2.4),.016,.009,.018,6);
      if(high)for(let i=0;i<3;i++)sphere(bowl,light(0xffca48),.136*Math.cos(i*tau/3),.1+i*.035,.136*Math.sin(i*tau/3),.031);
      break;
    }
    case 1: { // Orange racket with a woven oval
      const rim=up?trim:alloy(0xf27625),cords=up?light(high?0xff7423:0xffb46b):white;
      bar(a,dark,0,-.014,0,.025,.34,.023);
      bar(a,rim,0,-.18,0,.032,.03);
      for(let j=0;j<6;j++)bar(a,mat(0x58434a),0,j*.047-.13,0,.026,.009);
      bar(a,rim,0,.263,0,.017,.239,.014);
      for(const side of [-1,1])segment(a,rim,[0,.32,0],[side*.115,.462,0],.019,.015);
      const hoop=loop(a,rim,0,.645,0,.195,.023,26);hoop.scale.y=1.24;
      const edge=loop(a,alloy(0xffaa4f),0,.645,.007,.173,.007);edge.scale.y=1.24;
      for(let i=-4;i<=4;i++){
        const u=i/5;
        box(a,cords,.18*u,.645,0,.005,.445*Math.sqrt(1-u*u),.005);
      }
      for(let i=-5;i<=5;i++){
        const u=i/6;
        box(a,cords,0,.645+.22*u,.002,.36*Math.sqrt(1-u*u),.005,.005);
      }
      if(high)for(let i=-2;i<=2;i++){
        const x=.067*i;
        const y=.645+.234*Math.sqrt(1-x*x/.195/.195);
        gem(a,light(0xff8525),x,y+.029,0,.025).scale.y=2.1-Math.abs(i)*.3;
      }
      break;
    }
    case 2: { // Baton and ribbons of music
      sphere(a,mat(0xb1763a),0,-.01,0,.019,.065,.019);
      bar(a,trim,0,.048,0,.023,.019);bar(a,high?brass:white,0,.226,0,.013,.357,.006);
      gem(a,rose,0,.413,0,.024).scale.y=1.65;
      function note(p,x,y,z,m,s){
        const nn=group(p,x,y,z);nn.scale.setScalar(s);nn.rotation.z=-.22;
        sphere(nn,m,0,0,0,.036,.022,.015,7).rotation.z=.4;
        box(nn,m,.027,.058,0,.013,.118,.009);
        polygon(nn,m,[[.022,.12],[.082,.085],[.086,.059],[.026,.096]],.009);
      }
      for(let y=0;y<5;y++){
        const points=Array.from({length:14},(_,i)=>{
          const u=i/13,theta=u*tau*1.2;
          return [.195*Math.cos(theta)+.059,.34*u-.16+.017*y,.158*Math.sin(theta)];
        });
        ribbon(b,y===0||y===4?rose:light(0xffa3d7),points,y===0||y===4?.005:.003,16);
      }
      note(b,.18,-.078,.149,rose,.75);note(b,-.042,.024,.137,white,.67);
      if(up)ribbon(b,trim,[[.24,.1,.09],[.32,.227,.05],[.12,.26,-.05],[-.07,.174,-.11]],.008);
      if(high)for(let i=-2;i<=2;i++)note(root,.54*Math.sin(i*.67),1.33+.495*Math.cos(i*.67),-.18,i%2?rose:brass,1);
      break;
    }
    case 3: { // A pair of floating drafting triangles
      const rule=(g,sign,size=1)=>{
        const h=group(g);h.scale.setScalar(size);if(sign<0)h.rotation.x=pi;
        const corners=[[0,.06],[.294,.266],[0,.60]];
        cutout(h,mat(0x2466d5),corners,.54,.032);
        cutout(h,high?brass:blue,[[.014,.091],[.27,.266],[.014,.557]],.72,.038);
        for(let i=0;i<12;i++){
          const x=i%3===0?.035:.021;
          box(h,white,x/2,.113+.035*i,.021,x,.005,.003);
        }
        for(const [x,y] of corners)gem(h,up?trim:blue,x,y,.0,.021);
      };
      rule(b,1);rule(b,-1);bar(b,dark,0,0,0,.023,.16);
      for(const y of [-.075,.075])bar(b,trim,0,y,0,.028,.017);
      if(up){
        gem(b,blue,0,.104,.018,.044);
        for(const side of [-1,1]){
          const h=group(root,.28*side,1.42,-.14);h.rotation.z=-side*.59;
          rule(h,1,.32);
        }
      }
      rig.string=group(b);rig.string.name='bowstring';
      for(const s of [-1,1])segment(rig.string,light(0xc9f9ff),[0,s*.60,0],[-.40,0,0],.004);
      rig.string.scale.x=.18;
      break;
    }
    case 4: { // Drawing compass with an independently opening arm
      bar(a,dark,0,.052,0,.026,.185);
      const pivot=group(a,0,.03,0);
      rig.compass=group(pivot);rig.compass.name='compass';rig.compass.rotation.z=-.22;
      const leg=(g,pen)=>{
        const z=pen?.02:-.02;
        box(g,trim,0,-.31,z,.042,.605,.032);
        box(g,mat(0x2c4c75),0,-.31,z+.018,.014,.48,.008);
        bar(g,trim,0,-.585,z,.032,.068);
        bar(g,pen?blue:alloy(steel),0,-.681,z,.003,.158,.024,8);
        if(pen&&high)gem(g,blue,0,-.778,z,.025).scale.y=2.4;
      };
      pivot.rotation.z=.085;leg(pivot,false);leg(rig.compass,true);
      disc(a,trim,0,.018,.025,.068,.098);
      disc(a,mat(0x285ebe),0,.018,.077,.046,.015);
      gem(a,blue,0,.018,.094,.031);
      if(up){
        for(let i=0;i<8;i++){
          const ang=i*pi/4;
          box(a,trim,.068*Math.sin(ang),.018+.068*Math.cos(ang),.043,.026,.023,.036).rotation.z=-ang;
        }
        const arc=high?tau:pi;
        const dial=mesh(root,new THREE.TorusGeometry(.415,.017,5,30,arc),high?brass:blue,0,1.346,-.244);
        for(let i=0;i<(high?36:19);i++){
          const angle=i*pi/18;
          box(root,trim,.38*Math.cos(angle),1.346+.38*Math.sin(angle),-.244,i%3===0?.064:.035,.01,.012).rotation.z=angle;
        }
      }
      break;
    }
    case 5: { // Gavel and raised cartography
      bar(a,mat(0x955626),0,.12,0,.025,.455,.019);
      bar(a,trim,0,-.102,0,.03,.028);
      const top=group(a,0,.338,0);top.rotation.z=pi/2;
      bar(top,high?brass:mat(0x7f4125),0,0,0,.059,.22);
      for(const s of [-1,1]){
        bar(top,trim,0,s*.065,0,.063,.018);
        bar(top,alloy(0xa76b29),0,s*.103,0,.067,.034);
      }
      const globe=group(b,0,-.014,.115);
      disc(globe,mat(0x25404c),0,0,-.026,.342,.071,22);
      sphere(globe,mat(0x12616b),0,0,0,.342,.342,.111,16);
      loop(globe,trim,0,0,.006,.339,.022,28);
      loop(globe,brass,0,0,.048,.304,.008,24);
      const front=(x,y)=>.117*Math.sqrt(Math.max(0,1-(x*x+y*y)/.342/.342));
      function land(v){
        const points=v.map(([x,y])=>new THREE.Vector2(x,y));
        const coords=v.flatMap(([x,y])=>[x,y,front(x,y)+.009]);
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
        g.setIndex(THREE.ShapeUtils.triangulateShape(points,[]).flat());g.computeVertexNormals();
        mesh(globe,g,alloy(0xffbb49));
      }
      land([[-.245,.131],[-.14,.208],[-.066,.195],[-.04,.125],[-.093,.089],[-.135,.013],[-.196,.058]]);
      land([[-.134,.006],[-.051,-.016],[-.04,-.061],[-.104,-.124],[-.138,-.222],[-.16,-.149],[-.177,-.062]]);
      land([[.006,.14],[.107,.208],[.217,.148],[.263,.081],[.148,.099],[.143,.007],[.079,.063],[.006,.076]]);
      land([[.009,.068],[.084,.023],[.122,-.035],[.078,-.162],[.033,-.129],[.005,-.06],[-.026,-.02]]);
      land([[.14,-.133],[.232,-.093],[.238,-.149],[.164,-.175]]);
      for(const j of [-1,0,1]){
        const u=.146*j;
        const v=Array.from({length:11},(_,i)=>{
          const angle=(i-5)*.231;const y=.324*Math.sin(angle);
          const x=u*Math.cos(angle);
          return [x,y,front(x,y)+.016];
        });
        ribbon(globe,brass,v,.004,12);ribbon(globe,brass,v.map(([x,y,z])=>[y,x,z]),.004,12);
      }
      if(up)loop(globe,trim,0,0,.014,.399,.008,26).rotation.x=.47;
      if(high)loop(globe,brass,0,0,.014,.398,.009,26).rotation.y=.56;
      break;
    }
    case 6: { // Calligraphy brush
      bar(a,mat(0xc59e63),0,.003,0,.023,.748,.03);
      for(const y of [-.35,-.133,.09,.298])bar(a,trim,0,y,0,.032,.024);
      bar(a,trim,0,.369,0,.035,.079,.07);
      bar(a,white,0,.434,0,.069,.063,.082);
      const hair=group(a,0,.448,0);
      const rings=[[.077,0],[.092,.095],[.063,.20],[.025,.312],[.002,.43]];
      const g=new THREE.LatheGeometry(rings.map(([x,y])=>new THREE.Vector2(x,y)),12);
      const pos=g.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)-.092*Math.pow(pos.getY(i)/.43,3));
      g.computeVertexNormals();mesh(hair,g,dark);
      for(let j=-2;j<=2;j++){
        const x=.035*j;
        ribbon(hair,j===2&&high?brass:light(0xc22341),[[x,.007,.068-Math.abs(x)*.52],[x,.1,.086-Math.abs(x)*.5],[x*.65-.01,.22,.056-Math.abs(x)*.3],[-.045,.35,.016],[-.093,.426,.002]],.005,8);
      }
      if(up){
        loop(a,trim,0,-.4,0,.046,.01,13);
        gem(a,ruby,0,-.465,0,.026);
        bar(a,ruby,0,-.535,0,.035,.109,.014,9);
      }
      if(high)for(let i=0;i<4;i++){
        const s=i%2?1:-1;
        const page=group(root,s*(i<2?.43:.55),i<2?1.41:1.12,-.18);
        page.rotation.z=s*(i<2?-.28:.36);
        box(page,light(0xffdfac),0,0,0,.144,.205,.007);
        for(let j=-2;j<=2;j++)box(page,ruby,.027*j,0,.005,.003,.161,.002);
        for(let j=-3;j<=3;j++)box(page,ruby,0,.027*j,.005,.109,.003,.002);
      }
      break;
    }
    case 7: { // Feather pen and a glowing open book
      bar(a,brass,0,.039,0,.009,.217,.006);
      gem(a,light(0xff675c),0,-.073,0,.014).scale.y=1.8;
      polygon(a,white,[[0,.052],[-.047,.111],[-.028,.106],[-.052,.15],[-.045,.199],[-.024,.182],[-.034,.205],[-.01,.262],[.024,.227],[.028,.196],[.016,.172],[.038,.183],[.032,.135],[.025,.111],[.011,.12]],.009);
      segment(a,brass,[0,.043,.006],[-.009,.24,.006],.005,.002);
      const book=group(b,0,.124,0); book.rotation.x=.31;
      for(const s of [-1,1]){
        const half=group(book);half.rotation.z=s*.22;
        box(half,high?brass:mat(0x8e2a25),s*.106,0,0,.212,.023,.286);
        box(half,brass,s*.106,.013,0,.208,.007,.281);
        box(half,white,s*.101,.034,0,.194,.031,.267);
        box(half,light(0xffebb4),s*.1,.054,0,.197,.013,.266);
        for(let i=0;i<5;i++)box(half,alloy(0xbd9254),s*.103,.062,.04*i-.08,.11+.014*(i%2),.002,.005);
        if(up)box(half,trim,s*.199,.005,.142,.027,.035,.012);
      }
      disc(book,brass,0,.005,0,.021,.289,9);
      box(book,ruby,0,.016,.142,.025,.01,.104);
      if(up)for(let i=-1;i<=1;i++){
        const page=group(b,.17*i,.296-.04*Math.abs(i),-.028);
        page.rotation.set(-.32,.24*i,-.34*i);
        box(page,high?light(0xffc24c):white,0,0,0,.092,.118,.005);
        for(let j=-1;j<=1;j++)box(page,mat(0xab6541),0,.019*j,.003,.06,.004,.002);
      }
      if(high){
        const crescent=[...Array.from({length:19},(_,j)=>[.48*Math.cos(pi*.4+pi*1.2*j/18),.48*Math.sin(pi*.4+pi*1.2*j/18)]),
          ...Array.from({length:19},(_,j)=>[.13+.44*Math.cos(pi*1.5-pi*j/18),.44*Math.sin(pi*1.5-pi*j/18)])];
        const moon=polygon(root,light(0xffcf64),crescent,.017,-.22);moon.position.y=1.26;moon.rotation.z=.56;
      }
      break;
    }
    case 8: { // Megaphone
      const horn=group(a,0,-.104,.123);
      bar(a,dark,0,-.014,0,.023,.147);
      const mouth=group(horn);mouth.rotation.x=pi/2;
      bar(mouth,mat(0x59408e),0,-.049,0,.068,.289,.076,12);
      bar(mouth,white,0,.124,0,.076,.173,.098,14);
      bar(mouth,white,0,.352,0,.097,.288,.181,16,true);
      for(const y of [-.179,.091,.164])bar(mouth,up?trim:mat(violet),0,y,0,y<0?.075:y<.1?.093:.103,.032);
      bar(mouth,mat(0x502d8d),0,.375,0,.075,.246,.174,16,true).material.side=THREE.DoubleSide;
      bar(mouth,mat(0x391955),0,.272,0,.083,.012,.083,14);
      bar(mouth,trim,0,.344,0,.028,.152,.041,12);
      bar(mouth,purple,0,.421,0,.043,.009,.043,12);
      loop(horn,high?brass:alloy(0x8051d7),0,0,.485,.18,.025,24);
      loop(horn,purple,0,0,.493,.16,.009,24);
      for(const s of [-1,1]){
        const dial=disc(horn,trim,.072*s,0,.012,.033,.025);
        dial.rotation.y=pi/2;
      }
      if(high)loop(horn,purple,0,0,.574,.203,.009);
      if(up)for(let i=0;i<star-1;i++){
        const mini=group(root,i===0?.391:-.422,i===0?1.422:1.29,-.09);mini.rotation.z=i===0?-.15:.17;
        plaque(mini,trim,.16,.16,.105,.026);plaque(mini,dark,.146,.146,.115,.021);
        disc(mini,mat(0x342353),0,0,.061,.054,.012);
        loop(mini,purple,0,0,.071,.048,.006,12);
        disc(mini,trim,0,0,.075,.022,.01,9);
      }
      break;
    }
    case 9: { // Audio tower
      bar(a,dark,0,.135,0,.017,.392,.01);
      bar(a,trim,0,.021,0,.021,.016);
      gem(a,purple,0,.341,0,.024).scale.y=1.8;
      const cabinet=group(b,.025,-.055,.151);
      plaque(cabinet,trim,.547,1.032,.106,.048);
      plaque(cabinet,mat(0x392658),.504,.98,.078,.04,0,0,.026);
      for(const y of [-.173,.213]){
        const r=y<0?.168:.117;
        disc(cabinet,dark,0,y,.07,r+.022,.041,18);
        loop(cabinet,high?brass:alloy(0x956bee),0,y,.097,r,.016,20);
        const cone=bar(cabinet,mat(0x453650),0,y,.09,r*.31,.03,r*.92,16,true);
        cone.rotation.x=pi/2;
        loop(cabinet,purple,0,y,.106,r*.81,.006,18);
        sphere(cabinet,mat(0x675187),0,y,.092,r*.42,r*.42,.039);
        loop(cabinet,trim,0,y,.11,r*.39,.005,14);
      }
      for(const x of [-.212,.212]){
        for(const y of [-.44,.44])disc(cabinet,trim,x,y,.067,.014,.014,7);
        box(cabinet,trim,.49*x,0,-.082,.022,.238,.024);
        for(const y of [-.101,.101])box(cabinet,dark,.49*x,y,-.071,.024,.034,.064);
      }
      for(let i=0;i<3;i++)box(cabinet,trim,0,-.41-.025*i,.069,.16,.008,.01);
      for(let i=-3;i<=3;i++){
        const h=up?.053+.052*(.5+.5*Math.cos(i*1.9)):.012;
        box(cabinet,purple,.052*i,up?.51+h/2:.417,.072,.032,h,.019);
      }
      break;
    }
    case 10: { // Bronze leaf-shaped relics with turquoise inlays
      for(const hand of [a,b]){
        const leaf=alloy(high?0xffbf51:0xb08d57),verdigris=alloy(0x5fa89a);
        bar(hand,leather,0,0,0,.021,.153);
        loop(hand,trim,0,-.103,0,.033,.009,12);
        bar(hand,up?trim:leaf,0,.076,0,.033,.033);
        const shape=[[0,.074],[.043,.14],[.054,.225],[.036,.304],[0,.413],[-.036,.304],[-.054,.225],[-.043,.14]];
        polygon(hand,leaf,shape,.023);
        for(const side of [-1,1]){
          polygon(hand,verdigris,[[0,.131],[.043,.222],[0,.373],[-.043,.222]],.005,.014*side);
          for(const z of [-1,1])segment(hand,high?brass:leaf,[0,.161,.019*side],[z*.037,.24,.019*side],.007,.004);
          segment(hand,up?trim:leaf,[0,.117,.018*side],[0,.38,.017*side],.013,.002,8);
          gem(hand,high?light(0xffd15e):verdigris,0,.092,.03*side,.022);
        }
      }
      if(high){
        const clock=halo(.41,.88,-.025,light(0xffbf52),pi/2-.25);
        for(let i=0;i<24;i++){
          const u=i*tau/24;
          box(clock,brass,.413*Math.cos(u),.413*Math.sin(u),0,i%4?.034:.071,.01,.018).rotation.z=u;
        }
      }
      break;
    }
    case 11: { // Alchemist's flask and single floating vial
      const liquid=light(high?0xb9ff3f:0x66e844);
      const glass=mat(0x8be8db);
      bar(a,glass,0,.004,0,.032,.159,.028,12);
      bar(a,trim,0,.077,0,.037,.017);
      bar(a,mat(0xa37543),0,.094,0,.026,.036,.029);
      sphere(a,glass,0,-.122,0,.097,.102,.097,14);
      mesh(a,new THREE.SphereGeometry(.103,14,6,0,tau,1.34,pi-1.34),liquid,0,-.122,0);
      loop(a,high?brass:light(0xbaffd3),0,-.097,0,.098,.005,15).rotation.x=pi/2;
      sphere(a,white,-.044,-.084,.078,.013,.025,.006,6).rotation.z=-.52;
      sphere(a,white,.037,-.172,.084,.01,.011,.008,6);
      bar(b,glass,0,.009,0,.024,.182,.024,10);
      bar(b,light(0xffd546),0,-.036,0,.025,.106,.025);
      sphere(b,light(0xffd546),0,-.092,0,.024);
      bar(b,trim,0,.099,0,.032,.016);
      bar(b,mat(0x765032),0,.117,0,.022,.022);
      if(high){
        for(let j=0;j<2;j++){
          const h=group(root,j===0?.367:-.332,j===0?1.51:1.287,-.024);h.rotation.z=j===0?.12:-.62;
          sphere(h,mat(0x3da980),0,0,0,.045);
          for(const s of [-1,1]){
            segment(h,trim,[0,0,0],[s*.091,.054,0],.012);
            sphere(h,liquid,s*.091,.054,0,.031);
          }
        }
      }
      break;
    }
    case 12: { // Copper windings and horseshoe magnets
      for(const [fist,arm] of [[a,rig.foreR],[b,rig.foreL]]){
        const winding=group(arm,0,-.147,0);
        winding.scale.set(1+(k-1)*.48,1+(k-1)*.14,1+(k-1)*.48);
        bar(winding,alloy(0x4a4e5d),0,0,0,.077,.211,.093,12);
        for(const s of [-1,1])bar(winding,trim,0,s*.089,0,s===1?.104:.095,.035,undefined,12);
        for(let j=-1;j<=1;j++){
          bar(winding,alloy(copper),0,.042*j,0,.094,.037,undefined,12);
          bar(winding,alloy(0xef9651),0,.042*j+.008,0,.095,.009,undefined,12);
        }
        const head=group(fist,0,.005,.039);
        plaque(head,alloy(0x34465a),.168,.168,.128,.036);
        const rim=alloy(high?gold:0xa6b4c1);
        polygon(head,rim,[[-.111,.09],[-.111,-.049],[-.061,-.104],[.061,-.104],[.111,-.049],[.111,.09],[.042,.09],[.042,-.023],[.018,-.042],[-.018,-.042],[-.042,-.023],[-.042,.09]],.107,.071);
        for(const s of [-1,1]){
          box(head,s===-1||high?mat(0xe0433b):alloy(steel),s*.076,.046,.073,.071,.106,.111);
          box(head,s===1&&!high?blue:light(0xff5742),s*.076,.099,.075,.071,.012,.11);
        }
        gem(head,blue,0,.018,.075,.032);
      }
      if(high)for(let j=0;j<4;j++){
        const u=j*pi/2;
        sphere(root,alloy(steel),.523*Math.cos(u+.32),.9+.314*Math.sin(u),.39*Math.sin(u+.32),.044);
      }
      break;
    }
    case 13: { // Karuta with a geometric crest instead of text
      function card(parent,x,y,z,angle,index){
        const sheet=group(parent,x,y,z);sheet.rotation.z=angle;
        const rim=high?brass:up?purple:mat(0x536ae0);
        plaque(sheet,rim,.104,.151,.008,.009);
        plaque(sheet,index%2?mat(0x323e90):white,.09,.135,.006,.007,0,0,.005);
        for(const off of [-1,1]){
          const star=gem(sheet,off<0?blue:index%2?light(0xc8dfff):rim,0,0,.009*off,.031);
          star.scale.set(.81,1.34,.2);star.rotation.z=.08;
          for(const d of [-1,1])box(sheet,off<0||index%2?white:brass,0,.05*d,.009*off,.041,.005,.002);
        }
        return sheet;
      }
      for(let i=-1;i<=1;i++)card(a,i*.052,.086-.018*Math.abs(i),i*.012,-i*.49,i+1);
      rig.cards=[];
      const num=high?12:up?8:5;
      for(let i=0;i<num;i++){
        const angle=high?tau*i/num:up?(i/(num-1)-.5)*3.6:tau*i/num+.37;
        const x=(up?.53:.495)*Math.sin(angle),y=up?1.245+.519*Math.cos(angle):1.02+.303*Math.cos(angle);
        const z=up?-.202:-.329*Math.cos(angle);
        const carrier=group(root,x,y,z);
        carrier.name='float_'+String(i+1).padStart(2,'0');
        carrier.userData.home=[x,y,z];rig.cards.push(carrier);
        card(carrier,0,0,0,up?-angle:angle*.27,i);
      }
      break;
    }
  }
}
