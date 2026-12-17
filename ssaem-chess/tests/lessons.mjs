// node tests/lessons.mjs
import assert from 'node:assert/strict';
import {T,LESSONS,ALL_ITEMS,previewBoard,fight,lessonApplies} from '../battle.js';
import {create,action,advanceCarousel,startBattle,finishBattle,nextRound} from '../game.js';
import {practice} from '../damage.js';
import {classroom} from './classroom.js';

const team=(ids,lesson)=>({board:ids.map(id=>id==null?null:{id,star:2}),lesson});
assert.equal(ALL_ITEMS.length,36);
for(let seed=0;seed<LESSONS.length;seed++){
  const g=create(['가','나'],seed,true,true);
  assert(g.players.every(p=>p.lesson===LESSONS[seed].id));
  const again=create(['가','나'],seed,true,true,g.players[0].lesson);
  assert.notEqual(g.players[0].lesson,again.players[0].lesson);
  assert.deepEqual(g.carousel,again.carousel);
  advanceCarousel(g,200);
  const restored=JSON.parse(JSON.stringify(g));
  startBattle(g);startBattle(restored);
  assert.deepEqual(restored,g);
  const a=g.players[0],b=g.players[1],r=fight(a,b,45);
  assert.deepEqual(fight(a,b,45,false),{...r,frames:[],events:[]});
}
{
  const a=team([3,15,11,null,null,null,13,8,4,null,2]);
  const pair=previewBoard({...a,lesson:'pair'}),base=previewBoard(a);
  for(const i of [0,1,2,6,7,8,10]){
    assert.equal(pair[i].mp-base[i].mp,[0,2,7,8].includes(i)?12:0);
    assert.equal(lessonApplies('space',a.board,i),[6,10].includes(i));
    assert.equal(lessonApplies('second',a.board,i),i>=7);
  }
  assert.equal(previewBoard({...a,lesson:'space'})[6].rate,base[6].rate+.12);
  for(const row of [6,7,13,14]){
    const g=team([],'second');g.board[row]={id:5,star:1};
    const r=fight(g,g,9);
    for(const u of r.frames[0].units)
      assert.equal(u.shield,[7,13].includes(row)?Math.round(u.maxHp*.14):0);
  }
}
{
  const shield=(...ids)=>previewBoard(team(ids))[0].classShield;
  assert.equal(shield(12,11,3,4,14,15),.18);
  assert.equal(shield(12,12,3,4,14,15),0);
  assert.equal(shield(14,0,11,3,4,15),0);
  assert.equal(shield(1,12,0,11,2,17),.16);
  assert.equal(shield(1,12,0,11,2,2),0);
  assert.equal(shield(6,7,14,3,13,16),.30);
  assert.equal(shield(6,7,14,3,13,13),0);
}
for(const r of [4,8,12]){
  const g=create(['가','나'],3,false,true);
  g.round=r-1;g.phase='result';g.players[0].incomeBuff='coupon';nextRound(g);
  assert.deepEqual(g.players.map(p=>p.freeRolls),[3,2]);
  const p=g.players[0],gold=p.gold;
  for(let i=0;i<3;i++)assert.equal(action(g,0,{type:'roll'}),undefined);
  assert.equal(p.gold,gold);
  g.phase='result';nextRound(g);
  assert.deepEqual(g.players.map(p=>p.freeRolls),[1,0]);
}
for(const round of [6,11]){
  const g=create(['가','나'],457,false,true);
  advanceCarousel(g,200);g.round=round;g.pve=true;
  for(const p of g.players){
    p.level=6;p.board=Array(28).fill(null);
    for(const [i,id] of [12,5,14,3,4,15].entries())p.board[i<3?i+2:i+12]={id,star:3};
  }
  startBattle(g);finishBattle(g);
  for(const p of g.players){
    assert.equal(p.last.win,1);assert.equal(new Set(p.rewardChoices).size,2);
    assert.equal(p.items.length,0);
  }
  nextRound(g);
  const [a,b]=g.players;
  const chosen=a.rewardChoices[1],expired=b.rewardChoices[0];
  assert(action(g,0,{type:'reward',id:'fork'}));
  assert.equal(action(g,0,{type:'reward',id:chosen}),undefined);
  assert(action(g,0,{type:'reward',id:chosen}));
  assert.equal(a.choices.length,3);
  startBattle(g);
  assert.deepEqual(a.items,[chosen]);assert.deepEqual(b.items,[expired]);
  assert(!a.rewardChoices&&!b.rewardChoices);
}
for(const star of [1,2,3])for(const id of [3,13]){
  const bare=practice(id,star,[],3).attacks,swift=practice(id,star,['swift'],3).attacks;
  const other=Math.max(...[4,11,15].map(n=>practice(n,star,[],3).attacks));
  assert(bare>=other+3&&swift>=bare+3,T[id].name+' '+star+'★');
}
console.log('Shared lessons, placement, perk timing, exclusive rewards and ranged cadence OK');

const {host,peers:[guest,other],teardown}=classroom(['가','나']);
try{
  const g=host.match=create(['가','나'],1,false,true);
  advanceCarousel(g,200);host.setClock(50);
  const p=g.players[0];p.rewardChoices=['sweep','marker'];p.last={win:1};
  p.gold=10;
  host.sync();
  assert.equal(guest.match.players[0].lesson,'space');
  assert(!other.match.players[0].rewardChoices);
  guest.command({type:'reward',id:'sweep'});
  assert.deepEqual(guest.view.players[0].items,['sweep']);
  const send=guest.room.send,queue=[];
  guest.room.relay={};
  guest.room.send=(...args)=>{queue.push(args);return true};
  for(const free of [1,0]){
    p.freeRolls=free;host.sync();
    const gold=p.gold,offers=p.shop.slice();
    guest.command({type:'roll'});guest.command({type:'roll'});
    assert.equal(queue.length,1);
    assert.equal(guest.view.players[0].gold,gold-(free?0:2));
    assert.equal(guest.view.players[0].freeRolls,0);
    assert.deepEqual(guest.view.players[0].shop,offers);
    assert.equal(p.gold,gold);
    send(...queue.shift());
    assert.equal(guest.view,guest.match);
    assert.equal(guest.view.players[0].gold,p.gold);
    assert.deepEqual(guest.view.players[0].shop,p.shop);
  }
  guest.command({type:'roll'});
  assert.equal(guest.view.players[0].gold,p.gold-2);
  p.locked=true;send(...queue.shift());
  assert.equal(guest.view.players[0].gold,p.gold);
  assert.equal(guest.shopPending.size,0);
}finally{teardown()}
console.log('Guest roll debit, privacy, receipt and rollback OK');
