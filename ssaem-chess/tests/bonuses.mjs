import assert from 'node:assert/strict';
import {
  create, startBattle, finishBattle, nextRound, incomeDetails, streakGold,
  startingHp, extraDamage, drawDamage, lossDamage, PVE
} from '../game.js';
import {accounting, fundsChip} from '../bonusUI.js';

// A single deployed teacher beats an empty bench without relying on critical hits.
const piece = () => ({id:12,star:1});
function duel(round=3) {
  const g=create(['하늘','바다'],719,false);
  g.round=round;
  g.pve=PVE.includes(round);
  return g;
}
function result(g,winner=0) {
  g.players.forEach((p,i)=>{p.board.fill(null);if(i===winner)p.board[0]=piece()});
  startBattle(g);
  finishBattle(g);
}
function pay(g) {
  assert.equal(g.phase,'result');
  const due=g.players.map(incomeDetails);
  const before=g.players.map(p=>p.gold);
  nextRound(g);
  nextRound(g);
  g.players.forEach((p,i)=>{
    assert(p.last.paid);
    assert.equal(p.income,due[i].total);
    assert.equal(p.gold,before[i]+due[i].total);
    const pending=incomeDetails(p);
    assert.equal(pending.winBonus+pending.lossBonus,0);
  });
}
assert.deepEqual([2,3,4,5,6,7,8,9,10,11,12,13,14,15,16].map(startingHp),
  [120,90,75,70,65,60,55,55,50,50,50,50,45,45,45]);
for(const n of [2,4,8,16]){
  const names=Array.from({length:n},(_,i)=>String(i));
  const g=create(names,153,false);
  assert.equal(g.startHp,startingHp(n));
  assert(g.players.every(p=>p.hp===g.startHp));
  assert.equal(create(names,153,true).startHp,startingHp(Math.max(8,n)));
}
for(const round of PVE){
  const g=duel(round);
  assert.equal(extraDamage(g),0);assert.equal(drawDamage(g),0);
}
for (const sign of [-1,1]) {
  for(const [count,gold] of [0,0,1,1,2,3,3,3].entries()){
    assert.equal(streakGold(sign*count),gold);
  }
}

{
  const g=duel();
  for(const [count,bonus] of [[1,0],[2,1],[3,1],[3,1],[4,2],[5,3],[6,3]]) {
    const monster=g.pve;
    result(g);
    g.players.forEach((p,i)=>{
      const r=p.last;
      assert.equal(p.streak,i===0?count:-count);
      assert.equal(r.winBonus,Number(!monster&&i===0));
      assert.equal(r.lossBonus,Number(!monster&&i===1));
      assert.equal(r.streakBonus,bonus);
      assert.equal(r.bonusGold,bonus+Number(!monster));
      const d=incomeDetails(p);
      assert.equal(d.total,5+Math.min(5,Math.floor(p.gold/10))+r.bonusGold);
      assert.equal(d.winBonus,r.winBonus);
      assert.equal(d.lossBonus,r.lossBonus);
      assert.equal(d.streak,r.streakBonus);
    });
    pay(g);
  }
  const [winner,loser]=g.players;
  assert.match(accounting(winner),/승리 \+1 · 6연승 \+3/);
  assert.match(accounting(loser),/패배 위로금 \+1 · 6연패 \+3/);
  loser.incomeBuff='coupon';
  assert.match(fundsChip(loser),/받은 보너스 \+4/);
  result(g,1);
  assert.deepEqual(g.players.map(p=>p.streak),[-1,1]);
  assert.deepEqual(g.players.map(p=>p.last.bonusGold),[1,1]);
  pay(g);
  assert(g.pve);
  result(g);
  assert.deepEqual(g.players.map(p=>p.streak),[-1,1]);
  assert.deepEqual(g.players.map(p=>p.last.bonusGold),[0,0]);
  pay(g);
  result(g,-1);
  assert.deepEqual(g.players.map(p=>p.streak),[0,0]);
  assert.deepEqual(g.players.map(p=>p.last.bonusGold),[0,0]);
  pay(g);
}

// A trait's gold, the interest grant and a maximum win streak stack independently.
{
  const g=duel(),p=g.players[0];
  p.gold=57;
  p.level=2;
  p.board[0]={id:0,star:1};
  p.board[1]={id:5,star:1};
  p.streak=4;
  p.incomeBuff='interest';
  startBattle(g);finishBattle(g);
  assert.deepEqual(incomeDetails(p),{base:5,interest:5,bonus:3,trait:1,winBonus:1,lossBonus:0,streak:3,total:18});
  pay(g);
  assert.equal(p.gold,75);
}

// Winning side, board order, items and reserves must not change the price.
for(const side of [0,1])for(const [stars,cost,damage] of [[[1],3,6],[[2],9,8],[[3],27,14],[[2,2,2,2],36,17],[[1,2,3],39,18]]){
  const g=duel(20),p=g.players[side],q=g.players[1-side];
  p.level=stars.length;
  stars.forEach((star,i)=>p.board[i]={id:i,star,item:'ink'});
  p.bench[0]={id:15,star:3};
  startBattle(g);finishBattle(g);
  assert.equal(p.last.dealt,damage);
  assert.equal(q.last.damage,damage);
  assert.equal(q.last.cost,cost);assert.equal(q.last.survivors,stars.length);
  assert.equal(p.last.cost,q.last.cost);
  assert.equal(p.hp,g.startHp);
}
assert.equal(lossDamage({pve:true,round:16},3,99),3);
assert.equal(lossDamage({round:5},3,9),lossDamage({round:5},1,9));
for(const [round,damage] of [[5,2],[7,2],[8,3],[9,3],[10,3],[12,4],[14,4],[15,4],[17,5],[20,6],[21,7],[25,8]]) {
  const g=duel(round);
  result(g);
  assert.equal(g.players[1].last.damage,damage);
  assert.equal(g.phase,'result');
  assert.equal(g.players[0].last.dealt,damage);
  assert.equal(g.players[1].hp,g.startHp-damage);
  assert.deepEqual(g.players.map(p=>p.last.bonusGold),[1,1]);
}
for(const [round,cost] of [[14,0],[15,0],[17,2],[18,2],[20,3],[21,3]]){
  const g=duel(round);
  result(g,-1);
  assert.equal(g.phase,'result');
  for(const p of g.players){
    assert.equal(p.last.win,0);assert.equal(p.hp,g.startHp-cost);
    assert.equal(p.last.damage,cost);assert.equal(p.last.bonusGold,0);
  }
}
{
  // A ghost draws its own pairing, but the real seat pays just once.
  const g=create(['가','나','다'],921,false);
  g.round=21;g.pve=false;
  result(g,-1);
  assert.equal(g.pairs.filter(m=>m.ghost).length,1);
  assert(g.players.every(p=>p.hp===g.startHp-3));
  assert.equal(g.players.find(p=>p.last.ghost).last.dealt,0);
}
{
  const g=duel();
  g.players[1].hp=1;
  result(g);
  assert.equal(g.phase,'end');
  assert.deepEqual(g.players.map(p=>p.last.bonusGold),[0,0]);
}
console.log('연승·연패, 위로금, 이자·조합 중첩, 무승부와 몬스터전, 후반 피해, 중복 지급과 탈락 처리 검증 완료');
