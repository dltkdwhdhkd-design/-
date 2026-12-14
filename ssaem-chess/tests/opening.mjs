import assert from 'node:assert/strict';
import {T,TRAITS,traits,fight} from '../battle.js';
import {Session} from '../session.js';
import {
  create,action,startBattle,finishBattle,nextRound,advanceCarousel,CAROUSEL_TIME,
  ITEMS,INCOME_BUFFS,itemById,buffById,incomeDetails
} from '../game.js';

const names=Array.from({length:8},(_,i)=>'참가자'+i);
const draft=(n=1,seed=19,fill=true)=>create(names.slice(0,n),seed,fill,true);
const ok=(g,cmd,i=0)=>assert.equal(action(g,i,cmd),undefined);
function reject(g,cmd,i=0) {
  const before=JSON.stringify(g);
  assert(action(g,i,cmd));
  assert.equal(JSON.stringify(g),before);
}
function solo() {
  const g=draft();
  ok(g,{type:'pick',i:0});
  assert.equal(g.phase,'prep');
  return g;
}
const allItems=p=>p.items.concat(p.board.concat(p.bench).filter(u=>u?.item).map(u=>u.item)).sort();
const boardIndex=p=>p.board.findIndex(Boolean);
const round=g=>{ startBattle(g); finishBattle(g); nextRound(g); };

assert.equal(TRAITS.length,13);
assert.deepEqual(traits(T.map(t=>({id:t.id,item:'lunch'}))),TRAITS.map(t=>t.max));
assert.equal(ITEMS.length,8);
assert.equal(INCOME_BUFFS.length,3);
for(const t of ITEMS) assert.equal(itemById(t.id),t);
for(const b of INCOME_BUFFS) assert.equal(buffById(b.id),b);
assert(!itemById('__proto__')&&!buffById('constructor'));

// Simultaneous picks are accepted in host order. A refused pick must have no
// side effects, even when a stale packet is received after the phase changes.
{
  const g=draft(8);
  assert.equal(g.phase,'carousel');
  assert.deepEqual(g,draft(8));
  assert.equal(new Set(g.carousel.map(x=>x.id)).size,8);
  assert.equal(new Set(g.carousel.map(x=>x.item)).size,8);
  for(const i of [null,2.1,8,'0',-1,{},false]) reject(g,{type:'pick',i});
  reject(g,{type:'buy',i:0});
  ok(g,{type:'pick',i:2});
  reject(g,{type:'pick',i:2},1);
  reject(g,{type:'pick',i:5});
  assert.equal(g.players[0].pick,2);
  assert.equal(g.carousel[2].takenBy,0);
  assert(!advanceCarousel(g,CAROUSEL_TIME-.01));
  assert(advanceCarousel(g,CAROUSEL_TIME));
  assert(!advanceCarousel(g,CAROUSEL_TIME));
  reject(g,{type:'pick',i:2});
  assert.equal(g.phase,'prep');
  assert.equal(new Set(g.players.map(p=>p.pick)).size,8);
  g.players.forEach((p,i)=>{
    const {id,item,takenBy}=g.carousel[p.pick];
    assert.equal(takenBy,i);
    assert.deepEqual(p.board.filter(Boolean),[{id,star:1,item}]);
    assert.equal(p.bench.filter(Boolean).length,0);
    assert.equal(p.incomeChoices.length,3);
    assert.equal(p.gold,6);
  });
}
{
  const g=draft();
  assert(!advanceCarousel(g,3.9));
  assert(advanceCarousel(g,4));
  assert.equal(g.players.filter(p=>p.pick>=0).length,1);
  assert(advanceCarousel(g,7));
  assert.equal(g.players.filter(p=>p.pick>=0).length,3);
  const available=g.carousel.findIndex(s=>s.takenBy===-1);
  ok(g,{type:'pick',i:available});
  assert.equal(g.phase,'prep');
  assert(g.players.slice(1).every(p=>p.pick>=0&&p.incomeBuff));
  assert.equal(new Set(g.players.slice(1).map(p=>p.incomeBuff)).size,3);
  const headsUp=draft(2,51,false);
  ok(headsUp,{type:'pick',i:7});
  ok(headsUp,{type:'pick',i:0},1);
  assert.equal(headsUp.phase,'prep');
  assert.equal(headsUp.players.length,2);
  assert.equal(headsUp.carousel.filter(x=>x.takenBy!==-1).length,2);
}

