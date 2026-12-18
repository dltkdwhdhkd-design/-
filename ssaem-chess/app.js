import {preview as planPreview,nextTier,shopHint} from './planner.js';
import {planBar,strategy,flankNotice,enemyOrder,ambushNotice} from './tactics.js';
import {readPractice,storePractice,resumePractice} from './practice.js';
import {finale} from './finale.js';
import {mountLab,damageSummary,analysisView} from './damage.js';
import {Report} from './report.js';
import {formationShieldPct,T,PERKS,TRAITS,classBonuses,lessonFor,lessonApplies,partnerFor,recipeFor,traits,jointLesson,fight,TACTIC_SECONDS,skillDescription,fusionFor,equipment} from './battle.js';
import {MAX_PLAYERS,startingHp,teamHp,extraDamage,drawDamage,XP,sellPrice,itemById} from './game.js';
import {listGuests,forgetGuest} from './guest-backup.js';
import {listHosts,claimHost,attachHost} from './host-backup.js';
import {Session,clean} from './session.js';
import {Arena} from './arena.js';
import {Sound} from './sound.js';
import {icon} from './icons.js';
import {guide} from './guide.js';
import {mountWheel} from './draft.js';
import {mascot} from './mascot.js';
import {incomeSelection,accounting,fundsChip,
  allUnits,bagIcon,badge,unitEquipment,inventory,readyRecipes} from './bonusUI.js';

