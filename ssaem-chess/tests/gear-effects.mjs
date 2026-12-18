// Verify real impact, timing and formation effects independently of inventory.
import assert from 'node:assert/strict';
import {T,ITEMS,equipment,previewBoard,fight} from '../battle.js';
import {icon} from '../icons.js';
const unit=(id,gear=[],star=1)=>({id,star,item:gear[0],item2:gear[1],item3:gear[2]});
const single=(...args)=>({board:[null,null,null,unit(...args)]});
const dummy={...single(5),practice:true};
const events=(r,type,uid=0)=>r.events.filter(e=>e.type===type&&e.from===uid);
const ticks=(r,uid=0)=>events(r,'attack',uid).map(e=>Math.round(60*e.t));
const lab=(id,...gear)=>fight(single(id,gear),dummy,17);
const skillHit=r=>events(r,'hit').find(e=>e.skill);
const skillMana=r=>{
  const e=events(r,'skill')[0];
  return r.frames.find(f=>f.t>=e.t+e.delay-1e-6).units[0].mp;
};
assert.equal(new Set(ITEMS.map(o=>o.icon)).size,ITEMS.length);
for(const item of ITEMS)assert(icon(item.icon).includes('<path'));
assert.deepEqual(new Set(T.flatMap(t=>t.recommend)),new Set(ITEMS.map(o=>o.id)));
{
  // The third slot changes both stats and the replay. Slots do not
  // change the order in which conditional effects are evaluated.
  const three=['quill','bell','ruler'];
  const r=lab(3,...three);
  assert.deepEqual(equipment(r.frames[0].units[0]),three);
  assert.deepEqual(r.events,lab(3,'ruler','quill','bell').events);
  assert.notDeepEqual(r.events,lab(3,'quill','bell').events);
  assert.deepEqual(lab(3,'bell','ruler','bell'),lab(3,'bell','ruler'));
  assert.equal(events(lab(3,'ruler'),'hit')[0].value,Math.round(T[3].atk/(1+.30*.55)));
  const base=ticks(lab(3)),fast=ticks(lab(3,'bell'));
  assert.equal(fast[1],Math.round(60/(T[3].speed*1.4)));
  const i=fast.findIndex(t=>t>=360);
  assert.equal(fast[i+1]-fast[i],base[1]);
}
{
  const caster=lab(11,'memo','prism');
  assert.equal(skillMana(caster),12);
  assert.equal(skillMana(lab(11)),0);
  assert.equal(skillHit(caster).value,Math.round(210*.8*1.32));
  const shot=gear=>fight(single(11,['note']),single(5,gear,3),17);
  const mat=shot(['mat']),plain=shot([]);
  assert.equal(skillHit(mat).value,Math.round(skillHit(plain).value*.76));
  assert.equal(events(mat,'hit')[0].value,events(plain,'hit')[0].value);
}
{
  const r=fight(single(1,['flask']),single(6),17);
  const drains=events(r,'heal');
  assert(drains.length>0);
  for(const heal of drains){
    const hit=events(r,'hit').find(h=>h.t===heal.t&&!h.skill);
    assert(hit);
    assert.equal(heal.value,Math.min(T[1].hp-heal.hpBefore,Math.round(.22*(hit.hpBefore-hit.hpAfter))));
  }
  const kit=fight(single(1,['kit']),single(6,[],2),17);
  const saves=events(kit,'shield');
  assert.equal(saves.length,1);
  assert(saves[0].hpBefore<=.35*T[1].hp&&saves[0].hpBefore>0);
  assert.equal(saves[0].duration,5);
  assert.equal(saves[0].value,Math.round(T[1].hp*.25));
}
{
  const group=slots=>{
    const team=single(3);
    for(const i of slots)team.board[i]=unit(2,['flag']);
    return team;
  };
  const rate=team=>previewBoard(team)[3].rate;
  const one=group([2]),two=group([2,4]),none=group([]),distant=group([1]);
  assert.equal(rate(one),rate(none)+.14);
  assert.equal(rate(two),rate(one));
  assert.equal(rate(distant),rate(none));
  assert.equal(rate(single(3,['flag'])),rate(none));
  const r=fight(two,dummy,17);
  assert.equal(ticks(r,1)[1],Math.round(60/(T[3].speed*rate(two))));
  assert.deepEqual(fight(two,dummy,17,false),{...r,frames:[],events:[]});
}
console.log('신규 장비 8종의 적중, 회복, 보호막, 시간, 인접 효과와 세 번째 칸 전투 기록 검증 완료');
