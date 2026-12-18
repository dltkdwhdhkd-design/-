import { T, TRAITS, ITEMS, ADVANCED_ITEMS, ROLE_NAMES, fieldFilters, itemById, gearReason, teacherAtStar } from './battle.js';
import { icon } from './icons.js';
import { COPIES_PER_TEAM } from './game.js';

const esc = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const index = (n, list) => Number.isInteger(+n) && +n >= 0 && +n < list.length ? +n : 0;
const art = id => 'art/t' + String(id + 1).padStart(2, '0');
const colors = t => '--c:' + esc(t.color) + ';--d:' + esc(t.dark);
const seal = key => `<i class="seal">${icon(key)}</i>`;
const tabs = current => `<nav class="tabs" aria-label="도감">
  ${[['book', 'people', '선생님 '+T.length+'명'], ['synergies', 'team', '조합 '+TRAITS.length+'가지']].map(([key, glyph, title]) =>
    `<button data-do="${key}" class="${current === key ? 'active' : ''}" aria-pressed="${current === key}">${icon(glyph)}${title}</button>`).join('')}
</nav>`;

const roles = [
  ['all','전체'], ['tank','탱커'], ['meleeBasic','근접 평타'], ['meleeSkill','근접 스킬'],
  ['rangedBasic','원거리 평타'], ['rangedSkill','원거리 스킬'], ['hybrid','하이브리드'], ['support','지원가']
];
const supports = [['support','지원가 전체'], ['healer','힐러'], ['buffer','버퍼']];
const roleIcon = {tank:'shield', meleeBasic:'sword', meleeSkill:'wand', rangedBasic:'aim',
  rangedSkill:'wand', hybrid:'link', healer:'heart', buffer:'lightning'};
const matches = (t,role) => role==='all' || t.job===role || t.supportType===role || fieldFilters[role]?.[1].includes(t.id);
const isSupport = role => supports.some(([key])=>key===role);
const roleLabel = role => ROLE_NAMES[role] || fieldFilters[role]?.[0] || supports.find(([key])=>key===role)?.[1] || '전체';
let bookRole = 'all';

function roleBadge(t,label) {
  const kind=t.supportType || t.job;
  return `<span class="shooter-tag" data-style="${esc(t.style || kind)}">${icon(roleIcon[kind])}${esc(label)}</span>`;
}

function book() {
  const buttons = options => options.map(([key,label])=>
    `<button data-role-filter="${key}" aria-controls="teacher-list" aria-label="${esc(key==='support' ? label : roleLabel(key))}">${label}</button>`).join('');
  return `<div class="role-filters">
    <div class="job-options" role="group" aria-label="전투 역할">${buttons(roles)}</div>
    <div class="field-options" role="group" aria-label="전투 특기">${buttons(Object.entries(fieldFilters).map(([key,[title]])=>[key,title]))}</div>
    <div class="support-options" role="group" aria-label="지원가 주특기" hidden>${buttons(supports)}</div>
    <p role="status" aria-atomic="true"></p>
  </div>
  <div class="roster" id="teacher-list">${T.map(t=>card(t.id)).join('')}</div>`;
}

function mountBook(modal) {
  const filters=modal.querySelector('.role-filters'), support=filters.querySelector('.support-options');
  const cards=modal.querySelectorAll('#teacher-list [data-do="unit"]');
  function select(role) {
    bookRole=role;
    modal.querySelector('#teacher-list').classList.toggle('filtered',role!=='all');
    support.hidden=!isSupport(role);
    for(const b of filters.querySelectorAll('button')) {
      const active=!support.hidden && !support.contains(b) ? 'support' : role;
      b.setAttribute('aria-pressed',String(b.dataset.roleFilter===active));
    }
    let count=0;
    for(const card of cards) {
      card.hidden=!matches(T[card.dataset.id],role);
      if(!card.hidden)count++;
    }
    filters.querySelector('[role="status"]').textContent=roleLabel(role)+' · '+count+'명';
  }
  const change=e=>{
    const b=e.target.closest('button[data-role-filter]');
    if(b)select(b.dataset.roleFilter);
  };
  select(bookRole);
  filters.addEventListener('click',change);
  return ()=>filters.removeEventListener('click',change);
}

