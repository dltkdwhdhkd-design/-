// node tests/shooter-comps.mjs 64 2 [path/to/battle.mjs]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const games=Number(process.argv[2]??2),star=Number(process.argv[3]??2);
assert(Number.isSafeInteger(games)&&games>0&&games%2===0);
assert([1,2,3].includes(star));
const {T,TRAITS,traits,fight}=await import(process.argv[4]?resolve(process.argv[4]):'../battle.js');

// Two opponent lineups per carry. Each listed synergy must actually benefit
// the carry. The three math shooters share identical teammates and positions.
const math=[3,4,15];
const mathTeams=(label,ids,needs,tiers)=>math.map(id=>[label,[id,...ids],needs,tiers]);
const opponents=[
  ...mathTeams('예체3',[1,2,12,14,17],[1,6,7,14],{5:3}),
  ...mathTeams('과학3',[0,1,11,12,14],[1,6],{3:3}),
  ['시민번역',[8,5,6,10,13,18],[2,11,15]],
  ['시민외5',[8,5,9,13,16,18],[2,11,15],{2:5}],
  ['과학예체',[11,0,1,2,12,17],[3,8,13]],
  ['과학수학',[11,1,2,12,14,17],[3,6,8,13]],
  ['고전번역',[13,5,6,7,10,16],[2,10]],
  ['국어외4',[13,6,7,8,9,16],[2,10,15],{0:2,2:4}],
  ['공연미술',[17,1,2,5,8,10],[5,16,18]],
  ['도형색채',[17,1,11,12,14,15],[5,13,14]]
];
const teams=[...opponents,
  ...mathTeams('국어수학',[2,6,7,11,14],[1,6,7],{0:2}),
  ['수학4',[15,2,3,4,12,14],[1,6,7],{1:4}],
  ['시민번역',[13,5,6,10,8,18],[2,10,15]],
  ['예체도형',[17,1,2,12,14,15],[5,13,14,18]]
];
for(const teacher of T.filter(t=>t.role==='사격'))
  assert.equal(opponents.filter(([,ids])=>ids[0]===teacher.id).length,2);
for(const [label,ids,needs,tiers={}] of teams){
  assert.equal(ids.length,6);
  assert.equal(new Set(ids).size,6);
  assert.equal(T[ids[0]].role,'사격');
  assert(ids.filter(id=>T[id].range===1).length>=2,label);
  const counts=traits(ids.map(id=>({id})));
  for(const [i,tier] of Object.entries(tiers))assert.equal(counts[i],tier,label+' '+TRAITS[i].name);
  assert(needs.length>=2,label);
  for(const i of needs){
    assert(TRAITS[i].ids.includes(ids[0]),label);
    assert(counts[i]>=TRAITS[i].need, label+' '+TRAITS[i].name);
  }
}
function lineup(ids,seed,gear){
  const board=Array(28).fill(null),front=[0,1,2,3,4,5,6],rear=[14,15,16,17,18,19,20];
  for(const id of ids){
    const row=T[id].range===1&&id!==10?front:rear;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const [pos]=row.splice(Math.floor(seed/2**32*row.length),1);
    const card=board[pos]={id,star};
    if(gear&&id===ids[0])[card.item,card.item2]=T[id].recommend;
  }
  return {board};
}
// Use the same formation and combat seed for both sides of each rematch,
// every candidate in the same slot, and both equipment settings.
console.log('각 조건당',opponents.length*games,'판 · 성급 조합 사격 무장비(%) 추천장비2개(%)');
for(const [label,ids] of teams){
  const scores=[];
  for(const gear of [false,true]){
    let points=0;
    for(const [j,[,enemy]] of opponents.entries()){
      for(let k=0;k<games/2;k++){
        const seed=(Math.imul(j+1,2654435761)+Math.imul(k,1013904223))>>>0;
        const a=lineup(ids,seed,gear),b=lineup(enemy,seed^0x531c5eef,gear);
        for(const side of [0,1]){
          const {winner}=fight(side?b:a,side?a:b,'carry-'+seed,false);
          assert([-1,0,1].includes(winner));
          points+=winner===-1?.5:Number(winner===side);
        }
      }
    }
    scores.push((100*points/(opponents.length*games)).toFixed(1));
  }
  console.log(star,label,T[ids[0]].name,...scores);
}
