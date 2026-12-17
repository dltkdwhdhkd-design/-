// Hold all requests so the student must be able to play against the
// projected board before any round trips. Exercise the real host handler.
import assert from 'node:assert/strict';
import {classroom} from './classroom.js';
import {create} from '../game.js';

const {host,peers:[s,other],errors,teardown}=classroom(['첫째','둘째']);
const inbox=[],shown=[],preview=[];
const send=s.room.send;
s.room.relay={};
s.room.send=(to,d)=>{inbox.push(structuredClone(d));return true};
s.change=(kind,fx,seen)=>{
  if(kind==='preview')preview.push(fx);
  if(seen)shown.push(...seen);
};
const view=()=>s.view.players[s.me];
const ack=()=>send('host',inbox.shift());
const drain=()=>host.batch(()=>{while(inbox.length)ack()});
const buy=i=>s.command({type:'buy',i});
const move=(from,to)=>s.command({type:'move',from,to});
try{
  host.match=create(['첫째','둘째'],23,false);
  host.setClock(90);
  const [p]=host.match.players;
  p.gold=32;p.level=3;p.shop=[3,4,3,3,15];
  host.sync();
  const base=structuredClone(s.match);
  buy(0);buy(0);move(28,4);buy(1);move(28,5);move(4,5);
  assert.deepEqual(preview,['buy','move','buy','move','move']);
  assert.equal(view().board[4].id,4);
  assert.equal(view().board[5].id,3);
  assert.equal(view().gold,26);
  assert.deepEqual(s.match,base);
  assert.equal(p.gold,32);
  assert.equal(other.match.players[0].board[4],null);
  const expected=structuredClone(view()),receipts=inbox.map(d=>d.receipt);
  assert.equal(new Set(receipts).size,5);
  // A different student's public update can arrive before the first
  // purchase, or between two steps of a swap. Neither may rewind our UI.
  other.command({type:'ready'});
  assert.deepEqual(view(),expected);
  ack();
  assert.equal(s.match.players[0].bench[0].id,3);
  assert.deepEqual(view(),expected);
  other.command({type:'ready'});
  ack();assert.deepEqual(view(),expected);
  drain();
  assert.deepEqual(shown,receipts);
  assert.equal(s.view,s.match);
  assert.deepEqual(view(),expected);
  assert.deepEqual(p.board,expected.board);
  assert.equal(s.inputs.size,0);
  assert.equal(s.shopPending.size,0);

  // Combine immediately on the deployed piece, then move that upgraded
  // piece, buy XP, lock the last offer, and sell before a single reply.
  buy(2);buy(3);
  assert.deepEqual(view().board[5],{id:3,star:2});
  move(5,7);
  s.command({type:'xp'});
  s.command({type:'lock',i:4});
  s.command({type:'sell',i:4});
  const upgraded=structuredClone(view());
  assert.equal(upgraded.board[7].star,2);
  assert.equal(upgraded.board[4],null);
  assert.equal(upgraded.locks[4],true);
  assert.equal(p.board[5].star,1);
  drain();
  assert.deepEqual(view(),upgraded);
  assert.deepEqual(errors,[]);

  // Stale target on the host: roll back both the rejected buy and its
  // dependent move. A later independent move stays visible and commits.
  p.shop[4]=13;
  buy(4);move(28,3);move(7,9);
  assert.equal(view().board[3].id,15);
  ack();
  assert.equal(view().board[3],null);
  assert.equal(view().board[9].star,2);
  assert.equal(view().gold,p.gold);
  drain();
  assert.equal(errors.length,2);
  assert.equal(s.view,s.match);
  assert.deepEqual(view().board,p.board);
  assert.equal(view().shop[4],13);

  // Insufficient funds and failed sends cannot create a phantom unit.
  p.gold=2;host.sync();buy(4);
  assert.equal(inbox.length,0);
  assert.match(errors.at(-1),/3골드/);
  p.gold=8;host.sync();
  const saved=s.room.send;
  s.room.send=()=>false;
  buy(4);move(9,1);
  assert.equal(s.inputs.size,0);
  assert.equal(s.view,s.match);
  s.room.send=saved;

  // Late answers, reconnection and a round change drop speculative UI.
  move(9,2);
  assert(s.rollback(inbox[0].receipt));
  assert.equal(view().board[2],null);
  ack();assert.equal(view().board[2].star,2);
  move(2,11);s.rejoining=true;host.sync();
  assert.equal(view().board[11],null);
  assert.equal(s.inputs.size,0);
  inbox.length=0;
  buy(4);move(28,3);
  host.match.round++;host.sync();
  assert.equal(s.inputs.size,0);
  assert.equal(s.shopPending.size,0);
  assert.equal(s.view,s.match);
  drain();
  assert.equal(view().board[3],null);
  assert.equal(view().gold,8);
  console.log('Guest preview, dependent commands, partial receipts, rollback and reconnect OK');
}finally{teardown()}
