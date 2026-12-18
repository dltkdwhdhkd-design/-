import assert from 'node:assert/strict';
import {T,teacherAtStar,fight,throughTarget,fieldFilters} from '../battle.js';
import {ambushNotice} from '../tactics.js';
import {damageSummary} from '../damage.js';
import {skeleton} from '../skeleton.js';
import {props} from '../props.js';
import {pose} from '../actors.js';
import {Vector3} from '../three.js';

const team=(cards,star=2)=>{
  const board=Array(28).fill(null);
  for(const [pos,id] of cards)board[pos]={id,star};
  return {board};
};
const squad=ids=>({...team(ids.map((id,i)=>[i,id])),perks:['start','focus']});
const duel=(a,b)=>fight(squad(a),squad(b),7);
assert.equal(new Set(T.map(t=>t.shortRole)).size,19);
assert.deepEqual(fieldFilters.control[1],[1,4,9,17,18]);
for(const star of [1,2,3]){
  const hero=teacherAtStar(10,star);
  assert(hero.hp<teacherAtStar(12,star).hp*.65);
  for(const guard of [false,5,9,14])for(const reverse of [false,true]){
    const a=team([[24,10],[3,12]],star);
    const b=team([[24,3],guard===false?[3,5]:[23,guard]],star);
    const notice=ambushNotice(a,b);
    assert(notice.includes('황민지'));
    if(guard!==false)assert(notice.includes(T[guard].name));
    const args=reverse?[b,a,12]:[a,b,12];
    const r=fight(...args);
    assert.deepEqual({...r,events:[],frames:[]},fight(...args,false));
    const ev=r.events.filter(e=>e.id===10);
    assert.equal(ev.filter(e=>e.type==='leap').length,1);
    assert.equal(ev[0].guarded,guard!==false);
    const first=ev.find(e=>e.type==='hit');
    const target=r.frames[0].units[first.to];
    assert.equal(first.t,guard===false ? .8 : .6);
    assert.equal(target.id,guard===false?3:guard);
    const basic=Math.round(hero.atk*100/(100+teacherAtStar(target.id,star).armor));
    assert.equal(first.value,guard===false?[225,380,630][star-1]:basic);
    assert.equal(first.skill,guard===false);
    assert.equal(ev.filter(e=>e.type==='skill'&&e.kind==='ambush').length,guard===false?1:0);
    assert.equal(first.kind==='ambush',guard===false);
  }
  for(const id of [3,11,12]){
    const r=skeleton(id,star);props(r,id,star);
    const at=f=>{
      pose(r,'Skill',f);r.root.updateMatrixWorld(true);
      return r.joints.flatMap(o=>o.matrixWorld.elements);
    };
    const start=at(0);
    for(let f=0;f<=T[id].skillFrames;f+=.5){
      assert(at(f).every(Number.isFinite));
      if(id===3&&f>=6&&f<=15){
        const wrist=r.gearL.getWorldPosition(new Vector3());
        const nock=r.string.localToWorld(new Vector3(-.41,0,0));
        assert(wrist.distanceTo(nock)<.001);
      }
    }
    const end=at(T[id].skillFrames);
    assert(start.every((a,j)=>Math.abs(a-end[j])<.00001),id+' endpoints');
  }
}
for(const [a,b] of [
  [[[3,10]],[[24,3]]],[[[24,10]],[[3,3]]],[[[24,10]],[[24,1]]],
  [[[24,10]],[[24,3],[23,1],[25,1],[17,1],[18,1]]]
])assert(!fight(team(a),team(b)).events.some(e=>e.type==='leap'));
{
  const r=fight(team([[21,10],[22,10],[23,10]]),team([[24,3],[20,5]]));
  const occupied=r.frames[0].units.map(u=>u.x+u.y*7);
  assert.equal(new Set(occupied).size,occupied.length);
}
{
  const r=duel([4],[1]),e=r.events.find(e=>e.type==='silence');
  assert(r.events.some(q=>q.from===e.to&&q.type==='skill'&&q.cancelAt===e.t));
  assert(!r.events.some(q=>q.from===e.to&&q.type==='skill'&&q.t>e.t&&q.t<e.t+e.duration));
  const block=duel([14],[1]).events;
  const resisted=block.find(q=>q.type==='resist');
  assert.equal(resisted.effect,'stun');
  assert(!block.some(q=>q.type==='stun'&&q.t===resisted.t&&q.to===resisted.to));
  const slow=duel([17],[5]);
  const mark=slow.events.find(e=>e.type==='slow');
  const attack=slow.events.find(e=>e.type==='attack'&&e.from===mark.to&&e.t>mark.t);
  assert(attack.t<mark.t+2&&attack.duration===Math.round(T[5].attackFrames*2/.78)/60);
  const clean=duel([7,0],[17,17]);
  const clear=clean.events.find(e=>e.type==='cleanse');
  assert(clean.events.some(e=>e.type==='slow'&&e.t<clear.t&&e.t+2>clear.t&&e.to===clear.to));
  assert(!clean.frames.find(f=>f.t>=clear.t).units[clear.to].slowed);
  const cranes=n=>duel([16,8,9,13,18].slice(0,n),[1,2,3,4,5]).events.filter(e=>e.type==='crane');
  assert.equal(cranes(4).length,0);
  assert.equal(cranes(5)[0].value,30);
}
{
  const r=duel([12],[6]),ev=r.events;
  const counters=ev.filter(e=>e.type==='counter');
  assert(counters.length>0&&counters.length<=ev.filter(e=>e.type==='shield'&&e.id===12).length);
  for(const c of counters)assert(ev.some(e=>e.type==='hit'&&e.kind!=='counter'&&e.blocked&&e.to===c.from&&e.t===c.t));
  assert(damageSummary(r,0).teams[0][0].counter>0);
  assert.equal(throughTarget(21,22,[{cell:23},{cell:26}]).cell,23);
  assert.equal(throughTarget(21,22,[{cell:15},{cell:29}]),null);
  const pool=duel([11],[5,5,5]).events.filter(e=>e.type==='pool');
  assert.deepEqual(pool.slice(0,3).map(e=>Math.round((e.t-pool[0].t)*60)),[0,36,72]);
  assert.equal(pool[0].cell,pool[2].cell);
}
console.log('역할별 배치, 암살·호위, 침묵·둔화·방어·정화, 반격, 관통, 약품, 3D 모션 확인');
