import assert from 'node:assert/strict';
import {T, TRAITS, traits, fight, previewBoard, gearReason, itemById} from '../battle.js';
import {
  create, action, startBattle, finishBattle, nextRound, advanceCarousel, endMatch,
  MAX_PLAYERS, PVE, XP, ITEMS
} from '../game.js';
import {owner, ring, seat} from '../orbit.js';

const unit=(id,star=1)=>({id,star});
const team=(ids,star=1,perks=[])=>({board:ids.map(id=>unit(id,star)),perks});
const stats=(...ids)=>previewBoard(team(ids));
const counts=(...ids)=>traits(team(ids).board);
const match=(ids,opponent=team([5,5,5],2))=>fight(team(ids,3,['focus','start']),opponent,12);
const dummy={...team([5]),practice:true};
const from=(r,type,uid=0)=>r.events.filter(e=>e.from===uid&&e.type===type&&e.cancelAt==null);
const tick=t=>Math.round(60*t);
const impact=e=>tick(e.t+e.delay+e.flight);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);

assert.equal(T.length,19);
assert.equal(TRAITS.length,19);
assert.deepEqual(T.slice(14).map(t=>t.name),['남정삼','황석중','최희경','조홍범','강미정']);
assert.deepEqual(T.slice(14).map(t=>t.subjectLabel),['수학','수학','일본어','미술','영어']);
assert.deepEqual(T.slice(14).map(t=>t.style),['','스킬형','','하이브리드','스킬형']);

// The server, renderer and scorecard agree on when each new attack lands.
for(const [j,[frames,hit,castFrames,launch,flight,effect,values]] of [
  [18,9,38,16,0, 'shield',[475]],
  [20,10,44,19,18,'hit',[460,460]],
  [18,8,40,16,14,'heal',[215]],
  [16,7,36,15,10,'hit',[242,242]],
  [16,7,36,17,0, 'hit',[390]],
].entries()){
  const id=14+j,t=T[id],r=match([id]);
  const [attack]=from(r,'attack'),[cast]=from(r,'skill');
  const [basic]=from(r,'hit').filter(e=>!e.skill);
  assert.deepEqual([attack.duration,attack.delay,attack.flight],[frames/30,hit/30,t.range>1?9/60:0]);
  assert.equal(tick(basic.t),impact(attack));
  assert.equal(basic.to,attack.to);
  assert.deepEqual([cast.duration,cast.delay,cast.flight],[castFrames/30,launch/30,flight/60]);
  const landed=from(r,effect).filter(e=>tick(e.t)===impact(cast));
  assert.deepEqual(landed.map(e=>e.value),values,t.name);
  assert.deepEqual(landed.map(e=>e.to),cast.targets);
  assert.equal(new Set(t.recommend).size,3);
  assert(t.recommend.every(item=>itemById(item)&&gearReason(id,item)));
  const silent=fight(team([id],3,['focus','start']),team([5,5,5],2),12,false);
  assert.deepEqual(silent,{...r,events:[],frames:[]});
}
{
  const shield=match([14,5,5]),[cast]=from(shield,'skill');
  assert.deepEqual(cast.targets,[0,2]);
  assert.deepEqual(from(shield,'shield').slice(0,2).map(e=>[e.to,e.value,e.duration]),[[0,475,4],[2,475,4]]);

  const group=match([15]),[arc]=from(group,'skill');
  assert.equal(arc.aim,arc.targets[0]);
  assert.equal(from(match([15],dummy),'hit').find(e=>e.skill).value,690);

  const cranes=match([16,10,10]),[letter]=from(cranes,'skill');
  assert.deepEqual(letter.targets,[2,1]);
  // A fast punch can supply more mana in the same snapshot. Isolate the letter.
  const gifts=from(cranes,'mana').filter(e=>tick(e.t)===impact(letter));
  const before=cranes.frames.filter(f=>tick(f.t)<impact(letter)).at(-1).units[2];
  assert.equal(before.maxMp-before.mp,4);
  assert.deepEqual(gifts.map(e=>[e.to,e.value]),[[2,4],[1,18]]);

  const paint=match([17],dummy),splash=from(paint,'hit').find(e=>e.skill);
  const hits=from(paint,'hit').filter(e=>!e.skill);
  const next=hits.find(e=>e.t>splash.t);
  assert.equal(hits[0].value,172);
  assert.equal(next.value,210);
  const k=paint.frames.findIndex(f=>f.t>=next.t);
  assert.equal(paint.frames[k].units[0].mp-paint.frames[k-1].units[0].mp,7);
  const splashes=from(paint,'hit').filter(e=>e.skill);
  for(const f of paint.frames){
    const active=splashes.some(e=>e.t<=f.t&&tick(f.t)<tick(e.t)+240);
    assert.equal(f.units[1].painted,active);
  }
  const allies=match([17,0],dummy),allyHits=from(allies,'hit',1);
  assert.deepEqual([allyHits[0].value,allyHits.find(e=>e.t>splash.t).value],[135,164]);

  const stamp=match([18],dummy);
  assert.equal(from(stamp,'hit').find(e=>e.skill).value,390);
  const [stun]=from(stamp,'stun');
  assert.equal(stun.duration,1.2);
  assert.equal(tick(stun.t),impact(from(stamp,'skill')[0]));
}

