import {T,MONSTERS,TACTIC_SECONDS} from './battle.js';
import {monster} from './arena.js';
import {icon} from './icons.js';
import {enemyOrder} from './tactics.js';

const gearHits={sweep:'회전 타격',split:'추가 사격',echoHit:'메아리',discharge:'방전'};
const names=['왼쪽','중앙','오른쪽'],plans={focus:'집중 공격',flank:'후방 침투',charge:'돌격',cover:'호위'};
const tactic=t=>t?names[t.lane]+' '+plans[t.plan]:'기본 전투';
const info=u=>u.id<0?MONSTERS[u.id]:T[u.id];
const stat=(side,title)=>'<div class="rr-side r'+side+'"><span>'+title+'</span><strong></strong><small></small><div><i></i></div><em></em></div>';
const count=n=>n.toLocaleString('ko-KR');
const write=(el,txt)=>{if(el.textContent!==txt)el.textContent=txt};

// Keep board order throughout a round so simultaneous hits do not shuffle portraits.
function roster(host,team,units,rows){
  host._markup=null;
  host.innerHTML='<div class="rr-roster r'+team+'"><div class="rr-head"><strong>'+icon('people')+
    (team?'상대':'아군')+'</strong><span>'+icon('sword')+' 누적 피해</span></div>'+
    '<div class="rr-list" style="--n:'+(units.length||1)+'"></div></div>';
  host.scrollTop=0;
  const list=host.querySelector('.rr-list');
  if(!units.length)list.textContent='출전한 유닛이 없어요.';
  for(const u of units){
    const item=document.createElement('div'),d=info(u);
    item.className='rr-unit';
    const portrait=u.id<0?'<canvas width="112" height="112"></canvas>':
      '<img src="art/t'+String(1+u.id).padStart(2,'0')+'.webp" alt=""><span>'+'★'.repeat(u.star)+'</span>';
    item.innerHTML='<div class="rr-icon" style="background:'+d.dark+'">'+portrait+'</div>'+
      '<div class="rr-unitdata"><div><b>'+d.name+'</b><strong></strong></div>'+
      '<div><div class="rr-gauge"><i></i></div><small></small></div></div>';
    if(u.id<0){
      const c=item.querySelector('canvas').getContext('2d');
      c.translate(56,102);c.lineJoin='round';c.lineCap='round';monster(c,d.key,0);
    }
    list.append(item);
    rows[u.uid]={item,hp:item.querySelector('small'),bar:item.querySelector('i'),damage:item.querySelector('strong')};
  }
}
function refreshRow(row,u,v){
  if(row.previous===v.hp&&row.total===v.damage)return;
  if(row.previous!==v.hp){
    row.item.classList.toggle('lost',!v.hp);
    row.bar.style.width=(100*v.hp/u.maxHp)+'%';
    write(row.hp,v.hp?count(v.hp):'퇴장');
    row.previous=v.hp;
  }
  row.total=v.damage;
  write(row.damage,count(v.damage));
  row.item.title=info(u).name+(u.id<0?'':' '+u.star+'성')+' · 체력 '+count(v.hp)+' / '+count(u.maxHp)+' · 누적 피해 '+count(v.damage);
}

