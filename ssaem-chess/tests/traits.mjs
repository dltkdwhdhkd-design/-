import assert from 'node:assert/strict';
import {T, TRAITS, traits, previewBoard, fight} from '../battle.js';
import {create, startBattle, finishBattle, nextRound, incomeDetails} from '../game.js';

const team=(ids,star=1,perks=[])=>({board:ids.map(id=>({id,star})),perks});
const stats=(...ids)=>previewBoard(team(ids));
const near=(a,b)=>assert(Math.abs(a-b)<1e-8, `${a} != ${b}`);

// Exercise every possible pair, including identical teachers at different stars.
// A missing member, foreign subject or duplicate cannot unlock a lesson.
assert.equal(new Set(TRAITS.map(t=>t.name)).size,19);
for(const a of T)for(const b of T){
  const levels=traits([{id:a.id,star:1},null,{id:b.id,star:3}]);
  TRAITS.forEach((t,i)=>{
    const eligible=t.ids.includes(a.id)&&t.ids.includes(b.id);
    assert.equal(levels[i]>=t.need,eligible&&(t.fusion?a.subject!==b.subject:a.id!==b.id),
      [t.name,a.name,b.name].join(' / '));
  });
}

// Only team-wide bonuses reach outsiders. A partial tier never grants the next one.
for(const [n,power] of [1,1.24,1.24,1.40].entries()){
  const [archer,guest,...rest]=stats(3,1,...[4,14,15].slice(0,n));
  near(archer.power,1);
  for(const u of rest){near(u.power,power);near(u.crit,0)}
  near(guest.power,1);
  near(guest.crit,0);
  near(archer.crit,[0,.28,.28,.48][n]);
}
for(const [n,rate] of [1,1,1.08,1.16,1.16,1.28].entries()){
  const [guest,...members]=stats(7,...[8,9,18,13,16].slice(0,n));
  near(guest.rate,rate);
  for(const u of members)assert.equal(u.mpGain,u.data.mpGain+(n>=4?6:0));
}
for(const [n,power] of [1,1,1.15,1.3].entries()){
  const [guest]=stats(7,...[11,12,0].slice(0,n));
  near(guest.power,power);
}
assert.equal(stats(6,7,8)[2].mp,24);
assert.equal(stats(5,10,1)[2].maxHp,Math.round(T[1].hp*1.12));

// Repeated names do not unlock the joint lesson or the fourth language slot.
for(const ids of [[6,6,3,14],[6,7,3,3]]){
  for(const u of stats(...ids)){
    near(u.atk,u.data.atk);
    near(u.power,u.id===14?1.24:1);
  }
}
for(const u of stats(6,7,3,4,14,15,1)){
  near(u.atk,u.data.atk*([6,3].includes(u.id)?1.10:1));
  near(u.power,[4,14,15].includes(u.id)?1.55:u.id===7?1.15:1);
}
for(const [ids,values] of [
  [[8,9,13,8],[0,0,0]],[[8,9,13,16],[4,7,10]],[[8,9,13,16,18],[6,9,12]]
]){
  const board=[...ids,1].map((id,i)=>({id,star:i%3+1}));
  for(const u of previewBoard({board})){
    const extra=values[u.star-1];
    const multiplier=[9,1].includes(u.id)?1:1+extra/100;
    near(u.atk,u.data.atk*multiplier);
    near(u.power,multiplier);
    assert.equal(u.armor,u.data.armor+(u.id===9?extra:0));
  }
}
assert.deepEqual(stats(10,17,5).map(u=>u.rate),[1.30,1.30,1]);
assert.deepEqual(stats(10,10,5).map(u=>u.rate),[1,1,1]);

// Subject fusions use the recipient's combat role.
for(const math of [3,4,14,15])for(const science of [11,12]){
  const [a,b,guest]=stats(math,science,9);
  for(const u of [a,b,guest]){
    const basic=[3,12].includes(u.id);
    near(u.atk,u.data.atk*(basic?1.16:1));
    near(u.power,u===guest||basic?1:1.20);
  }
}
{
  const [fighter,reader,historian,shooter,healer,guest]=stats(6,7,10,13,16,2);
  for(const u of [fighter,historian]){
    assert.equal(u.maxHp,Math.round(u.data.hp*1.20));
    assert.equal(u.armor,u.data.armor+10);
  }
  assert.equal(reader.maxHp,reader.data.hp);
  near(reader.power,1.38);
  near(healer.power,1.18);
  assert.deepEqual([fighter,reader,historian,shooter,healer,guest].map(u=>u.crit),[.25,0,0,.25,0,0]);
  assert.deepEqual(stats(1,11,12,7).map(u=>u.rate),[1.4,1.4,1.4,1]);
  assert.deepEqual(stats(11,12,17,1).map(u=>u.mp-u.data.startMp),[32,32,32,0]);
  assert.deepEqual(stats(2,17,8).map(u=>u.concert),[true,true,false]);
  const hybrid=stats(5,8)[1];
  near(hybrid.atk,T[8].atk*1.08);near(hybrid.power,1.08);
  const {frames}=fight(team([5,8,9,18,1]),team([8]),42);
  for(const u of frames[0].units){
    assert.equal(u.shield,!u.side&&[5,9,18].includes(u.id)?Math.round(u.maxHp*.18):0);
    assert.equal(u.mp,T[u.id].startMp);
  }
}