function card(id) {
  const t = T[id];
  return `<button data-do="unit" data-id="${id}" data-star="1" style="${colors(t)}" title="${esc(t.roleTip)}" aria-label="${esc([t.name,t.subjectLabel||t.subject,t.roleName,t.specialty].join(' · '))}">
    <span class="guide-portrait"><img src="${art(id)}.webp" alt="">${roleBadge(t,t.shortRole)}</span>
    <b>${esc(t.name)}</b>
    <small>${esc(t.subject)} · ${esc(t.roleName)}</small>
    <span class="card-tip">${esc(t.roleTip)}</span>
  </button>`;
}

function gearLabel(item) {
  return `<b class="gear-label" style="--gear:${esc(item.color)}"><i>${icon(item.icon)}</i>${esc(item.name)}</b>`;
}

function loadout(t) {
  const upgrade=itemById(t.upgrade);
  const picks = t.recommend.map(itemById).map((item,i)=>{
    const reason=gearReason(t.id,item.id);
    return `<li>
      <div>${gearLabel(item)}<small>${i+1}순위</small></div>
      <span>${esc(item.desc)}</span>
      ${reason ? `<p>${esc(reason)}</p>` : ''}
    </li>`;
  });
  return `<section class="guide-loadout" aria-label="추천 장비">
    <div class="loadout-title">
      <h4>${icon('medal')}추천 장비</h4><span>서로 다른 장비 최대 3개</span>
    </div>
    <ol>${picks.join('')}</ol>
    <details class="guide-gear-list guide-recipes">
      <summary>추천 상위 장비 · ${esc(upgrade.name)}</summary>
      ${recipe(upgrade)}
    </details>
  </section>`;
}

function gearList() {
  return `<details class="guide-gear-list">
    <summary>기본 장비 ${ITEMS.length}종 효과 보기</summary>
    ${ITEMS.map(item=>`<div>${gearLabel(item)}<span>${esc(item.desc)}</span></div>`).join('')}
  </details>`;
}

function recipe(item) {
  return `<div>${gearLabel(item)}<span>${esc(item.desc)}</span>
      <small><b>자동 조합</b> ${item.parts.map(id=>esc(itemById(id).name)).join(' + ')}</small>
    </div>`;
}

function recipes() {
  return `<details class="guide-gear-list guide-recipes">
    <summary>상위 장비 ${ADVANCED_ITEMS.length}종 효과와 재료 보기</summary>
    ${ADVANCED_ITEMS.map(recipe).join('')}
  </details>`;
}

