// 쌤토체스 · 모든 시간은 내부에서 60틱/초. 리플레이에만 초 단위를 쓴다.
// 이름은 화면 표시용이고 게임 상태에는 T01~T14 순서의 0 기반 번호만 사용한다.
const palette = {
  기술가정: ['#0E9A9A','#5FD6D2','#086363'], 체육: ['#E2641A','#FFA05C','#96400D'],
  음악: ['#D63F8C','#FF8CC4','#8C245A'], 수학: ['#2F74E0','#7FB2FF','#1C4A96'],
  사회: ['#C08400','#FFC94A','#7A5400'], 국어: ['#D9483F','#FF8A7A','#8E2A25'],
  영어: ['#7D52E6','#B79CFF','#4B2F99'], 역사: ['#9A5A22','#D9A05B','#5F3512'],
  과학: ['#16996A','#5FE0A8','#0C6145'], 일본어: ['#4C62D8','#93A4FF','#2D3C91'],
};

export const T = [
  // 이름, 과목, 역할, 칭호, 스킬, 설명, 체력, 공격력, 방어력, 최대 마나, 사거리, 초당 공격 횟수, 동작 프레임
  ['요리장','기술가정','지원','온기의 요리장','든든한 한 끼','체력 비율이 가장 낮은 아군의 체력을 300 회복하고 4초간 공격 속도를 30% 높입니다.',590,54,22,65,3,.68,18,9,40,16],
  ['승부사','체육','돌격','코트의 승부사','스매시','대상에게 230의 피해를 주고 1.5초간 기절시킵니다.',800,72,32,72,1,.75,16,7,36,20],
  ['지휘자','음악','지원','전장의 지휘자','합창 지휘','5초간 아군 전체의 공격 속도를 40% 높입니다.',610,60,22,72,3,.7,18,8,40,14],
  ['사수','수학','사격','거듭제곱의 사수','거듭제곱','대상에게 150의 피해를 줍니다. 같은 전투에서 쓸 때마다 피해가 1.5배로 커집니다.',480,67,15,79,4,.75,16,8,32,16],
  ['설계자','수학','사격','이등분의 설계자','이등분','체력이 가장 많이 남은 적에게 현재 체력의 30%에 160을 더한 만큼 피해를 줍니다.',510,63,18,90,3,.7,18,9,40,22],
  ['수호자','사회','탱커','세계의 수호자','모둠 활동','자신과 옆 칸의 아군에게 4초간 피해를 240 막는 보호막을 씌웁니다.',910,50,46,90,1,.6,18,9,36,14],
  ['검객','국어','돌격','붓끝의 검객','논설문','대상에게 240의 피해를 주고 4초간 방어력을 절반으로 낮춥니다.',790,76,34,72,1,.72,16,7,36,18],
  ['낭송가','국어','지원','운율의 낭송가','시 낭송','아군 전체의 체력을 180 회복합니다.',570,54,21,85,3,.68,18,9,44,18],
  ['화자','영어','사격','메아리의 화자','Speak Up!','음파가 적 3명에게 차례로 튕기며 각각 180의 피해를 줍니다.',500,64,15,84,4,.74,16,7,36,16],
  ['감독관','영어','탱커','침묵의 감독관','Listening Test','옆 칸의 모든 적에게 90의 피해를 주고 1.5초간 기절시킵니다.',915,52,45,90,1,.62,18,9,36,16],
  ['발굴자','역사','돌격','시간의 발굴자','연표 쌓기','대상에게 150의 피해를 줍니다. 쓸 때마다 이번 전투에서 공격력이 25%씩 오릅니다.',735,70,30,58,1,.8,14,6,28,12],
  ['연금술사','과학','사격','반응의 연금술사','화학 반응','대상과 그 옆 칸의 모든 적에게 각각 210의 피해를 줍니다.',535,61,17,93,3,.72,18,9,40,18],
  ['방벽','과학','탱커','반작용의 방벽','작용 반작용','4초간 피해를 230 막는 보호막을 얻고 옆 칸의 모든 적에게 그 절반만큼 피해를 줍니다.',895,53,43,82,1,.65,16,7,32,12],
  ['카드명수','일본어','사격','카드의 명수','카루타 카드','남은 체력 비율이 가장 낮은 적 3명에게 각각 165의 피해를 줍니다.',475,59,17,87,4,.79,14,6,34,14],
].map(([name,subject,role,title,skill,desc,hp,atk,armor,mana,range,speed,attackFrames,hitFrame,skillFrames,castFrame],id)=>{
  const [color,light,dark]=palette[subject];
  return {id,name,subject,role,title,skill,desc,color,light,dark,hp,atk,armor,mana,range,speed,attackFrames,hitFrame,skillFrames,castFrame};
});

