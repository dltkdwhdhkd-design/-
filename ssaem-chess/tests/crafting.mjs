import assert from 'node:assert/strict';
import {T,ITEMS,ADVANCED_ITEMS,ALL_ITEMS,combineResult,itemById,equipment,fight,previewBoard} from '../battle.js';
import {create,action,actionTarget,startBattle,nextRound,advanceCarousel} from '../game.js';
import {storePractice,readPractice,resumePractice} from '../practice.js';
import {classroom} from './classroom.js';

const game=()=>create(['가','나'],328,false);
const equip=(i=0,to=3,slot)=>({type:'equip',i,to,slot});
const ok=(g,a)=>assert.equal(action(g,0,a),undefined);
function reject(g,a){
  const before=structuredClone(g);
  assert.equal(typeof action(g,0,a),'string');
  assert.deepEqual(g,before);
}

// Use an independent recipe list so that an accidental family-wide match
// or a changed ingredient is detected in both the UI lookup and the engine.
const recipes={
  fortress:['lunch','cover'],ace:['marker','lens'],swift:['watch','quill'],
  spectrum:['ink','note'],council:['badge','flag'],rescue:['mat','kit'],
  siphon:['ruler','flask'],tempo:['bell','ribbon'],halo:['charm','prism'],
  scholar:['flash','memo'],fork:['sweep','split'],resonance:['coil','echo']
};
const pairs=new Map();
for(const [id,[a,b]] of Object.entries(recipes)){
  assert.deepEqual([...itemById(id).parts].sort(),[a,b].sort());
  pairs.set(a+'+'+b,id);
  pairs.set(b+'+'+a,id);
}
assert.equal(ITEMS.length,24);
assert.equal(ADVANCED_ITEMS.length,12);
assert.equal(new Set(ALL_ITEMS.map(x=>x.id)).size,36);
assert.deepEqual(ADVANCED_ITEMS.flatMap(x=>x.parts).sort(),ITEMS.map(x=>x.id).sort());

// Try every ordered pair through the actual equip command. Never trust a
// client-specified result. An unrelated third item stays in the backpack.
let upgrades=0;
for(const {id:a} of ALL_ITEMS)for(const {id:b} of ALL_ITEMS){
  const g=game(),p=g.players[0],u=p.board[3]={id:12,star:1};
  const expected=pairs.get(a+'+'+b);
  assert.equal(combineResult(a,b)?.id,expected);
  p.gold=0;p.items=[a,'mat',b];
  ok(g,equip());
  assert.deepEqual(equipment(u),[a]);
  assert.deepEqual(p.items,['mat',b]);
  const cmd={...equip(1),result:'fake',id:'fake'};
  if(a===b){reject(g,cmd);continue}
  ok(g,cmd);
  if(expected)upgrades++;
  assert.deepEqual(equipment(u),expected?[expected]:[a,b],a+' + '+b);
  assert.deepEqual(p.items,['mat']);
  assert.equal(p.gold,0);
}
assert.equal(upgrades,24);

