import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Session} from '../session.js';
import {create,teamHp} from '../game.js';
import {fight,T} from '../battle.js';
import {storePractice,readPractice,resumePractice} from '../practice.js';
import {damageSummary} from '../damage.js';
const file=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
assert.equal((file('index.html').match(/<canvas /g)||[]).length,1);
assert(!/theater|playhead\(|cinema|duel\.js/i.test(file('app.js')+file('index.html')+file('report.js')));
const side=(step,n)=>({board:Array.from({length:28},(_,i)=>i%4?null:{id:(step+i/4)%T.length,star:(i+n)%3+1}),perks:['start']});
let actions=0,contacts=0,skills=new Set();
for(let i=0;i<84;i++){
  const a=side(i,i),b=side(i+4,i+1),r=fight(a,b,31+i);
  const minimal=fight(a,b,31+i,false);
  assert.deepEqual({...r,events:[],frames:[]},minimal);
  for(const e of r.events){
    if(e.type==='attack'||e.type==='skill'){
      actions++;
      if(e.type==='skill')skills.add(e.id);
      assert(e.targets.every(k=>r.frames[0].units[k]));
    }
    if(e.type==='hit'){
      contacts++;
      assert(e.hpAfter<=e.hpBefore&&e.hpAfter>=0);
    }
  }
  for(const f of r.frames){
    assert(f.t<=r.duration);
    for(const u of f.units)for(const mirror of [false,true]){
      const x=mirror?6.5-u.px:u.px,y=mirror?7-u.py:u.py;
      assert(x>=0&&x<=6.5&&y>=0&&y<=7);
    }
  }
}
assert.equal(skills.size,T.length);
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k)??null,removeItem:k=>storage.delete(k),setItem:(k,v)=>storage.set(k,v)};
const make=()=>{const s=new Session('solo',()=>{},()=>{});clearInterval(s.tick);return s};
const s=make();
s.match=create(['나'],8473,true,true);s.setClock(s.match.draft.until);
function cycle(rounds=[]){
  assert(storePractice(s,rounds));
  const saved=readPractice(),other=make();assert(saved);
  resumePractice(other,saved);
  assert.equal(other.rate,s.rate);
  if(s.match.phase!=='result'){
    assert.deepEqual(JSON.parse(JSON.stringify(s.match)),other.match);
    assert(Math.abs(other.elapsed()-s.elapsed())<.2);
  }else{
    assert.equal(other.match.round,s.match.round+1);
    assert.equal(other.match.phase,'prep');
    assert.equal(saved.rounds[0].units.length,1);
  }
  other.destroy();
}
cycle();s.anchor-=130;s.advance();
assert.equal(s.match.phase,'prep');cycle();
s.command({type:'income',id:'grant'});s.command({type:'lock',i:2});cycle();
s.begin();s.faster();cycle();
const a=s.match.pairs.find(p=>p.a===0);
const replay=fight(s.match.players[0],{monster:1},a.seed);
assert.equal(s.total,replay.duration+.15);
s.anchor-=100;s.advance();assert.equal(s.match.phase,'result');
cycle([{round:1,win:1,summary:damageSummary(replay,0,1)}]);
// A result checkpoint pays the next round once, including at the old boundary.
{
  const data=readPractice(),restored=make();
  data.g.round=20;
  const hero=data.g.players[0],gold=hero.gold;
  resumePractice(restored,data);
  assert.equal(restored.match.round,21);
  assert.equal(restored.match.phase,'prep');
  assert.equal(hero.gold,gold+hero.income);
  assert(hero.last.paid);
  const records=[{round:21,win:1,summary:damageSummary(replay,0,21)}];
  assert(storePractice(restored,records));
  const saved=readPractice();
  assert.equal(saved.g.round,21);
  assert.equal(saved.rounds[0].round,21);
  const next=make();
  resumePractice(next,saved);
  assert.equal(next.match.players[0].gold,hero.gold);
  assert.equal(teamHp(next.match),55);
  delete next.match.startHp;
  assert.equal(teamHp(next.match),60);
  next.destroy();restored.destroy();
}
assert.equal(storePractice({mode:'host',match:s.match},[]),false);
s.match.phase='end';storePractice(s,[]);assert.equal(readPractice(),null);
globalThis.localStorage.getItem=()=>'{bad json';
assert.equal(readPractice(),null);
s.destroy();
console.log('One continuous board,',actions,'actions,',contacts,'contacts,',skills.size,'skill types, all solo save phases OK.');
