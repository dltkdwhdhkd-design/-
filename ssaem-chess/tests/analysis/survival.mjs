// node tests/analysis/survival.mjs [directory with baseline game.js and battle.js] [games] [first seed]
// Snapshot the same school league before settlement, then replay both engines
// against the same shops, promotions, items, tactics, opponents and combat seeds.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {T,fight} from '../../battle.js';
const dir=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../../',import.meta.url);
const {create,advanceCarousel,startBattle,finishBattle,nextRound}=await import(new URL('game.js',dir));
const {fight:previous}=await import(new URL('battle.js',dir));
const count=Number(process.argv[3]||48),first=Number(process.argv[4]||1);
assert(Number.isInteger(count)&&count>0&&Number.isInteger(first));
const stat=()=>({battles:0,early:0,limit:0,lengths:[],first:[],teachers:T.map(()=>({n:0,early:0,miss:0}))});
const data=[stat(),stat()];
function collect(stats,r,round){
  stats.battles++;
  if(round<12)return;
  const units=r.frames[0].units;
  const casts=new Set();
  for(const e of r.events)if(e.type==='skill'&&e.cancelAt==null&&e.t+e.delay<=r.frames.at(-1).t+1e-6)casts.add(e.from);
  for(const u of units)stats.teachers[u.id].n++;
  for(const e of r.events)if(e.type==='death'){
    const t=stats.teachers[units[e.to].id];
    if(!casts.has(e.to))t.miss++;
    if(e.t<=3)t.early++;
  }
  if(round<17)return;
  const end=r.frames.at(-1).t;
  const death=r.events.find(e=>e.type==='death');
  stats.lengths.push(end);
  if(end>=24)stats.limit++;
  if(death)stats.first.push(death.t);
  if(death?.t<=2)stats.early++;
}
for(let seed=first;seed<first+count;seed++){
  const size=[4,8,12,16][seed%4];
  const g=create(Array.from({length:size},(_,i)=>'학생'+(i+1)),Math.imul(2654435761,seed),false,true);
  g.players.forEach((p,i)=>{p.bot=true;p.plan=(i*5+seed)%14});
  while(g.phase!=='end'){
    if(g.phase==='carousel')advanceCarousel(g,1e5);
    startBattle(g);
    if(!g.pve)for(const {a,b,seed:combat,ghost} of g.pairs){
      if(ghost||b<0)continue;
      const args=[g.players[a],g.players[b],combat];
      collect(data[0],previous(...args),g.round);
      collect(data[1],fight(...args),g.round);
    }
    finishBattle(g);
    if(g.phase==='result')nextRound(g);
  }
}
const pct=(value,n)=>n?(100*value/n).toFixed(1)+'%':'—';
function median(v){
  v.sort((a,b)=>a-b);
  return v.length?((v[(v.length-1)>>1]+v[v.length>>1])/2).toFixed(2):'—';
}
for(const [i,d] of data.entries()){
  console.log(i?'수정 후':'기준',d.battles+'전','17라운드 이후',d.lengths.length+'전',
    '2초 내 첫 사망',pct(d.early,d.lengths.length),'첫 사망 중앙값',median(d.first),
    '전투 길이 중앙값',median(d.lengths),'시간 제한',pct(d.limit,d.lengths.length));
}
console.table(T.map(({id,name})=>{
  const [a,b]=data.map(d=>d.teachers[id]);
  assert.equal(a.n,b.n);
  return {name,n:a.n,'3초 내 사망':pct(a.early,a.n)+' → '+pct(b.early,b.n),
    '첫 스킬 전 사망':pct(a.miss,a.n)+' → '+pct(b.miss,b.n)};
}));
