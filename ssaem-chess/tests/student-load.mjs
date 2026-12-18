// Transport and renderer regressions for a full classroom. No live room or GPU.
import assert from 'node:assert/strict';
import {classroom} from './classroom.js';
import {create} from '../game.js';
import {Relay} from '../relay.js';
import {Live3D} from '../live3d.js';

const names=Array.from({length:15},(_,i)=>'학생'+(i+1));
const {host,peers,teardown}=classroom(names);
try{
  host.match=create(names,314159,false,false);
  host.setClock(50);
  const p=host.match.players[0];
  p.gold=50;
  p.board[4]={id:p.shop[0],star:1};
  p.bench[0]={id:p.shop[0],star:1};
  host.sync();
  const send=host.room.send,recipients=[];
  host.room.send=(to,msg)=>{recipients.push(to);return send(to,msg)};
  for(const peer of peers)peer.command({type:'lock',i:1});
  assert.deepEqual(recipients,host.members.map(m=>m.key));
  for(const peer of peers){
    assert(peer.match.players[peer.me].locks[1]);
    assert.equal(peer.match.players.filter(row=>row.shop).length,1);
  }
  recipients.length=0;
  peers[0].command({type:'buy',i:0}); // a merge on the board IS public
  assert.equal(recipients.length,names.length);
  for(const peer of peers)assert.equal(peer.match.players[0].board[4].star,2);
}finally{teardown()}

const noop=()=>{};
const id='1'.repeat(32),tab='2'.repeat(32),rid='3'.repeat(32);
const room=()=>({onOpen:noop,onData:noop,_status:noop});
const relay=host=>Object.assign(Object.create(Relay.prototype),{
  host,tab,rid,after:0,good:performance.now(),lastReply:Date.now(),failures:0,
  links:new Map(),flight:[],out:[],schedule:noop,room:room()
});
const tx=relay(true),rx=relay(false);
let seq=0,accepts=[],rejoins=0,wire;
rx.room.onData=(_,packet)=>accepts.push(packet);
rx.room.onOpen=()=>rejoins++;
const join=(version,sparse)=>tx.read({from:id,seq:++seq,data:[tab,{op:'join',compact:version,sparse}]});
const post=async(op,msgs)=>{
  wire=structuredClone(msgs);
  return {ok:true,msgs:[]};
};
const deliver=()=>{for(const {data} of wire)rx.read({seq:++seq,from:'host',data})};
const g=create(names,1234,false,false);
const queue=(n,fx=null,total)=>{
  g.players[n%names.length].gold=n;
  tx.send(id,{op:'state',epoch:1,me:0,members:names,g,fx,total,elapsed:n});
};
join(1);
tx.post=post;
queue(1);await tx.pump();deliver();
assert.equal(wire[0].data[1].op,'state');
const full=JSON.stringify(wire).length;
// Drop superseded public frames, keep each purchase confirmation. Retry
// the exact flight before a later queued update uses its revision.
queue(2);queue(3);queue(4,{key:'buy'});queue(5);queue(6);
tx.post=async(op,msgs)=>{await post(op,msgs);throw Error('offline')};
await tx.pump();
const failed=wire;
assert.equal(failed.length,2);
assert(failed.every(m=>m.data[1].op==='delta'&&JSON.stringify(m).length<full));
tx.post=post;
queue(7);await tx.pump();
assert.deepEqual(wire,failed);
deliver();await tx.pump();deliver();
assert.deepEqual(accepts.map(p=>p.elapsed),[1,4,6,7]);
assert.equal(accepts[1].fx.key,'buy');
assert.deepEqual(JSON.parse(JSON.stringify(accepts.at(-1).g)),JSON.parse(JSON.stringify(g)));
queue(8);await tx.pump(); // simulate a lost reply
queue(9);await tx.pump();deliver();
queue(10);await tx.pump();deliver();
assert.equal(rejoins,1);
assert.equal(accepts.at(-1).elapsed,7);
join(1);queue(11);await tx.pump();deliver();
assert.equal(accepts.at(-1).elapsed,11);
assert.equal(wire[0].data[1].op,'state');
for(const phase of ['battle','result','carousel']){
  g.phase=phase;queue(12);await tx.pump();deliver();
  assert.equal(wire[0].data[1].op,'state');
}
g.draft={turn:3,goal:4};g.carousel=[{id:1,takenBy:5}];
queue(13);await tx.pump();deliver();
assert.equal(wire[0].data[1].op,'delta');
assert.deepEqual(accepts.at(-1).g.draft,g.draft);
assert.deepEqual(accepts.at(-1).g.carousel,g.carousel);
join(undefined);
for(const n of [14,15]){
  queue(n);await tx.pump();deliver();
  assert.equal(wire[0].data[1].op,'state');
  assert(!wire[0].data[1].rev);
}

// A new picker changes the deadline without replacing the prizes. If a
// field disappears, don't keep its previous value in a patch or mutate
// the old snapshot still used by the current frame.
join(1,1);
g.players[0].tactic={plan:'cover',lane:0};
queue(16,null,32);await tx.pump();deliver();
const previous=accepts.at(-1);
g.draft.turn++;g.draft.goal=-1;
delete g.players[0].tactic;
queue(17,null,43);await tx.pump();deliver();
const patch=wire[0].data[1],updated=accepts.at(-1);
assert.equal(patch.op,'delta');
assert.equal(patch.sparse,1);
assert(!('carousel' in patch));
assert.equal(updated.total,43);
assert.deepEqual(updated.g.draft,g.draft);
assert.deepEqual(updated.g.carousel,g.carousel);
assert(!('tactic' in updated.g.players[0]));
assert.equal(previous.total,32);
assert.equal(previous.g.players[0].tactic.plan,'cover');
g.carousel[0].takenBy=7;
queue(18,null,43);await tx.pump();deliver();
assert.equal(accepts.at(-1).g.carousel[0].takenBy,7);
assert.equal(updated.g.carousel[0].takenBy,5);

// A cold frame or a single spike doesn't disable 3D. Three consecutive
// slow full-board estimates do, with no restart across phase resets.
globalThis.location={search:''};
const live=new Live3D();
let closed=0,stopped=0;
live.allowWorker=true;
live.configure(true,false,true);
live.mode='worker';live.worker={postMessage:noop,terminate(){stopped++}};
const units=names.map((_,id)=>({id,key:id,star:1,high:170,foe:false,dead:-1,
  impact:-1,victory:-1,u:{}}));
let t=0;
function frame(ms){
  live.render(units,{},t+=.25,false,false,1);
  const req=live.busy;
  assert(req.size*req.size*req.cols*req.rows<=420000);
  req.sent=performance.now()-ms;
  live.receive({close(){closed++}},units.map(()=>({left:0,top:1,span:1})));
}
for(const ms of [450,220,15,210,210])frame(ms);
assert.equal(live.mode,'worker');
frame(210);
assert.equal(live.mode,'fallback');
assert.equal(stopped,1);assert.equal(closed,6);
live.clear();
assert.equal(live.mode,'fallback');
live.configure(false,false,false);
assert.equal(live.mode,'waiting');
console.log('Student privacy, mergers, coalescing, recovery, legacy tabs and adaptive 3D OK');
