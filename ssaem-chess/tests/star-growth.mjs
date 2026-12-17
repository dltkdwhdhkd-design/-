import assert from 'node:assert/strict';
import {T,previewBoard,fight,skillDescription} from '../battle.js';
import {practice} from '../damage.js';

// One-star HP, attack and first resolved skill effects in teacher ID order.
const baseline=[
  [590,54,{heal:360,haste:30}],
  [800,48,{hit:230,stun:1.5}],
  [610,60,{haste:40}],
  [480,80,{hit:180}],
  [510,46,{hit:1720}], // 220 + 30% of an untouched 5,000 HP dummy
  [910,50,{shield:240}],
  [790,76,{hit:190}],
  [570,54,{heal:180}],
  [500,66,{hit:216}], // four or more basics charge the first echo to +20%
  [915,52,{hit:90,stun:1.5}],
  [755,70,{hit:150}],
  [535,50,{hit:210}],
  [800,73,{hit:95,shield:170}],
  [475,67,{hit:165}],
  [890,52,{shield:210}],
  [490,47,{hit:205}],
  [610,59,{heal:145}],
  [525,69,{hit:125}],
  [780,43,{hit:215,stun:1}]
];
const solo=(id,star)=>({board:[null,null,null,{id,star}]});
const dummies={practice:true,board:[null,null,{id:5,star:1},{id:5,star:1},{id:5,star:1}]};
const stars=[1,2,3];
assert.equal(T.length,baseline.length);
for(const teacher of T){
  const {id,name,armor,speed,startMp,mpGain}=teacher;
  const [maxHp,atk,effects]=baseline[id];
  // The card thrower needs mana from incoming hits to cast within 12s.
  const opponent=effects.heal?solo(-6,1):id===13?solo(5,2):dummies;
  const descriptions=stars.map(star=>skillDescription(teacher,star));
  for(const desc of descriptions)assert.doesNotMatch(desc,/undefined|NaN|null/,name);
  assert.equal(new Set(descriptions).size,3,`${name} skill description: ${descriptions.join(' / ')}`);
  const samples=stars.map(star=>{
    const team=solo(id,star);
    const unit=previewBoard(team)[3];
    const values={maxHp:unit.maxHp,atk:unit.atk,armor:unit.armor,speed:unit.data.speed,
      mp:unit.mp,mpGain:unit.mpGain};
    // Two identical bosses trade blows. The healer has a wounded ally
    // with no traits, shields or self-heal to dilute the measurement.
    if(effects.heal){
      team.board[10]=team.board[3];
      team.board[3]={id:-6,star:1};
    }
    const {events,frames}=fight(team,opponent,17);
    for(const type of Object.keys(effects)){
      const event=events.find(e=>e.id===id&&e.type===type&&(type!=='hit'||e.skill));
      assert(event,`${name} ${star}★ missing ${type}`);
      if(id===3)assert.equal(event.value,[180,230,300][star-1]);
      if(id===4){
        assert.equal(event.hpBefore,5000);
        assert.equal(event.value,[1720,1910,2160][star-1]);
      }
      if(id===15)assert.equal(event.value,[205,330,525][star-1]);
      if(type==='heal')assert(event.hpAfter<frames[0].units[event.to].maxHp,`${name} ${star}★ heal may be capped`);
      values[type]=event.value;
    }
    return values;
  });
  assert.deepEqual(samples[0],{maxHp,atk,armor,speed,mp:startMp,mpGain,...effects},`${name} 1★`);
  for(const key of Object.keys(samples[0])){
    const [a,b,c]=samples.map(sample=>sample[key]);
    assert(a<b&&b<c,`${name} ${key}: ${a} → ${b} → ${c}`);
  }
  for(const low of [1,2]){
    const weaker=solo(id,low),stronger=solo(id,low+1);
    for(let seed=0;seed<12;seed++){
      assert.equal(fight(stronger,weaker,seed,false).winner,0,`${name} ${low+1}★ left`);
      assert.equal(fight(weaker,stronger,seed,false).winner,1,`${name} ${low+1}★ right`);
    }
  }
  if(teacher.style)for(const gear of [[],teacher.recommend])for(const targets of [1,3]){
    const [a,b,c]=stars.map(star=>practice(id,star,gear,targets).total);
    assert(a<b&&b<c,`${name} ${gear} vs ${targets}: ${a} → ${b} → ${c}`);
  }
}
// The later 1★ chorus must not downgrade an active 3★ chorus or stack with it.
{
  const choir={board:[null,null,{id:2,star:3},{id:2,star:1},{id:0,star:1}]};
  const {events}=fight(choir,dummies,17);
  const [high,low]=events.filter(e=>e.type==='haste'&&e.to===2);
  assert.deepEqual([high.value,low.value],[50,40]);
  const attack=events.find(e=>e.type==='attack'&&e.from===2&&e.t>low.t);
  assert(attack.t<high.t+high.duration);
  assert.equal(attack.duration*60,Math.round(T[0].attackFrames*2/1.5));
}
console.log('19명 전원의 1성 기준값과 1→2→3성 능력치·스킬 효과·설명 변화 검증 완료');