// Duplicates are valid field pieces. Only distinct colleagues count for
// a department and only distinct subjects advance a cross-subject lesson.
const all=T.map(t=>t.id);
assert.deepEqual(counts(...all,...all),TRAITS.map(t=>t.max));
assert.deepEqual(TRAITS.slice(0,6).map(t=>t.tiers),[[2],[2,4],[2,3,4,5],[2,3],[2],[2,3]]);
for(const [i,t] of TRAITS.entries()){
  assert.equal(counts(t.ids[0],t.ids[0])[i],1);
  assert.equal(t.need,t.tiers[0]);
  assert.equal(t.max,t.tiers.at(-1));
  if(t.fusion)assert.deepEqual(t.tiers,[2]);
}
assert.equal(counts(3,14,15)[14],1);
assert.equal(counts(13,16)[15],1);
assert.equal(counts(8,9,18)[15],1);
assert.equal(counts(3,14,14,15)[1],3);
assert.equal(stats(14,15)[0].power,1.24);
assert.equal(stats(14,15,3)[2].crit,.28);
assert.deepEqual(stats(14,15,3,4,5).map(u=>[u.crit,u.power]),[[0,1.4],[0,1.4],[.48,1],[0,1.4],[0,1]]);
for(const [n,rate] of [1,1,1.08,1.16,1.16,1.28].entries()){
  assert.equal(stats(5,...[8,9,13,16,18].slice(0,n))[0].rate,rate);
}
{
  const [science,artist,outsider]=stats(11,17,5);
  assert.equal(science.mp,T[11].startMp+32);
  assert.equal(artist.mp,32);
  assert.equal(outsider.mp,0);
  const p=team([14]);
  p.board[14]=unit(17);
  const preview=previewBoard(p);
  assert.equal(preview[0].armor,T[14].armor+16);
  assert.equal(preview[0].atk,T[14].atk);
  near(preview[14].atk,T[17].atk*1.08);
  assert.equal(preview[14].armor,T[17].armor);
  assert.deepEqual(stats(16,18,5).map(u=>u.mpGain),[24,33,18]);
  assert.deepEqual(stats(17,10,5).map(u=>u.lifesteal),[0,.22,0]);
  near(previewBoard(team([17,10],1,['lifesteal']))[1].lifesteal,.60);
  const trip=match([17,10]),[heal]=from(trip,'heal',1);
  const attack=from(trip,'hit',1).find(e=>!e.skill&&e.t===heal.t);
  assert.equal(heal.value,Math.min(trip.frames[0].units[1].maxHp-heal.hpBefore,Math.round(.22*(attack.hpBefore-attack.hpAfter))));

  const debate=match([5,6,18],dummy);
  const [social,korean,english]=debate.frames[0].units;
  assert.equal(social.shield,Math.round(.18*social.maxHp));
  assert.equal(korean.shield,0);
  assert.equal(english.shield,Math.round(.18*english.maxHp));
  assert.equal(debate.frames.find(f=>f.t===8).units[1].shield,0);

  for(const [ids,rate,haste] of [[[1,2],.04,50],[[17,1,2],.07,58]]){
    const r=match(ids),concert=ids.length-1;
    const recovery=r.events.find(e=>e.type==='heal'&&e.to===concert);
    const u=r.frames[0].units[concert];
    assert.equal(recovery.value,Math.min(u.maxHp-recovery.hpBefore,Math.round(u.maxHp*rate)));
    assert.equal(from(r,'haste',concert)[0].value,haste);
  }
  assert.equal(from(match([17,2],dummy),'hit').find(e=>e.skill).value,Math.round(242*1.2));
}

// Check the actual opening, shop and AI, including every new teacher.
{
  const wheel=new Set(),shops=new Set(),deployed=new Set();
  for(let seed=1;seed<=32;seed++){
    const g=create(['교실'],seed*31337,true,true);
    assert.equal(new Set(g.carousel.map(o=>o.id)).size,9);
    g.carousel.forEach(o=>wheel.add(o.id));
    g.players.forEach(p=>p.shop.forEach(id=>shops.add(id)));
    advanceCarousel(g,1e5);
    g.players.filter(p=>p.bot).forEach(p=>p.board.filter(Boolean).forEach(u=>deployed.add(u.id)));
  }
  for(const set of [wheel,shops,deployed])assert.deepEqual(set,new Set(all));
}