const stages=['평소 수업','공개 수업','스승의 날'];
const names=['대기','이동','공격','스킬','피격','쓰러짐','승리'];
function control(values, key, selected=0) {
  return values.map((label,i)=>`<button data-${key}="${i}" aria-pressed="${i===selected}">${label}</button>`).join('');
}
function statCells(t) {
  return [
    ['체력', t.hp], ['공격력', t.atk], ['방어력', t.armor], ['사거리', t.range + '칸'],
    ['초당 공격', t.speed.toFixed(2) + '회'], ['시작 마나', t.startMp], ['평타당 마나', '+' + t.mpGain], ['스킬 마나', t.mana]
  ].map(([label,value])=>`<div>${label}<b>${esc(value)}</b></div>`).join('');
}
function profile(id, star) {
  const t = teacherAtStar(id,star);
  const links = TRAITS.map((tr, i) => tr.ids.includes(id) ?
    `<button data-do="synergy" data-id="${i}">${icon(i)}${esc(tr.name)}</button>` : '').join('');
  const neighbor=dir=>`<button data-do="unit" data-id="${(id+dir+T.length)%T.length}" data-star="${star}" class="turn" aria-label="${dir<0?'이전':'다음'} 선생님">${icon('back')}</button>`;
  return `<article class="folio" style="${colors(t)};--light:${esc(t.light)}" data-view="art" data-loading>
    <div class="identity">
      <div class="who">
        ${neighbor(-1)}
        <div><h3>${esc(t.name)}</h3><p>${esc(t.subjectLabel||t.subject)} · ${esc(t.roleName)} · ${esc(t.shortRole)}</p></div>
        ${neighbor(1)}
      </div>
      <nav class="tiers" aria-label="승급 단계">${[1,2,3].map(s=>
        `<button data-do="unit" data-id="${id}" data-star="${s}" aria-label="${s}성" aria-pressed="${s===star}"><span>${'★'.repeat(s)}</span>${stages[s-1]}</button>`).join('')}
      </nav>
    </div>
    <section class="modelpane" aria-label="캐릭터 미리보기">
      <nav class="switch" aria-label="보기 방식">${control(['3D 동작','삼면도','일러스트','원화 비교'],'mode')}</nav>
      <div class="modelstage">
        <img src="${art(id)}_s${star}.webp" alt="${esc(t.name)} ${star}성 전신 일러스트">
        <div class="comparetitle"><b>원화</b><b>3D</b></div>
        <p class="progress3d" role="status">3D 준비 중</p>
      </div>
      <div class="angles">
        <span>${icon('roll')} 드래그 회전</span><button data-zoom>확대</button>
        <nav aria-label="시점">${control(['정면','측면','후면'],'angle',-1)}</nav>
      </div>
      <div class="three-labels"><span>정면</span><span>측면</span><span>후면</span></div>
      <section class="motionbar" aria-label="동작 미리보기">
        <nav aria-label="동작 선택">${control(names,'act')}</nav>
        <div class="timeline">
          <button data-play aria-label="일시 정지">${icon('pause')}</button>
          <button data-replay aria-label="처음부터 재생" title="처음부터 재생">${icon('roll')}</button>
          <input type="range" value="0" min="0" max="60" step="1" aria-label="동작 프레임">
          <output aria-label="현재 프레임"></output>
          <select aria-label="재생 속도"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option></select>
        </div>
      </section>
    </section>
    <div class="specs">
      <div class="stats">${statCells(t)}</div>
      <aside class="guide-role" aria-label="주특기와 전투 요령">
        <h4>${roleBadge(t,t.specialty)}</h4>
        <p>${esc(t.roleTip)}</p>
      ${t.style ? `<div class="guide-passive">
        <div>
          <h4>${t.openingSkill?'개전 스킬 · '+esc(t.openingSkill):esc(t.style)+' 고유 효과'}</h4>
          <button data-do="lab" data-id="${t.id}" data-star="${star}">${icon('beat')}장비별 피해 비교</button>
        </div>
        <p>${esc(t.passive)}</p>
      </div>` : ''}
      </aside>
      <section>
        <h4>${icon('sword')}${esc(t.weapon)}</h4>
        <p>${esc(t.attackDesc)}</p>
        <h4>${icon('wand')}${esc(t.skill)}</h4>
        <p>${esc(t.motionDesc)}</p>
        <p class="impact">${esc(t.desc)}</p>
      </section>
      <nav class="training" aria-label="참여하는 조합">${links}</nav>
    </div>
    ${loadout(t)}
  </article>
  <button class="block" data-do="book">${icon('back')}선생님 목록</button>`;
}

