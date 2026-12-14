import { T, TRAITS } from './battle.js';
import { icon } from './icons.js';

const esc = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const index = (n, list) => Number.isInteger(+n) && +n >= 0 && +n < list.length ? +n : 0;
const art = id => 'art/t' + String(id + 1).padStart(2, '0');
const colors = t => '--c:' + esc(t.color) + ';--d:' + esc(t.dark);
const seal = key => `<i class="seal">${icon(key)}</i>`;
const tabs = current => `<nav class="tabs" aria-label="도감">
  ${[['book', 'people', '선생님 14명'], ['synergies', 'team', '조합 13가지']].map(([key, glyph, title]) =>
    `<button data-do="${key}" class="${current === key ? 'active' : ''}" aria-pressed="${current === key}">${icon(glyph)}${title}</button>`).join('')}
</nav>`;

function card(id) {
  const t = T[id];
  return `<button data-do="unit" data-id="${id}" data-star="1" style="${colors(t)}">
    <img src="${art(id)}.webp" alt=""><b style="max-width:96%;overflow-wrap:anywhere">${esc(t.name)}</b>
    <small>${esc(t.subject)} · ${esc(t.role)}</small>
  </button>`;
}

function profile(id, star) {
  const t = T[id], scale = [0, 1, 1.8, 3.24][star];
  const stats = [
    ['체력', Math.round(t.hp * scale)], ['공격력', Math.round(t.atk * scale)],
    ['방어력', t.armor], ['마나', t.mana], ['사거리', t.range + '칸'], ['초당 공격', t.speed.toFixed(2) + '회']
  ];
  const links = TRAITS.map((tr, i) => tr.ids.includes(id) ?
    `<button data-do="synergy" data-id="${i}">${icon(i)}${esc(tr.name)}</button>` : '').join('');
  const stages = ['평소 수업', '공개 수업', '스승의 날'];
  return `<div class="profile" style="${colors(t)}">
    <div class="portrait">
      <img style="height:min(355px,51dvh,56vw)" src="${art(id)}_s${star}.webp" alt="${esc(t.name)} ${star}성">
      <em style="margin-top:.6em;font-weight:800">${stages[star - 1]}</em>
    </div>
    <div style="min-width:0">
      <nav class="tabs" aria-label="승급 단계">${[1, 2, 3].map(s =>
        `<button data-do="unit" data-id="${id}" data-star="${s}" aria-label="${s}성" aria-pressed="${s === star}" class="${s === star ? 'active' : ''}">${'★'.repeat(s)}</button>`).join('')}</nav>
      <h3 style="overflow-wrap:anywhere">${esc(t.name)}</h3>
      <p class="note">${esc(t.subject)} · ${esc(t.role)}</p>
      <div class="stats">${stats.map(([k,v]) => `<div>${k}<b>${esc(v)}</b></div>`).join('')}</div>
    </div>
  </div>
  <section class="trow" style="margin-top:1em">${seal('wand')}<div>
    <h3>${esc(t.skill)}</h3><p>${esc(t.desc)}</p>
  </div></section>
  <nav class="training" aria-label="참여하는 조합">${links}</nav>
  <button class="block" data-do="book">${icon('back')}선생님 목록</button>`;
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
    tr.max === 3 ? '셋 중 두 명이 모이면 발동하고, 세 명이 모두 모이면 더 강해집니다.' :
    '두 선생님을 함께 출전시키세요.';
  const teams = tr.fusion ? tr.subjects.map(subject => tr.ids.filter(i => T[i].subject === subject)) : [tr.ids];
  return `<div class="trow">${seal(id)}<div><h3>${tr.fusion ? '융합 조합' : '교과 조합'}</h3>
    <p>${esc(tr.desc)}</p></div></div>
    <p class="note" style="margin:1em 0">${need}</p>
    ${teams.map(ids => `<section style="margin:.8em 0">
      ${tr.fusion ? `<p class="mint" style="margin-bottom:.45em"><b>${esc(T[ids[0]].subject)}</b>${ids.length > 1 ? ' 중 한 명' : ''}</p>` : ''}
      <div class="roster" style="grid-template-columns:repeat(${Math.max(2, ids.length)},minmax(0,1fr));max-width:${ids.length > 2 ? 390 : 262}px">${ids.map(card).join('')}</div>
    </section>`).join('')}
    <button class="block" data-do="synergies">${icon('back')}전체 조합표</button>`;
}

