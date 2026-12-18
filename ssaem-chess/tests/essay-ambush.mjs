import assert from 'node:assert/strict';
import {fight,skillDescription,T,teacherAtStar} from '../battle.js';
import {damageSummary,practice} from '../damage.js';

const team=(cards,star=2)=>{
  const board=Array(28).fill(null);
  for(const [slot,id] of Object.entries(cards))board[slot]={id,star};
  return {board};
};
const dummies={...team({16:3,17:3,18:3}),practice:true};
const dive=gear=>{
  const a=team({24:10});
  Object.assign(a.board[24],gear);
  return fight(a,dummies,7);
};
const firstHit=r=>r.events.find(e=>e.type==='hit'&&e.id===10);
const opening=r=>r.frames.find(f=>f.t===.8).units[0];
const normal=dive({});
const summary=damageSummary(normal,0).teams[0][0];
assert.equal(summary.ambush,380);
assert.equal(summary.skill,380+(summary.casts-1)*240);
assert.equal(summary.total,summary.skill+summary.basic);
assert.equal(opening(normal).mp,teacherAtStar(10,2).startMp);
assert.equal(opening(normal).boosted,false);
const firstAttack=r=>r.events.find(e=>e.type==='hit'&&!e.skill);
assert.equal(firstAttack(normal).value,Math.round(teacherAtStar(10,2).atk/1.3));
assert.equal(normal.events.find(e=>e.type==='skill'&&!e.kind).variant,0);
assert.equal(opening(dive({item:'memo'})).mp,opening(normal).mp+12);
assert(firstAttack(dive({item:'ribbon'})).value>firstAttack(normal).value);
assert.equal(firstHit(dive({item:'ink'})).value,486);
assert.equal(firstHit(dive({item:'prism'})).value,502);
const target=team({17:3});
target.board[17].item='mat';
assert.equal(firstHit(fight(team({24:10}),target,7)).value,289);
// Interrupting a free opener must not refund a full mana bar or retry it.
const silencer=team({24:4});
silencer.board[24].item='note';
silencer.perks=['start'];
const interrupted=fight(team({24:10},3),silencer,7);
const attempts=interrupted.events.filter(e=>e.kind==='ambush');
assert.equal(attempts.length,1);
assert.equal(attempts[0].type,'skill');
assert.equal(attempts[0].cancelAt,interrupted.events.find(e=>e.type==='silence').t);
assert(opening(interrupted).mp<opening(interrupted).maxMp);
assert.equal(damageSummary(interrupted,0).teams[0][0].ambush,0);
for(const item of ['marker','lens','ruler','sweep','swift']){
  const r=dive({item});
  const hit=firstHit(r);
  assert.equal(hit.value,380);
  assert.equal(hit.t,.8);
  assert.equal(hit.crit,false);
  assert(!r.events.some(e=>e.kind==='sweep'&&e.t<=hit.t));
}
for(const [star,power] of [[1,225],[2,380],[3,630]]){
  assert(skillDescription(T[10],star).includes(String(power)));
  assert.equal(practice(10,star,[],3,false,true).ambush,power);
  assert.equal(practice(10,star,[],1,false,true).ambush,power);
  assert.equal(practice(10,star,[]).ambush,undefined);
}
function essay(ids,star){
  const a=team(ids,star);
  a.board[0].item='memo';
  a.board[0].item2='note';
  const r=fight(a,{...team({2:5,3:5,4:5}),practice:true},42);
  const casts=r.events.filter(e=>e.from===0&&e.type==='skill'&&e.cancelAt==null&&e.t+e.delay<=r.duration);
  const shields=r.events.filter(e=>e.from===0&&e.type==='shield'&&e.t>0);
  assert(casts.length>0);
  return {casts,shields};
}
for(const star of [1,2,3]){
  const {casts,shields}=essay([6,7,14,3],star);
  assert(casts.length>=2);
  assert.equal(shields.length,1);
  const [shield]=shields;
  assert.equal(shield.to,0);
  assert.equal(shield.value,Math.round(teacherAtStar(6,star).hp*.18));
  assert.equal(shield.duration,4);
  assert(Math.abs(shield.t-casts[0].t-casts[0].delay)<1e-6);
}
for(const ids of [[6,7],[6,7,14,14],[6,6,14,3],[6,5,8,10,13,18]])
  assert.equal(essay(ids,2).shields.length,0);
console.log('후열 기습의 스킬 판정, 장비·마나·연표 중첩, 국어·수학 첫 논설문 보호막 확인');