function mount(modal,id,star){
  const panel=modal.querySelector('.folio');
  const image=panel.querySelector('img'), buttons=panel.querySelectorAll('.tiers button');
  let viewer, closed=false;
  function fallback() {
    if(closed)return;
    panel.dataset.view='art';
    delete panel.dataset.loading;
    panel.querySelector('.switch').hidden=true;
    panel.querySelector('.progress3d').textContent='이 기기에서는 일러스트로 볼 수 있어요.';
    panel.dataset.fallback='';
  }
  function change(e) {
    const b=e.target.closest('.tiers button');
    if(!b)return;
    e.stopPropagation();
    star=Number(b.dataset.star);
    for(const x of buttons)x.setAttribute('aria-pressed',String(x===b));
    for(const x of panel.querySelectorAll('.turn,[data-do="lab"]'))x.dataset.star=String(star);
    const t=teacherAtStar(id,star);
    panel.querySelector('.stats').innerHTML=statCells(t);
    panel.querySelector('.impact').textContent=t.desc;
    panel.querySelector('.guide-role > p').textContent=t.roleTip;
    if(t.style)panel.querySelector('.guide-passive p').textContent=t.passive;
    image.src=art(id)+'_s'+star+'.webp';
    image.alt=t.name+' '+star+'성 전신 일러스트';
    if(viewer)viewer.tier(star);
  }
  panel.addEventListener('click',change);
  import('./guide3d.js').then(({preview})=>{
    if(!closed&&panel.isConnected){
      viewer=preview(panel,id,star,fallback);
      delete panel.dataset.loading;
    }
  }).catch(e=>{
    console.warn('3D 미리보기 대신 일러스트를 표시합니다.',e);
    fallback();
  });
  return ()=>{ closed=true; panel.removeEventListener('click',change); viewer?.dispose(); };
}

function members(tr) {
  if (!tr.fusion) return tr.ids.map(id => esc(T[id].name)).join(' · ');
  return tr.subjects.map(subject => {
    const who = tr.ids.filter(i => T[i].subject === subject).map(i => esc(T[i].name)).join(' / ');
    return `<b>${esc(subject)}</b> ${who}`;
  }).join('<br>');
}

function combos() {
  return [false,true].map(fusion => {
    const section = fusion ? '융합 조합 · 두 과목에서 한 명씩' : '교과 조합 · 서로 다른 선생님 두 명부터';
    return `<h3>${section}</h3>` + TRAITS.map((tr, i) => tr.fusion !== fusion ? '' :
      `<button class="trow" data-do="synergy" data-id="${i}" style="justify-content:flex-start;text-align:left;font-weight:400;overflow-wrap:anywhere">
        ${seal(i)}<div><h3>${esc(tr.name)}</h3><p>${esc(tr.desc)}</p><small>${members(tr)}</small></div>
      </button>`).join('');
  }).join('');
}

function synergy(id) {
  const tr = TRAITS[id];
  const need = tr.fusion ? '두 과목의 선생님을 한 명 이상씩 출전시키세요.' :
    '서로 다른 선생님을 '+tr.tiers.join('명, ')+'명 출전시켜 효과를 받으세요.';
  const teams = tr.fusion ? tr.subjects.map(subject => tr.ids.filter(i => T[i].subject === subject)) : [tr.ids];
  return `<div class="trow">${seal(id)}<div><h3>${tr.fusion ? '융합 조합' : '교과 조합'}</h3>
    <p>${esc(tr.desc)}</p></div></div>
    <p class="note" style="margin:1em 0">${need}</p>
    ${teams.map(ids => `<section style="margin:.8em 0">
      ${tr.fusion ? `<p class="mint" style="margin-bottom:.45em"><b>${esc(T[ids[0]].subject)}</b>${ids.length > 1 ? ' 중 한 명' : ''}</p>` : ''}
      <div class="roster" style="grid-template-columns:repeat(${Math.min(3,Math.max(2, ids.length))},minmax(0,1fr));max-width:${ids.length > 2 ? 390 : 262}px">${ids.map(card).join('')}</div>
    </section>`).join('')}
    <button class="block" data-do="synergies">${icon('back')}전체 조합표</button>`;
}

