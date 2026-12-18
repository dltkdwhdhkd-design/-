// Presentation only. All ownership checks and changes live in game.js.
import {T,ADVANCED_ITEMS,GEAR_KEYS,equipment,fusionFor,recipeFor,partnerFor,gearDescription,gearReason,teacherAtStar} from './battle.js';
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
  const t=teacherAtStar(u.id,u.star),gear=positions(u);
  const role='<strong class="gearstyle" title="'+esc(t.roleName+' · '+t.roleTip)+'">'+esc(t.shortRole===t.specialty?t.shortRole:t.shortRole+' · '+t.specialty)+'</strong>';
  const slots=gear.map((o,k)=>o?
    '<div class="pocket'+(o.parts?' upper':'')+'" title="'+esc((o.parts?'상위 장비 · ':'')+gearDescription(o,t))+'">'+seal(o)+'<b>'+esc(o.name)+'</b>'+removeGear(i,k,o,true,true)+'</div>':
    '<span class="pocket empty">'+(k+1)+'번 빈칸</span>').join('');
  return '<div class="gearrow"><div class="gearhead">'+role+'<span>장비 '+gear.filter(Boolean).length+' / '+gear.length+'</span>'+
    '<button data-do="bag" data-id="'+i+'" aria-label="'+esc(t.name)+' 장비 가방, 보관 중 '+p.items.length+'개">'+bagIcon+'가방 '+p.items.length+'</button></div>'+slots+'</div>';
}
function teacherChoice({u,i},slot,bag){
  const worn=equipment(u);
  const canUpgrade=bag.some(id=>{
    const fusion=fusionFor(u,id);
    return fusion&&!worn.includes(id)&&!worn.includes(fusion.result.id);
  });
  const t=T[u.id],where=i<28?'출전':'대기';
  return '<button data-do="holder" data-id="'+i+'" style="'+tint(t)+'" aria-pressed="'+(i===slot)+'" title="'+esc(t.roleName+' · '+t.specialty)+'" aria-label="'+esc(t.name+' · '+t.roleName)+' '+u.star+'성, '+where+', 장비 '+worn.length+'개'+(canUpgrade?', 자동 조합 가능':'')+'">'+
    (canUpgrade?'<strong class="kit-up" aria-hidden="true">↑</strong>':'')+'<img src="'+portrait(u.id)+'" alt="">'+badge(u.item,u.item2,u.item3)+'<span>'+esc(t.name)+'</span><small>'+where+' <em>'+'★'.repeat(u.star)+'</em></small></button>';
}
// For a base piece, show just its designated partner and one final result.
function pairing(o,places){
  const recipe=recipeFor(o.id),partner=partnerFor(o.id);
  if(!recipe||!partner)return '';
  const location=places.get(partner.id);
  return '<small class="kit-pair'+(location?' owned':'')+'">+ '+esc(partner.name)+
    (location?'<span>'+esc(location)+'</span>':'')+' → '+esc(recipe.name)+'</small>';
}
function fittedGear(gear,i,editable,places,t){
  return '<div class="kit-slots">'+gear.map((o,k)=>
    '<div class="kit-slot'+(o?'':' vacant')+'"><span class="kit-num">'+(k+1)+'</span>'+
    (o?seal(o)+'<div><b>'+gearName(o)+'</b><small>'+esc(gearDescription(o,t))+'</small>'+pairing(o,places)+'</div>'+removeGear(i,k,o,editable):
      '<span>빈칸</span>')+'</div>').join('')+'</div>';
}
function teacherKit(t,u,i,gear,editable,places){
  const upper=itemById(t.upgrade);
  const lab=t.style?'<button class="kit-lab" data-do="lab" data-id="'+t.id+'" data-star="'+u.star+'" data-pos="'+i+'">'+icon('beat')+'피해 비교</button>':'';
  return '<section class="kit-profile" style="'+tint(t)+'">'+
    '<div class="kit-profile-title"><img src="'+portrait(t.id)+'" alt="">'+
    '<div><h3>'+esc(t.name)+' <em>'+'★'.repeat(u.star)+'</em></h3><small>'+esc(t.subject)+' · <b>'+esc(t.roleName)+'</b></small></div>'+lab+'</div>'+
    fittedGear(gear,i,editable,places,t)+
    '<details class="kit-advice"><summary>장비 추천 · '+esc(upper.name)+(gear.includes(upper)?' (장착 중)':'')+'</summary>'+
    '<p class="kit-tactic"><b>'+esc(t.specialty)+'</b> '+esc(t.roleTip)+'</p>'+
    '<p class="kit-passive"><b>'+esc(t.skill)+'</b> '+esc(t.desc)+'</p>'+
    (t.passive?'<p class="kit-passive"><b>'+(t.openingSkill?esc(t.openingSkill):'고유 효과')+'</b> '+esc(t.passive)+'</p>':'')+
    '<div class="kit-rank"><b>기본 추천</b>'+t.recommend.map(id=>'<span>'+esc(itemById(id).name)+'</span>').join('<i aria-hidden="true">›</i>')+'</div>'+
    '<div class="kit-rank upper" title="'+esc(upper.desc)+'"><b>상위 추천</b>'+seal(upper)+esc(upper.name)+'<small>'+upper.parts.map(id=>esc(itemById(id).name)).join(' + ')+'</small></div></details></section>';
}
function choiceRow(entry,gear,editable,places,t){
  const {item,index,rank,reason,duplicate,upgrade,fusion}=entry;
  if(fusion){
    // The matching equipped piece changes in place, even when all three slots are full.
    // Never offer replacement buttons here: tapping one would imply a different action.
    const {slot,result}=fusion;
    const blocked=gear.includes(result);
    const pair=esc(gear[slot].name)+' + '+esc(item.name);
    const action=(slot+1)+'번 장착 → '+esc(result.name);
    return '<article class="kit-choice fusion'+(blocked?' same':'')+'">'+seal(item)+
      '<div class="kit-copy"><b>'+esc(item.name)+'</b><span>자동 조합</span>'+
      '<small>'+pair+' → '+esc(result.name)+'</small><p>'+esc(gearDescription(result,t))+'</p></div>'+
      '<button class="kit-fusion'+(blocked?'':' gold')+'" data-do="equip" data-id="'+index+'" data-gear="'+slot+'" data-result="'+result.id+
        '" aria-label="'+pair+', '+(blocked?esc(result.name)+' 장착 중':action)+'"'+(blocked||!editable?' disabled':'')+'>'+
        (blocked?esc(result.name)+' 장착 중':icon('xp')+action)+'</button></article>';
  }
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
    '<p>'+esc(gearDescription(item,t))+'</p>'+
    pairing(item,places)+(reason&&!upgrade&&!duplicate?'<small>'+esc(reason)+'</small>':'')+'</div>'+
    (duplicate?'<div class="kit-duplicate">'+icon('check')+' 장착 중</div>':'<div class="kit-buttons">'+actions+'</div>')+'</article>';
}

