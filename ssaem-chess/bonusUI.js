// Presentation only. All ownership checks and changes live in game.js.
import {T,ADVANCED_ITEMS,GEAR_KEYS,equipment,gearReason,skillDescription} from './battle.js';
import {icon} from './icons.js';
import {itemById,buffById,incomeDetails} from './game.js';

const portrait=id=>'art/t'+String(id+1).padStart(2,'0')+'.webp';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const tint=t=>'--c:'+t.color+';--d:'+t.dark;
const seal=o=>'<i class="seal'+(o.parts?' upper':'')+'" style="--c:'+o.color+'">'+icon(o.icon)+'</i>';
const gearName=o=>(o.parts?'<span class="kit-upper">상위</span>':'')+esc(o.name);
export const bagIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6V4q0-1 1-1h6q1 0 1 1v2M4 6h16q2 0 2 2v11q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM2 10q10 6 20 0"/><rect x="10" y="12" rx="1" width="4" height="4" fill="#183a35"/></svg>';
export function badge(id,second,third){
  const worn=[id,second,third].map(itemById).filter(Boolean);
  return worn.length?'<span class="gearbadge" title="'+esc(worn.map(o=>o.name).join(' · '))+'">'+worn.map(seal).join('')+'</span>':'';
}
export const allUnits=p=>p.board.concat(p.bench).map((u,i)=>({u,i})).filter(x=>x.u);

export function incomeSelection(p){
  return '<p class="note">이번 경기 내내 받을 수입 혜택을 하나 고르세요. <em id="picktime"></em></p><div class="perks incomechoices">'+
    p.incomeChoices.map(id=>{
      const o=buffById(id);
      return '<button data-do="income" data-id="'+o.id+'">'+seal(o)+'<h3>'+o.name+'</h3><p>'+o.desc+'</p></button>';
    }).join('')+'</div><p class="tiny">시간이 끝나면 학급 지원금이 적용됩니다.</p>';
}
const streakText=p=>p.streak ? Math.abs(p.streak)+(p.streak>0?'연승':'연패') : '연승·연패';
function lastReward(p){
  const r=p.last;
  if(!r?.paid||!r.bonusGold)return '';
  const parts=[];
  if(r.winBonus)parts.push('승리 +'+r.winBonus);
  if(r.lossBonus)parts.push('패배 위로금 +'+r.lossBonus);
  if(r.streakBonus)parts.push(streakText(p)+' +'+r.streakBonus);
  return '<p class="note">이번에 받은 보너스 <em>+'+r.bonusGold+'골드</em><br>'+parts.join(' · ')+'</p>';
}
export function accounting(p){
  const d=incomeDetails(p),o=buffById(p.incomeBuff);
  const lines=[['기본 지급',d.base],['보유 골드 이자',d.interest],['과목 조합',d.trait],['수입 혜택',d.bonus]];
  if(d.winBonus)lines.push(['승리 보너스',d.winBonus]);
  if(d.lossBonus)lines.push(['패배 위로금',d.lossBonus]);
  lines.push([streakText(p)+' 보너스',d.streak]);
  return (o?'<div class="pairitem">'+seal(o)+'<div><b>'+o.name+'</b><p>'+o.desc+'</p></div></div>':'')+
    lastReward(p)+
    '<div class="receipt"><div>보유 골드<strong><i class="coin"></i>'+Number(p.gold)+'</strong></div>'+
    lines.map(([label,n])=>'<div>'+label+'<b>+'+Number(n)+'</b></div>').join('')+
    '<div>다음 라운드 예상 수입<strong>+'+Number(d.total)+'</strong></div></div>'+
    '<p class="tiny">대전 승리·패배 +1골드. 연승·연패는 2~3회 +1, 4회 +2, 5회부터 +3골드예요. 무승부면 기록이 끝나고 몬스터전은 기록과 보너스를 유지해요.</p>';
}
export function fundsChip(p){
  const o=buffById(p.incomeBuff);
  if(!o)return '';
  const d=incomeDetails(p),r=p.last;
  const paid=r?.paid&&r.bonusGold;
  const text=paid?'<span>'+o.name+'<br><small>받은 보너스 +'+r.bonusGold+'</small></span>':o.name;
  const desc=(paid?'받은 보너스 '+r.bonusGold+'골드 · ':'')+'다음 수입 예상 +'+d.total+'골드 · '+o.name+' · '+o.desc;
  return '<button data-do="funds" class="fundschip" title="'+esc(desc)+'" aria-label="'+esc(desc)+'">'+seal(o)+text+'<em>+'+Number(d.total)+'</em></button>';
}