// An individual lock survives manual and automatic refreshes and is cleared
// only by unlocking or purchasing the corresponding teacher.
{
  const g=solo(),p=g.players[0];
  const before=p.shop.slice();
  for(const i of [0,2,3]) ok(g,{type:'lock',i});
  for(const i of [-1,5,1.5,'0',null]) reject(g,{type:'lock',i});
  ok(g,{type:'income',id:'coupon'});
  reject(g,{type:'income',id:'grant'});
  assert.equal(p.freeRolls,1);
  ok(g,{type:'roll'});
  assert.equal(p.gold,6);
  assert.equal(p.freeRolls,0);
  assert(p.shop.some((id,i)=>id!==before[i]));
  for(const i of [0,2,3]) assert.equal(p.shop[i],before[i]);
  ok(g,{type:'roll'});
  assert.equal(p.gold,4);
  ok(g,{type:'lock',i:1});
  ok(g,{type:'lock',i:4});
  reject(g,{type:'roll'});
  ok(g,{type:'buy',i:2});
  assert.equal(p.shop[2],null);
  assert.equal(p.locks[2],false);
  reject(g,{type:'lock',i:2});
  ok(g,{type:'lock',i:1});
  round(g);
  assert.equal(p.freeRolls,1);
  for(const i of [0,3]) assert.equal(p.shop[i],before[i]);
  assert(Number.isInteger(p.shop[2]));
  assert.deepEqual(p.locks,[true,false,false,true,true]);
  assert(p.last.item&&p.items.includes(p.last.item));
  assert.equal(allItems(p).length,2);
  round(g);
  assert.equal(p.freeRolls,1);
  assert.equal(p.choices.length,3);
  p.gold=0;
  ok(g,{type:'roll'});
  assert.equal(p.gold,0);
  reject(g,{type:'roll'});
}
{
  const g=solo(),p=g.players[0];
  reject(g,{type:'income',id:'unknown'});
  ok(g,{type:'income',id:'grant'});
  assert.equal(p.gold,7);
  assert.equal(p.income,7);
  assert.equal(incomeDetails(p).bonus,1);
  round(g);
  assert.equal(p.gold,13);
  assert.equal(p.income,6);
  const saved=solo(),s=saved.players[0];
  ok(saved,{type:'income',id:'interest'});
  for(const [gold,interest,bonus] of [[0,0,0],[10,1,1],[29,2,2],[40,4,3],[60,5,3]]) {
    s.gold=gold;
    assert.deepEqual(incomeDetails(s),{base:5,interest,streak:0,trait:0,bonus,total:5+interest+bonus});
  }
  round(saved);
  assert.equal(s.gold,73);
  const auto=solo();
  startBattle(auto);
  assert.equal(auto.players[0].incomeBuff,'grant');
  assert.equal(auto.players[0].incomeChoices.length,0);
}

