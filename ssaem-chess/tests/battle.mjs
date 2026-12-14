import {strict as assert} from 'node:assert';
import {T, MONSTERS, TRAITS, PERKS, fight, traits, monsterBoard} from '../battle.js';
const cards=ids=>ids.map(id=>({id,star:1}));
const team=(ids,perks=[])=>({board:cards(ids),perks});
assert.equal(T.length,19);
assert.equal(TRAITS.length,19);
assert.equal(PERKS.length,new Set(PERKS.map(p=>p.id)).size);
assert.deepEqual(traits(cards([3,3,4])),[0,2,0,0,0,0,1,1,0,0,0,0,0,0,1,0,0,0,0]);
assert.deepEqual(traits(cards(T.map(x=>x.id))),TRAITS.map(x=>x.max));
assert.deepEqual(traits(cards([0,0,5])),[0,0,0,1,1,0,0,0,0,0,0,1,2,0,0,0,0,1,0]);
assert.deepEqual([1,2,6,11,16].map(x=>monsterBoard(x).filter(Boolean).length),[1,2,4,6,6]);
assert.equal(new Set([1,2,6,11,16].flatMap(round=>monsterBoard(round).filter(Boolean).map(z=>z.id))).size,6);
assert.equal(fight(team([]),team([])).winner,-1);
assert.equal(fight(team([2]),team([])).winner,0);
assert.equal(fight(team([]),team([2])).winner,1);
assert.equal(fight(team([]),{monster:1}).winner,1);
for(let star=1;star<=3;star++){
  const x=fight({board:[{id:5,star}]},team([0]));
  assert.equal(x.frames[0].units[0].hp,Math.round(T[5].hp*1.8**(star-1)));
}
for(const {id} of T) {
  assert.equal(fight(team([id]),{monster:1}).winner,0,'doze failed by T'+(id+1));
}
const levels=team([6,7,10,5,8,9,3,2,0]);
const first=fight(levels,team([0])).frames[0].units;
assert.equal(first[0].mp,24);
assert.equal(first[0].maxHp,Math.round(T[6].hp*1.32));
assert.equal(first[6].maxMp,Math.ceil(T[3].mana*.75));
assert.equal(first[4].shield,0); // The hybrid gets attack and skill power.
assert.equal(first[5].shield,Math.round(first[5].maxHp*.18));

const start=performance.now();
let seed=123;
const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0) / 2**32);
const pick=(n)=>Math.floor(rnd()*n);
function randomSide(n) {
  const board=Array(28).fill(null), perks=[];
  while(n-->0){
    let i=pick(board.length);
    while(board[i]) i=pick(board.length);
    board[i]={id:pick(T.length),star:1+(rnd()<.5?0:rnd()<.7?1:2)};
  }
  for(let i=0;i<3;i++){
    const p=PERKS[pick(PERKS.length)].id;
    if(!perks.includes(p)) perks.push(p);
  }
  return {board,perks};
}
const casted=new Set(), allHits=new Set(), lengths=[], ends=[0,0,0];
let ties=0;
for(let i=0;i<1200;i++) {
  const n=1+pick(9),a=randomSide(n),b=i%5?randomSide(n):{monster:[1,2,6,11,16][pick(5)]};
  const orig=JSON.stringify([a,b]);
  const r=fight(a,b,i,true);
  const quick=fight(a,b,i,false);
  assert.equal(orig,JSON.stringify([a,b]));
  assert.deepEqual(quick,{...r,events:[],frames:[]});
  if(i%20===0) assert.deepEqual(fight(a,b,i,true),r);
  assert(r.duration>0&&r.duration<=25);
  lengths.push(r.duration);
  if(i%5) ends[r.winner+1]++;
  if(r.duration===25) ties++;
  const last=r.frames.at(-1);
  assert.equal(last.t+1,r.duration);
  for(const side of [0,1]){
    const alive=last.units.filter(u=>u.hp>0&&u.side===side);
    assert.equal(r.remaining[side],alive.length);
    assert.equal(r.remainingCost[side],alive.reduce((s,u)=>s+(u.id<0?0:3**u.star),0));
  }
  for(let f=0;f<r.frames.length;f++) {
    const frame=r.frames[f];
    if(f>0) assert(frame.t>r.frames[f-1].t);
    const occupied=new Set();
    for(const u of frame.units) {
      assert.equal(u,frame.units[u.uid]);
      assert(u.x>=0&&u.x<=6&&u.y>=0&&u.y<=7);
      assert(u.hp>=0&&u.hp<=u.maxHp&&u.mp>=0&&u.mp<=u.maxMp&&u.shield>=0);
      assert(Number.isFinite(u.px)&&Number.isFinite(u.py));
      if(u.hp>0) {
        const pos=7*u.y+u.x;
        assert(!occupied.has(pos));
        occupied.add(pos);
      }
    }
  }
  let prev=-1;
  for(const e of r.events) {
    assert(e.t>=prev && e.t<=last.t);
    assert(last.units[e.from]&&last.units[e.to]);
    assert(Number.isFinite(e.value));
    prev=e.t;
    if(e.type==='attack'||e.type==='skill') {
      assert(e.duration>=e.delay);
      for(const uid of e.targets) assert(last.units[uid]);
      if(e.type==='skill'&&!e.cancelAt) {
        casted.add(e.id);
        assert.equal(e.delay,T[e.id].castFrame/30);
        assert.equal(e.duration,T[e.id].skillFrames/30);
      }
    }
    if(e.type==='hit') allHits.add(e.id);
  }
}
console.log({hits:[...allHits].sort((a,b)=>a-b),skills:[...casted].sort((a,b)=>a-b),mean:lengths.reduce((a,b)=>a+b)/lengths.length, cap:ties, pvp:ends, elapsed:performance.now()-start});
assert.equal(casted.size,T.length);
assert.equal(allHits.size,T.length+6);

for (const t of T) {
 const p=team([t.id],['start','focus']);
 const q=team([5,12],['health']);
 const r=fight(p,q,987);
 const sk=r.events.filter(e=>e.type==='skill'&&e.from===0);
 console.log(t.name,r.duration,sk.map(e=>[e.t.toFixed(1),e.targets]),r.events.filter(e=>e.type==='hit'&&e.from===0&&e.skill).map(e=>e.value));
}
