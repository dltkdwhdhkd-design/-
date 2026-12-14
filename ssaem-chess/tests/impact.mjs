// node tests/impact.mjs 600 [path/to/battle.js] [seed]
// Matched counterfactuals. Replace only one side's counts in an isolated
// copy of the engine. Live games never accept an override from a player.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const count=Number(process.argv[2]||24), seed=Number(process.argv[4]||20261215);
const source=readFileSync(process.argv[3]||new URL('../battle.js',import.meta.url),'utf8');
const hook='  sides.forEach((s,side)=>s.board.forEach';
assert.equal(source.split(hook).length,2);
const variant=source.replace(hook,'  if (a.test || b.test) (a.test || b.test)(sides);\n'+hook);
const {T,TRAITS,fight,traits}=await import('data:text/javascript;base64,'+Buffer.from(variant).toString('base64'));
let state;
function rand(){
  state=(state+0x6D2B79F5)|0;
  let n=Math.imul(state^state>>>15,1|state);
  n^=n+Math.imul(n^n>>>7,61|n);
  return ((n^n>>>14)>>>0)/4294967296;
}
function shuffle(list){
  const out=[...list];
  for(let i=out.length-1;i>0;--i){
    const j=Math.floor(rand()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
const ids=T.map(t=>t.id);
function lineup(size,t,level,stars,slots){
  const pool=shuffle(ids);
  const members=!t?[]:t.fusion?t.subjects.map(s=>pool.find(i=>t.ids.includes(i)&&T[i].subject===s)):pool.filter(i=>t.ids.includes(i)).slice(0,level);
  const rest=pool.filter(i=>!members.includes(i)&&(!t||t.fusion||!t.ids.includes(i)));
  const order=shuffle([...members,...rest].slice(0,size));
  const board=Array(28).fill(null),rows=[[3,2,4,1,5,0,6],[24,23,25,22,26,21,27]].map(row=>shuffle(row.slice(0,5)).concat(row.slice(5)));
  order.forEach((id,k)=>{
    const pos=rows[Number(T[id].range>1)].shift();
    const card=board[pos]={id,star:stars[k]};
    if(slots[k])card.item=T[id].recommend[0];
  });
  return {board};
}
const results=[];
for(const [index,t] of TRAITS.entries())for(const [j,level] of t.tiers.entries()){
  state=seed+index*917+level;
  let on=0,off=0;
  const prev=t.tiers[j-1]||0;
  for(let i=0;i<count;i++){
    const n=5+i%3, side=i%2;
    const stars=shuffle(ids.slice(0,n).map(k=>k<n-2?2:1));
    const slots=shuffle(ids.slice(0,n).map(k=>k<3));
    const a=lineup(n,t,level,stars,slots),b=lineup(n,null,0,stars,slots);
    assert.equal(traits(a.board)[index],level);
    const run=()=>{
      const out=fight(side?b:a,side?a:b,state,false);
      return out.winner===-1?.5:Number(out.winner===side);
    };
    on+=run();
    a.test=sides=>sides[side].b[index]=prev;
    off+=run();
  }
  if(index===12)assert.equal(on,off);
  const pct=x=>+(100*x/count).toFixed(2);
  results.push({name:t.name,level,on:pct(on),off:pct(off),gain:pct(on-off)});
}
console.log(JSON.stringify({seed,count,fights:count*2*results.length,results},null,2));