// Hot-swaps are atomic and keep the old item. Both kinds of merge preserve
// a deployed item and return the rest. Selling returns the surviving item.
{
  const g=solo(),p=g.players[0],pos=boardIndex(p);
  const first=p.board[pos].item;
  ok(g,{type:'unequip',i:pos});
  assert.deepEqual(p.items,[first]);
  reject(g,{type:'unequip',i:pos});
  reject(g,{type:'equip',i:0,to:28});
  reject(g,{type:'equip',i:-1,to:pos});
  ok(g,{type:'equip',i:0,to:pos});
  p.shop[0]=p.board[pos].id;
  ok(g,{type:'buy',i:0});
  const second=ITEMS.find(t=>t.id!==first).id;
  p.items.push(second);
  ok(g,{type:'equip',i:0,to:pos});
  assert.deepEqual(p.items,[first]);
  ok(g,{type:'equip',i:0,to:28});
  ok(g,{type:'move',from:28,to:30});
  assert.equal(p.bench[2].item,first);
  p.shop[1]=p.board[pos].id;
  ok(g,{type:'buy',i:1});
  assert.equal(p.board[pos].star,2);
  assert.equal(p.board[pos].item,second);
  assert.deepEqual(p.items,[first]);
  ok(g,{type:'sell',i:pos});
  assert.deepEqual(p.items,[first,second]);
  assert.equal(p.gold,9);

  const chain=solo(),q=chain.players[0],j=boardIndex(q);
  const id=q.board[j].id;
  q.board[j]={id,star:2,item:'cover'};
  q.bench[0]={id,star:2,item:'flash'};
  q.bench[1]={id,star:1,item:'note'};
  q.bench[2]={id,star:1,item:'watch'};
  q.shop[2]=id;
  const items=allItems(q);
  ok(chain,{type:'buy',i:2});
  assert.deepEqual(q.board[j],{id,star:3,item:'cover'});
  assert.deepEqual(allItems(q),items);
  assert.equal(q.items.length,3);
}

// The eight bonuses change actual combat outcomes or timings, including
// invisible battles calculated without a replay.
{
  const duel=(item,seed=4)=>{
    const a={board:[{id:5,star:1,item}]},b={board:[{id:5,star:1}]};
    const r=fight(a,b,seed);
    assert.deepEqual(fight(a,b,seed,false),{...r,events:[],frames:[]});
    const unit=r.frames[0].units[0];
    assert.equal(unit.item,item);
    const hit=r.events.find(e=>e.from===0&&e.type==='hit');
    const taken=r.events.find(e=>e.from===1&&e.type==='hit');
    const swing=r.events.find(e=>e.from===0&&e.type==='attack');
    const mp=r.frames.find(f=>f.t>=hit.t).units[0].mp;
    return {unit,hit,taken,swing,mp};
  };
  const base=duel(undefined);
  assert.equal(duel('lunch').unit.maxHp,Math.round(base.unit.maxHp*1.18));
  assert(duel('cover').taken.value<base.taken.value);
  assert(duel('marker').hit.value>base.hit.value);
  assert(duel('watch').swing.duration<base.swing.duration);
  assert.equal(duel('note').unit.mp,24);
  assert(duel('lens',6).hit.crit);
  assert(!duel(undefined,6).hit.crit);
  assert.equal(duel('badge').unit.shield,Math.round(base.unit.maxHp*.18));
  assert.equal(duel('flash').mp,base.mp+4);
}

