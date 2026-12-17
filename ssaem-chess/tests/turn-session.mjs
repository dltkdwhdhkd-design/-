// Local protocol regression. Each guest receives a separately encoded wire
// packet, just like a remote classroom participant, without a live network.
import assert from 'node:assert/strict';
import {classroom} from './classroom.js';
import {combineResult,itemById} from '../battle.js';
import {Room} from '../net.js';
import {CAROUSEL_TIME, create} from '../game.js';
import {ring} from '../orbit.js';

const bits=p=>[...p.items,...p.board.concat(p.bench).flatMap(u=>[u?.item,u?.item2,u?.item3].filter(Boolean))].sort();
const owner=g=>g.draft.order[g.draft.turn];
const pick=i=>({type:'pick',i});
const people=Array.from({length:8},(_,i)=>'학생'+i);
assert.equal(CAROUSEL_TIME,10);
assert.ok(new Set(Array.from({length:10},(_,seed)=>create(people,seed,false,true).draft.order.join())).size>1);

function table(n){
  const {host,peers,teardown}=classroom(people.slice(0,n));
  host.start();
  const members=host.members;
  function wait(seconds){host.anchor-=seconds;host.advance()}
  function check(){
    const g=host.match;
    for(const [i,p] of peers.entries()){
      if(!members[i].active)continue;
      assert.equal(p.me,i);
      assert.equal(p.epoch,host.epoch);
      assert.equal(p.match.phase,g.phase);
      assert.equal(p.match.round,g.round);
      assert.deepEqual(p.match.carousel,g.carousel);
      if(g.phase==='carousel'){
        for(const key of ['order','turn','start','until','goal','taken','at','arrive','toX','toY','contact','catchSlot'])
          assert.deepEqual(p.match.draft[key],g.draft[key],key);
      }
      for(const [j,remote] of p.match.players.entries()){
        const ref=g.players[j];
        for(const prop of ['board','hp','streak','pick','last','wins','incomeBuff','bot'])
          assert.deepEqual(remote[prop],ref[prop]);
        for(const privateKey of ['items','bench','shop','gold','freeRolls','locks','locked','income','incomeChoices']){
          if(i===j)assert.deepEqual(remote[privateKey],ref[privateKey]);
          else assert.equal(privateKey in remote,false);
        }
      }
    }
  }
  function refuse(i,cmd){
    const snapshot=JSON.stringify(host.match);
    peers[i].command(cmd);
    assert.equal(snapshot,JSON.stringify(host.match));
  }
  function advanceTo(pred){
    for(let iter=0;!pred()&&iter<30;iter++)wait(.15);
    assert(pred(),'회전판 차례가 다음 상태로 넘어가지 않았습니다.');
  }
  check();
  return {host,peers,members,wait,check,refuse,advanceTo,teardown};
}

