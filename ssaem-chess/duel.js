import {T,MONSTERS} from './battle.js';
import {reel,expose} from './film.js';
import {monster} from './arena.js';
import {drawStage} from './duel-stage.js';
import {drawDuelFX} from './duel-fx.js';

const clamp=f=>Math.max(0,Math.min(1,f)),ease=f=>1-(1-clamp(f))**3;
const label=id=>(id<0?MONSTERS[id]:T[id]);
const font='"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",sans-serif';
function text(c,msg,x,y,size,color='#fff4d4',align='center',outline=0){
  c.save();c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
  c.font='900 '+size+'px '+font;c.lineJoin='round';
  if(outline){c.lineWidth=outline;c.strokeStyle='#110e23';c.strokeText(msg,x,y)}
  c.fillText(msg,x,y);c.restore();
}
function rect(c,x,y,w,h,r,color){
  if(w<=0)return;
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function teamColor(u,side){return side===u.side?'#6ffbd9':'#ff9484'}
const tex=(p,t)=>reel({key:p.u.uid,id:p.u.id,star:p.u.star,u:p.u,high:p.h,dead:p.dead??-1,
  impact:p.impact??-1,victory:-1,action:p.move,foe:p.foe},t);

// Render the two actors with the same geometry and bone poses as the field.
// Requests are never queued behind a busy GPU. Stale photos are discarded.
class Closeup{
  constructor(){
    this.fallback=new URLSearchParams(location.search).get('render')==='2d';
    this.serial=0;
  }
  begin(){
    if(this.fallback||this.worker||this.local||this.loading)return;
    if(typeof OffscreenCanvas==='undefined'||new URLSearchParams(location.search).get('render')==='main'){
      this.main();return;
    }
    try{
      this.worker=new Worker(new URL('./live-worker.js',import.meta.url),{type:'module'});
      this.worker.onmessage=({data})=>{
        const req=this.busy;this.busy=null;
        if(data.error){this.main();return}
        if(!req||req.serial!==this.serial){data.image.close();return}
        this.image?.close?.();this.image=data.image;this.last={...req,crops:data.crops};
      };
      this.worker.onerror=e=>{e.preventDefault();this.main()};
    }catch{this.main()}
  }
  main(){
    this.worker?.terminate();this.worker=null;this.busy=null;this.loading=true;
    import('./live-render.js').then(({atlas})=>{
      this.surface=document.createElement('canvas');this.local=atlas(this.surface);
    }).catch(()=>this.fail()).finally(()=>{this.loading=false});
  }
  fail(){this.worker?.terminate();this.worker=null;this.busy=null;this.fallback=true;this.clear()}
  clear(){
    this.image?.close?.();this.image=null;this.last=null;this.serial++;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{this.worker?.terminate();this.worker=null;this.busy=null;this.local?.dispose();this.local=this.surface=null},45000);
  }
  submit(key,points,time,size){
    if(!(this.worker||this.local)||this.busy)return;
    if(this.last?.key===key&&Math.abs(time-this.last.time)<.027)return;
    const actors=points.filter(p=>p.u.id>=0).map(p=>({id:p.u.id,star:p.u.star,
      yaw:p.yaw,frame:p.frame,action:p.action,variant:p.variant||0}));
    if(!actors.length)return;
    if(this.local){
      try{
        size=Math.min(544,size);
        const crops=this.local.draw({actors,cols:actors.length,rows:1,size,capacity:6});
        const stage=this.baked??=document.createElement('canvas');
        stage.width=this.surface.width;stage.height=this.surface.height;
        stage.getContext('2d').drawImage(this.surface,0,0);
        this.last={key,time,size,crops};this.image=stage;
      }catch{this.local.dispose();this.local=null;this.fail()}
      return;
    }
    this.busy={serial:this.serial,key,time,size};
    this.worker.postMessage({actors,cols:actors.length,rows:1,size,capacity:6});
  }
  show(c,key,index,point,time,art){
    const {u,x,y,h}=point;
    c.save();c.translate(x,y);c.rotate(point.tilt||0);
    if(u.id<0){
      c.scale(h/100,h/100);monster(c,label(u.id).key,time);
    }else if(this.last?.key===key&&this.last.crops[index]&&Math.abs(this.last.time-time)<.22){
      const {size,crops}=this.last,{left,top,span}=crops[index];
      c.drawImage(this.image,index*size,0,size,size,left*h,-top*h,span*h,span*h);
    }else{
      const tape=tex(point,time+2);
      if(tape)expose(c,{...point,action:point.move},[],tape);
      else{
        const img=art(u.id,u.star);
        if(img.complete&&img.naturalWidth){
          if(point.foe)c.scale(-1,1);
          const w=h*img.naturalWidth/img.naturalHeight;
          c.drawImage(img,-w/2,-h,w,h);
        }
      }
    }
    c.restore();
  }
}

