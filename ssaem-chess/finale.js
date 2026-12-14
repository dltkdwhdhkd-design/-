import {T,equipment,itemById,traits} from './battle.js';
import {icon} from './icons.js';

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=n=>Number(n).toLocaleString('ko-KR');
const art=(id,star)=>'art/t'+String(id+1).padStart(2,'0')+(star?'_s'+star:'')+'.webp';

// Group duplicates, promotions and sold units by teacher. A monster round
// contributes to total damage, but it neither extends nor breaks a PvP streak.
function highlights(history){
  const totals=new Map();
  let wins=0,losses=0,draws=0,streak=0,best=0,previous=0,complete=true;
  for(const r of history){
    if(r.round!==previous+1){streak=0;complete=false}
    previous=r.round;
    if(!r.pve){
      if(r.win===1){wins++;best=Math.max(best,++streak)}
      else {streak=0;if(r.win===-1)losses++;else draws++}
    }
    for(const u of r.units){
      if(!T[u.id])continue;
      const rec=totals.get(u.id)||{id:u.id,total:0,star:1};
      rec.total+=u.total;
      rec.star=Math.max(rec.star,u.star);
      totals.set(u.id,rec);
    }
  }
  const lead=[...totals.values()].filter(x=>x.total>0).sort((a,b)=>b.total-a.total||a.id-b.id)[0];
  return {wins,losses,draws,best,lead,complete};
}

function playerCard(u){
  const t=T[u.id],items=equipment(u).map(itemById);
  const gear=items.map(i=>`<small><i style="color:${i.color}">${icon(i.icon)}</i>${esc(i.name)}</small>`).join('');
  return `<li style="--shade:${t.dark};--light:${t.light}">
    <div class="fin-face"><img src="${art(u.id)}" alt=""><span aria-label="${u.star}성">${'★'.repeat(u.star)}</span></div>
    <div><b>${t.name}</b>${gear||'<small>장비 없음</small>'}</div>
  </li>`;
}

export function finale(session,history=[],rankingHTML=''){
  const g=session.match,winner=g.players[g.winner],host=session.mode==='host';
  const p=host?winner:g.players[session.me];
  const board=p.board.filter(u=>u&&T[u.id]),active=traits(p.board).filter(count=>count>=2).length;
  const {wins,losses,draws,best,lead,complete}=highlights(history);
  const recorded=history.length>0;
  const last=history.at(-1);
  const eliminated=last?.hp===0&&last.round<g.round?`<em>${Number(last.round)}R 탈락</em>`:'';
  const detail=recorded?`${wins}승 ${draws}무 ${losses}패`:`${Number(p.wins)}승`;
  const bestRun=recorded?`<span>최다 연승 <b>${best}회</b></span>`:'';
  const leader=lead?`<div class="fin-lead" style="--glow:${T[lead.id].light}">
    <img src="${art(lead.id,lead.star)}" alt="">
    <div><small>우리 팀 누적 피해 1위</small><b>${T[lead.id].name}</b><strong>${num(lead.total)}</strong></div>
  </div>`:'<div class="fin-crest"><img src="art/crest.svg" alt=""></div>';
  const action=session.mode==='guest'?'<p>방장이 재경기를 시작하면 함께 참가합니다.</p>':
    `<button data-do="again" class="gold">${icon('roll')}다시 한 판</button>`;
  return `<div class="finale${p.rank===1?' fin-won':''}">
    ${g.endReason==='host'||g.players.every(p=>p.hp===0)?`<p class="fin-rule">${g.endReason==='host'?'방장이 경기를 종료했습니다.':'마지막 팀들이 동시에 탈락했습니다.'} 체력 → 대전 승수 → 출전 전력 순으로 순위를 정하고, 모두 같으면 추첨합니다.</p>`:''}
    <section class="fin-banner"  aria-label="경기 결과">
      <div class="fin-place">${icon(p.rank===1?'crown':'medal')}<small>${host?'우승 팀':'내 순위'}</small><strong>${Number(p.rank)}<span>위</span></strong>${eliminated}</div>
      <div class="fin-record">
        <b>${icon('trophy')}${session.mode==='solo'&&p.rank===1?'내 팀':esc(winner.name)} 우승</b>
        <div><span>대전 <b>${detail}</b></span>${bestRun}</div>
      </div>
      ${leader}
    </section>
    ${!complete?'<p class="note">대전 기록과 누적 피해는 이 기기에 남은 라운드 기준입니다.</p>':''}
    <div class="fin-table">
      <section class="fin-team">
        <h3>${icon('team')}${host?'우승 팀 출전 명단':'마지막 출전 명단'}<small>출전 ${board.length}명 · 조합 ${active}개</small></h3>
        ${board.length?`<ul>${board.map(playerCard).join('')}</ul>`:'<p class="note">마지막 전투에 출전한 선생님이 없습니다.</p>'}
      </section>
      <section class="fin-ranks">
        <h3>${icon('medal')}참가자 순위<small>대전 승수 · 남은 체력</small></h3>
        <div class="endlist">${rankingHTML}</div>
      </section>
    </div>
    <div class="fin-actions">
      <button data-do="leave">${icon('back')}${host?'방 닫기':'처음으로'}</button>
      ${recorded?`<button data-do="recap">${icon('book')}경기 기록</button>`:''}
      ${action}
    </div>
  </div>`;
}
