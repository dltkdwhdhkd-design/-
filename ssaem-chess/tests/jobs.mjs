import assert from 'node:assert/strict';
import {T, ADVANCED_ITEMS, previewBoard, fight} from '../battle.js';

const unit=(id,item,item2,star=1)=>({id,item,item2,star});
const solo=(...args)=>({board:[null,null,null,unit(...args)]});
const stats=(...args)=>previewBoard(solo(...args))[3];
const dummy={...solo(5),practice:true};
const practice=(id,item)=>fight(solo(id,item),dummy,17).events.filter(e=>e.from===0);
const hits=(id,item)=>practice(id,item).filter(e=>e.type==='hit'&&!e.skill).map(e=>e.value);

const jobs={tank:[5,9,14],meleeBasic:[6,10,12],meleeSkill:[1,18],rangedBasic:[3,13],rangedSkill:[4,11,15],hybrid:[8,17],support:[0,2,7,16]};
assert.equal(T.length,19);
for(const [name,ids] of Object.entries(jobs)){
  assert.deepEqual(T.filter(t=>t.job===name).map(t=>t.id),ids);
  for(const id of ids){
    const t=T[id];
    assert(t.specialty&&t.roleName&&t.roleTip&&t.shortRole);
    assert(ADVANCED_ITEMS.some(i=>i.id===t.upgrade));
    if(name.startsWith('melee'))assert.equal(t.range,1);
    if(name.startsWith('ranged')||name==='hybrid')assert(t.range>1);
  }
}
assert.deepEqual(jobs.support.map(id=>T[id].supportType),['healer','buffer','healer','buffer']);
// With no damage to heal, send enough mana to complete a teammate's first cast.
{
  const group=solo(16);
  group.board[4]=unit(3);
  const {events}=fight(group,dummy,17);
  const mana=events.find(e=>e.type==='mana'&&e.from===0&&e.to===1);
  assert(mana&&mana.value===4);
  assert(events.some(e=>e.type==='skill'&&e.from===1&&e.t>=mana.t));
  assert(!events.some(e=>e.type==='heal'));
}
// The personal basic attack bonus expires together with the armor break.
assert.deepEqual(hits(6).slice(5,11),[42,57,57,57,57,42]);
{
  const hero=stats(1,'fortress');
  assert.deepEqual([hero.maxHp,hero.armor],[1007,60]);
  const incoming=item=>fight(solo(11,'note'),solo(5,item,undefined,3),17).events.find(e=>e.type==='hit'&&e.from===0&&e.skill).value;
  assert.equal(incoming('fortress'),Math.round(incoming()*.88));
}
{
  const hero=stats(1,'ace');
  assert.deepEqual([hero.atk,hero.crit,hero.lifesteal],[T[1].atk*1.26,.24,.15]);
  const events=fight(solo(1,'ace'),solo(6),17).events;
  const heal=events.find(e=>e.type==='heal'&&e.from===0);
  const hit=events.find(e=>e.type==='hit'&&e.from===0&&e.t===heal.t&&!e.skill);
  assert.equal(heal.value,Math.min(hero.maxHp-heal.hpBefore,Math.round(.15*(hit.hpBefore-hit.hpAfter))));
}
{
  assert.equal(stats(12,'swift').rate,1.40);
  // After the spell, only the first two charged punches gain the 70% bonus.
  assert.deepEqual(hits(12,'swift').slice(10,14),[85,119,50,70]);
  assert.equal(stats(11,'spectrum').mp,stats(11).mp+24);
  assert.equal(practice(11,'spectrum').find(e=>e.type==='hit'&&e.skill).value,Math.round(210*.8*1.36));
}
{
  const group=solo(3);
  group.board[2]=unit(2,'council','flag');
  group.board[4]=unit(2,'flag');
  assert.equal(previewBoard(group)[3].rate,1.18);
  assert.equal(stats(1,'council').mpGain,stats(1).mpGain+5);
  const shield=practice(1,'council').find(e=>e.type==='shield');
  assert.deepEqual([shield.t,shield.value,shield.duration],[0,Math.round(T[1].hp*.18),10]);
}
console.log('19명 역할과 사거리, 마나 지원, 방어력 약화, 상위 장비 5종의 실제 효과 확인');