// Array indices are the physical slots carried by the equip/unequip commands.
const positions=u=>GEAR_KEYS.map(key=>itemById(u?.[key]));
function removeGear(i,k,o,editable,compact=false){
  const label=(k+1)+'번 '+o.name+' 가방에 반환';
  return '<button data-do="unequip" data-id="'+i+'" data-gear="'+k+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+(editable?'':' disabled')+'>'+(compact?icon('close'):'반환')+'</button>';
}
export function unitEquipment(u,i,p){
  const t=T[u.id],gear=positions(u);
  const role='<strong class="gearstyle" title="'+esc(t.roleName+' · '+t.roleTip)+'">'+esc(t.shortRole===t.specialty?t.shortRole:t.shortRole+' · '+t.specialty)+'</strong>';
  const slots=gear.map((o,k)=>o?
    '<div class="pocket'+(o.parts?' upper':'')+'" title="'+esc((o.parts?'상위 장비 · ':'')+o.desc)+'">'+seal(o)+'<b>'+esc(o.name)+'</b>'+removeGear(i,k,o,true,true)+'</div>':
    '<span class="pocket empty">'+(k+1)+'번 빈칸</span>').join('');
  return '<div class="gearrow"><div class="gearhead">'+role+'<span>장비 '+gear.filter(Boolean).length+' / '+gear.length+'</span>'+
    '<button data-do="bag" data-id="'+i+'" aria-label="'+esc(t.name)+' 장비 가방, 보관 중 '+p.items.length+'개">'+bagIcon+'가방 '+p.items.length+'</button></div>'+slots+'</div>';
}
function teacherChoice({u,i},slot){
  const t=T[u.id],where=i<28?'출전':'대기';
  return '<button data-do="holder" data-id="'+i+'" style="'+tint(t)+'" aria-pressed="'+(i===slot)+'" title="'+esc(t.roleName+' · '+t.specialty)+'" aria-label="'+esc(t.name+' · '+t.roleName)+' '+u.star+'성, '+where+', 장비 '+equipment(u).length+'개">'+
    '<img src="'+portrait(u.id)+'" alt="">'+badge(u.item,u.item2,u.item3)+'<span>'+esc(t.name)+'</span><small>'+where+' <em>'+'★'.repeat(u.star)+'</em></small></button>';
}
function fittedGear(gear,i,editable){
  return '<div class="kit-slots">'+gear.map((o,k)=>
    '<div class="kit-slot'+(o?'':' vacant')+'"><span class="kit-num">'+(k+1)+'</span>'+
    (o?seal(o)+'<div><b>'+gearName(o)+'</b><small>'+esc(o.desc)+'</small></div>'+removeGear(i,k,o,editable):
      '<span>빈칸</span>')+'</div>').join('')+'</div>';
}
function teacherKit(t,u,i,gear,editable){
  const desc=t.passive||skillDescription(t,u.star),upper=itemById(t.upgrade);
  const lab=t.style?'<button class="kit-lab" data-do="lab" data-id="'+t.id+'" data-star="'+u.star+'" data-pos="'+i+'">'+icon('beat')+'피해 비교</button>':'';
  return '<section class="kit-profile" style="'+tint(t)+'">'+
    '<div class="kit-profile-title"><img src="'+portrait(t.id)+'" alt="">'+
    '<div><h3>'+esc(t.name)+' <em>'+'★'.repeat(u.star)+'</em></h3><small>'+esc(t.subject)+' · <b>'+esc(t.roleName)+'</b></small></div>'+lab+'</div>'+
    '<p class="kit-tactic"><b>'+esc(t.specialty)+'</b> '+esc(t.roleTip)+'</p>'+
    '<p class="kit-passive"><b>'+esc(t.passive?'고유 효과':t.skill)+'</b> '+esc(desc)+'</p>'+
    fittedGear(gear,i,editable)+
    '<div class="kit-rank"><b>기본 추천</b>'+t.recommend.map(id=>'<span>'+esc(itemById(id).name)+'</span>').join('<i aria-hidden="true">›</i>')+'</div>'+
    '<div class="kit-rank upper" title="'+esc(upper.desc)+'"><b>상위 추천</b>'+seal(upper)+esc(upper.name)+(gear.includes(upper)?' · 장착 중':'')+'</div></section>';
}
function choiceRow(entry,gear,editable){
  const {item,index,rank,reason,duplicate,upgrade}=entry;
  const preferred=(upgrade||rank>=0)&&!duplicate;
  // New gear fills the first empty slot. Every occupied slot can be replaced.
  const open=gear.findIndex(o=>!o);
  const actions=gear.map((o,k)=>{
    if(!o&&k!==open)return '';
    const action=o?'교체':'장착';
    const label=(k+1)+'번 '+(o?o.name+' 대신 ':'')+item.name+' 장착';
    return '<button data-do="equip" data-id="'+index+'" data-gear="'+k+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"'+
      (preferred&&!o?' class="gold"':'')+(o?'':' data-open')+(editable?'':' disabled')+'>'+(k+1)+'번 '+action+
      (o?'<small>'+esc(o.name)+'</small>':'')+'</button>';
  }).join('');
  return '<article class="kit-choice'+(preferred?' recommended':'')+(duplicate?' same':'')+'">'+seal(item)+
    '<div class="kit-copy"><b>'+gearName(item)+'</b>'+(preferred?'<span>'+(upgrade?'추천':'추천 '+(rank+1)+'위')+'</span>':'')+
    '<p>'+esc(item.desc)+'</p>'+
    (reason&&!upgrade&&!duplicate?'<small>'+esc(reason)+'</small>':'')+'</div>'+
    (duplicate?'<div class="kit-duplicate">'+icon('check')+' 장착 중</div>':'<div class="kit-buttons">'+actions+'</div>')+'</article>';
}

