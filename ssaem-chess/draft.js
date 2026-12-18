import {T,recipeFor,partnerFor,equipment,lessonFor} from './battle.js';
import {icon} from './icons.js';
import {itemById} from './game.js';
import {mascot,colors} from './mascot.js';
import {runner,seat,ring,owner,canCollect,CAROUSEL_TIME} from './orbit.js';
const $=id=>document.getElementById(id);
const url=(id,body=false)=>'art/t'+String(id+1).padStart(2,'0')+(body?'_s1':'')+'.webp';
const seal=o=>'<i class="seal" style="--c:'+o.color+'">'+icon(o.icon)+'</i>';
const place=(el,{x,y})=>{el.style.left=x*100+'%';el.style.top=y*100+'%'};
const steps={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
export function mountWheel(session,sound,light=false){
  const wheel=$('wheel'),start=session.match,me=session.me,order=start.draft.order;
  const lesson=lessonFor(start.players[0].lesson);
  const mine=order.indexOf(me),markers=new Map(),rows=new Map(),keys=new Set();
  const count=start.carousel.length,crowded=count>9;
  // Snapshot our personal gear before the pick, so the preview cannot count the prize itself.
  const p=start.players[me],owned=new Set(p?[...p.items,...p.board.concat(p.bench).flatMap(equipment)]:[]);
  const matches=id=>mine>=0&&owned.has(partnerFor(id)?.id);
  const recipeHint=id=>partnerFor(id)?(matches(id)?'보유 중인 ':'')+partnerFor(id).name+' + '+itemById(id).name+' → '+recipeFor(id).name:'';
  wheel.classList.toggle('crowded',crowded);
  if(crowded){
    // Size the round hit areas to the chord between neighbouring slots. This
    // keeps taps unambiguous at every angle, even on a 17-teacher ring.
    const a=ring(0,0,count),b=ring(1,0,count);
    wheel.style.setProperty('--pair-size',Math.min(17.6,96*Math.hypot(a.x-b.x,a.y-b.y))+'%');
    wheel.style.setProperty('--queue-rows',Math.ceil(order.length/2));
  }
  let preview=-1,raf,lastMove=-1,prevOwner=-1,prevPick=-1,prevPending=-1;
  wheel.innerHTML='<div id="orbit">'+
    '<div class="lane"></div><div class="post"><small>'+start.round+'라운드 · 회전초밥</small><b id="ontap"></b><strong id="wheeltime"></strong><i><i id="turnclock"></i></i><small id="turncount"></small></div>'+
    start.carousel.map(({id,item},i)=>{
      const t=T[id],o=itemById(item);
      return '<button data-do="pair" data-id="'+i+'" class="'+(matches(item)?'pair-ready':'')+'" style="--c:'+t.color+';--d:'+t.dark+'" aria-label="'+t.name+' · '+t.shortRole+' · '+o.name+' · '+o.desc+' · '+recipeHint(item)+'">'+
        '<span class="drafthero"><img src="'+url(id,!crowded)+'" alt="">'+seal(o)+'</span><b>'+(matches(item)?'↑ ':'')+t.name+'</b></button>';
    }).join('')+'</div><section id="draftpanel"><div class="drafttitle"><h3>영입 순서</h3><em>'+(start.round===1?'첫 순서는 무작위':'남은 체력이 낮은 순')+'</em></div>'+
    (lesson&&start.round===1?'<div class="today"><b>'+icon('book')+'오늘의 수업 · '+lesson.name+'</b>'+lesson.desc+'</div>':'')+
    '<div id="queue" role="list" aria-label="영입 순서"></div><div id="picklist" role="group" aria-label="선생님 선택" hidden></div>'+
    '<div id="drafttip" role="status"></div><div id="pairinfo"></div></section>';
  const orbit=$('orbit'),tokens=Array.from(orbit.querySelectorAll('button')),queue=$('queue');
  // Keep up to 17 moving portraits off the layout path. The ring is square
  // and its container units keep positions correct through resizes.
  const translate=light&&globalThis.CSS?.supports('translate','calc(1cqw - 50%) 0');
  function move(el,pos){
    if(!translate)return place(el,pos);
    // Translate independently so a collected token shrinks in place.
    el.style.translate='calc('+pos.x*100+'cqw - 50%) calc('+pos.y*100+'cqw - 50%)';
  }
  if(translate)for(const el of tokens)el.style.left=el.style.top='0';
  order.forEach((i,k)=>{
    const token=document.createElement('div'),row=document.createElement('div'),p=start.players[i];
    token.className='pupil'+(i===me?' myself':'');
    row.className='pupilrow'+(i===me?' myself':'');
    row.setAttribute('role','listitem');
    row.title=(k+1)+'번째 · '+p.name+' · 체력 '+p.hp;
    for(const el of [token,row])el.style.setProperty('--seat',colors[i]);
    token.innerHTML=mascot(i)+'<span>'+(i===me?'나':k+1)+'</span>';
    row.innerHTML='<i>'+(k+1)+'</i>'+mascot(i)+'<span></span><small></small><strong></strong>';
    row.querySelector('span').textContent=p.name;
    row.querySelector('small').textContent=(i===me?'나 · ':'')+'♥ '+p.hp;
    markers.set(i,token);rows.set(i,row);orbit.append(token);queue.append(row);
    if(translate)token.style.left=token.style.top='0';
    move(token,seat(start,i));
  });
  const pending=()=>session.pendingChoice?.cmd.type==='pick'?session.pendingChoice.cmd.i:-1;
  function inspect(i){
    if(i===preview||!tokens[i])return;
    preview=i;
    const {id,item}=start.carousel[i],t=T[id],o=itemById(item);
    $('pairinfo').innerHTML='<img src="'+url(id)+'" alt="" style="background:'+t.dark+'"><div><b>'+t.name+' <small>'+t.subject+' · '+t.shortRole+'</small></b><p>'+seal(o)+' '+(t.recommend.includes(item)?'추천 ':'')+o.name+' · '+o.desc+'</p><small class="draft-recipe'+(matches(item)?' ready':'')+'">'+(matches(item)?'↑ ':'')+recipeHint(item)+'</small></div>';
  }
  const available=()=>canCollect(session.match,me)&&session.match.draft.goal<0&&pending()<0;
  function browse(i){
    if(pending()<0&&(!canCollect(session.match,me)||session.match.draft.goal<0))inspect(i);
  }
  function go(i){
    browse(i);
    if(available()&&session.match.carousel[i].takenBy<0){
      keys.clear();
      session.command({type:'pick',i});
      if(pending()>=0)refresh();
      sound.ui('click');
    }
  }
  // The same slot ID works on the moving ring and in a stationary grid.
  // Use click on the scrollable list so a swipe cannot recruit a teacher.
  const list=$('picklist'),title=wheel.querySelector('.drafttitle');
  const rule=title.querySelector('em').textContent;
  const choices=tokens.map((el,i)=>{
    el.onpointerenter=el.onfocus=()=>browse(i);
    el.onclick=e=>{e.stopPropagation();go(i)};
    const button=document.createElement('button');
    button.dataset.id=i;
    button.setAttribute('aria-label',el.getAttribute('aria-label'));
    button.classList.toggle('pair-ready',el.classList.contains('pair-ready'));
    button.append(el.querySelector('.seal').cloneNode(true),el.querySelector('b').cloneNode(true));
    button.onpointerenter=button.onfocus=()=>browse(i);
    button.onclick=()=>go(i);
    list.append(button);
    return button;
  });
  // A busy device can dispatch a press after the next portrait has moved
  // under the finger. Keep only draw times for our turn, never a second clock.
  const draws=[];
  function positionPairs(t){
    tokens.forEach((el,j)=>{if(!el.disabled)move(el,ring(j,t,count))});
  }
  function pressedPair(e){
    const current=e.target.closest('button[data-do="pair"]');
    const delay=performance.now()-e.timeStamp;
    if(delay<80||delay>2000||!available())return current;
    const last=draws[draws.length-1];
    let j=draws.length-1;
    while(j>=0&&draws[j].at>e.timeStamp)j--;
    if(j<0||draws[j]===last)return current;
    // Hit-test the same portraits, labels and gear as on a normal tap.
    // Restore their positions synchronously before the next paint.
    positionPairs(draws[j].t);
    try{
      return document.elementFromPoint(e.clientX,e.clientY)?.closest('#orbit button[data-do="pair"]:enabled')||current;
    }finally{positionPairs(last.t)}
  }
  orbit.onpointerdown=e=>{
    if(e.button!==0)return;
    const pair=pressedPair(e);
    if(pair){e.stopPropagation();go(Number(pair.dataset.id));return}
    if(!available())return;
    const b=orbit.getBoundingClientRect();
    session.command({type:'walk',x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height});
  };
  function key(e){
    if(!steps[e.code]||e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();
    if(e.type==='keydown'&&available())keys.add(e.code);else keys.delete(e.code);
  }
  const clearKeys=()=>keys.clear();
  window.addEventListener('keydown',key);
  window.addEventListener('keyup',key);
  window.addEventListener('blur',clearKeys);
  // On very short screens keep the active row in view without scrolling the
  // ring away. A change of orientation or a wrapping item description can
  // also change the amount of room available for the queue.
  function followOwner(){
    const active=rows.get(prevOwner);
    if(!active||queue.scrollHeight<=queue.clientHeight)return;
    const y=active.offsetTop-queue.offsetTop;
    if(y<queue.scrollTop||y+active.offsetHeight>queue.scrollTop+queue.clientHeight)
      queue.scrollTop=y-(queue.clientHeight-active.offsetHeight)/2;
  }
  const resize=crowded&&typeof ResizeObserver!=='undefined'?new ResizeObserver(followOwner):null;
  resize?.observe(queue);
  function refresh(){
    const g=session.match,d=g.draft,i=owner(g),us=me===i,done=d.taken>=0;
    const sending=pending(),target=d.goal>=0?d.goal:sending;
    prevPending=sending;
    const choosing=us&&!done&&d.goal<0;
    list.hidden=!choosing;queue.hidden=choosing;
    title.querySelector('h3').textContent=choosing?'선생님 선택':'영입 순서';
    title.querySelector('em').textContent=choosing?'회전판이나 목록에서 선택':rule;
    wheel.dataset.owner=i;
    wheel.classList.toggle('myturn',us&&!done);
    const turnText=us?(d.goal>=0?'영입 중':'내 차례'):g.players[i].name+' 차례';
    $('ontap').textContent=done?(d.converted?'장비와 3골드 획득':d.auto?'자동 영입':'영입 완료'):
      sending>=0?'선택 전송 중':turnText;
    $('turncount').textContent=(d.turn+1)+' / '+order.length+'번째'+(mine>d.turn?' · 나는 '+(mine+1)+'번째':'');
    const changed=i!==prevOwner;
    if(changed){
      draws.length=0;
      if(us)sound.ui('turn');
      clearKeys();prevOwner=i;prevPick=-1;
    }
    for(const j of order){
      const row=rows.get(j),p=g.players[j],marker=markers.get(j);
      for(const el of [marker,row]){
        el.classList.toggle('current',j===i);
        el.classList.toggle('served',p.pick>=0);
      }
      const slot=g.carousel[p.pick];
      row.querySelector('strong').innerHTML=slot?seal(itemById(slot.item))+(slot.converted?'+3골드':T[slot.id].name):j===i?'영입 중':p.bot?'AI':'대기';
    }
    tokens.forEach((el,k)=>{
      const picked=g.carousel[k].takenBy>=0;
      el.classList.toggle('collected',picked);
      el.classList.toggle('goal',k===target&&!done);
      el.disabled=picked;
      choices[k].hidden=picked;
      choices[k].disabled=!choosing||sending>=0;
      choices[k].classList.toggle('goal',k===target);
    });
    if(done&&prevPick!==d.taken){prevPick=d.taken;if(us)sound.ui('pick')}
    const own=g.carousel[g.players[me]?.pick];
    const tip=me<0?'방장 관전 · 참가자들이 순서대로 영입합니다.':mine<0?'생존한 팀의 영입을 관전 중입니다.':own?
      (own.converted||us&&d.converted?'대기석이 가득 차 장비와 3골드를 받았습니다.':T[own.id].name+' · '+itemById(own.item).name+' 영입 완료'):
      sending>=0?T[g.carousel[sending].id].name+' 선택을 방장에게 전송 중입니다.':
      us?(d.goal>=0?T[g.carousel[d.goal].id].name+' 선생님에게 달려가는 중입니다.':'방향키로도 이동할 수 있어요. '+CAROUSEL_TIME+'초 후 자동 영입'):
      (mine-d.turn)+'명 뒤 내 차례입니다. 미리 눌러 장비를 살펴보세요.';
    const ready=choosing&&sending<0?g.carousel.filter(x=>x.takenBy<0&&matches(x.item)):[];
    const advice=ready.length?'↑ '+ready.map(x=>T[x.id].name+' → '+recipeFor(x.item).name).join(' · '):tip;
    if($('drafttip').textContent!==advice)$('drafttip').textContent=advice;
    if((us||me<0)&&target>=0)inspect(target);
    else if(preview<0||g.carousel[preview].takenBy>=0&&g.players[me]?.pick!==preview){
      const best=g.carousel.findIndex(x=>x.takenBy<0&&matches(x.item));
      inspect(best>=0?best:g.carousel.findIndex(x=>x.takenBy<0));
    }
    if(crowded&&changed)followOwner();
  }
  let lastDraw=-Infinity;
  function frame(now=performance.now()){
    const g=session.match;
    if(!g||g.phase!=='carousel'||!wheel.isConnected)return;
    if(prevPending!==pending())refresh();
    const d=g.draft,i=owner(g),t=session.elapsed(),pos=runner(d,t);
    if(!light||now-lastDraw>=32){
      lastDraw=now;
      positionPairs(t);
      if(i===me&&d.goal<0){
        draws.push({at:performance.now(),t});
        if(draws.length>128)draws.shift();
      }
      const m=markers.get(i);
      move(m,pos);m.classList.toggle('running',t<d.arrive);
      const left=Math.max(0,d.until-t),sec=d.taken>=0?'✓':d.goal>=0?'···':Math.ceil(left)+'초';
      if($('wheeltime').textContent!==sec)$('wheeltime').textContent=sec;
      $('turnclock').style.transform='scaleX('+Math.min(1,left/CAROUSEL_TIME)+')';
    }
    if(keys.size&&t-lastMove>=.13&&available()){
      let x=0,y=0;
      for(const code of keys){x+=steps[code][0];y+=steps[code][1]}
      if(x||y){
        const len=.11/Math.hypot(x,y),clamp=x=>Math.max(0,Math.min(1,x));
        session.command({type:'walk',x:clamp(pos.x+x*len),y:clamp(pos.y+y*len)});lastMove=t;
      }
    }
    raf=requestAnimationFrame(frame);
  }
  refresh();frame();
  function unmount(){
    cancelAnimationFrame(raf);
    resize?.disconnect();
    window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',clearKeys);
  }
  unmount.refresh=refresh;
  return unmount;
}
