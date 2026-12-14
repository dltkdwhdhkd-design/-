import assert from 'node:assert/strict';
import {Session} from '../session.js';
import {Relay} from '../relay.js';

// The join request can be queued before the first authoritative lobby reply.
{
  const s=new Session('guest',()=>{},()=>{});
  clearInterval(s.tick);
  const sent=[];
  s.status='retry';
  s.room={send:(to,msg)=>{sent.push([to,msg]);return true},destroy(){}};
  s.sit(15);
  assert.equal(s.requestedSeat,15);
  assert.deepEqual(sent,[['host',{op:'sit',seat:15}]]);
  s.destroy();
}

// A host returning from a stalled browser drains 24 messages per response.
// The rest of the class can have valid heartbeats in a later batch.
const token=i=>(i+1).toString(16).padStart(32,'0');
const ids=Array.from({length:16},(_,i)=>token(i));
const packet=(n,i,body)=>({seq:n+1,from:ids[i],data:[token(i+80),body]});
const commands=Array.from({length:24},(_,i)=>packet(i,Math.floor(i/3),{op:'act'}));
const heartbeats=ids.map((_,i)=>packet(i+24,i,null));
const dropped=[],seen=[];
const rx=Object.assign(Object.create(Relay.prototype),{
  host:true,after:0,rid:token(60),good:performance.now()-22000,lastReply:Date.now()-22000,
  room:{onClose:k=>dropped.push(k),onData:(k,msg)=>seen.push(msg),_status(){}},
  links:new Map(ids.map((id,i)=>[id,{tab:token(i+80),last:performance.now()-22000}])),
  out:[],flight:[],schedule(){}
});
const batches=[commands,heartbeats,[]];
rx.post=async()=>({ok:true,msgs:batches.shift()});
await rx.pump();await rx.pump();
assert.equal(seen.length,24);
assert.deepEqual(dropped,[]);
assert.equal(rx.links.size,16);
rx.read(packet(40,15,{op:'act'}));
assert.equal(seen.length,25);
// Expiration still applies to a legitimately disconnected player.
rx.links.get(ids[2]).last-=23000;
await rx.pump();
assert.deepEqual(dropped,[ids[2]]);
console.log('16번 좌석 입장 중 선택, 전송 대기 중인 연결 확인, 실제 연결 만료 검증 완료');