// Exercise the actual host/guest protocol with eight isolated JSON replicas.
// No live room, signaling service or public network is needed.
{
  const errors=[];
  const sessions=names.map((_,i)=>new Session(i===0?'host':'guest',()=>{},msg=>errors.push(msg)));
  const host=sessions[0];
  host.members=names.map((name,i)=>({name,key:'key'+i,active:true}));
  function deliver(fn) {
    return (key,data)=>{
      const json=JSON.stringify(data);
      assert(Buffer.byteLength(json)<61440);
      fn(key,JSON.parse(json));
      return true;
    };
  }
  host.room={send:deliver((key,data)=>sessions[Number(key.slice(3))].receive(data)),broadcast(){},destroy(){}};
  sessions.slice(1).forEach((guest,i)=>{
    guest.room={send:deliver((_,data)=>host.incoming('key'+(i+1),data)),destroy(){}};
  });
  try {
    host.start();
    assert(sessions.every(s=>s.match.phase==='carousel'&&s.total===CAROUSEL_TIME));
    const sel={type:'pick',i:1};
    sessions[1].command(sel);
    sessions[2].command(sel);
    assert.equal(errors.length,1);
    assert.equal(sessions[2].match.players[2].pick,-1);
    sessions.forEach((s,i)=>{if(i!==1)s.command({type:'pick',i})});
    assert(sessions.every(s=>s.match.phase==='prep'));
    for(const [i,s] of sessions.entries()) {
      const p=s.match.players[i];
      assert.deepEqual(p.board,host.match.players[i].board);
      assert.equal(p.pick,i);
      assert.equal(p.incomeChoices.length,3);
      if(i) for(const key of ['items','bench','shop','locks','incomeChoices','rng']) assert(!(key in s.match.players[0]));
      s.command({type:'income',id:'coupon'});
      s.command({type:'lock',i:0});
      s.command({type:'roll'});
      const pos=boardIndex(p);
      s.command({type:'unequip',i:pos});
      assert.equal(s.match.players[i].items.length,1);
      s.command({type:'equip',i:0,to:pos});
      assert.equal(s.match.players[i].items.length,0);
      assert(s.match.players[i].locks[0]);
      assert.equal(s.match.players[i].freeRolls,0);
      assert.equal(s.match.players[i].gold,6);
      s.command({type:'ready'});
    }
    assert.equal(errors.length,1);
    assert(sessions.every(s=>s.match.phase==='battle'));
    host.anchor-=60; host.advance();
    assert(sessions.every(s=>s.match.phase==='result'));
    host.anchor-=10; host.advance();
    assert(sessions.every(s=>s.match.phase==='prep'&&s.match.round===2));
    for(const [i,s] of sessions.entries()){
      const p=s.match.players[i];
      assert.equal(p.items.length,1);
      assert.equal(p.items[0],p.last.item);
      assert.equal(p.freeRolls,1);
      assert(p.locks[0]);
    }
  } finally {
    sessions.forEach(s=>s.destroy());
  }
}
{
  const local=new Session('solo',()=>{},()=>{});
  try {
    local.start();
    local.pause(true);
    local.command({type:'pick',i:1});
    assert.equal(local.match.players[0].pick,-1);
    local.pause(false);
    local.anchor-=CAROUSEL_TIME+1;
    local.advance();
    assert.equal(local.match.phase,'prep');
    assert(local.match.players.every(p=>p.pick!==-1));
    local.anchor-=local.total+1;
    local.advance();
    assert.equal(local.match.phase,'battle');
    assert.equal(local.match.players[0].incomeBuff,'grant');
    local.start();
    assert.equal(local.match.phase,'carousel');
    assert(local.match.players.every(p=>p.pick===-1&&allItems(p).length===0));
  } finally { local.destroy(); }
}

// Bots play full seasons with the same number of equipment grants as humans.
let rounds=0;
for(let season=0;season<30;season++){
  const g=draft(1,99+season);
  g.players[0].bot=true;
  advanceCarousel(g,CAROUSEL_TIME);
  const owned=Array(g.players.length).fill(1);
  while(g.phase!=='end'){
    startBattle(g);
    for(const p of g.players) if(p.hp>0){
      assert(p.board.some(u=>u?.item));
      assert(p.board.filter(Boolean).length<=p.level);
    }
    finishBattle(g);
    for(const [i,p] of g.players.entries()){
      if(g.pve&&g.pairs.some(pair=>pair.a===i)&&p.last.win===1) owned[i]++;
      const ids=allItems(p);
      assert.equal(ids.length,owned[i]);
      assert.equal(new Set(ids).size,ids.length);
      assert(ids.every(itemById));
    }
    assert.deepEqual(JSON.parse(JSON.stringify(g)),g);
    nextRound(g);
  }
  assert.equal(g.players[g.winner].rank,1);
  rounds+=g.round;
}
console.log('회전판, 상점 잠금, 수입 3종, 장비 8종, 8인 세션, 봇 30시즌 검증 완료. 평균 라운드',rounds/30);
