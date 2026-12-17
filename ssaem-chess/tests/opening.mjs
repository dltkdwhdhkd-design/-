import assert from 'node:assert/strict';
import {T,TRAITS,traits,fight,combineResult} from '../battle.js';
import {Session} from '../session.js';
import {classroom} from './classroom.js';
import {owner} from '../orbit.js';
import {
  create,action,startBattle,finishBattle,nextRound,advanceCarousel,CAROUSEL_TIME,
  isCarouselRound,ITEMS,INCOME_BUFFS,itemById,buffById,incomeDetails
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
  while(owner(g)!==0)assert(advanceCarousel(g,g.draft.start+2));
  ok(g,{type:'pick',i:g.carousel.findIndex(s=>s.takenBy<0)});
  advanceCarousel(g,200);
  assert.equal(g.phase,'prep');
  return g;
}
const allItems=p=>p.items.concat(p.board.concat(p.bench).flatMap(u=>[u?.item,u?.item2,u?.item3].filter(Boolean))).sort();
const boardIndex=p=>p.board.findIndex(Boolean);
const round=g=>{ startBattle(g); finishBattle(g); nextRound(g); };

assert.equal(TRAITS.length,19);
assert.deepEqual(traits(T.map(t=>({id:t.id,item:'lunch'}))),TRAITS.map(t=>t.max));
assert.equal(ITEMS.length,24);
assert.equal(INCOME_BUFFS.length,3);
for(const t of ITEMS) assert.equal(itemById(t.id),t);
for(const b of INCOME_BUFFS) assert.equal(buffById(b.id),b);
assert(!itemById('__proto__')&&!buffById('constructor'));

// Each player gets a separate turn. Selecting a teacher starts a chase,
// and the teacher changes hands only on arrival.
{
  const g=draft(8);
  assert.equal(g.phase,'carousel');
  assert.deepEqual(g,draft(8));
  assert.deepEqual(Array.from({length:32},(_,i)=>i+1).filter(isCarouselRound),[1,5,10,15,20,25,30]);
  assert.equal(new Set(g.carousel.map(x=>x.id)).size,9);
  assert.equal(new Set(g.carousel.map(x=>x.item)).size,9);
  const [first,second]=g.draft.order;
  for(const i of [null,2.1,9,'0',-1,{},false]) reject(g,{type:'pick',i},first);
  reject(g,{type:'buy',i:0},first);
  reject(g,{type:'pick',i:2},second);
  ok(g,{type:'pick',i:2},first);
  reject(g,{type:'pick',i:2},second);
  reject(g,{type:'pick',i:5},first);
  assert(!advanceCarousel(g,g.draft.arrive-.01));
  assert.equal(g.players[first].pick,-1);
  assert(advanceCarousel(g,g.draft.arrive));
  assert.equal(g.players[first].pick,2);
  assert.equal(g.carousel[2].takenBy,first);
  assert(advanceCarousel(g,g.draft.until));
  assert.equal(owner(g),second);
  reject(g,{type:'pick',i:2},second);
  assert(!advanceCarousel(g,g.draft.start+CAROUSEL_TIME-.01));
  assert(advanceCarousel(g,g.draft.until));
  assert.equal(g.draft.auto,true);
  assert.equal(g.players[second].pick,-1);
  assert(advanceCarousel(g,200));
  assert(!advanceCarousel(g,200));
  reject(g,{type:'pick',i:2});
  assert.equal(g.phase,'prep');
  assert.equal(g.carousel.filter(x=>x.takenBy===-1).length,1);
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
  const g=solo();
  assert(g.players.slice(1).every(p=>p.pick>=0&&p.incomeBuff));
  assert.equal(new Set(g.players.slice(1).map(p=>p.incomeBuff)).size,3);
  const headsUp=draft(2,51,false);
  for(const i of [7,0]){
    ok(headsUp,{type:'pick',i},owner(headsUp));
    advanceCarousel(headsUp,headsUp.draft.arrive);
    advanceCarousel(headsUp,headsUp.draft.until);
  }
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
    assert.deepEqual(incomeDetails(s),{base:5,interest,streak:0,trait:0,bonus,winBonus:0,lossBonus:0,total:5+interest+bonus});
  }
  round(saved);
  assert.equal(s.gold,73);
  const auto=solo();
  startBattle(auto);
  assert.equal(auto.players[0].incomeBuff,'grant');
  assert.equal(auto.players[0].incomeChoices.length,0);
}

// Hot-swaps are atomic. Both kinds of merge keep up to three distinct items
// in priority order, and selling returns all of them.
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
  const second=ITEMS.find(t=>t.id!==first&&!combineResult(first,t.id)).id;
  const third=ITEMS.find(t=>![first,second].includes(t.id)&&!combineResult(first,t.id)&&!combineResult(second,t.id)).id;
  p.items.push(second);
  ok(g,{type:'equip',i:0,to:pos,slot:0});
  assert.deepEqual(p.items,[first]);
  ok(g,{type:'equip',i:0,to:28});
  ok(g,{type:'move',from:28,to:30});
  assert.equal(p.bench[2].item,first);
  p.items.push(third);
  ok(g,{type:'equip',i:0,to:30});
  assert.equal(p.bench[2].item2,third);
  p.shop[1]=p.board[pos].id;
  ok(g,{type:'buy',i:1});
  assert.equal(p.board[pos].star,2);
  assert.equal(p.board[pos].item,second);
  assert.equal(p.board[pos].item2,first);
  assert.equal(p.board[pos].item3,third);
  assert.deepEqual(p.items,[]);
  ok(g,{type:'sell',i:pos});
  assert.deepEqual(p.items,[second,first,third]);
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
  assert.deepEqual(q.board[j],{id,star:3,item:'cover',item2:'flash',item3:'note'});
  assert.deepEqual(allItems(q),items);
  assert.deepEqual(q.items,['watch']);
}