const game=(opening=false)=>create(['가','나','다','라'],7711,false,opening);
assert.equal(XP.reduce((a,b)=>a+b),84);
for(const phase of ['carousel','prep','battle','result']){
  const g=game(phase==='carousel');
  if(phase==='battle'||phase==='result')startBattle(g);
  if(phase==='result')finishBattle(g);
  assert.equal(g.phase,phase);
  const before=structuredClone(g),copy=structuredClone(g);
  assert.equal(endMatch(g),true);
  assert.equal(g.endReason,'host');
  assert.equal(g.phase,'end');
  assert(!g.draft);
  assert.equal(g.players[g.winner].rank,1);
  assert.deepEqual(g.players.map(p=>p.rank).sort(),[1,2,3,4]);
  g.players.forEach((p,i)=>assert.deepEqual({...p,rank:0},before.players[i]));
  endMatch(copy);
  assert.deepEqual(g,copy);
  assert.equal(endMatch(g,'host'),false);
  advanceCarousel(g,1e5);
  startBattle(g);finishBattle(g);nextRound(g);
  assert.deepEqual(g,copy);
}
{
  const g=game();
  const [a,b,c,d]=g.players;
  a.hp=b.hp=c.hp=3;
  a.wins=1;b.wins=c.wins=2;
  a.board[0]=unit(15,3);b.board[0]=unit(17,2);
  d.hp=0;d.rank=4;d.wins=12;
  endMatch(g);
  assert.deepEqual(g.players.map(p=>p.rank),[3,1,2,4]);
  assert.equal(g.winner,1);
}
{
  // Repeated draws drain HP in late PvP. No round number ends the game.
  const g=game();
  for(const p of g.players)p.hp=g.startHp-5;
  g.players[2].hp=g.startHp;
  while(g.phase!=='end'){
    assert(g.round<=34);
    assert.equal(g.pve,PVE.includes(g.round));
    startBattle(g);finishBattle(g);
    if(g.round===20){
      assert.equal(g.phase,'result');
      assert.deepEqual(g.players.map(p=>p.hp),[42,42,47,42]);
    }
    nextRound(g);
  }
  assert.equal(g.round,33);
  assert.deepEqual(g.players.map(p=>p.hp),[0,0,2,0]);
  assert.equal(g.endReason,'elimination');
  assert.equal(g.winner,2);
  assert.equal(g.players[2].rank,1);
  assert(g.players.every(p=>!p.last.bonusGold));
}
for(const [round,loss] of [[5,2],[9,3],[15,4],[20,6],[21,7]]){
  const g=create(['가','나'],132,false);
  g.round=round;g.pve=false;
  g.players[0].board[0]=unit(18);
  startBattle(g);finishBattle(g);
  assert.equal(g.players[1].last.damage,loss);
}

