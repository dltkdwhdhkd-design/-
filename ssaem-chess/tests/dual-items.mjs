import assert from 'node:assert/strict';
import {T,GEAR_KEYS,equipment,itemById,combineResult} from '../battle.js';
import {ITEMS,create,action,advanceCarousel,startBattle,finishBattle,nextRound} from '../game.js';
import {storePractice,readPractice,resumePractice} from '../practice.js';

const ids=ITEMS.map(o=>o.id);
const newGame=()=>create(['나','친구'],79,false);
const ok=(g,a)=>assert.equal(action(g,0,a),undefined);
function reject(g,a){
  const before=structuredClone(g);
  assert.equal(typeof action(g,0,a),'string');
  assert.deepEqual(g,before);
}
function inventory(p){
  const gear=p.items.slice();
  for(const u of p.board.concat(p.bench)){
    if(!u)continue;
    const slots=[u.item,u.item2,u.item3].filter(Boolean);
    assert.equal(new Set(slots).size,slots.length);
    assert(slots.every((id,i)=>u[GEAR_KEYS[i]]===id),'장비가 빈칸 없이 순서대로 장착되어야 합니다.');
    assert.deepEqual(equipment(u),slots,'장비 중복 또는 유효하지 않은 아이템');
    gear.push(...slots);
  }
  return gear.sort();
}
assert.deepEqual(GEAR_KEYS,['item','item2','item3']);
assert.equal(new Set(ids).size,20);
const draws=new Set();
for(let seed=1;seed<=72;seed++){
  const g=create(['가','나'],seed,false,true);
  const offers=g.carousel.map(c=>c.item);
  assert.equal(offers.length,9);
  assert.equal(new Set(offers).size,9);
  offers.forEach(id=>draws.add(id));
}
assert.deepEqual([...draws].sort(),ids.slice().sort());
{
  const g=create(Array.from({length:16},(_,i)=>'교실'+i),671,false,true);
  assert.equal(new Set(g.carousel.map(slot=>slot.item)).size,17);
}

// A single item is always in the first slot. Each ordered pair is valid.
for(const a of ids)for(const b of ids){
  if(a===b)continue;
  const g=newGame(),p=g.players[0],u=p.board[24]={id:3,star:1};
  const c=ids.find(id=>id!==a&&id!==b);
  p.items=[a,b,c,b];
  const original=inventory(p);
  ok(g,{type:'equip',to:24,i:0,slot:1});
  assert.deepEqual(u,{id:3,star:1,item:a});
  reject(g,{type:'unequip',i:24,slot:1});
  ok(g,{type:'equip',to:24,i:0,slot:1});
  assert.deepEqual(equipment(u),[a,b]);
  reject(g,{type:'equip',to:24,i:1,slot:0});
  reject(g,{type:'equip',to:24,i:1,slot:1});
  ok(g,{type:'equip',to:24,i:0,slot:1});
  assert.deepEqual(equipment(u),[a,c]);
  assert.deepEqual(p.items,[b,b]);
  ok(g,{type:'equip',to:24,i:1,slot:0});
  assert.deepEqual(equipment(u),[b,c]);
  assert.deepEqual(p.items,[b,a]);
  ok(g,{type:'move',from:24,to:28});
  ok(g,{type:'unequip',i:28});
  assert.equal(u.item,c);
  assert.equal('item2' in u,false);
  assert.deepEqual(p.items,[b,a,b]);
  ok(g,{type:'equip',to:28,i:1,slot:1});
  ok(g,{type:'unequip',i:28,slot:1});
  assert.deepEqual(equipment(u),[c]);
  ok(g,{type:'equip',to:28,i:1,slot:1});
  assert.deepEqual(inventory(p),original);
  ok(g,{type:'sell',i:28});
  assert.deepEqual(p.items.slice().sort(),original);
}
// Every ordering of three different items, from the first empty slot to
// replacement, compaction, a bench transfer and sale. No position is special.
let permutations=0;
for(const a of ids)for(const b of ids)for(const c of ids){
  if(a===b||a===c||b===c)continue;
  const g=newGame(),p=g.players[0],u=p.board[4]={id:18,star:2};
  const d=ids.find(id=>![a,b,c].includes(id));
  p.items=[a,b,c,d];
  ok(g,{type:'equip',i:0,to:4,slot:2});
  assert.equal(u.item,a);
  ok(g,{type:'equip',i:0,to:4,slot:2});
  assert.equal(u.item2,b);
  ok(g,{type:'equip',i:0,to:4});
  assert.deepEqual(equipment(u),[a,b,c]);
  const slot=permutations++%3;
  const worn=[a,b,c];
  ok(g,{type:'equip',i:0,to:4,slot});
  assert.deepEqual(p.items,[worn[slot]]);
  worn[slot]=d;
  assert.deepEqual(equipment(u),worn);
  ok(g,{type:'move',from:4,to:28});
  ok(g,{type:'unequip',i:28,slot});
  worn.splice(slot,1);
  assert.deepEqual(equipment(u),worn);
  assert(!('item3' in u));
  ok(g,{type:'equip',i:1,to:28});
  assert.equal(u.item3,d);
  assert.deepEqual(inventory(p),[a,b,c,d].sort());
  ok(g,{type:'sell',i:28});
  assert.deepEqual(p.items.slice().sort(),[a,b,c,d].sort());
}
assert.equal(permutations,6840);
{
  const g=newGame(),p=g.players[0];
  p.board[3]={id:3,star:2,item:'quill',item2:'marker',item3:'flask'};
  p.items=['charm','quill','marker','flask'];
  for(const slot of [-1,3,.1,'1',null,true,{},[],NaN]){
    reject(g,{type:'equip',to:3,i:0,slot});
    reject(g,{type:'unequip',i:3,slot});
  }
  for(const slot of [0,1,2])for(const i of [1,2,3])reject(g,{type:'equip',to:3,i,slot});
  ok(g,{type:'equip',to:3,i:0});
  assert.deepEqual(equipment(p.board[3]),['charm','marker','flask']);
  assert.equal(p.items[0],'quill');
  ok(g,{type:'ready'});
  reject(g,{type:'equip',to:3,i:0,slot:1});
  reject(g,{type:'unequip',i:3,slot:0});
}

