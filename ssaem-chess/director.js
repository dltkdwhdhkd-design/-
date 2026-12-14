// Visual time is separate from the deterministic 60 Hz simulation. The host
// and every client can derive the same running time from each recorded duel.

export function direct(replay){
  const events=replay.events,units=replay.frames[0]?.units||[];
  const entries=[],latest=[],deaths=new Set(events.filter(e=>e.type==='death').map(e=>e.from+'-'+e.to+'-'+e.t));
  for(const e of events){
    if(e.type==='attack'||e.type==='skill'){latest[e.from]=e;continue}
    if(!['hit','heal','shield','haste'].includes(e.type)||e.id<0||e.value<=0)continue;
    const action=latest[e.from],skill=action?.type==='skill',boost=e.type==='haste',heal=boost||e.type==='heal',guard=e.type==='shield';
    if(!action||action.cancelAt!=null||(!skill&&(heal||guard))||(!heal&&!guard&&!!e.skill!==skill))continue;
    if(e.from===e.to||!units[e.from]||!units[e.to])continue;
    // Rescue and healing auras are not casts. Never credit an unrelated hit.
    if(heal&&![0,2,7].includes(e.id)||guard&&e.id!==5)continue;
    const at=action.t+action.delay+action.flight;
    if(Math.abs(at-e.t)>.02+(action.interval||0)*2)continue;
    const kill=deaths.has(e.from+'-'+e.to+'-'+e.t),crit=!!e.crit,blocked=e.blocked||0;
    const loss=heal||guard?e.value:Math.max(0,e.value-blocked);
    if(!loss&&!blocked)continue;
    const src=units[e.from],dst=units[e.to];
    const frame=replay.frames.findLast(f=>f.t<e.t);
    const before=e.hpBefore??frame?.units[e.to]?.hp??dst.hp;
    const after=e.hpAfter??Math.min(dst.maxHp,Math.max(0,before+(guard?0:heal?loss:-loss)));
    const score=skill*9+kill*5+crit*4+(e.covered!=null)*3+Math.min(5,loss/dst.maxHp*8);
    entries.push({e,action,at:e.t,id:e.id,src,dst,skill,boost,crit,kill,heal,guard,before,after,score,blocked,
      amount:guard?loss:Math.abs(after-before),covered:e.covered==null?null:units[e.covered]});
  }
  const shots=[],limit=replay.duration>=8?3:2;
  function add(o){
    if(!o||shots.length>=limit||shots.some(a=>Math.abs(a.at-o.at)<1.04))return;
    shots.push(o);
  }
  const best=entries.slice().sort((a,b)=>b.score-a.score||a.at-b.at);
  add(best.find(o=>o.skill));
  add(entries.findLast(o=>o.kill));
  if(limit>2) add(best.find(o=>o.skill&&shots.every(a=>a.id!==o.id&&Math.abs(a.at-o.at)>2.4)));
  add(entries.find(o=>o.at<2.5&&(!shots.length||shots.every(a=>Math.abs(a.at-o.at)>=1.35))));
  for(const o of best)if(o.skill||o.crit||o.kill||o.covered)add(o);
  if(!shots.length)add(entries[0]);
  let extra=0;
  for(const o of shots.sort((a,b)=>a.at-b.at)){
    o.lead=o.skill?.98:.74;
    o.tail=o.kill?.95:o.skill?.83:.68;
    o.from=Math.max(0,o.at-(o.skill?.565:.35));
    o.to=Math.min(replay.duration,o.at+.32);
    o.start=o.from+extra;
    o.contact=o.start+o.lead;o.end=o.contact+o.tail;
    extra=o.end-o.to;
  }
  return {shots,duration:replay.duration+extra,raw:replay.duration};
}
export function playhead(cut,t){
  let extra=0;
  for(const shot of cut.shots){
    if(t<shot.start)break;
    if(t<shot.end){
      const time=t-shot.contact;
      const speed=time<0?(shot.at-shot.from)/shot.lead:time<.087?0:(shot.to-shot.at)/(shot.tail-.087);
      return {shot,time,t:shot.at+(time<0?time:Math.max(0,time-.087))*speed,speed};
    }
    extra=shot.end-shot.to;
  }
  return {t:Math.max(0,t-extra),speed:1};
}
