import assert from 'node:assert/strict';
import {T,ITEMS,ALL_ITEMS,itemById,GEAR_KEYS,fight} from '../battle.js';
import {create} from '../game.js';
import {damageSummary,practice,analysisView,mountLab} from '../damage.js';
import {Session} from '../session.js';

assert.equal(ITEMS.length,24);
assert.equal(ALL_ITEMS.length,36);
assert.equal(T.filter(t=>t.style).length,12);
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
  assert.equal(root.innerHTML.match(/data-teacher=/g).length,12);
  assert.equal(root.innerHTML.match(/class="dm-track"/g).length,3);
  assert.equal(root.innerHTML.match(/class="dm-timeline"/g).length,3);
  assert(root.innerHTML.includes('title="평타 · ')&&root.innerHTML.includes('title="스킬 · '));
  for(const t of T)assert.equal(root.innerHTML.includes('data-teacher="'+t.id+'"'),!!t.style);
  const selects=()=>[...root.innerHTML.matchAll(/<select[^>]*data-pick="g\d"[^>]*>([\s\S]*?)<\/select>/g)].map(m=>m[1]);
  const selected=()=>selects().map(menu=>menu.match(/value="([^"]*)" selected/)[1]);
  const click=dataset=>root.onclick({target:{closest:()=>({dataset})}});
  const change=(pick,value)=>root.onchange({target:{dataset:{pick},value}});
  assert.deepEqual(selected(),['prism','bell','ruler']);
  for(const menu of selects()){
    assert.equal(menu.match(/<option /g).length,ALL_ITEMS.length+1);
    assert.equal(menu.match(/ disabled/g).length,2);
  }
  change('g2','bell');
  assert.deepEqual(selected(),['prism','bell','ruler']);
  for(const item of ALL_ITEMS.filter(o=>o.parts)){
    change('g2',item.id);
    assert.deepEqual(selected(),['prism','bell',item.id]);
    assert(root.innerHTML.includes(item.parts.map(p=>itemById(p).name).join(', ')));
  }
  change('g2','memo');
  click({teacher:'4'});
  assert.deepEqual(selected(),['prism','bell','memo']);
  click({set:'none'});
  assert.deepEqual(selected(),['','','']);
  click({set:'preset'});
  assert.deepEqual(selected(),['spectrum','prism','']);
  click({set:'none'});
  change('g0','quill');change('g1','watch');
  assert.deepEqual(selected(),['swift','','']);
  assert.deepEqual(practice(12,2,['watch','quill']),practice(12,2,['swift']));
  change('g1','marker');change('g2','ruler');change('g2','lens');
  assert.deepEqual(selected(),['swift','ace','ruler']);
  click({set:'preset'});
  click({teacher:'15'});
  assert.deepEqual(selected(),T[15].recommend);
  assert.deepEqual(card,original);
  destroy();
  assert.equal(root.onchange,null);
}
// Repeated buffs to the same unit count once. Two copies of a teacher
// are distinct, and a single hit can consume several providers' shields.
{
  const units=[0,2,7,16,14,5,9,9,1].map((id,i)=>({id,star:1,side:+(i===8)}));
  const events=[
    {type:'haste',from:1,to:6},{type:'haste',from:1,to:6},{type:'haste',from:1,to:7},
    {type:'haste',from:0,to:6},{type:'heal',from:0,to:6,value:82},
    {type:'heal',from:2,to:7,value:18},{type:'heal',from:2,to:7,value:21},
    {type:'mana',from:3,to:6,value:3},{type:'mana',from:3,to:7,value:11},
    {type:'shield',from:5,to:6,value:200},
    {type:'hit',from:8,to:6,hpBefore:500,hpAfter:455,blocked:155,blockedBy:[[4,105],[5,50]],covered:0},
    {type:'stun',from:6,to:8}
  ];
  const summary=damageSummary({frames:[{units}],events},0,4);
  const [soup,song,heal,mana,a,b,tank]=summary.teams[0];
  assert.deepEqual([soup.haste,soup.healing,song.haste,heal.healed,heal.healing,mana.mana],[1,82,2,1,39,14]);
  assert.deepEqual([a.absorbed,b.absorbed,tank.received,tank.guards,tank.stuns],[105,50,45,1,1]);
  const html=analysisView(JSON.parse(JSON.stringify(summary)));
  for(const s of ['실제 회복 <b>121','보호막 흡수 <b>155','공속 강화 <b>2명','마나 공급 <b>14','기절 적중 <b>1회'])assert(html.includes(s));
  for(const u of summary.teams.flat())for(const k of ['absorbed','guards','stuns','mana','haste','healed'])delete u[k];
  assert(!/NaN|undefined/.test(analysisView(summary)));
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
      const blocked=replay.events.filter(e=>e.type==='hit'&&replay.frames[0].units[e.to].side!==side).reduce((a,e)=>a+e.blocked,0);
      assert.equal(summary.teams[1-side].reduce((a,u)=>a+u.absorbed,0),blocked);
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