function instructions() {
  const letterMana=[1,2,3].map(star=>teacherAtStar(16,star).giftMp).join('·');
  const steps = [
    ['book', '판마다 바뀌는 오늘의 수업', '첫 회전판에서 전 팀 공통 규칙을 확인하세요. 짝꿍 수업은 같은 줄 한쪽에만 이웃을 두면 시작 마나 +12, 자율 학습은 양쪽을 비우면 공속 +12%예요.', '안전 실습은 두 번째 줄에 최대 체력 14% 보호막을 8초 동안 줘요. 교환 장터는 4·8·12라운드마다 무료 새로고침 2회를 더 줘요. 준비 중 조합 창에서 현재 수업을 확인하세요.'],
    ['star', '회전초밥은 한 명씩 차례대로', '장비를 든 선생님이 생존 인원보다 한 명 더 돌아요. 최소 9명, 최대 17명이에요. 내 차례가 되면 10초 안에 회전판의 선생님이나 고정 목록의 이름을 누르세요. 내 마스코트가 달려가 닿으면 영입해요. 빈 곳을 누르거나 방향키로 직접 움직여도 돼요.', '첫 순서는 무작위예요. 5라운드부터 다섯 라운드마다 체력이 낮은 사람부터 골라요. 시간이 끝나면 남은 선생님 중 한 명을 자동으로 영입해요.'],
    ['people', '처음 고른 선생님은 바로 출전해요', '이후 회전초밥에서 영입한 선생님은 대기석에 오거나 승급에 합류해요. 대기석이 꽉 차고 승급도 안 되면 장비와 3골드를 받아요.'],
    ['coin', '첫 6골드와 수입 혜택', '학급 지원금은 지금 1골드와 매 라운드 1골드, 저축 장려금은 10골드당 추가 이자 1골드로 최대 3골드, 교환권은 매 라운드 첫 새로고침 무료예요. 이 중 한 가지를 고르세요.', '골드 버튼을 누르면 다음 수입을 미리 볼 수 있어요.'],
    ['shield', '장비는 선생님 한 명당 세 개까지', '몬스터를 이기면 장비 하나를 더 받아요. 6·11라운드 승리 보상은 다음 준비 시간에 두 장비 중 하나를 골라요. 준비 시간에 가방을 열어 선생님 한 명에게 서로 다른 장비를 최대 세 개까지 장착하세요.', '승급하면 서로 다른 장비 세 개까지 유지해요. 중복되거나 남는 장비는 가방으로 돌아와요. 판매하면 장착했던 장비를 모두 돌려받아요.', gearList()],
    ['gear', '한 선생님에게 정해진 재료를 하나씩 주세요', '이상조에게 스톱워치를 장착한 뒤 속기 깃펜을 주면 그 자리에서 질풍 깃펜이 완성돼요. 순서를 바꿔도 같아요. 회전판의 ↑ 표시는 내가 가진 장비와 짝이 맞는 재료예요.', '조합은 무료예요. 세 칸이 다 차도 두 번째 재료를 주면 첫 번째 재료가 있던 칸에서 완성돼요. 다른 장비는 그대로예요. 완성품은 다시 조합하거나 분해할 수 없어요.', recipes()],
    ['fork', '착용자에 따라 바뀌는 장비', '회전 컴퍼스와 갈래 화살을 합치면 분열의 교본이 돼요. 이상조는 붙어 있는 적을 함께 때리고, 황민지는 사거리 안의 다른 적에게 화살을 더 쏴요. 추가 타격에는 치명타와 강화 평타가 적용되지 않고 마나도 차지 않아요.', '방전 코일과 메아리 수정으로 만든 공명 코일은 근접 선생님이 평타를 세 번 맞으면 주변에 방전하고, 원거리 선생님이 스킬을 쓰면 체력 비율이 가장 낮은 적을 공격해요. 같은 효과는 강한 쪽만 적용돼요.'],
    ['shield', '탱커가 앞줄을 지켜요', '적이 몰린 곳에 김혜진을 세우면 주변 적을 기절시켜요. 정선민은 옆 칸의 아군을, 남정삼은 체력 비율이 가장 낮은 다른 아군을 보호해요.'],
    ['aim', '근접 딜러와 원거리 딜러', '근접 딜러는 탱커 옆에서, 원거리 딜러는 뒤에서 공격해요. 평타 딜러는 연속으로 빠르게 때려요. 스킬 딜러는 천천히 공격하고 한 발마다 마나를 더 많이 얻어요.', '원거리 하이브리드인 배혜진과 조홍범은 평타와 스킬을 연계해요. 도감에서 역할별로 선생님을 고르면 주특기와 추천 장비를 볼 수 있어요.'],
    ['heart', '지원가는 힐러와 버퍼로 나뉘어요', '한 명이 집중 공격을 받으면 신주희의 단일 회복이, 여러 명이 함께 다치면 장예원의 전체 회복이 좋아요. 신주희는 치료한 아군의 공격 속도도 높여요.', `평타 딜러가 많다면 아군 전체의 공격 속도를 높이는 김태규를 고르세요. 최희경은 다른 아군에게 편지를 보낼 때 1·2·3성 순으로 마나를 ${letterMana}씩 줘요.`],
    ['lightning', '이상조와 장유진으로 운동 역학을 완성하세요', '체육과 과학이 함께 출전하면 장유진·이상조·안정효의 공격 속도가 40% 올라요. 기본 공속이 빠른 이상조는 두 번째 평타마다 전기 공격이 더 자주 나가요. 작용 반작용을 쓰면 다음 네 번의 평타가 더 강해져요.', '속기 깃펜으로 연타를 늘리고 채점 펜으로 피해를 높여 보세요. 보온 물병은 평타로 깎은 체력의 일부를 회복시켜요.'],
    ['beat', '장비별 피해 비교와 전투 분석', '딜러의 도감에서 별 단계를 고르고 장비별 피해 비교를 누르세요. 허수아비 셋을 12초씩 12번 공격한 평균으로 장비 효과를 비교해요. 표적 수를 하나로 바꿀 수도 있어요.', '다음 준비 시간에 전투 분석을 열면 직전 전투의 평타·스킬 피해, 보호막으로 막은 피해, 실제 회복량과 마나 지원량을 볼 수 있어요.'],
    ['people', '대기석에서 칠판으로', '상점에서 3골드로 영입한 선생님을 누르고 칠판 아래쪽 네 줄 중 한 칸을 누르세요. 직접 끌어다 놓아도 돼요. 다른 선생님이 있는 칸에 놓으면 자리를 바꿔요.', '앞줄에는 탱커와 근접 딜러를, 뒷줄에는 원거리 딜러와 지원가를 배치해 보세요.'],
    ['shield', '많은 선생님이 출전할 때', '대전에서 양 팀을 합쳐 13명 이상 출전하면 양쪽 모두 처음 3초 동안 보호막을 얻어요. 12명을 넘는 한 명마다 각자 최대 체력의 3%씩, 최대 18%까지 받아요.', '7대7은 6%, 8대8은 12%, 9대9는 18%예요. 대기석은 세지 않으며 몬스터전에는 적용되지 않아요.'],
    ['sword', '암살자의 기습과 방어', '변하다는 우리 뒤 두 줄에서 시작하면 같은 쪽에 가까운 상대 뒷줄의 원거리 딜러나 지원가에게 뛰어들어 후열 기습 스킬을 써요. 후방 침투 전술을 따로 선택할 필요가 없어요.', '목표 옆에 탱커를 붙이면 기습이 막히고 탱커가 평타를 맞아요. 착지할 칸이나 목표가 없으면 걸어서 싸워요.'],
    ['shield', '군중 제어를 막는 법', '기절하면 행동을 멈추고 침묵에 걸리면 이동과 평타만 가능해요. 조홍범은 적의 공격 속도를 낮춰요.', '남정삼의 결계는 기절·침묵·공격 속도 감소를 한 번 막고, 장예원은 이미 걸린 침묵과 공격 속도 감소를 풀어요.'],
    ['star', '같은 선생님 셋을 모으세요', '칠판과 대기석을 합쳐 1성 셋이 모이면 2성, 2성 셋이 모이면 3성이 돼요. 승급하면 기본 능력치와 스킬이 함께 강해져요.', '선생님 도감에서 별 단계를 눌러 공격력과 방어력, 마나, 스킬 효과가 어떻게 달라지는지 비교해 보세요.'],
    ['team', '조합은 칠판에서만', '체육과 음악을 함께 세우면 처음 세 번의 적 처치마다 아군 전체가 자기 최대 체력의 4%씩 회복해요. 같은 선생님을 여러 명 세워도 조합에는 한 명으로 계산해요.'],
    ['link', '교체 전에 조합을 비교하세요', '준비 중 내 조합에서 조합 설계를 열면 새로 발동할 효과와 사라지는 효과가 함께 보여요. 상점의 조합 +숫자는 기존 조합 단계를 잃지 않고 추가하거나 강화할 수 있는 효과의 수예요.', '입체 도형이 발동하면 앞줄의 남정삼은 방어력이, 뒷줄의 조홍범은 공격력과 스킬 피해가 올라요. 전술 설정에서 선생님을 누르면 적용된 능력치를 볼 수 있어요.'],
    ['eye', '상대를 정찰하고 전술을 정해요', '준비 중 전술 설정을 열어 이번 상대의 배치와 장비를 확인하세요. 왼쪽·중앙·오른쪽 중 한 구역과 전술을 골라 적용하면 전투 첫 8초 동안 지시를 따라요.', '빈자리를 채운 AI의 전술은 준비 중에 볼 수 있어요. 학생의 전술은 전투가 시작되면 공개돼요. 좌우는 내 칠판 기준이에요.'],
    ['aim', '집중 공격과 후방 침투', '집중 공격은 체력이 가장 낮은 적을 노려요. 목표가 멀면 사거리 안의 적부터 공격해요. 후방 침투는 근접 딜러 한 명만 빈길을 따라 뒷줄을 노려요.', 'AI의 침투 방향을 보고 그쪽 앞줄에 탱커를 세워 보세요. 침투 중인 적이 아군과 맞닿으면 멈춰 싸워요.'],
    ['shield', '호위와 돌격', '호위는 우리 구역에서 체력이 가장 낮은 아군 곁으로 근접 선생님이 이동해 기본 공격을 대신 맞아요. 돌격은 지정 구역 맨 앞 적을 향해 1.5배 속도로 이동하다 사거리에 적이 들어오면 멈춰 싸워요.', '호위는 스킬 피해를 대신 막지 못해요. 돌격으로 한곳에 모이면 광역 스킬에 취약해요.'],
    ['sword', '전투는 자동으로', '준비를 마치면 선생님들이 스스로 움직이고 공격해요. 마나가 차면 스킬을 써요. 1·2·6·11·16라운드에는 몬스터와 싸워요.', '3·7·12라운드에는 남은 경기 동안 적용할 연수를 하나씩 고르세요.'],
    ['timer', '칠판 위 전투를 읽는 법', '스킬을 쓰면 시전자 발밑에 고리가 차오르고 대상 칸이 빛나요. 아군은 초록색, 상대는 빨간색 체력 막대가 표시돼요. 혼자 연습에서는 기본 1배속에서 1.5배속, 3배속으로 바꿀 수 있어요.'],
    ['xp', '레벨만큼 출전해요', '라운드를 넘길 때마다 경험치가 2씩 올라요. 4골드로 경험치 4를 더 살 수 있어요. 최고 레벨은 9예요.'],
    ['roll', '상점 새로고침과 판매', '2골드로 상점을 바꿔요. 카드 왼쪽 위 자물쇠를 누르면 그 칸만 구매하거나 잠금을 풀 때까지 남아요. 골드 옆 자물쇠는 다음 자동 갱신을 한 번 건너뛰어요. 선생님을 상점으로 끌거나 설명 창에서 팔면 1·2·3성 순으로 3·9·27골드를 돌려받아요.'],
    ['people', '모든 팀이 선생님 카드를 나눠 써요', `AI를 포함한 시작 팀 수에 ${COPIES_PER_TEAM}을 곱하면 선생님별 카드 수가 돼요. 8팀이면 선생님마다 ${8*COPIES_PER_TEAM}장이에요. 다른 팀이 많이 모을수록 내 상점에 뜰 확률이 낮아져요.`, '1성은 1장, 2성은 3장, 3성은 9장이에요. 상점과 회전초밥에 진열된 카드도 남은 수량에서 빠져요. 팔거나 탈락하면 카드가 돌아와요.'],
    ['savings', '저축하면 이자가 붙어요', '다음 라운드에 기본 5골드와 보유액 10골드당 이자 1골드를 받아요. 이자는 최대 5골드예요.'],
    ['coin', '연승과 연패 모두 보너스가 있어요', '대전에서 이기면 승리 보너스, 지면 위로금으로 1골드를 받아요. 2~3연승·연패는 1골드, 4회는 2골드, 5회부터는 3골드를 더 받아요.', '5연패라면 위로금과 연패 보너스를 합쳐 다음 라운드에 4골드를 받아요. 무승부면 기록이 끝나고 몬스터전에서는 연속 기록과 보너스가 유지돼요.'],
    ['trophy', '마지막 한 팀이 우승해요', '두 팀 이상 남으면 20라운드를 넘어 계속해요. 시작 체력은 AI를 포함한 팀 수에 따라 정해져요. 2팀은 120, 4팀은 75, 8팀은 55, 16팀은 45로 시작해요.', '접전일수록 체력을 아낄 수 있어요. 20라운드에 상대 1성 한 명만 남으면 피해 6, 2성 네 명이 남으면 피해 17이에요.'],
    ['shield', '패배하면 체력이 얼마나 줄어드나요?', '살아남은 상대의 영입 비용을 더해요. 1성은 3골드, 2성은 9골드, 3성은 27골드예요. 기본 피해는 4라운드마다 1씩 늘어요. 여기에 생존 비용 합계에 현재 라운드를 곱하고 60으로 나눈 값을 올림해 더해요.', '몬스터전은 남은 몬스터 한 마리당 피해 1이에요. 17라운드부터 대전에서 비기면 양 팀 모두 기본 피해의 절반을 올림해 받아요.'],
    ['timer', '방장은 진행 관리에서 종료할 수 있어요', '라운드 종료를 누르면 남은 선택과 전투를 자동으로 처리하고 결과를 보여 줍니다. 경기 종료를 누르면 진행 중인 전투는 반영하지 않고 현재 순위를 확정합니다.', '결과 화면에서 같은 방 코드로 다시 한 판을 시작하거나 방을 닫을 수 있어요.'],
    ['join', '친구들과 한 방에서', '방장 외에 최대 16명이 같은 주소에서 참가합니다. 방장은 관전 창을 열어 두고 방 코드 네 자리를 알려 주세요. 학생은 참가하기에서 코드와 별명을 입력하세요. 연결이 끊기면 첫 화면의 재접속에서 본인 자리를 선택하세요.']
  ];
  return `<div class="how">${steps.map(([key, title, text, detail, extra='']) =>
    `<section class="trow">${seal(key)}<div><h3>${title}</h3><p>${text}</p>${detail ? `<small>${detail}</small>` : ''}${extra}</div></section>`).join('')}</div>
    <button data-do="synergies" class="block">${icon('book')}조합표 보기</button>`;
}

export function guide(type = 'book', id = 0, star = 1) {
  if(typeof document!=='undefined'&&!document.querySelector('link[data-folio]')){
    const style=document.createElement('link');
    style.rel='stylesheet'; style.href='./guide.css?v=roles1'; style.dataset.folio='';
    document.head.append(style);
  }
  if (type === 'help') return {title:'게임 방법', body:instructions(), width:'medium'};
  if (type === 'unit') {
    const i = index(id, T), tier = [1,2,3].includes(+star) ? +star : 1;
    return {title:T[i].title,body:profile(i,tier),width:'wide folio-modal',mount:el=>mount(el,i,tier)};
  }
  if (type === 'synergy') {
    const i = index(id, TRAITS);
    return {title:esc(TRAITS[i].name), body:synergy(i), width:''};
  }
  if (type === 'synergies') return {title:'조합표', body:tabs(type) + `<div class="traitbook">${combos()}</div>`, width:'wide'};
  return {title:'선생님 도감', body:tabs('book') + book(), width:'wide', mount:mountBook};
}
