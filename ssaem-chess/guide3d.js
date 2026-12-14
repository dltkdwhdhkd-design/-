// Lazy viewer. One WebGL context survives page changes within the collection.
import * as THREE from './three.js';
import {make,pose} from './actors.js';
import {frames,motions} from './skeleton.js';
import {lights} from './studio.js';
import {portraitPass} from './finish.js';
import {icon} from './icons.js';

let renderer;
const PI=Math.PI;
const directions=[0,PI/2,PI];
function release(rig){
  const materials=new Set();
  rig.root.traverse(o=>{
    if(o.geometry)o.geometry.dispose();
    if(o.material)materials.add(o.material);
  });
  materials.forEach(m=>m.dispose());
  rig.root.removeFromParent();
}

export function preview(panel,id,star,onFailure){
  if(!renderer||renderer.getContext().isContextLost()){
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(!context)throw new Error('WebGL 2 unavailable');
    renderer=new THREE.WebGLRenderer({canvas,context,antialias:true,alpha:true});
    renderer.setPixelRatio(2);
  }
  const view=renderer, canvas=view.domElement;
  const one=q=>panel.querySelector(q);
  const stage=one('.modelstage'),slider=one('input[type=range]'),count=one('output');
  const play=one('[data-play]'),speed=one('select');
  const listeners=new AbortController();
  function listen(el,event,fn){el.addEventListener(event,fn,{signal:listeners.signal});}
  function select(key,i){
    panel.querySelectorAll('[data-'+key+']').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
  }
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.05,40);
  const turntable=new THREE.Group();
  scene.add(turntable);
  lights(scene);
  const ink=portraitPass(view);
  let compare=false,zoom=1;
  let rig, width=0,height=0,angle=-.07,tilt=-.034,mode=0;
  let act=0,frame=0,variant=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last=0,raf=0,dirty=true,closed=false,duration=0;
  const aim=new THREE.Vector3(), box=new THREE.Box3();
  function putCamera(y,extent,aspect,t){
    camera.top=extent/2;camera.bottom=-camera.top;
    camera.right=camera.top*aspect;camera.left=-camera.right;
    camera.position.set(0,y+8*Math.sin(t),8*Math.cos(t));
    camera.lookAt(aim.set(0,y,0));camera.updateProjectionMatrix();
  }
  // Sample a single envelope per action to keep long props inside the viewport
  // without making the camera zoom in and out as the actor moves.
  function fit(){
    const section=new THREE.Box3(),world=new THREE.Matrix4(),m=new THREE.Matrix4().makeRotationX(tilt);
    box.makeEmpty();
    const steps=act===0?6:10;
    const rotation=turntable.rotation.y;
    for(let j=0;j<=steps;j++){
      pose(rig,motions[act],duration*j/steps,variant);
      turntable.updateMatrixWorld(true);
      rig.root.traverseVisible(o=>{
        const g=o.geometry;
        if(!g)return;
        if(!g.boundingBox)g.computeBoundingBox();
        section.copy(g.boundingBox).applyMatrix4(world.multiplyMatrices(m,o.matrixWorld));
        box.union(section);
      });
    }
    turntable.rotation.y=rotation;
    box.expandByPoint(aim.set(0,0,0));

  }
  function equipment(visible){
    rig.gearR.visible=rig.gearL.visible=visible;
    for(const el of rig.root.children)if(el!==rig.hips)el.visible=visible;
    if(id===12)for(const arm of [rig.foreR,rig.foreL]){
      for(const el of arm.children)if(el.isGroup)el.visible=visible;
    }
  }
  function draw(){
    if(!width||!height||closed||mode===2)return;
    if(mode===1){
      pose(rig,'Rest',0);
      equipment(false);
      const third=width/3,ratio=third/height;
      const span=Math.max(2.07,1.46/ratio);
      putCamera(.925,span,ratio,0);
      view.setScissorTest(true);
      for(let i=0;i<3;i++){
        turntable.rotation.y=directions[i];
        view.setViewport(i*third,0,third,height);
        view.setScissor(i*third,0,third,height);
        view.render(scene,camera);
      }
      view.setScissorTest(false);
      equipment(true);rig.base.visible=!compare;
    }else{
      turntable.rotation.y=angle;
      if(dirty){fit();dirty=false;}
      const ratio=width/height;
      const extent=Math.max(box.max.y-box.min.y,(box.max.x-box.min.x)/ratio);
      const centerY=(box.min.y+box.max.y)/2/Math.cos(tilt);
      const focus=new THREE.Vector3();
      pose(rig,motions[act],Math.min(duration,frame),variant);
      rig.head.getWorldPosition(focus);
      putCamera(zoom===1?centerY:centerY+(focus.y+.06-centerY)*Math.min(.93,(zoom-1)*.74),extent*(compare?1.135:1.067)/zoom,ratio,tilt);
      const x=(box.max.x+box.min.x)/2;
      camera.position.x=zoom===1?x:focus.x;
      view.setViewport(0,0,width,height);
      ink.paint(scene,camera);
      const f=Math.min(duration,Math.round(frame));
      if(Number(slider.value)!==f)slider.value=f;
      const label=f+' / '+duration;
      if(count.textContent!==label)count.textContent=label;
    }
  }
  function markPlay(){
    play.innerHTML=icon(playing?'pause':'play');
    play.title=playing?'일시 정지':'재생';
    play.setAttribute('aria-label',play.title);
  }
  function tick(now){
    raf=0;
    if(closed||mode||!playing)return;
    const dt=last?Math.min(100,now-last):0;
    last=now;
    frame+=dt*.03*Number(speed.value);
    if(frame>=duration+(act<2?0:act===5||act===6?26:13)){
      frame=0;
      if(act===2){variant++;dirty=true;}
    }
    draw();
    raf=requestAnimationFrame(tick);
  }
  function refresh(){
    if(closed)return;
    cancelAnimationFrame(raf);raf=0;last=0;
    markPlay();draw();
    if(!mode&&playing)raf=requestAnimationFrame(tick);
  }
  function resize(){
    width=Math.floor(stage.clientWidth/(compare?2:1));height=stage.clientHeight;
    if(!width||!height||closed)return;
    view.setSize(width,height,false);
    refresh();
  }
  function show(n){
    mode=n===3?0:n;
    compare=n===3;
    panel.classList.toggle('comparing',compare);
    if(compare){angle=0;tilt=0;select('angle',0);act=0;frame=0;duration=frames(id,'Idle');slider.max=duration;select('act',0);dirty=true}
    magnify(1);rig.base.visible=!compare;dirty=true;
    panel.dataset.view=['live','triple','art'][mode];
    select('mode',n);
    canvas.tabIndex=mode?-1:0;
    canvas.setAttribute('aria-label',mode===1?'정면, 측면, 후면의 기본 자세':'3D 캐릭터. 방향키 또는 드래그로 회전');
    resize();
  }
  function tier(next){
    const actor=make(id,next);
    if(rig)release(rig);
    rig=actor;rig.base.visible=!compare;
    turntable.add(actor.root);dirty=true;
    refresh();
  }
  function action(i){
    if(i===act&&i===2)variant++;else variant=0;
    act=i;frame=0;playing=true;dirty=true;
    duration=frames(id,motions[i]);
    slider.max=duration;
    select('act',i);
    refresh();
  }
  function orbit(dx,dy){
    angle+=dx;
    tilt=THREE.MathUtils.clamp(tilt+dy,-.35,.75);
    select('angle',-1);dirty=true;
    draw();
  }
  const magnifier=one('[data-zoom]');
  function magnify(amount){
    zoom=amount;
    magnifier.setAttribute('aria-pressed',String(zoom>1));
    magnifier.textContent=zoom===1?'확대':zoom===1.75?'얼굴':'전신';
    magnifier.title=zoom===1?'상반신 확대':zoom===1.75?'얼굴 확대':'전신 보기';
  }
  let drag;
  listen(canvas,'pointerdown',e=>{
    if(mode||!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  });
  listen(canvas,'pointermove',e=>{
    if(!drag||!e.isPrimary)return;
    orbit((e.clientX-drag.x)*5/width,(e.clientY-drag.y)*1.7/height);
    drag={x:e.clientX,y:e.clientY};
  });
  listen(canvas,'lostpointercapture',()=>{drag=null;});
  listen(canvas,'keydown',e=>{
    if(mode)return;
    if(e.key===' '){e.preventDefault();playing=!playing;refresh();return;}
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    orbit(e.key==='ArrowLeft'?-.23:e.key==='ArrowRight'?.23:0,e.key==='ArrowUp'?-.1:e.key==='ArrowDown'?.1:0);
  });
  listen(panel,'click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if('mode' in d)show(+d.mode);
    if('zoom' in d){magnify(zoom===1?1.75:zoom===1.75?3.6:1);draw()}
    if('act' in d)action(+d.act);
    if('play' in d){
      playing=!playing;
      if(playing&&frame>=duration)frame=0;
      refresh();
    }
    if('replay' in d)action(act);
    if('angle' in d){
      angle=directions[+d.angle];tilt=0;dirty=true;
      select('angle',+d.angle);draw();
    }
  });
  listen(slider,'input',()=>{
    playing=false;frame=Number(slider.value);refresh();
  });
  const observer=new ResizeObserver(resize);
  function dispose(){
    if(closed)return;
    closed=true;
    cancelAnimationFrame(raf);listeners.abort();observer.disconnect();
    if(rig)release(rig);
    ink.dispose();
    canvas.remove();
    view.renderLists.dispose();
  }
  listen(canvas,'webglcontextlost',()=>{dispose();onFailure();});
  try{
    duration=frames(id,motions[act]);slider.max=duration;
    stage.append(canvas);tier(star);show(0);
    observer.observe(stage);
    return {tier,dispose};
  }catch(e){dispose();throw e;}
}
