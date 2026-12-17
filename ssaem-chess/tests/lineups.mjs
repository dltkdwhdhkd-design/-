// node tests/lineups.mjs 60 2 1000 30000 [path/to/battle.js]
// Equal-investment round robin, direct counters, and a random 6v6 sample.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const games=Number(process.argv[2]||4),star=Number(process.argv[3]||2);
const direct=Number(process.argv[4]||10),randomGames=Number(process.argv[5]||100);
const {T,fight}=await import(process.argv[6]?resolve(process.argv[6]):'../battle.js');
assert([1,2,3].includes(star));
for(const n of [games,direct,randomGames])assert(Number.isSafeInteger(n)&&n>0);
assert(games%2===0&&direct%2===0);
let state;
const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
function sample(list,n){
  const a=[...list];
  for(let i=0;i<n;i++){
    const j=i+Math.floor(random()*(a.length-i));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a.slice(0,n);
}
function team(ids){
  const board=Array(28).fill(null);
  const front=sample(random()<.5?[3,2,4,1,5,0,6]:[2,4,6,0,1,5,3],4);
  const rear=sample(random()<.5?[17,16,18,15,19]:[17,15,19,14,20],5);
  for(const id of ids){
    const slot=(T[id].range===1&&id!==10?front:rear).pop();
    assert(slot!==undefined);
    board[slot]={id,star};
  }
  return {board};
}
function series(left,right,n,seed,prefix){
  state=seed;
  let wins=0,draws=0;
  for(let k=0;k<n;k++){
    const a=team(left),b=team(right),side=k%2;
    const {winner}=fight(side?b:a,side?a:b,prefix+k,false);
    if(winner===-1)draws++;
    else if(winner===side)wins++;
  }
  return {wins,draws,losses:n-wins-draws};
}
const comps={
  '국어+박분+퍼센트':[6,7,14,2,4,15],
  '국어+박분+과학':[6,7,14,2,11,15],
  '수학4+이공+박분':[14,12,2,3,4,15],
  '수학+예체3+이공':[14,1,2,17,12,3],
  '과기3+운동+색채+예체3':[12,1,11,0,17,2],
  '예체3+이공+과학2':[12,1,11,3,17,2],
  '예체3+사회역사+세계':[5,10,1,2,17,8],
  '사회역사+세계+국어':[5,10,6,7,8,16],
  '사회역사+고전+번역':[5,10,6,7,13,16],
  '사회역사+세계+외4':[5,10,9,8,13,16],
  '사회역사+세계+3힐':[5,10,9,7,16,0],
  '3탱+3힐':[5,9,14,0,7,16],
  '3탱+세계+수학+박분':[5,9,14,2,4,15],
  '외국어5+세계':[5,9,18,8,13,16],
  '외국어5+번역':[6,9,18,8,13,16],
  '외국어4+국어':[6,9,7,8,13,16],
  '과기3+운동+수학':[12,1,11,0,14,3],
  '과기3+박분+수학':[12,14,11,0,2,4],
  '국어+과기3+운동':[6,7,12,1,0,11],
  '국어+수학+번역':[6,7,14,3,13,16],
  '사회역사+국어+외2':[5,10,9,6,7,8],
};
const entries=Object.entries(comps);
const points=Array(entries.length).fill(0);
for(const [i,[,a]] of entries.entries()){
  assert.equal(new Set(a).size,6);
  for(let j=i+1;j<entries.length;j++){
    const {wins,draws}=series(a,entries[j][1],games,918,'round');
    const value=wins+draws/2;
    points[i]+=value;
    points[j]+=games-value;
  }
}
const total=entries.length*(entries.length-1)*games/2;
assert.equal(points.reduce((s,v)=>s+v,0),total);
const pct=(x,n)=>+(100*x/n).toFixed(1);
const league=entries.map(([name,ids],i)=>({name,ids,rate:pct(points[i],games*(entries.length-1))})).sort((a,b)=>b.rate-a.rate);
const response=[[5,6,8,10,13,18],[5,6,8,9,10,13],[5,6,7,8,10,13],[1,2,12,14,15,17]];
const counters=response.map(ids=>({ids,...series(ids,comps['수학+예체3+이공'],direct,7201948,'ctr-7201948-')}));
const melee=T.filter(t=>t.range===1).map(t=>t.id),ranged=T.filter(t=>t.range>1).map(t=>t.id);
function roster(){
  const n=2+Math.floor(random()*2);
  return [...sample(melee,n),...sample(ranged,6-n)];
}
state=42;
const teachers=T.map(t=>({name:t.name,score:0,n:0}));
for(let i=0;i<randomGames;i++){
  const left=roster(),right=roster(),{winner}=fight(team(left),team(right),i,false);
  for(const [side,ids] of [left,right].entries())for(const id of ids){
    teachers[id].n++;
    teachers[id].score+=winner===-1?.5:Number(winner===side);
  }
}
for(const t of teachers)t.rate=t.n?pct(t.score,t.n):null;
console.log(JSON.stringify({star,total,league,counters,randomGames,teachers},null,2));
