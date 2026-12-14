import {planBar,strategy} from './tactics.js';
import {readPractice,storePractice,resumePractice} from './practice.js';
import {finale} from './finale.js';
import {mountLab,damageSummary,analysisView} from './damage.js';
import {Report} from './report.js';
import {T,PERKS,TRAITS,traits,fight} from './battle.js';
import {START_HP,XP,sellPrice,itemById} from './game.js';
import {Session,clean} from './session.js';
import {Arena} from './arena.js';
import {Sound} from './sound.js';
import {icon} from './icons.js';
import {guide} from './guide.js';
import {mountWheel} from './draft.js';
import {incomeSelection,accounting,fundsChip,
  allUnits,bagIcon,badge,unitEquipment,inventory} from './bonusUI.js';

const $=id=>document.getElementById(id);
const q=sel=>Array.from(document.querySelectorAll(sel));
const artUrl=(id,star)=>'art/t'+String(+id+1).padStart(2,'0')+(star?'_s'+star:'')+'.webp';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const html=(id,s)=>{const el=$(id);if(el._markup!==s){el.innerHTML=s;el._markup=s}};
const price=n=>'<span class="price"><i class="coin"></i>'+n+'</span>';
const btn=(act,label,css='',attr='')=>'<button data-do="'+act+'" class="'+css+'" '+attr+'>'+label+'</button>';
const block=(act,label,css='')=>btn(act,label,'block '+css);
const colors=t=>'--c:'+t.color+';--d:'+t.dark;
const cache=new Map();
function art(id,star=1){
  const url=artUrl(id,star);
  if(!cache.has(url)){
    const im=new Image();im.src=url;cache.set(url,im);
  }
  return cache.get(url);
}
const arena=new Arena($('arena'),art),sound=new Sound();
const perkIcons=['heart','shield','sword','lightning','science','timer','aim','chef','book','xp','wand','star'];
const report=new Report($('report'));
let lastDamage=null,replayRound=0,records=[],fixture=null;
const analysisBtn=()=>lastDamage?block('damage',lastDamage.round+'R 피해 분석','analyze'):'';
let session=null,modal='',selected=-1,hand=null,lastPhase='',replay=null,watch=-1,silent=false,toastId=0,prevSeconds=0;
const game=()=>session?.match;
const player=()=>game()?.players[session.me];
const canMove=()=>game()?.phase==='prep'&&player()?.hp>0&&!player().ready&&!session.paused;
const unitAt=i=>i<28?player()?.board[i]:player()?.bench[i-28];
let unmount=null,bagTarget=-1;
const forced=new Set(['perk','income','carousel','end']);
function openLab(id,star,u,pos,gear){
  show('lab','사격 · 장비별 피해 비교','<section class="damage-lab"></section>','wide');
  unmount=mountLab($('modal').querySelector('.damage-lab'),id,star,u,pos,gear);
}
function openBag(i){
  const p=player(),units=allUnits(p);
  bagTarget=units.find(x=>x.i===i)?.i??units.find(x=>p.items.length?!x.u.item2:x.u.item)?.i??units[0]?.i??-1;
  if(modal!=='bag'){
    show('bag','장비 가방','<section id="bagcontents"></section>','medium');
    $('modal').querySelector('h2').insertAdjacentHTML('afterend','<small id="bagtime"></small>');
  }
  html('bagcontents',inventory(p,bagTarget,canMove()));
}
const preset=new URLSearchParams(location.search).get('room');
function notify(msg,error=true){
  if(!msg)return;
  if(error)sound.ui('error');
  $('toast').textContent=msg;$('toast').hidden=false;
  clearTimeout(toastId);toastId=setTimeout(()=>$('toast').hidden=true,2600);
}
function paintSound(){
  if(silent!==sound.muted)sound.mute(silent);
  q('[data-do="audio"]').forEach(b=>{
    b.innerHTML=icon(silent?'muted':'audio')+(b.classList.contains('block')?'효과음 '+(silent?'켜기':'끄기'):'');
    b.title=silent?'효과음 켜기':'효과음 끄기';b.setAttribute('aria-label',b.title);
  });
}
function closeModal(){
  unmount?.();unmount=null;
  modal='';$('overlay').hidden=true;$('modal').replaceChildren();session?.pause(false);
  $('home').inert=false;$('game').inert=false;
}
function show(type,title,body,width='',force=false){
  stopDrag();unmount?.();unmount=null;
  modal=type;$('overlay').hidden=false;const el=$('modal');
  el.className=width;el.setAttribute('aria-label',title);
  el.innerHTML='<div class="mhead"><h2>'+esc(title)+'</h2>'+(force?'':btn('close',icon('close'),'close','aria-label="닫기"'))+'</div>'+body;
  el.scrollTop=0;
  $('home').inert=true;$('game').inert=true;
  session?.pause(!forced.has(type)&&type!=='bag'&&type!=='tactics');
  el.focus({preventScroll:true});
}
function dismiss(){
  if(forced.has(modal))return;
  if(modal==='lobby')return leave();
  if(game()?.phase==='end')return endScreen(true);
  closeModal();
}
let hiddenPause=null;
function homePractice(){
  const saved=readPractice();
  document.querySelector('#home [data-do=solo] .small').textContent=saved?saved.g.round+'R 이어하기':'AI 7명과 대결';
}
function startSolo(saved){
  closeModal();
  session=new Session('solo',changed,notify);
  if(!saved){session.start();return}
  records=saved.rounds;lastDamage=records.at(-1)?.summary||null;
  try{resumePractice(session,saved)}
  catch{
    session.destroy();session=null;records=[];lastDamage=null;
    leave('저장 경기를 열 수 없습니다. 새 게임을 선택해 주세요.');
  }
}
function chooseSolo(){
  const data=readPractice();
  if(!data)return startSolo();
  const g=data.g,p=g.players[0],phase={carousel:'회전초밥',prep:'준비',battle:'전투',result:'라운드 완료'}[g.phase];
  show('continue','혼자 연습','<p class="note">'+g.round+'라운드 · '+phase+'<br>남은 체력 '+p.hp+' · '+p.gold+'골드 · '+Number(p.wins)+'승</p>'+
    block('resume',icon('play')+'이어하기','gold')+block('newSolo','새 게임')+
    '<p class="tiny">새 게임을 시작하면 이 브라우저에 저장된 경기를 덮어씁니다.</p>');
}
function leave(msg){
  if(session?.mode==='solo')storePractice(session,records);
  hiddenPause=null;
  session?.destroy();session=null;lastDamage=null;records=[];fixture=null;lastPhase='';watch=-1;selected=-1;replay=null;
  report.clear();stopDrag();arena.clear();sound.stop();closeModal();
  $('home').hidden=false;$('game').hidden=true;$('toast').hidden=true;
  if(location.search)history.replaceState(null,'',location.pathname);
  homePractice();
  if(msg)notify(msg,false);
}
function connectForm(host,code=''){
  let name='';try{name=sessionStorage.getItem('chess:name')||''}catch{}
  show(host?'host':'join',host?'방 만들기':'참가하기',
    '<form class="form" id="connect">'+
    (host?'':'<label>방 코드<input name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="0000" value="'+esc(code)+'" required></label>')+
    '<label>별명<input name="nick" maxlength="8" autocomplete="off" required placeholder="한글 · 영문 · 숫자 8자 이내" value="'+esc(name)+'"></label>'+
    (host?'<label>라운드 준비 시간<select name="seconds"><option value="35">35초 · 빠르게</option><option value="50" selected>50초 · 기본</option><option value="70">70초 · 천천히</option></select></label>':'')+
    '<p class="note">실명 대신 별명을 사용해 주세요. 방장과 참가자의 기기가 직접 연결됩니다.</p>'+
    '<button type="submit" class="block gold">'+icon(host?'people':'join')+(host?'방 열기':'입장하기')+'</button></form>');
  $('connect').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.target),nick=clean(fd.get('nick'));
    if(!nick)return notify('별명을 입력해 주세요.');
    try{sessionStorage.setItem('chess:name',nick)}catch{}
    const mode=host?'host':'guest';
    session=new Session(mode,changed,notify);
    session.connect(nick,host?'':fd.get('code'),host?Number(fd.get('seconds')):50);
    lobby();
  });
}
function lobby(){
  const s=session,host=s.mode==='host';
  const color=s.status==='online'?'mint':s.status==='error'?'red':'';
  const list=Array.from({length:8},(_,i)=>{
    const p=s.members[i];
    return '<div class="'+(p?'':'muted')+'"><small>'+(i+1)+'</small>'+(p?'<b>'+esc(p.name)+'</b>'+(i===0?'<small>방장</small>':i===s.me?'<small>나</small>':''):'빈자리')+'</div>';
  }).join('');
  show('lobby',host?'대기실 · 방장':'대기실',
    '<section class="lobby"><p class="tiny">방 코드</p><div class="roomcode"><b class="code">'+esc(s.code)+'</b>'+btn('invite',icon('copy')+'초대 링크')+'</div>'+
    '<p class="note"><span class="'+color+'">'+esc(s.detail)+'</span></p><div class="phead"><span>참가자 '+s.members.length+' / 8</span><small>준비 '+Number(s.roundTime)+'초</small></div><div class="guests">'+list+'</div>'+
    (host?'<label class="check"><input type="checkbox" id="fill" '+(s.fill?'checked':'')+'>빈자리에 AI 추가</label><p class="note">경기가 끝날 때까지 이 화면을 열어 두세요. 최대 8명이 한 방에서 함께 플레이합니다.</p>'+
    btn('begin',icon('play')+'경기 시작','block gold',s.members.length<2||s.status==='error'?'disabled':''):
    '<p class="note">'+(s.members.length?'방장이 시작하면 경기에 입장합니다.':'방장과 연결되면 참가자 목록이 표시됩니다.')+'</p>')+
    block('leave',host?'방 닫기':'나가기')+'</section>');
  if(host)$('fill').onchange=e=>{s.fill=e.target.checked;s.sync()};
}
function changed(kind,fx){
  if(kind==='leave')return leave(fx);
  if(!game())return lobby();
  if(fx){
    const gear=fx.key==='equip'||fx.key==='unequip';
    sound.ui(gear?'move':fx.key==='pick'?'buy':fx.key==='income'?'perk':fx.key);
    if(!gear)selected=-1;
    if(fx.up)notify('★'.repeat(fx.up)+' '+T[fx.id].name+' 승급!',false);
    if((fx.key==='income'||fx.key==='perk')&&modal===fx.key)closeModal();
    if(gear&&modal==='bag')openBag(bagTarget);
  }
  render();
  if(session.mode==='solo')storePractice(session,records);
}
function menu(){
  const room=session.code;
  show('menu',room?'방 코드 '+room:'혼자 연습',
    '<p class="note">'+(room?'메뉴를 열어도 교실 대전은 계속 진행됩니다.':'잠시 멈췄어요. 돌아가면 경기가 이어집니다.')+'</p>'+
    block('close',icon('play')+'경기 계속하기','gold')+block('book',icon('book')+'선생님 · 조합표')+
    analysisBtn()+block('lab','사격 장비 비교')+block('help',icon('help')+'게임 방법')+block('audio','')+
    (document.fullscreenEnabled?block('full',icon('full')+'전체 화면 전환'):'')+
    (room?block('invite',icon('copy')+'초대 링크 복사'):'')+
    block('exit',icon('exit')+(room?'나가기':'저장하고 나가기'),'red'));paintSound();
}
function pick(){
  const choices=player().choices.map(id=>{
    const i=PERKS.findIndex(v=>v.id===id),perk=PERKS[i];
    return btn('perk','<i class="seal">'+icon(perkIcons[i])+'</i><h3>'+perk.name+'</h3><p>'+perk.desc+'</p>','','data-id="'+esc(id)+'"');
  }).join('');
  show('perk','연수 선택','<p class="note">이번 경기 내내 적용할 효과 하나를 고르세요. <em id="picktime"></em></p><div class="perks">'+choices+'</div><p class="tiny">시간이 끝나면 첫 번째 연수를 선택합니다.</p>','wide',true);
}
function formation(p){
  const count=traits(p.board);
  let list=count.map((n,i)=>({n,i,tr:TRAITS[i]})).filter(r=>r.n>0);
  list.sort((a,b)=>b.n-a.n||a.i-b.i);
  const n=list.filter(v=>v.n>=2).length;
  html('mtraits',icon('team')+'조합 '+n);
  const intro='<div class="tip note"><b>첫 영입</b>하단 상점에서 3골드로 선생님을 뽑으세요.<b>출전 준비</b>대기석의 선생님을 누르고 칠판 아래쪽 칸을 누르세요.<b>추천 배치</b>탱커와 돌격은 앞줄에, 사격과 지원은 뒷줄에 세워 보세요.</div>';
  return '<div class="phead"><span>'+icon('team')+'내 조합</span><em>출전 '+p.board.filter(Boolean).length+' / '+p.level+'</em></div>'+
  (list.length?list.map(({n,i,tr})=>btn('synergy','<i style="--c:'+(n>=2?'#ffce6e':T[tr.ids[0]].light)+'">'+icon(i)+'</i><b>'+tr.name+'</b><small>'+n+' / '+(n===3?3:2)+'</small>','trait '+(n>=2?'on':''),'data-id="'+i+'" title="'+esc(tr.desc)+'"')).join(''):intro)+
  (p.perks.length?'<div class="training">'+p.perks.map(id=>{const k=PERKS.findIndex(p=>p.id===id);return btn('training',icon(perkIcons[k])+PERKS[k].name,'','data-id="'+k+'"')}).join('')+'</div>':'')+
  analysisBtn()+fundsChip(p)+'<button data-do="synergies" class="block">'+icon('book')+'조합표</button>';
}
function rankList(end=false){
  const g=game(),sorted=g.players.map((p,i)=>({p,i})).sort((a,b)=>(a.p.rank||0)-(b.p.rank||0)||b.p.hp-a.p.hp||b.p.wins-a.p.wins);
  const position=sorted.findIndex(r=>r.i===session.me)+1;
  html('mranks',icon('trophy')+position+'위 · '+player().hp);
  return sorted.map(({p,i},k)=>{
    const mark=!end&&g.phase==='prep'&&!p.bot&&p.ready?'<span class="okay">✓</span>':'';
    return '<div class="rank '+(i===session.me?'me ':'')+(p.rank&&!end?'out':'')+'"><span class="num">'+(p.rank||k+1)+'</span>'+
      '<div class="place"><div class="line"><b>'+esc(p.name)+(i===session.me&&p.name!=='나'?' (나)':'')+'</b>'+mark+
      '<span>'+(end?Number(p.wins)+'승 &nbsp; ':'')+icon('heart')+Number(p.hp)+'</span></div><div class="track"><i style="width:'+Math.min(100,p.hp*100/START_HP)+'%"></i></div></div></div>';
  }).join('');
}
function finishRecord(){
  if(!replay||!fixture)return;
  const p=player();
  lastDamage=damageSummary(replay,fixture.side,replayRound,watch!==session.me);
  if(watch!==session.me||!p.last||records.at(-1)?.round>=replayRound)return;
  records.push({...fixture,hp:p.hp,win:p.last.win,units:lastDamage.teams[0],summary:lastDamage});
}
function endScreen(quiet=false){
  const p=player(),g=game();
  if(!quiet)sound.ui(p.rank===1?'champion':'lose');
  show('end','최종 순위 · '+Number(g.round)+'라운드',finale(session,records,rankList(true)),'wide',true);
}
function recap(round){
  const selected=records.find(r=>r.round===round)||records.at(-1);
  if(!selected)return;
  const {hp,win,foe,tactic,summary}=selected;
  const names={focus:'집중 공격',flank:'후방 침투',cover:'호위',charge:'돌격'};
  const tacticText=tactic?['왼쪽','중앙','오른쪽'][tactic.lane]+' '+names[tactic.plan]:'기본 전투';
  const options=records.map(r=>'<option value="'+r.round+'" '+(r===selected?'selected':'')+'>'+r.round+'R · '+(r.win===1?'승':r.win===-1?'패':'무')+' · '+esc(r.foe)+'</option>').join('');
  const j=records.indexOf(selected);
  show('recap','경기 기록','<div class="round-picker">'+btn('recap','‹','','aria-label="이전 라운드" data-id="'+records[j-1]?.round+'" '+(!j?'disabled':''))+'<select id="roundPicker" aria-label="전투 라운드">'+options+'</select>'+btn('recap','›','','aria-label="다음 라운드" data-id="'+records[j+1]?.round+'" '+(j===records.length-1?'disabled':''))+'<span>'+tacticText+' · 남은 체력 '+Number(hp)+'</span></div>'+analysisView(summary)+block('close','최종 순위로'),'wide');
  $('roundPicker').onchange=e=>recap(+e.target.value);
}
function updateShop(){
  const p=player(),active=canMove(),dis=active?'':'disabled',owned=p.board.concat(p.bench).filter(Boolean);
  const xp=XP[p.level];
  html('wallet','<div class="level"><b>Lv. '+Number(p.level)+' &nbsp;<small>'+(xp?Number(p.xp)+' / '+xp:'MAX')+'</small></b><div class="track"><i style="width:'+(xp?100*p.xp/xp:100)+'%"></i></div></div>'+
    '<div class="budget">'+btn('funds','<strong><i class="coin"></i>'+Number(p.gold)+'</strong>','funds','title="다음 라운드 수입 보기" aria-label="보유 '+Number(p.gold)+'골드 · 수입 보기"')+
    btn('lock',icon(p.locked?'lock':'unlock'),p.locked?'held':'',dis+' aria-pressed="'+p.locked+'" aria-label="상점 전체 잠금" title="'+(p.locked?'전체 잠금 해제':'한 라운드 동안 전체 잠금')+'"')+'</div>'+
    btn('xp',icon('xp')+'경험치 '+price(4),'xp',dis+(xp?'':' disabled')+' title="경험치 4 구매"')+
    btn('roll',icon('roll')+'새로고침 '+(p.freeRolls?'<em>무료</em>':price(2)),'',dis));
  html('cards',p.shop.map((id,i)=>{
    if(id==null)return '<div class="empty"><img src="art/crest.svg" alt="영입 완료"></div>';
    const t=T[id],num=owned.filter(u=>u.id===id&&u.star===1).length,up=num===2,poor=p.gold<3;
    const locked=p.locks[i],label=t.name+' '+(locked?'잠금 해제':'개별 잠금');
    return '<div class="offer'+(locked?' pinned':'')+'">'+btn('buy','<img src="'+artUrl(id)+'" alt=""><span class="subj">'+t.subject+'</span>'+
      '<span class="cname">'+t.name+'<small'+(t.style?' class="shooter" data-build="'+t.style+'"':'')+'>'+(t.style||t.role)+'</small></span>'+price(3)+(num?'<span class="upgrade">'+(up?'승급':'보유')+'</span>':''),
      'card '+(up?'match ':'')+(poor?'poor':''),'data-id="'+i+'" style="'+colors(t)+'" title="'+(t.style?t.style+' · '+t.passive+'\n':'')+t.skill+' · '+t.desc+'" '+dis)+
      btn('lock',icon(locked?'lock':'unlock'),'pin','data-id="'+i+'" aria-label="'+label+'" aria-pressed="'+locked+'" title="'+label+' · 구매 또는 해제할 때까지 유지" '+dis)+'</div>';
  }).join(''));
}
function refreshBoard(hover=-1){
  const g=game(),p=player();
  if(!g||g.phase!=='prep')return;
  const u=unitAt(selected);
  if(!u||!canMove())selected=-1;
  const match=g.pairs.find(m=>m.a===session.me||!m.ghost&&m.b===session.me);
  const foe=match&&(match.a===session.me?match.b:match.a);
  arena.prep(p.board,selected,hover,g.pve?g.round:0,g.players[foe]?.board||null,p.tactic);
  $('vs').hidden=selected>=0;
  q('.seat').forEach((el,j)=>{el.classList.toggle('selected',selected===28+j);el.classList.toggle('hover',hover===28+j)});
  const open=selected>=0&&!hand?.dragging;
  $('unitinfo').hidden=!open;
  if(open){
    const t=T[u.id];
    html('unitinfo','<div class="line"><img class="avatar" src="'+artUrl(t.id)+'" style="'+colors(t)+'" alt=""><div><b>'+t.name+' <em>'+'★'.repeat(u.star)+'</em></b><div class="tiny">'+t.subject+' · '+t.role+' · 사거리 '+t.range+'</div></div>'+
      btn('sell','판매 '+price(sellPrice(u)),'sell')+btn('cancel',icon('close'),'','aria-label="선택 해제"')+'</div><p><em>'+t.skill+'</em> &nbsp;'+t.desc+'</p>'+unitEquipment(u,selected,p));
  }
  const full=p.board.filter(Boolean).length>=p.level;
  $('hint').textContent=!p.hp?'탈락 · 다른 팀의 경기를 관전합니다.':p.ready?'준비 완료 · 다른 참가자를 기다립니다.':selected>=0?'':!p.board.some(Boolean)?(p.bench.some(Boolean)?'대기석에서 선생님을 골라 주세요.':'아래 상점에서 선생님을 영입하세요.'):!full&&p.bench.some(Boolean)?'출전할 수 있는 자리가 남았어요.':'';
}
function render(){
  const g=game(),p=player(),s=session,solo=s.mode==='solo',pre=g.phase==='prep',battle=g.phase==='battle';
  const key=s.epoch+'/'+g.round+'/'+g.phase,changed=lastPhase!==key;
  $('home').hidden=true;$('game').hidden=false;
  if(changed){
    clearTimeout(toastId);$('toast').hidden=true;
    selected=-1;stopDrag();closeModal();$('unitinfo').hidden=true;$('outcome').hidden=true;
    $('hint').textContent='';$('vs').textContent='';prevSeconds=0;
    $('vs').hidden=false;$('vs')._markup=null;
    
    if(g.phase!=='result')report.clear();
    sound.stop();lastPhase=key;
    if(g.phase==='carousel'){
      if(g.round===1){lastDamage=null;records=[];fixture=null}
      replay=null;
      arena.clear();sound.ui('start');
      show('carousel',g.round+'라운드 · 회전초밥','<div id="wheel"></div>','carousel',true);
      unmount=mountWheel(s,sound);
    }else if(pre){
      replay=null;sound.ui('round');
      if(p.incomeChoices.length&&p.hp>0)show('income','수입 혜택 선택',incomeSelection(p),'wide',true);
      else if(p.choices.length&&p.hp>0)pick();
      if(g.round>1&&p.hp&&!p.choices.length)notify('+'+p.income+' 골드'+(p.last?.bonusGold?' (보너스 '+p.last.bonusGold+' 포함)':'')+'  ·  경험치 +2',false);
    }else if(battle){
      let pair=g.pairs.find(m=>m.a===s.me||!m.ghost&&m.b===s.me)||g.pairs[0];
      const {a,b,ghost,seed}=pair;
      const side=b===s.me&&!ghost?1:0;
      watch=side?b:a;
      const enemy=side?a:b;
      $('vs').textContent=(watch!==s.me?'관전 · '+g.players[watch].name+' ':'')+'VS  '+(enemy<0?'수업 방해 몬스터':g.players[enemy].name)+(ghost?' · 분신':'');
      replay=fight(g.players[a],b<0?{monster:g.round}:g.players[b],seed);
      replayRound=g.round;
      fixture={side,round:g.round,foe:enemy<0?'몬스터':g.players[enemy].name+(ghost?' 분신':''),pve:g.pve,tactic:p.tactic};
      report.start(replay,side,g.players[watch],g.players[enemy]);
      arena.play(replay,side);sound.ui('battle');sound.play(replay,side);
    }else if(g.phase==='result'){
      if(replay){
        report.update(replay.duration,true);
        finishRecord();
      }
      if(replay)arena.resultStart=Math.max(replay.duration,arena.clock);
      const r=g.players[watch]?.last||p.last;
      const verdict=r.win===1?'승리':r.win===-1?'패배':'무승부';
      const info=watch!==s.me?'관전 중':p.rank?Number(p.rank)+'위로 탈락':r.damage?'내 체력 −'+Number(r.damage):r.dealt?'상대 체력 −'+Number(r.dealt):g.pve?'몬스터 라운드 종료':'라운드 종료';
      $('outcome').className=r.win===-1?'loss':'';$('outcome').hidden=false;
      const loot=watch===s.me&&r.item?itemById(r.item):null;
      const bonus=watch===s.me&&r.bonusGold?[r.winBonus?'승리 +1':r.lossBonus?'패배 위로금 +1':'',r.streakBonus?Math.abs(p.streak)+(p.streak>0?'연승':'연패')+' +'+r.streakBonus:''].filter(Boolean).join(' · '):'';
      html('outcome','<h2>'+verdict+'</h2><p>'+info+'</p>'+(bonus?'<p class="loot"><i class="coin"></i> '+bonus+'</p>':'')+(loot?'<p class="loot">'+icon(loot.icon)+' '+loot.name+' 획득</p>':''));sound.ui(r.win===1?'win':'lose');
    }else if(g.phase==='end'){
      if(replay)finishRecord();
      endScreen();return;
    }
  }
  if(g.phase==='carousel'){unmount?.refresh?.();return}
  const fielded=p.board.filter(Boolean).length;
  html('bag',bagIcon+'<span>장비</span><b>'+p.items.length+'</b>');
  $('bag').setAttribute('aria-label','장비 가방 · 보관 중 '+p.items.length+'개');
  $('bag').classList.toggle('hasGear',p.items.length>0);
  html('round',Number(g.round)+'라운드<em>'+(g.pve?'몬스터':'대전')+'</em>');
  $('phase').textContent=pre?'준비':battle?'전투':'결과';
  $('go').disabled=!pre||!p.hp;$('go').classList.toggle('gold',pre&&!p.ready);
  html('go',!p.hp?'관전 중':!pre?(battle?'전투 중':'결과'):(p.ready?'준비 취소':icon(solo?'play':'check')+(solo?'전투 시작':'준비 완료')));
  $('speed').hidden=!solo;$('speed').textContent=s.rate+'×';
  html('mstat',lastDamage&&pre?btn('damage','피해 분석','analyze'):'출전 '+fielded+' / '+Number(p.level)+(p.streak?' · '+Math.abs(p.streak)+(p.streak>0?'연승':'연패'):''));
  if(!pre)return;
  html('left',formation(p));
  html('right','<div class="phead"><span>'+icon('trophy')+'순위</span><small>생존 '+g.players.filter(q=>q.hp>0).length+'명</small></div>'+rankList()+
   '<div class="myroom">'+(solo?'혼자 연습':'방 코드 '+esc(s.code))+(p.streak?' · '+Math.abs(p.streak)+(p.streak>0?'연승':'연패'):'')+'</div>');
  html('bench',p.bench.map((u,i)=>btn('seat',u?'<img src="'+artUrl(u.id,u.star)+'" alt="'+T[u.id].name+'"><span class="stars">'+'★'.repeat(u.star)+'</span><span class="sname">'+T[u.id].name+'</span>'+badge(u.item,u.item2):i+1,
    'seat '+(u?'used':''),'data-slot="'+(i+28)+'" aria-label="대기석 '+(i+1)+(u?' '+T[u.id].name:'')+'" style="'+(u?colors(T[u.id]):'')+'"')).join(''));
  html('vs',planBar(s));
  refreshBoard();updateShop();
}
function frame(){
  requestAnimationFrame(frame);
  const g=game();if(!g||g.phase==='end'||document.hidden)return;
  const t=session.elapsed(),remain=Math.max(0,session.total-t);
  let sec=Math.ceil(remain/session.rateForPhase());
  if(g.phase==='battle'&&replay){
    arena.seek(t);
    report.update(t);
    sound.update(t,session.rateForPhase());
    if(t>replay.duration+.1)$('hint').textContent='다른 전투가 끝나기를 기다리고 있어요.';
  }
  if(g.phase==='result'&&replay)arena.seek(arena.resultStart+t);
  const urgent=sec<=5&&(g.phase==='prep'||(g.phase==='carousel'&&g.draft.order[g.draft.turn]===session.me&&g.draft.goal<0));
  if(urgent&&prevSeconds!==sec&&sec>0)sound.ui('tick');
  prevSeconds=sec;
  $('timer').textContent=session.paused?'Ⅱ':sec+'초';
  $('timer').className=urgent?'red':'';
  $('bar').style.width=100*remain/session.total+'%';
  $('bar').style.background=urgent?'#ff9078':g.phase==='battle'?'#e7ac56':'';
  if(modal==='perk'||modal==='income')$('picktime').textContent=sec+'초';
  if(modal==='bag'){
    $('bagtime').textContent=$('phase').textContent+' '+sec+'초';
    $('bagtime').className=urgent?'red':'mint';
  }

}
function stopDrag(){
  hand=null;$('drag').hidden=true;$('sellzone').hidden=true;
}
function slotAt(x,y){
  const el=document.elementFromPoint(x,y);
  const seat=el?.closest('[data-slot]');
  if(seat)return +seat.dataset.slot;
  if(el?.closest('#market'))return -2;
  if(el===$('arena'))return arena.slot(x,y);
  return -1;
}
function move(from,to){
  if(to===-2)session.command({type:'sell',i:from});
  else if(to>=0&&from!==to)session.command({type:'move',from,to});
  selected=-1;refreshBoard();
}
function choose(slot){
  if(!canMove())return;
  if(slot<0||selected===slot)selected=-1;
  else if(selected>=0)return move(selected,slot);
  else if(unitAt(slot)){selected=slot;sound.ui('click')}
  refreshBoard();
}
$('core').addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||!canMove()||(!e.target.closest('.seat')&&e.target!==$('arena')))return;
  const i=slotAt(e.clientX,e.clientY);
  hand={id:e.pointerId,x:e.clientX,y:e.clientY,i,dragging:false};
  $('core').setPointerCapture(e.pointerId);
});
$('core').addEventListener('pointermove',e=>{
  if(!hand||e.pointerId!==hand.id||!canMove())return;
  const u=unitAt(hand.i);if(!u)return;
  if(!hand.dragging&&Math.hypot(e.clientX-hand.x,e.clientY-hand.y)>7){
    hand.dragging=true;selected=hand.i;
    html('drag','<img src="'+artUrl(u.id,u.star)+'" alt="">');$('drag').hidden=false;
    $('sellzone').textContent='이곳에 놓으면 '+sellPrice(u)+'골드에 판매합니다.';$('sellzone').hidden=false;
  }
  if(!hand.dragging)return;
  $('drag').style.left=e.clientX+'px';$('drag').style.top=e.clientY+'px';
  const hover=slotAt(e.clientX,e.clientY);
  if(hover!==hand.hover){hand.hover=hover;refreshBoard(hover)}
});
$('core').addEventListener('pointerup',e=>{
  if(!hand||hand.id!==e.pointerId)return;
  const {i,dragging}=hand,to=slotAt(e.clientX,e.clientY);stopDrag();
  if(!canMove())return;
  if(dragging)move(i,to);
  else choose(i);
});
$('core').addEventListener('pointercancel',()=>{stopDrag();selected=-1;refreshBoard()});
function unlock(){sound.unlock()}
document.addEventListener('pointerdown',unlock,{passive:true});
document.addEventListener('keydown',e=>{
  sound.unlock();
  if(e.key==='Escape'){if(modal)dismiss();else if(selected>=0){selected=-1;refreshBoard()}else if(game())menu();return}
  if(modal||!canMove()||e.repeat)return;
  if(e.key==='d'||e.key==='D')session.command({type:'roll'});
  if(e.key==='f'||e.key==='F')session.command({type:'xp'});
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-do]');if(!b||b.disabled){if(e.target===$('overlay'))dismiss();return}
  const a=b.dataset.do,i=Number(b.dataset.id);
  if(a==='seat'){if(!e.detail)choose(+b.dataset.slot);return}
  if(a==='audio'){silent=!silent;try{localStorage.setItem('chess:muted',Number(silent))}catch{}paintSound();sound.ui('click');return}
  if(a==='full'){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('이 브라우저에서는 전체 화면을 사용할 수 없습니다.')}return}
  if(a==='solo')return chooseSolo();
  if(a==='resume')return startSolo(readPractice());
  if(a==='newSolo')return startSolo();
  if(a==='exit'&&session?.mode==='solo'&&!storePractice(session,records)){
    return show('exit','저장할 수 없습니다','<p class="note">브라우저 저장 공간이 부족하거나 차단되었습니다. 나가면 현재 진행 상황이 사라질 수 있습니다.</p>'+block('close','계속하기','gold')+block('leave','저장 없이 나가기','red'));
  }
  if(a==='host'||a==='join'){sound.ui('click');return connectForm(a==='host')}
  if(a==='leave')return leave();
  if(a==='begin'||a==='again'){session.start();return}
  if(a==='invite'){
    const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('room',session.code);
    try{await navigator.clipboard.writeText(url.toString());notify('초대 링크를 복사했어요.',false)}
    catch{notify('방 코드 '+session.code+'를 알려 주세요.',false)}return;
  }
  if(a==='menu')return menu();
  if(a==='exit')return show('exit','경기를 나갈까요?','<p class="note">'+(session.mode==='host'?'방이 닫히고 참가자 전원의 경기가 끝납니다.':session.mode==='solo'?'이 브라우저에서 혼자 연습을 누르면 이어서 할 수 있어요.':'내 자리는 AI가 대신합니다.')+'</p>'+block('close','계속하기','gold')+block('leave','나가기','red'));
  if(a==='close')return dismiss();
  if(a==='income')return session.command({type:a,i,id:b.dataset.id});
  if(a==='tactics'&&game()?.phase==='prep'){
    const a=strategy(session);show('tactics',a.title,a.body,a.width);unmount=a.mount?.($('modal'));return;
  }
  if(a==='bag'||a==='holder')return openBag(i);
  if(a==='equip')return session.command({type:a,i,to:bagTarget,slot:Number(b.dataset.gear||0)});
  if(a==='unequip')return session.command({type:a,i,slot:Number(b.dataset.gear||0)});
  if(a==='recap')return recap(i);
  if(a==='damage'&&lastDamage)return show('damage',lastDamage.round+'라운드 · 피해 분석',analysisView(lastDamage),'wide');
  if(a==='lab'){
    const pos=Number(b.dataset.pos),u=Number.isInteger(pos)?unitAt(pos):null;
    const gear=u?null:b.dataset.items?.split(',').filter(Boolean);
    return openLab(i,Number(b.dataset.star)||1,u,pos,gear);
  }
  if(a==='funds')return show('funds','수입 내역',accounting(player()));
  if(['book','help','synergies','synergy','unit'].includes(a)){
    sound.ui('click');const g=guide(a,i,Number(b.dataset.star)||1);
    show(a,g.title,g.body,g.width);unmount=g.mount?.($('modal'));return;
  }
  if(a==='training'){const k=PERKS[i];return show('training',k.name,'<p class="note">'+k.desc+'</p>')}
  if(a==='traits')return show('traits','출전 현황',formation(player()));
  if(a==='ranks')return show('ranks','순위',rankList());
  if(a==='speed')return session.faster();
  if(a==='cancel'){selected=-1;refreshBoard();return}
  if(a==='sell'&&selected>=0)return session.command({type:'sell',i:selected});
  if(a==='ready'&&!player().ready&&!player().board.some(Boolean)&&!player().bench.some(Boolean)){
    return notify('먼저 상점에서 선생님을 한 명 영입하세요.');
  }
  if(a==='lock')return session.command(Number.isInteger(i)?{type:'lock',i}:{type:'lock'});
  if(['ready','buy','xp','roll','perk'].includes(a)){
    session.command({type:a,i,id:b.dataset.id});
  }
});
document.addEventListener('contextmenu',e=>{if(e.target.closest('#core,#cards'))e.preventDefault()});
for(const x of q('[data-icon]')){
  x.innerHTML=icon(x.dataset.icon);
  if(x.title)x.setAttribute('aria-label',x.title);
}
if(!document.fullscreenEnabled)q('[data-do="full"]').forEach(b=>b.hidden=true);
try{silent=localStorage.getItem('chess:muted')==='1'}catch{}
paintSound();homePractice();
window.addEventListener('storage',()=>{if(!session)homePractice()});
function hidePractice(){
  if(session?.mode!=='solo'||!game()||game().phase==='end')return;
  if(!session.paused){session.pause(true);hiddenPause=session}
  storePractice(session,records);
}
function showPractice(){
  if(hiddenPause&&hiddenPause===session)session.pause(false);
  hiddenPause=null;
}
window.addEventListener('pagehide',hidePractice);
window.addEventListener('pageshow',()=>{if(!document.hidden)showPractice()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)hidePractice();else showPractice()});
document.querySelector('.motes').innerHTML=Array.from({length:24},(_,i)=>'<i style="left:'+((i*43)%97)+'%;top:'+((i*59)%103)+'%;animation-delay:-'+i*.78+'s;animation-duration:'+(7+i%7)+'s"></i>').join('');
if(preset&&/^\d{4}$/.test(preset))connectForm(false,preset);
else if(new URLSearchParams(location.search).has('lab'))openLab(8,2);
window.addEventListener('pageshow',e=>{if(e.persisted&&session?.room)leave('방에 다시 참가해 주세요.')});
window.addEventListener('load',()=>{T.forEach(t=>{art(t.id);art(t.id,0)})});
requestAnimationFrame(frame);
