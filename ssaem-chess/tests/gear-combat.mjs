import assert from 'node:assert/strict';
import {fight,teacherAtStar,gearDescription,itemById,previewBoard} from '../battle.js';
import {damageSummary,analysisView,practice} from '../damage.js';
import {inventory} from '../bonusUI.js';
import {action,create} from '../game.js';
function team(cards,star=2){
  const board=Array(28).fill(null);
  for(const [i,id,item,item2] of cards)board[i]={id,star,item,item2};
  return {board};
}
const solo=(id,item,item2,star=2)=>team([[3,id,item,item2]],star);
const dummies=(...slots)=>({...team(slots.map(i=>[i,5])),practice:true});
function run(a,b=dummies(2,3,4)){
  const r=fight(a,b,321);
  assert.deepEqual(fight(a,b,321,false),{...r,frames:[],events:[]});
  return r;
}
const hits=r=>r.events.filter(e=>e.from===0&&e.type==='hit');
const gear=(r,kind)=>hits(r).filter(e=>e.kind===kind);
for(const [id,item,kind,scale] of [[12,'sweep','sweep',.45],[12,'fork','sweep',.90],[3,'split','split',.30],[3,'fork','split',.60]]){
  const a=solo(id,item),r=run(a),baseline=run(solo(id));
  const extra=gear(r,kind),first=hits(r).slice(0,3);
  assert.equal(new Set(first.map(e=>e.to)).size,3);
  assert(first.every(e=>e.t===first[0].t));
  assert.equal(extra.length,2*r.events.filter(e=>e.type==='attack'&&e.from===0&&e.t+e.delay+e.flight<=12).length);
  assert(extra.every(e=>e.value===Math.round(teacherAtStar(id,2).atk*scale/1.3)&&!e.crit&&!e.skill&&!e.reaction));
  assert(!r.events.some(e=>e.type==='stun'||e.type==='slow'));
  assert.deepEqual(r.frames.map(f=>f.units[0].mp),baseline.frames.map(f=>f.units[0].mp));
  assert.equal(gear(run(a,dummies(3)),kind).length,0);
  assert.equal(gear(run(a,dummies(3,27)),kind).length,0);
  assert.equal(gear(run(a,dummies(1,2,3,4,5)),kind).filter(e=>e.t===first[0].t).length,2);
  const summary=damageSummary(r,0,1);
  assert.equal(summary.teams[0][0].gearDamage,extra.reduce((s,e)=>s+e.value,0));
  assert(analysisView(summary).includes('장비 추가 피해'));
  assert(practice(id,2,[item],3).gearDamage>0);
  assert.equal(practice(id,2,[item],1).gearDamage,0);
  if(item==='fork'){
    assert.deepEqual(hits(run(solo(id,item,kind))),hits(r));
    assert.deepEqual(practice(id,2,['sweep','split']),practice(id,2,['fork']));
  }
}
// Primary damage is unchanged, even on crits and alternating enhanced punches.
for(const [id,key] of [[12,'sweep'],[3,'split']]){
  const r=run({...solo(id,'fork','lens'),perks:['crit']});
  const extra=gear(r,key);
  assert.equal(new Set(extra.map(e=>e.value)).size,1);
  assert(hits(r).some(e=>e.crit));
  assert(!extra.some(e=>e.crit));
  const self=previewBoard(solo(id,id===3?'sweep':'split'))[3];
  assert.equal(self.bonus.atk,.12);
  assert(!self.bonus.sweep&&!self.bonus.split);
}
// In a real fight extra hits do not feed mana, trigger life steal or charge a coil.
{
  const vs=team([[2,5,'coil'],[3,5],[4,5,'coil']]);
  const r=run(solo(12,'fork','flask'),vs);
  const first=hits(r)[0],plain=run(solo(12,undefined,'flask'),vs);
  for(const e of gear(r,'sweep').filter(e=>e.t===first.t)){
    const frame=r.frames.find(f=>f.t>=e.t);
    assert.equal(frame.units[e.to].mp,plain.frames.find(f=>f.t>=e.t).units[e.to].mp);
  }
  for(const e of r.events.filter(e=>e.type==='heal'&&e.from===0)){
    const main=hits(r).find(h=>h.t===e.t&&!h.kind&&!h.skill);
    assert(main&&e.value<=Math.round(.22*(main.hpBefore-main.hpAfter)));
  }
  assert(!r.events.some(e=>e.type==='gear'&&e.kind==='discharge'&&e.t<2));
}
for(const [item,pct] of [['coil',.05],['resonance',.08]]){
  const r=run(solo(5,item),team([[2,5],[3,5],[4,5]]));
  const contact=r.events.filter(e=>e.to===0&&e.type==='hit'&&!e.skill);
  const pulse=gear(r,'discharge');
  assert(pulse.length);
  assert.equal(pulse[0].t,contact[2].t);
  assert.equal(pulse[0].value,Math.round(teacherAtStar(5,2).hp*pct));
  assert(!gear(r,'echoHit').length);
  if(item==='resonance')assert.deepEqual(hits(run(solo(5,item,'coil'),team([[2,5],[3,5],[4,5]]))),hits(r));
}
for(const star of [1,2,3])for(const [item,amounts] of [['echo',[80,120,192]],['resonance',[140,210,336]]]){
  const r=run(solo(4,item,undefined,star));
  const extra=gear(r,'echoHit');
  assert(extra.length);
  assert(extra.every(e=>e.value===amounts[star-1]&&e.skill));
  assert.equal(extra[0].to,hits(r)[0].to);
  assert(!gear(r,'discharge').length);
  assert(!r.events.some(e=>e.type==='gear'&&e.kind==='split'));
  if(item==='resonance')assert.deepEqual(hits(run(solo(4,item,'echo',star))),hits(r));
}
for(const [first,next,product] of [['sweep','split','fork'],['coil','echo','resonance']]){
  const g=create(['하나','둘'],41,false),p=g.players[0];
  p.board=team([[3,12,first],[17,3]]).board;p.items=[next];
  const desc=id=>gearDescription(itemById(product),teacherAtStar(id,2));
  assert(inventory(p,3,true).includes(desc(12)));
  for(const cmd of [{type:'equip',to:3,i:0},{type:'unequip',i:3,slot:0},{type:'equip',to:17,i:0}])
    assert.equal(action(g,0,cmd),undefined);
  assert.equal(p.board[17].item,product);
  assert(inventory(p,17,true).includes(desc(3)));
  assert.notEqual(desc(3),desc(12));
}
console.log('범위 평타·추가 사격·방전·메아리, 역할 변경, 피해 통계와 중복 발동 검증 완료');
