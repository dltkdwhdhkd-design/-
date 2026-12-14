// Original figurine sculpts. Work in millimetres in the facial coordinate system.
import * as THREE from './three.js'
const PI=Math.PI,TAU=2*PI,{sin,cos}=Math
const tints=['#0E9A9A','#E2641A','#D63F8C','#2F74E0','#2F74E0','#C08400','#D9483F','#D9483F','#7D52E6','#7D52E6','#9A5A22','#16996A','#16996A','#4C62D8']
const locks=['#4a3428','#6b6763','#2b2523','#4a3428','#2b2523','#3a2a22','#c9cbd0','#6b4a34','#2b2523','#4a3428','#6b4a34','#2b2523','#3a2a22','#2b2523']
const pupils=['#914a20','#824226','#95516c','#2b68ad','#436c94','#a36723','#716252','#a14432','#854497','#764ea5','#945625','#268662','#426b61','#5657ac']
const cross=(a,b,k)=>new THREE.Color(a).lerp(new THREE.Color(b),k)
const v3=p=>new THREE.Vector3(...p)
const textures=new Map()
function portrait(id,star){
  const key=id+(star===3?14:0)
  if(textures.has(key))return textures.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=384
  const c=canvas.getContext('2d')
  c.scale(384/340,384/340);c.translate(170,310);c.scale(1,-1)
  c.lineCap='round';c.lineJoin='round'
  const curve=(pts,color,w,fill)=>{
    c.beginPath();c.moveTo(...pts[0])
    for(const a of pts.slice(1)){
      if(a.length===6)c.bezierCurveTo(...a)
      else if(a.length===4)c.quadraticCurveTo(...a)
      else c.lineTo(...a)
    }
    if(fill){c.fillStyle=fill;c.fill()}
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  }
  const blob=(x,y,w,h,col,rot=0)=>{
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,rot,0,TAU);c.fill()
  }
  const shade=(x,y,w,h,col)=>{
    c.save();c.translate(x,y);c.scale(w,h)
    const m=c.createRadialGradient(0,0,0,0,0,1)
    m.addColorStop(0,col);m.addColorStop(1,col.slice(0,7)+'00')
    blob(0,0,1,1,m);c.restore()
  }
  const firm=[1,2,6,11,12].includes(id)
  const line=firm?'#361f24':'#391d28'
  const skin=c.createLinearGradient(0,260,0,-30)
  skin.addColorStop(0,'#d18c64');skin.addColorStop(.32,'#f5c49f')
  skin.addColorStop(.52,'#ffe4c6');skin.addColorStop(.83,'#ffdbbd');skin.addColorStop(1,'#eeaa85')
  c.fillStyle=skin;c.fillRect(-170,-30,340,340)
  shade(0,81,16,13,'#e17e55ad')
  shade(0,95,9,21,'#fff5cfbf')
  curve([[-3,77],[2,75,6,79]],'#bd6c4c99',2)
  const tilt=[-4,9,5,7,1,8,8,-5,8,9,0,7,2,5][id]
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    shade(76,75,52,25,firm?'#ed7f5837':'#f179737b')
    shade(54,145,51,28,'#b64a412a')
    if(!firm)blob(76,81,5,1.7,'#fff7da88')
    c.translate(55,117)
    const h=[21,15,17,22,21,19,12,17,19,17,25,17,17,23][id]
    c.save();c.rotate(tilt*.017)
    if(id===3&&side===-1){
      curve([[-28,-3],[8,16,36,-6]],line,6)
      curve([[29,-2],[40,1]],line,3)
    }else{
      const top=[[-30,-4],[-19,h,15,h*1.51,31,h*.36]]
      const down=[[28,-h,9,-h*1.23,-12,-h*.77],[-25,-h*.49,-30,-4]]
      c.save()
      curve([...top,...down],null,0,'#fff9eb');c.clip()
      const iris=c.createLinearGradient(0,h,0,-h)
      iris.addColorStop(0,'#231b23');iris.addColorStop(.4,'#3e2d32')
      iris.addColorStop(.8,pupils[id]);iris.addColorStop(1,star===3?tints[id]:'#e9ae6f')
      blob(0,2,firm?16.5:19,h+4,line)
      blob(0,2,firm?15:17.5,h+2,iris)
      blob(-1,3,firm?8.2:9.5,h*.68,'#241d2b')
      blob(1,-h*.73,firm?8:10,2.6,star===3?'#eeffff':'#fff1b5a8',.1)
      blob(-side*7,h*.48,firm?4.2:5.1,firm?4.4:5.8,'#fffefb')
      blob(side*10,-h*.37,2.4,2.4,star===3?'#eaffff':'#fffaffca')
      c.restore()
      curve(top,line,firm?4:6)
      curve([[9,h],[24,h*1.05,40,h*.87],[31,-2],[27,h*.38]],null,0,line)
      curve([[30,h*.21],[28,-h,12,-h*.9]],firm?'#82432a':'#683331',2)
      if(!firm)curve([[29,h*.46],[38,h*.58,42,h*.69]],line,2.6)
      if(id===6)curve([[34,-4],[41,-8]],'#b97659',1.9)
    }
    c.restore()
    const a=(id===8&&side===1?55:firm?37:41),b=tilt*.95
    const color=id===6?'#857e7a':id===1?'#4a3732':locks[id]
    const th=id===1?11:firm?8:5
    curve([[-28,a-b],[4,a+9,18,a+6+b,34,a-1+b],[12,a+th+12+b,1,a+th+10,-29,a+th-b],[-32,a-b+3,-28,a-b]],null,0,color)
    c.restore()
  }
  const grin=[1,10,13].includes(id)
  const smile=[9,11,6,9,5,1,7,10,10,0,12,12,4,11][id]
  const slant=[1,3,8,11].includes(id)?5:0
  const w=grin?27:22
  const outline=[[-w,42+smile*.55],[1,42-smile*.64,w,42+smile*.6+slant]]
  if(!firm)shade(0,41,30,9,'#dc665b83')
  if(grin){
    const low=id===1?20:16
    curve([...outline,[6,low,-7,low,-w,42+smile*.55]],'#793330',2.4,'#993b36')
    curve([...outline,[4,31,-9,30,-w,42+smile*.55]],null,0,'#fff9f0')
    if(id!==1)blob(0,29,9,2.7,'#ed8e7b')
  }
  curve(outline,firm?'#693e33':'#8b3738',firm?3.2:3.7)
  if(!grin)blob(1,35,6,1.4,'#fff1d4')
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.name='T'+String(id+1).padStart(2,'0')+'_face_'+(star===3?'bright':'base')
  textures.set(key,map)
  return map
}