// A packed bench can still promote a unit. Keep each copy of duplicate
// equipment exactly once across the final unit and the backpack.
for(const source of ['shop','draft']){
  const g=newGame(),p=g.players[0];
  g.carousel=[];
  g.phase='result';g.round=4;p.hp=42;
  nextRound(g);
  const {id,item}=g.carousel[0];
  if(source==='shop')advanceCarousel(g,200);
  p.board.fill(null);
  p.bench=Array.from({length:9},(_,i)=>({id:(id+i+1)%T.length,star:1}));
  p.board[3]={id,star:2,item:'marker',item2:'quill'};
  p.bench[0]={id,star:1,item:'lens',item2:'ink'};
  p.bench[1]={id,star:1,item:'quill',item2:'ribbon'};
  p.bench[2]={id,star:2,item:'ink',item2:'badge',item3:'memo'};
  p.shop[0]=id;
  const before=inventory(p);
  if(source==='shop'){
    p.shop[1]=(id+5)%T.length;
    reject(g,{type:'buy',i:1});
    ok(g,{type:'buy',i:0});
  }else{
    ok(g,{type:'pick',i:0});
    advanceCarousel(g,g.draft.arrive);
    assert.equal(g.draft.converted,false);
    before.push(item);
  }
  assert.deepEqual(p.board[3],{id,star:3,item:'marker',item2:'quill',item3:'ink'});
  assert.deepEqual(inventory(p),before.sort());
}
for(const scenario of ['new','empty','duplicate','distinct','third','overflow']){
  const g=newGame(),p=g.players[0];
  g.phase='result';g.round=4;g.carousel=[];p.hp=1;
  nextRound(g);
  const {id,item}=g.carousel[0],[first,second,third]=ids.filter(x=>x!==item);
  if(scenario!=='new'){
    p.board[4]={id,star:1};
    if(scenario!=='empty')p.board[4].item=scenario==='duplicate'?item:first;
    if(scenario==='third'||scenario==='overflow')p.board[4].item2=second;
    if(scenario==='overflow')p.board[4].item3=third;
    p.bench[2]={id,star:1};
  }
  const before=inventory(p);
  ok(g,{type:'pick',i:0});
  advanceCarousel(g,g.draft.arrive);
  assert.deepEqual(inventory(p),before.concat(item).sort());
  if(scenario==='new')assert.deepEqual(p.bench[0],{id,star:1,item});
  else if(scenario==='third')assert.deepEqual(equipment(p.board[4]),[first,second,item]);
  else if(scenario==='overflow')assert.deepEqual(equipment(p.board[4]),[first,second,third]);
  else assert.deepEqual(equipment(p.board[4]),scenario==='distinct'?[first,item]:[item]);
  assert.deepEqual(p.items,scenario==='duplicate'||scenario==='overflow'?[item]:[]);
}

