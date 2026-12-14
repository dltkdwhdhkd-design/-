import assert from 'node:assert/strict';
import {T,ITEMS,GEAR_KEYS,fight} from '../battle.js';
import {create} from '../game.js';
import {damageSummary,practice,analysisView,mountLab} from '../damage.js';
import {Session} from '../session.js';

assert.equal(ITEMS.length,20);
assert.equal(GEAR_KEYS.length,3);
let contacts=0,scenarios=0;
for(const t of T.filter(t=>t.style)){
  for(let star=1;star<=3;star++)for(const qty of [1,3]){
    const gear=t.recommend.slice();
    assert.equal(new Set(gear).size,GEAR_KEYS.length);
    const sample=practice(t.id,star,gear,qty);
    assert(sample.total>0&&sample.total===sample.basic+sample.skill);
    assert.deepEqual(sample,practice(t.id,star,gear.reverse(),qty));
    assert(sample.skill>0);
    scenarios++;
  }
}
// A third slot must affect combat, even if the first two have been cleared.
{
  const bare=practice(3,1,[]);
  const third=practice(3,1,['','','ruler']);
  assert(third.basic>bare.basic);
  assert.deepEqual(third,practice(3,1,['ruler']));
  const pair=practice(3,1,['marker','watch']);
  const full=practice(3,1,['marker','watch','ruler']);
  assert(full.basic>pair.basic);
  assert.deepEqual(pair,practice(3,1,['marker','watch','marker']));
}
// The comparison dialog can start from an actual match without changing gear.
{
  const card={id:8,star:2,item:'prism',item2:'bell',item3:'ruler'};
  const original=structuredClone(card);
  const root={querySelector:()=>({focus(){}})};
  const destroy=mountLab(root,8,2,card,3);
  const selects=()=>[...root.innerHTML.matchAll(/<select[^>]*data-pick="g\d"[^>]*>([\s\S]*?)<\/select>/g)].map(m=>m[1]);
  const selected=()=>selects().map(menu=>menu.match(/value="([^"]*)" selected/)[1]);
  const click=dataset=>root.onclick({target:{closest:()=>({dataset})}});
  const change=(pick,value)=>root.onchange({target:{dataset:{pick},value}});
  assert.deepEqual(selected(),['prism','bell','ruler']);
  for(const menu of selects()){
    assert.equal(menu.match(/<option /g).length,ITEMS.length+1);
    assert.equal(menu.match(/ disabled/g).length,2);
  }
  change('g2','bell');
  assert.deepEqual(selected(),['prism','bell','ruler']);
  change('g2','memo');
  click({teacher:'4'});
  assert.deepEqual(selected(),['prism','bell','memo']);
  click({set:'none'});
  assert.deepEqual(selected(),['','','']);
  click({set:'preset'});
  assert.deepEqual(selected(),T[4].recommend);
  click({teacher:'15'});
  assert.deepEqual(selected(),T[15].recommend);
  assert.deepEqual(card,original);
  destroy();
  assert.equal(root.onchange,null);
}
for(let k=0;k<32;k++){
  const s=new Session('solo',()=>{},()=>{});
  try{
    const g=s.match=create(['A','B'],7218+k,false,false);
    g.round=k===0?21:4;g.pve=false;g.pairRound=g.round;
    g.pairs=[{a:0,b:1,ghost:false,seed:4059+k}];
    g.players.forEach((p,i)=>{
      p.level=4;
      p.board.fill(null);
      p.perks=['barrier'];
      [2,4,10,17].forEach((pos,j)=>{
        const id=(k+3*j+2*i)%T.length;
        const [item,item2,item3]=T[id].recommend;
        p.board[pos]={id,star:1+k%3,item,item2,item3};
      });
    });
    s.begin();
    const replay=fight(...g.players,g.pairs[0].seed);
    contacts+=replay.events.filter(e=>e.type==='hit').length;
    assert(Math.abs(s.total-(replay.duration+.15))<1e-6,'room clock must follow the board');
    const summary=damageSummary(replay,0,g.round);
    assert.deepEqual(damageSummary(replay,1,g.round).teams,summary.teams.slice().reverse());
    const html=analysisView(summary);
    assert(html.includes('받은 피해'));
    for(const unit of summary.teams.flat()){
      assert.deepEqual(unit.gear,T[unit.id].recommend);
      if(T[unit.id].style)assert(html.includes('data-items="'+unit.gear.join(',')+'"'));
    }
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
    assert.equal(g.phase,'result');
  }finally{s.destroy()}
}
console.log(scenarios,'three-item training scenarios, 32 battles,',contacts,'hits, exact HP totals and round clocks verified');