// World Citizen only changes at five distinct foreign-language teachers.
// Keep the normal shields for a duplicate, and never grant one without Social Studies.
for(const star of [1,2,3]){
  const full=[8,9,13,16,18];
  for(const [ids,pct] of [[full,0],[[5,...full],.12],[[5,8,9,13,18,13],.18],
    [[5,6,8,10,13,18],.18],[[5,10,...full],.12]]){
    const p=team(ids,star),r=fight(p,p,71);
    for(const u of r.frames[0].units){
      const expected=[5,9,18].includes(u.id)?Math.round(u.maxHp*pct):0;
      const formation=ids.length===7?Math.round(u.maxHp*.06):0;
      assert.equal(u.shield,expected+formation);
      if(expected)assert(r.events.some(e=>e.type==='shield'&&e.t===0&&e.to===u.uid&&e.duration===8&&e.value===expected));
    }
  }
  const ally=previewBoard(team(full,star))[0],world=previewBoard(team([5,...full],star))[1];
  near(world.atk-ally.atk,.08*ally.data.atk);
  near(world.power-ally.power,.08);
}

// Verify row 2/3 boundaries and real opening hits on both mirrored boards.
for(const id of [3,4,14,15,17]){
  const t=team([id===17?3:17]);
  t.board[13]={id,star:1};t.board[14]={id,star:1};
  const units=previewBoard(t),front=units[13],rear=units[14];
  assert.equal(front.armor,T[id].armor+16);
  near(front.power,1);near(front.atk,T[id].atk);
  assert.equal(rear.armor,T[id].armor);
  near(rear.power,id===3?1:id===17?1.08:1.20);
  near(rear.atk,T[id].atk*(id===3?1.12:id===17?1.08:1));
}
{
  const t=team([]);
  t.board[3]={id:17,star:1};t.board[17]={id:3,star:1};
  const {events}=fight(t,t,42);
  for(const uid of [1,3]){
    const hit=events.find(e=>e.type==='hit'&&e.from===uid);
    assert.equal(hit.to,uid===1?2:0);
    assert.equal(hit.value,Math.round(T[3].atk*1.12*100/(100+T[17].armor+16)));
  }
}

// Gallery ignores shields, spells and dead allies. Recompute the neediest
// living ally from event history, independent of the engine's target choice.
for(const shielded of [true,false]){
  const {events,frames}=shielded
    ? fight(team([17,5,10],2),team([3,3,3],2,['barrier']),3)
    : fight(team([17,10,5],2),team([15,15,15]),2);
  const allies=frames[0].units.filter(u=>!u.side).map(u=>({...u}));
  let partial=false,blocked=false,ratioMatters=false;
  const recipients=new Set();
  for(const [i,e] of events.entries()){
    if(allies[e.to]&&e.hpAfter!==undefined)allies[e.to].hp=e.hpAfter;
    if(e.type!=='hit'||e.from!==0)continue;
    const target=allies.filter(u=>u.hp>0&&u.hp<u.maxHp).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
    const dealt=e.hpBefore-e.hpAfter,next=events[i+1];
    const heal=next?.type==='heal'&&next.from===0&&next.t===e.t;
    if(e.skill||Math.round(dealt*.22)===0||!target){
      assert(!heal);
      if(!e.skill&&target&&!dealt)blocked=true;
      continue;
    }
    assert(heal);
    if(allies.some(u=>u.hp>0&&u.hp<u.maxHp&&u.hp<target.hp))ratioMatters=true;
    if(e.blocked)partial=true;
    assert.equal(next.to,target.uid);
    assert.equal(next.value,Math.min(target.maxHp-target.hp,Math.round(.22*dealt)));
    recipients.add(next.to);
  }
  if(shielded){
    assert(partial&&blocked);
    assert.deepEqual([...recipients],[2,1,0]);
  }else assert(ratioMatters);
}

