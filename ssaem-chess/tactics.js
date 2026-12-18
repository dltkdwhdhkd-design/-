// The prep screen and combat share the same starting stats and board coordinates.
import {formationShieldPct,openingSpeed,previewBoard,TACTIC_SECONDS,planFlank,ambushPlan} from './battle.js';
import {icon} from './icons.js';

const lanes=['왼쪽','중앙','오른쪽'];
const plans={
  focus:{name:'집중 공격',icon:'aim',short:'전원 · 낮은 체력',
    effect:'체력이 가장 낮은 적을 노립니다. 목표가 멀면 사거리 안의 적부터 공격해요.',
    risk:'원거리 딜러를 목표가 사거리에 들어오는 칸에 배치하세요.'},
  flank:{name:'후방 침투',icon:'sword',short:'근접 딜러 1명',
    effect:'근접 딜러 한 명만 빈길을 따라 적 뒷줄을 노려요. 나머지는 가까운 적과 싸워요.',
    risk:'적과 맞닿거나 길이 막히면 침투를 멈춰요.'},
  cover:{name:'호위',icon:'shield',short:'근접 · 아군 보호',
    effect:'근접 선생님이 이 구역에서 체력이 가장 낮은 아군 곁으로 가서 기본 공격을 대신 맞습니다.',
    risk:'전진이 늦어지고, 가까이 모여 광역 기술에 취약해요.'},
  charge:{name:'돌격',icon:'lightning',short:'전원 · 이동 1.5배',
    effect:'맨 앞의 적을 향해 1.5배 속도로 이동해요. 사거리 안에 적이 있으면 멈춰 싸워요.',
    risk:'한쪽으로 몰리면 반대편을 파고드는 적에게 취약해요.'}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const label=t=>t&&plans[t.plan]?lanes[t.lane]+' '+plans[t.plan].name:'기본 전투';
export const enemyOrder=t=>t?label({...t,lane:2-t.lane}):label(null);
export function ambushNotice(self,enemy){
  if(!enemy?.board||!self?.board)return '';
  const diving=p=>p.board.some((u,i)=>i>=14&&u?.id===10);
  if(!diving(self)&&!diving(enemy))return '';
  const own=previewBoard(self).filter(Boolean),foes=previewBoard(enemy).filter(Boolean);
  const report=(team,rivals,label)=>{
    const hero=team.find(u=>u.id===10&&u.depth>=2);
    if(!hero)return '';
    const plan=ambushPlan(hero,rivals);
    if(!plan)return label+' 기습 대상 없음';
    const {target,focus}=plan;
    return label+' 기습 예상 → '+focus.data.name+(target===focus?'':' ('+target.data.name+' 방어)');
  };
  return [report(own,foes,'아군'),report(foes,own,'상대')].filter(Boolean).join(' · ');
}
export function flankNotice(self,enemy){
  const order=enemy?.tactic;
  if(order?.plan!=='flank')return '';
  const run=planFlank(previewBoard(enemy).filter(Boolean),previewBoard(self).filter(Boolean),order.lane);
  return enemyOrder(order)+' · '+(run?run.runner.data.name+' → '+run.mark.data.name:'진입로 막힘');
}
const glyph=k=>'<i class="tc-glyph">'+icon(k)+'</i>';
const melee=u=>u.data.range===1;
const weakest=(a,b)=>a.hp-b.hp||a.uid-b.uid;
const priority={
  cover:weakest,focus:weakest,
  flank:(a,b)=>b.depth-a.depth||weakest(a,b),
  charge:(a,b)=>a.depth-b.depth||b.hp-a.hp
};

function matchup(s){
  const g=s.view??s.match,me=s.me,self=g.players[me];
  const duel=g.pairs.find(p=>p.a===me||(!p.ghost&&p.b===me));
  const rival=duel&&(duel.a===me?duel.b:duel.a);
  const pve=g.pve||rival===-1;
  const enemy=pve?{monster:g.round}:g.players[rival];
  const name=pve?'수업 방해 몬스터':enemy?enemy.name+(duel.ghost?' 분신':''):'대진 대기';
  return {self,enemy,name,pve};
}

export function planBar(session){
  const g=session.match;
  if(!g||g.phase!=='prep'||!g.players[session.me]?.hp)return '';
  const {self,name,pve}=matchup(session),order=self.tactic;
  const title=esc(name+' 상대 전술 설정 · '+label(order));
  return '<button type="button" class="tc-chip" data-do="tactics" aria-haspopup="dialog" aria-label="'+title+'" title="'+title+'">'+
    glyph(order?plans[order.plan].icon:'eye')+'<span>VS '+esc(pve?'몬스터':name)+'</span><b>'+
    (order?label(order):'전술 설정')+'</b></button>';
}

// Positions run from the enemy back row (0) to our back row (55).
function units(player,enemy){
  return player?previewBoard(player).flatMap((u,i)=>{
    if(!u)return [];
    const at=enemy?27-i:i+28,row=Math.floor(at/7);
    return [{...u,at,enemy,items:[u.gear,u.gear2,u.gear3].filter(Boolean),lane:enemy?2-u.lane:u.lane,
      x:(at%7+.5+.5*(row%2))/7.5*100,y:(row+.5)/8*100}];
  }):[];
}
function mark(team,lane,plan){
  return team.filter(u=>u.lane===lane).sort(priority[plan])[0];
}
function recommend(own,foes){
  const fallback={plan:'focus',lane:1};
  if(!own.length)return {...fallback,reason:'먼저 대기석에서 선생님을 출전시키세요.'};
  const front=own.filter(melee);
  const escort=own.filter(u=>!melee(u)&&mark(own,u.lane,'cover')===u).sort(weakest)[0];
  if(!foes.length){
    if(escort&&front.length)return {plan:'cover',lane:escort.lane,reason:'상대 배치가 비어 있어요. 우리 후방부터 지켜 보세요.'};
    return {...fallback,reason:'아직 비어 있는 상대 진형은 배치하는 즉시 갱신됩니다.'};
  }
  const exposed=foes.filter(u=>!melee(u)&&u.depth>=1&&planFlank(own,foes,u.lane)?.mark===u)
    .sort((a,b)=>b.depth-a.depth||weakest(a,b))[0];
  const risk=escort&&foes.filter(u=>u.lane===escort.lane&&melee(u)).length;
  if(front.length&&risk&&escort.depth>0&&foes.length>1&&!front.some(u=>u.lane===escort.lane)){
    return {plan:'cover',lane:escort.lane,reason:lanes[escort.lane]+'에 적 근접 '+risk+'명이 있고 '+escort.data.name+' 앞은 비어 있어요.'};
  }
  if(front.length&&exposed)return {plan:'flank',lane:exposed.lane,reason:
    lanes[exposed.lane]+' 후방의 '+exposed.data.name+'부터 노려 보세요. 사거리가 '+exposed.data.range+'칸입니다.'};
  const lonely=foes.filter(u=>foes.filter(f=>u.lane===f.lane).length===1).sort(weakest)[0];
  if(foes.length>1&&lonely&&front.length>own.length/2&&lonely.data.role!=='탱커'){
    return {plan:'charge',lane:lonely.lane,reason:lanes[lonely.lane]+'에 '+lonely.data.name+' 한 명뿐이에요. 빠르게 거리를 좁혀 보세요.'};
  }
  const target=foes.slice().sort(weakest)[0];
  return {plan:'focus',lane:target.lane,reason:foes.length===1?
    '적이 '+lanes[target.lane]+'에 한 명뿐이에요. 화력을 모아 보세요.':
    '적 중 '+target.data.name+'의 시작 체력이 '+target.hp+'로 가장 낮아요.'};
}

const monsters={
  doze:'M5 16C0 14 2 8 6 8C8 1 19 3 18 10C24 10 23 18 18 18H7M9 9H14L9 14H14',
  plane:'M2 10 22 3 16 22 10 15 2 10ZM10 15 22 3M10 15V21L13 18',
  phone:'M7 3H17V21H7ZM11 18H13M4 7C2 9 2 15 4 17M20 7C22 9 22 15 20 17',
  chat:'M4 4H20V16H12L7 21V16H4ZM8 9H16M8 12H13',
  hw:'M6 3H20V17H6ZM3 7V21H17M9 7H17M9 11H15',
  eve:'M12 2V5M2 12H5M19 12H22M5 5L7 7M19 5L17 7M2 18H22M6 21H18M6 15A6 6 0 1 1 18 15'
};
function portrait(u){
  return u.id>=0?'<img src="art/t'+String(u.id+1).padStart(2,'0')+'.webp" alt="">':
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+monsters[u.data.key]+'"/></svg>';
}
// Display the same opening values used by the simulation, before any casts.
function opening(u){
  if(u.id<0)return '';
  const parts=['마나 '+u.mp+'/'+u.maxMp+' (+'+u.mpGain+')','공속 '+openingSpeed(u).toFixed(2)];
  if(u.essayShield)parts.push('첫 논설문 보호막 '+Math.round(u.essayShield*100)+'%');
  if(u.crit)parts.push('치명 '+Math.round(u.crit*100)+'%');
  if(u.id===2)parts.push('합창 +'+u.songBonus+'%');
  else if(u.power>1){
    const label=[0,7,16].includes(u.id)?'회복':[5,14].includes(u.id)?'보호막':'스킬';
    parts.push(label+' +'+Math.round((u.power-1)*100)+'%');
  }
  return parts.join(' · ');
}
function describe(u){
  const info=u.data;
  const heading=[info.name,info.roleName||info.role,info.specialty].filter(Boolean).join(' · ');
  const stats='체력 '+u.hp+' · 공격력 '+Math.round(u.atk)+' · 방어력 '+u.armor+' · 사거리 '+info.range;
  const gear=u.items.map(item=>item.name+' · '+item.desc);
  return esc([heading,stats,opening(u),info.roleTip,...gear,info.skill&&info.skill+' · '+info.desc,info.openingSkill&&info.openingSkill+' · '+info.passive].filter(Boolean).join('\n'));
}
function piece(u){
  const summary=describe(u);
  return '<button type="button" data-at="'+u.at+'" aria-label="'+(u.enemy?'상대 ':'우리 ')+summary+'" title="'+summary+'" class="tc-piece '+(u.enemy?'tc-red':'tc-green')+
    '" style="--suit:'+u.data.dark+';left:'+u.x+'%;top:'+u.y+'%">'+portrait(u)+
    (u.star>1?'<strong>'+'★'.repeat(u.star)+'</strong>':'')+
    u.items.map(item=>'<i style="background:'+item.color+'">'+icon(item.icon)+'</i>').join('')+'</button>';
}
function detail(u){
  if(!u)return '<span>선생님을 누르면 능력치와 장비를 볼 수 있어요.</span>';
  const d=u.data;
  const items=u.items.map(item=>'<span title="'+esc(item.desc)+'" style="--gear:'+item.color+'">'+
    glyph(item.icon)+esc(item.name)+'</span>').join('');
  return '<div class="tc-photo" style="--suit:'+d.dark+'">'+portrait(u)+'</div><div class="tc-info"><div class="tc-who"><b>'+esc(d.name)+'</b> '+
    (u.id>=0?'<small>'+'★'.repeat(u.star)+'</small> ':'')+esc(d.shortRole||d.role)+
    (d.style?'<em>'+esc(d.specialty)+'</em>':'')+'</div>'+
    '<div class="tc-stats">'+glyph('heart')+u.hp+glyph('sword')+Math.round(u.atk)+glyph('shield')+u.armor+glyph('aim')+'사거리 '+d.range+'</div>'+
    (u.id>=0?'<div class="tc-opening" title="전투 시작 마나 / 스킬 비용 (평타당 마나) · 초당 공격 횟수 · 평타 치명타 확률 · 스킬 효과">'+opening(u)+'</div>':'')+
    (items?'<div class="tc-equipped">'+items+'</div>':'')+'</div>';
}
function field(){
  const tiles=Array.from({length:56},(_,at)=>{
    const row=Math.floor(at/7),col=at%7;
    return '<i data-sector="'+(col<2?0:col<5?1:2)+'" data-side="'+(at<28?'them':'us')+
      '" style="left:'+((col+(row%2)*.5)/7.5*100)+'%;top:'+(row/8*100)+'%"></i>';
  }).join('');
  return '<div class="tc-board" aria-label="전투 시작 진형">'+tiles+'<svg class="tc-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg><div class="tc-pieces"></div></div>';
}
function route(plan,who,target,run){
  if(!target||!who.length)return '';
  const x=target.x,y=target.y;
  if(plan==='flank'){
    if(!run)return '';
    const steps=run.path.map(c=>' L'+((c%7+.5+.5*(Math.floor(c/7)%2))/7.5*100)+' '+((Math.floor(c/7)+.5)/8*100)).join('');
    return '<path d="M'+run.runner.x+' '+run.runner.y+steps+' L'+x+' '+y+'"/>';
  }
  return who.map(u=>{
    const midY=(u.y+y)/2;
    return '<path d="M'+u.x+' '+u.y+' Q'+u.x+' '+midY+' '+x+' '+y+'"/>';
  }).join('');
}

const card=([key,v])=>'<button type="button" data-plan="'+key+'">'+glyph(v.icon)+'<span><b>'+v.name+'</b><small>'+v.short+'</small></span></button>';
function squad(name,p,length,enemy){
  return '<strong>'+esc(name)+'</strong><span>'+glyph('people')+length+'</span>'+
    (p?.hp!=null?'<span>'+glyph('heart')+p.hp+'</span>':'')+
    (!enemy&&p.ready?'<small>준비 완료</small>':'');
}
function markup(){
  return '<section class="tc-sheet"><div class="tc-view">'+
    '<div class="tc-team tc-away"></div>'+field()+'<div class="tc-team tc-home"></div>'+
    '<div class="tc-detail"></div></div><div class="tc-config">'+
    '<button type="button" class="tc-tip"></button>'+
    '<div class="tc-heading"><h3>전술 선택</h3><small>전투 시작 후 '+TACTIC_SECONDS+'초간 적용</small></div>'+
    '<div class="tc-actions">'+Object.entries(plans).map(card).join('')+'</div>'+
    '<div class="tc-heading"><h3 class="tc-lane-name">공격 구역</h3><small>내 시점 · 시작 위치 기준</small></div>'+
    '<div class="tc-lanes">'+lanes.map((n,i)=>'<button type="button" data-lane="'+i+'">'+n+'<small></small></button>').join('')+'</div>'+
    '<div class="tc-notes"><b></b><p></p><div></div></div>'+
    '<div class="tc-footer"><div class="tc-status" role="status"></div>'+
    '<div class="tc-confirm"><button type="button" data-reset>기본 전투</button><button type="button" data-apply class="gold">전술 적용</button></div></div>'+
    '</div></section>';
}

export function strategy(session){
  return {title:'전술 설정',width:'wide',body:markup(),mount(el){
    const root=el.querySelector('.tc-sheet'),q=sel=>root.querySelector(sel),all=sel=>[...root.querySelectorAll(sel)];
    const clock=document.createElement('div');
    clock.className='tc-time';
    el.querySelector('.mhead h2')?.after(clock);
    const controls=new AbortController(),signal=controls.signal;
    const listen=(ev,fn)=>root.addEventListener(ev,fn,{signal});
    let plan,lane,chosen,own=[],foes=[],advice,signature,waiting=false,stamp=0;
    let status,locked,inspected,editable,aim,dive,guard;
    const inspect=u=>{
      const local=u?.at;
      if(inspected===local&&q('.tc-detail').innerHTML)return;
      inspected=local;
      q('.tc-detail').innerHTML=detail(u);
      all('[data-at]').forEach(b=>b.classList.toggle('tc-inspect',Number(b.dataset.at)===local));
    };
    function refresh(){
      const now=session.view??session.match;
      if(!now||now.phase!=='prep')return;
      const {self,enemy,name}=matchup(session);
      const key=JSON.stringify([name,self.board,self.perks,self.hp,self.tactic,self.ready,enemy?.board,enemy?.perks,enemy?.hp,enemy?.tactic]);
      if(waiting&&Date.now()-stamp>2500)waiting=false;
      if(key===signature&&status===waiting)return;
      signature=key;status=waiting;
      own=units(self,false);foes=units(enemy,true);
      chosen=self.tactic;
      advice=recommend(own,foes);
      dive=ambushNotice(self,enemy);
      guard=formationShieldPct(self,enemy);
      if(!plan){({plan,lane}=chosen||advice)}
      if(waiting&&(chosen?.plan===waiting.plan&&chosen?.lane===waiting.lane||waiting.clear&&!chosen))waiting=status=false;
      locked=self.ready||!self.hp;
      q('.tc-away').innerHTML=squad(enemy?.bot&&enemy.tactic?name+' · '+enemyOrder(enemy.tactic):name,enemy,foes.length,true);
      q('.tc-home').innerHTML=squad('우리 팀',self,own.length,false);
      const tokens=foes.concat(own).map(piece).join('');
      if(q('.tc-pieces')._markup!==tokens){
        q('.tc-pieces').innerHTML=tokens;
        q('.tc-pieces')._markup=tokens;
      }
      q('.tc-tip').innerHTML=glyph('wand')+'<span><b>추천 · '+label(advice)+'</b><small>'+esc(advice.reason)+'</small></span>'+glyph('back');
      paint();
    }
    function paint(){
      const cover=plan==='cover',team=cover?own:foes,allies=own.filter(melee);
      aim=mark(team,lane,plan);
      const run=plan==='flank'?planFlank(own,foes,lane):null;
      const squad=plan==='flank'?(run?[run.runner]:[]):cover?allies.filter(u=>u!==aim):own;
      const problem=!own.length?'출전할 선생님이 없어요.':!aim?(cover?'호위할 아군이':'노릴 적이')+' 없는 구역입니다.':
        !squad.length?(cover?'호위할 다른 근접 선생님이 필요해요.':!allies.some(u=>u.data.role==='돌격')?
          '근접 딜러가 필요해요.':!aim.depth?'이 구역에는 앞줄만 있어요.':'침투할 길이 막혀 있어요.'):'';
      editable=!locked&&!waiting;
      const same=chosen?.plan===plan&&chosen?.lane===lane;
      root.classList.toggle('tc-cover',cover);
      q('.tc-lane-name').textContent=cover?'아군 호위 구역':'적 공격 구역';
      all('[data-sector]').forEach(t=>t.classList.toggle('tc-hit',Number(t.dataset.sector)===lane&&t.dataset.side===(cover?'us':'them')));
      all('[data-at]').forEach(b=>b.classList.toggle('tc-mark',!!aim&&Number(b.dataset.at)===aim.at));
      all('[data-plan]').forEach(b=>b.setAttribute('aria-pressed',String(plan===b.dataset.plan)));
      all('[data-lane]').forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(lane===i));
        b.querySelector('small').textContent=team.filter(u=>u.lane===i).length+'명';
      });
      q('.tc-path').innerHTML=route(plan,squad,aim,run);
      q('.tc-notes b').textContent=problem||(run?run.runner.data.name+' → '+aim.data.name:(cover?'호위 대상':'우선 목표')+' · '+aim.data.name);
      q('.tc-notes b').classList.toggle('tc-alert',!!problem);
      q('.tc-notes p').textContent=plans[plan].effect;
      if(guard)q('.tc-notes p').textContent+=' 양 팀 모두 첫 3초간 최대 체력의 '+guard+'% 보호막.';
      if(dive)q('.tc-notes p').textContent+=' '+dive;
      q('.tc-notes div').textContent=problem?'대상이 없거나 길이 막히면 기본 전투로 전환합니다.':
        session.match.pve&&plan==='focus'?'첫 목표를 쓰러뜨리면 같은 구역의 다른 몬스터를 노립니다.':plans[plan].risk;
      q('.tc-status').textContent=waiting?'전술을 보내는 중…':locked?'준비 완료 · 변경하려면 먼저 준비를 취소하세요.':'현재 · '+label(chosen);
      q('[data-reset]').disabled=!editable||!chosen;
      const apply=q('[data-apply]');
      apply.textContent=locked?'닫기':waiting?'적용 중…':same?'적용 완료 · 닫기':label({plan,lane})+' 적용';
      apply.disabled=!!waiting||(!same&&!locked&&!!problem);
      q('.tc-tip').disabled=!editable||!own.length||!foes.length;
      inspected=-1;inspect(aim||team[0]||own[0]);
    }
    function submit(clear){
      waiting=clear?{clear:true}:{plan,lane};stamp=Date.now();
      session.command(clear?{type:'tactic',plan:null}:{type:'tactic',plan,lane});
      refresh();
    }
    listen('click',e=>{
      const b=e.target.closest('button,[data-sector]');
      if(!b||b.disabled)return;
      if(b.dataset.at!=null){inspect([...foes,...own].find(u=>u.at===Number(b.dataset.at)));return}
      if(b.hasAttribute('data-apply')&&(locked||chosen?.plan===plan&&chosen?.lane===lane)){
        el.querySelector('[data-do=close]')?.click();return;
      }
      if(b.dataset.plan)plan=b.dataset.plan;
      else if(b.dataset.lane!=null)lane=Number(b.dataset.lane);
      else if(b.dataset.sector!=null)lane=Number(b.dataset.sector);
      else if(b.classList.contains('tc-tip'))({plan,lane}=advice);
      else if(editable&&b.hasAttribute('data-apply'))return submit(false);
      else if(editable&&b.hasAttribute('data-reset'))return submit(true);
      else return;
      paint();
    });
    function look(e){
      const b=e.target.closest('[data-at]');
      if(b)inspect([...foes,...own].find(u=>u.at===+b.dataset.at));
    }
    listen('pointerover',look);listen('focusin',look);
    function tick(){
      refresh();
      const t=Math.max(0,Math.ceil(session.total-session.elapsed()));
      clock.classList.toggle('tc-alert',t<=5);
      const s=session.match.round+'라운드 · 준비 '+t+'초';
      if(clock.textContent!==s)clock.textContent=s;
    }
    tick();
    const timer=setInterval(tick,200);
    return ()=>{clearInterval(timer);controls.abort();clock.remove()};
  }};
}