// Track where each different part can be found, preferring the selected teacher.
function locations(p,units,worn){
  const places=new Map();
  for(const {u} of units)for(const id of equipment(u))places.set(id,T[u.id].name);
  for(const id of p.items)places.set(id,'가방');
  for(const id of worn)places.set(id,'장착 중');
  return places;
}
export function readyRecipes(p,places=locations(p,allUnits(p),[])){
  return ADVANCED_ITEMS.filter(result=>result.parts.every(id=>places.has(id)));
}
function recipeRow({result,count},places,t){
  const parts=result.parts.map(id=>{
    const part=itemById(id),where=places.get(id);
    return '<span'+(where?' class="owned"':'')+' title="'+esc(part.desc)+'">'+seal(part)+
      '<span>'+esc(part.name)+'<small>'+esc(where||'미보유')+'</small></span></span>';
  }).join('<b>+</b>');
  return '<article class="recipe'+(count===2?' ready':'')+'" style="--c:'+result.color+'">'+
    '<div class="recipe-parts">'+parts+'</div><span class="recipe-arrow">→</span>'+
    '<div class="recipe-output">'+seal(result)+'<div><h4>'+esc(result.name)+
      (t?.upgrade===result.id?'<em>'+esc(t.name)+' 추천</em>':'')+'</h4>'+
      '<p>'+esc(result.desc)+'</p></div></div></article>';
}
function workshop(p,t,places,{open=false}){
  const n=readyRecipes(p,places).length;
  const toggle='<button class="recipe-toggle'+(n?' available':'')+'" data-do="recipes" aria-expanded="'+open+'">'+
    icon('xp')+'자동 조합 <span>'+(n?'재료 완비 '+n+'종':ADVANCED_ITEMS.length+'종')+'</span><small>조합표 '+(open?'접기':'보기')+'</small></button>';
  if(!open)return toggle;
  const recipes=ADVANCED_ITEMS.map(result=>({result,count:result.parts.filter(id=>places.has(id)).length}))
    .sort((a,b)=>b.count-a.count||Number(b.result.id===t?.upgrade)-Number(a.result.id===t?.upgrade));
  return toggle+'<section class="recipe-book" aria-label="장비 조합표">'+
    '<p><b>아래 두 재료를 같은 선생님에게 주면 순서와 관계없이 자동으로 합쳐져요.</b> 다른 선생님의 장비는 먼저 반환해 주세요.'+
    '<br>완성품은 한 칸만 쓰고 다시 합치거나 분해할 수 없어요.</p>'+
    recipes.map(recipe=>recipeRow(recipe,places,t)).join('')+'</section>';
}