// The optional bots only fill a small room to eight. Large rosters retain
// every real seat and one spare carousel choice for the last participant.
const names=n=>Array.from({length:n},(_,i)=>'학생'+i);
assert.equal(MAX_PLAYERS,16);
assert.throws(()=>create(names(17),1),RangeError);
assert.equal(create(names(1),1,false).players.length,8);
assert.equal(create(names(5),1,true).players.length,8);
assert.equal(create(names(5),1,false).players.length,5);
for(let n=8;n<=16;n++){
  const g=create(names(n),1234,true,true);
  assert.deepEqual(g.players.map(p=>p.name),names(n));
  assert(!g.players.some(p=>p.bot));
  assert.equal(g.carousel.length,n+1);
  assert.equal(new Set(g.carousel.map(o=>o.id)).size,n+1);
  assert.equal(new Set(g.carousel.map(o=>o.item)).size,Math.min(ITEMS.length,n+1));
  assert(g.carousel.every(o=>itemById(o.item)));
  const points=g.carousel.map((_,j)=>ring(j,0,g.carousel.length));
  for(const [j,p] of points.entries()){
    for(const q of points.slice(j+1))assert(Math.hypot(p.x-q.x,p.y-q.y)>.11);
  }
  // A late host timer can finish all sixteen turns in one call.
  advanceCarousel(g,1e5);
  assert.equal(g.phase,'prep');
  assert.equal(g.carousel.filter(o=>o.takenBy===-1).length,1);
  for(const [i,p] of g.players.entries()){
    assert.equal(g.carousel[p.pick].takenBy,i);
    assert.equal(p.board.find(Boolean).id,g.carousel[p.pick].id);
  }
}
{
  const g=create(names(16),2,true,true),first=owner(g),p=seat(g,first);
  const distances=g.carousel.map((_,j)=>{
    const pt=ring(j,0,g.carousel.length);
    return Math.hypot(pt.x-p.x,pt.y-p.y);
  });
  const slot=distances.indexOf(Math.min(...distances));
  assert.equal(action(g,first,{type:'walk',...ring(slot,.25,17)},0),undefined);
  assert.equal(g.draft.goal,slot);
  advanceCarousel(g,g.draft.arrive);
  assert.equal(g.carousel[slot].takenBy,first);
  advanceCarousel(g,g.draft.until);
  const second=owner(g),goal=slot===16?15:16;
  assert(action(g,second,{type:'pick',i:slot}));
  assert.equal(action(g,second,{type:'pick',i:goal}),undefined);
  const pt=ring(goal,g.draft.arrive,17);
  near(g.draft.toX,pt.x);
  near(g.draft.toY,pt.y);
  advanceCarousel(g,1e5);
  assert.equal(g.carousel[goal].takenBy,second);
}
for(const n of [15,16]){
  // Without eliminations, fifteen PvP rounds fit a full round-robin.
  const g=create(names(n),713,false,true),met=new Set();
  while(g.round<=20){
    if(g.phase==='carousel')advanceCarousel(g,1e5);
    for(const p of g.players){p.board.fill(null);p.bench.fill(null);p.hp=g.startHp}
    startBattle(g);
    if(!g.pve){
      const active=[];
      for(const {a,b,ghost} of g.pairs){
        assert.notEqual(a,b);
        active.push(a);
        if(!ghost){
          active.push(b);
          const key=Math.min(a,b)*16+Math.max(a,b);
          assert(!met.has(key));
          met.add(key);
        }
      }
      assert.equal(active.length,n);
      assert.equal(new Set(active).size,n);
    }
    finishBattle(g);assert.equal(g.phase,'result');nextRound(g);
  }
  assert.equal(g.round,21);
  assert.equal(met.size,n*(n-1)/2);
  assert.equal(g.players.reduce((s,p)=>s+p.ghostRounds,0),16*(n%2));
  assert(Math.max(...g.players.map(p=>p.ghostRounds))-Math.min(...g.players.map(p=>p.ghostRounds))<=1);
  endMatch(g);
  assert.equal(new Set(g.players.map(p=>p.rank)).size,n);
}
{
  // A late draft adapts to survivors, with eliminated seats excluded.
  const g=create(names(16),68,false,true);
  advanceCarousel(g,1e5);
  const out=g.players.slice(10);
  out.forEach((p,i)=>{p.hp=0;p.rank=16-i});
  g.round=14;g.phase='result';nextRound(g);
  assert.equal(g.phase,'carousel');
  assert.equal(g.carousel.length,11);
  assert.equal(g.draft.order.length,10);
  assert(g.draft.order.every(i=>i<10));
  advanceCarousel(g,1e5);
  assert.equal(g.pairs.length,5);
  endMatch(g);
  assert.deepEqual(out.map(p=>p.rank),[16,15,14,13,12,11]);
}
console.log('교사 19명, 시너지 19종, 적중 시점, 20라운드 이후 생존과 방장 종료, 16인 회전판·대진 검증 완료');

// A different skill target must also drive the model's turn and gaze.
{
  function side(list,perks=[]){
    const board=Array(28).fill(null);
    for(const [slot,id,star=1,item] of list)board[slot]={id,star,item};
    return {board,perks};
  }
  const split=fight(side([[3,4,1,'note']],['start']),side([[5,2],[0,5,2]],['start']),1);
  const cards=fight(side([[10,7,2],[13,4],[16,13,2,'note'],[18,1,2],[27,7]]),
    side([[0,17,2],[7,7],[16,11,2],[18,7,2],[21,9]]),6);
  for(const [r,id] of [[split,4],[cards,13]]){
    const casts=r.events.filter(e=>e.id===id&&e.type==='skill'&&e.cancelAt==null);
    assert(casts.length>0);
    for(const cast of casts)assert.equal(cast.aim,cast.targets[0]);
  }
  assert.equal(stats(5,10,14)[2].hp,1042);
  for(const [id,expected] of [[9,104],[11,193],[14,242]]){
    const r=fight(side([[3,id,1,'charm']]),{...side([[3,5]]),practice:true},1);
    const effect=r.events.find(e=>e.from===0&&(e.type==='shield'||e.type==='hit'&&e.skill));
    assert.equal(effect.value,expected);
  }
}
console.log('Targeted skill facing and half-up percentage bonuses OK');
