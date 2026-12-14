import assert from 'node:assert/strict';
import {T,equipment} from '../battle.js';
import {ITEMS,create,action,advanceCarousel,startBattle,finishBattle,nextRound} from '../game.js';

const ids=ITEMS.map(o=>o.id);
const newGame=()=>create(['나','친구'],79,false);
const ok=(g,a)=>assert.equal(action(g,0,a),undefined);
function reject(g,a){
  const before=structuredClone(g);
  assert.equal(typeof action(g,0,a),'string');
  assert.deepEqual(g,before);
}
function inventory(p){
  const gear=p.items.slice();
  for(const u of p.board.concat(p.bench)){
    if(!u)continue;
    const slots=[u.item,u.item2].filter(Boolean);
    assert.deepEqual(equipment(u),slots,'장비 중복 또는 유효하지 않은 아이템');
    gear.push(...slots);
  }
  return gear.sort();
}
assert.equal(new Set(ids).size,12);
const draws=new Set();
for(let seed=1;seed<=72;seed++){
  const g=create(['가','나'],seed,false,true);
  const offers=g.carousel.map(c=>c.item);
  assert.equal(offers.length,9);
  assert.equal(new Set(offers).size,9);
  offers.forEach(id=>draws.add(id));
}
assert.deepEqual([...draws].sort(),ids.slice().sort());

// A single item is always in the first slot. Each ordered pair is valid.
for(const a of ids)for(const b of ids){
  if(a===b)continue;
  const g=newGame(),p=g.players[0],u=p.board[24]={id:3,star:1};
  const c=ids.find(id=>id!==a&&id!==b);
  p.items=[a,b,c,b];
  const original=inventory(p);
  ok(g,{type:'equip',to:24,i:0,slot:1});
  assert.deepEqual(u,{id:3,star:1,item:a});
  reject(g,{type:'unequip',i:24,slot:1});
  ok(g,{type:'equip',to:24,i:0,slot:1});
  assert.deepEqual(equipment(u),[a,b]);
  reject(g,{type:'equip',to:24,i:1,slot:0});
  reject(g,{type:'equip',to:24,i:1,slot:1});
  ok(g,{type:'equip',to:24,i:0,slot:1});
  assert.deepEqual(equipment(u),[a,c]);
  assert.deepEqual(p.items,[b,b]);
  ok(g,{type:'equip',to:24,i:1}); // original no-slot command replaces slot 0
  assert.deepEqual(equipment(u),[b,c]);
  assert.deepEqual(p.items,[b,a]);
  ok(g,{type:'move',from:24,to:28});
  ok(g,{type:'unequip',i:28});
  assert.equal(u.item,c);
  assert.equal('item2' in u,false);
  assert.deepEqual(p.items,[b,a,b]);
  ok(g,{type:'equip',to:28,i:1,slot:1});
  ok(g,{type:'unequip',i:28,slot:1});
  assert.deepEqual(equipment(u),[c]);
  ok(g,{type:'equip',to:28,i:1,slot:1});
  assert.deepEqual(inventory(p),original);
  ok(g,{type:'sell',i:28});
  assert.deepEqual(p.items.slice().sort(),original);
}
{
  const g=newGame(),p=g.players[0];
  p.board[3]={id:3,star:2,item:'quill',item2:'marker'};
  p.items=['charm'];
  for(const slot of [-1,2,.1,'1',null,true,{},[],NaN]){
    reject(g,{type:'equip',to:3,i:0,slot});
    reject(g,{type:'unequip',i:3,slot});
  }
  ok(g,{type:'ready'});
  reject(g,{type:'equip',to:3,i:0,slot:1});
  reject(g,{type:'unequip',i:3,slot:0});
}

// A packed bench can still promote a unit. Keep each copy of duplicate
// equipment exactly once across the final unit and the backpack.
for(const source of ['shop','draft']){
  const g=newGame(),p=g.players[0];
  g.carousel=[];
  g.phase='result';g.round=4;p.hp=42;
  nextRound(g);
  const {id,item}=g.carousel[0];
  if(source==='shop')advanceCarousel(g,200);
  p.board.fill(null);
  p.bench=Array.from({length:9},(_,i)=>({id:(id+i+1)%T.length,star:1}));
  p.board[3]={id,star:2,item:'marker',item2:'quill'};
  p.bench[0]={id,star:1,item:'lens',item2:'ink'};
  p.bench[1]={id,star:1,item:'quill',item2:'ribbon'};
  p.bench[2]={id,star:2,item:'ink',item2:'badge'};
  p.shop[0]=id;
  const before=inventory(p);
  if(source==='shop'){
    p.shop[1]=(id+5)%T.length;
    reject(g,{type:'buy',i:1});
    ok(g,{type:'buy',i:0});
  }else{
    ok(g,{type:'pick',i:0});
    advanceCarousel(g,g.draft.arrive);
    assert.equal(g.draft.converted,false);
    before.push(item);
  }
  assert.deepEqual(p.board[3],{id,star:3,item:'marker',item2:'quill'});
  assert.deepEqual(inventory(p),before.sort());
}
for(const scenario of ['new','empty','duplicate','distinct']){
  const g=newGame(),p=g.players[0];
  g.phase='result';g.round=4;g.carousel=[];p.hp=1;
  nextRound(g);
  const {id,item}=g.carousel[0],first=ids.find(x=>x!==item);
  if(scenario!=='new'){
    p.board[4]={id,star:1};
    if(scenario!=='empty')p.board[4].item=scenario==='duplicate'?item:first;
    p.bench[2]={id,star:1};
  }
  const before=inventory(p);
  ok(g,{type:'pick',i:0});
  advanceCarousel(g,g.draft.arrive);
  assert.deepEqual(inventory(p),before.concat(item).sort());
  if(scenario==='new')assert.deepEqual(p.bench[0],{id,star:1,item});
  else assert.deepEqual(equipment(p.board[4]),scenario==='distinct'?[first,item]:[item]);
  assert.deepEqual(p.items,scenario==='duplicate'?[item]:[]);
}

// All teachers prefer their two highest ranked items, even when the bag
// lists them last. Multiple copies of the same item never stall the bot.
for(const t of T){
  const g=newGame(),p=g.players[0];
  p.bot=true;p.gold=0;
  p.board[3]={id:t.id,star:1};
  p.items=t.recommend.slice().reverse().flatMap(id=>[id,id]);
  const before=inventory(p);
  startBattle(g);
  assert.deepEqual(equipment(p.board.find(Boolean)),t.recommend.slice(0,2));
  assert.deepEqual(inventory(p),before);
}

// The PvE reward checks both slots.
for(const second of ids){
  const g=create(['가','나'],73,false,true);
  advanceCarousel(g,200);
  const p=g.players[0],missing=ids.find(id=>id!==second);
  p.board.fill(null);
  const first=ids.find(id=>id!==missing&&id!==second);
  p.board[3]={id:3,star:3,item:first,item2:second};
  p.items=ids.filter(id=>id!==missing&&id!==second&&id!==first);
  startBattle(g);finishBattle(g);
  assert.equal(p.last.item,missing);
  assert.deepEqual(inventory(p),ids.slice().sort());
}
console.log('장비 12종의 132가지 배치, 이중 승급, 회전판, 몬스터 보상, 선생님 19명 AI 장비 검증 완료');