export function inventory(p,slot,editable,book={}){
  const units=allUnits(p),u=units.find(x=>x.i===slot)?.u,t=u&&teacherAtStar(u.id,u.star);
  const gear=positions(u),worn=equipment(u),places=locations(p,units,worn);
  // Sort a view of the bag and send original indices back to the game.
  const choices=p.items.map((id,index)=>{
    const rank=t?t.recommend.indexOf(id):-1;
    const reason=t?gearReason(u.id,id)||'':'';
    const duplicate=worn.includes(id),upgrade=id===t?.upgrade;
    const fusion=u&&!duplicate&&fusionFor(u,id),partner=partnerFor(id);
    const pair=partner&&p.items.includes(partner.id);
    const order=fusion?(worn.includes(fusion.result.id)?9:-3):duplicate?10:pair?-2:upgrade?-1:rank>=0?rank:reason?4:5;
    return {index,item:itemById(id),rank,reason,duplicate,upgrade,fusion,order};
  }).sort((a,b)=>a.order-b.order||a.index-b.index);
  const wishlist=t&&!choices.some(entry=>(entry.upgrade||entry.rank>=0)&&!entry.duplicate)?'<div class="kit-wishlist"><h4>'+esc(t.name)+' 추천 장비</h4>'+t.recommend.map(id=>{
    const item=itemById(id);
    return '<div>'+seal(item)+'<div><b>'+esc(item.name)+'</b><p>'+esc(gearReason(u.id,id)||item.desc)+'</p></div>'+
      (worn.includes(id)?'<small>'+icon('check')+' 장착 중</small>':'')+'</div>';
  }).join('')+'</div>':'';
  return (!editable?'<div class="kit-readonly">준비 시간에 장비를 바꿀 수 있습니다.</div>':'')+
    workshop(p,t,places,book)+
    (units.length?'<div class="holders" aria-label="장비를 받을 선생님">'+units.map(x=>teacherChoice(x,slot,p.items)).join('')+'</div>':'')+
    '<div class="kit-columns">'+(u?teacherKit(t,u,slot,gear,editable,places):'<div class="emptygear">먼저 선생님을 영입하세요.</div>')+
    '<section class="kit-options"><h3 class="baglabel">'+bagIcon+' 보관 중 <em>'+p.items.length+'개</em>'+
    (u?'<small>'+esc(t.name)+' · 장착 '+worn.length+' / '+gear.length+'</small>':'')+'</h3>'+
    (choices.length?'<div class="kit-list">'+choices.map(entry=>choiceRow(entry,gear,editable&&!!u,places,t)).join('')+'</div>':
      '<div class="emptygear">몬스터 전투에서 승리하면 장비를 받습니다.</div>')+wishlist+'</section></div>'+
    '<p class="tiny">선생님 한 명당 서로 다른 장비를 '+gear.length+'개까지 장착할 수 있어요. 장비를 교체하거나 선생님을 판매하면 기존 장비는 가방으로 돌아옵니다.</p>';
}