const $=id=>document.getElementById(id);
const q=sel=>Array.from(document.querySelectorAll(sel));
const artUrl=(id,star)=>'art/t'+String(+id+1).padStart(2,'0')+(star?'_s'+star:'')+'.webp';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const html=(id,s)=>{const el=$(id);if(el._markup!==s){el.innerHTML=s;el._markup=s}};
const write=(id,s)=>{const el=$(id);if(el.textContent!==s)el.textContent=s};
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
const analysisBtn=()=>lastDamage?block('damage',lastDamage.round+'R 전투 분석','analyze'):'';
let session=null,modal='',selected=-1,hand=null,lastPhase='',replay=null,watch=-1,silent=false,toastId=0,prevSeconds=0;
const game=()=>session?.view;
const observing=()=>session?.mode==='host';
const graphicsLabels={auto:'자동',light:'가벼운 3D',low:'저사양 모드',high:'고화질 3D'};
let graphics='auto',graphicsFor=null;
try{
  const value=localStorage.getItem('chess:studentGraphics');
  if(Object.hasOwn(graphicsLabels,value))graphics=value;
}catch{}
function applyGraphics(){
  graphicsFor=session;
  arena.student=session?.mode==='guest';
  const mode=graphics;
  arena.light=mode!=='high';
  arena.live.configure(arena.light,mode==='low',mode==='auto');
  arena.sheetActors?.clear();
  arena.last=0;
}
function screenSettings(){
  const current=arena.live.mode==='fallback'?'low':arena.light?'light':'high';
  show('graphics','화면 설정',
    '<p class="note">현재 화면 · '+graphicsLabels[current]+'</p>'+
    Object.entries(graphicsLabels).map(([mode,label])=>
      btn('quality',label+(mode===graphics?' ✓':''),'block'+(mode===graphics?' gold':''),'data-mode="'+mode+'"')).join('')+
    '<p class="note">자동은 가벼운 3D로 시작합니다. 렉이 계속되면 미리 그린 전투 동작을 쓰는 저사양 모드로 전환합니다. 이 기기의 연습, 대전, 관전에 모두 적용됩니다.</p>'+
    block('close','경기 계속하기'));
}
// The board can follow a team, but the host has no player slot or input rights.
const viewpoint=()=>observing()?watch:session.me;
const player=()=>game()?.players[viewpoint()];
const canMove=()=>!observing()&&game()?.phase==='prep'&&player()?.hp>0&&!player().ready&&!session.paused;
const unitAt=i=>i<28?player()?.board[i]:player()?.bench[i-28];
let unmount=null,bagTarget=-1,planChoice=-1;
const recipeBook={open:false,bag:''};
const forced=new Set(['perk','income','reward','carousel','end']);
function openLab(id,star,u,pos,gear){
  show('lab','장비별 피해 비교','<section class="damage-lab"></section>','wide');
  unmount=mountLab($('modal').querySelector('.damage-lab'),id,star,u,pos,gear);
}
function openBag(i){
  const p=player(),units=allUnits(p);
  const canFuse=({u})=>p.items.some(id=>{
    const pair=fusionFor(u,id);
    return pair&&!equipment(u).includes(pair.result.id);
  });
  bagTarget=units.find(x=>x.i===i)?.i??units.find(canFuse)?.i??units.find(x=>p.items.length?!x.u.item3:x.u.item)?.i??units[0]?.i??-1;
  recipeBook.bag=JSON.stringify(p.items);
  if(modal!=='bag')recipeBook.open=false;
  if(modal!=='bag'){
    show('bag','장비 가방','<section id="bagcontents"></section>','medium');
    $('modal').querySelector('h2').insertAdjacentHTML('afterend','<small id="bagtime"></small>');
  }
  html('bagcontents',inventory(p,bagTarget,canMove(),recipeBook));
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
    b.innerHTML=icon(silent?'muted':'audio')+(b.classList.contains('block')?'전체 소리 '+(silent?'켜기':'끄기'):'');
    b.title=silent?'전체 소리 켜기':'전체 소리 끄기';b.setAttribute('aria-label',b.title);
  });
}
function mixer(){
  const labels={music:'배경음악',battle:'전투 효과음',ui:'메뉴 · 알림음'};
  const sliders=Object.entries(labels).map(([key,label])=>
    '<label class="level"><span>'+label+'</span><output for="mix-'+key+'">'+sound.levels[key]+'%</output>'+
    '<input type="range" id="mix-'+key+'" data-level="'+key+'" aria-label="'+label+'" min="0" max="100" step="1" value="'+sound.levels[key]+'"></label>').join('');
  show('mixer','소리 설정','<section class="mix-panel">'+sliders+'</section>'+
    '<p class="note">이 기기에 음량을 저장합니다. 스피커 버튼으로 모든 소리를 끄거나 켤 수 있습니다.</p>'+
    block('audio','')+block('close','완료','gold'));
  paintSound();
  for(const el of q('[data-level]')){
    const key=el.dataset.level;
    el.oninput=()=>{
      sound.setLevel(key,Number(el.value));
      el.previousElementSibling.value=el.value+'%';
    };
    el.onchange=()=>sound.preview(key);
  }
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
// Remember only a pointer to this tab's existing return ticket. A copied
// classroom URL or a newly opened student tab always starts independently.
const returnSlot='ssaem:active-tab:v1';
function forgetTab(){try{sessionStorage.removeItem(returnSlot)}catch{}}
function trackTab(){
  const s=session;
  if(!s)return;
  const id=s.mode==='solo'?s.match?.seed:s.mode==='host'?s.room?.relay?.rid:s.lastSaved?.key;
  if(id==null)return;
  if(s.mode==='solo'&&s.match.phase==='end'){forgetTab();return}
  const tag=JSON.stringify({mode:s.mode,id,watch:s.mode==='host'?watch:-1});
  if(s.tabTag===tag)return;
  try{sessionStorage.setItem(returnSlot,tag);s.tabTag=tag}catch{}
}
function tabRecord(){
  try{return JSON.parse(sessionStorage.getItem(returnSlot))}catch{return null}
}
async function resumeTab(active){
  if(!active||session)return;
  const {mode,id}=active;
  if(mode==='solo'){
    const data=readPractice();
    if(data&&data.g.seed===id)return startSolo(data);
  }else if(mode==='guest'){
    const ticket=listGuests().find(g=>g.key===id);
    if(ticket)return guestLogin(ticket.name,ticket.code,ticket.seat,ticket);
  }else if(mode==='host'){
    const checkpoint=await claimHost(id);
    if(session||modal){checkpoint?.release();return}
    if(checkpoint){
      if(checkpoint.match?.players[active.watch])watch=active.watch;
      return openHost(checkpoint);
    }
    notify('자동 복구가 되지 않았습니다. 재접속에서 방 복구를 선택해 주세요.',false);
  }
  forgetTab();
}
function openHost(checkpoint){
  session=new Session('host',changed,notify);
  attachHost(session,checkpoint);
  session.connect('',checkpoint.code,checkpoint.roundTime);
  lobby();
}
function leave(msg){
  forgetTab();
  studentView=graphicsFor=null;
  if($('control').open)$('control').close();
  if(session?.mode==='solo')storePractice(session,records);
  hiddenPause=null;
  session?.destroy();session=null;lastDamage=null;records=[];fixture=null;lastPhase='';watch=-1;selected=-1;replay=null;
  report.clear();stopDrag();arena.clear();sound.stop();sound.sceneFor('home');closeModal();
  $('home').hidden=false;$('game').hidden=true;$('toast').hidden=true;
  if(location.search)history.replaceState(null,'',location.pathname);
  homePractice();
  if(msg)notify(msg,false);
}
// The shared classroom address is identical for everyone, every round.
// Legacy invitations may prefill a room once, then disappear from the URL.
const fixedURL=new URL(location.pathname,location.origin);
if(location.hostname==='dltkdwhdhkd-design.github.io')fixedURL.pathname='/-/ssaem-chess/';
const entrySlot='ssaem:open-chair';
function launchChair(i){
  if(!observing()||game()||session.members.some(m=>m.seat===i))return;
  // A same-origin window opened by a click receives a copy of sessionStorage.
  // No code, private ticket or per-seat query string is shared in a link.
  try{
    sessionStorage.setItem(entrySlot,JSON.stringify({code:session.code,seat:i,at:Date.now()}));
    const student=window.open(fixedURL.href,'_blank');
    if(!student)notify('새 탭이 차단됐어요. 같은 주소에서 참가하기를 누르고 방 코드를 입력하세요.');
  }catch{notify('참가하기에서 방 코드 '+session.code+'를 입력하세요.')}
  finally{try{sessionStorage.removeItem(entrySlot)}catch{}}
}
function takeChair(){
  try{
    const entry=JSON.parse(sessionStorage.getItem(entrySlot));
    sessionStorage.removeItem(entrySlot);
    if(entry&&/^\d{4}$/.test(entry.code)&&Date.now()-entry.at<60000){
      window.opener=null;
      return entry;
    }
  }catch{}
}
function guestLogin(name,code,seat=null,ticket=null,pin=''){
  try{sessionStorage.setItem('chess:name',name)}catch{}
  session=new Session('guest',changed,notify);
  session.onShopPending=paintOrders;
  session.connect(name,code,50,seat,ticket,pin);
  lobby();
}
let returnGuests=[],returnHosts=[];
function rejoinScreen(){
  returnGuests=listGuests();returnHosts=listHosts();
  const round=v=>v.round?v.round+'라운드':'대기실';
  const hostRows=returnHosts.map((v,i)=>btn('returnHost','<span>방장 관전 · '+v.code+'<small>'+round(v)+' · 학생 '+v.count+'명</small></span><b>방 복구</b>','ticket','data-id="'+i+'"')).join('');
  const rows=returnGuests.map((v,i)=>'<div class="saved-seat">'+btn('returnGuest','<span>'+esc(v.name)+' · '+(v.seat+1)+'번<small>방 '+v.code+' · '+round(v)+'</small></span><b>재접속</b>','ticket','data-id="'+i+'"')+btn('forgetGuest',icon('close'),'forget','data-id="'+i+'" title="이 기기에서 기록 삭제" aria-label="'+esc(v.name)+' 재접속 기록 삭제"')+'</div>').join('');
  show('rejoin','재접속','<section class="return-list">'+(rows||hostRows?
    '<p class="note">이 기기에서 사용한 본인 자리를 선택하세요.</p>'+hostRows+rows:
    '<p class="note">이 브라우저에 저장된 자리가 없습니다. 경기 중 다른 기기로 옮겼다면 개인 복귀 번호를 입력하세요.</p>')+
    block('manualReturn','개인 복귀 번호로 재접속')+block('join','방 코드로 참가하기')+
    '<p class="note">방장 창이 꺼졌다면 같은 브라우저에서 바로 방을 복구하세요. 복구 항목이 안 보이면 잠시 뒤 다시 확인해 주세요.</p>'+block('checkRooms',icon('roll')+'목록 새로고침')+'</section>');
}
function manualReturn(){
  show('manual','개인 복귀 번호로 재접속','<form class="form" id="recover">'+
    '<label>방 코드<input name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="0000" required></label>'+
    '<label>기존 별명<input name="nick" maxlength="8" autocomplete="off" required></label>'+
    '<label>개인 복귀 번호<input type="password" name="pin" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="off" required></label>'+
    '<p class="note">게임 메뉴에서 확인한 8자리 번호를 입력하세요. 번호를 모르면 방장이 메뉴에서 연결이 끊긴 학생의 번호를 확인해 줄 수 있습니다.</p>'+
    '<button type="submit" class="block gold">내 팀으로 돌아가기</button></form>');
  $('recover').onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target),name=clean(f.get('nick'));
    if(!name)return notify('기존 별명을 입력하세요.');
    guestLogin(name,f.get('code'),null,null,f.get('pin'));
  };
}
function recoveryInfo(s){
  if(!s?.room)return '';
  if(s.mode==='host'){
    const offline=s.members.filter(m=>!m.active&&m.pin);
    if(!offline.length)return '';
    return '<details class="return-pin"><summary>연결이 끊긴 학생 복귀 번호</summary><p>해당 학생에게만 알려 주세요.</p>'+
      offline.map(m=>'<p>'+esc(m.name)+' · '+(m.seat+1)+'번 <b>'+esc(m.pin)+'</b></p>').join('')+'</details>';
  }
  if(!s.pin)return '';
  return '<details class="return-pin"><summary>내 개인 복귀 번호</summary><p><b>'+esc(s.pin)+'</b> · 다른 기기에서 쓸 때만 필요합니다. 다른 사람과 공유하지 마세요.</p></details>';
}
function connectForm(host,code='',chair=null){
  const preferred=Number.isInteger(chair)&&chair>=0&&chair<MAX_PLAYERS;
  let name='';try{name=sessionStorage.getItem('chess:name')||''}catch{}
  show(host?'host':'join',host?'방 만들기 · 방장 관전':preferred?(chair+1)+'번 자리 · 학생 입장':'참가하기',
    '<form class="form" id="connect">'+
    (host?'<label>라운드 준비 시간<select name="seconds"><option value="35">35초 · 빠르게</option><option value="50" selected>50초 · 기본</option><option value="70">70초 · 천천히</option></select></label>'+
      '<p class="note">방장은 경기 시작과 관전을 맡습니다. 참가자는 최대 16명이며 서로 다른 와이파이나 모바일 데이터로 접속할 수 있습니다.</p>':
      '<label>방 코드<input name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="0000" value="'+esc(code)+'" required></label>'+
      '<label>별명<input name="nick" maxlength="8" autocomplete="off" required placeholder="한글 · 영문 · 숫자 8자 이내" value="'+esc(name)+'"></label>'+
      '<p class="note">실명 대신 별명을 사용해 주세요. '+(preferred?'선택한 자리에 먼저 앉은 학생이 있으면 다른 빈자리로 안내합니다.':'입장하면 자동으로 자리가 정해집니다.')+'</p>')+
    '<button type="submit" class="block gold">'+icon(host?'people':'join')+(host?'방 열기':preferred?(chair+1)+'번 자리에 앉기':'입장하기')+'</button></form>'+(host?'':block('rejoin','기존 자리로 재접속')));
  $('connect').addEventListener('submit',e=>{
    e.preventDefault();const fd=new FormData(e.target),nick=clean(fd.get('nick'));
    if(!host){
      if(!nick)return notify('별명을 입력해 주세요.');
      const room=fd.get('code');
      const ticket=listGuests().find(v=>v.code===room&&v.name===nick);
      return guestLogin(nick,room,preferred&&room===code?chair:ticket?.seat,ticket);
    }
    session=new Session('host',changed,notify);
    session.connect('','',Number(fd.get('seconds')));
    lobby();
  });
}
const deployed=location.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
function lobby(){
  trackTab();
  const pinOpen=modal==='lobby'&&$('modal').querySelector('.return-pin')?.open;
  const s=session,host=s.mode==='host';
  const me=host?null:s.members[s.me],share=(!deployed||s.status==='online')&&(host||me);
  const color=s.status==='online'?'mint':s.status==='error'?'red':'';
  const list=Array.from({length:MAX_PLAYERS},(_,i)=>{
    const p=s.members.find(m=>m.seat===i),num='<small>'+(i+1)+'</small>';
    const attr='data-chair="'+i+'"';
    if(!p&&host&&share)return btn('openChair',num+'빈자리<span>학생 입장</span>','open-chair',attr+' data-id="'+i+'" aria-label="'+(i+1)+'번 자리 학생용 새 탭 열기"');
    if(!p&&!host&&s.status!=='error')return btn('sit',num+'빈자리<span>앉기</span>','vacant',attr+' data-id="'+i+'" aria-label="'+(i+1)+'번 빈자리에 앉기"');
    return '<div '+attr+' class="'+(!p?'muted':p===me?'mine':'')+'">'+num+(p?'<b>'+esc(p.name)+'</b>'+(p===me?'<small>나</small>':''):'빈자리')+'</div>';
  }).join('');
  const min=s.fill?1:2,short=s.members.length<min,scroll=modal==='lobby'?$('modal').scrollTop:0;
  const teamCount=s.fill?Math.max(8,s.members.length):s.members.length;
  const health=short?'':'<small>시작 체력 '+startingHp(teamCount)+'</small>';
  show('lobby',host?'대기실 · 방장 관전':'대기실 · 참가자',
    '<section class="lobby"><p class="tiny">방 코드</p><div class="roomcode"><b class="code">'+(host&&!share?'····':esc(s.code))+'</b>'+btn('invite',icon('copy')+'고정 주소 복사','',share?'':'disabled')+'</div>'+
    '<p class="note" role="status"><span class="'+color+'">'+esc(s.detail)+'</span></p>'+
    (host&&share?'<p class="desk-help">모두 같은 주소로 접속하고 위 방 코드를 입력하세요. 이 PC에서는 빈자리를 누르면 학생용 새 탭이 열립니다.</p>':'')+
    '<div class="phead"><span>참가자 '+s.members.length+' / '+MAX_PLAYERS+'</span>'+health+'<small>준비 '+Number(s.roundTime)+'초</small></div><div class="guests">'+list+'</div>'+
    (host?'<label class="check"><input type="checkbox" id="fill" '+(s.fill?'checked':'')+'>8명 미만이면 AI로 8명까지 채우기</label><p class="note">'+
      (short?'참가자 '+min+'명부터 시작할 수 있습니다. ':'')+'경기가 끝날 때까지 방장 화면을 열어 두세요.</p>'+
      btn('begin',icon('play')+'경기 시작','block gold',short||s.status==='error'?'disabled':''):
      '<p class="note" role="status">'+(me?'<strong>'+Number(me.seat+1)+'번 자리에 앉았습니다.</strong> '+(s.members.length<MAX_PLAYERS?'빈자리를 누르면 이동합니다. ':'')+'방장이 시작할 때까지 기다려 주세요.':(s.status==='error'?'방 코드와 인터넷 연결을 확인해 주세요.':s.requestedSeat!=null?(s.requestedSeat+1)+'번 자리에 앉는 중입니다.':'방장에게 입장을 요청했습니다. 원하는 빈자리를 누르세요.'))+'</p>')+
    (me?recoveryInfo(s):'')+
    (s.status==='error'&&!host?block('tryReturn','재접속'):'')+
    (s.status==='error'&&!host?block('joinAgain','방 코드 다시 입력','gold'):'')+block('leave',host?'방 닫기':'나가기')+'</section>','room');
  const pin=$('modal').querySelector('.return-pin');
  if(pin&&pinOpen)pin.open=true;
  $('modal').scrollTop=scroll;
  if(host)$('fill').onchange=e=>{s.fill=e.target.checked;s.sync()};
}
function changed(kind,fx,shown){
  if(kind==='leave'){
    const s=session,code=s?.code,failed=s?.rejection||s?.room?.failure==='network';
    leave(failed?'':fx);
    if(failed)show('connection','접속 안내','<p class="note">'+esc(fx)+'</p>'+block('rejoin','재접속','gold')+btn('retryRoom','다시 참가하기','block','data-id="'+esc(code)+'"'));
    return;
  }
  if(!game())return lobby();
  if(kind==='preview'){
    if(fx!=='equip'&&fx!=='unequip')selected=-1;
    sound.ui(fx);
    // A local move doesn't change the ranks, clock or inventory. Keep
    // position-dependent lessons and replacement hints up to date.
    if(fx==='move'){
      refreshStudent(session,game(),true);
      fieldStatus(player(),true);
      drawLineup(player());
      return;
    }
    render();
    return;
  }
  let refresh=false;
  if(fx)for(const effect of [...(fx.earlier||[]),fx]){
    const fx=effect;
    // A late acknowledgement must not deselect the next piece or play
    // the input sound twice. Only the host confirms a promotion.
    const previewed=shown?.has(fx.receipt);
    if(previewed&&!fx.up&&!fx.fused)continue;
    if(!previewed)refresh=true;
    const gear=fx.key==='equip'||fx.key==='unequip';
    sound.ui(fx.key==='income'||fx.fused?'perk':fx.key);
    if(fx.fused){
      recipeBook.open=false;
      const result=itemById(fx.fused);
      if(result?.parts)notify(T[fx.wearer].name+' · '+result.name+' 완성!',false);
      if(modal==='bag')$('modal').scrollTop=0;
    }
    if(!gear&&!previewed)selected=-1;
    if(fx.up)notify('★'.repeat(fx.up)+' '+T[fx.id].name+' 승급!',false);
    if((fx.key==='income'||fx.key==='perk'||fx.key==='reward')&&modal===fx.key)closeModal();
    if(gear&&modal==='bag')openBag(bagTarget);
  }
  render(refresh);
  trackTab();
  if(session.mode==='solo')storePractice(session,records);
}
// This dialog can open over the live carousel without unmounting it.
function manage(action=''){
  if(!observing()||!game()||game().phase==='end')return;
  const dialog=$('control'),g=game();
  const text=action==='match'?'경기를 지금 끝낼까요?':action==='round'?'이번 라운드를 끝낼까요?':'방장 진행 관리';
  const choice=action==='match'?
    '<p>진행 중인 전투는 반영하지 않고, 지금까지의 성적으로 전원에게 최종 순위를 보여 줍니다. 같은 방에서 다시 시작할 수 있습니다.</p><p>체력 → 대전 승수 → 출전 전력 순으로 비교하고 모두 같으면 추첨합니다.</p>'+block('finishMatch','경기 종료 확정','red'):
    action==='round'?'<p>남은 선택은 자동으로 처리하고 이번 전투의 승패, 피해, 보상을 바로 계산합니다.</p><p>두 팀 이상 살아남으면 다음 라운드로 이어집니다.</p>'+block('finishRound','라운드 종료 확정','gold'):
    '<p>라운드 종료는 이번 전투를 정산합니다. 경기 종료는 즉시 최종 순위를 확정합니다.</p>'+block('askRound','이번 라운드 종료','gold')+block('askMatch','경기 종료','red');
  dialog.innerHTML='<small>방 '+esc(session.code)+' &nbsp; · &nbsp; '+g.round+'라운드</small><h2 id="controlTitle">'+text+'</h2>'+choice+block('keepPlaying',action?'취소':'관전 계속하기');
  dialog.dataset.round=g.round;dialog.dataset.epoch=session.epoch;
  if(!dialog.open)dialog.showModal();
  dialog.querySelector('[data-do=keepPlaying]').focus({preventScroll:true});
}
function menu(){
  const room=session.code;
  show('menu',room?'방 코드 '+room:'혼자 연습',
    '<p class="note">'+(room?'메뉴를 열어도 교실 대전은 계속 진행됩니다.':'잠시 멈췄어요. 돌아가면 경기가 이어집니다.')+'</p>'+
    recoveryInfo(session)+(observing()?block('manage','라운드 종료 · 경기 종료'):'')+block('close',icon('play')+'경기 계속하기','gold')+block('book',icon('book')+'선생님 · 조합표')+
    (!observing()&&game()?.phase==='prep'&&player().hp?block('planner','조합 설계'):'')+analysisBtn()+block('lab','장비별 피해 비교')+block('help',icon('help')+'게임 방법')+block('mixer',icon('music')+'소리 설정')+
    block('graphics','화면 설정 · '+graphicsLabels[graphics])+
    (document.fullscreenEnabled?block('full',icon('full')+'전체 화면 전환'):'')+
    block('exit',icon('exit')+(observing()?'방 닫기':room?'나가기':'저장하고 나가기'),'red'));paintSound();
}
function lessonText(p,showCount=false){
  const lesson=lessonFor(p.lesson);
  if(!lesson)return '';
  const count=showCount&&lesson.id!=='market'?p.board.filter((u,i)=>u&&lessonApplies(p.lesson,p.board,i)).length:null;
  return '<div class="today"><b>'+icon('book')+lesson.name+(count==null?'':' · '+count+'명 적용')+'</b>'+lesson.desc+'</div>';
}
function pickReward(p){
  const owned=new Set([...p.items,...p.board.concat(p.bench).flatMap(equipment)]);
  const cards=p.rewardChoices.map(id=>{
    const item=itemById(id),other=partnerFor(id),match=owned.has(other.id);
    const tip=(match?'↑ 보유 중인 ':'')+other.name+' + '+item.name+' → '+recipeFor(id).name;
    return btn('reward','<i class="seal">'+icon(item.icon)+'</i><h3>'+item.name+'</h3><p>'+item.desc+
      '</p><small>'+tip+'</small>',match?'can-make':'','data-id="'+id+'"');
  }).join('');
  show('reward','몬스터 보상 선택','<p class="note">가방에 넣을 장비 하나를 고르세요. 이어서 연수를 선택합니다. <em id="picktime"></em></p><div class="perks reward-options">'+cards+'</div><p class="tiny">시간이 끝나면 첫 번째 보상을 받습니다.</p>','wide',true);
}
function pick(){
  const choices=player().choices.map(id=>{
    const i=PERKS.findIndex(v=>v.id===id),perk=PERKS[i];
    return btn('perk','<i class="seal">'+icon(perkIcons[i])+'</i><h3>'+perk.name+'</h3><p>'+perk.desc+'</p>','','data-id="'+esc(id)+'"');
  }).join('');
  show('perk','연수 선택','<p class="note">이번 경기 내내 적용할 효과 하나를 고르세요. <em id="picktime"></em></p><div class="perks">'+choices+'</div><p class="tiny">시간이 끝나면 첫 번째 연수를 선택합니다.</p>','wide',true);
}
function planner(choice=-1,target=-1){
  if(observing()||game()?.phase!=='prep'||!player()?.hp)return;
  const p=player();
  if(choice<0)choice=p.bench.findIndex(Boolean);
  if(choice<0)choice=p.shop.findIndex(id=>id!=null)+9;
  planChoice=choice;
  show('planner','조합 설계',planPreview(p,choice,target),'wide planning');
}
function formation(p){
  const count=traits(p.board);
  let list=count.map((n,i)=>({n,i,tr:TRAITS[i]})).filter(r=>r.n>0);
  list.sort((a,b)=>b.n-a.n||a.i-b.i);
  const n=list.filter(v=>v.n>=2).length;
  html('mtraits',icon('team')+'조합 '+n);
  const intro=observing()?'<div class="tip note">아직 출전한 선생님이 없습니다.</div>':'<div class="tip note"><b>첫 영입</b>하단 상점에서 3골드로 선생님을 뽑으세요.<b>출전 준비</b>대기석의 선생님을 누르고 칠판 아래쪽 칸을 누르세요.<b>추천 배치</b>탱커와 근접 딜러는 앞줄에, 원거리 딜러와 지원가는 뒷줄에 세워 보세요.</div>';
  return '<div class="phead"><span>'+icon('team')+(observing()?'관전 조합':'내 조합')+'</span><em>출전 '+p.board.filter(Boolean).length+' / '+p.level+'</em></div>'+
  lessonText(p,true)+
  (!observing()&&p.hp&&game().phase==='prep'?block('planner',icon('link')+'조합 설계','plan-open'):'')+
  (list.length?list.map(({n,i,tr})=>btn('synergy','<i style="--c:'+(n>=2?'#ffce6e':T[tr.ids[0]].light)+'">'+icon(i)+'</i><b>'+tr.name+'</b><small>'+n+' / '+nextTier(i,n)+'</small>','trait '+(n>=2?'on':''),'data-id="'+i+'" title="'+esc(tr.desc)+'"')).join(''):intro)+
  classBonuses(p.board,count).map(c=>'<p class="note">'+c.name+' · '+c.members.map(i=>T[i].name).join('·')+' 보호막 '+Math.round(c.shield*100)+'%</p>').join('')+
  (jointLesson(count)?'<p class="note">국어·수학 추가 효과 발동 · 첫 논설문에 이진우 보호막 18%</p>':'')+
  (p.perks.length?'<div class="training">'+p.perks.map(id=>{const k=PERKS.findIndex(p=>p.id===id);return btn('training',icon(perkIcons[k])+PERKS[k].name,'','data-id="'+k+'"')}).join('')+'</div>':'')+
  analysisBtn()+(observing()?'':fundsChip(p))+'<button data-do="synergies" class="block">'+icon('book')+'조합표</button>';
}
function rankList(end=false){
  const g=game(),sorted=g.players.map((p,i)=>({p,i})).sort((a,b)=>(a.p.rank||0)-(b.p.rank||0)||b.p.hp-a.p.hp||b.p.wins-a.p.wins);
  const position=sorted.findIndex(r=>r.i===session.me)+1;
  html('mranks',icon('trophy')+(observing()?'순위':position+'위 · '+player().hp));
  return sorted.map(({p,i},k)=>{
    const mark=!end&&g.phase==='prep'&&!p.bot&&p.ready?'<span class="okay">✓</span>':'';
    const focus=observing()&&!end?i===watch:i===session.me;
    return '<div class="rank '+(focus?'me ':'')+(p.rank&&!end?'out':'')+'"><span class="num">'+(p.rank||k+1)+'</span>'+
      '<div class="place"><div class="line"><b>'+esc(p.name)+(i===session.me&&p.name!=='나'?' (나)':'')+'</b>'+mark+
      '<span>'+(end?Number(p.wins)+'승 &nbsp; ':'')+icon('heart')+Number(p.hp)+'</span></div><div class="track"><i style="width:'+Math.min(100,p.hp*100/teamHp(g))+'%"></i></div></div></div>';
  }).join('');
}
function updateRanks(){
  const g=game(),p=player(),rows=rankList();
  if(modal==='ranks')html('liveRanks',rows);
  if(g.phase==='prep')html('right','<div class="phead"><span>'+icon('trophy')+'순위</span><small>생존 '+g.players.filter(q=>q.hp>0).length+'명</small></div>'+rows+
    '<div class="myroom">'+(session.mode==='solo'?'혼자 연습':'방 코드 '+esc(session.code))+(p.streak?' · '+Math.abs(p.streak)+(p.streak>0?'연승':'연패'):'')+'</div>');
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
  if(!quiet)sound.ui(observing()||p.rank===1?'champion':'lose');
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
// A response can arrive between pointerdown and click. Keep the button for
// every unchanged offer, even when the student's gold or upgrade hints change.
function patchRows(id,rows){
  const el=$(id);
  el._markup=null;
  while(el.children.length>rows.length)el.lastElementChild.remove();
  rows.forEach((markup,i)=>{
    const old=el.children[i];
    if(old?._row===markup)return;
    const template=document.createElement('template');
    template.innerHTML=markup;
    const next=template.content.firstElementChild;
    if(!old)el.append(next);
    else if(id==='cards'&&next.dataset.unit&&old.dataset.unit===next.dataset.unit){
      old.className=next.className;
      const card=old.firstElementChild,updated=next.firstElementChild;
      card.className=updated.className;
      card.disabled=updated.disabled;
      card.title=updated.title;
      const before=card.querySelector('.upgrade'),after=updated.querySelector('.upgrade');
      if(before&&after)before.replaceWith(after);
      else if(before)before.remove();
      else if(after)card.append(after);
      if(old.lastElementChild.outerHTML!==next.lastElementChild.outerHTML)
        old.lastElementChild.replaceWith(next.lastElementChild);
    }else old.replaceWith(next);
    el.children[i]._row=markup;
  });
}
function paintOrders(){
  const pending=session.shopPending,rolling=pending.has('roll');
  $('cards').classList.toggle('rolling',rolling);
  $('cards').setAttribute('aria-busy',String(rolling));
  for(const card of $('cards').querySelectorAll('[data-do=buy]')){
    const waiting=pending.has(+card.dataset.id);
    card.toggleAttribute('data-waiting',waiting);
    if(waiting)card.setAttribute('aria-busy','true');
    else card.removeAttribute('aria-busy');
  }
  const roll=$('wallet').querySelector('[data-do=roll]');
  if(roll){
    roll.toggleAttribute('data-waiting',pending.has('roll'));
    roll.setAttribute('aria-busy',String(pending.has('roll')));
  }
}
let hintKey='',hints=new Map();
function updateShop(){
  const p=player(),active=canMove(),dis=active?'':'disabled',owned=p.board.concat(p.bench).filter(Boolean);
  const xp=XP[p.level],empty=p.shop.every(id=>id==null);
  const key=p.level+'/'+p.board.map(u=>u?.id).join(',');
  if(key!==hintKey){hintKey=key;hints.clear()}
  patchRows('wallet',['<div class="level"><b>Lv. '+Number(p.level)+' &nbsp;<small>'+(xp?Number(p.xp)+' / '+xp:'MAX')+'</small></b><div class="track"><i style="width:'+(xp?100*p.xp/xp:100)+'%"></i></div></div>',
    '<div class="budget">'+btn('funds','<strong><i class="coin"></i>'+Number(p.gold)+'</strong>','funds','title="다음 라운드 수입 보기" aria-label="보유 '+Number(p.gold)+'골드 · 수입 보기"')+
    btn('lock',icon(p.locked?'lock':'unlock'),p.locked?'held':'',(!p.locked&&empty?'disabled':dis)+' aria-pressed="'+p.locked+'" aria-label="상점 전체 잠금" title="'+(p.locked?'전체 잠금 해제':'한 라운드 동안 전체 잠금')+'"')+'</div>',
    btn('xp',icon('xp')+'경험치 '+price(4),'xp',dis+(xp?'':' disabled')+' title="경험치 4 구매"'),
    btn('roll',icon('roll')+'새로고침 '+(p.freeRolls?'<em>무료'+(p.freeRolls>1?' ×'+p.freeRolls:'')+'</em>':price(2)),'',dis)]);
  patchRows('cards',p.shop.map((id,i)=>{
    if(id==null)return '<div class="empty"><img src="art/crest.svg" alt="영입 완료"></div>';
    const t=T[id],num=owned.filter(u=>u.id===id&&u.star===1).length,up=num===2,poor=p.gold<3;
    if(!num&&!hints.has(id))hints.set(id,shopHint(p,id));
    const hint=!num&&hints.get(id);
    const locked=p.locks[i],label=t.name+' '+(locked?'잠금 해제':'개별 잠금');
    return '<div data-unit="'+id+'" class="offer'+(locked?' pinned':'')+'">'+btn('buy','<img src="'+artUrl(id)+'" alt=""><span class="subj">'+t.subject+'</span>'+
      '<span class="cname">'+t.name+'<small class="shooter" data-build="'+(t.style||t.supportType||t.job)+'">'+t.shortRole+'</small></span>'+price(3)+(num?'<span class="upgrade">'+(up?'승급':'보유')+'</span>':hint?'<span class="upgrade synergy-hint">조합 +'+hint.count+'</span>':''),
      'card '+(up?'match ':'')+(poor?'poor':''),'data-id="'+i+'" style="'+colors(t)+'" title="'+t.roleName+' · '+t.specialty+'\n'+t.roleTip+'\n'+t.skill+' · '+skillDescription(t,1)+(hint?'\n'+hint.text:'')+'" '+dis)+
      btn('lock',icon(locked?'lock':'unlock'),'pin','data-id="'+i+'" aria-label="'+label+'" aria-pressed="'+locked+'" title="'+label+' · 구매 또는 해제할 때까지 유지" '+dis)+'</div>';
  }));
  paintOrders();
}
function refreshBoard(hover=-1){
  const g=game(),p=player();
  if(!g||g.phase!=='prep')return;
  if(hand&&hand.source!==JSON.stringify(unitAt(hand.i))){stopDrag();selected=-1}
  const u=unitAt(selected);
  if(!u||!canMove())selected=-1;
  const match=pairFor(viewpoint());
  const foe=match&&(match.a===viewpoint()?match.b:match.a);
  arena.prep(p.board,selected,hover,g.pve?g.round:0,g.players[foe]?.board||null,observing()?null:p.tactic);
  if(observing()){
    $('vs').textContent='관전 · '+p.name+'  VS  '+(g.players[foe]?.name||'수업 방해 몬스터')+(match?.ghost?' · 분신':'');
    $('hint').textContent='';
    return;
  }
  $('vs').hidden=selected>=0;
  q('.seat').forEach((el,j)=>{el.classList.toggle('selected',selected===28+j);el.classList.toggle('hover',hover===28+j)});
  const open=selected>=0&&!hand?.dragging;
  $('unitinfo').hidden=!open;
  if(open){
    const t=T[u.id];
    html('unitinfo','<div class="line"><img class="avatar" src="'+artUrl(t.id)+'" style="'+colors(t)+'" alt=""><div><b>'+t.name+' <em>'+'★'.repeat(u.star)+'</em></b><div class="tiny">'+t.subject+' · '+t.shortRole+' · 사거리 '+t.range+'</div></div>'+
      btn('sell','판매 '+price(sellPrice(u)),'sell')+btn('cancel',icon('close'),'','aria-label="선택 해제"')+'</div><p><em>'+t.skill+'</em> &nbsp;'+skillDescription(t,u.star)+'</p>'+(lessonApplies(p.lesson,p.board,selected)?'<div class="mint">'+lessonFor(p.lesson).name+' 적용 중</div>':'')+unitEquipment(u,selected,p));
  }
  const full=p.board.filter(Boolean).length>=p.level;
  $('hint').textContent=!p.hp?'탈락 · 다른 팀의 경기를 관전합니다.':p.ready?'준비 완료 · 다른 참가자를 기다립니다.':selected>=0?'':!p.board.some(Boolean)?(p.bench.some(Boolean)?'대기석에서 선생님을 골라 주세요.':'아래 상점에서 선생님을 영입하세요.'):!full&&p.bench.some(Boolean)?'출전할 수 있는 자리가 남았어요.':'';
  const rival=g.players[foe];
  if(p.hp&&!p.ready&&selected<0&&rival?.bot&&rival.tactic&&foe>=session.members.length){
    if(rival.tactic.plan==='flank'&&p.board.some(Boolean))$('hint').textContent='AI '+flankNotice(p,rival);
    else if(!$('hint').textContent)$('hint').textContent='AI 전술 · '+enemyOrder(rival.tactic);
  }
  if(!g.pve&&p.hp&&!p.ready&&selected<0&&rival){
    const dive=ambushNotice(p,rival);
    if(dive)$('hint').textContent=dive;
  }
}
function pairFor(i){
  return game().pairs.find(m=>m.a===i||!m.ghost&&m.b===i);
}
// The cast follows the same seed and clock as the students. Switching boards
// seeks to the current instant without restarting the round or its sounds.
function playBattle(switched=false){
  const g=game(),view=viewpoint();
  const {a,b,ghost,seed}=pairFor(view)||g.pairs[0];
  const side=b>=0&&b===view&&!ghost?1:0;
  watch=side?b:a;
  const enemy=side?a:b;
  $('hint').textContent='';
  $('vs').textContent=(watch!==session.me?'관전 · '+g.players[watch].name+' ':'')+'VS  '+(enemy<0?'수업 방해 몬스터':g.players[enemy].name)+(ghost?' · 분신':'');
  replay=fight(g.players[a],b<0?{monster:g.round}:g.players[b],seed);
  replayRound=g.round;
  fixture={side,round:g.round,foe:enemy<0?'몬스터':g.players[enemy].name+(ghost?' 분신':''),pve:g.pve,tactic:g.players[watch].tactic};
  if(g.phase==='battle'&&session.elapsed()<TACTIC_SECONDS&&g.players[enemy]?.tactic?.plan==='flank'){
    $('hint').textContent='상대 '+flankNotice(g.players[watch],g.players[enemy]);
  }
  const guard=formationShieldPct(g.players[watch],g.players[enemy]);
  if(guard&&g.phase==='battle'&&session.elapsed()<3&&!$('hint').textContent)
    $('hint').textContent='양 팀 모두 첫 3초간 최대 체력의 '+guard+'% 보호막';
  report.start(replay,side,g.players[watch],g.players[enemy]);
  arena.play(replay,side);
  if(!switched)sound.ui('battle');
  sound.play(replay,side);
  if(switched){
    const t=session.elapsed();
    arena.seek(t);report.update(t);sound.seek(t,session.rateForPhase());
  }
}
const badges=Array.from({length:MAX_PLAYERS},(_,i)=>mascot(i));
function watchTeams(){
  const g=game(),pre=g.phase==='prep',count=g.players.length;
  $('bench').classList.toggle('large-teams',count>8);
  $('bench').style.setProperty('--teams',Math.min(count,8));
  $('bench').style.setProperty('--cols',Math.min(count,4));
  $('bench').style.setProperty('--lines',Math.ceil(count/4));
  html('bench',g.players.map((p,i)=>{
    const member=session.members[i],here=i===watch;
    const tag=p.bot?(member?'AI 대행':'AI'):pre?(p.ready?'준비 완료':'배치 중'):'';
    const info=p.rank?p.rank+'위':(tag?tag+' · ':'')+'♥ '+p.hp;
    const label=(member?Number(member.seat+1)+'번 ':'')+p.name;
    return btn('watch',badges[i]+'<span><b>'+esc(p.name)+'</b><small>'+info+'</small></span>','view-team',
      'data-id="'+i+'" aria-pressed="'+here+'" aria-label="'+esc(label)+' 관전 · '+info+'" title="'+esc(label)+' · '+info+'" '+(p.rank||g.phase==='result'?'disabled':''));
  }).join(''));
}
function chooseTeam(i){
  const g=game();
  if(!observing()||!g?.players[i]?.hp||watch===i||!['prep','battle'].includes(g.phase))return;
  watch=i;lastDamage=null;trackTab();
  if(g.phase==='battle')playBattle(true);
  render();
}
// A remote purchase or a move on a different board doesn't change the
// student's shop, hints or selection. Compare only visible data, including
// on reconnect when an entire snapshot may replace the old objects.
let studentView=null;
function refreshStudent(s,g,full){
  const prev=studentView;
  if(g.phase==='carousel'){
    // The wheel's own animation reads the current walking route every frame.
    const {turn,goal,taken,auto,converted}=g.draft;
    const wheel=JSON.stringify([turn,goal,taken,auto,converted,g.players.map(p=>[p.pick,p.bot])]);
    studentView={wheel};
    return !full&&prev?.wheel===wheel;
  }
  if(g.phase==='end')return !full;
  const own=JSON.stringify([s.me,player(),g.pve,g.startHp]);
  const ranks=JSON.stringify(g.players.map(p=>[p.name,p.hp,p.wins,p.rank,p.ready&&!p.bot]));
  let scout;
  if(g.phase==='prep'){
    const pair=pairFor(s.me),foe=pair&&(pair.a===s.me?pair.b:pair.a),rival=g.players[foe];
    scout=JSON.stringify([foe,pair?.ghost,rival?.name,rival?.board,rival?.perks,rival?.tactic,rival?.bot,s.members.length]);
  }
  studentView={own,ranks,scout};
  if(full||prev?.own!==own)return false;
  if(prev.ranks!==ranks&&(g.phase==='prep'||modal==='ranks'))updateRanks();
  if(prev.scout!==scout){
    html('vs',planBar(s));
    refreshBoard(hand?.hover);
  }
  return true;
}
function render(ownAction=false){
  const g=game(),s=session,solo=s.mode==='solo',pre=g.phase==='prep',battle=g.phase==='battle',host=observing();
  if(graphicsFor!==s)applyGraphics();
  const key=s.epoch+'/'+g.round+'/'+g.phase+(battle?'/'+s.timeline:''),changed=lastPhase!==key;
  if(s.mode==='guest'&&refreshStudent(s,g,changed||ownAction))return;
  const control=$('control');
  if(control.open&&(!host||g.phase==='end'||+control.dataset.round!==g.round||+control.dataset.epoch!==s.epoch))control.close();
  $('manage').hidden=!host;
  if(!host)$('bench').classList.remove('large-teams');
  if(host&&(g.phase==='carousel'&&g.round===1||watch<0||((pre||battle)&&!g.players[watch]?.hp))){
    watch=g.players.findIndex(p=>p.hp>0&&!p.bot);
    if(watch<0)watch=Math.max(0,g.players.findIndex(p=>p.hp>0));
    lastDamage=null;
  }
  const p=player();
  $('home').hidden=true;$('game').hidden=false;
  if(changed){
    $('game').classList.toggle('observer',host);
    $('arena').setAttribute('aria-label',host?'관전 칠판. 선택한 팀이 아래쪽입니다.':'전투 칠판. 내 진영은 아래쪽 네 줄입니다.');
    clearTimeout(toastId);$('toast').hidden=true;
    selected=-1;stopDrag();closeModal();$('unitinfo').hidden=true;$('outcome').hidden=true;
    $('hint').textContent='';$('vs').textContent='';prevSeconds=0;
    $('vs').hidden=false;$('vs')._markup=null;
    
    if(g.phase!=='result')report.clear();
    sound.stop();sound.sceneFor(g.phase);lastPhase=key;
    // A reconnect or a quick settlement can miss the battle packet. Restore
    // the settled board with the same pairing and seed, without paying twice.
    const settled=g.phase==='result'||(g.phase==='end'&&g.endReason!=='host');
    // If only bots remain, keep the last human battle for the final recap.
    const keepLast=g.phase==='end'&&replay&&replayRound<g.round&&!pairFor(viewpoint());
    if(settled&&!keepLast&&(!replay||replayRound!==g.round)&&g.pairs.length){
      playBattle(true);sound.stop();arena.seek(replay.duration);
    }
    if(g.phase==='carousel'){
      if(g.round===1){lastDamage=null;records=[];fixture=null}
      replay=null;
      arena.clear();sound.ui('start');
      show('carousel',g.round+'라운드 · 회전초밥'+(host?' 관전':''),'<div id="wheel"></div>','carousel',true);
      if(host)$('modal').insertAdjacentHTML('afterbegin',btn('manage','진행 관리','manage-wheel'));
      unmount=mountWheel(s,sound,arena.light);
    }else if(pre){
      replay=null;sound.ui('round');
      if(!host){
        if(p.incomeChoices.length&&p.hp>0)show('income','수입 혜택 선택',lessonText(p)+incomeSelection(p),'wide',true);
        else if(p.rewardChoices?.length&&p.hp>0)pickReward(p);
        else if(p.choices.length&&p.hp>0)pick();
        if(g.round>1&&p.hp&&!p.choices.length)notify('+'+p.income+' 골드'+(p.last?.bonusGold?' (보너스 '+p.last.bonusGold+' 포함)':'')+'  ·  경험치 +2',false);
      }
    }else if(battle){
      playBattle();
    }else if(g.phase==='result'){
      if(replay){
        report.update(replay.duration,true);
        finishRecord();
      }
      if(replay)arena.resultStart=Math.max(replay.duration,arena.clock);
      const r=g.players[watch]?.last||p.last;
      const verdict=r.win===1?'승리':r.win===-1?'패배':'무승부';
      const info=watch!==s.me?esc(g.players[watch]?.name||'')+' 관전 중':p.rank?Number(p.rank)+'위로 탈락':r.damage?'내 체력 −'+Number(r.damage):r.dealt?'상대 체력 −'+Number(r.dealt):g.pve?'몬스터 라운드 종료':'라운드 종료';
      $('outcome').className=r.win===-1?'loss':'';$('outcome').hidden=false;
      const loot=watch===s.me&&r.item?itemById(r.item):null;
      const bonus=watch===s.me&&r.bonusGold?[r.winBonus?'승리 +1':r.lossBonus?'패배 위로금 +1':'',r.streakBonus?Math.abs(p.streak)+(p.streak>0?'연승':'연패')+' +'+r.streakBonus:''].filter(Boolean).join(' · '):'';
      const base=extraDamage(g),amount=r.damage||r.dealt;
      const breakdown=!g.pve&&r.win&&amount&&r.cost
        ? '<p class="loot">'+(r.win>0?'아군':'상대')+' '+Number(r.survivors)+'명 생존 · '+Number(r.cost)+'골드</p>'+
          '<p class="loot">기본 '+base+' + 생존 비용 피해 '+(amount-base)+' = '+Number(amount)+'</p>':'';
      html('outcome','<h2>'+verdict+'</h2><p>'+info+'</p>'+breakdown+(bonus?'<p class="loot"><i class="coin"></i> '+bonus+'</p>':'')+(watch===s.me&&p.rewardChoices?.length?'<p class="loot">다음 준비 시간에 장비 2개 중 하나 선택</p>':'')+(loot?'<p class="loot">'+icon(loot.icon)+' '+loot.name+' 획득</p>':''));sound.ui(r.win===1?'win':r.win===-1?'lose':'draw');
    }else if(g.phase==='end'){
      if(replay&&g.endReason!=='host')finishRecord();
      endScreen();return;
    }
  }
  if(g.phase==='carousel'){if(!changed)unmount?.refresh?.();return}
  // A reconnect or a batched acknowledgement can advance the reward step.
  if(pre&&!host&&!changed&&p.hp&&(modal==='reward'||!modal)){
    if(modal==='reward'&&!p.rewardChoices?.length)closeModal();
    if(!modal&&p.rewardChoices?.length)pickReward(p);
    else if(!modal&&p.choices.length)pick();
  }
  if(g.phase==='end')return;
  if(pre||modal==='ranks')updateRanks();
  $('bag').hidden=host;
  $('go').dataset.do=host?'ranks':'ready';
  if(host){
    $('go').disabled=false;$('go').classList.remove('gold');
    html('go',icon('trophy')+'전체 순위');
    watchTeams();
  }else{
    const available=pre&&readyRecipes(p).length>0;
    html('bag',bagIcon+'<span>장비</span><b>'+p.items.length+(available?'↑':'')+'</b>');
    $('bag').title='장비 가방'+(available?' · 조합 가능':'');
    $('bag').setAttribute('aria-label',$('bag').title+' · 보관 중 '+p.items.length+'개');
    if(modal==='bag'&&recipeBook.bag!==JSON.stringify(p.items))openBag(bagTarget);
    $('bag').classList.toggle('hasGear',p.items.length>0);
    $('go').disabled=!pre||!p.hp;$('go').classList.toggle('gold',pre&&!p.ready);
    html('go',!p.hp?'관전 중':!pre?(battle?'전투 중':'결과'):(p.ready?'준비 취소':icon(solo?'play':'check')+(solo?'전투 시작':'준비 완료')));
  }
  const extra=extraDamage(g),draw=drawDamage(g);
  const mode=host?'방장 관전':g.pve?'몬스터':'대전';
  html('round',Number(g.round)+'R<em>'+mode+(extra?' · 기본 피해 '+extra:'')+'</em>');
  $('round').title='시작 체력 '+teamHp(g)+(g.pve?' · 남은 몬스터 한 마리당 피해 1':' · 패배 시 기본 피해 '+extra+' + 생존한 적의 총비용 × '+Number(g.round)+' ÷ 60 (올림) · 1성 3골드, 2성 9골드, 3성 27골드')+(draw?' · 무승부 시 양쪽 체력 −'+draw:'');
  $('phase').textContent=pre?'준비':battle?'전투':'결과';
  $('speed').hidden=!solo;$('speed').textContent=s.rate+'×';
  fieldStatus(p,pre);
  if(!pre)return;
  if(host){
    html('left',formation(p));
    html('wallet','');html('cards','');
    return refreshBoard();
  }
  drawLineup(p);
}
function fieldStatus(p,pre){
  const fielded=p.board.filter(Boolean).length;
  html('mstat',lastDamage&&pre?btn('damage','전투 분석','analyze'):'출전 '+fielded+' / '+Number(p.level)+(p.streak?' · '+Math.abs(p.streak)+(p.streak>0?'연승':'연패'):''));
}
function drawLineup(p){
  html('left',formation(p));
  patchRows('bench',p.bench.map((u,i)=>btn('seat',u?'<img src="'+artUrl(u.id,u.star)+'" alt="'+T[u.id].name+'"><span class="stars">'+'★'.repeat(u.star)+'</span><span class="sname">'+T[u.id].name+'</span>'+badge(u.item,u.item2,u.item3):i+1,
    'seat '+(u?'used':''),'data-slot="'+(i+28)+'" aria-label="대기석 '+(i+1)+(u?' '+T[u.id].name:'')+'" style="'+(u?colors(T[u.id]):'')+'"')));
  html('vs',planBar(session));
  refreshBoard(hand?.hover);updateShop();
}
const bar=$('bar');
bar.style.transformOrigin='left';
let lastPrepFrame=-Infinity;
function frame(now){
  requestAnimationFrame(frame);
  const g=game();if(!g||g.phase==='end'||document.hidden)return;
  if(session.mode==='guest'&&g.phase==='prep'){
    if(now-lastPrepFrame<60)return;
    lastPrepFrame=now;
  }
  const t=session.elapsed(),remain=Math.max(0,session.total-t);
  let sec=Math.ceil(remain/session.rateForPhase());
  if(g.phase==='battle'&&replay){
    arena.seek(t);
    report.update(t);
    sound.update(t,session.rateForPhase());
    if(t>replay.duration+.1)write('hint','다른 전투가 끝나기를 기다리고 있어요.');
    else if(t>=Math.min(TACTIC_SECONDS,replay.duration)&&$('hint').textContent)$('hint').textContent='';
  }
  if(g.phase==='result'&&replay)arena.seek(arena.resultStart+t);
  const urgent=sec<=5&&(g.phase==='prep'||(g.phase==='carousel'&&g.draft.order[g.draft.turn]===session.me&&g.draft.goal<0));
  if(urgent&&prevSeconds!==sec&&sec>0)sound.ui('tick');
  prevSeconds=sec;
  const settling=g.phase==='prep'&&session.room?.relay&&sec===0;
  write('timer',session.paused?'Ⅱ':settling?'확정 중':sec+'초');
  $('timer').classList.toggle('red',urgent);
  // Scaling avoids forcing a header layout before the board measures itself.
  bar.style.transform='scaleX('+(session.total?Math.min(1,remain/session.total):0)+')';
  bar.style.background=urgent?'#ff9078':g.phase==='battle'?'#e7ac56':'';
  if(modal==='perk'||modal==='income'||modal==='reward')write('picktime',sec+'초');
  if(modal==='bag'){
    write('bagtime',$('phase').textContent+' '+sec+'초');
    $('bagtime').classList.toggle('red',urgent);
    $('bagtime').classList.toggle('mint',!urgent);
  }

}
function stopDrag(){
  if(hand?.frame!=null)cancelAnimationFrame(hand.frame);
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
  // Successful previews and local actions already cleared the selection
  // and redrew the board. Invalid drops still need to clear the highlight.
  if(selected>=0){selected=-1;refreshBoard()}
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
  hand={id:e.pointerId,x:e.clientX,y:e.clientY,i,source:JSON.stringify(unitAt(i)),dragging:false};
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
  hand.left=e.clientX;hand.top=e.clientY;
  if(hand.frame==null)hand.frame=requestAnimationFrame(drawDrag);
});
function drawDrag(){
  hand.frame=null;
  const {left,top}=hand;
  const hover=slotAt(left,top);
  $('drag').style.transform='translate3d('+left+'px,'+top+'px,0) translate(-50%,-68%)';
  if(hover!==hand.hover){hand.hover=hover;refreshBoard(hover)}
}
function cancelDrag(e){
  if(!hand||e.pointerId!==hand.id)return;
  stopDrag();selected=-1;refreshBoard();
}
$('core').addEventListener('pointerup',e=>{
  if(!hand||hand.id!==e.pointerId)return;
  if(!canMove()||hand.source!==JSON.stringify(unitAt(hand.i)))return cancelDrag(e);
  // Hit-test the release itself, even when it beats the next paint.
  const {i,dragging}=hand,to=slotAt(e.clientX,e.clientY);stopDrag();
  if(dragging)move(i,to);
  else choose(i);
});
$('core').addEventListener('pointercancel',cancelDrag);
$('core').addEventListener('lostpointercapture',cancelDrag);
function unlock(e){if(!e.target.closest?.('[data-do=audio]'))sound.unlock()}
document.addEventListener('pointerdown',unlock,{passive:true});
document.addEventListener('keydown',e=>{
  sound.unlock();
  if($('control').open)return;
  if(e.key==='Escape'){if(modal)dismiss();else if(selected>=0){selected=-1;refreshBoard()}else if(game())menu();return}
  if(modal||!canMove()||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.defaultPrevented)return;
  if(e.key==='d'||e.key==='D')session.command({type:'roll'});
  if(e.key==='f'||e.key==='F')session.command({type:'xp'});
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-do]');if(!b||b.disabled){if(e.target===$('overlay'))dismiss();return}
  const a=b.dataset.do,i=Number(b.dataset.id);
  if(a==='seat'){if(!e.detail)choose(+b.dataset.slot);return}
  if(a==='mixer')return mixer();
  if(a==='audio'){silent=!silent;try{localStorage.setItem('chess:muted',Number(silent))}catch{}paintSound();sound.ui('click');return}
  if(a==='full'){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('이 브라우저에서는 전체 화면을 사용할 수 없습니다.')}return}
  if(a==='solo')return chooseSolo();
  if(a==='resume')return startSolo(readPractice());
  if(a==='newSolo')return startSolo();
  if(a==='exit'&&session?.mode==='solo'&&!storePractice(session,records)){
    return show('exit','저장할 수 없습니다','<p class="note">브라우저 저장 공간이 부족하거나 차단되었습니다. 나가면 현재 진행 상황이 사라질 수 있습니다.</p>'+block('close','계속하기','gold')+block('leave','저장 없이 나가기','red'));
  }
  if(a==='host'||a==='join'){sound.ui('click');return connectForm(a==='host')}
  if(a==='openChair')return launchChair(i);
  if(a==='retryRoom')return connectForm(false,b.dataset.id);
  if(a==='tryReturn'){leave();return rejoinScreen()}
  if(a==='rejoin'||a==='checkRooms')return rejoinScreen();
  if(a==='manualReturn')return manualReturn();
  if(a==='returnGuest'){
    const v=returnGuests[i];if(v)return guestLogin(v.name,v.code,v.seat,v);
    return;
  }
  if(a==='forgetGuest'){forgetGuest(returnGuests[i]);return rejoinScreen()}
  if(a==='returnHost'){
    const v=returnHosts[i];if(!v)return;
    b.disabled=true;
    const cp=await claimHost(v.rid);
    if(modal!=='rejoin'||!b.isConnected||session){cp?.release();return}
    if(!cp){rejoinScreen();return notify('방장이 이미 접속했거나 복구 시간이 지났습니다.')}
    return openHost(cp);
  }
  if(a==='joinAgain'){const code=session.code;leave();return connectForm(false,code)}
  if(a==='sit'){
    if(session?.mode!=='guest')return;
    if(session.me<0){session.sit(i);lobby();return}
    const pending=session.sit(i);
    if(pending){b.querySelector('span').textContent='이동 중';b.classList.add('waiting')}
    return;
  }
  if(a==='watch')return chooseTeam(i);
  if(a==='leave')return leave();
  if(a==='begin'||a==='again'){session.start();return}
  if(a==='invite'){
    const url=fixedURL.href;
    try{await navigator.clipboard.writeText(url.toString());notify('고정 주소를 복사했습니다. 방 코드 '+session.code+'도 함께 알려 주세요.',false)}
    catch{notify('방 코드 '+session.code+'를 알려 주세요.',false)}return;
  }
  if(a==='manage')return manage();
  if(a==='askRound'||a==='askMatch')return manage(a==='askRound'?'round':'match');
  if(a==='keepPlaying')return $('control').close();
  if(a==='finishRound'||a==='finishMatch'){
    const d=$('control');
    if(!observing()||!d.open||!d.contains(b))return;
    d.close();
    if(modal==='menu')closeModal();
    session.conclude(a==='finishRound'?'round':'match',Number(d.dataset.epoch),Number(d.dataset.round));
    return;
  }
  if(a==='menu')return menu();
  if(a==='graphics')return screenSettings();
  if(a==='quality'&&modal==='graphics'&&Object.hasOwn(graphicsLabels,b.dataset.mode)){
    graphics=b.dataset.mode;
    try{localStorage.setItem('chess:studentGraphics',graphics)}catch{}
    applyGraphics();closeModal();
    return notify('화면 설정 · '+graphicsLabels[graphics],false);
  }
  if(a==='exit')return show('exit','경기를 나갈까요?','<p class="note">'+(session.mode==='host'?'방이 닫히고 참가자 전원의 경기가 끝납니다.':session.mode==='solo'?'이 브라우저에서 혼자 연습을 누르면 이어서 할 수 있어요.':'내 자리는 AI가 대신합니다.')+'</p>'+block('close','계속하기','gold')+block('leave','나가기','red'));
  if(a==='close')return dismiss();
  if(a==='income'||a==='reward')return session.command({type:a,i,id:b.dataset.id});
  if(a==='tactics'&&game()?.phase==='prep'){
    const a=strategy(session);show('tactics',a.title,a.body,a.width);unmount=a.mount?.($('modal'));return;
  }
  if(a==='bag'||a==='holder')return openBag(i);
  if(a==='recipes'){
    if(modal!=='bag'||observing())return;
    recipeBook.open=!recipeBook.open;
    sound.ui('click');
    return openBag(bagTarget);
  }
  if(a==='equip'){
    if(!canMove()||modal!=='bag')return;
    const bag=player().items, fusion=fusionFor(unitAt(bagTarget),bag[i]);
    if(recipeBook.bag!==JSON.stringify(bag)||b.dataset.result!==fusion?.result.id)return openBag(bagTarget);
    return session.command({type:a,i,to:bagTarget,slot:Number(b.dataset.gear||0)});
  }
  if(a==='unequip')return session.command({type:a,i,slot:Number(b.dataset.gear||0)});
  if(a==='recap')return recap(i);
  if(a==='damage'&&lastDamage)return show('damage',lastDamage.round+'라운드 · 전투 분석',analysisView(lastDamage),'wide');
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
  if(a==='planner')return planner();
  if(a==='candidate')return planner(i);
  if(a==='replace')return planner(planChoice,i);
  if(a==='confirmPlan'&&modal==='planner'&&!observing()&&game()?.phase==='prep'){
    const p=player(),shop=i>=9;
    if((shop?p.shop[i-9]:p.bench[i]?.id)!==Number(b.dataset.unit))return planner();
    closeModal();
    return session.command(shop?{type:'buy',i:i-9}:{type:'move',from:i+28,to:Number(b.dataset.target)});
  }
  if(a==='traits')return show('traits','출전 현황',formation(player()));
  if(a==='ranks')return show('ranks','순위','<div id="liveRanks">'+rankList()+'</div>');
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
document.addEventListener('visibilitychange',()=>{sound.visibility();if(document.hidden)hidePractice();else showPractice()});
document.querySelector('.motes').innerHTML=Array.from({length:24},(_,i)=>'<i style="left:'+((i*43)%97)+'%;top:'+((i*59)%103)+'%;animation-delay:-'+i*.78+'s;animation-duration:'+(7+i%7)+'s"></i>').join('');
const entry=takeChair(),params=new URLSearchParams(location.search);
if(params.has('v')||params.has('room')||params.has('seat'))history.replaceState(null,'',fixedURL.href);
const sameTab=performance.getEntriesByType('navigation')[0]?.type==='reload'||document.wasDiscarded;
if(entry||preset||params.has('lab')||!sameTab)forgetTab();
if(entry)connectForm(false,entry.code,entry.seat);
else if(preset&&/^\d{4}$/.test(preset))connectForm(false,preset,Number(params.get('seat'))-1);
else if(params.has('lab'))openLab(8,2);
else if(sameTab)resumeTab(tabRecord());
window.addEventListener('pageshow',e=>{
  if(!e.persisted||!session?.room)return;
  const active=tabRecord();
  leave();
  if(active)resumeTab(active);else rejoinScreen();
});
window.addEventListener('load',()=>{T.forEach(t=>{art(t.id);art(t.id,0)})});
requestAnimationFrame(frame);
