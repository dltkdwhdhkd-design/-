import assert from 'node:assert/strict';
import {fight,previewBoard,TACTIC_SECONDS,monsterBoard,planFlank} from '../battle.js';
import {enemyOrder,flankNotice} from '../tactics.js';
import {create,action,advanceCarousel,startBattle,finishBattle,nextRound} from '../game.js';
import {classroom} from './classroom.js';

const order=(plan,lane=1)=>({type:'tactic',plan,lane});
function team(cards,plan,lane=1,perks=[]){
  const board=Array(28).fill(null);
  for(const [i,id,star=1,item] of cards)board[i]={id,star,...(item?{item}:{})};
  return {board,perks,tactic:plan?{plan,lane}:null};
}
const first=(r,id=0)=>r.events.find(e=>e.type==='attack'&&e.from===id);
const positions=r=>r.frames[0].units;
const duel=(g,m)=>fight(g.players[m.a],m.b<0?{monster:g.round}:g.players[m.b],m.seed);
const matchup=(g,i)=>g.pairs.find(m=>m.a===i||(!m.ghost&&m.b===i));
function reject(g,cmd){
  const before=structuredClone(g);
  assert(action(g,0,cmd));
  assert.deepEqual(g,before);
}

// The same public preview drives the board and a real battle, including
// deployment bonuses, item bonuses and reversed enemy columns.
assert.equal(TACTIC_SECONDS,8);
{
  const p=team([[1,5,2,'lunch'],[15,10],[27,11]],null,1,['health']);
  const q={monster:6};
  const data=positions(fight(p,q));
  for(const [side,player] of [p,q].entries()){
    const expected=previewBoard(player).filter(Boolean);
    const actual=data.filter(u=>u.side===side);
    assert.deepEqual(expected.map(u=>[u.id,u.maxHp]),actual.map(u=>[u.id,u.maxHp]));
  }
  assert.equal(previewBoard(q).filter(Boolean).length,monsterBoard(6).filter(Boolean).length);
  for(const lane of [0,1,2]){
    const actor=team([[3,3]],'focus',lane),other=team([[0,1],[3,5],[6,2]]);
    assert.equal(first(fight(actor,other,11)).to,3-lane);
    assert.equal(first(fight(other,actor,11),3).to,2-lane);
  }
}

// An eight-second order changes routing or interception, not base stats.
{
  const wall=team([[3,5],[24,3,3]]);
  const attack=plan=>fight(team([[3,1]],plan),wall,11);
  assert.equal(first(attack('focus')).to,1);
  assert.equal(first(attack('flank')).to,1);
  assert.equal(first(fight(team([[3,3]],'flank'),wall,11)).to,1);
  const advance=plan=>first(fight(team([[24,1]],plan),wall,11));
  assert.equal(advance('charge').to,1);
  assert(advance('charge').t<advance(null).t);
  const center=team([[3,1]]);
  for(const plan of ['focus','flank','cover','charge'])
    assert.deepEqual(fight(team([[3,1]],plan,0),wall,11),fight(center,wall,11));
  const screen=team([[3,11],[4,11],[9,11],[10,13],[11,11],[17,11],[18,11]]);
  const blocked=first(fight(team([[3,1]],'focus'),screen,11));
  assert.equal(blocked.t,0);
  assert.notEqual(blocked.to,4);

  const escort=fight(team([[3,5],[10,3]],'cover'),team([[3,8]],'focus'),11);
  const blocks=escort.events.filter(e=>e.covered!=null);
  assert(blocks.length>0);
  assert(blocks.every(e=>e.t<TACTIC_SECONDS&&e.to===0&&e.covered===1&&!e.skill));
  assert(escort.events.some(e=>e.type==='hit'&&e.to===1&&e.skill));
  assert(escort.frames.at(-1).units.some(u=>u.hp<u.maxHp));

  // The old deep formation left both shooters out of range. No one
  // should run past the tank to reach the other back row.
  const deep=plan=>team([[3,1],[24,3]],plan);
  const distant=team([[3,5],[24,8]]);
  assert.equal(first(fight(deep('focus'),distant,17)).to,2);
  assert.equal(first(fight(deep('focus'),distant,17),1).to,2);
  // Place the opposing shooter in range to show focus and its counter.
  const left=plan=>team([[3,1],[17,8]],plan);
  const right=plan=>team([[3,5],[11,8]],plan);
  assert.equal(fight(left(),right(),17).winner,1);
  assert.equal(fight(left('focus'),right(),17).winner,0);
  assert.equal(fight(left('focus'),right('cover'),17).winner,1);
}