function positions(o,t,narrow){
  const spec=T[o.id],melee=spec.range<=1&&!o.heal&&!o.guard;
  const age=t+o.lead,hit=o.skill?spec.castFrame:spec.hitFrame,n=o.skill?spec.skillFrames:spec.attackFrames;
  const release=melee?0:o.skill?-.31:-.24;
  const f=t<release?clamp((age-.065)/(o.lead+release-.065))*hit:
    hit+(n-hit)*clamp((t-release-(melee?.075:0))/(o.tail-release-.115));
  const dash=ease((t+.38)/.38)*(1-ease((t-.19)/.61));
  const recoil=t>0&&!o.guard&&!o.heal?ease(t/.12)*(1-ease((t-.22)/.57)):0;
  const close=[5,9,10,12].includes(o.id);
  const slide=(melee?(narrow?(close?250:208):(close?455:392)):narrow?21:44)*dash;
  const kick=Math.sin(clamp((t+o.lead)/(o.lead-.31))*Math.PI);
  const start=narrow?213:289,end=narrow?634:944;
  const scale=narrow?.83:1;
  const y=narrow?641:535;
  const leap=o.skill&&o.id===1?Math.sin(Math.PI*clamp((f-5)/20)):0;
  const left={u:o.src,x:start+slide-38*kick,y,h:scale*(395-94*leap),foe:false,
    action:o.skill?'Skill':'Attack',frame:f,variant:o.action.variant,
    yaw:.65+dash*.47-kick*.27,move:{event:o.action,age:f<hit?o.action.delay*f/hit:
      o.action.delay+(o.action.duration-o.action.delay)*(f-hit)/(n-hit)}};
  const down=o.kill&&t>.17,impact=t>=0&&!o.heal&&!o.guard;
  const right={u:o.dst,x:end+recoil*(o.crit||o.kill?76:46)*scale,y:y-24*recoil,
    h:scale*(o.dst.id<0?294:385),foe:true,yaw:-.74-recoil*.35,
    action:down?'Down':impact&&t<.44?'Hit':'Idle',dead:down?(t-.17)*1.29:-1,
    frame:down?(t-.17)*38.7:impact&&t<.44?clamp(t/.44)*8:(t+1)*18,
    tilt:impact?recoil*.13+(down?.24*ease((t-.17)/.46):0):0,impact:impact?t*.61:-1};
  return [left,right];
}
function hud(c,o,t,side,w,h,narrow){
  const s=label(o.id),r=label(o.dst.id),sColor=teamColor(o.src,side),rColor=teamColor(o.dst,side);
  const hh=narrow?156:95,bw=narrow?346:326,margin=narrow?32:48;
  const top=c.createLinearGradient(0,0,0,hh*1.6);
  top.addColorStop(0,'#030c1dff');top.addColorStop(.64,'#061020e0');top.addColorStop(1,'#06132200');
  c.fillStyle=top;c.fillRect(0,0,w,hh*1.6);
  const skill=o.skill?s.skill:o.crit?'치명타':'기본 공격';
  const caption=o.boost?'공격 속도':o.heal?'회복':o.guard?'보호막':o.covered?'대신 방어':o.kill&&t>=0?'격파':o.skill?'스킬':'공격';
  const topY=narrow?47:37;
  text(c,s.name,margin,topY,narrow?41:33,sColor,'left',2);
  text(c,r.name,w-margin,topY,narrow?39:32,rColor,'right',2);
  text(c,'→',w*.5,topY,narrow?43:26,'#ffda84');
  text(c,(side===o.src.side?'아군':'상대')+'   '+'★'.repeat(o.src.star),margin,topY+(narrow?51:39),narrow?28:20,'#ffdf9f','left',2);
  const ratio=o.dst.maxHp;
  const hp=Math.round(o.before+(o.after-o.before)*ease((t-.02)/.27));
  const y=narrow?91:66,barX=w-margin-bw;
  rect(c,barX-2,y-2,bw+4,20,6,'#10172f');rect(c,barX,y,bw,16,5,'#263349');
  rect(c,barX,y,bw*o.before/ratio,16,4,'#ffbe5b');
  rect(c,barX,y,bw*hp/ratio,16,4,rColor);
  text(c,hp+' / '+ratio,w-margin,y+(narrow?40:34),narrow?29:22,'#fff','right',4);
  const lineY=h-(narrow?94:40);
  const bottom=c.createLinearGradient(0,h,0,lineY-88);bottom.addColorStop(0,'#050817');bottom.addColorStop(.6,'#090f22e3');bottom.addColorStop(1,'#05081a00');
  c.fillStyle=bottom;c.fillRect(0,lineY-88,w,h-lineY+88);
  let desc=o.boost?'아군 전체 · 5초':o.covered?label(o.covered.id).name+' 호위':o.heal?'체력 회복':o.guard?'보호막 생성':o.crit?'치명타':o.kill&&t>=0?'격파':s.weapon;
  const bar=narrow?48:37;
  text(c,skill,w/2,lineY-(narrow?12:13),bar,'#ffedbc','center',6);
  text(c,desc,w/2,lineY+(narrow?43:23),narrow?29:19,'#e8f4f2','center',3);
  if(t<0)return;
  const x=w-(narrow?276:446),lift=33*ease(t/.44);
  const damage=o.boost?'+40%':(o.guard||o.heal?'+':'−')+(o.guard?o.e.value:o.amount);
  const color=o.heal?'#66ffbf':o.guard?'#80dfff':o.crit?'#ffd34e':o.kill?'#ffab70':'#fff5dc';
  const size=1+.36*Math.sin(clamp(t/.175)*Math.PI);
  c.save();c.translate(x,(narrow?296:198)-lift);c.scale(size,size);
  text(c,damage,0,0,o.crit?93:77,color,'center',12);
  text(c,o.blocked?'방어 '+o.blocked:caption,0,-65,32,color,'center',7);
  c.restore();
}
export class Duel {
  constructor(el,sound,art){
    this.el=el;this.screen=el.querySelector('canvas');this.c=this.screen.getContext('2d');
    this.sprite=new Closeup();this.art=art;this.sound=sound;
    this.enabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    try{const opt=localStorage.getItem('chess:duel');if(opt!==null)this.enabled=opt==='on'}catch{}
  }
  toggle(){
    this.enabled=!this.enabled;this.el.hidden=true;
    if(this.enabled){clearTimeout(this.sprite.timer);this.sprite.begin()}
    try{localStorage.setItem('chess:duel',this.enabled?'on':'off')}catch{}
  }
  start(cut,side){
    this.cut=cut;this.side=side;this.current=null;
    if(!this.enabled||!cut.shots.length)return;
    clearTimeout(this.sprite.timer);this.sprite.begin();
    for(const o of cut.shots)for(const p of positions(o,-o.lead,false)){
      if(p.u.id>=0){this.art(p.u.id,p.u.star);tex(p,2)}
    }
    this.preload(cut.shots[0]);
  }
  preload(o){
    if(o)this.sprite.submit(o,positions(o,-o.lead,false),-o.lead,this.res());
  }
  res(){return window.innerWidth<760?480:656}
  prepare(p){
    if(!this.enabled||!p?.hp)return;
    const u=p.board.find(Boolean);
    if(!u||this.warming===u.id*4+u.star)return;
    this.warming=u.id*4+u.star;clearTimeout(this.sprite.timer);
    this.sprite.begin();
    this.sprite.submit(null,[{u,yaw:.66,action:'Idle',frame:0}],0,this.res());
  }
  stop(){this.warming=-1;this.el.hidden=true;this.current=null;this.cut=null;this.sprite.clear()}
  seek(h,wall){
    if(!this.enabled||!this.cut)return;
    const o=h.shot,t=h.time;
    if(!o){
      if(this.current){this.el.hidden=true;this.current=null;this.preload(this.cut.shots.find(x=>x.start>wall))}
      return;
    }
    if(this.current!==o){this.current=o;this.phase=0}
    const marks=[[-o.lead,'start'],[o.skill?-.31:-.24,'release'],[0,'impact']];
    while(this.phase<3&&t>=marks[this.phase][0]){
      this.sound.cueDuel(o,marks[this.phase][1]);this.phase++;
    }
    this.el.hidden=false;
    const narrow=this.el.clientWidth/Math.max(1,this.el.clientHeight)<1.14;
    const w=narrow?850:1280,hh=narrow?920:640;
    if(this.screen.width!==w){this.screen.width=w;this.screen.height=hh}
    if(this.drawnAt===wall&&this.previousImage===this.sprite.image&&this.previousTile===this.sprite.last&&this.drawnWidth===w&&this.currentShot===o)return;
    this.drawnAt=wall;this.previousTile=this.sprite.last;this.previousImage=this.sprite.image;this.drawnWidth=w;this.currentShot=o;
    const [a,b]=positions(o,t,narrow),c=this.c;
    this.sprite.submit(o,[a,b],t,this.res());
    const kick=t<0?0:(1-clamp(t/.27))**2*(o.kill||o.crit||o.skill?15:8);
    const zoom=1+.07*ease((t+o.lead)/o.lead)+.055*ease(t/.06)*(1-ease((t-.08)/.25));
    c.fillStyle='#050e1c';c.fillRect(0,0,w,hh);
    c.save();
    c.translate(w/2+kick*Math.sin(t*142),hh/2+kick*Math.cos(t*119)*.57);
    c.scale(zoom,zoom);c.translate(-w/2,-hh/2);
    c.save();if(narrow){c.translate(-215,-3);c.scale(1,1.26)}
    drawStage(c,{...o,time:t});c.restore();
    const pts=[a,b];
    for(let i=0;i<2;i++){
      const p=pts[i];c.save();c.translate(p.x,p.y);c.scale(1,.16);
      const shadow=c.createRadialGradient(0,0,0,0,0,149);shadow.addColorStop(0,'#03041aea');shadow.addColorStop(1,'#03041a00');
      c.fillStyle=shadow;c.fillRect(-150,-150,300,300);c.restore();
      this.sprite.show(c,o,i,p,t,this.art);
      if(i&&t>=0&&t<.108){
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.8*(1-t/.108);
        this.sprite.show(c,o,i,p,t,this.art);c.restore();
      }
    }
    const origin={x:a.x+a.h*.175,y:a.y-a.h*.60};
    const dest={x:b.x,y:b.y-b.h*(b.u.id<0?.48:.55)};
    c.save();drawDuelFX(c,{...o,origin,dest,time:t,scale:narrow?.82:1});c.restore();c.restore();
    hud(c,o,t,this.side,w,hh,narrow);
    const mask=Math.max(0,1-(t+o.lead)/.127,1-(o.tail-t)/.155);
    if(mask){c.fillStyle='#030a18';const h=hh*.5*mask**2;c.fillRect(0,0,w,h);c.fillRect(0,hh-h,w,h)}
  }
}