// A recipe refers to bag positions, including separate copies of the same item.
// Equipped pieces are shown for reference only and never become candidates.
function recipeRow({result,indices},p,t,worn,equipped,editable,selected){
  const n=indices.length,ready=n>=2,choose=n>2;
  const picked=choose?indices.filter(i=>selected.includes(i)):ready?indices:[];
  const pair=picked.length===2;
  const spent=picked.map(i=>esc(itemById(p.items[i]).name)).join(' + ');
  const parts=result.parts.map(id=>{
    const part=itemById(id),copies=indices.filter(i=>p.items[i]===id);
    const name=esc(part.name),tip=esc(part.desc);
    if(!copies.length)return `<span title="${tip}">${name}${equipped.has(id)?' <small>장착 중</small>':''}</span>`;
    if(!choose)return `<b title="${tip}">${name}${copies.length>1?' ×'+copies.length:''}</b>`;
    return copies.map((i,k)=>{
      const on=picked.includes(i),label=name+(copies.length>1?' '+(k+1):'');
      return `<button data-do="material" data-id="${i}" aria-pressed="${on}" title="${tip}"
        ${!editable||(pair&&!on)?'disabled':''}>${icon('check')}${label}</button>`;
    }).join('');
  }).join('');
  const mark=worn.includes(result.id)?'장착 중':p.items.includes(result.id)?'가방 보유':'';
  const preview=pair?'소모 · '+spent:spent?spent+' + 1개 더 선택':'소모할 장비 2개 선택';
  return `<article class="recipe${ready?' ready':''}" style="--c:${result.color}">
    <div class="recipe-output">${seal(result)}<div>
      <h4><span>${esc(result.family)}</span> ${esc(result.name)}
        ${t?.upgrade===result.id?'<em>'+esc(t.name)+' 추천</em>':''}${mark?'<small>'+mark+'</small>':''}</h4>
      <p>${esc(result.desc)}</p>
    </div></div>
    <div class="recipe-input">
      <div class="recipe-parts"><strong>가방 ${n}개</strong>${parts}</div>
      ${ready?`<div class="recipe-submit"><div aria-live="polite"><b>${preview}</b>
        ${choose&&picked.length?'<small>선택한 재료를 다시 누르면 해제돼요.</small>':''}</div>
        <button ${pair?`class="gold" data-do="craft" data-id="${picked[0]}" data-other="${picked[1]}" aria-label="${spent} 소모, ${esc(result.name)} 조합하기"`:''}
          ${pair&&editable?'':'disabled'}>조합하기</button></div>`:''}
    </div>
  </article>`;
}

