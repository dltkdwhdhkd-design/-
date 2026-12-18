import assert from 'node:assert/strict';
import {T,ITEMS,TRAITS,equipment,itemById,gearReason,previewBoard,fight} from '../battle.js';

const ids=[3,4,8,11,13,15,17];
const dummy={practice:true,board:Array.from({length:28},(_,i)=>i>=2&&i<=4?{id:5,star:1}:null),perks:[]};
function solo(id,star=1,items=[]){
  const board=Array(28).fill(null);
  board[3]={id,star,item:items[0],item2:items[1],item3:items[2]};
  return {board,perks:[]};
}
const sample=(id,star=1,items=[])=>fight(solo(id,star,items),dummy,17);
const hits=(r,uid=0)=>r.events.filter(e=>e.type==='hit'&&e.from===uid);
function damage(r,uid=0){
  let total=0,skill=0;
  for(const e of hits(r,uid)){
    const actual=e.hpBefore-e.hpAfter;
    total+=actual;
    if(e.skill)skill+=actual;
  }
  return {total,skill,ratio:skill/total};
}

assert.equal(TRAITS.length,19);
assert.equal(ITEMS.length,24);
assert.equal(new Set(ITEMS.map(o=>o.id)).size,24);
assert.deepEqual(T.filter(t=>t.style&&t.role==='사격').map(t=>t.id),ids);
assert.deepEqual(T.filter(t=>t.style&&t.role!=='사격').map(t=>t.id),[1,6,10,12,18]);
assert.deepEqual(ids.map(id=>T[id].style),['평타형','스킬형','하이브리드','스킬형','평타형','스킬형','하이브리드']);
for(const t of T){
  assert.equal(t.recommend.length,3);
  assert.equal(new Set(t.recommend).size,3);
  assert(t.recommend.every(itemById));
  for(const {id} of ITEMS)assert.equal(!!gearReason(t.id,id),t.recommend.includes(id));
  if(t.style)assert(/\d/.test(t.passive));
}
assert.equal(gearReason(99,'marker'),'');
assert.deepEqual(equipment(null),[]);
assert.deepEqual(equipment({item:'unknown',item2:'ink'}),['ink']);
assert.deepEqual(equipment({item:'ink',item2:'ink'}),['ink']);

// Gear order and duplicate inputs cannot change stats. Confirm the combat
// model uses both slots even when the most important item is in slot two.
for(const {id} of ITEMS){
  assert.deepEqual(sample(8,1,[id,id]),sample(8,1,[id]));
  const other=id==='cover'?'watch':'cover';
  const left=sample(8,1,[id,other]),right=sample(8,1,[other,id]);
  assert.deepEqual(left.events,right.events);
  assert.deepEqual(equipment(left.frames[0].units[0]),[id,other]);
  assert.deepEqual(equipment(right.frames[0].units[0]),[other,id]);
}
{
  const u=previewBoard(solo(8,1,['marker','charm']))[3];
  assert(Math.abs(u.atk-T[8].atk*1.33)<1e-8);
  assert.equal(u.power,1.15);
  assert.equal(u.gear.id,'marker');
  assert.equal(u.gear2.id,'charm');
  const v=previewBoard(solo(11,1,['note','flash']))[3];
  assert.equal(v.mp,T[11].startMp+24);
  assert.equal(v.mpGain,T[11].mpGain+4);
  const tank=sample(5,1,['lunch','badge']).frames[0].units[0];
  assert.equal(tank.shield,Math.round(tank.maxHp*.18));
}

// Actual impact values, including the finishing bonus and two mana refunds.
{
  const aa=hits(sample(3)).filter(e=>!e.skill);
  for(const [n,e] of aa.entries())
    assert.equal(e.value,Math.round(T[3].atk*((n+1)%3===0?1.7:1)/1.3));
  const finisher=hits(fight({board:[{id:13,star:1}]},{monster:1},13));
  assert.deepEqual(finisher.map(e=>e.value),[39,39,39,39,62,62]);
  for(const id of [4,11]){
    const replay=sample(id);
    const hit=hits(replay).find(e=>e.skill);
    assert.equal(replay.frames.find(f=>f.t>=hit.t).units[0].mp,18);
  }
  const bare=sample(8),linked=sample(8,1,['ribbon']);
  assert.deepEqual(hits(bare).filter(e=>e.skill).map(e=>e.value),[216,216,216]);
  const after=r=>{
    const spell=hits(r).find(e=>e.skill);
    return hits(r).filter(e=>e.t>spell.t&&!e.skill).map(e=>e.value);
  };
  assert.deepEqual(after(bare).slice(0,3),[69,69,51]);
  assert.deepEqual(after(linked).slice(0,3),[113,113,51]);
  const times=sample(3,1,['quill']).events.filter(e=>e.from===0&&e.type==='attack').map(e=>Math.round(e.t*60));
  for(let i=1;i<=6;i++)assert.equal(times[i]-times[i-1],Math.round(60/(T[3].speed*(1+i*.06))));
  assert.equal(times[7]-times[6],times[6]-times[5]);
}

