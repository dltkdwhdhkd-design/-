import assert from 'node:assert/strict';
import {T,fight} from '../battle.js';

// T01~T19. 기본 공격 및 스킬의 전체 길이와 발동 시점은 30fps, 투사체 비행은 60틱 기준이다.
const expected=[
  ['신주희','기술가정','지원','대형 국자','든든한 한 끼',18,9,40,16,18],
  ['장유진','체육','돌격','전투 라켓','스매시',16,7,36,20,0],
  ['김태규','음악','지원','지휘봉과 오선 리본','합창 지휘',18,8,40,14,0],
  ['황민지','수학','사격','삼각자 활','거듭제곱',16,8,32,16,9],
  ['민정은','수학','사격','대형 컴퍼스','이등분',18,9,40,22,0],
  ['정선민','사회','탱커','지구본 방패와 의사봉 망치','모둠 활동',18,9,36,14,0],
  ['이진우','국어','돌격','먹물 붓 검','논설문',16,7,36,18,0],
  ['장예원','국어','지원','떠 있는 시집과 깃펜','시 낭송',18,9,44,18,24],
  ['배혜진','영어','사격','확성기 캐논','Speak Up!',16,7,36,16,9],
  ['김혜진','영어','탱커','스피커 타워 방패','Listening Test',18,9,36,16,0],
  ['변하다','역사','돌격','쌍 청동 단검','연표 쌓기',14,6,28,12,0],
  ['안정효','과학','사격','둥근바닥 플라스크와 시험관 벨트','화학 반응',18,9,40,18,16],
  ['이상조','과학','돌격','양손 전자석 건틀릿','작용 반작용',16,7,32,12,0],
  ['야기우라','일본어 원어민','사격','히라가나 카루타 카드','카루타 카드',14,6,34,14,15],
  ['남정삼','수학','탱커','정육각 방패','정육면체 결계',18,9,38,16,0],
  ['황석중','수학','사격','각도기 지팡이','포물선',20,10,44,19,18],
  ['최희경','일본어','지원','단어장과 종이학','종이학 편지',18,8,40,16,14],
  ['조홍범','미술','사격','넓적붓과 팔레트','무지개 덧칠',16,7,36,15,10],
  ['강미정','영어','돌격','알파벳 스탬프','Perfect!',16,7,36,17,0]
];
const team=(ids,star=2,perks=[])=>({board:ids.map(id=>({id,star})),perks});
const match=(ids,defense=team([5,5,5]))=>fight(team(ids,3,['focus','start']),defense,12);
const ticks=seconds=>Math.round(seconds*60);
const actions=(events,type)=>events.filter(e=>e.type===type&&e.cancelAt==null);
const impact=e=>ticks(e.t+e.delay+e.flight);
function checkVariants(events) {
  const next={attack:0,skill:0};
  for(const e of events) if(Object.hasOwn(next,e.type)){
    assert.equal(e.variant,next[e.type]);
    if(e.cancelAt==null) next[e.type]++;
  }
}

assert.equal(T.length,expected.length);
assert.equal(T[13].subject,'일본어');
for(const field of ['name','alias','weapon','attackDesc','motionDesc']) {
  assert.equal(new Set(T.map(t=>t[field])).size,T.length);
  for(const t of T) assert(t[field]?.trim()&&!/[<>]/.test(t[field]));
}

