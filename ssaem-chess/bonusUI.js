// Presentation only. All ownership checks and changes live in game.js.
import {T} from './battle.js';
import {icon} from './icons.js';
import {itemById,buffById,incomeDetails} from './game.js';

const portrait=id=>'art/t'+String(id+1).padStart(2,'0')+'.webp';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const tint=t=>'--c:'+t.color+';--d:'+t.dark;
const seal=o=>'<i class="seal" style="--c:'+o.color+'">'+icon(o.icon)+'</i>';
export const bagIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6V4q0-1 1-1h6q1 0 1 1v2M4 6h16q2 0 2 2v11q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM2 10q10 6 20 0"/><rect x="10" y="12" rx="1" width="4" height="4" fill="#183a35"/></svg>';
export const badge=id=>id?'<span class="gearbadge" title="'+esc(itemById(id).name)+'">'+seal(itemById(id))+'</span>':'';
export const allUnits=p=>p.board.concat(p.bench).map((u,i)=>({u,i})).filter(x=>x.u);

export function wheel(g){
  return '<div id="wheel"><div id="orbit">'+
    '<div class="chalkcircle" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
    '<div class="hub"><img src="art/crest.svg" alt=""><b>회전초밥</b><strong id="wheeltime"></strong><small id="taken"></small></div>'+
    g.carousel.map(({id,item},i)=>{
      const t=T[id],o=itemById(item);
      return '<button data-do="pair" data-id="'+i+'" style="--a:'+i*45+'deg;'+tint(t)+'" aria-label="'+esc(t.name+' · '+o.name)+'">'+
        '<span class="wheelpic"><img src="'+portrait(id)+'" alt="">'+seal(o)+'</span><b>'+t.name+'</b><small></small></button>';
    }).join('')+'</div><section id="pairinfo"></section></div>';
}
export function circleChoice(g,me,choice){
  const picked=g.players[me].pick;
  const index=picked>=0?picked:choice;
  const {id,item,takenBy}=g.carousel[index],t=T[id],o=itemById(item);
  const text=picked>=0?'영입 완료':takenBy>=0?'다른 참가자가 영입했어요':'선생님과 장비를 골라 주세요';
  const desc=picked>=0?'모두 고르면 준비가 시작됩니다.':takenBy>=0?'남은 선생님을 골라 주세요.':'시간이 끝나면 남은 한 쌍을 자동으로 받습니다.';
  return '<div class="wheelcap">'+icon(picked>=0?'check':'star')+text+'</div>'+
    '<div class="wheelprofile" style="'+tint(t)+'"><img src="'+portrait(id)+'" alt=""><div><b>'+t.name+'</b><small>'+t.subject+' · '+t.role+'</small></div></div>'+
    '<div class="pairskill"><b>'+t.skill+'</b><p>'+t.desc+'</p></div>'+
    '<div class="pairitem">'+seal(o)+'<div><b>'+o.name+'</b><p>'+o.desc+'</p></div></div>'+
    '<button class="block gold" data-do="pick" data-id="'+index+'" '+(takenBy>=0?'disabled':'')+'>'+
    (picked>=0?icon('check')+'선택 완료':takenBy>=0?'영입 불가':icon('join')+t.name+' 영입')+'</button>'+
    '<p class="tiny">'+desc+'</p>';
}
export function markCircle(g,me,choice){
  const picked=g.players[me].pick;
  const tokens=document.querySelectorAll('#orbit [data-do=pair]');
  tokens.forEach((b,i)=>{
    const {takenBy}=g.carousel[i],taken=takenBy>=0;
    b.disabled=picked>=0||taken;
    b.classList.toggle('taken',taken&&takenBy!==me);
    b.setAttribute('aria-pressed',String(i===(picked>=0?picked:choice)));
    b.querySelector('small').textContent=taken?(takenBy===me?'내 선택':g.players[takenBy].name):'';
  });
  document.getElementById('taken').textContent='선택 '+g.carousel.filter(r=>r.takenBy>=0).length+' / '+g.players.length+'명';
}
export function incomeSelection(p){
  return '<p class="note">이번 경기 내내 받을 수입 혜택을 하나 고르세요. <em id="picktime"></em></p><div class="perks incomechoices">'+
    p.incomeChoices.map(id=>{
      const o=buffById(id);
      return '<button data-do="income" data-id="'+o.id+'">'+seal(o)+'<h3>'+o.name+'</h3><p>'+o.desc+'</p></button>';
    }).join('')+'</div><p class="tiny">시간이 끝나면 학급 지원금이 적용됩니다.</p>';
}
export function accounting(p){
  const d=incomeDetails(p),o=buffById(p.incomeBuff);
  const lines=[['기본 지급',d.base],['보유 골드 이자',d.interest],['연승 · 연패',d.streak],['과목 조합',d.trait],['수입 혜택',d.bonus]];
  return (o?'<div class="pairitem">'+seal(o)+'<div><b>'+o.name+'</b><p>'+o.desc+'</p></div></div>':'')+
    '<div class="receipt"><div>보유 골드<strong><i class="coin"></i>'+Number(p.gold)+'</strong></div>'+
    lines.map(([label,n])=>'<div>'+label+'<b>+'+Number(n)+'</b></div>').join('')+
    '<div>다음 라운드 예상 수입<strong>+'+Number(d.total)+'</strong></div></div>'+
    '<p class="tiny">현재 보유 골드와 전적을 기준으로 계산한 예상치입니다.</p>';
}
export function fundsChip(p){
  const o=buffById(p.incomeBuff);
  if(!o)return '';
  return '<button data-do="funds" class="fundschip" title="'+esc(o.desc)+'">'+seal(o)+o.name+'<em>+'+Number(incomeDetails(p).total)+'</em></button>';
}

