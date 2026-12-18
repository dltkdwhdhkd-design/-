// Full sessions and delta transport, with an in-memory mailbox in place of
// HTTP and D1. Run with "24" to model a legacy host inbox. Timings exclude
// network latency, browser rendering, and persistent storage.
import assert from 'node:assert/strict';
import {Session} from '../session.js';
import {Room} from '../net.js';
import {Relay} from '../relay.js';
import {create} from '../game.js';

const names=Array.from({length:16},(_,i)=>'학생'+(i+1));
const hostLimit=Number(process.argv[2]||96);
assert([24,96].includes(hostLimit));
const rid='f'.repeat(32),noop=()=>{};
const mail=[],seen=new Set(),errors=[],drop=new Set(),sessions=[];
const events=names.map(()=>[]);
let generated=0,frames=0,bytes=0,duplicates=0,delta=0;
async function post(op,msgs){
  const body=JSON.stringify(msgs);
  for(const {to,uid,data} of JSON.parse(body)){
    const key=this.id+':'+uid;
    if(seen.has(key)){duplicates++;continue}
    seen.add(key);
    mail.push({seq:mail.length+1,to,from:this.id,data});
    if(this.host){
      frames++;
      bytes+=Buffer.byteLength(JSON.stringify({to,uid,data}));
      if(data[1].op==='delta')delta++;
    }
  }
  // Both directions can lose a reply *after* a successful write. A retry
  // must use exactly the original packet IDs, including delta revisions.
  if(msgs.length&&drop.delete(this.id))throw Error('reply lost');
  const inbox=mail.filter(m=>m.to===this.id&&m.seq>this.after);
  return {ok:true,rid,cursor:0,msgs:inbox.slice(0,this.host?hostLimit:24)};
}
function connect(i){
  const host=i<0,id=host?'host':String(i+1).padStart(32,'0');
  const s=new Session(host?'host':'guest',(kind,fx)=>{
    if(kind==='leave')errors.push(fx);
    if(fx?.key)for(const event of [...(fx.earlier||[]),fx]){
      assert.equal(event.i,i);
      events[i].push([event.key,s.match.phase,event.receipt]);
    }
  },msg=>errors.push(msg));
  sessions.push(s);
  clearInterval(s.tick);
  const method=host?'host':'join',original=Room.prototype[method];
  try{
    Room.prototype[method]=noop;
    s.connect(host?'':names[i],'2718');
  }finally{Room.prototype[method]=original}
  clearInterval(s.backup);
  const room=s.room;
  room.broadcast=room.destroy=noop;
  room.seat=id;
  const now=performance.now();
  room.relay=Object.assign(Object.create(Relay.prototype),{
    room,host,id,tab:room.tab,after:0,links:new Map(),out:[],flight:[],
    failures:0,good:now,started:now,pulse:now,lastReply:Date.now(),post,schedule:noop
  });
  if(host){
    const send=room.send.bind(room);
    room.send=(...args)=>{generated++;return send(...args)};
  }
  return s;
}
async function drain(){
  for(let pass=0;pass<20;pass++){
    const active=sessions.map(s=>s.room.relay).filter(r=>
      !r.rid||r.out.length||r.flight.length||mail.some(m=>m.to===r.id&&m.seq>r.after));
    if(!active.length)return;
    await Promise.all(active.map(r=>r.pump()));
  }
  assert.fail('Classroom did not drain');
}
try{
  const host=connect(-1),students=names.map((_,i)=>connect(i));
  await drain();
  assert.deepEqual(host.members.map(m=>m.name),names);
  host.match=create(names,314159,false,false);
  host.setClock(50);
  const players=host.match.players;
  players.forEach((p,i)=>{
    // A full-sized board and a two-copy pair. Slot zero completes a public
    // two-star upgrade, while the next two cards only affect this student.
    p.level=8;p.gold=12+i;
    p.shop=Array.from({length:5},(_,j)=>(i+j)%19);
    p.board[0]={id:i,star:1};
    p.bench[0]={id:i,star:1};
    for(let j=1;j<8;j++)p.board[j]={id:(i+j+4)%19,star:1};
  });
  host.sync();
  await drain();
  assert(students.every(s=>s.room.relay.snapshot?.rev));
  generated=frames=bytes=duplicates=delta=0;
  drop.add(students[0].room.seat);
  drop.add('host');
  const start=performance.now();
  for(const s of students)for(let i=0;i<3;i++)s.command({type:'buy',i});
  await drain();
  const ms=performance.now()-start;
  assert.equal(drop.size,0);
  assert(duplicates>=4);
  assert.equal(mail.filter(m=>m.to==='host'&&m.data[1]?.cmd?.type==='buy').length,3*names.length);
  assert.deepEqual(errors,[]);
  assert(delta>0);
  // A public change in every seat still needs only one state per seat per
  // inbox batch. Retry traffic is counted separately by the fake mailbox.
  assert.equal(generated,names.length*Math.ceil(3*names.length/hostLimit));
  assert.equal(frames,generated);
  students.forEach((s,i)=>{
    assert.equal(s.shopPending.size,0);
    assert.deepEqual(events[i].map(([key])=>key),['star2','buy','buy']);
    assert.equal(new Set(events[i].map(([, ,receipt])=>receipt)).size,3);
    assert.equal(s.me,i);
    assert.equal(s.pin,host.members[i].pin);
    assert(s.members.every(m=>!('key' in m||'pin' in m)));
    const p=players[i];
    assert.equal(p.gold,3+i);
    assert.deepEqual(p.shop.slice(0,3),[null,null,null]);
    assert.deepEqual(p.board[0],{id:i,star:2});
    assert.deepEqual(p.bench.filter(Boolean),[1,2].map(j=>({id:(i+j)%19,star:1})));
    s.match.players.forEach((v,j)=>{
      assert.deepEqual(v.board,players[j].board);
      for(const field of ['gold','shop','bench','locks','items','xp','tactic']){
        if(j===i)assert.deepEqual(v[field],p[field]);
        else assert(!(field in v),field+' leaked from another seat');
      }
    });
  });
  const metrics={hostLimit,generated,frames,bytes,ms:Number(ms.toFixed(2))};
  // Each player equips, drags and issues a private tactic while the
  // relay loses an entire round of write responses. Never mutate a prior
  // snapshot, replay a move, or reveal another student's private order.
  players.forEach(p=>p.items=['marker']);
  host.sync();await drain();
  const old=students.map(s=>s.match);
  const offset=mail.length;
  drop.add('host');
  students.forEach((s,i)=>{
    drop.add(s.room.seat);
    s.command({type:'equip',i:0,to:0,slot:0});
    s.command({type:'move',from:0,to:26});
    s.command({type:'unequip',i:26});
    s.command({type:'move',from:26,to:9+i});
    s.command({type:'tactic',plan:'cover',lane:i%3});
    assert.equal(s.view.players[i].board[9+i].star,2);
    assert.equal(s.view.players[i].board[0],null);
    assert.deepEqual(s.view.players[i].items,['marker']);
    assert.equal(s.view.players[i].tactic.lane,i%3);
    assert.equal(old[i].players[i].board[0].star,2);
  });
  await drain();
  assert.equal(drop.size,0);
  for(const m of mail.slice(offset).filter(m=>m.from==='host')){
    const d=m.data[1];
    assert.equal(d.sparse,1);
    assert(!('carousel' in d));
    assert(d.changes.some(([,fields,,edits])=>edits&&!('board' in fields)));
  }
  students.forEach((s,i)=>{
    assert.equal(s.inputs.size,0);
    assert.equal(old[i].players[i].board[0].star,2);
    assert.deepEqual(s.match.players[i].items,['marker']);
    assert.deepEqual(s.match.players[i].tactic,players[i].tactic);
    s.match.players.forEach((p,j)=>{
      assert.equal(p.board[9+j].id,j);
      assert.deepEqual(p.board,players[j].board);
      if(i!==j)assert(!('tactic' in p||'items' in p));
    });
  });
  assert.deepEqual(errors,[]);
  // Double-tapping the same offer queues only one charge. The final ready
  // must not swallow prep receipts or attach them to the battle snapshot.
  for(const s of students){
    s.command({type:'buy',i:3});
    s.command({type:'buy',i:3});
    s.command({type:'ready'});
    assert.equal(s.shopPending.size,1);
  }
  await drain();
  assert.deepEqual(errors,[]);
  assert.equal(host.match.phase,'battle');
  students.forEach((s,i)=>{
    assert.equal(s.match.phase,'battle');
    assert.equal(s.shopPending.size,0);
    assert.equal(players[i].gold,i);
    assert.equal(s.match.players[i].gold,i);
    assert.deepEqual(events[i].slice(-2).map(([key,phase])=>[key,phase]),
      [['buy','prep'],['ready','prep']]);
  });
  console.log('16 seats, 48 purchases, 16 promotions, both retries OK',metrics);
  console.log('Double taps and final buy before all-ready OK');
}finally{
  for(const s of sessions)s.destroy();
}
