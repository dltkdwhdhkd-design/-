import assert from 'node:assert/strict';
import {T,teacherAtStar,fight,formationShieldPct} from '../battle.js';

// Check every base stat independently of class bonuses, gear and star scaling.
const base=[[590,22],[825,32],[610,22],[510,16],[510,18],[910,46],[790,34],
  [570,21],[500,15],[960,47],[510,15],[535,17],[840,36],[505,18],[930,45],
  [490,16],[610,19],[555,17],[820,32]];
assert.equal(base.length,T.length);
for(const [id,[hp,armor]] of base.entries())for(const star of [1,2,3]){
  const u=teacherAtStar(id,star);
  assert.equal(u.hp,Math.round(hp*[1,1.8,3.24][star-1]));
  assert.equal(u.armor,armor+4*(star-1));
}
const squad=n=>{
  const board=Array(28).fill(null);
  for(let i=0;i<n;i++)board[27-i]={id:2,star:1+i%3};
  return {board,bench:Array(9).fill({id:1,star:3})};
};
for(const [left,right,pct] of [[6,6,0],[7,6,3],[6,7,3],[7,7,6],[8,8,12],[8,9,15],[9,9,18]]){
  const a=squad(left),b=squad(right);
  assert.equal(formationShieldPct(a,b),pct);
  const result=fight(a,b,12);
  assert.deepEqual(fight(a,b,12,false),{...result,events:[],frames:[]});
  const init=result.frames[0].units;
  assert.equal(init.length,left+right);
  for(const u of init)assert.equal(u.shield,Math.round(u.maxHp*pct/100));
  assert.equal(result.events.filter(e=>e.type==='shield'&&e.duration===3&&e.t===0).length,pct?left+right:0);
  assert(result.frames.find(f=>f.t===3).units.every(u=>u.shield===0));
}
const large=squad(9);
for(const enemy of [{monster:16},{...squad(9),practice:true}]){
  assert.equal(formationShieldPct(large,enemy),0);
  assert(fight(large,enemy).frames[0].units.every(u=>u.shield===0));
}
// Verify that each shield expires independently even with extra HP and a perk.
large.perks=['health','barrier'];
const replay=fight(large,squad(9),19);
const unit=replay.frames[0].units[0];
const other=Math.round(unit.maxHp*.21);
assert.equal(unit.shield,other+Math.round(unit.maxHp*.18));
assert.equal(replay.frames.find(f=>f.t===3).units[0].shield,other);
console.log('19명 체력·방어력, 대전 인원별 양 팀 보호막, 만료 및 몬스터전 제외 확인');
