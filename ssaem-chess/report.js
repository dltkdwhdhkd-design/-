import {T,MONSTERS,TACTIC_SECONDS} from './battle.js';
const names=['왼쪽','중앙','오른쪽'],plans={focus:'집중 공격',flank:'후방 침투',charge:'돌격',cover:'호위'};
const tactic=t=>t?names[t.lane]+' '+plans[t.plan]:'기본 전투';
const info=u=>u.id<0?MONSTERS[u.id]:T[u.id];
const stat=(side,title)=>'<div class="rr-side r'+side+'"><span>'+title+'</span><strong></strong><small></small><div><i></i></div><em></em></div>';
export class Report{
  constructor(el,duel){this.el=el;this.duel=duel}
  clear(){
    this.el.hidden=true;this.el.replaceChildren();this.replay=null;
    document.getElementById('game').classList.remove('in-fight');
  }
  start(replay,side,ours,foe,cut){
    this.replay=replay;this.us=side;this.units=replay.frames[0].units;
    this.totals=this.units.map(u=>({hp:u.hp,shield:u.shield||0,hits:0,damage:0,healing:0,taken:0}));
    this.clock=-1;this.index=0;this.events=[];this.count=0;this.blocks=0;
    document.getElementById('game').classList.add('in-fight');
    this.el.hidden=false;
    this.el.innerHTML=stat(0,'아군')+'<div class="rr-live"><div><b></b><button data-do="cinema"></button></div><ol></ol></div>'+stat(1,'상대');
    this.toggle();this.groups=[...this.el.querySelectorAll('.rr-side')];
    this.groups[0].querySelector('strong').textContent=tactic(ours.tactic);
    this.groups[1].querySelector('strong').textContent=foe?tactic(foe.tactic):'몬스터';
    this.update(0);
  }
  toggle(){
    const b=this.el.querySelector('[data-do=cinema]');if(!b)return;
    b.textContent='전투 확대 '+(this.duel.enabled?'켜짐':'꺼짐');
    b.setAttribute('aria-pressed',String(this.duel.enabled));
  }
  update(t,end=false){
    if(!this.replay||!end&&t-this.clock<.055)return;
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
        const dealt=Math.max(0,e.hpBefore-e.hpAfter);a.damage+=dealt;b.taken+=dealt;a.hits++;
        if(e.covered!=null)this.blocks++;
        const kind=e.covered!=null?'호위':e.skill?info(this.units[e.from]).skill:e.crit?'치명타':'공격';
        log(e,kind+' → '+target,dealt?'−'+dealt:'막음',e.skill?'keyhit':'');
      }else if(e.type==='death'){
        b.hp=0;log(e,target+' 격파','퇴장','keyhit');
      }else if(e.type==='heal'||e.type==='shield'){
        a.healing+=e.value;
        if(e.t>0)log(e,(e.type==='heal'?'회복':'보호막')+' → '+target,'+'+e.value,'ours');
      }else if(e.type==='haste'&&e.from===e.to)log(e,'아군 전체 공격 속도','+40%','ours');
      else if(e.type==='stun')log(e,'기절 → '+target,'1.5초','keyhit');
    }
    this.groups.forEach((group,i)=>{
      let hp=0,max=0,count=0,leader=null,best=0;
      this.units.forEach((u,j)=>{
        if(i!==(u.side===this.us?0:1))return;
        const v=this.totals[j];hp+=v.hp;max+=u.maxHp;if(v.hp>0)count++;
        if(v.damage>best){best=v.damage;leader=u}
      });
      group.querySelector('small').textContent=count+'명 생존 · '+hp+' HP';
      group.querySelector('i').style.width=(100*hp/(max||1))+'%';
      group.querySelector('em').textContent=leader?info(leader).name+'  ·  피해 '+best:'피해 0';
    });
    if(end){
      const b=this.el.querySelector('[data-do=cinema]');
      if(b){b.dataset.do='damage';b.textContent='피해 분석';b.removeAttribute('aria-pressed')}
    }
    const msg=end?'전투 결과':t<TACTIC_SECONDS?'전술 적용 '+Math.ceil(TACTIC_SECONDS-t)+'초':'자유 전투';
    this.el.querySelector('.rr-live b').textContent=msg+(this.blocks?' · 호위 '+this.blocks+'회':'');
    if(this.count!==this.index){this.el.querySelector('ol').innerHTML=this.events.join('');this.count=this.index}
  }
}
