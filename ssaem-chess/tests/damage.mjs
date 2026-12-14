import assert from 'node:assert/strict';
import {T,fight} from '../battle.js';
import {create,MAX_ROUND} from '../game.js';
import {damageSummary,practice,analysisView} from '../damage.js';
import {Session} from '../session.js';
import {direct} from '../director.js';

let contacts=0;
for(const t of T.filter(t=>t.style)){
  for(let star=1;star<=3;star++)for(const qty of [1,3]){
    const gear=t.recommend.slice(0,2);
    const sample=practice(t.id,star,gear,qty);
    assert(sample.total>0&&sample.total===sample.basic+sample.skill);
    assert.deepEqual(sample,practice(t.id,star,gear.reverse(),qty));
    assert(sample.skill>0);
  }
}
for(let k=0;k<32;k++){
  const s=new Session('solo',()=>{},()=>{});
  try{
    const g=s.match=create(['A','B'],7218+k,false,false);
    g.round=k===0?MAX_ROUND:4;g.pve=false;g.pairRound=g.round;
    g.pairs=[{a:0,b:1,ghost:false,seed:4059+k}];
    g.players.forEach((p,i)=>{
      p.level=4;
      p.board.fill(null);
      p.perks=['barrier'];
      [2,4,10,17].forEach((pos,j)=>{
        const id=(k+3*j+2*i)%14;
        p.board[pos]={id,star:1+k%3,item:T[id].recommend[0],item2:T[id].recommend[1]};
      });
    });
    s.begin();
    const replay=fight(...g.players,g.pairs[0].seed),cut=direct(replay);
    contacts+=cut.shots.length;
    assert(Math.abs(s.total-(cut.duration+.15))<1e-6,'phase clock must include closeups');
    const summary=damageSummary(replay,0,g.round);
    assert.deepEqual(damageSummary(replay,1,g.round).teams,summary.teams.slice().reverse());
    assert(analysisView(summary).includes('받은 피해'));
    for(const side of [0,1]){
      const dealt=summary.teams[side].reduce((a,u)=>a+u.basic+u.skill,0);
      const taken=summary.teams[1-side].reduce((a,u)=>a+u.received,0);
      assert.equal(dealt,taken);
      const hp=f=>f.units.filter(u=>u.side!==side).reduce((a,u)=>a+u.hp,0);
      const healed=replay.events.filter(e=>e.type==='heal'&&replay.frames[0].units[e.to].side!==side).reduce((a,e)=>a+e.value,0);
      assert.equal(taken,hp(replay.frames[0])+healed-hp(replay.frames.at(-1)));
    }
    s.elapsed=()=>replay.duration;
    s.advance();
    assert.equal(g.phase,'battle');
    s.elapsed=()=>s.total+.01;
    s.advance();
    if(!k)assert.equal(g.phase,'end');
    else assert.equal(g.phase,'result');
  }finally{s.destroy()}
}
console.log('30 training scenarios, 32 battles,',contacts,'closeups, exact HP totals and round clocks verified');
