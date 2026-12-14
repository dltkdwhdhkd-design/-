import assert from 'node:assert/strict';
import {classroom} from './classroom.js';
import {MAX_ROUND} from '../game.js';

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
{
  const {host,peers,teardown}=room();
  try{
    host.start();
    const g=host.match,epoch=host.epoch;
    for(let i=1;i<=MAX_ROUND;i++){
      assert.equal(g.round,i);
      // Even a drawn match with no eliminations must end by R20.
      g.players.forEach(p=>p.hp=60);
      if(i%2===0&&g.phase==='carousel'){host.anchor-=1000;host.advance()}
      if(i%3===0)host.begin();
      assert(host.conclude('round',epoch,i));
      assert.equal(g.quickRound,i);
      for(const s of peers)assert.equal(s.match.phase,g.phase);
      if(i<MAX_ROUND){
        assert.equal(g.phase,'result');
        const settled=g.players.map(p=>p.wins);
        host.anchor-=1000;host.advance();
        assert.deepEqual(g.players.map(p=>p.wins),settled);
        assert(!host.conclude('round',epoch,i));
      }
    }
    assert.equal(g.phase,'end');assert.equal(g.endReason,'limit');
    assert(peers.every(s=>s.match.winner===g.winner&&s.match.endReason==='limit'));
  }finally{teardown()}
}
console.log('8인 종료 권한, 단계별 즉시 종료, 재경기, 20라운드 정산 검증 완료');
