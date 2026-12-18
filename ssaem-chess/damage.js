import {T,ALL_ITEMS,GEAR_KEYS,MONSTERS,itemById,equipment,combineResult,partnerFor,gearDescription,recipeFor,fight,teacherAtStar} from './battle.js';
import {icon} from './icons.js';
const info=id=>id<0?MONSTERS[id]:T[id];
const num=x=>Math.round(x).toLocaleString('ko-KR');
const portrait=(id,star)=>id<0?'':`<img src="art/t${String(id+1).padStart(2,'0')}_s${star}.webp" alt="">`;
const loadout=ids=>ids.filter(Boolean).map(i=>itemById(i).name).join(' + ')||'장비 없음';
const dealers=['meleeBasic','meleeSkill','rangedBasic','rangedSkill','hybrid'].flatMap(job=>T.filter(t=>t.job===job));
const basicItems=ALL_ITEMS.filter(o=>!o.parts),upgrades=ALL_ITEMS.filter(o=>o.parts);
const trials=12,cache=new Map(),timelines=new WeakMap();

// Use the same post-mitigation events as the HP bars. Absorbed damage and overkill do not count.
export function damageSummary(replay,side,round,spectating=false){
  const units=replay.frames[0].units.map(u=>({
    side:u.side,id:u.id,star:u.star,gear:equipment(u),basic:0,skill:0,casts:0,attacks:0,received:0,healing:0,total:0,
    absorbed:0,guards:0,stuns:0,mana:0,haste:0,healed:0,
    ...(u.openingSpeed!=null?{openingSpeed:u.openingSpeed,mpGain:u.mpGain,exercise:u.exercise}:{}),
    silence:0,slow:0,cleanse:0,resist:0,ambush:0,counter:0,gearDamage:0
  }));
  // One recipient can be affected repeatedly. Count board pieces, not teacher IDs.
  const recipients=units.map(()=>({haste:new Set(),heal:new Set()}));
  for(const e of replay.events){
    const a=units[e.from],b=units[e.to];
    if(e.type==='hit'){
      const loss=Math.max(0,e.hpBefore-e.hpAfter);
      a[e.skill?'skill':'basic']+=loss;a.total+=loss;b.received+=loss;
      if(e.kind==='counter'||e.kind==='ambush')a[e.kind]+=loss;
      if(e.kind==='split'||e.kind==='sweep'||e.kind==='echoHit'||e.kind==='discharge')a.gearDamage+=loss;
      if(e.covered!=null)b.guards++;
      // Credit only shield HP actually spent, to the unit that granted each layer.
      if(e.blockedBy)for(const [source,amount] of e.blockedBy)units[source].absorbed+=amount;
    }else if(e.type==='heal'){
      a.healing+=e.value;
      a.healed=recipients[e.from].heal.add(e.to).size;
    }else if(e.type==='haste')a.haste=recipients[e.from].haste.add(e.to).size;
    else if(e.type==='mana')a.mana+=e.value;
    else if(e.type==='stun')a.stuns++;
    else if(e.type==='silence'||e.type==='slow'||e.type==='cleanse'||e.type==='resist')a[e.type]++;
    else if((e.type==='attack'||e.type==='skill')&&e.cancelAt==null&&e.t+e.delay<=replay.duration+.0001)
      a[e.type==='attack'?'attacks':'casts']++;
  }
  return {round,spectating,teams:[side,1-side].map(i=>units.filter(u=>u.side===i).sort((a,b)=>b.total-a.total))};
}
// Presets are lists of drops. Apply their legal pairs just as equipping them would.
function presetGear(gear){
  const worn=[];
  for(const id of gear){
    if(!id||worn.includes(id))continue;
    const slot=worn.findIndex(other=>combineResult(other,id));
    if(slot<0)worn.push(id);
    else worn[slot]=combineResult(worn[slot],id).id;
  }
  return worn;
}
export function practice(id,star,gear,targets=3,exercise=false,rear=false){
  const dive=id===10&&rear;
  const card={id,star};
  presetGear(gear).forEach((id,i)=>{card[GEAR_KEYS[i]]=id});
  // Empty dropdowns and reversed ingredient order produce the same result.
  const key=[id,star,targets,+exercise,+dive,...equipment(card).sort()].join('/');
  if(cache.has(key))return cache.get(key);
  const a={board:Array(28).fill(null)},b={practice:true,exercise,board:Array(28).fill(null)};
  a.board[dive?24:3]=card;
  for(const i of targets===3?[2,3,4]:[3])b.board[dive?14+i:i]={id:dive?3:5,star:1};
  const avg={basic:0,skill:0,casts:0,attacks:0,total:0,gearDamage:0};
  if(dive)avg.ambush=0;
  for(let k=0;k<trials;k++){
    const replay=fight(a,b,701+k);
    // Store release times from one actual run, never a fabricated average
    // timeline. Additional bolts, canceled actions and dead targets do not
    // count as extra attacks.
    if(k===0)timelines.set(avg,replay.events
      .filter(e=>e.from===0&&e.cancelAt==null&&e.t+e.delay<=replay.duration+.0001&&(e.type==='attack'||e.type==='skill'))
      .map(e=>[e.type,e.t+e.delay]));
    const row=damageSummary(replay,0).teams[0][0];
    for(const field in avg)avg[field]+=row[field];
  }
  for(const f in avg)avg[f]/=trials;
  // Preserve a visible total equal to the sum of both rounded components.
  avg.basic=Math.round(avg.basic);avg.skill=Math.round(avg.skill);avg.total=avg.basic+avg.skill;
  cache.set(key,avg);
  return avg;
}
const count=n=>Number(n.toFixed(1));
function bar(row,top){
  const {basic,skill,total}=row,w=100/Math.max(top,1),pct=total?Math.round(100*basic/total):0;
  return `<div class="dm-track"><i style="width:${basic*w}%"></i><i style="width:${skill*w}%"></i></div>
    <div class="dm-split"><span>평타 ${num(basic)} · ${pct}%</span><span>스킬 ${num(skill)} · ${total?100-pct:0}%</span></div>`;
}
export function analysisView(last){
  const max=Math.max(1,...last.teams.flat().map(u=>u.total));
  const team=(rows,k)=>{
    const title=k?'상대':last.spectating?'관전 팀':'아군';
    const sum=key=>num(rows.reduce((a,u)=>a+u[key],0));
    const shields=rows.length&&rows.every(u=>u.absorbed!=null)?`<span>보호막 흡수 <b>${sum('absorbed')}</b></span>`:'';
    return `<section><h3>${title}<b>총 피해 ${sum('total')}</b></h3>
      <div class="dm-aid"><span>실제 회복 <b>${sum('healing')}</b></span>${shields}</div>${rows.map(u=>{
      const t=info(u.id);
      const stats=[];
      const add=(label,value,suffix='')=>{
        // Earlier saved rounds have damage and healing only.
        if(value!=null)stats.push(`<span>${label} <b>${num(value)}${suffix}</b></span>`);
      };
      if(u.healing||[0,7,16].includes(u.id))add('실제 회복',u.healing);
      if(u.id===7)add('회복 대상',u.healed,'명');
      if(u.id===0||u.id===2)add('공속 강화',u.haste,'명');
      if(u.id===16)add('마나 공급',u.mana);
      if(u.absorbed||u.id===5||u.id===14)add('보호막 흡수',u.absorbed);
      if(u.stuns||u.id===9)add('기절 적중',u.stuns,'회');
      if(u.silence)add('침묵',u.silence,'회');
      if(u.slow)add('공속 감소',u.slow,'회');
      if(u.cleanse)add('정화',u.cleanse,'회');
      if(u.resist)add('제어 방어',u.resist,'회');
      if(u.ambush)add('후열 기습',u.ambush);
      if(u.counter)add('반격 피해',u.counter);
      if(u.gearDamage)add('장비 추가 피해',u.gearDamage);
      if(u.guards)add('호위',u.guards,'회');
      if(t.job==='tank')add('받은 피해',u.received);
      const details=[t.job!=='tank'&&'받은 피해 '+num(u.received),u.id>=0&&'평타 '+num(u.attacks)+'회',u.id>=0&&'스킬 '+num(u.casts)+'회'].filter(Boolean);
      return `<article><header>${portrait(u.id,u.star)}<div><strong>${t.name}</strong> <em>${u.id<0?'':'★'.repeat(u.star)}</em> <span>${t.shortRole||''}</span>
        <small>${u.id<0?'몬스터':loadout(u.gear)}</small></div><b><small>피해</small>${num(u.total)}</b></header>
        ${stats.length?`<div class="dm-stats" data-role="${t.job||'monster'}">${stats.join('')}</div>`:''}
        ${u.openingSpeed!=null?`<div class="dm-speed">${u.exercise?'<b>운동 역학</b> · ':''}시작 공속 ${u.openingSpeed.toFixed(2)}회/초 · 평타당 마나 +${u.mpGain}</div>`:''}
        ${bar(u,max)}<footer><span>${details.join(' · ')}</span>
        ${t.style?`<button data-do="lab" data-id="${u.id}" data-star="${u.star}" data-items="${u.gear.join(',')}">장비 비교</button>`:''}</footer></article>`;
    }).join('')||'<p>출전한 유닛이 없습니다.</p>'}</section>`;
  };
  return `<p class="dm-note">피해와 회복은 실제 체력 변화만 집계합니다. 보호막으로 막은 피해는 보호막을 준 쪽에 기록합니다. 같은 대상은 한 명으로 셉니다.</p><div class="dm-teams">${last.teams.map(team).join('')}</div>`;
}
function releaseTrack(row){
  const actions=timelines.get(row);
  const marks=actions.map(([type,t])=>{
    const title=(type==='attack'?'평타':'스킬')+' · '+t.toFixed(2)+'초';
    return '<i class="'+type+'" style="left:'+Math.min(100,t*100/12).toFixed(2)+'%" title="'+title+'"></i>';
  });
  return '<div class="dm-timeline" aria-hidden="true">'+marks.join('')+'</div>';
}
export function mountLab(root,id,star,u,pos,gear){
  if(!T[id]?.style)id=dealers[0].id;
  const fromBag=u?.id===id,fromReport=Array.isArray(gear);
  const set=ids=>GEAR_KEYS.map((_,i)=>ids[i]||'');
  let targets=3,rear=true,followPreset=!fromBag&&!fromReport;
  let slots=set(fromBag?equipment(u):gear||presetGear(T[id].recommend));
  const opt=(v,txt,sel,dis=false)=>`<option value="${v}" ${v===sel?'selected':''} ${dis?'disabled':''}>${txt}</option>`;
  function draw(){
    const t=teacherAtStar(id,star),preset=presetGear(t.recommend);
    const matches=preset.length===slots.filter(Boolean).length&&preset.every(i=>slots.includes(i));
    const alternate=presetGear(t.style==='평타형'?['ink','flash','note']:['quill','marker','lens']);
    const third=matches?alternate:preset;
    const label=matches?(t.style==='평타형'?'스킬':'평타'):'추천';
    const dive=!!t.openingSkill&&rear;
    const run=g=>practice(id,star,g,targets,false,dive);
    const choices=[slots.some(Boolean)?[]:alternate,slots,third],rows=choices.map(run);
    const base=run([]);
    const paired=[1,11,12].includes(id)?practice(id,star,slots,targets,true):null;
    const top=Math.max(...rows.map(r=>r.total));
    const selectSlot=i=>{
      const selected=itemById(slots[i]);
      const options=items=>items.map(o=>{
        const pair=slots.find((v,j)=>j!==i&&combineResult(v,o.id));
        const result=pair&&combineResult(pair,o.id);
        const hint=result?' → '+result.name:t.recommend.includes(o.id)||t.upgrade===o.id?' · 추천':'';
        return opt(o.id,o.name+hint,slots[i],slots[i]!==o.id&&(slots.includes(o.id)||!!result&&slots.includes(result.id)));
      }).join('');
      return `<label><div>${icon(selected?.icon||'star')}장비 ${i+1}<select aria-label="장비 ${i+1}" data-pick="g${i}">
        ${opt('','장착 안 함',slots[i])}<optgroup label="상위 장비">${options(upgrades)}</optgroup><optgroup label="기본 장비">${options(basicItems)}</optgroup></select></div>
        <span>${selected?.parts?`<b title="${selected.parts.map(id=>itemById(id).name).join(', ')}">${selected.parts.map(id=>itemById(id).name).join(' + ')}</b>`:selected?`<b>+ ${partnerFor(selected.id).name} → ${recipeFor(selected.id).name}</b>`:''}${selected?gearDescription(selected,t):'비교할 장비를 골라 보세요.'}</span></label>`;
    };
    const row=(r,i)=>{
      const change=Math.round(100*(r.total/Math.max(1,base.total)-1));
      return `<article class="${i===1?'dm-focus':''}"><header><b>${[slots.some(Boolean)?'기본':(t.style==='평타형'?'스킬':'평타'),matches?'추천':'선택',label][i]}</b><div>${loadout(choices[i])}</div>
        <strong>${num(r.total)}${choices[i].some(Boolean)?`<em>${change>0?'+':''}${change}%</em>`:''}</strong></header>
        ${bar(r,top)}${releaseTrack(r)}<small>평타 ${count(r.attacks)}회 · ${dive?'스킬':t.skill} ${count(r.casts)}회${dive?' · 후열 기습 피해 '+num(r.ambush):''}${r.gearDamage?' · 장비 추가 피해 '+num(r.gearDamage)+' 포함':''}</small></article>`;
    };
    root.innerHTML=`<nav aria-label="딜러 선택">${dealers.map(v=>`<button data-teacher="${v.id}" aria-pressed="${v.id===id}">${portrait(v.id,v.id===id?star:1)}<span>${v.name}<small>${v.shortRole}</small></span></button>`).join('')}</nav>
      <div class="dm-picks"><strong>${t.name} · ${t.skill}</strong><select data-pick="star" aria-label="별 등급">${[1,2,3].map(n=>opt(n,'★'.repeat(n),star)).join('')}</select><select data-pick="targets" aria-label="표적 수">${[1,3].map(n=>opt(n,'표적 '+n+'개',targets)).join('')}</select>
      ${t.openingSkill?`<select data-pick="position" aria-label="변하다 배치">${opt('rear',t.openingSkill,rear?'rear':'front')}${opt('front','앞줄 시작',rear?'rear':'front')}</select>`:''}</div>
      <p><b>${t.style} · 기본 공속 ${t.speed.toFixed(2)}회/초 · 평타당 마나 +${t.mpGain}</b><br>${t.desc}<br>${t.passive}</p>
      <div class="dm-slots">${GEAR_KEYS.map((_,i)=>selectSlot(i)).join('')}</div>
      <div class="dm-controls"><span>장비를 바꿔도 경기에는 적용되지 않습니다.</span><button data-set="none">비우기</button><button data-set="preset">추천 조합</button></div>
      ${paired?`<div class="dm-exercise">
        <div><strong>${icon('lightning')} 운동 역학</strong>${id===1?'과학 선생님과':'장유진과'} 함께 출전하면 공격 속도 +40%</div>
        <div><span>${t.name} 평타</span><b>${count(rows[1].attacks)}회 → ${count(paired.attacks)}회</b><b>피해 ${num(rows[1].basic)} → ${num(paired.basic)}</b></div>
      </div>`:''}
      <div class="dm-key"><span>첫 전투 발동 시점 · 0~12초</span><b>│ 평타</b><b>◆ 스킬</b></div>
      <div class="dm-rows">${rows.map(row).join('')}</div>
      <p class="dm-note">최대 12초씩 ${trials}회 평균 · 표적당 체력 5,000, 방어력 30 · ${paired?'운동 역학 비교칸은 선택 장비에 해당 조합만 적용':'조합, 오늘의 수업, 연수, 전술 제외'}<br>증감률은 장비가 없을 때와 비교합니다. ${dive?'후열 기습은 스킬 횟수와 스킬 피해에 포함됩니다.':id===10?'앞줄에서 시작하면 후열 기습이 발동하지 않습니다.':id===12?'허수아비는 공격하지 않아 반격이 발동하지 않습니다.':id===4?'이등분은 표적의 체력이 높을수록 피해량이 커집니다.':id===13?`체력이 45% 이하인 적에게는 평타 피해가 ${t.finishPct}% 더 들어갑니다.`:''}
        표적은 반격하지 않아 방어·회복·아군 지원 효과는 피해량에 반영되지 않습니다.</p>
      <footer><button data-do="unit" data-id="${id}" data-star="${star}">${t.name} 상세 보기</button>
        ${fromBag?`<button data-do="bag" data-id="${pos}">가방으로</button>`:fromReport?'<button data-do="damage">전투 분석으로</button>':'<button data-do="book">전체 도감</button>'}</footer>`;
  }
  root.onchange=e=>{
    const k=e.target.dataset.pick,v=e.target.value;
    if(k==='star')star=Number(v);
    else if(k==='targets')targets=Number(v);
    else if(k==='position')rear=v==='rear';
    else{
      const slot=GEAR_KEYS.findIndex((_,i)=>k==='g'+i);
      if(slot<0)return;
      if(v&&(!itemById(v)||slots.includes(v))){e.target.value=slots[slot];return}
      const other=slots.findIndex((x,j)=>j!==slot&&combineResult(x,v));
      if(other>=0){
        const result=combineResult(slots[other],v).id;
        if(slots.includes(result)){e.target.value=slots[slot];return}
        slots[other]=result;
      }else slots[slot]=v;
      followPreset=false;
    }
    draw();root.querySelector('[data-pick="'+k+'"]').focus({preventScroll:true});
  };
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b||b.dataset.do)return;
    if(b.dataset.teacher){
      id=+b.dataset.teacher;
      if(followPreset)slots=set(presetGear(T[id].recommend));
    }
    else if(b.dataset.set){
      followPreset=b.dataset.set==='preset';
      slots=set(followPreset?presetGear(T[id].recommend):[]);
    }
    else return;
    draw();
  };
  draw();
  return ()=>{root.onclick=root.onchange=null};
}