// Even a distant order in another lane must respect contact. The board
// played from either seat follows the same open route as the preview.
{
  const pick=(a,b,lane)=>planFlank(previewBoard(a).filter(Boolean),previewBoard(b).filter(Boolean),lane);
  const guarded=team([[3,5],[24,3]]);
  for(const plan of ['focus','charge','flank']){
    for(const [back,lane] of [[24,1],[21,2]]){
      const foe=team([[3,5],[back,3]]);
      const unit=team([[3,1]],plan,lane);
      for(const [a,b,uid,tank] of [[unit,foe,0,1],[foe,unit,2,0]]){
        const e=first(fight(a,b,11),uid);
        assert.equal(e.t,0);assert.equal(e.to,tank);
      }
    }
  }
  const line=team([[2,14],[3,5],[4,12],[24,3]]);
  for(const plan of ['focus','flank']){
    const r=fight(team([[2,5],[3,1],[4,9]],plan),line,11);
    for(const i of [0,1,2])assert.notEqual(first(r,i).to,6);
  }
  assert.equal(first(fight(team([[3,11]],'focus'),guarded,11)).to,1);
  assert.equal(first(fight(team([[3,3]],'focus'),guarded,11)).to,2);
  const attack=team([[0,1],[1,6],[3,5]],'flank',0);
  const defend=team([[3,14],[27,3]]);
  const run=pick(attack,defend,0);
  assert.equal(run.runner.id,1);assert.equal(run.mark.id,3);
  assert.deepEqual(run.path,[21,14,7]);
  assert.equal(pick(team([[0,5]]),defend,0),null);
  assert.equal(pick(team([[3,1]]),guarded,1),null);
  assert.equal(enemyOrder(attack.tactic),'오른쪽 후방 침투');
  assert.equal(flankNotice(defend,attack),'오른쪽 후방 침투 · 장유진 → 황민지');
  for(const [a,b,firstUid,back] of [[attack,defend,0,4],[defend,attack,2,1]]){
    const r=fight(a,b,11);
    assert.equal(first(r,firstUid).to,back);
    assert.notEqual(first(r,firstUid+1).to,back);
    assert.notEqual(first(r,firstUid+2).to,back);
    assert.deepEqual(fight(a,b,11,false),{...r,frames:[],events:[]});
  }
  const closed=team([[3,14],[6,5],[27,3]]);
  assert.equal(pick(attack,closed,0),null);
  assert.equal(flankNotice(closed,attack),'오른쪽 후방 침투 · 진입로 막힘');
}

// The preview is public only for fill bots. A disconnected player's
// previously chosen order stays private even during AI takeover.
{
  const {host,peers,teardown}=classroom(['나','친구'],true);
  try{
    host.start();host.anchor-=200;host.advance();
    const g=host.match;
    assert.equal(g.phase,'prep');
    g.players[1].bot=true;
    g.players[1].tactic={plan:'focus',lane:1};
    g.players[2].tactic={plan:'flank',lane:0};
    host.sync();
    assert(!('tactic' in peers[0].match.players[1]));
    assert.deepEqual(peers[0].match.players[2].tactic,g.players[2].tactic);
  }finally{teardown()}
}

// A ready toggle or shop refresh must not reroll the match, buy the same
// AI roster twice or allow the client to inject stat bonuses.
{
  const g=create(['본인'],5231,true,true);
  reject(g,order('cover'));
  advanceCarousel(g,200);
  for(const cmd of [order('foo'),order('__proto__'),order('charge',3),order('focus',1.5),
    order('cover',-1),order('flank','0'),order('flank',null),{type:'tactic'}])reject(g,cmd);
  assert.equal(action(g,0,{...order('flank'),power:100}),undefined);
  assert.deepEqual(g.players[0].tactic,{plan:'flank',lane:1});
  assert.equal(action(g,0,order(null)),undefined);
  assert.equal(g.players[0].tactic,null);
  const seen=new Set();
  for(let round=1;round<=14;round++){
    if(g.phase==='carousel')advanceCarousel(g,200);
    assert.equal(g.phase,'prep');
    assert.equal(g.players[0].tactic,null);
    const before=structuredClone(g.pairs);
    const bots=structuredClone(g.players.slice(1));
    for(const b of bots)if(!b.rank){
      assert.equal(b.botRound,round);
      assert(b.board.some(Boolean));
      seen.add(b.tactic?.plan);
    }
    const human=g.players[0];
    if(!human.rank){
      assert.equal(action(g,0,order('focus',2)),undefined);
      if(human.gold>=2)action(g,0,{type:'roll'});
      assert.equal(action(g,0,{type:'ready'}),undefined);
      reject(g,order('cover'));
    }
    assert.deepEqual(startBattle(g),before);
    assert.deepEqual(startBattle(g),before);
    assert.deepEqual(g.players.slice(1),bots);
    reject(g,order('focus'));
    finishBattle(g);nextRound(g);
  }
  for(const key of ['focus','flank','cover','charge'])assert(seen.has(key));
}

