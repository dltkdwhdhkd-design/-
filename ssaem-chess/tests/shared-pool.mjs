import assert from 'node:assert/strict';
import {T} from '../battle.js';
import {action,advanceCarousel,create,finishBattle,nextRound,remainingCopies,startBattle} from '../game.js';
import {owner} from '../orbit.js';

const unit=(id,star=1)=>({id,star});
const names=n=>Array.from({length:n},(_,i)=>'학생'+i);
const ok=(g,i,cmd)=>assert.equal(action(g,i,cmd),undefined);
const roll=(g,i)=>ok(g,i,{type:'roll'});
function empty(){
  const g=create(names(2),456,false);
  for(const p of g.players){p.shop.fill(null);p.gold=100}
  return g;
}

// Count every copy independently, including displayed offers. Do not let
// a clamped stock in a restored game hide oversubscription in a new match.
function check(g){
  const count=remainingCopies(g);
  assert(count.every(n=>Number.isInteger(n)&&n>=0));
  for(const p of g.players){
    if(!p.hp||p.rank)continue;
    for(const u of [...p.board,...p.bench])if(u)count[u.id]+=[0,1,3,9][u.star];
    for(const id of p.shop)if(id!=null)count[id]++;
  }
  if(g.phase==='carousel')for(const slot of g.carousel)if(slot.takenBy<0)count[slot.id]++;
  assert.deepEqual(count,Array(T.length).fill(g.players.length*6));
}

// A final displayed copy belongs to one seat even across a free roll,
// round lock and save/restore. Buying moves it without charging twice.
{
  const g=empty(),[a,b]=g.players;
  a.board[1]=unit(0,3);
  b.bench[0]=unit(0);b.bench[1]=unit(0);b.shop[0]=0;
  ok(g,1,{type:'lock',i:0});
  b.freeRolls=1;roll(g,1);
  assert.equal(b.gold,100);
  assert.equal(b.shop[0],0);
  assert.equal(remainingCopies(g)[0],0);
  ok(g,1,{type:'lock'});
  const held=b.shop.slice();
  g.phase='result';nextRound(g);
  assert.deepEqual(b.shop,held);
  const restored=JSON.parse(JSON.stringify(g));
  for(let i=0;i<20;i++){
    roll(g,0);roll(restored,0);
    assert(!a.shop.includes(0));
    assert.deepEqual(a.shop,restored.players[0].shop);
    check(g);
  }
  ok(g,1,{type:'buy',i:0});
  assert.equal(b.bench[0].star,2);
  assert.equal(remainingCopies(g)[0],0);
  ok(g,1,{type:'sell',i:28});
  assert.equal(remainingCopies(g)[0],3);
  ok(g,0,{type:'sell',i:1});
  assert.equal(remainingCopies(g)[0],12);
  check(g);
}

// An opponent holding nine copies of teacher 0 takes its share from
// 12/228 to 3/219. The same first draw (~1.61%) crosses the boundary.
for(const contested of [false,true]){
  const g=empty(),[a,b]=g.players;
  if(contested)b.board[0]=unit(0,3);
  a.rng=256;roll(g,0);
  assert.equal(a.shop[0],contested?1:0);
  check(g);
}

// The first seat can draw the last copy released by a later seat.
// The first xorshift draw from seed 1 selects ticket zero.
{
  const g=empty(),[a,b]=g.players;
  b.board[1]=unit(0,3);b.bench[0]=unit(0);b.bench[1]=unit(0);b.shop[4]=0;
  a.rng=1;g.phase='result';nextRound(g);
  assert.equal(a.shop[0],0);
  assert.equal(a.shop.filter(id=>id===0).length,1);
  assert(!b.shop.includes(0));
  check(g);
  b.hp=0;b.rank=2;
  assert.equal(remainingCopies(g)[0],11);
  check(g);
}

// Cascading merges consume nine, not nine more. Equipment and location
// do not change the total. Failing to buy never releases a reservation.
{
  const g=empty(),p=g.players[0];
  p.board[0]=unit(12,2);
  p.bench.splice(0,3,unit(12,2),unit(12),unit(12));
  p.shop[3]=12;p.gold=2;
  const before=remainingCopies(g);
  assert.equal(before[12],3);
  assert(action(g,0,{type:'buy',i:3}));
  assert.deepEqual(remainingCopies(g),before);
  p.gold=3;ok(g,0,{type:'buy',i:3});
  assert.equal(p.board[0].star,3);
  assert.deepEqual(remainingCopies(g),before);
  ok(g,0,{type:'move',from:0,to:28});
  assert.deepEqual(remainingCopies(g),before);
  check(g);
}

// An exhausted teacher cannot reappear on the next wheel. A full bench
// converts the gift to gold and releases its copy during the draft.
{
  const g=empty(),[a,b]=g.players;
  g.carousel=[];g.phase='result';g.round=4;
  a.board[0]=unit(12,3);b.board[0]=unit(12,2);
  nextRound(g);
  assert.equal(g.phase,'carousel');
  assert(!g.carousel.some(s=>s.id===12));
  const p=g.players[owner(g)],slot=g.carousel[1];
  p.bench=p.bench.map((_,j)=>unit(T.filter(t=>t.id!==slot.id&&t.id!==12)[j].id));
  const before=remainingCopies(g)[slot.id];
  ok(g,owner(g),{type:'pick',i:1});
  advanceCarousel(g,g.draft.arrive);
  assert(slot.converted);
  assert.equal(remainingCopies(g)[slot.id],before+1);
  check(g);
  advanceCarousel(g,1e5);
  check(g);
}

// Complete real drafts, bot shopping, combat and eliminations at different
// table sizes. Solo starts with seven AI seats, without a ninth host seat.
for(const n of [2,8,16]){
  const g=create(names(n===8?1:n),419,n===8,true);
  assert.equal(g.players.length,n);
  if(n!==8)for(let i=0;i<n;i++){g.players[i].bot=true;g.players[i].plan=i%14}
  check(g);
  while(g.phase!=='end'){
    if(g.phase==='carousel')advanceCarousel(g,1e5);
    check(g);
    startBattle(g);check(g);
    finishBattle(g);check(g);
    if(g.phase==='result'){nextRound(g);check(g)}
  }
}
console.log('Shared supply, locked offers, sale, promotion, draft and elimination OK');