for(const [id,t] of T.entries()) {
  const [name,subjectLabel,role,weapon,skill,attackFrames,hitFrame,skillFrames,castFrame,flight]=expected[id];
  assert.deepEqual([t.id,t.name,t.subjectLabel,t.role,t.weapon,t.skill],[id,name,subjectLabel,role,weapon,skill]);
  if(id!==13) assert.equal(t.subject,t.subjectLabel);
  for(const field of ['age','gender','sex']) assert(!Object.hasOwn(t,field));

  const replay=match([id]);
  const events=replay.events.filter(e=>e.from===0);
  checkVariants(events);
  const [attack]=actions(events,'attack');
  const [cast]=actions(events,'skill');
  assert.deepEqual([attack.duration,attack.delay,attack.flight],[attackFrames/30,hitFrame/30,t.range>1?9/60:0],name);
  assert.deepEqual([cast.duration,cast.delay,cast.flight],[skillFrames/30,castFrame/30,flight/60],name);
  assert.equal(cast.interval,id===8?7/60:0);
  assert.equal(attack.aim,attack.to);
  assert.equal(replay.frames[0].units[cast.aim].side,1);
  const basics=events.filter(e=>e.type==='hit'&&!e.skill);
  assert.equal(ticks(basics[0].t),impact(attack));
  assert.equal(basics[0].to,attack.to);
  assert.equal(basics.filter(e=>ticks(e.t)===impact(attack)).length,1);

  const effects=events.filter(e=>!['counter','pool'].includes(e.type)&&e.kind!=='counter'&&e!==cast&&e.t>=cast.t&&ticks(e.t)<ticks(cast.t+cast.duration));
  const after=replay.frames.find(f=>ticks(f.t)>=impact(cast)).units;
  for(const e of effects){
    const i=cast.targets.indexOf(e.to);
    assert(i>=0);
    assert.equal(ticks(e.t),impact(cast)+i*ticks(cast.interval),name);
    if(e.type==='hit') assert(e.skill);
    if(e.type==='stun') assert.equal(e.duration,id===18?1.2:id===1 ? .8 : 1.7);
    if(e.type==='shield') assert.equal(e.duration,4);
  }
  const values=type=>effects.filter(e=>e.type===type).map(e=>e.value);
  const hits=(...expectedHits)=>assert.deepEqual(values('hit'),expectedHits,name);
  const boosted=speed=>{
    assert(after[0].boosted);
    const next=actions(events,'attack').find(e=>e.t>cast.t);
    assert.equal(ticks(next.duration),Math.round(2*attackFrames/speed));
  };
  switch(id){
    case 0: {
      const heal=effects.find(e=>e.type==='heal');
      assert.deepEqual(values('heal'),[138]);
      assert.equal(heal.hpAfter,after[0].maxHp); // excess recovery is capped
      boosted(1.4); break;
    }
    case 1: hits(695); assert.deepEqual(values('stun'),[.8]); break;
    case 2: boosted(1.5); break;
    case 3:
      assert.deepEqual(events.filter(e=>e.type==='hit'&&e.skill).slice(0,2).map(e=>e.value),[300,450]);
      break;
    case 4:
      assert.notEqual(cast.to,attack.to);
      hits(Math.round(replay.frames[0].units[cast.to].hp*.32+560)); break;
    case 5: assert.deepEqual(values('shield'),[540]); break;
    case 6: hits(480,312); assert(after[cast.to].broken&&!after[cast.targets[1]].broken); break;
    case 7: assert.deepEqual(values('heal'),[330]); break;
    case 8: // Two completed attacks empower this 3-star cast by 14%.
      hits(318,318,318); assert.equal(new Set(cast.targets).size,3); break;
    case 9: hits(205,205,205); assert.deepEqual(values('stun'),[1.7,1.7,1.7]); break;
    case 10: hits(390); assert.deepEqual(basics.slice(0,5).map(e=>e.value),[104,140,140,140,177]); break;
    case 11: hits(403,403,403); break;
    case 12: hits(235,235,235); assert.deepEqual(values('shield'),[410]); break;
    case 13: hits(170,170,170); assert.deepEqual(cast.targets,[attack.to,1,2]); break;
  }
}

// 아군 대상 스킬을 쓸 때도 적을 향하는 방향은 유지한다.
for(const id of [0,2,5,7]){
  const {events,frames}=match([id,5,5]);
  const cast=actions(events,'skill').find(e=>e.from===0);
  assert.equal(frames[0].units[cast.aim].side,1);
  assert(cast.targets.every(uid=>frames[0].units[uid].side===0));
  if(id===0) assert.deepEqual(cast.targets,[2]);
  if(id===5) assert.deepEqual(cast.targets,[0,2]);
  if(id===2||id===7) assert.deepEqual(cast.targets,[0,1,2]);
  if(id===2) assert(frames.find(f=>ticks(f.t)>=impact(cast)).units.slice(0,3).every(u=>u.boosted));
}

// 스매시와 기본 공격의 준비 도중 기절하면 각 동작의 차례가 그대로 남는다.
const interrupted=fight(team([1],3,['focus','start']),team([9,1,1],1,['focus','start']),4).events.filter(e=>e.from===0);
checkVariants(interrupted);
for(const type of ['attack','skill']) {
  const canceled=interrupted.find(e=>e.type===type&&e.cancelAt!=null);
  assert(canceled&&actions(interrupted,type).some(e=>e.t>=canceled.cancelAt&&e.variant===canceled.variant));
}
console.log('T01~T19 이름, 과목, 역할, 장비, 기본 공격, 스킬, 동작 프레임과 중단 처리 검증 완료');
