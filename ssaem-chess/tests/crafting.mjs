import assert from 'node:assert/strict';
import {T,ITEMS,ADVANCED_ITEMS,ALL_ITEMS,combineResult,itemById,equipment} from '../battle.js';
import {create,action,actionTarget,startBattle} from '../game.js';
import {storePractice,readPractice,resumePractice} from '../practice.js';
import {classroom} from './classroom.js';

const game=()=>create(['가','나'],328,false);
const craft=(i,other)=>({type:'craft',i,other});
const ok=(g,a)=>assert.equal(action(g,0,a),undefined);
function reject(g,a){
  const before=structuredClone(g);
  assert.equal(typeof action(g,0,a),'string');
  assert.deepEqual(g,before);
}
assert.equal(ITEMS.length,20);
assert.equal(ADVANCED_ITEMS.length,5);
assert.equal(new Set(ALL_ITEMS.map(x=>x.id)).size,25);
assert.deepEqual(ADVANCED_ITEMS.flatMap(x=>x.parts).sort(),ITEMS.map(x=>x.id).sort());
for(const item of ADVANCED_ITEMS)assert.equal(item.parts.length,4);

// Test every ordered pair, including matching copies, wrong families and
// completed items. Supplying a made-up output cannot change the result.
let recipes=0;
for(const {id:a} of ALL_ITEMS)for(const {id:b} of ALL_ITEMS){
  const g=game(),p=g.players[0];
  p.gold=0;
  p.items=['note',a,'cover',b,'lens'];
  const cmd={...craft(3,1),result:'fake',id:'fake'};
  const expected=ADVANCED_ITEMS.find(x=>x.parts.includes(a)&&x.parts.includes(b));
  assert.equal(combineResult(a,b),expected);
  if(!expected){reject(g,cmd);continue}
  recipes++;
  ok(g,cmd);
  assert.deepEqual(p.items,['note',expected.id,'cover','lens']);
  assert.equal(p.gold,0);
}
assert.equal(recipes,80);
{
  const g=game(),p=g.players[0];
  p.items=['marker','marker','marker','marker'];
  for(const i of [0,-1,4,.5,NaN,Infinity,'1',false,null,{},[],undefined]){
    reject(g,craft(i,0));
    reject(g,craft(0,i));
  }
  const cmd=craft(0,1);
  cmd.expected=actionTarget(p,cmd);
  ok(g,{type:'ready'});reject(g,cmd);ok(g,{type:'ready'});
  p.hp=0;reject(g,cmd);p.hp=10;
  p.rank=2;reject(g,cmd);p.rank=0;
  for(const phase of ['battle','result','end']){g.phase=phase;reject(g,cmd)}
  g.phase='prep';
  p.items.push('ink');reject(g,cmd);p.items.pop();
  ok(g,cmd);reject(g,cmd);
  assert.deepEqual(p.items,['ace','marker','marker']);
  ok(g,craft(1,2));
  assert.deepEqual(p.items,['ace','ace']);
  reject(g,craft(0,1));
}

// Duplicate equipped items go back to the bag after a merge, and all three
// equipped items return on sale, even across a saved practice game.
{
  const g=create(['나'],792,true),p=g.players[0];
  p.board[3]={id:3,star:1,item:'ace',item2:'swift'};
  p.bench[0]={id:3,star:1,item:'ace',item2:'fortress',item3:'spectrum'};
  p.shop[0]=3;
  ok(g,{type:'buy',i:0});
  const gear=['ace','swift','fortress'];
  assert.deepEqual(equipment(p.board[3]),gear);
  assert.deepEqual(p.items,['ace','spectrum']);
  reject(g,{type:'equip',to:3,i:0});
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let saved;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>saved,setItem:(k,v)=>{saved=v}
  }});
  try{
    const s={mode:'solo',match:g,total:45,rate:1,elapsed:()=>3};
    assert(storePractice(s,[{round:1,summary:{teams:[[{id:3,star:2,gear}],[]]}}]));
    const data=readPractice();
    assert.deepEqual(data.rounds[0].units[0].gear,gear);
    const resumed={mode:'solo',epoch:0,setClock(){this.anchor=10},rateForPhase:()=>1,sync(){}};
    resumePractice(resumed,data);
    assert.deepEqual(resumed.match.players[0],p);
    ok(resumed.match,{type:'sell',i:3});
    assert.deepEqual(resumed.match.players[0].items,['ace','spectrum',...gear]);
  }finally{
    if(old)Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  }
}

// The bot can combine items already equipped on the board and on the bench.
// A human with the same inventory retains their original loadout.
for(const t of T){
  const g=game(),[bot,human]=g.players;
  const [a,b]=itemById(t.upgrade).parts;
  for(const p of [bot,human]){
    p.gold=0;
    p.board[3]={id:t.id,star:3,item:a};
    p.bench[2]={id:(t.id+1)%T.length,star:1,item:b};
  }
  bot.bot=true;
  const before=structuredClone(human);
  startBattle(g);
  assert.deepEqual(equipment(bot.board.find(Boolean)),[t.upgrade]);
  assert.deepEqual(bot.items,[]);
  assert.deepEqual(bot.bench.filter(Boolean).flatMap(equipment),[]);
  assert.deepEqual(human.board,before.board);
  assert.deepEqual(human.bench,before.bench);
}
{
  const g=game(),p=g.players[0];
  p.bot=true;p.level=2;p.gold=0;
  p.board[3]={id:3,star:1};p.board[6]={id:13,star:3};
  p.items=['marker','flask','ruler'];
  startBattle(g);
  assert.equal(p.board.find(u=>u?.item==='ace').id,13);
  assert(p.board.flatMap(equipment).includes('marker'));
}
// Queue two clicks before a network reply. The second pair still has valid
// indices but must be rejected because the first craft has changed the bag.
{
  const {host,peers,errors,teardown}=classroom(['가','나']);
  try{
    host.match=game();host.setClock(50);
    const p=host.match.players[0],client=peers[0],send=client.room.send,queue=[];
    p.items=['lens','lens','lens','lens','lens'];host.sync();
    client.room.send=(...args)=>{queue.push(structuredClone(args));return true};
    client.command(craft(0,1));client.command(craft(2,3));
    for(const args of queue)send(...args);
    assert.equal(errors.length,1);
    assert.deepEqual(p.items,['ace','lens','lens','lens']);
    assert.deepEqual(client.match.players[0].items,p.items);
    assert(!('items' in peers[1].match.players[0]));
  }finally{teardown()}
}
console.log('장비 25종 625쌍, 합성 80쌍, 중복 요청, 저장·복원, 선생님 19명 AI 합성 통과');