function grid(cols,rows,point){
  const vertices=[], uv=[], indices=[]
  for(let r=0;r<=rows;r++)for(let j=0;j<=cols;j++){
    const [x,y,z,u,v]=point(j/cols,r/rows,r)
    vertices.push(x,y,z);uv.push(u??j/cols,v??r/rows)
    if(j&&r){
      const p=vertices.length/3-1, q=p-cols-1
      indices.push(q-1,q,p,p,p-1,q-1)
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
function shape(id){
  const rings=[
    [-25,8,8,62],[-20,35,32,49],[-7,64,61,33],[10,86,86,20],[28,98,102,12],
    [45,110,112,9],[61,116,119,6],[72,121,122,5],[78,123,124,5],[84,125,125,5],
    [91,127,126,4],[103,131,130,2],[117,133,133,0],[133,134,136,-1],[150,134,137,-3],
    [175,132,136,-4],[202,127,131,-5],[231,114,118,-7],[260,92,93,-7],
    [281,69,70,-7],[295,43,42,-8],[302,1,1,-8]
  ]
  return grid(40,rings.length-1,(f,_,i)=>{
    let [y,w,l,z]=rings[i]
    const a=(f-.5)*TAU,front=cos(a)>0
    if([1,6,12].includes(id))w*=1.02+Math.max(0,(100-y)/100)*.07
    const x=sin(a)*w
    const nose=front?Math.exp(-x*x/1024-(y-84)**2/205)*12:0
    const dz=front?Math.pow(Math.max(0,cos(a)),.84):cos(a)
    return [x,y,z+l*dz+nose,.5+(front?x:Math.sign(a)*155)/340,(y+30)/340]
  })
}
export function head(rig,id,star=1){
  const root=new THREE.Group()
  rig.head.add(root);root.scale.set(.00085,.00095,.00089)
  const mats=new Map()
  const hair=locks[id],subject=tints[id]
  const shade=cross(hair,'#120d18',.39)
  const sheen=cross(hair,id===6?'#fff7e7':'#d69f92',id===6?.45:id===1?.26:.088)
  const hairMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45})
  const glow=(color)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.72})
  const silver='#d3dbe3',gold='#f7c843',trim=star===3?gold:silver
  const metal=(s)=>material(s,.48,.25)
  function material(c,m=0,r=.73){
    if(c?.isMaterial)return c
    const key=(c.isColor?c.getHexString():c)+','+m
    if(!mats.has(key))mats.set(key,new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m}))
    return mats.get(key)
  }
  function mesh(g,color,x=0,y=0,z=0,a=0,b=0,d=0){
    const o=new THREE.Mesh(g,material(color))
    o.position.set(x,y,z);o.rotation.set(a,b,d)
    root.add(o);return o
  }
  function oval(x,y,z,w,h,l,c,rz=0,rx=0,ry=0){
    const o=mesh(new THREE.SphereGeometry(1,w>25?12:8,w>25?7:5),c,x,y,z,rx,ry,rz)
    o.scale.set(w,h,l);return o
  }
  function box(x,y,z,w,h,l,c,rx=0,ry=0,rz=0){
    return mesh(new THREE.BoxGeometry(w,h,l),c,x,y,z,rx,ry,rz)
  }
  function cord(points,r,c,closed=false){
    const p=new THREE.CatmullRomCurve3(points.map(v3),closed)
    return mesh(new THREE.TubeGeometry(p,Math.max(6,Math.round(points.length*1.32)),r,5,closed),c)
  }
  // A curved lock has an elliptical cross-section and tapered ends.
  function lock(points,w,c=hair,depth=.66,high=false){
    const line=new THREE.CatmullRomCurve3(points.map(v3))
    const steps=points.length*2
    const frames=line.computeFrenetFrames(steps,false)
    const geo=grid(8,steps,(f,t,i)=>{
      const a=f*TAU
      const v=line.getPointAt(t)
      const k=w*(.02+Math.pow(sin(PI*t),.60)*(1.27-.53*t))
      v.addScaledVector(frames.normals[i],k*cos(a))
      v.addScaledVector(frames.binormals[i],k*sin(a)*depth)
      return v.toArray()
    })
    if(c.isMaterial){mesh(geo,c);return}
    const color=new THREE.Color(c)
    const normals=geo.attributes.normal, positions=geo.attributes.position
    const shades=[]
    const point=new THREE.Vector3(),normal=new THREE.Vector3()
    const tipColor=star===3?new THREE.Color(subject):sheen
    const rimColor=id===6?new THREE.Color('#fff4e6'):cross(color,'#f6cda2',.15)
    // Smooth, broad reflections following each lock. Tint the last fifth of the lock.
    for(let i=0;i<positions.count;i++){
      const t=geo.attributes.uv.getY(i)
      point.fromBufferAttribute(positions,i)
      point.y=(point.y-140)*.74
      const light=Math.max(0,point.normalize().dot(normal.fromBufferAttribute(normals,i)))
      const streak=Math.exp(-((t-.39)**2)/.019)
      const tint=color.clone().multiplyScalar(.86+.19*light)
      tint.lerp(rimColor,(high?.48:.22)*light**4*streak)
      tint.lerp(tipColor,(star===3?.54:.38)*Math.max(0,5*t-3.84))
      shades.push(tint.r,tint.g,tint.b)
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(shades,3))
    mesh(geo,hairMat)
  }
  function loop(x,y,z,w,h,r,c,rect=false,slant=0){
    const pts=[]
    for(let i=0;i<16;i++){
      const a=TAU*i/16
      const f=n=>rect?Math.sign(n)*Math.pow(Math.abs(n),.48):n
      const X=w*f(cos(a))
      pts.push([x+X,y+h*f(sin(a)),z-slant*X])
    }
    cord(pts,r,c,true)
  }
  mesh(shape(id),new THREE.MeshStandardMaterial({map:portrait(id,star),roughness:.84}))
  for(const s of [-1,1]){
    oval(130*s,102,-4,19,29,17,'#fbcda8',-s*.18)
    oval(137*s,103,7,9,17,8,'#e8a387',-s*.18)
    if([0,4,5,7,8,10,13].includes(id))oval(133*s,79,11,6,9,6,metal(gold))
  }
  mesh(grid(32,8,(f,h)=>{
    const a=(f-.5)*TAU
    const bottom=-.20+.39*cos(a)+.35*Math.pow(Math.max(cos(a),0),4.2)+.16*Math.exp(-((cos(a)-.05)**2)/.092)
    const theta=bottom+(PI/2-bottom)*h
    const y=132+sin(theta)*(id===1?181:188)
    return [151*cos(theta)*sin(a),y,-14+cos(theta)*154*cos(a)]
  }),shade)
  const sidePart=[-12,0,-23,9,-34,4,0,-19,-25,36,20,18,-20,18][id]
  const custom=[1,6,11,12].includes(id)
  const splay=[4,5,7,13].includes(id)
  function segment(n,parent,xyz){
    const g=new THREE.Bone()
    g.name='hair_0'+n
    g.position.set(...xyz).multiply(root.scale)
    const anchor=n===1?rig.head:parent.parent
    anchor.add(g)
    rig.joints?.push(g)
    rig[n===1?'hair':'hair'+n]=g
    const group=new THREE.Group()
    group.scale.copy(root.scale);g.add(group)
    return group
  }
  // Arrange overlapping, tapered side locks around a swept part.
  for(const s of [-1,1]){
    const temple=id===1?'#aca7a1':id===6?'#b5bbc4':hair
    lock([[30*s,292,8],[110*s,252,47],[137*s,175,54],[137*s,90,34]],id===1?24:34,temple,.76)
    lock([[75*s,266,13],[137*s,196,-25],[140*s,136,-61],[107*s,58,-95]],splay?39:28,hair,.82,true)
    if(!custom){
      const z=id===10?164:142
      const low=[2,9,10,13].includes(id)
      const x=sidePart
      lock([[x-17*s,290,47],[x+47*s,293,88],[106*s,259,85],[137*s,177,53],[127*s,117,38]],41,hair,.86,true)
      lock([[x-3*s,291,72],[x+28*s,266,118],[86*s,222,z-22],[126*s,179,93],[143*s,133,53]],32,hair,.66,true)
      const f=low?36:0
      lock([[x,270,105],[x+20*s,238,132],[68*s,211-f*.52,132],[107*s,165-f*.5,101]],low?23:14,low?hair:sheen,.68)
      if([0,3,4,5,7,8,13].includes(id)){
        const right=id===4&&s===-1
        if(!right)lock([[76*s,224,101],[123*s,159,94],[122*s,103,84],[129*s,61,72],[107*s,16,80]],id===8?9:17,hair,.65,true)
      }
    }
    if(splay){
      const bottom=id===4?22:id===13?-65:id===5?-290:-54
      if(id===7){
        lock([[74*s,273,-43],[151*s,176,-35],[131*s,108,-59],[164*s,49,-64],[151*s,-11,-60],[165*s,-64,-88]],47,hair,.91,true)
        lock([[82*s,250,74],[148*s,153,55],[138*s,96,48],[165*s,40,56],[136*s,-20,61],[139*s,-67,59]],26,hair,.8,true)
      }else{
        lock([[85*s,250,-23],[141*s,155,-52],[153*s,68,-47],[137*s,bottom+20,-58],[108*s,bottom,-76]],47,hair,.91,true)
        if(id!==5)lock([[105*s,212,65],[144*s,112,29],[144*s,43,38],[118*s,bottom,40],[84*s,bottom-8,12]],35,hair,.8,true)
      }
    }
  }
  if(splay){
    for(let i=-2;i<=2;i++){
      const x=i*53,bottom=id===5?-345:id===13||id===7?-80:4
      lock([[x*.59,270,-62],[x,170,-130+Math.abs(i)*16],[x,67,-145+Math.abs(i)*18],[x*1.15,bottom+58,-166+Math.abs(i)*24],[x*1.2+22,bottom+8*sin(i*4),-155]],58,i%2?hair:shade,.77)
    }
  }
  if(id===0){
    // Turquoise headscarf, nape bun and two folded ribbon ends.
    oval(0,71,-171,64,55,55,hair)
    oval(0,212,-65,143,127,133,subject,.0,-.41)
    // Folded cloth has a broad strip with rounded upper and lower seams.
    function band(u,v){
      const a=u*TAU
      return [(177+7*sin(v*PI)-6*v)*sin(a),186+70*cos(a)+v*47,
              -13+(179+8*sin(v*PI)-11*v)*cos(a)]
    }
    mesh(grid(32,5,band),subject)
    for(const v of [.05,.97])cord(Array.from({length:20},(_,i)=>band(i/20,v)),5,'#27b8b3',true)
    oval(0,142,-194,31,22,26,subject)
    for(const s of [-1,1])lock([[0,142,-184],[40*s,150,-202],[72*s,130,-202],[109*s,97,-196]],25,subject,.42)
  }
  if(!splay&&id!==6&&id!==0){
    for(let i=-2;i<=2;i++){
      const x=i*49,a=Math.abs(i)
      lock([[x*.5,301,-9],[x*.89,245,-125+9*a*a],[x*1.18,131,-157+15*a*a],
            [x*1.08+11,66,-149+12*a*a],[x*.9+17,29+6*a,-146+10*a*a]],35,a===1?shade:hair,.55,true)
    }
  }
  if(id===1||id===11||id===6){
    for(let i=-3;i<=3;i++){
      const x=i*32, k=Math.abs(i)
      const lip=230-k*8
      if(id===6){
        // Combed silver locks follow the skull down to the nape.
        lock([[x*1.1,lip-10,113-k*11],[x,265-k*6,106-k*3],[x*.92,305-k*8,4],
              [x*1.05,266-k*10,-99+k*9],[x,159,-151+4*k*k],[x*.16,81,-159]],32,i===2?sheen:hair,.79,true)
      }else if(id===1){
        lock([[x*1.13,lip-1,114-k*12],[x*.98-9,261-k*6,95-k*5],[x*.94+5,291-k*7+4*cos(i*4),39],
             [x+10,298-k*10,-21],[x+2,265-k*8,-80]],30,hair,.81,i%2===0)
      }else{
        const lift=46-6*k+10*cos(i*4)
        lock([[x*1.13,lip,110-k*11],[x*.94-10,270+lift*.75,102-k*7],
              [x*.97+3,296+lift,50],[x+18,305+lift*.5,3],[x*.8+42,328+lift,-51]],
              28,i===-1?sheen:hair,.92,i%2===0)
      }
    }
    for(const s of [-1,1]){
      const col=id===1?'#938e89':hair
      lock([[78*s,199,104],[127*s,206,64],[138*s,180,-42],[103*s,112,-114]],23,col,.84,true)
    }
    if(id===6){
      oval(0,88,-168,31,23,19,'#832f2b')
      lock([[0,94,-160],[0,80,-202],[8,31,-214],[19,-10,-207]],38,hair,.91,true)
    }
  }
  if(id===3){
    oval(0,274,-128,51,42,45,subject)
    const pivot=segment(1,root,[0,271,-145])
    const mid=segment(2,pivot,[25,-65,-129]), tip=segment(3,mid,[60,-120,-43])
    const wave=(parent,pts,w,c)=>{
      const n=root.children.length
      lock(pts,w,c,.84)
      parent.add(root.children[n])
    }
    for(const s of [-1,1]){
      wave(pivot,[[0,-5,5],[25*s,48,-59],[24*s+8,22,-108],[13*s+25,-65,-130],[30,-109,-147]],47,hair)
      wave(mid,[[s*20,-4,8],[s*26+10,-35,-14],[s*22+38,-99,-28],[s*19+60,-146,-58]],40,s<0?hair:shade)
      wave(tip,[[s*16-11,33,12],[s*16+10,-30,-13],[s*28+40,-90,-25],[s*27+46,-119,-7]],28,star===3?glow('#4388ff'):hair)
    }
    for(const s of [-1,1])lock([[0,276,-133],[s*49,301,-162],[s*76,289,-168],[s*43,269,-135]],23,subject,.46)
    loop(-55,118,147,38,36,3.7,metal('#449fff'),false,-.3)
    cord([[-91,118,136],[-126,120,94],[-147,111,24]],3,metal(silver))
    cord([[-85,132,146],[-74,143,150],[-56,148,152]],2,'#9cfaff')
    oval(-55,118,147,37,35,3,new THREE.MeshStandardMaterial({color:'#87deff',transparent:true,opacity:.21,depthWrite:false}),0,0,-.29)
  }
  if(id===4||id===6||id===12){
    const color=id===12?'#1d2027':metal(id===4?gold:silver)
    const r=id===12?4.7:2.8
    for(const s of [-1,1]){
      loop(55*s,116,143,41,id===4?41:26,r,color,id!==4,.27*s)
      cord([[96*s,121,132],[128*s,126,86],[143*s,115,4]],r*.8,color)
      if(id!==12)cord([[72*s,133,141],[80*s,129,140]],1.8,'#f5f4ee')
      if(id===4&&star===3){
        cord([[21*s,131,154],[39*s,148,150],[71*s,149,143],[88*s,136,139]],3.6,glow('#4ec5ff'))
      }
    }
    cord([[-14,119,154],[0,125,156],[14,119,154]],r,color)
  }
  if(id===5){
    oval(0,201,-152,78,55,61,hair)
    oval(0,169,-177,50,31,29,metal('#c68c36'))
    lock([[0,172,-172],[7,98,-208],[14,-101,-213],[35,-310,-180]],47,hair,.8,true)
  }
  if(id===7||id===13){
    const w=id===7?23:37, h=id===7?65:47
    box(128,184,119,w,h,12,metal(gold),-.2,.66,-.5)
    box(133,185,126,w-6,h-6,7,subject,-.2,.66,-.5)
    box(137,186,131,10,10,4,metal(trim),-.2,.66,.3)
  }
  if(id===8){
    oval(0,304,-89,91,74,80,hair,-.25)
    for(const s of [-1,1]){
      lock([[-80*s,288,-64],[-52*s,356,-53],[14*s,361,-34],[70*s,315,-45],[57*s,265,-88]],25,s===1?hair:shade,.87,true)
    }
    cord([[-106,267,-85],[92,357,-80]],5,metal('#9359e8'))
    oval(95,359,-80,12,12,12,metal(gold))
    oval(-146,98,22,17,29,20,metal(silver))
    cord([[-146,88,30],[-119,60,97],[-58,48,134]],3,metal(trim))
    oval(-58,48,134,12,8,7,'#322539')
  }
  if(id===9){
    const arc=[]
    for(let i=0;i<=12;i++){
      const a=PI*i/12
      arc.push([167*cos(a),112+223*sin(a),-7])
    }
    cord(arc,14,'#453164')
    for(const s of [-1,1]){
      oval(155*s,115,-1,38,73,64,'#2a213d')
      oval(174*s,115,-1,31,64,57,subject)
      oval(194*s,115,-1,15,46,43,'#49366d')
      oval(205*s,115,0,6,30,29,'#c9a8ff')
      if(star===3){
        const tone=glow('#9862ff'),rim=glow('#daa7ff')
        loop(211*s,115,0,20,48,4,rim)
        for(let i=0;i<3;i++){
          const path=[[201*s,137-17*i,-2],[268*s,148-28*i,-34],[351*s,168-50*i,-68],
                      [(540-62*i)*s,269-105*i,-129]]
          lock(path,17-i*2,tone,.34)
          cord(path,3.6,rim)
        }
      }
    }
  }
  if(id===10||id===11){
    const strap=id===10?'#684131':'#13916d'
    const ring=metal(id===10?'#ce8e3e':trim)
    for(const s of [-1,1]){
      cord([[102*s,244,145],[152*s,214,62],[155*s,172,-60],[90*s,162,-143],[0,151,-170]],13,strap)
      oval(59*s,250,134,53,44,21,ring,0,-.27,s*.22)
      oval(61*s,253,145,45,35,18,id===10?'#633427':'#244958',0,-.27,s*.22)
      oval(63*s,255,151,39,30,17,id===10?'#8b6a90':'#55acb8',0,-.27,s*.22)
      cord([[43*s,266,168],[55*s,274,166],[70*s,273,162]],3,'#dfffee')
    }
    cord([[-18,250,148],[0,256,153],[18,250,148]],7,ring)
    if(id===10){
      let chain=segment(1,root,[0,102,-163])
      for(let i=0;i<12;i++){
        if(i===4||i===8)chain=segment(i===4?2:3,chain,[12,-172,i===4?-96:-24])
        const a=i%4, sig=i%2?1:-1
        const o=oval(a*3+sig*15,-a*43,-a*(i<4?24:6),36-i,53-i,34-i*.83,sig===1?hair:sheen,sig*.6)
        chain.add(o)
      }
      chain.add(oval(9,-162,-16,29,12,29,star===3?glow('#ffe078'):metal('#ce8e3e')))
      const n=root.children.length
      lock([[10,-159,-12],[14,-184,-20],[17,-222,-16]],25,hair)
      chain.add(root.children[n])
    }
  }
  if(id===12){
    for(let i=0;i<10;i++){
      const a=TAU*i/10,x=sin(a)*106,z=cos(a)*87
      const y=221+34*cos(a*3+.5)
      oval(x,y,z,56,60,58,i%2===0?hair:shade,a*.7)
      lock([[x-34,y-18,z+35],[x-43,y+27,z+38],[x-2,y+53,z+25],[x+43,y+11,z+28],[x+35,y-8,z+52]],19,hair,.92,true)
    }
    oval(0,290,16,104,59,96,hair)
    lock([[-90,282,85],[-44,340,34],[24,338,31],[85,288,73]],28,hair,.98,true)
  }
  if(id===13||id===3||id===10){
    for(let i=-1;i<3;i++){
      const x=sidePart+21*i-19
      lock([[x-32,278,86],[x-12,237,138],[x+5,202,150],[x+i*7,174-7*cos(i*2),142]],i===1?16:10,hair)
    }
  }
  if(star>1){
    // A small metal star pin on the hairline.
    box(132,156,86,17,17,5,metal(trim),0,.82,.78)
    oval(135,156,89,5,5,5,subject)
  }
}
