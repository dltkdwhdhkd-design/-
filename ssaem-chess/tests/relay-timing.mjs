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

// A phone can sleep after sending its join, before receiving the first state.
// The host expires the link after 19 s. An old reply must not mark it online.
for(const confirmed of [undefined,false]){ // first join / returning student
  for(const inFlight of [false,true]){
    const oldTab=token(101),received=[],ops=[],now=performance.now();
    const guest=Object.assign(Object.create(Relay.prototype),{
      host:false,rid:token(60),tab:oldTab,confirmed,after:0,failures:0,
      good:now,started:now,pulse:now,lastReply:Date.now()-(inFlight?0:23000),
      out:[],flight:[],links:new Map([['host',{tab:oldTab}]]),schedule(){},
      room:{_status(){},onOpen:key=>guest.send(key,{op:'join',seat:15}),
        onData:(_,msg)=>received.push(msg.seat)},
      async post(op){
        ops.push(op);
        if(op==='join')return {ok:true,rid:this.rid,cursor:1,msgs:[]};
        const stale=this.tab===oldTab;
        if(inFlight&&stale){this.good-=23000;this.lastReply-=23000}
        return {ok:true,msgs:[{seq:stale?1:2,from:'host',
          data:[this.tab,{op:'state',seat:stale?0:15}]}]};
      }
    });
    await guest.pump();
    if(inFlight)await guest.pump();
    assert.deepEqual(received,[]);
    assert.ok(!guest.confirmed);
    assert.notEqual(guest.tab,oldTab);
    assert.equal(ops.at(-1),'join');
    assert.deepEqual(guest.out[0].data,[guest.tab,{op:'join',seat:15}]);
    await guest.pump();
    assert.equal(guest.confirmed,true);
    assert.deepEqual(received,[15]);
  }
}
console.log('최초 입장과 재접속 중 절전 복귀, 지연된 응답 무시 및 16번 자리 복구 검증 완료');

// Late packets can update a player's state without rewinding everybody else's
// battle, draft animation or preparation clock. A restored host may rebase it.
{
  const s=new Session('guest',()=>{},()=>{});
  clearInterval(s.tick);
  const send=(phase,elapsed,timeline=1,epoch=1,round=1)=>s.receive({
    op:'state',me:0,members:[{seat:15}],epoch,timeline,rate:1,total:60,elapsed,
    g:{phase,round,players:[{bot:elapsed===.5}]}
  });
  for(const phase of ['carousel','prep','battle']){
    send(phase,0);
    assert.ok(s.elapsed()<1);
    s.anchor-=2;
    send(phase,.5);
    assert.ok(s.elapsed()>=2);
    assert.equal(s.match.players[0].bot,true);
    send(phase,6);
    assert.ok(s.elapsed()>=6);
  }
  send('battle',1,2);
  assert.ok(s.elapsed()<2);
  send('battle',0,2,1,2);
  assert.ok(s.elapsed()<1);
  s.anchor-=2;
  send('battle',0,2,2,2);
  assert.ok(s.elapsed()<1);
  s.destroy();
}

// Separate monotonic clock origins, arbitrary waiting in the mailbox, and
// a new host timeline. Only the prep display may consume transit time.
{
  const tab=token(90),got=[];
  const guest=Object.assign(Object.create(Relay.prototype),{
    tab,after:0,links:new Map([['host',{tab}]]),
    room:{_status(){},onData:(_,d)=>got.push(d.elapsed)}
  });
  let seq=0;
  const send=(phase,origin,down,up,timeline=1)=>{
    const stamp=Math.round(performance.now())+origin-down;
    const state={op:'state',timeline,g:{phase},elapsed:12};
    guest.read({from:'host',seq:++seq,data:[tab,state,stamp,origin+up]});
  };
  send('carousel',90000,300,300);
  send('prep',90000,850,300);
  send('prep',-80000,400,400,2);
  send('battle',-80000,400,400,2);
  assert.equal(got[0],12);
  assert(Math.abs(got[1]-12.85)<.05);
  assert(Math.abs(got[2]-12.4)<.05);
  assert.equal(got[3],12);
}

// A transient timeout keeps the same tab, input ID, and retry queue. Only
// genuine seat recovery reports a reconnect, even after multiple failures.
{
  const tab=token(95),state=[],now=performance.now();
  const r=Object.assign(Object.create(Relay.prototype),{
    tab,after:0,links:new Map([['host',{tab}]]),confirmed:true,
    rid:token(97),out:[],flight:[],failures:0,good:now-3000,pulse:now,
    lastReply:Date.now()-3000,schedule(ms){this.delay=ms},
    room:{_status:(k)=>state.push(k),onOpen(){}},
    async post(){throw Error('unavailable')}
  });
  r.send('host',{op:'act',receipt:2,cmd:{type:'move',from:28,to:4}});
  await r.pump();
  const uid=r.flight[0].uid;
  assert.deepEqual(state,[]);
  assert(r.delay<200);
  await r.pump();
  assert.deepEqual(state,['slow']);
  assert.equal(r.tab,tab);
  r.post=async(op,msgs)=>{
    assert.equal(msgs[0].uid,uid);
    return {ok:true,msgs:[]};
  };
  await r.pump();
  assert.deepEqual(state,['slow','online']);
  assert.equal(r.failures,0);
  assert.equal(r.flight.length,0);
  r.lastReply-=13000;
  r.post=async op=>({ok:true,rid:r.rid,msgs:[]});
  await r.pump();
  assert.equal(state.at(-1),'disconnected');
  assert.notEqual(r.tab,tab);
}
