import assert from 'node:assert/strict';
import {mock} from 'node:test';
import {classroom} from './classroom.js';
import {owner} from '../orbit.js';

const pick=i=>({type:'pick',i});
function turn(test){
  const {host,peers,teardown,errors}=classroom(['가람','나래','다솔']);
  try{
    host.start();
    const g=host.match,i=owner(g),guest=peers[i];
    test({host,g,i,guest,errors});
  }finally{teardown()}
}

mock.timers.enable({apis:['setTimeout']});
try{
  // False means the transport is not ready. True may still mean the
  // mailbox accepted a request that the host has not seen.
  for(const queued of [false,true])turn(({host,g,i,guest,errors})=>{
    const send=guest.room.send,requests=[];
    guest.room.send=(key,msg)=>{
      requests.push(structuredClone(msg));
      return requests.length===1?queued:send(key,msg);
    };
    guest.command(pick(0));
    guest.command(pick(1));
    guest.command({type:'walk',x:.2,y:.3});
    assert.equal(g.draft.goal,-1);
    assert.equal(requests.length,1);
    mock.timers.tick(1000);
    assert.equal(requests.length,2);
    assert.deepEqual(requests[1],requests[0]);
    assert.equal(g.draft.goal,0);
    assert.equal(guest.match.draft.goal,0);
    assert(!guest.pendingChoice);
    host.anchor-=g.draft.arrive+.1;
    host.advance();
    assert.equal(g.players[i].pick,0);
    assert.equal(g.players[i].board.filter(Boolean).length,1);
    mock.timers.tick(3000);
    assert.equal(requests.length,2);
    assert.deepEqual(errors,[]);
  });

  // The host may have started the route before the first reply vanished.
  turn(({host,g,i,guest,errors})=>{
    const send=host.room.send;
    let dropped=false;
    host.room.send=(key,msg)=>{
      if(!dropped&&msg.me===i){dropped=true;return true}
      return send(key,msg);
    };
    guest.command(pick(3));
    const snapshot=structuredClone(g);
    assert.equal(g.draft.goal,3);
    assert.equal(guest.match.draft.goal,-1);
    mock.timers.tick(1000);
    assert.deepEqual(g,snapshot);
    assert.equal(guest.match.draft.goal,3);
    assert(!guest.pendingChoice);
    assert.deepEqual(errors,[]);
  });

  turn(({host,g,i,guest})=>{
    const send=guest.room.send;
    let deliver;
    guest.room.send=(key,msg)=>{deliver=()=>send(key,msg);return true};
    host.anchor-=9.85;
    guest.command(pick(6));
    host.anchor-=.55;
    host.advance();
    assert.equal(g.draft.goal,-1);
    deliver();
    assert.equal(g.draft.goal,6);
    assert(!g.draft.auto);
    host.anchor-=1.5;
    host.advance();
    assert.equal(g.players[i].pick,6);
  });

  // Timeouts are still authoritative. A lost pick cannot follow the
  // next player, or get replayed in a new game.
  for(const restart of [false,true])turn(({host,g,guest})=>{
    let sends=0;
    guest.room.send=()=>{sends++;return true};
    guest.command(pick(4));
    if(restart)host.start();
    else{
      host.anchor-=11;
      host.advance();
      assert(g.draft.auto);
    }
    assert(!guest.pendingChoice);
    mock.timers.tick(3000);
    assert.equal(sends,1);
  });
}finally{mock.timers.reset()}
console.log('참가자 선택 전송 실패, 응답 유실, 중복 입력, 마감 직전 선택과 재경기 검증 완료');