// Debate triggers once per survivor, independently of the social teacher's
// regular four-second skill shield. Multiple further hits must not refresh it.
{
  const {events,frames}=fight(team([6,5]),team([3,3,3],2),42);
  const barriers=events.filter(e=>e.type==='shield'&&e.duration===5);
  assert.deepEqual(barriers.map(e=>e.to).sort(),[0,1]);
  for(const e of barriers){
    const u=frames[0].units[e.to],hit=events[events.indexOf(e)-1];
    assert.equal(u.shield,0);
    assert.equal(hit.type,'hit');assert.equal(hit.to,e.to);
    assert(hit.hpBefore>u.maxHp*.55&&hit.hpAfter>0&&hit.hpAfter<=u.maxHp*.55);
    assert.equal(e.value,Math.round(u.maxHp*.16));
  }
}

// The arts heal budget belongs to the team, even when different units score.
for(const [ids,rate] of [[[1,2],.04],[[1,2,17],.07]]){
  const r=fight(team(ids,3),team([13,13,13,13,13]),42);
  const deaths=r.events.filter(e=>e.type==='death');
  const heals=r.events.filter(e=>e.type==='heal');
  assert.equal(deaths.length,5);
  assert.deepEqual([...new Set(heals.map(e=>e.t))],deaths.slice(0,3).map(e=>e.t));
  for(const e of heals){
    const u=r.frames[0].units[e.to];
    assert.equal(u.side,0);
    assert.equal(e.value,Math.min(u.maxHp-e.hpBefore,Math.round(rate*u.maxHp)));
  }
  assert(r.frames.at(-1).units.some(u=>!u.side&&u.hp<u.maxHp));
}

// A healthy-target refund, memo and one normal attack cannot loop casts.
// Spell power and prism amplify only the flat part of the percentage spell.
{
  const p=team([4,2],1,['focus','magic']);
  Object.assign(p.board[0],{item:'memo',item2:'flash',item3:'prism'});
  const [caster,music,outsider]=stats(4,2,1);
  assert.deepEqual([caster.maxMp,music.maxMp,outsider.maxMp],[69,54,T[1].mana]);
  const dummy={...team([5,5,5,5,5,5,5]),practice:true};
  const r=fight(p,dummy,42);
  const actions=r.events.filter(e=>e.from===0&&['attack','skill'].includes(e.type)&&e.cancelAt==null);
  const first=actions.findIndex(e=>e.type==='skill');
  assert(first>=0);
  assert.deepEqual(actions.slice(first+1,first+4).map(e=>e.type),['attack','attack','skill']);
  const hit=r.events.find(e=>e.from===0&&e.type==='hit'&&e.skill);
  assert.equal(hit.value,Math.round(hit.hpBefore*.3+T[4].skillBase[0]*1.25*1.32));
}

// A bench copy cannot earn the income. Replaying nextRound cannot pay twice.
{
  const g=create(['A','B'],42,false),[a,b]=g.players;
  for(const p of [a,b]){p.level=2;p.board[3]={id:5,star:1};}
  a.board[17]={id:0,star:1};b.bench[0]={id:0,star:1};
  startBattle(g);finishBattle(g);
  assert.deepEqual(g.players.map(p=>incomeDetails(p).trait),[1,0]);
  nextRound(g);
  assert.equal(a.gold,b.gold+1);
  const paid=a.gold;
  nextRound(g);
  assert.equal(a.gold,paid);
}
// Enough damage to expose the full heal, without incidental overheal.
for(const [id,base] of [[0,[360,520,800]],[7,[180,225,330]],[16,[145,175,215]]]){
  for(const [index,value] of base.entries()){
    const star=index+1,foe=team(id===0&&star===3?[3,3]:id===0&&star===2?[5,5,5]:[5,5],3);
    const r=fight(team([id],star,id===0?[]:['focus','start']),foe,12);
    const heal=r.events.find(e=>e.type==='heal'&&e.from===0);
    assert.equal(heal.value,value);
  }
}

// Unassisted first casts must take fewer attacks for every recipient.
for(const [i,partner] of [[13,17],[15,16]]){
  for(const id of TRAITS[i].ids){
    const other=T[id].subject===T[partner].subject?TRAITS[i].ids[0]:partner;
    const hits=u=>Math.ceil((u.maxMp-u.mp)/u.mpGain);
    assert(hits(stats(id,other)[0])<hits(stats(id)[0]),T[id].name);
  }
}
console.log('All 19 trait eligibility, role, combat and income checks passed.');