export function unitEquipment(u,i,p){
  const o=u.item&&itemById(u.item);
  return '<div class="gearrow">'+(o?seal(o)+'<div><b>'+o.name+'</b><small>'+o.desc+'</small></div>'+
    '<button data-do="unequip" data-id="'+i+'">반환</button>':'<span>장비 없음</span>')+
    '<button data-do="bag" data-id="'+i+'">'+bagIcon+'장비 '+p.items.length+'</button></div>';
}

export function inventory(p,slot,editable){
  const units=allUnits(p);
  const u=units.find(x=>x.i===slot)?.u;
  const o=u?.item&&itemById(u.item);
  return '<p class="note">'+(editable?'선생님을 고른 뒤 장비를 장착하거나 가방에 돌려놓으세요.':'준비 시간에 장비를 바꿀 수 있습니다.')+'</p>'+
    '<div class="holders">'+units.map(({u,i})=>{
      const t=T[u.id];
      return '<button data-do="holder" data-id="'+i+'" style="'+tint(t)+'" aria-pressed="'+(i===slot)+'">'+
       '<img src="'+portrait(u.id)+'" alt="">'+badge(u.item)+'<span>'+t.name+'</span><small>'+(i<28?'출전':'대기')+' '+'★'.repeat(u.star)+'</small></button>';
    }).join('')+'</div>'+
    (u?'<h3 class="baglabel">'+T[u.id].name+' · 장착 중</h3>':'')+
    (o?'<div class="pairitem">'+seal(o)+'<div><b>'+o.name+'</b><p>'+o.desc+'</p></div>'+
    '<button data-do="unequip" data-id="'+slot+'" '+(editable?'':'disabled')+'>반환</button></div>':
    '<div class="emptygear">'+(u?'장착한 장비가 없습니다.':'먼저 선생님을 영입하세요.')+'</div>')+
    '<h3 class="baglabel">'+bagIcon+' 가방 <em>'+p.items.length+'</em></h3>'+
    (p.items.length?p.items.map((id,i)=>{
      const item=itemById(id);
      return '<div class="pairitem">'+seal(item)+'<div><b>'+item.name+'</b><p>'+item.desc+'</p></div>'+
      '<button class="gold" data-do="equip" data-id="'+i+'" '+(u&&editable?'':'disabled')+'>'+(o?'교체':'장착')+'</button></div>';
    }).join(''):'<div class="emptygear">몬스터 전투에서 승리하면 장비를 받습니다.</div>')+
    '<p class="tiny">한 명당 한 개를 장착합니다. 교체와 판매 시 기존 장비를 돌려받습니다. 승급 시 한 개만 남기고 나머지를 돌려받습니다.</p>';
}
