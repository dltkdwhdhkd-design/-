import assert from 'node:assert/strict';
import {classroom} from './classroom.js';

const room=()=>classroom(['가','나','다','라','마','바','사','아']);
for(const phase of ['carousel','prep','battle','result']){
  const {host,peers,teardown}=room();
  try{
    host.start();
    const g=host.match,epoch=host.epoch;
    if(phase!=='carousel'){host.anchor-=1000;host.advance()}
    if(['battle','result'].includes(phase))host.begin();
    if(phase==='result'){host.anchor-=1000;host.advance()}
    assert.equal(g.phase,phase);
    for(const cmd of ['match','round']){
      assert.equal(peers[0].conclude(cmd,epoch,1),false);
      host.incoming(host.members[0].key,{op:'act',epoch,round:1,phase,cmd:{type:cmd}});
      assert.equal(g.phase,phase);
    }
    assert.equal(host.conclude('round',epoch,0),false);
    const before=g.players.map(p=>[p.wins,p.hp,p.gold]);
    assert(host.conclude('match',epoch,1));
    assert.equal(host.conclude('match',epoch,1),false);
    assert.deepEqual(g.players.map(p=>[p.wins,p.hp,p.gold]),before);
    assert.deepEqual(g.players.map(p=>p.rank).sort(),[1,2,3,4,5,6,7,8]);
    for(const s of peers){
      assert.equal(s.match.phase,'end');
      assert.equal(s.match.endReason,'host');
      assert.equal(s.match.winner,g.winner);
      assert.deepEqual(s.match.players.map(p=>p.rank),g.players.map(p=>p.rank));
    }
    host.start();
    assert.equal(host.conclude('match',epoch,1),false);
    assert.equal(host.match.phase,'carousel');
    assert(peers.every(s=>s.match.phase==='carousel'&&s.epoch===epoch+1));
  }finally{teardown()}
}
// Restore a guest in the 21st round, then finish by the host's decision.
// Refresh HP only for this fixture, keeping the round transitions automatic.
{
  const {host,peers,teardown}=classroom(Array.from({length:16},(_,i)=>'학생'+i));
  try{
    host.start();
    const g=host.match,epoch=host.epoch;
    for(let round=1;round<=25;round++){
      assert.equal(g.round,round);
      assert(peers.every(s=>s.match.startHp===g.startHp));
      g.players.forEach(p=>{p.hp=g.startHp});
      if(g.phase==='carousel'&&round%2===0){host.anchor-=1000;host.advance()}
      if(g.phase==='prep'&&round%3===0)host.begin();
      if(round===21){
        const c=peers[15];
        host.room.onClose(host.members[15].key);
        assert.equal(g.players[15].bot,true);
        c.room.onOpen('host');
        assert.equal(c.me,15);
        assert.equal(c.match.round,21);
        assert.equal(g.players[15].bot,false);
        assert.equal(c.conclude('match',epoch,21),false);
      }
      assert(host.conclude('round',epoch,round));
      assert.equal(g.phase,'result');
      assert.equal(g.quickRound,round);
      assert(peers.every(s=>s.match.phase==='result'&&s.match.round===round));
      const wins=g.players.map(p=>p.wins);
      host.anchor-=1000;host.advance();
      assert.deepEqual(g.players.map(p=>p.wins),wins);
      assert(!host.conclude('round',epoch,round));
    }
    assert.equal(g.round,26);
    assert(host.conclude('match',epoch,26));
    assert.equal(g.phase,'end');
    assert.equal(g.endReason,'host');
    assert(peers.every(s=>s.match.winner===g.winner&&s.match.endReason==='host'));
    assert.equal(new Set(g.players.map(p=>p.rank)).size,16);
  }finally{teardown()}
}
console.log('8·16인 방장 권한, 21라운드 재접속, 26라운드 직접 종료와 순위 일치 검증 완료');