export const TRAITS = [
  ['국어과','전투 시작 시 아군 전체 마나 +40',[6,7]],
  ['수학과','아군 전체 치명타 확률 +35% · 치명타 피해 1.8배',[3,4]],
  ['외국어','아군 전체 공격 속도 증가 · 2명 +15%, 3명 +35%',[8,9,13]],
  ['과학·기술','아군 전체 스킬 위력 증가 · 2명 +20%, 3명 +40%',[11,12,0]],
  ['사회·역사','아군 전체 최대 체력 +15%',[5,10]],
  ['예체능','적 처치 시 아군 전체가 최대 체력의 12% 회복',[1,2]],
  ['이공계 특강','수학·과학 선생님의 공격력 +35%',[3,4,11,12]],
  ['박자와 분수','수학·음악 선생님의 스킬 마나 소모량 −40%',[3,4,2]],
  ['운동 역학','과학·체육 선생님의 공격 속도 +40%',[11,12,1]],
  ['고전 읽기','국어·역사 선생님의 최대 체력 +30%, 방어력 +15',[6,7,10]],
  ['번역 수업','국어·일본어 선생님의 치명타 확률 +40%',[6,7,13]],
  ['세계 시민','영어·사회 선생님이 최대 체력의 30%만큼 보호막을 두르고 시작합니다. 8초간 유지됩니다.',[8,9,5]],
  ['살림 경제','기술가정·사회 선생님을 함께 출전시키면 라운드 종료 시 골드 +1',[0,5]],
].map(([name,desc,ids],i)=>({name,desc,ids,need:2,max:i===2||i===3?3:2,
  subjects:[...new Set(ids.map(id=>T[id].subject))],fusion:i>=6}));

// 교과 조합은 다른 선생님 수, 융합 조합은 다른 과목 수를 센다.
export function traits(board) {
  const roster = new Set();
  for(const u of board) if (u && T[u.id]) roster.add(u.id);
  return TRAITS.map(({ids,fusion})=>{
    const match=ids.filter(id=>roster.has(id));
    return fusion ? new Set(match.map(id=>T[id].subject)).size : match.length;
  });
}

export const PERKS = [
  ['health','아침 체조','아군 전체의 최대 체력이 18% 증가합니다.'],
  ['armor','안전 교육','아군 전체의 방어력이 22 증가합니다.'],
  ['power','심화 수업','아군 전체의 공격력이 22% 증가합니다.'],
  ['haste','속독 훈련','아군 전체의 공격 속도가 20% 증가합니다.'],
  ['magic','교재 연구','스킬로 주는 피해와 회복량, 보호막이 25% 증가합니다.'],
  ['start','예습의 힘','아군 전체가 마나 32를 더 얻고 전투를 시작합니다.'],
  ['crit','집중 수업','아군 전체의 치명타 확률이 27%p 증가합니다. 치명타는 기본 공격 피해의 1.8배입니다.'],
  ['lifesteal','급식 시간','기본 공격으로 적의 체력을 깎은 만큼의 38%를 회복합니다.'],
  ['barrier','준비물 검사','아군 전체가 10초간 최대 체력의 21%만큼 보호막을 얻습니다.'],
  ['focus','오답 노트','기본 공격을 할 때마다 마나를 5 더 얻습니다.'],
  ['pierce','핵심 정리','기본 공격이 상대 방어력의 65%를 무시합니다.'],
  ['rescue','보충 수업','선생님마다 체력이 40% 아래로 떨어지면 최대 체력의 24%를 한 번 회복합니다.'],
].map(([id,name,desc])=>({id,name,desc}));

