// Check actual releases. Splash damage, cleaves and extra arrows never count as swings.
import assert from 'node:assert/strict';
import {T,teacherAtStar,previewBoard,openingSpeed,fight} from '../battle.js';
import {practice,damageSummary,analysisView,mountLab} from '../damage.js';

const basics=T.filter(t=>t.style==='평타형').map(t=>t.id);
const casters=T.filter(t=>t.style==='스킬형').map(t=>t.id);
assert.deepEqual(basics,[3,6,10,12,13]);
assert.deepEqual(casters,[1,4,11,15,18]);
for(const star of [1,2,3]){
  for(const kit of [[],['watch'],['quill'],['swift']]){
    const count=id=>practice(id,star,kit).attacks;
    for(const family of ['melee','ranged']){
      const role=ids=>ids.filter(id=>T[id].job.startsWith(family));
      const slowest=Math.min(...role(basics).map(count));
      const fastest=Math.max(...role(casters).map(count));
      assert(slowest>=fastest+5,star+'★ '+family+' '+kit);
    }
  }
  for(const id of basics){
    const bare=practice(id,star,[]);
    assert(practice(id,star,['swift']).attacks>=bare.attacks+3);
    assert(practice(id,star,['watch']).attacks>bare.attacks);
    assert(practice(id,star,['quill']).attacks>bare.attacks);
  }
  for(const id of casters){
    assert(teacherAtStar(id,star).mpGain>=27);
    assert(practice(id,star,[]).casts>=2);
  }
}

// Same exercise bonus, different roles. Test actual combat with an exercise
// partner, in addition to the isolated single-attacker exercise lab.
const lineup=item=>({board:[null,null,{id:11,star:2},{id:12,star:2,item},{id:1,star:2}]});
const dummy={practice:true,board:[null,null,{id:5,star:1},{id:5,star:1},{id:5,star:1}]};
const base=previewBoard(lineup())[3];
assert.equal(base.rate,1.4);
for(const [item,scale] of [[null,1],['watch',1.25],['swift',1.4]]){
  const a=lineup(item),u=previewBoard(a)[3],r=fight(a,dummy,1);
  assert(Math.abs(openingSpeed(u)-openingSpeed(base)*scale)<1e-8);
  assert.deepEqual(fight(a,dummy,1,false),{...r,frames:[],events:[]});
  const report=damageSummary(r,0,19);
  const get=id=>report.teams[0].find(o=>o.id===id);
  const melee=get(12),science=get(11);
  assert(melee.attacks>science.attacks*1.8);
  assert.equal(melee.mpGain,9);
  assert.equal(science.mpGain,31);
  assert.equal(melee.openingSpeed,openingSpeed(u));
  assert(analysisView(report).includes('운동 역학'));
}
for(const id of [1,11,12]){
  const root={querySelector:()=>({focus(){}})};
  const clean=mountLab(root,id,2,null,null,[]);
  const solo=practice(id,2,[]),withPE=practice(id,2,[],3,true);
  assert(solo.attacks<withPE.attacks);
  assert(root.innerHTML.includes(solo.attacks+'회 → '+withPE.attacks+'회'));
  clean();
}
assert.equal(practice(15,2,[],3,true).attacks,practice(15,2,[]).attacks);

// At high speed the animation may not override the shorter attack timer.
// The next attack still waits until the previous release and recovery.
{
  const p=lineup('swift');
  Object.assign(p.board[3],{star:3,item2:'watch',item3:'bell'});
  const r=fight(p,dummy,45);
  const shots=r.events.filter(e=>e.id===12&&e.type==='attack'&&e.cancelAt==null);
  const gap=Math.round(60/openingSpeed(previewBoard(p)[3]));
  assert(gap<16);
  assert.equal(Math.round((shots[1].t-shots[0].t)*60),gap);
  for(const [i,e] of shots.entries()){
    assert(e.delay>0&&e.delay<e.duration);
    if(i)assert(shots[i-1].t+shots[i-1].duration<=e.t+.0001);
  }
}
console.log('평타형과 스킬형 10명, 모든 성급, 공격 속도 장비, 운동 역학과 실제 타격 간격 확인');
