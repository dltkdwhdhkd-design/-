// Store only single-player matches, never lobby codes, user nicknames or network state.
import {nextRound} from './game.js';
import {T,GEAR_KEYS,itemById} from './battle.js';
const slot='ssaem-chess:practice:v1';
const valid=n=>Number.isSafeInteger(n)&&n>=1;
const validGear=ids=>Array.isArray(ids)&&ids.length<=GEAR_KEYS.length&&
  ids.every(id=>itemById(id))&&new Set(ids).size===ids.length;
function card(u){
  if(u===null)return true;
  if(!Number.isInteger(u?.id)||!T[u.id]||![1,2,3].includes(u.star))return false;
  // Older saves omit the third key. A gap would change which item a click removes.
  const ids=GEAR_KEYS.map(key=>u[key]).filter(id=>id!=null);
  return validGear(ids)&&ids.every((id,i)=>u[GEAR_KEYS[i]]===id);
}
function validSave(data){
  const {g,total,elapsed,rate,rounds}=data;
  if(!g||!valid(g.round)||!['prep','battle','result','carousel'].includes(g.phase)||
    !Number.isFinite(total)||total<=0||!Number.isFinite(elapsed)||elapsed<0||![1,1.5,3].includes(rate))return false;
  if(!Array.isArray(g.players)||g.players.length!==8||!g.players.every((p,i)=>
    p.bot===(i!==0)&&p.board.length===28&&p.bench.length===9&&p.shop.length===5&&
    p.board.every(card)&&p.bench.every(card)&&p.shop.every(id=>id===null||Number.isInteger(id)&&T[id])&&
    p.items.every(id=>itemById(id))&&Number.isFinite(p.hp)&&Number.isFinite(p.gold)))return false;
  if(g.phase==='carousel'&&(!g.draft||!g.draft.order.includes(0)||g.carousel.length!==9))return false;
  if(!Array.isArray(g.pairs)||g.phase==='battle'&&!g.pairs.some(m=>m.a===0||!m.ghost&&m.b===0))return false;
  return Array.isArray(rounds)&&rounds.length<=g.round&&rounds.every(r=>valid(r.round)&&
    r.summary?.teams?.length===2&&r.summary.teams.every(team=>team.every(u=>Number.isInteger(u.id)&&[1,2,3].includes(u.star)&&validGear(u.gear))));
}
export function readPractice(){
  try{
    const data=JSON.parse(localStorage.getItem(slot));
    if(!data||!validSave(data))return null;
    for(const r of data.rounds)r.units=r.summary.teams[0];
    return data;
  }catch{return null}
}
export function storePractice(s,records){
  if(s?.mode!=='solo'||!s.match)return false;
  try{
    const g=s.match;
    if(g.phase==='end'){
      if(JSON.parse(localStorage.getItem(slot))?.g?.seed===g.seed)localStorage.removeItem(slot);
      return true;
    }
    const rounds=records.map(({units,...item})=>item);
    localStorage.setItem(slot,JSON.stringify({g,rounds,rate:s.rate,elapsed:s.elapsed(),total:s.total}));
    return true;
  }catch{return false}
}
export function resumePractice(s,data){
  // No wall time elapses in storage. A settled round has already awarded its
  // loot. Progress normally once instead of settling the same match again.
  if(s.mode!=='solo'||!validSave(data))throw new Error('저장 경기를 불러올 수 없습니다.');
  s.match=data.g;s.rate=data.rate;s.epoch++;
  s.members=[{key:'self',name:'나',active:true}];
  if(s.match.phase==='result'){
    nextRound(s.match);s.prep();return;
  }
  s.setClock(data.total);
  s.anchor-=Math.min(data.total,data.elapsed)/s.rateForPhase();
  s.sync();
}