export class Report{
  constructor(el){this.el=el}
  clear(){
    this.el.hidden=true;this.el.replaceChildren();this.replay=null;
    document.getElementById('game').classList.remove('in-fight');
    for(const panel of this.panels||[]){
      if(panel.firstElementChild?.classList.contains('rr-roster')){
        panel.replaceChildren();panel._markup=null;
      }
    }
    this.rows=[];this.panels=null;
  }
  start(replay,side,ours,foe){
    this.replay=replay;this.us=side;this.units=replay.frames[0].units;
    this.totals=this.units.map(u=>({hp:u.hp,damage:0}));
    this.clock=-1;this.index=0;this.events=[];this.count=-1;this.blocks=0;
    document.getElementById('game').classList.add('in-fight');
    this.el.hidden=false;
    this.el.innerHTML=stat(0,'아군')+'<div class="rr-live"><div><b></b><button data-do="damage" hidden>전투 분석</button></div><ol></ol></div>'+stat(1,'상대');
    this.groups=[...this.el.querySelectorAll('.rr-side')];
    this.groups[0].querySelector('strong').textContent=tactic(ours.tactic);
    this.groups[1].querySelector('strong').textContent=foe?enemyOrder(foe.tactic):'몬스터';
    this.rows=[];
    this.panels=['left','right'].map(id=>document.getElementById(id));
    this.teams=[side,1-side].map(i=>this.units.filter(u=>u.side===i));
    this.panels.forEach((panel,i)=>roster(panel,i,this.teams[i],this.rows));
    this.update(0);
  }
  update(t,end=false){
    if(!this.replay||!end&&t-this.clock<.04)return;
    this.clock=t;
    const events=this.replay.events;
    const log=(e,txt,n,css='')=>{
      const us=this.units[e.from].side===this.us;
      this.events.unshift('<li><span class="'+(us?'ours':'theirs')+'">'+info(this.units[e.from]).name+'</span><span>'+txt+'</span><strong class="'+css+'">'+n+'</strong></li>');
      this.events.length=Math.min(3,this.events.length);
    };
    while(this.index<events.length&&events[this.index].t<=t+.00001){
      const e=events[this.index++],a=this.totals[e.from],b=this.totals[e.to];
      const target=info(this.units[e.to]).name;
      if(e.hpAfter!=null)b.hp=e.hpAfter;
      if(e.type==='hit'){
        const dealt=Math.max(0,e.hpBefore-e.hpAfter);a.damage+=dealt;
        if(e.covered!=null)this.blocks++;
        const kind=e.kind==='ambush'?T[e.id].openingSkill:gearHits[e.kind]||(e.covered!=null?'호위':e.skill?info(this.units[e.from]).skill:e.crit?'치명타':'평타');
        log(e,kind+' → '+target,dealt?'−'+count(dealt):'막음',e.skill||e.crit?'keyhit':'');
      }else if(e.type==='death'){
        b.hp=0;log(e,target+' 격파','퇴장','keyhit');
      }else if(e.type==='heal'||e.type==='shield'){
        if(e.t>0)log(e,(e.type==='heal'?'회복':'보호막')+' → '+target,'+'+count(e.value),'ours');
      }else if(e.type==='mana')log(e,'마나 → '+target,'+'+e.value,'ours');
      else if(e.type==='haste'&&e.id===0)log(e,'공속 → '+target,'+'+e.value+'%','ours');
      else if(e.type==='haste'&&e.id===2&&e.from===e.to)log(e,(this.units[e.from].side===this.us?'아군':'상대')+' 전체 공격 속도','+'+e.value+'%','ours');
      else if(e.type==='stun')log(e,'기절 → '+target,e.duration+'초','keyhit');
    }
    const msg=end?'전투 결과':t<TACTIC_SECONDS?'전술 적용 '+Math.ceil(TACTIC_SECONDS-t)+'초':'자유 전투';
    write(this.el.querySelector('.rr-live b'),msg+(this.blocks?' · 호위 '+this.blocks+'회':''));
    if(end)this.el.querySelector('[data-do=damage]').hidden=false;
    if(this.count===this.index)return;
    this.groups.forEach((group,i)=>{
      let hp=0,max=0,alive=0,leader=null,best=0;
      for(const u of this.teams[i]){
        const v=this.totals[u.uid];
        refreshRow(this.rows[u.uid],u,v);
        hp+=v.hp;max+=u.maxHp;if(v.hp>0)alive++;
        if(v.damage>best){best=v.damage;leader=u}
      }
      write(group.querySelector('small'),alive+'명 생존 · '+count(hp)+' HP');
      group.querySelector('i').style.width=(100*hp/(max||1))+'%';
      write(group.querySelector('em'),leader?info(leader).name+'  ·  피해 '+count(best):'피해 0');
    });
    this.el.querySelector('ol').innerHTML=this.events.join('');
    this.count=this.index;
  }
}