function instructions() {
  const steps = [
    ['coin', '6골드로 시작해요', '상점의 선생님을 누르면 3골드에 영입해요. 첫 라운드에는 한 명만 출전할 수 있으니 탱커나 돌격부터 골라 보세요.'],
    ['people', '대기석에서 칠판으로', '선생님을 누르고 칠판 아래쪽 네 줄 중 한 칸을 누르세요. 직접 끌어다 놓아도 돼요. 다른 선생님이 있는 칸에 놓으면 자리를 바꿔요.', '앞줄은 탱커와 돌격, 뒷줄은 사격과 지원에 어울려요.'],
    ['star', '같은 선생님 셋을 모으세요', '칠판과 대기석을 합쳐 1성 셋이 모이면 2성, 2성 셋이 모이면 3성이 돼요. 한 단계마다 체력과 공격력이 1.8배가 돼요.'],
    ['team', '조합은 칠판에서만', '체육과 음악을 함께 세우면 적을 쓰러뜨릴 때마다 아군 전체가 체력을 12%씩 회복해요. 같은 선생님을 여러 명 세워도 조합에는 한 명으로 계산해요.'],
    ['sword', '전투는 자동으로', '준비를 마치면 선생님들이 스스로 움직이고 공격해요. 마나가 차면 스킬을 써요. 1·2·6·11·16라운드에는 몬스터와 싸워요.', '3·7·12라운드에는 남은 경기 동안 적용할 연수를 하나씩 고르세요.'],
    ['xp', '레벨만큼 출전해요', '라운드를 넘길 때마다 경험치가 2씩 올라요. 4골드로 경험치 4를 더 살 수 있어요. 최고 레벨은 9예요.'],
    ['roll', '상점 새로고침과 판매', '2골드로 상점을 바꾸거나 자물쇠를 눌러 다음 라운드까지 남은 카드를 보관하세요. 선생님을 상점으로 끌거나 설명 창에서 팔면 1·2·3성 순으로 3·9·27골드를 돌려받아요.'],
    ['savings', '저축하면 이자가 붙어요', '다음 라운드에 기본 5골드와 보유액 10골드당 이자 1골드, 최대 5골드를 받아요. 대전에서 2·4·6연승 또는 연패를 하면 각각 1·2·3골드가 더 들어와요.'],
    ['trophy', '마지막까지 살아남으세요', '시작 체력은 40이에요. 지면 남은 상대 수만큼 체력을 잃고 0이 되면 탈락해요. 17라운드부터 패배 시 추가 피해가 매 라운드 1씩 늘어요.', '마지막까지 남으면 우승! 24라운드에도 여럿 남으면 체력, 대전 승수, 출전 전력 순으로 결정해요.'],
    ['join', '친구들과 한 방에서', '한 명이 방을 만들고 나머지는 참가하기에서 네 자리 코드를 입력하세요. 방장은 경기가 끝날 때까지 게임 창을 열어 두세요.']
  ];
  return `<div class="how">${steps.map(([key, title, text, detail]) =>
    `<section class="trow">${seal(key)}<div><h3>${title}</h3><p>${text}</p>${detail ? `<small>${detail}</small>` : ''}</div></section>`).join('')}</div>
    <button data-do="synergies" class="block">${icon('book')}조합표 보기</button>`;
}

export function guide(type = 'book', id = 0, star = 1) {
  if (type === 'help') return {title:'게임 방법', body:instructions(), width:'medium'};
  if (type === 'unit') {
    const i = index(id, T);
    return {title:esc(T[i].title), body:profile(i, [1,2,3].includes(+star) ? +star : 1), width:'medium'};
  }
  if (type === 'synergy') {
    const i = index(id, TRAITS);
    return {title:esc(TRAITS[i].name), body:synergy(i), width:''};
  }
  if (type === 'synergies') return {title:'조합표', body:tabs(type) + `<div class="traitbook">${combos()}</div>`, width:'wide'};
  return {title:'선생님 도감', body:tabs('book') + `<div class="roster">${T.map((_, i) => card(i)).join('')}</div>`, width:'wide'};
}
