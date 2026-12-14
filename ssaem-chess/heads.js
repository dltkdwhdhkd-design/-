// +Z faces the viewer. Facial landmarks and the scalp share the same local units.
// The painted UV pass follows the facial surface. Silhouette, brows, sockets, nose,
// lips, individual hair sections and accessories keep their depth in profile.
import * as THREE from './three.js'
const PI=Math.PI,TAU=2*PI,{sin,cos}=Math
const tints=['#0E9A9A','#E2641A','#D63F8C','#2F74E0','#2F74E0','#C08400','#D9483F','#D9483F','#7D52E6','#7D52E6','#9A5A22','#16996A','#16996A','#4C62D8']
const locks=['#57352e','#9b8c88','#292130','#613632','#292536','#633a30','#c4bbc5','#87403b','#271e35','#4a2a35','#6d4437','#231f30','#362531','#37263f']
const pupils=['#91462d','#91492c','#93506a','#904324','#5b657b','#96502d','#816247','#9e3733','#994056','#9a4953','#a56634','#368071','#675041','#815579']
const cross=(a,b,k)=>new THREE.Color(a).lerp(new THREE.Color(b),k)
const v3=p=>new THREE.Vector3(...p)
const textures=new Map()
const male=id=>[1,2,6,11,12].includes(id)
function sheet(w,h=w){
  const p=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas')
  p.width=w;p.height=h
  return p
}
function paint(canvas,name){
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace;map.name=name;map.anisotropy=4
  return map
}
function portrait(id,star){
  const key=id+(star===3?14:0)
  if(textures.has(key))return textures.get(key)
  const canvas=sheet(typeof document==='undefined'?256:640),c=canvas.getContext('2d')
  c.scale(canvas.width/340,canvas.height/340);c.translate(170,310);c.scale(1,-1)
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
  const grad=(from,to,...colors)=>{
    const g=c.createLinearGradient(0,from,0,to)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  const man=male(id),aged=id===6||id===1,tan=id===1,ink=tan?'#38212a':'#311928'
  const skin=tan?['#996255','#eaa382','#ffd5b8','#ffbe9d','#d2856a']:
    man?['#ba7371','#edb398','#ffdbc0','#ffd4b5','#d98b74']:
        ['#c3827b','#fec4ae','#ffe4ce','#ffdec9','#e5a28d']
  c.fillStyle=grad(245,-34,...skin);c.fillRect(-170,-30,340,340)
  shade(0,158,90,90,'#fff3d789');shade(0,38,57,63,'#fff1d297')
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    shade(126,105,49,116,'#9335465d')
    shade(82,75,49,26,man?'#c4645b3a':'#ec596856')
    shade(83,84,43,28,'#fa80744b')
    shade(63,129,60,36,'#9731414b')
    shade(29,125,18,43,'#a5434430')
    shade(15,73,13,44,'#b75d501e')
    if(!man){
      blob(80,83,5,1.3,'#fff9e8af',.16);blob(88,85,1.3,1.3,'#fff9e8aa')
      for(let i=0;i<5;i++)curve([[64+6*i,78],[60+6*i,72]],'#c7545e4d',.7)
    }
    c.restore()
  }
  // Eye tilt, opening, brow height/slope, gaze, smile and width in portrait order.
  const [tilt,h,bh,bend,gaze,smile,width]=[
    [.045,10.7,28,-3,-2,8,30],[.12,7.5,21,10,0,13,44],[.075,8,25,4,3,7,27],
    [.145,9,24,4,0,7,28],[.015,12,28,2,1,5,23],[.09,10.8,26,2,-2,3,26],
    [.03,7.9,25,1,2,9,32],[-.02,11.2,28,-1,-1,9,30],[.16,9,26,6,1,11,32],
    [.18,8,22,8,-4,-2,24],[.01,13,29,1,-2,10,31],[.14,8,22,7,2,12,35],
    [.055,8.3,23,4,1,6,29],[.08,11,27,1,-1,10,33]
  ][id]
  for(const s of [-1,1]){
    c.save();c.scale(s,1);c.translate(52,113)
    const wing=man?30:34
    c.save();c.rotate(tilt)
    const top=[[-28,-3],[-16,h*1.05,3,h*1.46,15,h],[23,h*.73,24,h*.55,28,h*.24]]
    const under=[[28,h*.24],[24,-h*.9,7,-h*1.17,-4,-h*.92],[-14,-h*.79,-22,-h*.57,-28,-3]]
    curve([[-23,7],[-6,h+12,17,h+8,28,h-2],[13,h+4,-4,h+11,-23,7]],null,0,'#98514db9')
    curve([[-22,-9],[-2,-h-9,16,-h-8,26,-8]],'#b452515f',1)
    if(aged){
      curve([[-23,-7],[-10,-h-8,10,-h-10,19,-h-6]],'#984741a7',1)
      curve([[23,-9],[36,-10,42,-16]],'#934940ab',1.2)
      curve([[29,-2],[37,-1,42,-4]],'#8d493ea6',1)
    }
    c.save()
    curve([...top,...under],null,0,grad(h,-h,'#947889','#f5dde1','#fffcf6','#fff4e9'));c.clip()
    const rad=man?11.2:h>11?14.5:13.2
    c.translate(s*gaze-2,2)
    blob(0,0,rad,rad*1.14,'#331b2d')
    blob(0,0,rad-1,rad*1.14-1,grad(rad,-rad,ink,'#351824',pupils[id],star===3?tints[id]:'#bd7551'))
    blob(0,.5,rad*.61,rad*.79,'#201222')
    for(let k=0;k<8;k++){
      const a=PI*(k+1)/9
      curve([[.58*rad*cos(a),-.71*rad*sin(a)],[.78*rad*cos(a),-.91*rad*sin(a)]],'#fff4c12a',.66)
    }
    blob(0,-rad*.74,rad*.39,.95,'#fff6d770')
    blob(-s*4,h*.5,2.22,2.08,'#fffefa')
    blob(-s*7,h*.06,.8,.8,'#fffefa')
    blob(s*5,-h*.51,1.05,.95,star===3?'#fffefa':'#fffed2c0')
    c.restore()
    curve([...top,[wing,h*.95],[24,h*.85,16,h+6,-1,h+4],[-10,h+3,-22,h*.76,-28,-3]],null,0,ink)
    curve(top,ink,man?2.05:2.6)
    curve([[26,h*.58],[32,h*.48,wing+2,h+3]],ink,man?1:1.65)
    if(!man)for(let k=0;k<3;k++)curve([[21+3*k,h*.82-k],[28+3*k,h*1.04-k,30+4*k,h+5-k]],ink,1.05)
    curve([[28,h*.24],[24,-h*.8,14,-h*.91,6,-h*.95]],'#5a2530',1.35)
    curve([[-12,-h*.86],[-19,-h*.72,-25,-h*.41]],'#a65552c7',.97)
    if(!man)curve([[17,-h*.71],[23,-h*.75,27,-h]],'#4c2432',.66)
    c.restore()
    const base=bh+(id===8&&s===-1?4:0),th=tan?11:man?6:4.5
    const col=id===6?'#746471':tan?'#47302d':id===7?'#65302f':locks[id]
    curve([[-34,base-bend],[-19,base-bend*.6,8,base+9,17,base+8],[26,base+7,33,base+2,39,base-3],
      [29,base+th+5,24,base+th+8,14,base+th+9],[3,base+th+10,-17,base+th-bend*.82,-35,base+th-bend],[-36,base+1-bend,-34,base-bend]],null,0,col)
    if(aged||id===12)for(let j=0;j<5;j++)curve([[-36+2*j,base-bend],[-30+2*j,base+th-bend+3]],col,.9)
    if(tan)curve([[-38,base+1-bend],[-44,base+8,-43,base+11]],'#934940aa',1)
    c.restore()
  }
  if(aged)for(const s of [-1,1]){
    c.save();c.scale(s,1)
    curve([[21,55],[33,49,41,31,43,22]],'#b8665b80',1.1)
    curve([[17,154],[55,162,73,164]],'#a253491e',1)
    c.restore()
  }
  // Dorsum, alae, philtrum and lip illuminations fall on the raised features.
  shade(0,63,16,8,'#bf544270');shade(-2,86,7,23,'#fff8e0c2')
  shade(-1,68,6,4,'#fff5e5ce')
  curve([[-9,59],[-5,60,-2,56,1,57],[3,57,6,59,8,58]],'#993d3d89',1.2)
  if(man)curve([[9,78],[14,62,8,60]],'#a34a3788',1.05)
  shade(0,44,7,8,'#ae4f453f')
  shade(0,28,width*1.17,12,man?'#ac594346':'#dd546672')
  const w=width,sy=29+smile*.64,dy=[1,8,11,13].includes(id)?4:0
  const lip=[[-w,sy],[-w*.6,29+smile*.19,-w*.25,29,-2,29],[w*.47,29,w*.75,sy-2,w,sy+dy]]
  const grin=[1,8,10,13].includes(id)
  const line=man?'#6a3031':'#842835'
  if(grin){
    const teeth=tan?18:id===8?25:23,low=tan?15:id===8?20:12
    curve([...lip,[w*.5,low-3,-w*.47,low-5,-w,sy]],line,2,'#8c3944')
    curve([...lip,[w*.57,teeth-2,-w*.47,teeth-4,-w,sy]],null,0,'#fffbf2')
    if(!tan&&id!==8)blob(0,low+1,7,2,'#f48187')
  }else{
    curve([[-w,sy],[-w*.3,32,0,36,w*.22,33],[w*.67,33,w,sy+dy],[w*.26,20,-w*.53,21,-w,sy]],null,0,man?'#cc644046':'#db5a6582')
    if(!man)blob(-2,23,7,1.36,'#fff7e6ea')
    else blob(-1,19,8,1,'#a75d4594')
  }
  curve(lip,line,man?1.8:2.1)
  for(const [x,y] of [[-w,sy],[w,sy+dy]])blob(x,y,1.8,1.55,line)
  if([8,11].includes(id))blob(74,88,1.5,1.4,'#80383b')
  if(id===1||id===6){
    // T02's steel-grey stubble and T07's lighter, close-shaven jaw.
    c.save()
    c.globalAlpha=id===1?.65:.24
    const edge=x=>-1+.003*x*x+8*Math.max(0,(Math.abs(x)-84)/32)
    const yend=x=>-29+Math.pow(Math.abs(x)*.104,1.63)
    const path=Array.from({length:57},(_,j)=>[j*5-140,edge(j*5-140)])
    curve([...path,[140,-27],[-140,-27]],null,0,grad(14,-24,'#60373421','#392c3395','#1d1422be'))
    shade(0,-8,25,26,'#3d2f3b99')
    for(let j=0;j<315;j++){
      const x=91*sin(j*134.51),a=(1+cos(j*53.77))*.5,y=edge(x)*a+yend(x)*(1-a)
      curve([[x,y],[x+x*.029,y+3+3*sin(j*18)]],j%4?'#3b2535ad':'#f5dacfbd',.92)
    }
    c.restore()
  }
  const map=paint(canvas,'T'+String(id+1).padStart(2,'0')+'_face_'+(star===3?'bright':'base'))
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
  // Horizontal sections: elevation, half-breadth, front plane, back of skull.
  const rings=[
    [-23,1,96,94],[-21,16,103,77],[-17,27,110,56],[-11,38,114,27],[-3,51,115,1],
    [9,68,114,-27],[18,79,115,-48],[25,86,117,-62],[30,90,118,-69],[35,95,118,-76],
    [44,101,117,-89],[51,106,118,-98],[56,109,118,-104],[61,112,119,-110],
    [66,114,119,-114],[70,116,119,-117],[78,119,120,-122],[87,122,120,-128],
    [96,124,119,-132],[105,125,118,-136],[113,125.5,118,-138],[121,126,120,-140],
    [131,127,122,-141],[142,127,126,-142],[154,127,128,-142],[172,126,129,-141],
    [193,123,127,-138],[214,117,120,-131],[236,109,110,-122],[260,95,91,-107],
    [281,70,63,-81],[297,43,35,-52],[303,0,-8,-8]
  ]
  const man=male(id),jaw=[.99,1.15,1.04,.995,.995,1,1.09,1,1,.985,1.02,1.055,1.10,.99][id]
  return grid(56,rings.length-1,(f,_,i)=>{
    let [y,w,front,back]=rings[i]
    const u=(f-.5)*TAU,a=u-.263*sin(u),o=cos(a)
    w*=1+(jaw-1)*Math.max(0,Math.min(1,(180-y)/145))
    if(man){w*=1+.12*Math.exp(-(((y-3)/35)**2));y-=4*Math.exp(-(((y+24)/51)**2))}
    else w*=1-.055*Math.exp(-(((y-24)/42)**2))
    const x=sin(a)*w
    // Narrower spacing near the center provides enough samples for the nose tip.
    let z=(front+back)*.5+(front-back)*.5*(o>0?Math.pow(o,man?.73:.77):o)
    if(o>0){
      const d=(cx,cy,rx,ry)=>Math.exp(-(((Math.abs(x)-cx)/rx)**2+((y-cy)/ry)**2))
      z+=d(0,92,11,42)*(man?16:13)+d(0,65,12,11)*(man?20:16)
      z+=d(10,60,7,5)*5+d(0,31,25,7)*4+d(0,21,16,5)*2.5
      z+=d(73,82,42,29)*6+d(49,140,41,12)*3.2-d(42,117,34,18)*3.4
    }
    return [x,y,z,.5+(o>0?x:Math.sign(a)*155)/340,(y+30)/340]
  })
}
export function head(rig,id,star=1){
  const root=new THREE.Group()
  rig.head.add(root);root.scale.set(.000596,.000712,.00068);root.position.set(0,.066,.009)
  const mats=new Map()
  const hair=locks[id],subject=tints[id]
  const shade=cross(hair,'#120d18',.39)
  const sheen=cross(hair,id===6?'#fff7e7':'#d69f92',id===6?.45:id===1?.26:.088)
  const hairMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.66,map:fibers()})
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
  // Parallel transport keeps the elliptical cross section from twisting at bends.
  function lock(points,w,c=hair,depth=.69,high=false,segmentY=0){
    const line=new THREE.CatmullRomCurve3(points.map(v3))
    line.arcLengthDivisions=36
    const steps=points.length*2,cols=w>14?8:5
    const frames=line.computeFrenetFrames(steps,false)
    const mid=Math.round(steps*.46)
    const out=line.getPointAt(mid/steps).sub(new THREE.Vector3(0,140,0))
    const k0=Math.atan2(-out.dot(frames.normals[mid]),out.dot(frames.binormals[mid]))
    const color=new THREE.Color(c.isMaterial?hair:c)
    const tint=id===6?'#fff1e7':id===1?'#eed9d0':[2,4,8,9,11,12,13].includes(id)?'#b0a3cf':'#ffbb97'
    const bright=cross(color,tint,id===6?.68:id===1?.4:high?.117:.048)
    const shades=[]
    const tips=segmentY&&star===3?new THREE.Color('#087eff').multiplyScalar(1.38):null
    const underScarf=id===0&&points[0][1]>167
    const geo=grid(cols,steps,(f,t,i)=>{
      const a=f*TAU
      const v=line.getPointAt(t)
      const k=w*(.014+Math.pow(sin(PI*t),.709)*(1.33-.6*t))
      const ca=cos(a)*k,sa=sin(a)*k*depth
      v.addScaledVector(frames.normals[i],ca*cos(k0)-sa*sin(k0))
      v.addScaledVector(frames.binormals[i],ca*sin(k0)+sa*cos(k0))
      const refl=Math.exp(-(((t-.385-.09*cos(a))/.115)**2))
      const edge=.5+.5*sin(a)
      const value=color.clone().lerp(bright,Math.max(0,.75*refl+.08*edge+.09*cos(7*t)))
      value.multiplyScalar((.77+.58*edge)*(.84+.29*sin(PI*t)))
      if(tips)value.lerp(tips,Math.min(1,Math.max(0,(18-(segmentY+v.y))/214)))
      if(underScarf){
        const fade=Math.max(0,Math.min(1,(68-v.z)/80))
        v.x*=1-.12*fade;v.y-=fade*Math.max(0,v.y-155)*.14
      }
      shades.push(value.r,value.g,value.b)
      return [...v.toArray(),f,t]
    })
    // The seam has identical positions, share its smoothed normals.
    const n=geo.attributes.normal
    for(let i=0;i<=steps;i++){
      const j=i*(cols+1),m=new THREE.Vector3().fromBufferAttribute(n,j).add(new THREE.Vector3().fromBufferAttribute(n,j+cols)).normalize()
      n.setXYZ(j,m.x,m.y,m.z);n.setXYZ(j+cols,m.x,m.y,m.z)
    }
    if(c.isMaterial)return mesh(geo,c)
    geo.setAttribute('color',new THREE.Float32BufferAttribute(shades,3))
    return mesh(geo,hairMat)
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
  const map=portrait(id,star)
  const face=mesh(shape(id),new THREE.MeshStandardMaterial({map,color:'#dddade',roughness:1,emissiveMap:map,emissive:'#ffffff',emissiveIntensity:.23}))
  face.name='T'+String(id+1).padStart(2,'0')+'_face'
  for(const s of [-1,1]){
    const x=male(id)?130:124
    oval(x*s,93,-3,19,33,14,id===1?'#eea780':'#ffcfb5',-s*.29)
    oval((x+6)*s,96,6,11,23,7,id===1?'#b36a55':'#dd937b',-s*.29)
    cord([[(x+2)*s,79,12],[(x+6)*s,92,14],[(x+4)*s,99,14],[(x+10)*s,106,13]],2.4,'#ffc0a4')
    if([0,3,4,5,7,8,10,13].includes(id)){
      const jewel=id===7?'#cc2949':id===4?'#389bd0':'#ffcb69'
      oval(128*s,63,10,6,6,6,metal(gold))
      if([4,5,7,13].includes(id)){
        cord([[128*s,61,10],[132*s,45,13],[132*s,37,14]],1.7,metal('#ecc574'))
        oval(132*s,35,14,6,9,6,metal(jewel));oval(132*s,38,19,2.5,3,2,'#fff2bf')
      }
    }
  }
  // The hairline runs down to the temples, with a smooth nape under the locks.
  mesh(grid(40,11,(f,h)=>{
    const a=(f-.5)*TAU
    const bottom=-.30+.35*cos(a)+.39*Math.pow(Math.max(cos(a),0),3.15)+.16*Math.exp(-((cos(a)-.05)**2)/.092)
    const theta=bottom+(PI/2-bottom)*h
    const y=131+sin(theta)*(id===0?173:id===1?178:181)
    return [(male(id)?138:137)*cos(theta)*sin(a),y,-6+cos(theta)*151*cos(a)]
  }),shade)
  const custom=[1,6,11,12].includes(id)
  const splay=[4,5,7,13].includes(id)
  function segment(n,parent,xyz){
    const g=new THREE.Bone()
    g.name='hair_0'+n
    g.position.set(...xyz).multiply(root.scale)
    if(n===1)g.position.add(root.position)
    const anchor=n===1?rig.head:parent.parent
    anchor.add(g)
    rig.joints?.push(g)
    rig[n===1?'hair':'hair'+n]=g
    const group=new THREE.Group()
    group.scale.copy(root.scale);g.add(group)
    return group
  }
  const part=[4,-18,-28,-10,-31,-3,-42,-15,-42,62,13,28,-22,-12][id]
  // Offset the crown and fringe independently for each parting. The lower layer
  // follows the temple to the ear; the outer locks may fall away from the cheek.
  for(const s of [-1,1]){
    const silverHair=id===1||id===6
    const dark=id===1?'#968581':hair
    const tuck=id===2||id===9||id===11||id===12
    lock([[38*s,288,-22],[110*s,238,-53],[133*s,148,-54],[108*s,64,-79],[96*s,21,-100]],39,dark,.78)
    lock([[48*s,271,44],[108*s,235,72],[134*s,174,53],[133*s,119,30],[115*s,78,36]],28,dark,.63,true)
    lock([[79*s,244,75],[122*s,188,82],[129*s,135,62],[tuck?115*s:124*s,tuck?87:65,53]],15,dark,.62,true)
    if(!custom){
      for(let k=0;k<(id===0?1:3);k++){
        const a=part-13*s
        lock([[a,290-4*k,50-k*23],[a+74*s,289-8*k,71-k*24],[122*s,238-12*k,58-k*19],
          [146*s,180-18*k,21-k*27],[135*s,107-k*10,-36-k*22],[94*s,68+12*k,-100]],37-k*3,k===1?shade:hair,.79,k!==1)
      }
      const p=part,f=[2,4,8,9,10,13].includes(id)?27:0
      lock([[p-14*s,280,62],[p+27*s,286,106],[93*s,251,107],[132*s,199,79],[131*s,160,39],[115*s,129,21]],35,hair,.75,true)
      lock([[p-4*s,252,104],[p+24*s,257,133],[76*s,222-f*.5,134],[108*s,189-f*.4,105],[138*s,150,73],[141*s,101,37]],26,hair,.62,true)
      if(![9,10,13].includes(id))lock([[p+6*s,234,127],[p+28*s,224,138],[69*s,193-f*.6,128],[102*s,166-f*.5,102],[127*s,139,63]],9,hair,.52)
    }
    if([0,3,5,7,8,10].includes(id)){
      const a=s===-1,wavy=[0,3,5,7,10].includes(id)
      if(wavy&&a){
        // The loose S-shaped forelock visible in the three-quarter portraits.
        const k=id===10?26:0
        lock([[part,246,114],[part-39,244,141],[-87,212,136],[-121,150,115],[-151,106-k,93],[-142,67-k,80],[-105,52-k,87]],20,hair,.56,true)
        lock([[-102,184,125],[-116,112,105],[-132,79,98],[-151,56,93],[-150,23,83],[-130,14,94]],9,hair,.56,true)
        lock([[-73,218,137],[-115,177,124],[-144,111,104],[-165,90,84],[-156,67,80]],4,sheen,.55)
      }else{
        lock([[89*s,215,109],[119*s,157,91],[124*s,93,68],[111*s,56,72],[128*s,32,80]],id===8?7:13,hair,.65,true)
        lock([[93*s,190,96],[110*s,143,102],[116*s,88,84],[107*s,63,96]],4,hair,.67)
      }
    }
    if(!splay&&id!==0){
      for(let i=0;i<3;i++){
        const x=(49*i+15)*s,bottom=id===8?57:id===9?34:id===1?48:27
        lock([[x*.38,299,-17],[x*.97,251,-112+11*i*i],[x*1.22,138,-156+14*i*i],
          [x*1.12+12,79,-151+14*i*i],[x*.95+26,bottom+6*i,-139+10*i*i]],42,i===2?shade:hair,.64,true)
      }
    }
    if(silverHair){
      for(let k=0;k<4;k++){
        const high=id===1?17:0
        lock([[(65-8*k)*s,186+18*k+high,123-4*k],[107*s,192+18*k,86-5*k],[139*s,171+15*k,14-9*k],
          [132*s,142+k*11,-61-k*8],[74*s,81+12*k,-139]],21-k*.7,k===1?shade:hair,.76,true)
      }
      lock([[99*s,189,94],[122*s,141,71],[128*s,97,47],[115*s,68,41]],13,hair,.77)
    }
  }
  if(splay){
    const wave=id===7,long=id===5,bob=id===4
    for(let i=-5;i<=5;i++){
      const a=i*.33,x=sin(a),z=-cos(a),k=cos(i*19),side=Math.abs(x)>.9
      const bottom=long?-328+i*6:wave?-98+18*k:bob?14-11*k:-45+11*k
      const X=long?222:0,Z=long?-99:0
      lock([[64*x,288,66*z],[125*x,240,134*z],[150*x,163,159*z],[152*x,92,165*z],
        [x*165+X*.23,56,189*z+(side?-18:0)-X*.24],[x*(wave?181:161)+X*.81,bottom+(long?188:46),z*190+Z],[x*(wave?182:165)+X*.74,bottom+51,z*189+Z*1.17],
        [x*(bob?120:wave?144:155)+X+21,bottom+sin(i*3.9)*26,z*172+Z+19]],44,i%4===0?shade:hair,.88,i%2===0)
    }
    for(const s of [-1,1]){
      if(wave){
        for(let k=0;k<3;k++){
          const x=(116+15*k)*s
          lock([[62*s,252,74],[119*s,204,74-26*k],[157*s,155,48-24*k],[x+36*s,117,31-20*k],
            [x+10*s,73,31-22*k],[x+49*s,15,38-18*k],[x+36*s,-35,48-17*k],[x,-59,57-16*k],[x-14*s,-32,62-14*k]],28,hair,.78,true)
        }
        lock([[130*s,142,46],[175*s,110,50],[159*s,53,54],[206*s,0,20],[174*s,-55,34],[151*s,-79,23],[162*s,-101,45]],13,hair,.86)
      }else if(long){
        lock([[90*s,230,24],[143*s,127,-44],[144*s,52,-107],[168*s+65,-63,-156],[200*s+119,-143,-187],[197*s+131,-220,-201],[174*s+99,-266,-205]],32,hair,.8,true)
      }else{
        for(let k=0;k<3;k++){
          const i=bob?30:0
          lock([[64*s,267,93],[113*s,203,90-14*k],[(139+12*k)*s,126,64-23*k],
            [(145+13*k)*s,61,56-21*k],[(133+11*k)*s,3+i+k*5,53-19*k],
            [(91+8*k)*s,-19+i+k*5,46-21*k],[(76+16*k)*s,6+i+k*5,38-17*k]],24,hair,.73,true)
        }
        lock([[part,255,119],[part+65*s,215,144],[103*s,151,115],[120*s,68,82],[97*s,11,70]],12,hair,.61,true)
      }
    }
  }
  if(id===0){
    // Kerchief follows the back of the crown. The bound edge and the tie sit
    // clear of the loose curls at the hairline.
    oval(0,61,-170,80,66,64,hair)
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      lock([[0,99,-136],[81*sin(a),77+55*cos(a),-172],[71*sin(a+.6),45+53*cos(a+.6),-208],[12,48,-221]],22,hair,.83,true)
    }
    const cloth=new THREE.MeshStandardMaterial({color:'#398f94',roughness:.79,side:THREE.DoubleSide})
    function scarf(f,t){
      const a=f*TAU,theta=PI*.5*t
      const fold=(3*sin(a*8+t*4)+2*cos(a*13-t*5))*cos(theta)
      return [(184+fold)*cos(theta)*sin(a),204+(134+fold)*cos(theta)*cos(a)+4*sin(theta),40+62*cos(a)*cos(theta)-246*sin(theta)]
    }
    mesh(grid(48,12,scarf),cloth)
    for(const t of [.01,.05,.11])cord(Array.from({length:36},(_,k)=>scarf(k/36,t)),t===.05?1.8:2.9,t===.05?'#d4decb':'#81c8b9',true)
    oval(59,107,-190,37,27,28,cloth)
    for(const s of [-1,1])lock([[62,110,-174],[97,125+s*29,-189],[149,124+s*39,-176],[183,151+s*38,-185]],28,'#439da2',.31)
  }
  if(id===1||id===6){
    const cut=id===1
    for(let i=-5;i<=5;i++){
      const x=i*19,k=Math.abs(i),v=sin(2.5*i)
      const lip=cut?174+2*k:182-3*k
      const p=[[x,lip,119-k*6],[x-14,lip+39,139-k*5],[x+(cut?4:22),258-k*4,122-k*5],
        [x+19,298-k*5+9*v,66],[x+22,310-k*7+7*v,3],[x+21,cut?284-k*8:241-k*5,-95]]
      if(cut)p.splice(4,2,[x+17,305-6*k+13*v,17])
      lock(p,22+(i%2)*3,i===2?sheen:hair,.77,true)
      if(cut)lock([[x,lip+19,131-k*4],[x-8,235,149-k*5],[x+17,264+17*v,128-k*7],[x+23,281+27*v,87-7*k]],9,hair,.74,true)
    }
    for(const s of [-1,1]){
      for(let k=0;k<4;k++){
        const dx=(65+17*k)*s
        lock([[dx*.6,192,119],[dx,242-11*k,116-10*k],[dx+24*s,275-12*k,43-11*k],[dx+27*s,271-16*k,-35-10*k],[dx-12*s,232-13*k,-96]],24,hair,.84,true)
      }
      lock([[21*s,194,126],[62*s,216,127],[103*s,200,95],[119*s,159,77],[117*s,120,55]],18,hair,.5)
    }
    if(!cut){
      lock([[-32,192,126],[-64,220,142],[-102,194,133],[-114,143,108],[-95,112,101]],14,hair,.64,true)
      lock([[-47,201,129],[-81,216,144],[-112,184,128],[-113,135,102],[-88,116,87]],5,hair,.61,true)
      oval(0,85,-168,41,23,27,'#832f2b')
      for(const s of [-1,1])lock([[0,91,-157],[27*s,69,-213],[26*s,17,-240],[32*s+64,-40,-239],[30*s+100,-79,-202]],39,hair,.87,true)
    }
  }
  if(id===2||id===11||id===9||id===10||id===13){
    const spread=id===9||id===13||id===10
    const n=spread?8:5
    for(let i=0;i<=n;i++){
      const k=i/n,x=(k*2-1)*104,s=Math.sign(x)||1
      let y=(spread?135:183)+13*sin(i*2)+19*Math.abs(x*.009)
      if(id===9)y=151+41*k-39*cos(3.7*k)
      if(id===11)y=159+22*cos(i*1.9)
      const rootX=part+x*.24
      const end=spread?x-9+11*sin(i*1.8):x*.85-31+(i>n*.45?67:0)
      lock([[rootX,298,65],[rootX*.73+x*.5-13,282,117],[x*.91-(id===9?9:19),228+22*sin(i),148-19*Math.abs(k-.5)],
        [(end+x)*.5-12,(y+213)*.5,147-33*k*k],[end,y,127-17*k*k]],spread?20:26,hair,.63,i%2===0)
      if(i%2===0)lock([[rootX,236,132],[x*.75-11,208,153],[end-6,y-16,134-17*k*k]],5,hair,.54,true)
    }
    if(!spread){
      for(const s of [-1,1]){
        const x=s*138
        lock([[part,273,83],[91*s,243,113],[x,164,81],[x+12*s,124,73],[x-3*s,102,63]],17,hair,.7,true)
        lock([[part,263,94],[107*s,218,105],[x+11*s,162,44],[x+29*s,119,9]],11,hair,.64)
      }
    }
  }
  if(id===11||id===12){
    for(let i=0;i<14;i++){
      const a=TAU*i/14,x=sin(a),z=cos(a),k=sin(a*3+.5)
      const p=132*x,q=134*z
      if(id===12){
        lock([[89*x,252,69*z],[p-31,261+24*k,q-26],[p+7,286+24*k,q-8],[p+31,243+27*k,q+9],[p+11,193+23*k,q+4],
          [p-27,188+22*k,q-6],[p-38,215+21*k,q-7],[p-23,226+15*k,q+25]],26,hair,.89,true)
        lock([[87*x,258,62*z],[p,217+14*k,q],[p+22,188+19*k,q+11],[p-12,169+16*k,q+18],[p-38,188+16*k,q+4]],13,hair,.8)
      }else if(z<.67)lock([[42*x,272,77*z],[122*x,247,133*z],[157*x,181+19*k,151*z],[181*x,162+24*k,184*z]],21,hair,.71,true)
    }
    if(id===12)for(let i=-2;i<=2;i++){const x=i*42
      lock([[x-42,231,74],[x-54,297,29],[x-4,322-13*cos(i*3),16],[x+42,278,15],[x+26,232,83]],31,hair,.88,true)}
  }
  // Loose, finer layers counter the part and carry the silhouettes in profile.
  for(const s of [-1,1]){
    if(!custom){
      const low=[4,9,10,13].includes(id)?13:0
      lock([[part,219,125],[part+20*s,265,141],[part+68*s,249-low,147],[96*s,212-low,122],[126*s,181-low,92],[142*s,130,51]],5,hair,.77,true)
      lock([[part,240,128],[part+41*s,255,150],[67*s,217-low,144],[89*s,185-low,120],[121*s,152,85]],2.7,sheen,.82)
      if(id===0||id===3||id===5||id===7){
        lock([[part,241,133],[part+16*s,279,124],[part+44*s,283,115],[101*s,251,94],[136*s,197,64]],7,hair,.6,true)
        lock([[part+21*s,249,121],[part+34*s,212,147],[66*s,178,137],[98*s,156,111]],4.4,hair,.72)
      }
      if(splay&&id!==5){
        const X=id===7?203:169,Y=id===4?3:-58
        lock([[72*s,261,40],[134*s,203,74],[X*s,90,46],[(X-12)*s,Y+39,46],[(X-45)*s,Y-9,54],[(X-65)*s,Y+14,51]],6.7,hair,.81,true)
      }
    }else if(id===1||id===6){
      lock([[46*s,217,124],[101*s,213,104],[121*s,186,82],[132*s,148,55],[119*s,88,51]],11,hair,.56,true)
      lock([[56*s,189,111],[87*s,180,115],[117*s,159,95],[128*s,122,52]],5,hair,.68)
    }else{
      for(let i=0;i<3;i++){
        const y=i*34
        lock([[46*s,278,59],[109*s,251-y,86],[151*s,230-y,80],[172*s,216-y,63],[188*s,228-y,41]],10,hair,.74,true)
      }
    }
  }
  if(id===3){
    // The ponytail sweeps right in the reference silhouette. Three overlapping
    // sections follow the existing animated joints, with a separate curl per tip.
    const anchors=[[65,250,-122],[289,146,-238],[565,-15,-276]]
    const pivot=segment(1,root,anchors[0])
    const mid=segment(2,pivot,anchors[1].map((q,k)=>q-anchors[0][k]))
    const tip=segment(3,mid,anchors[2].map((q,k)=>q-anchors[1][k]))
    const groups=[pivot,mid,tip]
    for(let i=0;i<9;i++){
      const a=TAU*i/9,x=sin(a),z=cos(a),j=sin(3*a+.54)
      const path=[
        [34,229,-105],[87+15*x,261+19*x,-142+22*z],[150+38*x,271+59*x,-174+52*z],
        [224+48*x,221+67*x,-207+62*z],[300+54*x,121+81*x,-232+64*z],
        [417+51*x,33+96*x,-256+59*z],[540+48*x,-10+103*x,-292+67*z],
        [608+71*x,-64+115*x,-314+66*z],[645+116*x+42*j,-152+79*x,-320+67*z],
        [631+128*x+61*j,-248+53*x,-273+76*z],[568+129*x+117*j,-294+55*x,-239+72*z],
        [513+141*x+137*j,-268+40*x,-196+54*z]
      ]
      const size=i%3===0?28:40,color=i%3===2?shade:hair
      for(let k=0;k<3;k++){
        const points=path.slice([0,3,5][k],[6,9,12][k]).map(p=>p.map((v,n)=>v-anchors[k][n]))
        groups[k].add(lock(points,size*(1-k*.138),color,.85,true,anchors[k][1]))
      }
    }
    // A high flyaway and a second ribbon of hair catch the rim light.
    for(const s of [-1,1]){
      mid.add(lock([[-120,101,-8],[-23,29+s*18,-18],[69,-29+s*38,-24],[183,-29+s*19,-38],
        [319,-19+s*21,-21],[392,-39+s*21,-9],[409,-99+s*14,-34],[373,-132+s*14,-49]],s===1?8:14,hair,.72,true,146))
    }
    for(const s of [-1,1]){
      tip.add(lock([[-132,79,19],[-26,28,-5],[124+s*35,-18,-10],[227+s*26,-126,15],[228+s*43,-197,44],[183+s*23,-246,31],[147+s*21,-214,26]],14,hair,.71,true,-15))
      tip.add(lock([[-190,37,46],[-87,-30,55],[16,-126,73],[38,-241,11],[4,-287,-20],[-53,-299,-9],[-87,-278,28],[-48,-261,19]].map(([x,y,z])=>[x+35*s,y+16*s,z+7*s]),13,hair,.8,true,-15))
    }
    oval(62,261,-132,61,41,44,star===3?metal(gold):subject,.48)
    cord([[18,241,-114],[66,274,-105],[97,279,-116],[116,271,-138]],5,metal(star===3?gold:'#718cca'))
    loop(-52,114,134,37.7,31.6,1.64,metal('#75bde4'),false,-.26)
    cord([[-90,114,125],[-118,119,94],[-137,113,18]],2.2,metal(silver))
    cord([[-82,128,131],[-69,140,138],[-54,144,139]],1.4,'#c1f5ff')
    oval(-52,114,134,37,31,2,new THREE.MeshStandardMaterial({color:'#87deff',transparent:true,opacity:.105,depthWrite:false}),0,0,-.25)
  }
  if(id===4||id===6||id===12){
    const color=id===12?'#251e2b':metal(id===4?'#d1a677':'#848394')
    const r=id===12?4.2:2.35
    for(const s of [-1,1]){
      loop(54*s,113,131,42,id===4?36:id===6?20:23,r,color,id!==4,.27*s)
      cord([[96*s,117,120],[125*s,122,84],[141*s,115,8]],r*.91,color)
      oval(96*s,118,121,r+1,r+2,r+1,metal(id===12?'#817e8f':gold))
      if(id===12)cord([[17*s,128,141],[41*s,136,136],[81*s,136,125],[97*s,130,120]],r*.92,color)
      else cord([[73*s,127,129],[81*s,123,127]],1.5,'#f5f4ee')
      if(id===4&&star===3)cord([[18*s,127,141],[37*s,145,139],[68*s,147,132],[89*s,132,126]],2,glow('#4ec5ff'))
    }
    cord([[-12,117,142],[0,123,144],[12,117,142]],r,color)
  }
  if(id===5){
    oval(0,204,-139,68,55,50,hair)
    for(let i=-1;i<=1;i++)lock([[i*39,241,-120],[60+i*42,189,-169],[99+i*44,101,-201],
      [180+i*43,-11,-202],[166+i*49,-124,-193],[214+i*62,-224+22*i,-218]],48,hair,.77,true)
    for(let i=0;i<6;i++){
      const x=115+32*sin(i*1.047),y=184+26*cos(i*1.047)
      oval(x,y,-117,15,9,17,metal('#cc8d3c'),i*1.047)
    }
    oval(117,182,-108,15,14,19,metal('#ffc350'))
    oval(125,185,-98,10,10,16,'#a5342a')
  }
  if(id===7||id===13){
    const ribbon=id===7
    const w=ribbon?24:39,h=ribbon?57:48
    box(125,184,117,w,h,9,metal(gold),-.21,.66,-.48)
    box(130,185,122,w-5,h-5,6,subject,-.21,.66,-.48)
    box(134,186,127,11,11,4,metal(trim),-.21,.66,.3)
    if(ribbon){
      for(const s of [-1,1]){
        lock([[133,182,127],[138+s*17,181+s*7,131],[141+s*22,192+s*12,126],[135,189,126]],10,'#d33649',.74)
        lock([[133,184,127],[133+s*6,168,129],[136+s*9,151,130],[147+s*18,141,117]],6,'#f05954',.44)
      }
    }else{
      for(const s of [-1,1])box(135+s*8,185+s*12,126,4,5,3,glow('#c197ff'),-.21,.66,.3)
    }
  }
  if(id===8){
    oval(30,300,-112,97,73,86,hair,-.25)
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      lock([[-64+14*sin(a),266,-103],[-49,309+41*sin(a),-112+56*cos(a)],[18,333+45*sin(a),-124+62*cos(a)],
        [90,325+41*sin(a),-126+49*cos(a)],[98,282,-108],[73,243,-125]],29,hair,.85,true)
    }
    lock([[71,219,-105],[137,207,-132],[175,176,-147],[187,113,-135],[161,81,-122],[164,55,-108]],9,hair,.66,true)
    cord([[-95,262,-85],[118,354,-89]],4.5,metal('#9359e8'))
    oval(123,357,-88,13,12,12,metal(gold))
    oval(139,100,23,14,25,16,metal(silver))
    cord([[139,87,30],[111,58,98],[53,38,124]],2.7,metal('#50495b'))
    oval(53,38,124,11,7,7,'#322539')
  }
  if(id===9){
    const arc=[]
    for(let i=0;i<=16;i++){
      const a=PI*i/16
      arc.push([166*cos(a),108+215*sin(a),-8])
    }
    cord(arc,12,'#3d284e')
    cord(arc.map(([x,y,z])=>[x,y,z+9]),3,metal('#bca0de'))
    for(const s of [-1,1]){
      oval(153*s,107,-1,35,69,63,'#2a213d')
      oval(174*s,107,-1,29,62,58,'#6a4385')
      oval(190*s,107,-1,16,55,51,metal('#a879d9'))
      oval(200*s,107,-1,13,46,42,'#483359')
      oval(208*s,107,0,7,33,31,glow('#9861e8'))
      oval(213*s,107,0,5,25,23,'#65448a')
      oval(217*s,107,0,4,15,14,glow('#ebcaff'))
      for(let k=0;k<12;k++){
        const a=k*TAU/12
        oval(201*s,107+47*sin(a),45*cos(a),2.3,2.3,2.3,glow('#cc9af4'))
      }
    }
  }
  if(id===10||id===11){
    const antique=id===10,strap=antique?'#684131':'#3e324c'
    const ring=metal(antique?'#ce8e3e':trim)
    for(const s of [-1,1]){
      const path=[[97*s,244,144],[157*s,221,58],[163*s,184,-54],[104*s,168,-139],[0,165,-172]]
      cord(path,12,strap)
      cord(path.map(([x,y,z])=>[x*1.045,y+8,z*1.04]),2.5,ring)
      oval(59*s,248,137,55,45,23,ring,0,-.27,s*.22)
      oval(61*s,251,149,46,36,19,antique?'#633427':'#382d50',0,-.27,s*.22)
      oval(63*s,253,156,40,31,17,antique?'#695a82':'#887ba6',0,-.27,s*.22)
      cord([[35*s,256,173],[49*s,267,173],[69*s,269,170]],3.2,'#e7e2ff')
      cord([[40*s,245,171],[60*s,260,174],[85*s,264,168]],1.9,'#c9daff')
      cord([[83*s,236,167],[88*s,243,166],[91*s,249,164]],2.5,antique?'#f1a450':'#98b8ff')
    }
    cord([[-18,250,149],[0,256,153],[18,250,149]],7,ring)
    if(antique){
      // The braid curves around the left shoulder, articulated at two crossings.
      const chain=[segment(1,root,[66,113,-103])]
      const dirs=[[110,-132,150],[56,-128,143],[-23,-165,58]]
      for(let j=1;j<3;j++)chain.push(segment(j+1,chain[j-1],dirs[j-1]))
      for(let j=0;j<3;j++){
        const [dx,dy,dz]=dirs[j]
        for(let k=0;k<4;k++){
          const sign=k%2===0?1:-1,u=k/4
          const point=(t,x,z)=>[(u+t)*dx+x*sign,(u+t)*dy,(u+t)*dz+z]
          chain[j].add(lock([point(-.15,-39,-5),point(.03,-8,22),point(.24,34,5),
            point(.39,20,-16),point(.53,-8,-28)],34-3*j,k%3===0?shade:hair,.87,true))
        }
      }
      chain[2].add(oval(-22,-176,60,32,14,31,star===3?glow('#ffe078'):ring))
      chain[2].add(lock([[-22,-169,54],[-23,-199,55],[-41,-226,60],[-37,-252,46]],27,hair,.87,true))
    }
  }
  if(star>1){
    box(125,154,93,15,15,6,metal(trim),0,.82,.78)
    oval(129,154,97,5,5,5,subject)
  }
}
// Fine pigmented lines follow the volume of each lock, from root to tip.
function fibers(){
  if(textures.has('hair'))return textures.get('hair')
  const canvas=sheet(256),c=canvas.getContext('2d')
  const gradient=c.createLinearGradient(0,0,0,256)
  for(const [t,k] of [[0,206],[.24,227],[.45,213],[.57,238],[.62,255],[.69,231],[.86,217],[1,171]])gradient.addColorStop(t,'rgb('+[k,k,k].join(',')+')')
  c.fillStyle=gradient;c.fillRect(0,0,256,256)
  for(let j=0;j<132;j++){
    const x=1.94*j+1.5*sin(j*17)
    c.lineWidth=.5+2.3*((j*17)%11)/10
    c.strokeStyle=j%3?'rgba(50,21,38,.16)':'rgba(255,248,236,.91)'
    c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+6,98,x-4,151,x,256);c.stroke()
  }
  const map=paint(canvas,'Hair_satin')
  textures.set('hair',map)
  return map
}
