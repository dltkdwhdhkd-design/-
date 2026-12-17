// Preview one legal change at a time. Never change a board or spend money
// while the player is comparing candidates.
import {T,TRAITS,traits,classBonuses,jointLesson,itemById,geometryEffect} from './battle.js';
import {icon} from './icons.js';

export const nextTier=(index,n)=>TRAITS[index].tiers.find(v=>n<v)??TRAITS[index].max;
const level=(index,n)=>TRAITS[index].tiers.filter(v=>v<=n).length;
const art=id=>'art/t'+String(id+1).padStart(2,'0')+'.webp';
const stars=u=>'★'.repeat(u.star);
function freeSlot(board,front){
  for(const row of front?[0,1,2,3]:[3,2,1,0])
    for(const col of [3,2,4,1,5,0,6])if(!board[row*7+col])return row*7+col;
}
export function changes(p,incoming,slot){
  const board=p.board.slice(),old=traits(board),gain=[],loss=[],active=[];
  board[slot]=incoming;
  const counts=traits(board);
  counts.forEach((n,i)=>{
    const a=level(i,old[i]),b=level(i,n);
    if(a<b)gain.push(i);
    if(a>b)loss.push(i);
    if(b)active.push(i);
  });
  return {slot,gain,loss,active,old,counts};
}
export function options(p,u){
  const occupied=p.board.flatMap((v,j)=>v?[j]:[]);
  const front=T[u.id].range===1;
  const slots=occupied.length<p.level?[freeSlot(p.board,front),...occupied]:occupied;
  const weight=opt=>4*opt.gain.length-5*opt.loss.length+(p.board[opt.slot]?0:3)+
    ((opt.slot<14)===front?1:0);
  return slots.map(j=>changes(p,u,j)).sort((a,b)=>weight(b)-weight(a));
}
export function shopHint(p,id){
  if(p.board.some(u=>u?.id===id))return null;
  const opt=options(p,{id,star:1}).find(x=>x.gain.length&&!x.loss.length);
  if(!opt)return null;
  return {count:opt.gain.length,text:(p.board[opt.slot]?T[p.board[opt.slot].id].name+' 대신 ':'')+
    '출전 시 '+opt.gain.map(i=>TRAITS[i].name).join(' · ')};
}
const info=(ids,counts,after)=>ids.map(i=>{
  const t=TRAITS[i],n=counts[i],l=level(i,n);
  const prefix=l?t.tiers[l-1]+'명':'미발동';
  return '<li><i>'+icon(i)+'</i><div><b>'+t.name+' <em>'+prefix+(after?' → '+(level(i,after[i])?t.tiers[level(i,after[i])-1]+'명':'해제'):'')+'</em></b><p>'+t.desc+'</p></div></li>';
}).join('');
const face=(u,tag,active,data)=>'<button '+data+' aria-pressed="'+active+'" style="--shade:'+T[u.id].dark+'"><img src="'+art(u.id)+'" alt=""><span>'+T[u.id].name+'<small>'+tag+'</small></span></button>';
export function preview(p,choice,slot){
  const pool=p.bench.flatMap((u,i)=>u?[{u,k:i}]:[]).concat(p.shop.flatMap((id,i)=>id==null?[]:[{u:{id,star:1},k:9+i}]));
  if(!pool.length)return '<p class="note">대기석이나 상점에 선생님이 있을 때 교체를 비교할 수 있어요.</p>';
  const {k,u}=pool.find(v=>v.k===choice)??pool[0];
  const opts=options(p,u),o=opts.find(v=>v.slot===slot)??opts[0];
  const {gain,loss,counts,old,active}=o,other=p.board[o.slot],t=T[u.id];
  const field=opts.slice().sort((a,b)=>!p.board[a.slot]?-1:!p.board[b.slot]?1:a.slot-b.slot);
  const shop=k>=9;
  const promotes=shop&&p.board.concat(p.bench).filter(v=>v?.id===u.id&&v.star===1).length===2;
  const canBuy=p.gold>=3&&(promotes||p.bench.includes(null));
  const frozen=p.ready||!p.hp;
  const action=frozen?'준비 완료 해제 후 이용하세요':shop?canBuy?promotes?'3골드로 영입 · 자동 승급':'3골드로 영입':'골드나 대기석이 부족해요':other?T[other.id].name+' 대신 출전':'빈칸에 출전';
  const target=(o.slot<14?'앞':'뒤')+' 두 줄';
  const geo=active.includes(14)&&TRAITS[14].ids.includes(u.id);
  const pos=geo?'입체 도형 · '+target+'에서 '+geometryEffect(t,o.slot).text:'추천 위치는 '+(t.range===1?'앞 두 줄':'뒤 두 줄');
  const projected=p.board.slice();
  projected[o.slot]=u;
  const before=classBonuses(p.board,old),after=classBonuses(projected,counts);
  const added=after.filter(c=>!before.includes(c)),removed=before.filter(c=>!after.includes(c));
  const noChange=!gain.length&&!loss.length&&!added.length&&!removed.length;
  return '<section class="planner"><div class="plan-pick"><h3>출전 후보 <small>대기석 · 상점</small></h3>'+
    '<div class="candidates">'+pool.map(({u:v,k:j})=>face(v,(j<9?'대기 '+stars(v):'상점 '+(j-8)),k===j,'data-do="candidate" data-id="'+j+'"')).join('')+'</div>'+
    '<h3>출전할 자리 <small>현재 '+p.board.filter(Boolean).length+' / '+p.level+'명</small></h3><div class="candidates">'+
    field.map(({slot:j})=>p.board[j]?face(p.board[j],(j<14?'앞 ':'뒤 ')+stars(p.board[j]),j===o.slot,'data-do="replace" data-id="'+j+'"'):
     '<button data-do="replace" data-id="'+j+'" aria-pressed="'+(j===o.slot)+'">'+icon('team')+'빈칸</button>').join('')+'</div></div>'+
    '<div class="projection"><div class="target"><img src="'+art(u.id)+'" alt=""><div><b>'+t.name+' · '+t.shortRole+'</b><p>'+pos+'</p><p>'+t.specialty+' · '+t.roleTip+'</p><p>추천 장비 · '+t.recommend.map(id=>itemById(id).name).join(' / ')+'</p></div></div>'+
    (promotes?'<p class="note">사면 자동 승급합니다. 승급 후 실제 출전 명단을 다시 확인하세요.</p>':
    (gain.length?'<h4>발동 · 강화</h4><ul>'+info(gain,old,counts)+'</ul>':'')+
    (loss.length?'<h4 class="weaken">해제 · 약화</h4><ul>'+info(loss,old,counts)+'</ul>':'')+
    added.map(c=>'<p class="note">'+c.name+' · '+c.members.map(i=>T[i].name).join('·')+' 보호막 '+Math.round(c.shield*100)+'% 발동</p>').join('')+
    removed.map(c=>'<p class="note">'+c.name+' · 추가 보호막 해제</p>').join('')+
    (noChange?'<p class="note">조합 단계는 그대로예요. 같은 선생님을 두 명 세워도 한 명으로 셉니다.</p>':'')+
    '<p class="retained">출전 후 조합 '+active.length+'개 &nbsp; '+active.map(i=>TRAITS[i].name).join(' · ')+
    (jointLesson(counts)?'<br>국어·수학 추가 효과 발동':jointLesson(old)?'<br>국어·수학 추가 효과 해제':'')+'</p>')+
    '<button class="block gold" data-do="confirmPlan" data-id="'+k+'" data-target="'+o.slot+'" data-unit="'+u.id+'" '+(frozen||shop&&!canBuy?'disabled':'')+'>'+action+'</button>'+
    '<small>'+(shop?'영입 후 대기석에서 출전시켜야 조합이 바뀝니다.':'선택한 칸으로 이동합니다. 기존 선생님은 대기석으로 돌아옵니다.')+'</small></div></section>';
}
