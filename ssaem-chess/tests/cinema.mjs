import {strict as assert} from 'node:assert';
import {fight} from '../battle.js';
import {direct,playhead} from '../director.js';
let total=0,kill=0,spell=0;
const hero=(list,turn)=>({perks:['start','magic'],board:Array.from({length:28},(_,i)=>list[i-2]==null?null:{id:list[i-2],star:(i+turn)%3+1})});
for(let i=0;i<168;i++){
  const cards=n=>Array.from({length:1+i%6},(_,j)=>(i+n+j*3)%14);
  const a=hero(cards(0),i),b=i%13===0?{monster:1}:hero(cards(5),i+1);
  const r=fight(a,b,9187+i),plan=direct(r),off=fight(a,b,9187+i,false);
  assert.equal(r.duration,off.duration);assert.equal(r.winner,off.winner);
  assert(plan.duration>=r.duration&&plan.shots.length<=3);
  for(const shot of plan.shots){
    total++;kill+=+shot.kill;spell+=+shot.skill;
    const {e,action}=shot;
    assert(r.events.includes(action)&&r.events.includes(e));
    assert.equal(e.from,shot.src.uid);assert.equal(e.to,shot.dst.uid);
    assert.equal(e.hpBefore,shot.before);assert.equal(e.hpAfter,shot.after);
    assert.equal(playhead(plan,shot.contact).t,e.t);
    assert.equal(playhead(plan,shot.contact+.05).t,e.t);
    if(shot.kill)assert.equal(shot.after,0);
  }
  let prev=0;
  for(let t=0;t<=plan.duration;t+=1/90){
    const s=playhead(plan,t);
    assert(s.t>=prev-1e-9&&s.t<=r.duration+.00001&&s.speed>=0);
    prev=s.t;
  }
  assert(Math.abs(playhead(plan,plan.duration).t-r.duration)<1e-6);
}
assert(total>150&&kill>30&&spell>40);
console.log('168 deterministic battles', {total,kill,spell});