function workshop(p,t,worn,units,editable,{open=false,selected=[]}){
  const recipes=ADVANCED_ITEMS.map(result=>({
    result,indices:p.items.flatMap((id,i)=>result.parts.includes(id)?[i]:[])
  })).sort((a,b)=>b.indices.length-a.indices.length);
  const count=recipes.filter(r=>r.indices.length>=2).length;
  const toggle=`<button class="recipe-toggle${count?' available':''}" data-do="recipes" aria-expanded="${open}">
    ${icon('xp')}장비 조합 <span>${count}종 가능</span><small>조합표 ${open?'접기':'보기'}</small></button>`;
  if(!open)return toggle;
  const equipped=new Set(units.flatMap(({u})=>equipment(u)));
  return toggle+`<section class="recipe-book" aria-label="장비 조합표">
    <p><b>같은 계열 기본 장비 2개 → 상위 장비 1개</b> · 무료
    <br>같은 장비 2개도 가능해요. 완성품은 가방에 보관되며 다시 조합할 수 없어요.
    ${equipped.size?'<br>장착한 장비를 쓰려면 아래에서 선생님을 고르고 <b>반환</b>을 눌러 주세요.':''}</p>
    ${recipes.map(recipe=>recipeRow(recipe,p,t,worn,equipped,editable,selected)).join('')}
  </section>`;
}

export function inventory(p,slot,editable,craft={}){
  const units=allUnits(p),u=units.find(x=>x.i===slot)?.u,t=u&&T[u.id];
  const gear=positions(u),worn=equipment(u);
  // Sort a view of the bag and send original indices back to the game.
  const choices=p.items.map((id,index)=>{
    const rank=t?t.recommend.indexOf(id):-1;
    const reason=t?gearReason(u.id,id)||'':'';
    const duplicate=worn.includes(id),upgrade=id===t?.upgrade;
    return {index,item:itemById(id),rank,reason,duplicate,upgrade,order:duplicate?10:upgrade?-1:rank>=0?rank:reason?4:5};
  }).sort((a,b)=>a.order-b.order||a.index-b.index);
  const wishlist=t&&!choices.some(entry=>(entry.upgrade||entry.rank>=0)&&!entry.duplicate)?'<div class="kit-wishlist"><h4>'+esc(t.name)+' 추천 장비</h4>'+t.recommend.map(id=>{
    const item=itemById(id);
    return '<div>'+seal(item)+'<div><b>'+esc(item.name)+'</b><p>'+esc(gearReason(u.id,id)||item.desc)+'</p></div>'+
      (worn.includes(id)?'<small>'+icon('check')+' 장착 중</small>':'')+'</div>';
  }).join('')+'</div>':'';
  return (!editable?'<div class="kit-readonly">준비 시간에 장비를 조합하거나 바꿀 수 있습니다.</div>':'')+
    workshop(p,t,worn,units,editable,craft)+
    (units.length?'<div class="holders" aria-label="장비를 받을 선생님">'+units.map(x=>teacherChoice(x,slot)).join('')+'</div>':'')+
    '<div class="kit-columns">'+(u?teacherKit(t,u,slot,gear,editable):'<div class="emptygear">먼저 선생님을 영입하세요.</div>')+
    '<section class="kit-options"><h3 class="baglabel">'+bagIcon+' 보관 중 <em>'+p.items.length+'개</em>'+
    (u?'<small>'+esc(t.name)+' · 장착 '+worn.length+' / '+gear.length+'</small>':'')+'</h3>'+
    (choices.length?'<div class="kit-list">'+choices.map(entry=>choiceRow(entry,gear,editable&&!!u)).join('')+'</div>':
      '<div class="emptygear">몬스터 전투에서 승리하면 장비를 받습니다.</div>')+wishlist+'</section></div>'+
    '<p class="tiny">선생님 한 명당 서로 다른 장비를 '+gear.length+'개까지 장착할 수 있어요. 장비를 교체하거나 선생님을 판매하면 기존 장비는 가방으로 돌아옵니다.</p>';
}
