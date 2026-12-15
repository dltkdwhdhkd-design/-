// Run the board's real replay selection, with a recording canvas and delayed atlas.
import assert from 'node:assert/strict';
import {Arena} from '../arena.js';
import {fight,T} from '../battle.js';
import {expose} from '../film.js';
import {face,facingTracks,idleFrame} from '../facing.js';
import {Live3D} from '../live3d.js';
import {skeleton,frames} from '../skeleton.js';
import {pose} from '../actors.js';
import {steadyGaze} from '../live-render.js';
import * as TH from '../three.js';

globalThis.location={search:''};
globalThis.Image=class{complete=true;naturalWidth=1024};
globalThis.window={devicePixelRatio:1};
const ctx=new Proxy({}, {get:(o,k)=>k==='measureText'?s=>({width:s.length*6}):()=>ctx});
const canvas={getBoundingClientRect:()=>({width:800,height:450}),getContext:()=>ctx};
globalThis.document={createElement:()=>canvas};
const board=(id,slot)=>({board:Array.from({length:28},(_,i)=>i===slot?{id,star:1}:null)});
const recording=fight(board(12,3),{...board(5,4),practice:true},17);
const saved=JSON.stringify(recording);
assert(recording.events.filter(e=>e.type==='attack').length>6);
const arena=Object.assign(Object.create(Arena.prototype),{start(){},canvas,c:ctx,art:()=>null});
function flipped(p,m){
  let value=false;
  expose({scale:x=>value=x<0,drawImage(){}},p,m,{rect:[0,0,1,1,0,0],ratio:1});
  return value;
}
// A left-facing ally and the mirrored right-facing enemy keep their heading
// between punches. A mildly delayed worker must not switch to a sheet on recovery.
for(const side of [0,1])for(const rate of [1,3]){
  const live=arena.live=new Live3D();
  live.mode='worker';live.worker={postMessage(){}};
  let actor,firstAngle,liveFrames=0;
  const render=live.render.bind(live);
  live.render=(points,m,...args)=>{
    render(points,m,...args);
    actor=m[0];
    assert.equal(flipped(actor,m),side===0);
    firstAngle??=actor.yaw;
    assert.equal(actor.yaw,firstAngle);
  };
  arena.play(recording,side);
  for(let i=0;i<720/rate;i++){
    if(i%3===0&&live.busy){
      const req=live.busy;
      live.receive({},req.actors.map(()=>({top:1,span:1,left:0})));
    }
    arena.seek(i*rate/60);
    arena.paint(i*1000/60);
    if(i>=3){assert(actor.live);liveFrames++}
  }
  assert(liveFrames>200);
  assert.equal(arena.sheetActors.size,0);
  arena.seek(.5);
  assert.equal(live.tiles.size,0);
  arena.paint(1);
  assert.equal(actor.yaw,firstAngle);
}
assert.equal(JSON.stringify(recording),saved);

// Straight walking on offset rows is not a sideways turn. A real target
// switch after the walk must face the new opponent by the time of impact.
{
  const unit=(px,py,moving=false)=>({px,py,moving,hp:400,id:12,side:0});
  const path=Array.from({length:25},(_,i)=>{
    const step=Math.min(4,i/3),frac=step%1;
    const x=3+.5*(Math.floor(step)%2?1-frac:frac);
    return {t:i*.1,units:[unit(x,6-step,i<12),unit(2,2),unit(4,2)]};
  });
  const aims=[[{t:1.2,aim:1,duration:.4},{t:1.8,aim:2,duration:.4}],[],[]];
  const [track]=facingTracks(path,aims,0,2.4,-1);
  assert.equal(new Set(track.yaw.slice(0,72)).size,1);
  assert.equal(new Set(track.flip.slice(0,72)).size,1);
  const p={};
  face(p,track,1.5);assert(p.reverse&&Math.sin(p.yaw)<-.99);
  face(p,track,2.1);assert(!p.reverse&&Math.sin(p.yaw)>.99);
  for(let i=1;i<track.yaw.length;i++)assert(Math.abs(track.yaw[i]-track.yaw[i-1])<=.25001);
}

// Stabilizing the head must not move either hand or change the contact frame.
let peak=0;
for(const t of T){
  const r=skeleton(t.id,1);
  r.compass=new TH.Group();r.string=new TH.Group();
  for(const act of ['Idle','Move','Attack','Skill','Hit']){
    const angles=[];
    for(let f=0;f<=frames(t.id,act);f++){
      pose(r,act,act==='Idle'?idleFrame(f/30,t.id):f);
      r.root.updateMatrixWorld(true);
      const hands=[r.gearL,r.gearR].map(v=>v.matrixWorld.clone());
      steadyGaze(r,act);
      r.root.updateMatrixWorld(true);
      assert(hands[0].equals(r.gearL.matrixWorld)&&hands[1].equals(r.gearR.matrixWorld));
      const forward=new TH.Vector3(0,0,1).transformDirection(r.head.matrixWorld);
      angles.push(Math.atan2(forward.x,forward.z)*180/Math.PI);
    }
    const span=Math.max(...angles)-Math.min(...angles);
    if(act==='Attack')peak=Math.max(peak,span);
    assert(span<({Idle:1,Move:3,Attack:7,Skill:13,Hit:5})[act],t.name+' '+act+' '+span);
  }
}
console.log('Stable 1×/3×, both board views, walk, target change, replay seek and 19 rigs. Peak basic attack head yaw span',peak.toFixed(2));
