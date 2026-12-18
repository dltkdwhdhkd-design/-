// Exercise the real sync loop without creating a live room or waiting for timeouts.
import assert from 'node:assert/strict';
import {Relay} from '../relay.js';
import {classroom} from './classroom.js';
import {create} from '../game.js';

const tab='1'.repeat(32),rid='2'.repeat(32),key='3'.repeat(32);
const buy=i=>({op:'act',cmd:{type:'buy',i},round:1,epoch:1,phase:'prep'});
function link(){
  const now=performance.now();
  return Object.assign(Object.create(Relay.prototype),{
    id:key,key,host:false,tab,rid,after:12,confirmed:true,failures:0,
    good:now,pulse:now,lastReply:Date.now(),out:[],flight:[],
    links:new Map([['host',{tab}]]),room:{code:'2718',_status(){},onOpen(){},onData(){}},
    schedule(ms){this.delay=ms}
  });
}
const response=()=>Response.json({ok:true,rid,msgs:[]});
const oldFetch=globalThis.fetch;
try{
  // A click need not wait for an unrelated read and must not advance its cursor.
  const r=link(),calls=[];
  globalThis.fetch=async (_,options)=>{
    calls.push(JSON.parse(options.body));
    if(calls.length!==1)return response();
    return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason)));
  };
  const read=r.pump();
  r.send('host',buy(0));
  await read;
  assert.equal(r.failures,0);
  assert.equal(r.delay,0);
  await r.pump();
  assert.deepEqual(calls.map(c=>[c.op,c.after,c.msgs.length]),[['sync',12,0],['sync',12,1]]);
  assert.equal(calls[1].msgs[0].data[1].cmd.i,0);
  assert(r.delay<=70);

  // Compacted snapshots and full snapshots must both let the session
  // remove receipts before deciding whether to finish rapid polling.
  const pending=new Set([1,2]);
  r.room.awaitingInput=()=>pending.size>0;
  r.room.onData=(_,d)=>pending.delete(d.fx.receipt);
  const windowEnd=r.interactiveUntil;
  r.read({seq:13,from:'host',data:[tab,{op:'state',g:{players:[]},rev:'a',fx:{receipt:1}}]});
  assert.equal(r.interactiveUntil,windowEnd);
  r.read({seq:14,from:'host',data:[tab,{op:'delta',base:'a',rev:'b',changes:[],fx:{receipt:2}}]});
  assert.equal(r.interactiveUntil,0);

  const fast=link();
  fast.send('host',{op:'act',cmd:{type:'roll'}});
  await fast.pump();
  assert.equal(fast.delay,0);
  await fast.pump();
  assert.equal(fast.delay,20);
  await fast.pump();
  assert.equal(fast.delay,65);

  // One pending pick gets a single place in the relay queue, including
  // during a slow write. A lost host reply can still trigger a fresh send.
  const wheel=link(),pick={op:'act',receipt:9,phase:'carousel',cmd:{type:'pick',i:0}};
  wheel.send('host',pick);
  wheel.send('host',pick);
  assert.equal(wheel.out.length,1);
  const picking=wheel.pump();
  assert.equal(wheel.flight.length,1);
  wheel.send('host',pick);
  assert.equal(wheel.out.length,0);
  await picking;
  assert.equal(wheel.delay,0);
  wheel.send('host',pick);
  assert.equal(wheel.out.length,1);

  // Never preempt an unconfirmed write. A 5 s timeout used to reset the
  // tab and erase both the write and the second click waiting behind it.
  const g=link(),sends=[];
  let cancel,signal;
  globalThis.fetch=async (_,options)=>{
    sends.push(JSON.parse(options.body));
    signal=options.signal;
    if(sends.length!==1)return response();
    return new Promise((_,reject)=>{cancel=reject});
  };
  g.send('host',buy(0));
  const write=g.pump();
  g.send('host',buy(1));
  assert.equal(signal.aborted,false);
  g.good-=5200;g.lastReply-=5200;
  cancel(Error('lost response'));
  await write;
  assert.equal(g.failures,1);
  await g.pump();
  assert.equal(g.tab,tab);
  assert.deepEqual(sends[1],sends[0]);
  await g.pump();
  assert.deepEqual(sends.map(s=>s.msgs[0].data[1].cmd.i),[0,0,1]);
  assert.notEqual(sends[0].msgs[0].uid,sends[2].msgs[0].uid);

  // A truly suspended tab must not send a stale purchase into another phase.
  const stale=link();
  stale.send('host',buy(3));
  stale.good-=14000;stale.lastReply-=14000;
  await stale.pump();
  assert.notEqual(stale.tab,tab);
  assert.equal(sends.at(-1).op,'join');
  assert.deepEqual(sends.at(-1).msgs,[]);
}finally{globalThis.fetch=oldFetch}

// The private view can get ahead of the host. Simulate a stale balance to
// force a rejection alongside another successful purchase in one batch.
const {host,peers:[guest],teardown,errors}=classroom(['연습1','연습2']);
try{
  const q=[],send=guest.room.send;
  const drain=()=>host.batch(()=>{for(const args of q.splice(0))send(...args)});
  guest.room.relay={};
  guest.room.send=(key,d)=>{q.push([key,d]);return true};
  const click=i=>guest.command({type:'buy',i});
  const roll=()=>guest.command({type:'roll'});
  host.match=create(['연습1','연습2'],568,false,false);
  host.setClock(60);
  const p=host.match.players[0];p.gold=6;
  host.sync();
  p.gold=3;
  click(0);click(0);click(1);
  assert.equal(q.length,2);
  assert.equal(guest.shopPending.size,2);
  assert.equal(guest.match.players[guest.me].gold,6);
  assert.equal(guest.view.players[guest.me].gold,0);
  drain();
  assert.equal(guest.view,guest.match);
  assert.equal(guest.view.players[guest.me].gold,0);
  assert.equal(guest.view.players[guest.me].shop[1],p.shop[1]);
  assert.equal(guest.shopPending.size,0);
  assert.match(errors.pop(),/3골드/);
  assert.equal(p.gold,0);
  assert.equal(p.shop[0],null);
  assert.notEqual(p.shop[1],null);
  p.gold=8;host.sync();
  click(1);roll();roll();
  assert.equal(q.length,2);
  drain();
  assert.equal(guest.shopPending.size,0);
  assert.equal(p.gold,3);
  assert(p.shop.every(Number.isInteger));
  assert.deepEqual(errors,[]);
  // The host fills the bench after the last visible snapshot. Reject
  // both this buy and the roll that depended on its now-empty slot.
  p.bench.fill({id:18,star:3});
  click(2);roll();drain();
  assert.equal(errors.length,2);
  assert.equal(p.gold,3);
  assert.equal(guest.shopPending.size,0);
  guest.room.send=()=>false;
  click(2);
  assert.equal(guest.shopPending.size,0);
}finally{teardown()}
console.log('Preempt reads, retry writes, preserve queued clicks, reject stale and failed orders OK');
