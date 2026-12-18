// Authoritative match clock and lobby. Only player commands cross the network
// during preparation. Battles send formations and seeds, never frame streams.
import {Room} from './net.js';
import {saveGuest,forgetGuest} from './guest-backup.js';
import {saveHost,restoreHost,clearHost,releaseHost,suspendHost} from './host-backup.js';
import {fight,fusionFor} from './battle.js';
import {MAX_PLAYERS,create,action,payForRoll,actionTarget,startBattle,finishBattle,endMatch,nextRound,fastForward,advanceCarousel} from './game.js';
import {canCollect,pickDeadline} from './orbit.js';

const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const returnCode=()=>String(random()%100000000).padStart(8,'0');
const clock=()=>performance.now()/1000;
const seats=Array.from({length:MAX_PLAYERS},(_,i)=>i);
// Only apply a reroll's cost locally. The shared pool, random draw and
// every card identity stay on the host until the matching receipt arrives.
const immediate=new Set(['buy','move','sell','xp','lock','roll','equip','unequip','tactic']);
function predictInput(g,me,cmd){
  const p=g.players[me];
  if(cmd.type!=='roll')return action(g,me,cmd);
  if(!p.hp||p.rank||p.ready||cmd.expected!==actionTarget(p,cmd))return '상점 상태를 확인해 주세요.';
  return payForRoll(p);
}
const freeSeat=(members,seat)=>seats.includes(seat)&&!members.some(m=>m.seat===seat);
// Use the exact same projection to decide who needs an update and to
// construct the public rows. A private shop purchase can also cause a merge.
function publicRow(p){
  const {name,hp,level,perks,board,rank,streak,ready,bot,last,wins,pick,incomeBuff,lesson}=p;
  return {name,hp,level,perks,board,rank,streak,ready,bot,last,wins,pick,incomeBuff,lesson};
}
// A brief reconnect can straddle a click. Retain only a choice that is
// still open on the host. Never replay purchases, rolls or toggles.
function available(g,me,cmd){
  const p=g?.players[me];
  if(!cmd||!p?.hp||p.rank)return false;
  if(cmd.type==='pick')return Number.isInteger(cmd.i)&&canCollect(g,me)&&g.draft.goal<0&&g.carousel[cmd.i]?.takenBy===-1;
  if(g.phase!=='prep')return false;
  if(cmd.type==='income')return p.incomeChoices.includes(cmd.id);
  if(cmd.type==='reward')return p.rewardChoices?.includes(cmd.id);
  if(cmd.type==='perk')return p.choices.includes(cmd.id);
  return false;
}
export function clean(raw){
  return Array.from(String(raw??'').normalize('NFC').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 _-]/gu,'').trim()).slice(0,8).join('');
}
export class Session {
  constructor(mode,change,notify){
    this.mode=mode;this.change=change;this.notify=notify;
    // Only students own slots. The host never has a player or draft index.
    this.members=[];this.me=mode==='solo'?0:-1;this.match=null;this.rate=1;this.roundTime=50;this.fill=true;
    this.code='';this.detail='';this.status='';this.epoch=0;this.paused=false;
    this.shopPending=new Map();
    this.inputs=new Map();
    this.nextReceipt=0;
    if(mode==='host')this.timeline=random();
    this.tick=setInterval(()=>this.advance(),120);
  }
  connect(name,code='',seconds=50,seat=null,ticket=null,pin=''){
    this.requestedSeat=seats.includes(seat)?seat:null;
    this.code=code||String(1000+random()%9000);
    this.roundTime=seconds;
    const host=this.mode==='host';
    this.room=new Room({
      onStatus:(kind,detail)=>{
        this.status=kind;this.detail=detail;
        if(host&&kind==='online'){
          if(this.hostResume&&restoreHost(this))return;
          saveHost(this);
        }
        if(kind==='error'){
          if(host){
            clearInterval(this.backup);
            if(this.room.failure==='network')releaseHost(this);else clearHost(this);
          }else if(['missing','closed','expired'].includes(this.room.failure)){
            forgetGuest(this.lastSaved||ticket);
          }
        }
        // Keep the code-entry retry controls for a failed first join. Once
        // seated, leave an expired room just as we do during a match.
        if(kind==='error'&&(this.match||this.me>=0))this.change('leave',detail);
        else if(!this.match)this.change('lobby');
        else if(kind==='disconnected'||kind==='slow')this.notify(detail,false);
      },
      onOpen:key=>{
        if(host)return;
        this.rejoining=!!this.match;
        this.room.send(key,{op:'join',compact:1,sparse:1,name,seat:this.members[this.me]?.seat??this.requestedSeat,
          pin:!this.members[this.me]&&pin?pin:undefined});
      },
      onClose:key=>{
        if(!host||this.closed)return;
        const idx=this.members.findIndex(m=>m.key===key);
        if(idx<0)return;
        if(!this.match)this.members.splice(idx,1);
        else {
          this.members[idx].active=false;
          this.match.players[idx].bot=true;
          this.notify(this.members[idx].name+' 연결 끊김 · AI가 대신합니다.');
        }
        this.sync();
      },
      onData:(key,data)=>{
        if(!data||typeof data!=='object'||this.closed)return;
        if(host)this.incoming(key,data);
        else if(key==='host')this.receive(data);
      }
    });
    this.room.phase=()=>this.match?.phase;
    if(host){
      this.room.batch=run=>this.batch(run);
      this.room.hostResume=this.hostResume;
      this.room.onSuspend=()=>{
        clearInterval(this.backup);clearInterval(this.tick);suspendHost(this);
      };
      this.room.host(this.code);
      this.backup=setInterval(()=>saveHost(this),3000);
    }else{
      Object.assign(this.room,{name,ticket,freshSeat:!!pin});
      this.room.awaitingInput=()=>this.inputs.size>0;
      this.room.join(this.code);
    }
  }
  sit(seat){
    if(this.mode!=='guest'||this.match||this.closed||!seats.includes(seat))return;
    if(this.me<0){
      this.requestedSeat=seat;
      // onOpen uses requestedSeat if the link isn't ready yet. A queued
      // join can already be in flight before we receive the first state.
      this.room?.send('host',{op:'sit',seat});
      return;
    }
    if(this.members[this.me]?.seat===seat)return;
    if(!freeSeat(this.members,seat))return this.notify('이미 다른 학생이 앉은 자리입니다.');
    if(this.room.send('host',{op:'sit',seat}))return true;
    this.notify('방장과 연결되면 다시 자리를 골라 주세요.');
  }
  incoming(key,data){
    let idx=this.members.findIndex(m=>m.key===key);
    const reject=msg=>this.room.send(key,{op:'reject',msg});
    if(data.op==='join'){
      // A new device must prove possession of the student's private recovery
      // number. Never take a live student's seat using a nickname alone.
      if(idx<0&&data.pin){
        const name=clean(data.name);
        const target=this.members.findIndex(m=>m.name===name);
        if(target<0||typeof data.pin!=='string'||!/^\d{8}$/.test(data.pin))return reject('방 코드, 별명, 개인 복귀 번호를 확인해 주세요.');
        const m=this.members[target];
        if(m.active)return reject('기존 연결이 아직 열려 있습니다. 이전 탭을 닫고 약 20초 뒤 다시 시도해 주세요.');
        if(m.retryAt>Date.now())return reject('복귀 번호를 다시 확인하고 잠시 후 시도해 주세요.');
        if(!m.pin||m.pin!==data.pin){
          m.retryAt=Date.now()+2000;
          return reject('방 코드, 별명, 개인 복귀 번호를 확인해 주세요.');
        }
        m.key=key;m.pin=returnCode();idx=target;
      }
      if(idx<0){
        if(this.match)return reject('진행 중인 경기입니다. 기존 학생은 재접속에서 원래 자리로 돌아가세요.');
        const seat=freeSeat(this.members,data.seat)?data.seat:seats.find(i=>freeSeat(this.members,i));
        if(seat===undefined)return reject('방이 가득 찼어요. 한 방에 16명까지 참가할 수 있습니다.');
        const name=clean(data.name);if(!name)return reject('한글, 영문, 숫자로 별명을 정해 주세요.');
        if(this.members.some(m=>m.name===name))return reject('이미 사용 중인 별명입니다. 다른 별명을 써 주세요.');
        this.members.push({key,name,active:true,seat,pin:returnCode()});
      }else{
        const returning=!this.members[idx].active;
        this.members[idx].active=true;
        if(this.match){
          const p=this.match.players[idx];
          p.bot=false;
          if(returning&&this.match.phase==='prep')p.ready=false;
          if(returning)this.notify(p.name+' 님이 다시 연결됐습니다.',false);
        }
      }
      this.sync();return;
    }
    if(idx<0||!this.members[idx].active)return;
    if(data.op==='sit'&&!this.match){
      // Commit the move atomically. A second claimant keeps the old seat.
      if(!seats.includes(data.seat)||this.members[idx].seat===data.seat)return;
      if(!freeSeat(this.members,data.seat)){
        this.room.send(key,{op:'error',msg:'다른 학생이 먼저 앉았어요. 빈자리를 다시 골라 주세요.'});
        return;
      }
      this.members[idx].seat=data.seat;
      this.sync();return;
    }
    if(data.op==='act'){
      const receipt=Number.isSafeInteger(data.receipt)?data.receipt:undefined;
      if(!this.match||data.round!==this.match.round||data.epoch!==this.epoch||data.phase!==this.match.phase){
        if(receipt&&data.cmd?.type!=='pick')this.room.send(key,{op:'error',msg:'준비 시간이 끝나 요청을 처리하지 못했어요.',receipt});
        return;
      }
      // An acknowledgement may be lost after we accepted a pick. Reply
      // with the current private view, without starting a second route.
      const g=this.match,slot=data.cmd?.i;
      if(g.phase==='carousel'&&data.cmd?.type==='pick'&&Number.isInteger(slot)&&slot>=0&&
          (g.players[idx].pick===slot||canCollect(g,idx)&&g.draft.goal===slot)){
        this.publish({all:false,effects:new Map([[idx,null]])});
        return;
      }
      const error=this.perform(idx,data.cmd,receipt);
      if(error)this.room.send(key,{op:'error',msg:error,receipt});
    }
  }
  // Apply commands in mailbox order. Only the final, per-seat view needs
  // serialization and a local checkpoint. Preserve each private receipt.
  batch(run){
    if(this.match&&this.match.phase!=='prep')return run();
    this.collecting={all:false,effects:new Map()};
    try{return run()}finally{this.flush()}
  }
  flush(){
    const batch=this.collecting;
    this.collecting=null;
    if(batch&&(batch.all||batch.effects.size))this.publish(batch);
  }
  // Never mutate the host snapshot. Delta frames may reuse the same row.
  get view(){return this.projection||this.match}
  copyView(g){
    const players=g.players.slice();
    players[this.me]=structuredClone(players[this.me]);
    return {...g,players};
  }
  rebase(){
    this.projection=null;
    for(const {cmd} of this.inputs.values()){
      if(!cmd)continue;
      this.projection??=this.copyView(this.match);
      // A rejected earlier purchase can invalidate a dependent move.
      // action checks its original targets. Replay locally, never resend.
      predictInput(this.projection,this.me,cmd);
    }
  }
  clearInputs(receipt){
    let dirty=false,shop=false;
    for(const [id,order] of this.inputs){
      if(receipt!==undefined&&receipt!==id)continue;
      clearTimeout(order.timer);
      this.inputs.delete(id);
      if(order.slot!==undefined){
        this.shopPending.delete(order.slot);
        shop=true;
      }
      dirty=true;
    }
    if(shop&&!this.closed)this.onShopPending?.();
    return dirty;
  }
  rollback(receipt){
    if(!this.clearInputs(receipt))return false;
    this.rebase();
    this.change('state');
    return true;
  }
  receive(d){
    if(d.op==='reject'||d.op==='closed'){
      const msg=String(d.msg||'방장이 방을 닫았습니다.').slice(0,90);
      if(d.op==='closed')forgetGuest(this.lastSaved);
      this.rejection=d.op==='reject';
      this.change('leave',msg);return;
    }
    if(d.op==='error'){
      if(this.pendingChoice?.cmd.type==='pick'&&d.receipt===this.pendingChoice.receipt){
        clearTimeout(this.pickTimer);
        this.pendingChoice=null;
      }
      if(!this.match)this.change('lobby');
      // Older hosts omit receipt IDs even for a failed shop action.
      if(d.receipt!==undefined||!this.hasReceipts)this.rollback(d.receipt);
      this.notify(String(d.msg).slice(0,90));return
    }
    if(d.op!=='state'||!Array.isArray(d.members)||!d.members[d.me])return;
    // Delayed updates must not rewind playback or the preparation timer.
    // A restored host starts a fresh clock from the saved checkpoint.
    const first=!this.match;
    const sameClock=!first&&d.g&&this.me===d.me&&this.timeline===d.timeline&&this.epoch===d.epoch&&
      this.match.round===d.g.round&&this.match.phase===d.g.phase;
    const elapsed=Math.max(sameClock?this.elapsed():0,d.elapsed||0);
    this.timeline=d.timeline;
    this.requestedSeat=null;
    this.members=d.members;this.me=d.me;this.match=d.g;this.roundTime=d.roundTime;this.fill=d.fill;
    this.pin=d.pin;
    saveGuest(this);
    this.epoch=d.epoch;this.rate=d.rate;this.total=d.total;this.anchor=clock()-elapsed/this.rateForPhase();
    const pending=this.pendingChoice,returning=this.rejoining;
    this.rejoining=false;
    let fx=d.fx;
    const shown=new Set();
    if(!sameClock||returning){
      this.hasReceipts=d.receipts===1;
      if(this.clearInputs()&&returning)this.notify('재접속했어요. 배치와 보유 골드를 확인해 주세요.',false);
    }else if(this.inputs.size){
      for(const event of [...(fx?.earlier||[]),fx]){
        if(event?.receipt!==undefined){
          this.hasReceipts=true;
          if(this.inputs.get(event.receipt)?.cmd)shown.add(event.receipt);
          this.clearInputs(event.receipt);
        }else if(event?.key==='roll'&&!this.hasReceipts)this.clearInputs();
      }
      // Also reconcile against a full snapshot after a missed receipt.
      for(const [slot,order] of this.shopPending){
        if(slot!=='roll'&&d.g.players[d.me].shop[slot]!==order.unit)this.clearInputs(order.receipt);
      }
    }
    this.rebase();
    if(pending){
      const same=pending.epoch===d.epoch&&pending.round===d.g?.round&&pending.phase===d.g?.phase;
      if(!same||!available(d.g,d.me,pending.cmd)){
        clearTimeout(this.pickTimer);
        this.pendingChoice=null;
        // The host may resume from an accepted choice before its reply
        // is flushed, even if the student's own connection stayed open.
        if(same&&!fx&&pending.phase==='prep')fx={key:pending.cmd.type};
      }
    }
    this.change(!d.g?'lobby':first?'start':'state',fx,shown);
    if(returning&&this.pendingChoice)this.room.send('host',this.pendingChoice);
  }
  sync(fx,privateOnly=false){
    const batch=this.collecting||{all:false,effects:new Map()};
    if(!privateOnly)batch.all=true;
    if(fx){
      const prev=batch.effects.get(fx.i);
      if(prev){
        const {earlier=[],...last}=prev;
        fx={...fx,earlier:[...earlier,last]};
      }
      batch.effects.set(fx.i,fx);
    }
    if(!this.collecting)this.publish(batch);
  }
  publish({all,effects}){
    if(this.room&&this.mode==='host'){
      const members=this.members.map(({name,active,seat})=>({name,active,seat}));
      const packet={op:'state',receipts:1,members,epoch:this.epoch,timeline:this.timeline,rate:this.rate,total:this.total,elapsed:this.elapsed(),
        roundTime:this.roundTime,fill:this.fill};
      this.members.forEach((m,i)=>{
        if(!m.active||!all&&!effects.has(i))return;
        let g=null;
        if(this.match){
          const {players,round,phase,winner,pve,pairs,carousel,draft,startHp}=this.match;
          const combat=phase==='battle'||phase==='result'||phase==='end';
          g={round,phase,winner,pve,startHp,endReason:this.match.endReason,quickRound:this.match.quickRound,pairs:combat?pairs:pairs.map(({a,b,ghost})=>({a,b,ghost})),carousel,draft,players:players.map((p,j)=>{
            const pub=publicRow(p);
            // Only permanent bots show their plan early. A disconnected
            // student keeps their private order while AI covers the seat.
            if(i===j||combat||(phase==='prep'&&p.bot&&j>=members.length))pub.tactic=p.tactic;
            if(i===j)Object.assign(pub,{choices:p.choices,rewardChoices:p.rewardChoices,shop:p.shop,locked:p.locked,gold:p.gold,xp:p.xp,bench:p.bench,
              income:p.income,locks:p.locks,items:p.items,incomeChoices:p.incomeChoices,freeRolls:p.freeRolls});
            return pub;
          })};
        }
        this.room.send(m.key,{...packet,me:i,pin:m.pin,g,fx:effects.get(i)||null});
      });
    }
    if(this.mode==='host')saveHost(this);
    this.change(this.match?'state':'lobby',effects.get(this.me)||null);
  }
  start(){
    if(this.mode==='guest')return;
    // A failed rematch must leave the old seats intact for reconnects.
    const active=this.members.filter(m=>m.active);
    if(this.mode==='host'){
      if(!active.length)return this.notify('학생이 한 명 이상 참가해야 시작할 수 있어요.');
      if(!this.fill&&active.length<2)return this.notify('학생이 두 명 이상 필요해요. 혼자라면 빈자리에 AI를 추가해 주세요.');
      // Lobby seats may have gaps. Match indices are dense and stay fixed
      // for the entire game, even if a student temporarily disconnects.
      this.members=active.sort((a,b)=>a.seat-b.seat);
    }else this.members=[{key:'self',name:'나',active:true,seat:0}];
    this.epoch++;
    this.match=create(this.members.map(m=>m.name),random(),this.fill,true,this.match?.players[0]?.lesson);
    if(this.mode==='host')this.match.pickGrace=.8;
    this.setClock(this.match.draft.until);
    this.sync();
  }
  setClock(total){this.total=total;this.anchor=clock();this.paused=false;}
  rateForPhase(){return this.match?.phase==='battle'?this.rate:1}
  elapsed(){return this.paused?this.saved:Math.max(0,clock()-(this.anchor??clock()))*this.rateForPhase()}
  pause(enable){
    if(this.mode!=='solo'||enable===this.paused)return;
    if(enable)this.saved=this.elapsed();else this.anchor=clock()-this.saved/this.rateForPhase();
    this.paused=enable;
  }
  faster(){
    if(this.mode!=='solo')return;
    const t=this.elapsed();this.rate=this.rate===1.5?3:this.rate===3?1:1.5;
    this.anchor=clock()-t/this.rateForPhase();this.change('state');
  }
  prep(fx){
    if(this.match.phase==='carousel'){
      this.setClock(this.match.draft.until);this.sync(fx);return;
    }
    const p=this.match.players.find(p=>(p.choices.length||p.incomeChoices.length)&&p.hp>0);
    this.setClock(this.roundTime+(p?10:0)+(this.match.players.some(u=>u.rewardChoices?.length&&u.hp>0)?5:0));this.sync(fx);
  }
  // A successful send only queues the request. Retry the same target
  // until a host snapshot locks it, we lose the turn or time runs out.
  sendPick(packet,attempt=0){
    const sent=this.room.send('host',packet);
    if(this.pendingChoice!==packet||attempt>=7)return;
    const delay=attempt?1500:sent?850:300;
    const remaining=this.match.draft.until-this.elapsed();
    this.pickTimer=setTimeout(()=>{
      if(this.closed||this.pendingChoice!==packet||!available(this.match,this.me,packet.cmd)||
          this.elapsed()>=this.match.draft.until)return;
      this.sendPick(packet,attempt+1);
    },Math.max(150,Math.min(delay,remaining*750)));
  }
  command(cmd){
    if(this.mode==='host'||!this.match||this.paused)return;
    if(this.mode==='guest'){
      if(this.pendingChoice?.cmd.type==='pick'&&(cmd.type==='pick'||cmd.type==='walk'))return;
      const online=this.room.relay&&this.match.phase==='prep';
      if(online&&this.elapsed()>=this.total)return this.notify('준비 시간이 끝났어요. 전투를 시작합니다.',false);
      const shop=online&&['buy','roll'].includes(cmd.type);
      const predict=online&&this.hasReceipts&&immediate.has(cmd.type);
      const slot=cmd.type==='roll'?'roll':cmd.i;
      if(online&&cmd.type==='lock'&&this.shopPending.has('roll'))return this.notify('상점이 갱신된 뒤 잠글 수 있어요.',false);
      if(shop){
        if(this.shopPending.has(slot))return;
        if(this.shopPending.has('roll'))return this.notify('새 카드가 도착하면 골라 주세요.',false);
      }
      if(this.match.phase==='prep'){
        let p=this.view.players[this.me];
        // A reroll after rapid purchases expects the purchased slots to
        // be empty. Refuse the reroll if any of those purchases failed.
        if(shop&&slot==='roll'&&this.shopPending.size)
          p={...p,shop:p.shop.map((unit,i)=>this.shopPending.has(i)?null:unit)};
        const expected=actionTarget(p,cmd);
        if(expected!==undefined)cmd={...cmd,expected};
      }
      const packet={op:'act',round:this.match.round,phase:this.match.phase,epoch:this.epoch,cmd};
      let next;
      if(predict){
        next=this.copyView(this.view);
        const error=predictInput(next,this.me,cmd);
        if(error)return this.notify(error);
      }
      if(shop||predict){
        const receipt=packet.receipt=++this.nextReceipt;
        const timer=setTimeout(()=>{
          if(this.rollback(receipt))this.notify('응답이 늦어요. 배치와 보유 골드를 확인해 주세요.',false);
        },11000);
        const order={receipt,timer,cmd:predict?cmd:null};
        this.inputs.set(receipt,order);
        if(shop){
          order.slot=slot;
          order.unit=this.match.players[this.me].shop[slot];
          this.shopPending.set(slot,order);
        }
      }
      if(available(this.match,this.me,cmd)){
        this.pendingChoice=packet;
        if(cmd.type==='pick'){
          packet.receipt=++this.nextReceipt;
          return this.sendPick(packet);
        }
      }
      if(!this.room.send('host',packet)&&this.pendingChoice!==packet){
        if(packet.receipt)this.clearInputs(packet.receipt);
        this.notify('방장에게 다시 연결하고 있습니다.');
      }else if(this.inputs.has(packet.receipt)){
        if(next){
          this.projection=next;
          this.change('preview',cmd.type);
        }else if(shop)this.onShopPending?.();
      }
    }else {
      const e=this.perform(0,cmd);if(e)this.notify(e);
    }
  }
  // Close local input at zero. The host allows one final relay trip for
  // orders already on the way. Advancing and accepting use the same cutoff.
  deadline(){
    const grace=this.mode==='host'&&this.room?.relay&&this.match.phase==='prep'?1:0;
    return this.total+grace;
  }
  perform(i,cmd,receipt){
    const g=this.match,p=g.players[i];
    const opening=g.phase==='carousel',at=this.elapsed();
    const deadline=opening&&cmd?.type==='pick'?pickDeadline(g):this.deadline();
    if(!['prep','carousel'].includes(g.phase)||at>=deadline)return '선택 시간이 끝났습니다.';
    const slot=Number.isInteger(cmd?.i)?cmd.i:null;
    const id=cmd?.type==='buy'&&slot!=null?p.shop[slot]:null;
    const count=s=>p.board.concat(p.bench).filter(u=>u&&u.id===id&&u.star===s).length;
    let up=id!=null&&count(1)===2?(count(2)===2?3:2):0;
    // Only acknowledge a real merge on the authoritative board, never a client-supplied result.
    const target=cmd?.type==='equip'&&Number.isInteger(cmd.to)?(cmd.to<28?p.board[cmd.to]:p.bench[cmd.to-28]):null;
    const fusion=target&&slot!=null&&fusionFor(target,p.items[slot]);
    const before=!opening&&this.mode==='host'&&p?JSON.stringify(publicRow(p)):null;
    const err=action(g,i,cmd,at);
    if(err)return err;
    const fx={i,key:up?'star'+up:cmd.type,id,up,slot};
    if(receipt!==undefined)fx.receipt=receipt;
    if(fusion){fx.fused=fusion.result.id;fx.wearer=target.id}
    if(opening)return this.sync();
    this.sync(fx,before!==null&&before===JSON.stringify(publicRow(p)));
    if(cmd.type==='ready'&&g.players.every(q=>q.ready||q.bot||!q.hp))this.begin();
  }
  begin(){
    const g=this.match;
    if(g.phase!=='prep')return;
    this.flush();
    const pairs=startBattle(g);
    // The host can switch to any pairing. Eliminated players see the first.
    const watching=g.players.some(p=>!p.bot&&p.hp<=0);
    let length=1;
    for(const pair of pairs){
      const {a,b,ghost,seed}=pair;
      if(this.mode!=='host'&&g.players[a].bot&&(b<0||ghost||g.players[b].bot)&&!(watching&&pair===pairs[0]))continue;
      const r=fight(g.players[a],b<0?{monster:g.round}:g.players[b],seed,false);
      length=Math.max(length,r.duration);
    }
    this.setClock(length+.15);this.sync();
  }
  // These are local host methods only. Neither the lobby protocol nor a
  // player command can finish a round. Bind confirmation to a specific round.
  conclude(kind,epoch,round){
    const g=this.match;
    if(this.mode!=='host'||this.closed||!g||g.phase==='end'||
       this.epoch!==epoch||g.round!==round)return false;
    if(kind==='match'){
      if(!endMatch(g,'host'))return false;
      this.setClock(0);this.sync();return true;
    }
    if(kind!=='round')return false;
    if(g.phase==='result'){nextRound(g);this.prep();return true}
    if(g.phase==='carousel')advanceCarousel(g,1e5);
    if(g.phase==='prep')startBattle(g);
    if(g.phase!=='battle')return false;
    g.quickRound=g.round;
    this.settleRound();
    return true;
  }
  settleRound(){
    const g=this.match;
    if(g.phase!=='battle')return;
    finishBattle(g);
    // A temporary loss of every student's connection is not an elimination.
    if(!this.members.some((m,i)=>g.players[i].hp>0))fastForward(g);
    this.setClock(2.7);this.sync();
  }
  advance(){
    const g=this.match;
    if(this.closed||this.mode==='guest'||this.paused||!g||g.phase==='end')return;
    if(g.phase==='carousel'){
      if(advanceCarousel(g,this.elapsed())){
        if(g.phase==='prep')this.prep();
        else {this.total=g.draft.until;this.sync()}
      }
      return;
    }
    if(this.elapsed()<this.deadline())return;
    if(g.phase==='prep')this.begin();
    else if(g.phase==='battle')this.settleRound();
    else if(g.phase==='result'){nextRound(g);this.prep()}
  }
  destroy(){
    this.closed=true;clearInterval(this.tick);clearInterval(this.backup);clearTimeout(this.pickTimer);
    this.clearInputs();
    this.projection=null;
    if(this.mode==='host'){
      if(this.room?.failure==='network'||this.hostResume)releaseHost(this);else clearHost(this);
    }
    if(this.mode==='host')this.room?.broadcast({op:'closed'});
    this.room?.destroy();
  }
}