for(const n of [3,8]){
  const {host,peers,wait,check,refuse,advanceTo,teardown}=table(n);
  try{
    const g=host.match;
    assert.equal(g.phase,'carousel');
    assert.equal(g.carousel.length,9);
    assert.equal(new Set(g.carousel.map(x=>x.id)).size,9);
    assert.equal(new Set(g.carousel.map(x=>x.item)).size,9);
    const order=g.draft.order.slice();
    assert.deepEqual(order.slice().sort(),order.map((_,j)=>j));
    const chosen=order.map((_,j)=>(j*5+8)%9);
    for(const [turn,i] of order.entries()){
      const slot=chosen[turn],p=g.players[i];
      assert.equal(owner(g),i);
      assert.equal(g.draft.taken,-1);
      assert.equal(p.pick,-1);
      const waiting=order[(turn+1)%n];
      refuse(waiting,pick(slot));
      refuse(waiting,{type:'walk',x:.5,y:.5});
      if(turn)refuse(i,pick(chosen[turn-1]));
      for(const invalid of [-1,9,1.5,'2'])refuse(i,pick(invalid));
      check();
      peers[i].command(pick(slot));
      assert.equal(g.draft.goal,slot);
      refuse(i,pick((slot+1)%9));
      refuse(i,{type:'walk',x:.5,y:.5});
      assert.equal(g.carousel[slot].takenBy,-1,'도착 전 소유권이 바뀌었습니다.');
      assert.equal(p.pick,-1);
      assert.equal(bits(p).length,0);
      check();
      advanceTo(()=>p.pick===slot);
      assert.equal(g.carousel[slot].takenBy,i);
      assert.equal(g.draft.taken,slot);
      assert.deepEqual(bits(p),[g.carousel[slot].item]);
      assert.equal(p.board.find(Boolean).id,g.carousel[slot].id);
      refuse(i,pick((slot+1)%9));
      check();
      advanceTo(()=>g.phase!=='carousel'||g.draft.turn!==turn);
      check();
    }
    assert.equal(g.phase,'prep');
    assert.equal(new Set(g.players.map(p=>p.pick)).size,n);
    assert.equal(g.carousel.filter(c=>c.takenBy!==-1).length,n);
    const locked=g.players.map(p=>p.shop[0]);
    for(const [i,s] of peers.entries()){
      const p=g.players[i];
      s.command({type:'income',id:'coupon'});
      s.command({type:'lock',i:0});
      s.command({type:'roll'});
      assert.equal(p.shop[0],locked[i]);
      assert.equal(p.freeRolls,0);
      assert.equal(p.gold,6);
      const at=p.board.findIndex(Boolean);
      s.command({type:'unequip',i:at});
      assert.equal(p.items.length,1);
      s.command({type:'equip',i:0,to:at});
      assert.equal(p.items.length,0);
    }
    for(let round=1;round<=4;round++){
      for(const [i,s] of peers.entries()){
        const p=g.players[i];
        if(p.choices.length)s.command({type:'perk',id:p.choices[0]});
        s.command({type:'ready'});
      }
      assert.equal(g.phase,'battle');
      wait(80);
      assert.equal(g.phase,'result');
      check();
      wait(5);check();
      assert.equal(g.round,round+1);
      for(const [i,p] of g.players.entries()){
        assert.equal(p.shop[0],locked[i]);
        assert.equal(p.freeRolls,p.lesson==='market'&&g.round===4?3:1);
        assert.equal(p.incomeBuff,'coupon');
        if(round===1&&p.items.length){
          // A paired item is public on the board. Only this player receives
          // the backpack contents when the first slot is handed back.
          const at=p.board.findIndex(Boolean),u=p.board[at],first=u.item,second=p.items[0];
          peers[i].command({type:'equip',to:at,i:0,slot:1});
          const result=combineResult(first,second);
          if(result){
            assert.deepEqual([u.item,u.item2],[result.id,undefined]);
            assert.deepEqual(p.items,[]);check();
            peers[i].command({type:'unequip',i:at,slot:0});
            assert.equal(u.item,undefined);
            assert.deepEqual(p.items,[result.id]);check();
            peers[i].command({type:'equip',to:at,i:0,slot:0});
            assert.equal(u.item,result.id);
            assert.deepEqual(p.items,[]);check();
            continue;
          }
          assert.deepEqual([u.item,u.item2],[first,second]);
          check();
          peers[i].command({type:'unequip',i:at,slot:0});
          assert.equal(u.item,second);
          assert.equal(u.item2,undefined);
          assert.deepEqual(p.items,[first]);
          check();
          peers[i].command({type:'equip',to:at,i:0,slot:1});
          assert.deepEqual([u.item,u.item2],[second,first]);
          check();
        }
      }
    }
    assert.equal(g.phase,'carousel');
    const order2=g.draft.order.slice();
    const hp=order2.map(i=>g.players[i].hp);
    assert.deepEqual(hp,hp.slice().sort((a,b)=>a-b));
    assert(g.players.every(p=>p.pick===-1));
    const sources=p=>bits(p).flatMap(id=>itemById(id).parts||[id]).sort();
    const equipment=g.players.map(sources);
    for(const [turn,i] of order2.entries()){
      assert.equal(owner(g),i);
      // A command from an earlier draft cannot claim an item, even if
      // both the sender and the requested target are valid this turn.
      for(const stale of [{round:1},{epoch:host.epoch-1},{phase:'prep'}]){
        const before=JSON.stringify(g);
        host.incoming(host.members[i].key,{op:'act',cmd:pick(turn),round:g.round,
          phase:'carousel',epoch:host.epoch,...stale});
        assert.equal(JSON.stringify(g),before);
      }
      peers[i].command(pick(turn));
      advanceTo(()=>g.players[i].pick===turn);check();
      assert.deepEqual(sources(g.players[i]),equipment[i].concat(g.carousel[turn].item).sort());
      advanceTo(()=>g.phase!=='carousel'||g.draft.turn!==turn);check();
    }
    assert.equal(g.phase,'prep');
    assert(g.players.every(p=>!p.incomeChoices.length&&p.incomeBuff==='coupon'));
    console.log(n+'인 순차 이동, 도착 판정, 잠금·장비 유지, 5라운드 체력 순서와 동기화 통과');
  }finally{teardown()}
}
{
  const {host,peers,wait,check,refuse,advanceTo,teardown}=table(3);
  try{
    const g=host.match,d=g.draft,i=owner(g);
    for(const x of [-.01,1.001,null,'0.5'])refuse(i,{type:'walk',x,y:.5});
    // Move a short way from the start, then intercept the nearest teacher
    // by entering its path, without sending a pick command.
    const x=.5+(d.x-.5)*.95,y=.5+(d.y-.5)*.95;
    peers[i].command({type:'walk',x,y});
    assert.equal(d.goal,-1);
    assert.equal(d.toX,x);
    assert.equal(d.toY,y);
    wait(.2);check();
    const points=g.carousel.map((_,j)=>ring(j,host.elapsed()+.3));
    const distances=points.map(p=>Math.hypot(x-p.x,y-p.y));
    const slot=distances.indexOf(Math.min(...distances));
    peers[i].command({type:'walk',...points[slot]});
    assert.equal(g.players[i].pick,-1);
    advanceTo(()=>g.players[i].pick!==-1);
    assert.equal(g.players[i].pick,slot);
    assert.deepEqual(bits(g.players[i]),[g.carousel[slot].item]);
    check();
    console.log('자유 이동 후 회전하는 선생님과 충돌해 영입 통과');
  }finally{teardown()}
}
{
  const {host,peers,wait,check,teardown}=table(3);
  try{
    // With three seats and nine teachers each seat starts halfway between
    // two teachers. Stop on the track and let the trailing teacher reach us.
    const g=host.match,i=owner(g),slot=(4+3*i)%9;
    peers[i].command({type:'walk',...ring(slot,1.1)});
    assert.equal(g.draft.goal,-1);
    check();
    wait(.65);
    assert.equal(g.players[i].pick,slot);
    assert.equal(g.carousel[slot].takenBy,i);
    check();
    console.log('회전 경로에서 멈춘 뒤 다가오는 선생님 영입 통과');
  }finally{teardown()}
}
{
  const {host,peers,members,wait,check,teardown}=table(8);
  try{
    const g=host.match;
    const first=owner(g),waiting=g.draft.order[1];
    wait(CAROUSEL_TIME-.3);check();
    assert.equal(g.players[first].pick,-1);
    wait(2.6);check();
    assert.notEqual(g.players[first].pick,-1);
    assert.equal(owner(g),waiting);
    assert.equal(g.players[waiting].pick,-1);
    // Reconnect a disconnected seat after AI takes its turn.
    const guest=g.draft.order.slice(1).find(i=>i>0);
    members[guest].active=false;
    g.players[guest].bot=true;
    host.sync();
    wait(100000);check();
    assert.equal(g.phase,'prep');
    assert.equal(new Set(g.players.map(p=>p.pick)).size,8);
    const equipped=bits(g.players[guest]);
    assert.equal(equipped.length,1);
    host.incoming(members[guest].key,{op:'join',name:members[guest].name});check();
    assert.equal(peers[guest].match.players[guest].bot,false);
    assert.deepEqual(bits(peers[guest].match.players[guest]),equipped);
    // The full loadout is public. Reconnecting must also restore the private
    // backpack and preserve the order of the remaining items after removal.
    const p=g.players[guest],at=p.board.findIndex(x=>x?.item),u=p.board[at];
    const [second,third,spare]=['kit','ruler','marker','memo'].filter(id=>id!==u.item&&!combineResult(u.item,id));
    p.items.push(second,third,spare);
    host.sync();check();
    const cmd=a=>{peers[guest].command(a);check()};
    cmd({type:'equip',to:at,i:0,slot:1});
    cmd({type:'equip',to:at,i:0,slot:2});
    assert.deepEqual([u.item,u.item2,u.item3],[equipped[0],second,third]);
    host.room.onClose(members[guest].key);
    host.incoming(members[guest].key,{op:'join',name:members[guest].name});
    check();
    assert.deepEqual(peers[guest].match.players[guest].items,[spare]);
    cmd({type:'unequip',i:at,slot:1});
    assert.deepEqual([u.item,u.item2,u.item3],[equipped[0],third,undefined]);
    assert.deepEqual(p.items,[spare,second]);
    cmd({type:'equip',to:at,i:0,slot:2});
    assert.equal(u.item3,spare);
    host.start();check();
    assert.equal(host.match.phase,'carousel');
    assert(host.match.players.every(p=>p.pick===-1&&bits(p).length===0));
    console.log('차례별 시간 만료, AI 대행, 재접속과 재경기 통과');
  }finally{teardown()}
}
{
  const {host,wait,check,refuse,teardown}=table(8);
  try{
    const g=host.match;
    wait(100000);
    // Set up a late-game result with three eliminated spectators.
    g.round=19;
    g.phase='result';
    const hp=[0,29,8,0,17,31,12,0];
    let rank=8;
    g.players.forEach((p,i)=>{p.hp=hp[i];if(!p.hp)p.rank=rank--});
    const owned=g.players.map(bits);
    wait(100);
    assert.equal(g.phase,'carousel');
    assert.equal(g.round,20);
    assert.deepEqual(g.draft.order,[2,6,4,1,5]);
    check();
    for(const i of [0,3,7])refuse(i,pick(8));
    wait(100000);check();
    assert.equal(g.phase,'prep');
    for(const [i,p] of g.players.entries()){
      if(!hp[i])assert.deepEqual(bits(p),owned[i]);
      else assert.equal(bits(p).length,owned[i].length+1);
    }
    assert.equal(g.carousel.filter(t=>t.takenBy>=0).length,5);
    console.log('20라운드 관전자 제외 및 체력 오름차순 통과');
  }finally{teardown()}
}
{
  const {host,peers,wait,check,advanceTo,teardown}=table(3);
  try{
    const g=host.match,i=g.draft.order.find(i=>i>0),client=peers[i];
    if(owner(g)!==i){
      peers[0].command(pick(0));
      advanceTo(()=>owner(g)===i);
    }
    // Drop the outgoing click while reconnecting. Reopening the same seat
    // must restore the target once, only if it is still this player's turn.
    const send=client.room.send;
    let retries=0;
    client.room.send=()=>false;
    client.command(pick(8));
    assert.equal(g.draft.goal,-1);
    client.room.send=(k,m)=>{retries++;return send(k,m)};
    const reconnect=()=>{client.rejoining=true;host.sync()};
    reconnect();reconnect();
    assert.equal(retries,1);
    assert.equal(g.draft.goal,8);
    advanceTo(()=>g.players[i].pick===8);check();
    wait(1000);check();
    assert.equal(bits(g.players[i]).length,1);
    client.room.send=()=>false;
    client.command({type:'income',id:'coupon'});
    client.room.send=send;
    reconnect();
    assert.equal(g.players[i].incomeBuff,'coupon');
    client.room.send=()=>false;
    client.command({type:'buy',i:0});
    client.room.send=send;
    const prev=g.players[i].gold;
    reconnect();
    assert.equal(g.players[i].gold,prev);
    console.log('끊긴 순간의 영입·혜택 선택 복구 및 중복 구매 방지 통과');
  }finally{teardown()}
}
{
  // A failed peer connection can report a still-open data channel.
  // Replace it immediately and cancel the host's AI takeover when it returns.
  const left=[];
  const room=new Room({onClose:id=>left.push(id)});
  room.hosting=true;
  const id='a'.repeat(32);
  const events=new Map(),pc=new EventTarget();
  const conn={open:true,serialization:'raw',peerConnection:pc,send(){},close(){},
    on:(name,fn)=>events.set(name,fn)};
  room._wire(conn);
  events.get('open')();
  events.get('data')(JSON.stringify(['hello',id]));
  assert(room.links.has(id));
  pc.connectionState='failed';
  pc.dispatchEvent(new Event('connectionstatechange'));
  assert(!room.links.has(id));
  assert.deepEqual(left,[]);
  const replacement=room._link();
  room._bind(replacement,id);
  assert.equal(room.recovering.size,0);
  room._read(replacement,['bye']);
  assert.deepEqual(left,[id]);
  console.log('데이터 채널이 열린 상태의 연결 실패 감지와 정상 퇴장 구분 통과');
}