// The 12-second range has no retaliation or bonuses on the target side.
// The left player's practice field must never disable the actual attacker.
{
  const player={...solo(3),practice:true};
  const fixture=structuredClone(dummy);
  fixture.perks=['health','barrier'];
  fixture.board[3].item='cover';
  assert.deepEqual(fight(player,fixture,17),sample(3));
}
for(const id of ids){
  for(const star of [1,2,3]){
    const unarmed=sample(id,star);
    assert.equal(unarmed.duration,12);
    assert.equal(unarmed.frames.at(-1).t,12);
    assert(unarmed.events.every(e=>e.from===0));
    const initial=unarmed.frames[0].units.slice(1);
    assert(initial.every(u=>u.maxHp===5000&&u.hp===5000&&u.shield===0));
    for(const f of unarmed.frames)for(const u of f.units.slice(1)){
      assert(!u.moving);
      assert.equal(u.px,initial[u.uid-1].px);
      assert.equal(u.py,initial[u.uid-1].py);
    }
    const bare=damage(unarmed),recommended=T[id].recommend;
    const equipped=sample(id,star,recommended);
    assert.deepEqual(fight(solo(id,star,recommended),dummy,17,false),{...equipped,events:[],frames:[]});
    const better=damage(equipped);
    if(id===4&&star===1){
      // Both builds now land two casts. The two fresh 5,000 HP targets
      // contribute 3,000 fixed damage that must never be amplified.
      assert.equal(bare.skill,3000+2*200);
      assert.equal(better.skill,3000+2*338);
      assert(better.total-3000>1.1*(bare.total-3000));
    }else assert(better.total>1.1*bare.total,T[id].name);
    if(id===3)assert(bare.ratio<.25);
    if(id===13){
      // Higher tiers can now cast before 12s. Check the three-card splash
      // separately from the single-target basic-attack damage budget.
      const one={...dummy,board:[null,null,null,{id:5,star:1}]};
      const single=damage(fight(solo(id,star),one,17));
      assert(single.ratio<.25);
      assert.equal(bare.skill,3*single.skill);
      if(star>1)assert(single.skill>0);
    }
    if(id===4||id===11){
      assert(bare.ratio>.65);
      assert(better.total>damage(sample(id,star,['quill','marker'])).total);
    }
    if(id===8){
      assert(bare.ratio>.35&&bare.ratio<.6);
      for(const gear of [['quill','marker'],['ink','note']])assert(better.total>damage(sample(id,star,gear)).total);
    }
  }
}

// Compare the same shooter with and without their recommended gear in
// full battles. Vary party size, frontline, support, tier and both teams'
// training bonuses. Count only the shooter's actual HP damage, not overkill.
function lineup(id,n,star,items,remote=0){
  const board=Array(28).fill(null),front=[1,5,6,9,18,12],support=[0,2,7];
  const add=(pos,id)=>{board[pos]={id,star}};
  add(2,front[(n+remote)%6]);
  add(4,front[(n+remote+2)%6]);
  if(n%3)add(14+n%7,support[(n+remote)%3]);
  if(n%2)add(3,front[(n+remote+4)%6]);
  if(n%4===1)add(22,ids[(n+remote+2)%ids.length]);
  board[24]={id,star,item:items[0],item2:items[1],item3:items[2]};
  return {board,perks:n%5===0?['armor']:n%5===1?['barrier']:[]};
}
function survey(id,items){
  let total=0,skill=0,wins=0;
  for(let n=0;n<90;n++){
    const star=1+Math.floor(n/30);
    const a=lineup(id,n,star,items),b=lineup(ids[n%ids.length],n,star,[],1);
    const r=fight(a,b,380+n);
    const stats=damage(r,a.board.filter(Boolean).length-1);
    total+=stats.total;skill+=stats.skill;
    wins+=Number(r.winner===0);
  }
  return {average:Math.round(total/90),share:Math.round(skill/total*100),wins};
}
for(const id of ids){
  const bare=survey(id,[]),geared=survey(id,T[id].recommend);
  assert(geared.average>bare.average*1.05);
  assert(geared.wins>bare.wins);
  for(const s of [bare,geared]){
    if(id===3||id===13)assert(s.share<=30);
    if(id===4||id===11)assert(s.share>=60);
    if(id===8)assert(s.share>=40&&s.share<=60);
  }
  console.log(T[id].name,'90개 조합 · 장비 없음',bare,'추천 3종',geared);
}
