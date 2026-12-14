import assert from 'node:assert/strict';
import {classroom} from './classroom.js';

const chairs=s=>s.members.map(({name,seat})=>[name,seat]).sort((a,b)=>a[1]-b[1]);
const mine=s=>s.members[s.me]?.seat;
function check(host,...clients){
  assert.equal(host.me,-1);
  const occupied=chairs(host);
  assert.equal(new Set(occupied.map(([,seat])=>seat)).size,occupied.length);
  for(const [name,seat] of occupied){
    assert.notEqual(name,'선생님');
    assert(Number.isInteger(seat)&&seat>=0&&seat<16);
  }
  for(const s of clients){
    assert.deepEqual(chairs(s),occupied);
    assert(s.members.every(m=>!('key' in m)));
    assert(Number.isInteger(mine(s)));
  }
}

// No player can be created from the host. One student needs AI opponents.
{
  const {host,add,teardown}=classroom([],true);
  try{
    assert.equal(host.members.length,0);
    host.start();
    assert.equal(host.match,null);
    const a=add('하늘');
    check(host,a);
    assert.equal(mine(a),0);
    host.fill=false;
    host.start();
    assert.equal(host.match,null);
    host.fill=true;
    host.start();
    check(host,a);
    assert.equal(host.match.players.length,8);
    assert.deepEqual(host.match.players.filter(p=>!p.bot).map(p=>p.name),['하늘']);
    assert.equal(a.me,0);
    assert.equal(host.match.draft.order.length,8);
    const before=structuredClone(host.match);
    host.command({type:'pick',i:0});
    assert.deepEqual(host.match,before);
    host.anchor-=300;host.advance();
    host.command({type:'lock',i:0});
    assert.equal(host.match.players[0].locks[0],false);
    a.command({type:'lock',i:0});
    assert.equal(host.match.players[0].locks[0],true);
  }finally{teardown()}
}

// A student can move to any empty chair. Simulate two clients choosing the
// same empty chair on stale screens. The host alone resolves the collision.
{
  const {host,peers:[a,b],add,leaves,errors,teardown}=classroom(['해','달']);
  try{
    check(host,a,b);
    const keyA=host.members[0].key;
    const keyB=host.members[1].key;
    for(const seat of [-1,16,1.5,'3',null,{},undefined]){
      host.room.onData(keyA,{op:'sit',seat});
      assert.deepEqual(chairs(host),[['해',0],['달',1]]);
    }
    host.sit(7);
    assert.deepEqual(chairs(host),[['해',0],['달',1]]);
    a.sit(7);
    host.room.onData(keyB,{op:'sit',seat:7});
    check(host,a,b);
    assert.equal(errors.length,1);
    assert.equal(mine(a),7);
    assert.equal(mine(b),1);
    b.sit(0);
    assert.equal(mine(b),0);
    assert.equal(mine(a),7);

    host.room.onClose(keyA);
    check(host,b);
    assert.deepEqual(chairs(host),[['달',0]]);
    a.room.onOpen('host');
    check(host,a,b);
    assert.equal(mine(a),7);
    host.room.onClose(keyA);
    const c=add('별');
    c.sit(7);
    a.room.onOpen('host');
    check(host,a,b,c);
    assert.equal(mine(c),7);
    assert.equal(mine(a),1);
    assert.equal(mine(b),0);

    host.start();
    check(host,a,b,c);
    const g=host.match;
    assert.deepEqual(g.players.map(p=>p.name),['달','해','별']);
    assert.deepEqual([a.me,b.me,c.me],[1,0,2]);
    assert.deepEqual(g.draft.order.slice().sort(),[0,1,2]);
    host.room.onData(keyB,{op:'sit',seat:4});
    assert.equal(mine(b),0);
    assert.equal(host.members[b.me].seat,0);
    add('늦은손님');
    assert.equal(leaves.length,1);
    assert.equal(host.members.length,3);
    host.anchor-=300;host.advance();
    b.command({type:'lock',i:1});
    assert.deepEqual(g.players.map(p=>p.locks[1]),[true,false,false]);

    host.room.onClose(keyB);
    assert.equal(g.players[0].bot,true);
    assert.equal(host.members[0].active,false);
    b.room.onOpen('host');
    check(host,a,b,c);
    assert.equal(g.players[0].bot,false);
    assert.equal(mine(b),0);
    assert.equal(b.match.players[0].locks[1],true);
    host.room.onClose(keyB);
    host.start();
    check(host,a,c);
    assert.deepEqual(host.match.players.map(p=>p.name),['해','별']);
    assert.deepEqual([a.me,c.me],[0,1]);
    assert.deepEqual([mine(a),mine(c)],[1,7]);
    assert.equal(a.epoch,2);
  }finally{teardown()}
}

// A disconnection during a round leaves the seat and its progress intact,
// even when no student has an active connection at settlement time.
{
  const {host,peers:[a,b],teardown}=classroom(['가람','다온']);
  try{
    host.start();
    host.anchor-=300;host.advance();
    host.begin();
    for(const {key} of host.members)host.room.onClose(key);
    assert(host.match.players.every(p=>p.bot));
    host.anchor-=300;host.advance();
    assert.equal(host.match.phase,'result');
    b.room.onOpen('host');
    a.room.onOpen('host');
    check(host,a,b);
    assert.equal(b.me,1);
    assert.equal(a.me,0);
    assert(host.match.players.every(p=>!p.bot));
    assert.equal(a.match.round,1);
    assert.equal(b.match.phase,'result');
  }finally{teardown()}
}

// All eight chairs belong to students, including index zero. A ninth guest
// is rejected and a vacated chair becomes usable again immediately.
{
  const names=Array.from({length:16},(_,i)=>'학생'+(i+1));
  const {host,peers,add,leaves,teardown}=classroom(names);
  try{
    check(host,...peers);
    assert.deepEqual(peers.map(mine),names.map((_,i)=>i));
    add('초과');
    assert.equal(leaves.length,1);
    assert.equal(host.members.length,16);
    host.room.onClose(host.members[0].key);
    assert.equal(host.members.length,15);
    const other=add('신입');
    assert.equal(mine(other),0);
    check(host,other,...peers.slice(1,16));
    host.start();
    assert.equal(host.match.players.length,16);
    assert.equal(host.match.players[0].name,'신입');
    assert(host.match.players.every(p=>!p.bot));
    assert.equal(other.me,0);
  }finally{teardown()}
}
console.log('방장 관전 전용, 16개 좌석 배정·이동·충돌 처리, 첫 좌석 조작, 접속 복구와 재경기 통과');

// A closed room cannot leave a seated student waiting for the host to start.
{
  const {peers,leaves,teardown}=classroom(['여름']);
  try{
    const student=peers[0];
    assert.equal(student.me,0);
    student.room.failure='closed';
    student.room.onStatus('error','방장이 방을 닫았습니다.');
    assert.deepEqual(leaves,['방장이 방을 닫았습니다.']);
  }finally{teardown()}
}