export const MONSTERS = Object.fromEntries([
  ['doze','졸음 구름','#93A9BD',280,30,8,1,.61,14,7],
  ['plane','종이비행기','#D8D2BD',225,37,4,3,.72,12,6],
  ['phone','울리는 휴대폰','#55606E',810,102,30,1,.73,16,8],
  ['chat','잡담 메아리','#B58BD0',710,135,18,4,.74,14,7],
  ['hw','밀린 숙제 더미','#8D7A5A',2200,185,38,1,.66,20,10],
  ['eve','방학 전날','#C9506A',6200,460,48,1,.77,20,10],
].map(([key,name,color,hp,atk,armor,range,speed,attackFrames,hitFrame],i)=>{
  const id=-i-1;
  return [id,{id,key,name,color,light:color,dark:color,hp,atk,armor,range,speed,attackFrames,hitFrame,mana:0,role:'몬스터'}];
}));

// 몬스터 배치도 적군이 바라보는 방향의 첫 줄부터 시작한다.
const waves = {
  1: [[3,-1]],
  2: [[2,-1],[11,-2]],
  6: [[1,-3],[5,-3],[16,-4],[18,-4]],
  11: [[1,-5],[3,-5],[5,-5],[10,-2],[15,-4],[19,-4]],
  16: [[3,-6],[1,-5],[5,-5],[16,-4],[18,-4],[24,-4]]
};
export function monsterBoard(round) {
  const board=Array(28).fill(null);
  for (const [pos,id] of waves[round]||waves[1]) board[pos]={id,star:1};
  return board;
}

// odd-r 행을 축 좌표로 변환한다. 180° 반대편 칸은 55-cell이다.
const cells=Array.from({length:56},(_,i)=>i);
const row=p=>Math.floor(p/7);
const px=p=>p%7+.5*(row(p)&1);
const q=p=>p%7-Math.floor(row(p)/2);
const D=cells.map(i=>cells.map(j=>{
  const x=q(i)-q(j), y=row(i)-row(j);
  return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y));
}));
const adjacent=cells.map(i=>cells.filter(j=>D[i][j]===1));
const STEP=18, LIMIT=24*60;
// 스킬 발동부터 도달까지의 틱 수. T12는 18프레임에 던지고 26프레임에 폭발한다.
const FLIGHT=[18,0,0,9,0,0,0,24,9,0,0,16,0,15];

