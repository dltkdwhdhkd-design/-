import assert from 'node:assert/strict';
import {classroom} from './classroom.js';
import {create,action,startBattle,finishBattle,nextRound} from '../game.js';

// Queue two independent clicks before the host can send either response.
{
  const {host,peers,errors,teardown}=classroom(['하나','둘']);
  try{
    host.match=create(['하나','둘'],456,false,false);
    host.setClock(50);
    const p=host.match.players[0],c=peers[0],send=c.room.send,q=[];
    p.gold=40;p.level=2;p.board[1]={id:5,star:1};p.board[2]={id:7,star:1};
    p.items=['marker','note'];host.sync();
    c.room.send=(k,d)=>{q.push([k,structuredClone(d)]);return true};
    const run=(...cmds)=>{
      errors.length=0;
      for(const cmd of cmds)c.command(cmd);
      for(const args of q.splice(0))send(...args);
      assert.deepEqual(c.match.players[0].board,p.board);
      assert.deepEqual(c.match.players[0].items,p.items);
      assert.deepEqual(c.match.players[0].shop,p.shop);
      assert.equal(c.match.players[0].gold,p.gold);
    };
    const roll={type:'roll'},buy=i=>({type:'buy',i}),lock=i=>({type:'lock',i});
    const initial=p.shop.slice();
    run(roll,buy(0),lock(1));
    assert.notEqual(p.shop[0],initial[0]);assert.notEqual(p.shop[1],initial[1]);
    assert.equal(p.gold,38);assert(p.bench.every(x=>x===null));assert(!p.locks[1]);
    assert.equal(errors.length,2);
    const equip={type:'equip',i:0,to:1,slot:0};
    run(equip,equip);
    assert.equal(p.board[1].item,'marker');assert.deepEqual(p.items,['note']);
    assert.equal(errors.length,1);
    run({...equip,slot:1});
    const remove={type:'unequip',i:1,slot:0};
    run(remove,remove);
    assert.equal(p.board[1].item,'note');assert.deepEqual(p.items,['marker']);
    assert.equal(errors.length,1);
    const swap={type:'move',from:1,to:2};
    // Only slot 3 changes. Every pending command targeting that teacher
    // must still detect the change, including moves to and from the slot.
    p.board[1].item2='memo';p.items.push('bell');host.sync();
    const third={...equip,slot:2};
    run(third,{type:'sell',i:1},swap,{type:'move',from:2,to:1},remove);
    assert.deepEqual(p.board[1],{id:5,star:1,item:'note',item2:'memo',item3:'marker'});
    assert.deepEqual(p.items,['bell']);
    assert.equal(errors.length,4);
    run(third,{type:'unequip',i:1,slot:2});
    assert.equal(p.board[1].item3,'bell');
    assert.deepEqual(p.items,['marker']);
    assert.equal(errors.length,1);
    run(swap,{type:'sell',i:1},swap);
    assert.equal(p.board[1].id,7);assert.equal(p.board[2].id,5);
    assert.equal(p.gold,38);assert.equal(errors.length,2);
    // Unrelated inputs should still be accepted at the same time.
    run(lock(2),buy(0),buy(1),lock(3));
    assert(p.locks[2]&&p.locks[3]);
    assert.equal(p.gold,32);assert.equal(errors.length,0);
    assert.equal(p.bench.filter(Boolean).length,2);
    p.freeRolls=1;host.sync();
    run(roll,roll);
    assert.equal(p.freeRolls,0);assert.equal(p.gold,32);
    assert.equal(errors.length,1);
  }finally{teardown()}
}
// No lock can carry an entirely empty shop to the next round.
{
  const g=create(['하나','둘'],428,false,false),p=g.players[0];
  for(let i=0;i<5;i++){
    assert.equal(action(g,0,{type:'buy',i}),undefined);
    assert.equal(action(g,0,{type:'sell',i:28}),undefined);
  }
  assert(action(g,0,{type:'lock'}));
  assert(!p.locked);
  p.locked=true; // Old save.
  startBattle(g);finishBattle(g);nextRound(g);
  assert(p.shop.every(Number.isInteger));assert(!p.locked);
}
// A host may save a valid choice and restart before flushing its effect.
for(const type of ['income','perk']){
  const {host,peers,teardown}=classroom(['하나','둘']);
  try{
    host.start();host.anchor-=800;host.advance();
    const p=host.match.players[0],c=peers[0],send=host.room.send;
    if(type==='perk'){p.incomeChoices=[];p.choices=['health','haste'];host.sync()}
    const seen=[];
    c.change=(kind,fx)=>{if(fx)seen.push(fx.key)};
    host.room.send=(k,d)=>d.fx?.key===type||send(k,d);
    c.command({type,id:type==='income'?'grant':'health'});
    assert.equal(type==='income'?p.incomeBuff:p.perks.at(-1),type==='income'?'grant':'health');
    assert.deepEqual(seen,[]);
    host.sync();host.sync();
    assert.deepEqual(seen,[type]);
    assert(!c.pendingChoice);
  }finally{teardown()}
}
console.log('Delayed clicks, empty shops and missing choice receipts OK');

// The guest stops sending at zero. A move already in transit gets a
// bounded grace period on the classroom host only.
{
  const {host,peers:[s],errors,teardown}=classroom(['하나','둘']);
  try{
    host.room.relay={};s.room.relay={};
    host.match=create(['하나','둘'],718,false,false);
    const p=host.match.players[0];
    p.board[0]={id:5,star:2};
    host.setClock(50);host.sync();
    const send=s.room.send,queue=[];
    s.room.send=(...args)=>{queue.push(args);return true};
    s.elapsed=()=>49.95;
    s.command({type:'move',from:0,to:1});
    s.elapsed=()=>50;
    s.command({type:'move',from:1,to:2});
    assert.equal(queue.length,1);
    assert.match(errors.pop(),/준비 시간/);
    host.elapsed=()=>50.55;
    host.advance();
    assert.equal(host.match.phase,'prep');
    send(...queue[0]);
    assert.equal(p.board[1].id,5);
    assert.equal(s.inputs.size,0);
    host.elapsed=()=>51.1;
    assert.match(host.perform(0,{type:'move',from:1,to:2}),/시간이 끝/);
    assert.equal(p.board[2],null);
    host.advance();
    assert.equal(host.match.phase,'battle');
  }finally{teardown()}
}
