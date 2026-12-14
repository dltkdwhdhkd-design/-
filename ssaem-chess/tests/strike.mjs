// Run the real bone hierarchy and hand IK, without requiring a GPU.
import assert from 'node:assert/strict';
import {skeleton} from '../skeleton.js';
import {props} from '../props.js';
import {pose} from '../actors.js';
import {T} from '../battle.js';
import {Arena} from '../arena.js';
globalThis.Image=class{complete=true;naturalWidth=1024};
let clips=0,samples=0;
for(const {id,hitFrame:t,attackFrames:n} of T)for(let star=1;star<=3;star++){
  const r=skeleton(id,star);
  props(r,id,star);
  const model=(a,f,v=0)=>{
    pose(r,a,f,v);
    r.root.updateMatrixWorld(true);
    const m=r.joints.flatMap(j=>j.matrixWorld.elements);
    assert(m.every(Number.isFinite),id+' invalid joint at '+f);
    return m;
  };
  const rest=model('Idle',0);
  for(let v=0;v<(id===6?3:[1,12].includes(id)?2:1);v++){
    const wrists=f=>{
      model('Attack',f,v);
      return [r.gearR,r.gearL].map(j=>j.matrixWorld.elements.slice(12,15));
    };
    const a=wrists(t-3),b=wrists(t);
    const travel=a.map((p,j)=>Math.hypot(...p.map((x,i)=>x-b[j][i])));
    assert(Math.max(...travel)>.24,id+' '+v+' no release');
    for(let frame=0;frame<=n;frame+=.25){
      const m=model('Attack',frame,v);
      if(frame===0||frame===n)assert(m.every((x,i)=>Math.abs(x-rest[i])<1e-6),id+' endpoint');
      samples++;
    }
    clips++;
  }
}
// A killing blow must keep the victor facing its target through recovery.
// Cancelled attacks do not postpone celebration.
const arena=Object.create(Arena.prototype);
arena.start=()=>{};
arena.canvas={};
const frames=[{t:0,units:[{id:1,side:0},{id:5,side:1}]},{t:3}];
const events=[{type:'attack',from:0,t:2.8,delay:.2,duration:.5},
  {type:'skill',from:0,t:2.99,duration:1.5,cancelAt:3},
  {type:'attack',from:1,t:2.91,duration:1}];
arena.play({frames,winner:0,events});
assert.equal(arena.cheerAt,3.3);
console.log(clips,'attack variants,',samples,'skeletal samples and final recovery OK');