function seedStream(seed) {
  let n=2166136261;
  for (const c of String(seed)) n=Math.imul(n^c.charCodeAt(0),16777619);
  return ()=>{
    n=(n+0x6D2B79F5)|0;
    let x=Math.imul(n^(n>>>15),1|n);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}

function team(player) {
  const board=player.monster?monsterBoard(player.monster):player.board;
  return {board,b:traits(board),perks:new Set(player.perks||[])};
}

function spawn(s,side,p,card,uid) {
  const {id,star=1}=card;
  const data=id<0?MONSTERS[id]:T[id];
  const {b,perks}=s;
  const has=id=>perks.has(id);
  const combo=i=>b[i]>=2&&TRAITS[i].ids.includes(id);
  const scale=star===3?3.24:star===2?1.8:1;
  const maxHp=Math.round(data.hp*scale*(1+(b[4]>=2 ? 0.15 : 0)+(combo(9) ? 0.3 : 0)+(has('health') ? 0.18 : 0)));
  const maxMp=Math.ceil(data.mana*(combo(7) ? 0.6 : 1));
  const cell=side?27-p:28+p;
  return {
    uid,side,id,star,data,perks,cell,origin:cell,moveEnd:0,hp:maxHp,maxHp,maxMp,
    mp:Math.min(maxMp, (b[0]>=2?40:0)+(has('start')?32:0)),
    atk:Math.round(data.atk*scale)*(1+(combo(6) ? 0.35 : 0)+(has('power') ? 0.22 : 0)),
    armor:data.armor+(combo(9)?15:0)+(has('armor')?22:0),
    crit:Math.min(1,(b[1]>=2 ? 0.35 : 0)+(combo(10) ? 0.4 : 0)+(has('crit') ? 0.27 : 0)),
    power:1+(b[3]>=3 ? 0.4 : b[3]>=2 ? 0.2 : 0)+(has('magic') ? 0.25 : 0),
    rate:1+(b[2]>=3 ? 0.35 : b[2]>=2 ? 0.15 : 0)+(combo(8) ? 0.4 : 0)+(has('haste') ? 0.2 : 0),
    rescued:false,song:0,soup:0,stun:0,broken:0,guard:combo(11),shield:0,layers:[],
    casts:0,target:null,active:null,attackReady:0,
  };
}

// 너비 우선 탐색으로 우회로까지 확인한다. 아군 뒤에 막히더라도 돌아서 공격할 칸을 찾는다.
function stepToward(u,foes,taken,rand) {
  const queue=[u.cell],first=new Int8Array(56);
  first.fill(-1);
  first[u.cell]=u.cell;
  const parity=rand()<.5;
  for(let i=0;i<queue.length;i++) {
    const cell=queue[i], list=adjacent[cell];
    for(let j=0;j<list.length;j++){
      const n=list[parity?j:list.length-1-j];
      if(first[n]!==-1||taken[n]) continue;
      first[n]=i?first[cell]:n;
      if(foes.some(v=>v.hp>0&&D[n][v.cell]<=u.data.range)) return first[n];
      queue.push(n);
    }
  }
  return -1;
}

const byRatio=(a,b)=>a.hp*b.maxHp-b.hp*a.maxHp;
const byDist=origin=>(a,b)=>D[origin.cell][a.cell]-D[origin.cell][b.cell]||a.hp-b.hp;
function skillTargets(u,target,friends,foes) {
  const nearby=v=>D[u.cell][v.cell]===1;
  switch(u.id) {
    case 0: return [friends.sort(byRatio)[0]];
    case 2: case 7: return friends;
    case 4: return [foes.sort((a,b)=>b.hp-a.hp)[0]];
    case 5: return [u,...friends.filter(nearby)];
    case 8: {
      const chain=[target];
      while (chain.length<3 && chain.length<foes.length)
        chain.push(foes.filter(v=>!chain.includes(v)).sort(byDist(chain[chain.length-1]))[0]);
      return chain;
    }
    case 9: return foes.filter(nearby);
    case 11: return [target,...foes.filter(v=>D[target.cell][v.cell]===1)];
    case 12: return [u,...foes.filter(nearby)];
    case 13: return foes.sort(byRatio).slice(0,3);
    default: return [target];
  }
}

// record=false면 화면에 나오지 않는 대전에서 같은 규칙으로 계산만 한다.
export function fight(a,b,seed=1,record=true) {
  const rand=seedStream(seed);
  const sides=[team(a),team(b)], units=[], armies=[[],[]], taken=new Uint8Array(56);
  sides.forEach((s,side)=>s.board.forEach((card,p)=>{
    if(!card||p>=28) return;
    const u=spawn(s,side,p,card,units.length);
    units.push(u); armies[side].push(u); taken[u.cell]=1;
  }));
  const remaining=armies.map(group=>group.length);
  const frames=[],events=[],schedule=[],ready=[];
  let tick=0;
  function emit(type,from,to,value=0,extra) {
    if(!record) return;
    const e={t:tick/60,type,from:from.uid,to:to.uid,value,id:from.id,star:from.star,...extra};
    events.push(e);
    return e;
  }
  function snapshot() {
    frames.push({t:tick/60,units:units.map(u=>{
      const {uid,id,star,side,cell,origin,hp,maxHp,mp,maxMp,shield}=u;
      const y=row(cell), x=cell%7, f=Math.max(0,(u.moveEnd-tick)/STEP);
      return {uid,id,star,side,x,y,hp,maxHp,mp,maxMp,shield,
        px:px(cell)+(px(origin)-px(cell))*f, py:y+(row(origin)-y)*f,
        moving:f>0&&hp>0,stunned:u.stun>tick,boosted:u.soup>tick||u.song>tick||u.id===10&&u.casts>0,
        broken:u.broken>tick};
    })});
  }
  function later(delta,fn) {
    if(!delta) return fn();
    const t=tick+delta;
    if(t<=LIMIT) (schedule[t]??=[]).push(fn);
  }
  function wake(u,t) {
    if(t<=LIMIT) (ready[t]??=[]).push(u);
  }
  function barrier(u,v,amount,seconds) {
    if(v.hp<=0) return;
    const value=Math.round(amount);
    const layer={left:value,end:tick+60*seconds};
    v.layers.push(layer);
    v.layers.sort((a,b)=>a.end-b.end);
    v.shield+=value;
    emit('shield',u,v,value,{duration:seconds});
    later(60*seconds,()=>{
      if(layer.left && v.hp>0) {
        v.shield-=layer.left;
        v.layers.splice(v.layers.indexOf(layer),1);
        layer.left=0;
      }
    });
  }
  function heal(u,v,amount) {
    if(v.hp<=0) return;
    const gain=Math.min(v.maxHp-v.hp,Math.round(amount));
    if(gain>0) {
      v.hp+=gain;
      emit('heal',u,v,gain);
    }
  }
  function charge(u,amount) {
    if(u.hp>0&&u.maxMp) u.mp=Math.min(u.maxMp,u.mp+amount);
  }
  function damage(u,v,amount,skill=false,crit=false) {
    if(v.hp<=0) return;
    const armor=v.armor*(v.broken>tick ? 0.5 : 1)*(!skill&&u.perks.has('pierce') ? 0.35 : 1);
    const raw=Math.max(1,Math.round(amount*(skill?1:100/(100+armor))));
    let loss=raw;
    while(v.layers.length&&loss>0) {
      const l=v.layers[0], blocked=Math.min(l.left,loss);
      v.shield-=blocked; l.left-=blocked; loss-=blocked;
      if(!l.left) v.layers.shift();
    }
    const dealt=Math.min(v.hp,loss);
    v.hp-=dealt;
    emit('hit',u,v,raw,{skill,crit,blocked:raw-loss});
    if(!skill&&u.perks.has('lifesteal')) heal(u,u,.38*dealt);
    if(v.hp===0) {
      cancelWindup(v);
      taken[v.cell]=0;
      remaining[v.side]--;
      emit('death',u,v);
      if(sides[u.side].b[5]>=2) for(const mate of armies[u.side]) heal(u,mate,.12*mate.maxHp);
    } else {
      charge(v,Math.min(18,Math.ceil(90*raw/v.maxHp)));
      if(!v.rescued&&v.hp<.4*v.maxHp&&v.perks.has('rescue')) {
        v.rescued=true;
        heal(v,v,.24*v.maxHp);
      }
    }
  }
  function cancelWindup(v) {
    // 이미 날아간 투사체는 적중한다. 아직 준비 중인 동작만 끊는다.
    if(v.active) {
      if(v.active.type==='skill') charge(v,v.maxMp);
      if(record) v.active.event.cancelAt=tick/60;
      v.active=null;
    }
  }
  function stun(u,v) {
    if(v.hp<=0) return;
    v.stun=tick+90;
    cancelWindup(v);
    emit('stun',u,v,1.5,{duration:1.5});
  }
  function resolveSkill(u,targets,flight,interval) {
    const n=u.casts++;
    const power=u.power;
    if(u.id===10) u.atk+=.25*u.baseAtk;
    for(let i=0;i<targets.length;i++) {
      const v=targets[i];
      later(flight+i*interval,()=>{
        if(v.hp<=0) return;
        const hit=base=>damage(u,v,base*power,true);
        switch(u.id) {
          case 0: heal(u,v,300*power); v.soup=tick+240; break;
          case 1: hit(230); stun(u,v); break;
          case 2: v.song=tick+300; break;
          case 3: hit(150*1.5**n); break;
          case 4: hit(v.hp*.3+160); break;
          case 5: barrier(u,v,240*power,4); break;
          case 6: hit(240); v.broken=tick+240; break;
          case 7: heal(u,v,180*power); break;
          case 8: hit(180); break;
          case 9: hit(90); stun(u,v); break;
          case 10: hit(150); break;
          case 11: hit(210); break;
          case 12: if(v===u) barrier(u,v,230*power,4); else hit(115); break;
          case 13: hit(165); break;
        }
      });
    }
  }
  function act(u) {
    if(!u.hp) return;
    if(tick<u.stun) return wake(u,u.stun);
    const foes=armies[1-u.side].filter(v=>v.hp>0);
    if(!foes.length) return;
    const d=u.data;
    const valid=v=>v?.hp>0&&D[u.cell][v.cell]<=d.range;
    if(!valid(u.target)) u.target=foes.filter(valid).sort(byDist(u))[0];
    const target=u.target;
    if(!target) {
      const dest=stepToward(u,foes,taken,rand);
      if(dest===-1) return wake(u,tick+6);
      taken[u.cell]=0; taken[dest]=1;
      u.origin=u.cell; u.cell=dest; u.moveEnd=tick+STEP;
      return wake(u,u.moveEnd);
    }
    const canCast=u.maxMp>0&&u.mp>=u.maxMp;
    const healer=u.id===0||u.id===7;
    const skill=canCast && (!healer || armies[u.side].some(v=>v.hp>0&&v.hp<v.maxHp));
    if(!skill&&tick<u.attackReady) return wake(u,Math.min(tick+6,u.attackReady));
    const haste=u.rate+(u.song>tick ? 0.4 : 0)+(u.soup>tick ? 0.3 : 0)+(tick>=900 ? 0.65 : 0);
    const speed=skill?1:Math.min(2,haste);
    const windup=Math.round((skill?d.castFrame:d.hitFrame)*2/speed);
    const length=Math.round((skill?d.skillFrames:d.attackFrames)*2/speed);
    const flight=skill ? FLIGHT[u.id] : (d.range>1 ? 9 : 0);
    const interval=skill&&u.id===8?7:0;
    const type=skill?'skill':'attack';
    let targets=skill ? skillTargets(u,target,armies[u.side].filter(v=>v.hp>0),foes) : [target];
    const event=emit(type,u,targets[0]||target,0,record?{
      delay:windup/60,flight:flight/60,duration:length/60,interval:interval/60,
      targets:targets.map(v=>v.uid)
    }:null);
    const action={type,event};
    u.active=action;
    if(skill) u.mp=0;
    else u.attackReady=tick+Math.round(60/(d.speed*haste));
    later(windup,()=>{
      if(!u.hp||u.active!==action) return;
      u.active=null;
      if(skill) {
        const alive=foes.filter(v=>v.hp>0);
        if(!alive.length) {
          if(record) event.cancelAt=tick/60;
          return;
        }
        const focus=valid(target)?target:alive.filter(valid).sort(byDist(u))[0];
        if(!focus && ![0,2,4,5,7,12,13].includes(u.id)) {
          charge(u,u.maxMp);
          if(record) event.cancelAt=tick/60;
          return;
        }
        targets=skillTargets(u,focus,armies[u.side].filter(v=>v.hp>0),alive);
        if(record) {
          event.targets=targets.map(v=>v.uid);
          event.to=event.targets[0]??u.uid;
        }
        resolveSkill(u,targets,flight,interval);
      } else {
        if(!valid(target)) {
          u.attackReady=tick;
          if(record) event.cancelAt=tick/60;
          return;
        }
        const crit=rand()<u.crit;
        const amount=u.atk*(crit?1.8:1);
        charge(u,u.perks.has('focus')?23:18);
        later(flight,()=>damage(u,target,amount,false,crit));
      }
    });
    wake(u,tick+length);
  }

  for(const u of units) {
    u.baseAtk=u.atk;
    if(u.guard) barrier(u,u,u.maxHp*.3,8);
    if(u.perks.has('barrier')) barrier(u,u,u.maxHp*.21,10);
    wake(u,0);
  }

  for(;tick<=LIMIT;tick++) {
    if(schedule[tick]) for(const callback of schedule[tick]) callback();
    const end=!remaining[0]||!remaining[1]||tick===LIMIT;
    const batch=ready[tick];
    if(!end&&batch) {
      // 한 틱에 같은 칸을 노리거나 동시에 행동할 때 선공 팀이 고정되지 않는다.
      for(let i=batch.length-1;i>0;i--) {
        const j=Math.floor(rand()*(i+1));
        [batch[i],batch[j]]=[batch[j],batch[i]];
      }
      for(const u of batch) act(u);
    }
    if(record&&(tick%6===0||end)) snapshot();
    if(end) break;
  }

  // 종이 울리면 준비 중인 동작을 끊고, 팀별 남은 체력 비율의 합을 비교한다.
  for(const u of units) cancelWindup(u);
  const score=armies.map(group=>group.reduce((sum,u)=>sum+Math.round(u.hp/u.maxHp*10000),0));
  const winner=score[0]===score[1]?-1:score[0]>score[1]?0:1;
  return {winner,remaining,duration:tick/60+1,frames,events};
}