// A later carousel can upgrade a teacher, even on a full bench. A reward
// with no space and no merge converts to the 1-star value plus its item.
for(const merge of [false,true]){
  const g=draft(2,918,false);
  advanceCarousel(g,200);
  const p=g.players[0];
  const locked=p.shop[3];
  ok(g,{type:'lock',i:3});
  ok(g,{type:'income',id:'coupon'});
  p.hp=38;
  g.round=4;
  g.phase='result';
  nextRound(g);
  assert.equal(g.phase,'carousel');
  assert.equal(owner(g),0);
  const {id,item}=g.carousel[8],gold=p.gold;
  const other=T.filter(t=>t.id!==id);
  p.board.fill(null);
  p.board[7]={id,star:2,item:'cover'};
  p.bench=p.bench.map((_,i)=>({id:other[i].id,star:1}));
  if(merge){
    p.bench[6]={id,star:2,item:'flash'};
    p.bench[7]={id,star:1,item:'lunch'};
    p.bench[8]={id,star:1,item:'watch'};
  }
  const bench=structuredClone(p.bench),items=allItems(p);
  ok(g,{type:'pick',i:8});
  advanceCarousel(g,g.draft.arrive);
  assert.equal(g.draft.converted,!merge);
  assert.equal(!!g.carousel[p.pick].converted,!merge);
  assert.deepEqual(allItems(p).flatMap(id=>itemById(id).parts||[id]).sort(),items.concat(item).sort());
  assert.equal(p.gold,gold+(merge?0:3));
  assert.deepEqual(p.board[7],merge?{id,star:3,item:'fortress',item2:'flash',item3:'watch'}:{id,star:2,item:'cover'});
  if(!merge)assert.deepEqual(p.bench,bench);
  advanceCarousel(g,g.draft.until+.01);
  assert.equal(owner(g),1);
  assert.equal(!!g.carousel[p.pick].converted,!merge);
  advanceCarousel(g,200);
  assert.equal(g.phase,'prep');
  assert.equal(p.shop[3],locked);
  assert.equal(p.locks[3],true);
  assert.equal(p.incomeBuff,'coupon');
  assert.equal(p.freeRolls,1);
  assert.equal(p.incomeChoices.length,0);
}

// These bonuses change actual combat outcomes or timings, including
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
  const {host,peers:sessions,errors,teardown}=classroom(names);
  try {
    host.start();
    assert(sessions.every(s=>s.match.phase==='carousel'&&s.total===CAROUSEL_TIME));
    const order=host.match.draft.order.slice();
    sessions[order[1]].command({type:'pick',i:1});
    assert.equal(errors.length,1);
    for(const i of order){
      assert(sessions.every(s=>owner(s.match)===i));
      sessions[i].command({type:'pick',i});
      assert(sessions.every(s=>s.match.players[i].pick===-1));
      host.anchor-=2.2;host.advance();
      assert(sessions.every(s=>s.match.players[i].pick===i));
    }
    assert(sessions.every(s=>s.match.phase==='prep'));
    for(const [i,s] of sessions.entries()) {
      const p=s.match.players[i];
      assert.deepEqual(p.board,host.match.players[i].board);
      assert.equal(p.pick,i);
      assert.equal(p.incomeChoices.length,3);
      const other=s.match.players[(i+1)%sessions.length];
      for(const key of ['items','bench','shop','locks','incomeChoices','rng'])assert(!(key in other));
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
    teardown();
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
    local.anchor-=200;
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
  const owned=Array(g.players.length).fill(0);
  while(g.phase!=='end'){
    assert.equal(g.phase==='carousel',isCarouselRound(g.round));
    if(g.phase==='carousel'){
      const order=g.draft.order.slice();
      assert.equal(new Set(g.carousel.map(c=>c.item)).size,9);
      assert.equal(order.length,g.players.filter(p=>p.hp>0).length);
      if(g.round>1){
        const hp=order.map(i=>g.players[i].hp);
        assert.deepEqual(hp,hp.slice().sort((a,b)=>a-b));
      }
      advanceCarousel(g,200);
      assert.equal(g.phase,'prep');
      for(const i of order){
        owned[i]++;
        assert.equal(g.carousel[g.players[i].pick].takenBy,i);
      }
    }
    startBattle(g);
    for(const p of g.players) if(p.hp>0){
      assert(p.board.some(u=>u?.item));
      for(const u of p.board.concat(p.bench)){
        if(u?.item2)assert(u.item&&u.item!==u.item2);
        if(u?.item3)assert(u.item2&&u.item3!==u.item&&u.item3!==u.item2);
      }
      assert(p.board.filter(Boolean).length<=p.level);
    }
    const previous=g.players.map(allItems);
    finishBattle(g);
    for(const [i,p] of g.players.entries()){
      if(g.pve&&g.pairs.some(pair=>pair.a===i)&&p.last.win===1){
        owned[i]++;
        if(new Set(previous[i]).size<ITEMS.length)assert(!previous[i].includes(p.last.item));
      }
      const ids=allItems(p);
      // Each finished item represents exactly two original grants.
      assert.equal(ids.reduce((n,id)=>n+(itemById(id)?.parts ? 2 : 1),0),owned[i]);
      assert(ids.every(itemById));
    }
    assert.deepEqual(JSON.parse(JSON.stringify(g)),g);
    nextRound(g);
  }
  assert.equal(g.players[g.winner].rank,1);
  rounds+=g.round;
}
console.log('회전판, 상점 잠금, 수입 3종, 장비 24종, 8인 세션, 봇 30시즌 검증 완료. 평균 라운드',rounds/30);
