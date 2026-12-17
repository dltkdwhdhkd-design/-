import assert from 'node:assert/strict';
import {T,TRAITS} from '../battle.js';
import {create} from '../game.js';
import {shopHint,options,preview,nextTier,changes} from '../planner.js';
import {guide} from '../guide.js';
const p=create(['A','B'],4834,false,false).players[0];
p.board.fill(null); p.bench.fill(null);
const one=id=>({id,star:1});
p.board[0]=one(14);p.board[23]=one(15);p.level=3;
p.bench[1]=one(17);p.shop=[16,17,18,12,7];
const original=JSON.stringify(p);
assert.equal(shopHint(p,17).count,1);
assert.equal(shopHint(p,14),null);
assert.equal(options(p,one(17))[0].slot,24);
assert.equal(options(p,one(18))[0].slot,3);
assert.deepEqual(changes(p,one(17),0).loss,[1]);
assert.deepEqual(changes(p,one(17),0).gain,[14]);
assert(preview(p,1,24).includes('뒤 두 줄에서 공격력·스킬 피해 +8%'));
assert.match(preview(p,1,0),/방어력 \+16/);
assert.match(preview(p,1,0),/약화/);
assert.equal(nextTier(1,2),4);assert.equal(nextTier(2,3),4);
assert.equal(nextTier(2,4),5);
{
  const q={...p,level:4,board:[6,7,14].map(one),bench:[one(3)],shop:[]};
  assert.match(preview(q,0,24),/국어·수학 추가 효과 발동/);
  q.board.push(one(3));q.bench=[one(0)];
  assert.match(preview(q,0,0),/국어·수학 추가 효과 해제/);
  q.board=[8,9,13].map(one);
  assert.deepEqual(changes(q,one(16),24).gain,[2]);
}
assert.equal(nextTier(2,5),5);
for(const t of T){
  const page=guide('unit',t.id,3);
  assert(page.body.includes(t.name)&&page.body.includes(t.weapon));
  for(const pos of options(p,one(t.id)))assert(pos.slot>=0&&pos.slot<28);
}
for(const [i,t] of TRAITS.entries())assert(guide('synergy',i).body.includes(t.desc));
assert.equal(JSON.stringify(p),original);
p.level=2;assert(!shopHint(p,17));
assert.equal(options(p,one(17)).length,2);
console.log('19 teacher previews, tier progression, substitution gains/losses and no speculative mutations');