// No fourth slot is needed. A match upgrades its own slot in either order,
// on the board and on the bench, leaving even a full loadout intact.
for(const [pair,result] of pairs)for(const n of [0,1,2]){
  const [a,b]=pair.split('+'),g=game(),p=g.players[0];
  const gear=Object.keys(recipes).filter(id=>id!==result).slice(0,2);
  gear.splice(n,0,a);
  const u={id:3,star:2,item:gear[0],item2:gear[1],item3:gear[2]};
  const to=n===1?28:3;
  if(to===28)p.bench[0]=u;else p.board[3]=u;
  p.items=[b];
  // A stale slot preference, e.g. slot 0 when the match is in slot 1,
  // must not evict the unrelated item.
  ok(g,equip(0,to,n===0?undefined:n-1));
  gear[n]=result;
  assert.deepEqual(equipment(u),gear);
  assert.deepEqual(p.items,[]);
  ok(g,{type:'unequip',i:to,slot:n});
  assert.deepEqual(p.items,[result]);
  ok(g,equip(0,to));
  ok(g,{type:'sell',i:to});
  assert.deepEqual(p.items,[...gear.filter(id=>id!==result),result]);
}
{
  const g=game(),p=g.players[0],u=p.board[3]={id:12,star:1};
  p.items=['watch','quill','watch','quill'];
  reject(g,{type:'craft',i:0,other:1});
  ok(g,equip());ok(g,equip());ok(g,equip());
  assert.deepEqual(equipment(u),['swift','watch']);
  reject(g,equip());
  assert.deepEqual(p.items,['quill']);
  ok(g,{type:'unequip',i:3,slot:0});
  ok(g,equip());
  assert.deepEqual(equipment(u),['swift']);
  assert.deepEqual(p.items,['swift']);
}

// A stale upgrade must not accidentally swap equipment or consume a new
// ingredient, even when the same backpack index is still valid.
{
  const g=game(),p=g.players[0],u=p.board[3]={id:1,star:1,item:'ink'};
  p.items=['note','note'];
  for(const i of [-1,3,.5,NaN,Infinity,'1',false,null,{},[]]){
    reject(g,equip(i));
    reject(g,equip(0,3,i));
  }
  reject(g,equip(2));
  const cmd=equip();
  cmd.expected=actionTarget(p,cmd);
  ok(g,{type:'ready'});reject(g,cmd);ok(g,{type:'ready'});
  p.hp=0;reject(g,cmd);p.hp=10;
  p.rank=2;reject(g,cmd);p.rank=0;
  for(const phase of ['battle','result','end']){g.phase=phase;reject(g,cmd)}
  g.phase='prep';
  p.items[0]='quill';reject(g,cmd);p.items[0]='note';
  u.item='watch';reject(g,cmd);u.item='ink';
  ok(g,cmd);reject(g,cmd);
  assert.deepEqual(equipment(u),['spectrum']);
  assert.deepEqual(p.items,['note']);
}

// Ingredients held by different units must not fuse until they are united.
// A matching merge or carousel reward can upgrade even the third filled slot.
for(const source of ['shop','carousel']){
  const g=game(),p=g.players[0];
  if(source==='carousel'){
    g.phase='result';g.round=4;g.carousel=[];p.hp=1;
    nextRound(g);
    Object.assign(g.carousel[0],{id:3,item:'memo'});
  }
  p.board[3]={id:3,star:1,item:'spectrum',item2:'ace',item3:'flash'};
  p.bench[1]={id:3,star:1};
  if(source==='shop'){
    p.bench[1].item='memo';p.shop[0]=3;
    ok(g,{type:'buy',i:0});
  }else{
    ok(g,{type:'pick',i:0});
    advanceCarousel(g,g.draft.arrive);
  }
  assert.equal(p.board[3].star,2);
  assert.deepEqual(equipment(p.board[3]),['spectrum','ace','scholar']);
  assert.deepEqual(p.items,[]);
}

