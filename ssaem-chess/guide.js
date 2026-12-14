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
    <small>${esc(t.subjectLabel||t.subject)} · ${esc(t.role)}</small>
  </button>`;
}

const stages=['평소 수업','공개 수업','스승의 날'];
const names=['대기','이동','공격','스킬','피격','쓰러짐','승리'];
function control(values, key, selected=0) {
  return values.map((label,i)=>`<button data-${key}="${i}" aria-pressed="${i===selected}">${label}</button>`).join('');
}
function profile(id, star) {
  const t = T[id], scale = [0, 1, 1.8, 3.24][star];
  const stats = [
    ['체력', Math.round(t.hp * scale)], ['공격력', Math.round(t.atk * scale)],
    ['방어력', t.armor], ['마나', t.mana], ['사거리', t.range + '칸'], ['초당 공격', t.speed.toFixed(2) + '회']
  ];
  const links = TRAITS.map((tr, i) => tr.ids.includes(id) ?
    `<button data-do="synergy" data-id="${i}">${icon(i)}${esc(tr.name)}</button>` : '').join('');
  const neighbor=dir=>`<button data-do="unit" data-id="${(id+dir+T.length)%T.length}" data-star="${star}" class="turn" aria-label="${dir<0?'이전':'다음'} 선생님">${icon('back')}</button>`;
  return `<article class="folio" style="${colors(t)};--light:${esc(t.light)}" data-view="art" data-loading>
    <div class="identity">
      <div class="who">
        ${neighbor(-1)}
        <div><h3>${esc(t.name)}</h3><p>${esc(t.subjectLabel||t.subject)} · ${esc(t.role)}</p></div>
        ${neighbor(1)}
      </div>
      <nav class="tiers" aria-label="승급 단계">${[1,2,3].map(s=>
        `<button data-do="unit" data-id="${id}" data-star="${s}" aria-label="${s}성" aria-pressed="${s===star}"><span>${'★'.repeat(s)}</span>${stages[s-1]}</button>`).join('')}
      </nav>
    </div>
    <section class="modelpane" aria-label="캐릭터 미리보기">
      <nav class="switch" aria-label="보기 방식">${control(['3D 동작','삼면도','일러스트'],'mode')}</nav>
      <div class="modelstage">
        <img src="${art(id)}_s${star}.webp" alt="${esc(t.name)} ${star}성 전신 일러스트">
        <p class="progress3d" role="status">3D 준비 중</p>
      </div>
      <div class="angles">
        <span>${icon('roll')} 드래그로 회전</span>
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
      <div class="stats">${stats.map(([k,v])=>`<div>${k}<b>${esc(v)}</b></div>`).join('')}</div>
      <section>
        <h4>${icon('sword')}${esc(t.weapon)}</h4>
        <p>${esc(t.attackDesc)}</p>
        <h4>${icon('wand')}${esc(t.skill)}</h4>
        <p>${esc(t.motionDesc)}</p>
        <p class="impact">${esc(t.desc)}</p>
      </section>
      <nav class="training" aria-label="참여하는 조합">${links}</nav>
    </div>
  </article>
  <button class="block" data-do="book">${icon('back')}선생님 목록</button>`;
}

function mount(modal,id,star){
  const panel=modal.querySelector('.folio'), t=T[id];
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
    for(const x of panel.querySelectorAll('.turn'))x.dataset.star=String(star);
    const stats=panel.querySelectorAll('.stats b'),scale=[0,1,1.8,3.24][star];
    stats[0].textContent=Math.round(t.hp*scale);
    stats[1].textContent=Math.round(t.atk*scale);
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
    ['star', '회전초밥에서 첫 선생님을 고르세요', '시작 후 20초 동안 선생님과 장비 여덟 쌍이 돌아요. 원하는 쌍을 누르고 영입을 확정하면 장비를 착용한 채 바로 출전해요.', '다른 사람이 먼저 고른 쌍은 선택할 수 없어요. 시간이 끝나면 남은 한 쌍을 받아요.'],
    ['coin', '첫 6골드와 수입 혜택', '학급 지원금은 지금 1골드와 매 라운드 1골드, 저축 장려금은 10골드당 추가 이자 1골드로 최대 3골드, 교환권은 매 라운드 첫 새로고침 무료예요. 이 중 한 가지를 고르세요.', '골드 버튼을 누르면 다음 수입을 미리 볼 수 있어요.'],
    ['shield', '가방에서 장비를 바꿔요', '몬스터를 이기면 장비 하나를 더 받아요. 준비 시간에 선생님 한 명당 하나씩 장착하세요. 선생님이 승급하면 장비 한 개를 유지하고 나머지는 가방으로 돌아가요.', '금색 마름모는 장비를 착용했다는 표시예요. 판매한 선생님의 장비도 가방으로 돌아와요.'],
    ['people', '대기석에서 칠판으로', '상점에서 3골드로 영입한 선생님을 누르고 칠판 아래쪽 네 줄 중 한 칸을 누르세요. 직접 끌어다 놓아도 돼요. 다른 선생님이 있는 칸에 놓으면 자리를 바꿔요.', '앞줄은 탱커와 돌격, 뒷줄은 사격과 지원에 어울려요.'],
    ['star', '같은 선생님 셋을 모으세요', '칠판과 대기석을 합쳐 1성 셋이 모이면 2성, 2성 셋이 모이면 3성이 돼요. 한 단계마다 체력과 공격력이 1.8배가 돼요.'],
    ['team', '조합은 칠판에서만', '체육과 음악을 함께 세우면 적을 쓰러뜨릴 때마다 아군 전체가 체력을 12%씩 회복해요. 같은 선생님을 여러 명 세워도 조합에는 한 명으로 계산해요.'],
    ['sword', '전투는 자동으로', '준비를 마치면 선생님들이 스스로 움직이고 공격해요. 마나가 차면 스킬을 써요. 1·2·6·11·16라운드에는 몬스터와 싸워요.', '3·7·12라운드에는 남은 경기 동안 적용할 연수를 하나씩 고르세요.'],
    ['xp', '레벨만큼 출전해요', '라운드를 넘길 때마다 경험치가 2씩 올라요. 4골드로 경험치 4를 더 살 수 있어요. 최고 레벨은 9예요.'],
    ['roll', '상점 새로고침과 판매', '2골드로 상점을 바꿔요. 카드 왼쪽 위 자물쇠를 누르면 그 칸만 구매하거나 잠금을 풀 때까지 남아요. 골드 옆 자물쇠는 다음 자동 갱신을 한 번 건너뛰어요. 선생님을 상점으로 끌거나 설명 창에서 팔면 1·2·3성 순으로 3·9·27골드를 돌려받아요.'],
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
    const i = index(id, T), tier = [1,2,3].includes(+star) ? +star : 1;
    if(typeof document!=='undefined'&&!document.querySelector('link[data-folio]')){
      const style=document.createElement('link');
      style.rel='stylesheet'; style.href='./guide.css'; style.dataset.folio='';
      document.head.append(style);
    }
    return {title:T[i].title,body:profile(i,tier),width:'wide folio-modal',mount:el=>mount(el,i,tier)};
  }
  if (type === 'synergy') {
    const i = index(id, TRAITS);
    return {title:esc(TRAITS[i].name), body:synergy(i), width:''};
  }
  if (type === 'synergies') return {title:'조합표', body:tabs(type) + `<div class="traitbook">${combos()}</div>`, width:'wide'};
  return {title:'선생님 도감', body:tabs('book') + `<div class="roster">${T.map((_, i) => card(i)).join('')}</div>`, width:'wide'};
}
