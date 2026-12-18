// node tests/jinwoo.mjs [path/to/battle.mjs]
// Repeat the two six-unit lineups from the cadence survey. Use the same
// formations, gear budgets, star levels and side swaps across game versions.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const {T,fight,traits}=await import(process.argv[2]?resolve(process.argv[2]):'../battle.js');
const translation=[6,7,14,3,13,16],rhythm=[6,7,14,2,4,15];
const opponents=[
  [12,14,3,4,15,11],[12,1,11,0,14,3],[12,1,11,0,17,2],
  [14,1,2,17,12,3],[12,14,11,0,2,4],translation,rhythm,
  [5,6,8,10,13,18],[5,9,18,8,13,16],[6,9,18,8,13,16],
  [5,10,6,7,13,16],[5,10,1,2,17,8]
];
function team(ids,carry,star,mode,seed){
  const board=Array(28).fill(null),front=[0,1,2,3,4,5,6],rear=[14,15,16,17,18,19,20];
  for(const id of ids){
    const row=T[id].range===1&&id!==10?front:rear;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const [p]=row.splice(Math.floor(seed/2**32*row.length),1);
    const u=board[p]={id,star:id===carry?star:2};
    if(!mode)continue;
    if(id!==carry)u.item=T[id].recommend[0];
    else{
      const upgrades=T[id].style==='스킬형'?['spectrum','halo','scholar']:['swift','ace','siphon'];
      [u.item,u.item2,u.item3]=[[],['swift'],upgrades,T[id].recommend][mode];
    }
  }
  assert.equal(board.filter(Boolean).length,6);
  return {board};
}
for(const [i,ids] of [translation,rhythm].entries()){
  const counts=traits(ids.map(id=>({id})));
  assert(counts[0]>=2&&counts[1]>=2&&counts[i?7:10]>=2);
  let score=0,n=0,damage=0,life=0,second=0;
  for(let mode=0;mode<4;mode++)for(const [j,rival] of opponents.entries())for(let k=0;k<6;k++){
    const seed=j*3456+26221*k+723994*i+73435,star=1+k%3;
    const dealers=rival.filter(id=>T[id].style);
    const a=team(ids,6,star,mode,Math.imul(seed,317));
    const b=team(rival,dealers[(k+i)%dealers.length],star,mode,Math.imul(seed,731));
    for(const side of [0,1]){
      const r=fight(side?b:a,side?a:b,seed);
      n++;
      score+=r.winner<0?.5:Number(r.winner===side);
      const units=r.frames[0].units;
      const jinwoo=units.find(u=>u.id===6&&u.side===side);
      life+=r.events.find(e=>e.type==='death'&&e.to===jinwoo.uid)?.t??r.frames.at(-1).t;
      let casts=0;
      for(const e of r.events){
        if(e.type==='hit'&&e.from===jinwoo.uid)damage+=e.hpBefore-e.hpAfter;
        if(e.type==='skill'&&e.id===15&&units[e.from].side===side&&e.cancelAt==null&&
           e.t+e.delay<=Math.min(6,r.frames.at(-1).t)+1e-6)casts++;
      }
      if(casts>=2)second++;
    }
  }
  assert.equal(n,576);
  console.log(i?'국어·수학·박자':'국어·수학·번역',n+'전',(100*score/n).toFixed(1)+'%',
    '이진우 평균 피해',Math.round(damage/n),'생존',(life/n).toFixed(2)+'초',
    i?'황석중 6초 내 2회 시전 '+(100*second/n).toFixed(1)+'%':'');
}
