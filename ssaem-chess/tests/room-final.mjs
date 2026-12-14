// Host/rematch and transport lifecycle checks, independent of public signaling.
import assert from 'node:assert/strict';
import {Session} from '../session.js';
import {classroom} from './classroom.js';
import {Room} from '../net.js';
import {create} from '../game.js';
import {fight} from '../battle.js';

const nop=()=>{};
{
  const {host,peers:[first,guest],errors:notices,teardown}=classroom(['참가자0','참가자1']);
  const key=host.members[1].key;
  try{
    host.start();
    const old=host.match;
    host.anchor-=1000;host.advance();
    old.round=21;old.pve=false;
    for(const p of old.players){p.board.fill(null);p.bench.fill(null);p.hp=1}
    old.players[0].board[3]={id:1,star:1};
    host.begin();
    host.anchor-=1000;host.advance();
    assert.equal(old.phase,'end');assert.equal(old.endReason,'elimination');assert.equal(old.winner,0);
    assert.equal(guest.match.winner,old.winner);
    assert.equal(guest.epoch,1);
    host.members[1].active=false;
    old.players[1].bot=true;
    host.start();
    assert.equal(notices.length,1);
    assert.equal(host.epoch,1);
    assert.equal(host.members.length,2,'failed rematch must preserve absent seats');
    assert.equal(host.match,old);
    guest.room.onOpen('host');
    assert.equal(host.members[1].active,true);
    assert.equal(old.players[1].bot,false);
    host.start();
    assert.equal(guest.epoch,2);
    assert.equal(guest.match.phase,'carousel');
    assert.equal(guest.match.players[guest.me].name,'참가자1');
    assert.equal(first.match.players[first.me].name,'참가자0');
    host.anchor-=1000;host.advance();
    const p=host.match.players[1],packet={op:'act',round:1,epoch:2,phase:'prep',cmd:{type:'lock',i:1}};
    for(const stale of [{epoch:1},{round:2},{phase:'carousel'},{phase:undefined}]){
      host.incoming(key,{...packet,...stale});
      assert.equal(p.locks[1],false);
    }
    host.incoming(key,packet);
    assert.equal(guest.match.players[1].locks[1],true);
  }finally{teardown()}
}
// A host may switch from the first to a later fight during playback.
for(const later of [false,true]){
  const s=new Session('host',nop,nop);
  try{
    const g=s.match=create(['관전자','참가자'],735,true,false);
    g.round=g.pairRound=4;
    g.pve=false;
    g.pairs=[{a:2,b:3,seed:484},{a:1,b:4,seed:515}];
    if(later)g.pairs.reverse();
    g.players.forEach((p,i)=>{
      if(i===0||i>4){p.hp=0;p.rank=8-i;return}
      p.botRound=4;
      p.board[3]={id:i===1?3:i===4?8:5,star:i===1?3:1};
    });
    s.begin();
    const times=g.pairs.map(m=>fight(g.players[m.a],g.players[m.b],m.seed).duration);
    assert(times[later?1:0]>times[later?0:1]);
    assert.equal(s.total,Math.max(...times)+.15,'any spectated fight must finish');
    s.elapsed=()=>Math.min(...times)+.25;s.advance();
    assert.equal(g.phase,'battle');
  }finally{s.destroy()}
}
{
  // Simulate both an explicit pagehide and a transport outage during an
  // otherwise non-dismissible carousel. Neither may strand the guest.
  const events=new EventTarget();
  globalThis.addEventListener=events.addEventListener.bind(events);
  globalThis.removeEventListener=events.removeEventListener.bind(events);
  globalThis.document=new EventTarget();
  const leaves=[];
  const guest=new Session('guest',(kind,msg)=>{if(kind==='leave')leaves.push(msg)},nop);
  try{
    const orig=Room.prototype.join;
    Room.prototype.join=nop;
    guest.connect('참가자','2395');
    Room.prototype.join=orig;
    guest.match=create(['학생1','학생2'],917,false,true);
    const client=guest.room;
    const host=new Room();
    host.hosting=true;
    const g=client._link(),h=host._link();
    client._write=()=>true;
    host._write=(link,m)=>client._read(g,m);
    client._bind(g,'host');
    host._bind(h,'1'.repeat(32));
    client.clock=setInterval(nop,10000);
    client._write=(link,m)=>{if(m[0]==='ping')client._read(g,['pong']);return true};
    g.last-=60000;
    client.wake();
    assert.equal(client.links.get('host'),g);
    assert.equal(leaves.length,0);
    host.pageLeave();
    assert.equal(client.done,true);
    assert.equal(leaves.length,1);
    assert.match(leaves[0],/방장/);
    const drop=new Room({onStatus:client.onStatus});
    drop._signal=nop;
    const link=drop._link();drop._bind(link,'host');
    drop._read(link,['bye']);
    assert(!drop.done);
    drop._tick();
    assert.equal(leaves.length,1);
    const restored=drop._link();drop._bind(restored,'host');
    assert.equal(drop.lostAt,null);
    drop._drop(restored);drop.lostAt-=46000;
    drop._tick();
    assert.equal(drop.done,true);
    assert.equal(leaves.length,2);
    assert.match(leaves[1],/다시 연결/);
  }finally{guest.destroy()}
}
console.log('방장 종료, 탭 복귀, 재접속, 재경기, 관전 시계, 이전 경기 명령 차단 통과');