// With a full set of components each teacher makes their own upgrade first.
// Multiple copies must neither stall the bot nor consume extra materials.
for(const t of T){
  const g=newGame(),p=g.players[0];
  p.bot=true;p.gold=0;
  p.board[3]={id:t.id,star:1};
  assert.equal(new Set(t.recommend).size,3);
  p.items=ids.filter(id=>!t.recommend.includes(id)).concat(t.recommend.slice().reverse().flatMap(id=>[id,id]));
  const before=inventory(p);
  startBattle(g);
  const worn=equipment(p.board.find(Boolean));
  assert.equal(worn[0],t.upgrade);
  assert.equal(worn.length,3);
  const after=inventory(p);
  const spent=after.filter(id=>itemById(id).parts);
  assert.deepEqual(spent.sort(),worn.filter(id=>itemById(id).parts).sort());
  for(const id of after.filter(id=>!itemById(id).parts)){
    assert(before.includes(id));
    before.splice(before.indexOf(id),1);
  }
  for(const id of spent){
    const parts=itemById(id).parts;
    for(let n=0;n<2;n++){
      const i=before.findIndex(part=>parts.includes(part));
      assert(i>=0);
      before.splice(i,1);
    }
  }
  assert.deepEqual(before,[]);
  // Without a matching pair the original recommendations keep their order.
  for(let i=0;i<t.recommend.length;i++){
    const g=newGame(),p=g.players[0];
    p.bot=true;p.gold=0;
    p.board[3]={id:t.id,star:1};
    const order=[];
    for(const id of t.recommend.slice(i))if(!order.some(x=>combineResult(x,id)))order.push(id);
    p.items=order.slice().reverse();
    startBattle(g);
    assert.deepEqual(equipment(p.board.find(Boolean)),order);
  }
}

// When the new item is not a personal recommendation, the bot still
// distinguishes basic attacks, offensive spells, utility and defense.
for(const [item,preferred,other] of [
  ['flask','돌격','지원'],['ruler','평타형','지원'],['bell','평타형','탱커'],
  ['prism','스킬형','지원'],['memo','지원','돌격'],['flag','지원','돌격'],
  ['mat','탱커','지원'],['kit','탱커','지원']
]){
  const g=newGame(),p=g.players[0];
  const teacher=role=>T.find(t=>(t.role===role||t.style===role)&&!t.recommend.includes(item));
  const best=teacher(preferred),alternative=teacher(other);
  assert(best&&alternative,item);
  p.bot=true;p.gold=0;p.level=2;
  p.board[3]={id:alternative.id,star:1};
  p.board[4]={id:best.id,star:1};
  p.items=[item];
  startBattle(g);
  assert.equal(p.board.find(u=>u?.item===item)?.id,best.id,item);
}

// The PvE reward checks all three slots.
for(const third of ids){
  const g=create(['가','나'],73,false,true);
  advanceCarousel(g,200);
  const p=g.players[0],[missing,first,second]=ids.filter(id=>id!==third);
  p.board.fill(null);
  p.board[3]={id:3,star:3,item:first,item2:second,item3:third};
  p.items=ids.filter(id=>![missing,first,second,third].includes(id));
  startBattle(g);finishBattle(g);
  assert.equal(p.last.item,missing);
  assert.deepEqual(inventory(p),ids.slice().sort());
}
// Practice checkpoints must round-trip old and new cards, bench gear and
// the loadouts recorded at the time of a previous fight.
{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const storage=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)
  }});
  try{
    const g=create(['나'],17,true,true);
    advanceCarousel(g,200);
    const p=g.players[0];
    const s={mode:'solo',match:g,total:45,rate:1,elapsed:()=>8};
    const u=p.board.find(Boolean);
    p.bench[8]={id:4,star:2,item:'prism',item2:'memo',item3:'mat'};
    p.items=['kit','flag'];
    for(const gear of [['marker'],['marker','watch'],['marker','watch','ruler']]){
      gear.forEach((id,i)=>u[GEAR_KEYS[i]]=id);
      const record={round:1,summary:{teams:[[{id:u.id,star:1,gear}],[]]}};
      assert(storePractice(s,[record]));
      const saved=readPractice();
      assert.deepEqual(saved.rounds[0].units[0].gear,gear);
      const restored={mode:'solo',epoch:0,setClock(){this.anchor=10},rateForPhase:()=>1,sync(){}};
      resumePractice(restored,saved);
      assert.deepEqual(restored.match.players[0],p);
    }
    const key=[...storage.keys()][0],good=storage.get(key);
    for(const change of [
      d=>{d.g.players[0].bench[8].item3='unknown'},
      d=>{d.g.players[0].board.find(Boolean).item3='marker'},
      d=>{delete d.g.players[0].board.find(Boolean).item2},
      d=>{d.rounds[0].summary.teams[0][0].gear.push('kit')}
    ]){
      const bad=JSON.parse(good);
      change(bad);
      storage.set(key,JSON.stringify(bad));
      assert.equal(readPractice(),null);
    }
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  }
}
console.log('장비 20종의 6,840가지 배치, 이중 승급, 회전판, 몬스터 보상, 선생님 19명 AI 장비 검증 완료');
