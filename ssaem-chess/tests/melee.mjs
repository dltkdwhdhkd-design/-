import assert from 'node:assert/strict';
import {T,traits,previewBoard,fight} from '../battle.js';

const card=(id,star=1,items=[])=>({id,star,item:items[0],item2:items[1],item3:items[2]});
function side(star=1,items=[],ally){
  const board=Array(28).fill(null);
  board[3]=card(12,star,items);
  if(ally!=null)board[26]=card(ally);
  return {board};
}
const dummy={practice:true,board:Array(28).fill(null)};
dummy.board[3]=card(5);
const hits=r=>r.events.filter(e=>e.type==='hit'&&e.from===0&&!e.skill);
const stats=p=>{
  const r=fight(p,dummy,701),a=hits(r);
  assert.deepEqual(fight(p,dummy,701,false),{...r,frames:[],events:[]});
  const loss=a.reduce((sum,e)=>sum+e.hpBefore-e.hpAfter,0);
  return [a.length,loss];
};

const t=T[12];
assert.deepEqual([t.name,t.role,t.range,t.style],['이상조','돌격',1,'평타형']);
assert.deepEqual(t.recommend,['quill','marker','flask']);

// The PE unit joins from the back. Count only the science unit's hits,
// including their boosted basic attacks. Another scientist cannot unlock it.
const single=side(),pair=side(1,[],1),sameSubject=side(1,[],11);
assert.equal(traits(pair.board)[8],2);
assert.equal(traits(sameSubject.board)[8],1);
assert.equal(previewBoard(single)[3].rate,1);
assert.equal(previewBoard(sameSubject)[3].rate,1);
assert.equal(previewBoard(pair)[3].rate,1.4);
assert.equal(previewBoard(pair)[26].rate,1.4);
assert.deepEqual(stats(single),[15,738]);
assert.deepEqual(stats(pair),[20,976]);
assert.deepEqual(stats(side(1,t.recommend,1)),[25,1485]);

// Verify the actual unassisted shield and shock, not just the guide's description.
for(const [star,hp,atk,armor,shock,shield] of [
  [1,840,50,36,95,170],[2,1512,90,40,150,265],[3,2722,162,44,235,410]
]){
  const unit=previewBoard(side(star))[3];
  assert.deepEqual([unit.maxHp,unit.atk,unit.armor,unit.mp],[hp,atk,armor,10+3*(star-1)]);
  const {events}=fight(side(star),dummy,701);
  assert.equal(events.find(e=>e.type==='hit'&&e.skill).value,shock);
  assert.equal(events.find(e=>e.type==='shield').value,shield);
}

// Start with enough mana to inspect eight strikes after the first release.
// The skill charges four basics. Ribbon applies only to the first two.
for(const ribbon of [false,true]){
  const r=fight(side(1,ribbon?['note','ribbon']:['note']),dummy,701);
  const shield=r.events.find(e=>e.type==='shield');
  assert.equal(shield.value,170);
  assert.equal(shield.duration,4);
  const shock=r.events.find(e=>e.type==='hit'&&e.skill);
  assert.equal(shock.t,shield.t);
  assert.equal(shock.value,95);
  assert(!shock.reaction);
  const a=hits(r);
  assert.deepEqual(a.filter(e=>e.t<shield.t).map(e=>e.value),[38,54,38,54,38,54,38]);
  assert.deepEqual(a.filter(e=>e.t>shield.t).map(e=>e.value),ribbon?[116,83,70,50,54,38,54,38]:[70,50,70,50,54,38,54,38]);
  for(const [n,e] of a.entries())assert.equal(!!e.reaction,n%2===1);
}

// The extra damage is physical and can crit. It never counts as a
// separate hit, so mana, equipment and the two-hit cycle advance once.
{
  const r=fight(side(2,['note','lens']),dummy,701);
  const a=hits(r),shield=r.events.find(e=>e.type==='shield');
  assert(a.some(e=>e.crit&&e.reaction));
  let charged=0;
  for(const [i,e] of a.entries()){
    const boosted=e.t>shield.t&&charged++<4;
    const factor=(i%2?1.45:1)*(e.crit?1.8:1)*(boosted?1.35:1);
    assert.equal(e.value,Math.round(Math.round(t.atk*1.8)*factor/1.3));
  }
  assert.equal(a.length,r.events.filter(e=>e.type==='attack'&&e.cancelAt==null).length);
}

// A charged hit heals once from actual HP lost. A full shield catch
// consumes the swing but cannot feed the flask.
{
  const b={board:Array(28).fill(null)};
  b.board[3]=card(5,2);
  const r=fight(side(2,['flask']),b,77);
  const reactions=hits(r).filter(e=>e.reaction);
  const healing=e=>r.events.find(h=>h.from===0&&h.type==='heal'&&h.t===e.t);
  assert.equal(healing(reactions[0]).value,Math.round(reactions[0].value*.22));
  const absorbed=reactions.find(e=>e.blocked===e.value);
  assert(absorbed);
  assert.equal(healing(absorbed),undefined);
}

// A stun cancels the fourth swing, then the next valid attack must still
// have the left-hand animation and carry the reaction bonus.
{
  const b={board:Array(28).fill(null)};
  b.board[3]=card(1,2,['bell']);
  const r=fight(side(2),b,77);
  const a=r.events.filter(e=>e.type==='attack'&&e.from===0);
  const canceled=a.findIndex(e=>e.cancelAt!=null);
  assert(canceled>=0);
  assert.equal(a[canceled].variant,3);
  assert.equal(a[canceled+1].variant,3);
  const e=hits(r)[3];
  assert(e.reaction);
  assert(Math.abs(e.t-a[canceled+1].t-a[canceled+1].delay)<1e-6);
}
console.log('이상조의 운동 역학, 교대 공격, 작용 반작용, 연계 리본, 치명타, 기절 후 강화 공격 검증 완료');
{
  const {practice}=await import('../damage.js');
  const solo=practice(12,1,[],1),pe=practice(12,1,[],1,true);
  assert.deepEqual([solo.attacks,solo.basic,pe.attacks,pe.basic],[15,738,20,976]);
  assert.equal(practice(12,1,[],1).attacks,15);
  assert.equal(practice(12,1,t.recommend,1,true).basic,1485);
}
