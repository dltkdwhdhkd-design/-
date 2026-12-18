import assert from 'node:assert/strict';
import {create} from '../game.js';
import {Session} from '../session.js';
import {saveHost,suspendHost,clearHost,releaseHost,listHosts,claimHost,attachHost,restoreHost} from '../host-backup.js';

const storage=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  get length(){return storage.size},
  key:i=>Array.from(storage.keys())[i],
  getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
}});
const nop=()=>{};
const id=()=>crypto.randomUUID().replaceAll('-','');
function gameRoom(code='7342'){
  const s=new Session('host',nop,nop);
  clearInterval(s.tick);
  s.code=code;
  s.members=[{name:'봄',key:id(),active:true,seat:0},{name:'가을',key:id(),active:true,seat:6}];
  s.room={send:nop,relay:{host:true,rid:id(),key:id(),after:78,good:performance.now(),
    links:new Map(s.members.map(m=>[m.key,{tab:id(),last:performance.now()}]))}};
  return s;
}
async function reopen(s){
  const {key,rid,after,links}=s.room.relay;
  suspendHost(s);
  assert(!saveHost(s),'stale timers in the old host cannot overwrite a resumed room');
  const [info]=listHosts();
  assert.equal(info.code,s.code);
  assert(!('key' in info||'members' in info||'match' in info));
  const [first,second]=await Promise.all([claimHost(rid),claimHost(rid)]);
  assert.equal([first,second].filter(Boolean).length,1);
  const d=first||second;
  assert.equal(d.key,key);
  assert.equal(d.after,after);
  assert.deepEqual(d.links,Array.from(links,([k,l])=>l.compact?[k,l.tab,l.sparse?2:1]:[k,l.tab]));
  const next=gameRoom(s.code);
  assert(attachHost(next,d));
  assert(!saveHost(next),'do not overwrite a checkpoint with an empty room while verifying it');
  assert(!restoreHost(next),'wrong generation/key');
  Object.assign(next.room.relay,{key,rid,after,links});
  assert(restoreHost(next));
  assert(!restoreHost(next),'do not reuse the same confirmation');
  assert.deepEqual(next.members,s.members);
  assert.equal(next.epoch,s.epoch);
  assert.equal(next.me,-1);
  assert.deepEqual(next.match,JSON.parse(JSON.stringify(s.match)));
  if(next.match)assert(Math.abs(next.elapsed()-Math.min(s.total,s.elapsed()))<1);
  assert(saveHost(next));
  assert(!await claimHost(rid),'a live host cannot be duplicated');
  return next;
}

let s=gameRoom();
assert(saveHost(s));
assert.deepEqual(listHosts(),[]);
s=await reopen(s);
const [older,current]=s.room.relay.links.values();
older.compact=current.compact=current.sparse=true;
s.match=create(s.members.map(m=>m.name),3,true,true);
s.epoch=4;
s.setClock(s.match.draft.until);
s.anchor-=1;
s=await reopen(s);
assert.equal(s.match.phase,'carousel');
s.anchor-=1000;
s.advance();
s.match.players[0].locks[2]=true;
s=await reopen(s);
assert.equal(s.match.phase,'prep');
s.begin();
s=await reopen(s);
assert.equal(s.match.phase,'battle');
s.anchor-=1000;
s.advance();
s=await reopen(s);
assert.equal(s.match.phase,'result');
clearHost(s);
assert(!saveHost(s));
assert.equal(storage.size,0);
assert.equal(await claimHost(s.room.relay.rid),null);

const a=gameRoom('2441'),b=gameRoom('3783');
suspendHost(a);
suspendHost(b);
assert.equal(listHosts().length,2);
const pending=await claimHost(a.room.relay.rid);
const c=gameRoom('2441');
assert(attachHost(c,pending));
releaseHost(c);
assert.equal(listHosts().length,2);
const retry=await claimHost(a.room.relay.rid);
assert(retry);
retry.release();
const oldNow=Date.now;
Date.now=()=>oldNow()+61000;
assert(!await claimHost(a.room.relay.rid));
assert.deepEqual(listHosts(),[]);
Date.now=oldNow;
assert.equal(storage.size,0);

const stale=gameRoom();
stale.room.relay.good-=65000;
assert(!saveHost(stale));
stale.room.relay.good=performance.now();
stale.room.relay.lastReply=Date.now()-61000;
assert(!saveHost(stale));
assert.equal(storage.size,0);
assert(!saveHost({mode:'guest',room:a.room}));
console.log('방장 대기실·회전판·준비·전투·정산 복구, 탭 중복 방지, 명시적 종료와 만료 처리 통과');