// Duplicate equipped items go back to the bag after a merge, and all three
// equipped items return on sale, even across a saved practice game.
{
  const g=create(['나'],792,true),p=g.players[0];
  p.board[3]={id:3,star:1,item:'ace',item2:'tempo'};
  p.bench[0]={id:3,star:1,item:'ace',item2:'rescue',item3:'spectrum'};
  p.shop[0]=3;
  ok(g,{type:'buy',i:0});
  const gear=['ace','tempo','rescue'];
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

// The bot can move a component from the bench to complete its chosen build.
// A human with the same inventory retains their original loadout.
for(const t of T){
  const g=game(),[bot,human]=g.players;
  const [a,b]=recipes[t.upgrade];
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
  p.items=['marker','lens','flask'];
  startBattle(g);
  assert.equal(p.board.find(u=>u?.item==='ace').id,13);
  assert(p.board.flatMap(equipment).includes('flask'));
}

// Two student clicks reach the host before the first response. A duplicate
// component remains at the same index, but the character's slot has changed.
{
  const {host,peers,errors,teardown}=classroom(['가','나']);
  try{
    host.match=game();host.setClock(50);
    const p=host.match.players[0],client=peers[0],send=client.room.send,queue=[];
    p.board[3]={id:12,star:1,item:'watch'};
    p.items=['quill','quill'];host.sync();
    client.room.send=(...args)=>{queue.push(structuredClone(args));return true};
    client.command(equip());client.command(equip());
    for(const args of queue)send(...args);
    assert.equal(errors.length,1);
    assert.deepEqual(p.items,['quill']);
    assert.deepEqual(equipment(p.board[3]),['swift']);
    assert.deepEqual(client.match.players[0].items,p.items);
    for(const peer of peers)assert.deepEqual(peer.match.players[0].board[3],p.board[3]);
    assert(!('items' in peers[1].match.players[0]));
  }finally{teardown()}
}

// Take the second five recipes straight from the player's bag into combat.
// The original five equipped effects are covered by jobs.mjs.
const target=(id=5,star=1)=>({board:[null,null,null,{id,star}]});
function upgraded(id,recipe){
  const g=game(),p=g.players[0];
  p.board[3]={id,star:1};
  p.items=[...recipes[recipe]];
  ok(g,equip());ok(g,equip());
  assert.deepEqual(equipment(p.board[3]),[recipe]);
  return p;
}
const lab=(p,opponent={...target(),practice:true})=>fight(p,opponent,17);
const events=(f,kind,owner=0)=>f.events.filter(e=>e.from===owner&&e.type===kind);
{
  const r=lab(upgraded(1,'rescue'),target(11,2)),shields=events(r,'shield');
  assert.deepEqual(shields.map(e=>[e.value,e.duration]),[[Math.round(T[1].hp*.30),5]]);
  assert(shields[0].hpBefore>0&&shields[0].hpBefore<=T[1].hp*.35);
  assert.equal(events(r,'hit',1).find(e=>e.skill).value,Math.round(T[11].skillBase[1]*.8*.72));
}
{
  const r=lab(upgraded(1,'siphon'),target(6));
  const heal=events(r,'heal')[0],hit=events(r,'hit').find(e=>e.t===heal.t);
  assert.equal(hit.value,Math.round(T[1].atk/(1+T[6].armor*.002)));
  assert.equal(heal.value,Math.round(hit.value*.40));
}
{
  const hits=events(lab(upgraded(11,'halo')),'hit');
  assert.equal(hits[0].value,Math.round(T[11].atk*1.18/1.30));
  assert.equal(hits.find(e=>e.skill).value,Math.round(T[11].skillBase[0]*.8*1.18*1.36));
}
{
  const r=lab(upgraded(1,'tempo'));
  assert.equal(Math.round(60*events(r,'attack')[1].t),Math.round(60/(T[1].speed*1.5)));
  const normal=Math.round(T[1].atk/1.30),boosted=Math.round(T[1].atk*1.80/1.30);
  assert.deepEqual(events(r,'hit').filter(e=>!e.skill).map(e=>e.value).slice(2,6),[normal,boosted,boosted,normal]);
}
{
  const p=upgraded(1,'scholar'),r=lab(p),cast=events(r,'skill')[0];
  assert.equal(previewBoard(p)[3].mpGain,T[1].mpGain+9);
  assert.equal(r.frames.find(x=>x.t>=cast.t+cast.delay-.0001).units[0].mp,22);
}
console.log('장비 36종 1,296쌍, 지정 조합 12개 양방향 자동 승급, 3칸, 회전판, 중복 요청, 저장·복원, 선생님 19명 AI 및 신규 장비 5종 실전 효과 검증 완료');