// Moving an AI-controlled seat back to human control during preparation
// and losing the connection again must not trigger a second buying phase.
{
  const g=create(['참가자','재접속'],45,true,true);
  const player=g.players[1];
  player.bot=true;
  advanceCarousel(g,200);
  const snapshot=structuredClone(player);
  player.bot=false;
  player.ready=false;
  player.bot=true;
  startBattle(g);
  assert.deepEqual(player,snapshot);
}

// Wire round trips use three people, including a ghost opponent from round
// three. Each guest sees the matchup before combat but no opponent's order.
{
  const names=['가람','나리','다솜'];
  const {host,peers,errors,teardown}=classroom(names);
  function skip(){host.anchor-=200;host.advance()}
  try{
    host.start();
    skip();
    for(let round=1;round<=4;round++){
      const g=host.match;
      assert.equal(g.phase,'prep');
      assert.equal(g.round,round);
      for(const [i,s] of peers.entries()){
        const p=s.match.players[i];
        if(p.incomeChoices.length)s.command({type:'income',id:'grant'});
        if(p.choices.length)s.command({type:'perk',id:p.choices[0]});
        s.command(order(['flank','focus','cover'][i],i));
      }
      const planned=structuredClone(g.pairs);
      assert.equal(planned.filter(m=>m.ghost).length,round<3?0:1);
      for(const [i,s] of peers.entries()){
        const m=matchup(g,i);
        assert(m);
        const {seed,...publicPair}=m;
        assert.deepEqual(matchup(s.match,i),publicPair);
        assert(s.match.pairs.every(x=>!('seed' in x)));
        for(const [j,p] of s.match.players.entries()){
          if(i===j)assert.deepEqual(p.tactic,g.players[j].tactic);
          else assert(!('tactic' in p));
        }
      }
      for(const s of peers)s.command({type:'ready'});
      assert.equal(g.phase,'battle');
      assert.deepEqual(g.pairs,planned);
      for(const m of g.pairs){
        const r=duel(g,m);
        assert.deepEqual(fight(g.players[m.a],m.b<0?{monster:round}:g.players[m.b],m.seed,false),
          {...r,frames:[],events:[]});
        for(const s of peers){
          assert.deepEqual(s.match.pairs,planned);
          assert.deepEqual(s.match.players.map(p=>p.tactic),g.players.map(p=>p.tactic));
          const remote=duel(s.match,m);
          assert.deepEqual(remote,r);
        }
      }
      skip();
      assert.equal(g.phase,'result');
      for(const [i,p] of g.players.entries()){
        const m=matchup(g,i);
        assert.equal(p.last.opponent,m.a===i?m.b:m.a);
        assert.equal(p.last.ghost,m.ghost);
      }
      skip();
    }
    assert.deepEqual(errors,[]);
  }finally{teardown()}
}

// Damage accounting tracks true changes, including overkill and barriers.
{
  const seen=new Set();
  for(const plan of ['focus','flank','cover','charge']){
    const left=team([[3,5],[10,0],[17,3]],plan,1,['barrier','focus']);
    const right=team([[3,9],[10,7],[17,8]],'focus',1,['lifesteal']);
    for(const e of fight(left,right,482).events){
      if(!['hit','heal','shield'].includes(e.type))continue;
      seen.add(e.type);
      for(const k of ['hpBefore','hpAfter','shieldBefore','shieldAfter'])
        assert(Number.isFinite(e[k])&&e[k]>=0);
      if(e.type==='hit'){
        assert.equal(e.shieldBefore-e.shieldAfter,e.blocked);
        assert.equal(e.hpAfter,Math.max(0,e.hpBefore-e.value+e.blocked));
      }else if(e.type==='heal')assert.equal(e.hpAfter-e.hpBefore,e.value);
      else assert.equal(e.shieldAfter-e.shieldBefore,e.value);
    }
  }
  assert.equal(seen.size,3);
}
console.log('전술 4종, 좌우 반전과 대응, 사전 정찰, AI 배치, 3인 비공개 명령과 분신전, 전투 기록·리플레이 일치 확인');
