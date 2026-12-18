// Classroom rooms use one HTTPS mailbox per student. A new tab has a fresh
// connection nonce even when it reclaims an existing seat after a refresh.
const endpoint='https://ssaem-chess-rooms.kittien.chatgpt.site/api/room';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const time=()=>performance.now();
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
const bytes=new TextEncoder();
const BATCH=24; // Write limit and minimum size of a full reply on older relays.

// A tab's monotonic clock has its own origin. The fastest arrival samples
// in the two directions include opposite clock offsets. Their mean estimates
// one-way transit, without wall-clock sync or an extra ping per player.
function observe(link,stamp){
  const now=Math.round(time()),gap=now-stamp,prev=link.sample;
  if(!prev||now-prev.at>90000||gap<prev.gap)link.sample={at:now,gap};
  return gap;
}
function prepAge(link,stamp,up,timeline){
  if(!link||!Number.isSafeInteger(stamp)||!Number.isSafeInteger(up))return 0;
  if(link.timeline!==timeline){
    link.timeline=timeline;link.sample=null;
  }
  const down=observe(link,stamp);
  // Add the waiting time for THIS delivery over the fastest sample.
  const fastest=link.sample.gap;
  const ms=(fastest+up)/2+down-fastest;
  return Math.min(1500,Math.max(0,ms))/1000;
}
// Diff only the already-redacted state of a single seat and tab. Lobby,
// reconnect, phase, membership and clock changes get a fresh snapshot.
// Build this chain at dispatch, AFTER superseded queue entries are removed.
// A failed HTTP request retries the very same flight with the same IDs.
function compact(link,body,uid,size){
  const prev=link.frame;
  link.frame=null;
  if(!['prep','carousel'].includes(body.g?.phase)||size>61000)return body;
  const {g,elapsed,fx,...header}=body;
  // A new carousel deadline is not a new match. Old clients still require
  // a complete frame whenever this header changes.
  if(link.sparse)delete header.total;
  const {players,draft,carousel,...phase}=g;
  const key=JSON.stringify([header,phase,players.length]);
  const rows=players.map(p=>JSON.stringify(p));
  const frame=link.frame={key,rows,uid,count:0};
  if(link.sparse){
    frame.players=players;
    frame.prizes=JSON.stringify(carousel);
  }
  if(prev?.key===key&&prev.count<40){
    const changes=[];
    rows.forEach((row,i)=>{
      if(row===prev.rows[i])return;
      if(!link.sparse){changes.push([i,players[i]]);return}
      const old=prev.players[i],next=players[i],fields={};
      for(const key of Object.keys(next)){
        if(old[key]===next[key]||JSON.stringify(old[key])===JSON.stringify(next[key]))continue;
        fields[key]=next[key];
      }
      const removed=Object.keys(old).filter(k=>!(k in next));
      // Send only the touched squares. A busy class can move sixteen
      // pieces at once, and every scout still needs the resulting boards.
      let squares;
      if(fields.board&&old.board?.length===next.board.length){
        const edits=[];
        next.board.forEach((unit,j)=>{
          if(JSON.stringify(unit)!==JSON.stringify(old.board[j]))edits.push([j,unit]);
        });
        if(JSON.stringify(edits).length<JSON.stringify(next.board).length){
          squares=edits;delete fields.board;
        }
      }
      changes.push(squares?[i,fields,removed,squares]:removed.length?[i,fields,removed]:[i,fields]);
    });
    const patch={op:'delta',base:prev.uid,rev:uid,changes,elapsed,fx,draft,carousel};
    if(link.sparse){
      patch.sparse=1;patch.total=body.total;
      if(prev.prizes===frame.prizes)delete patch.carousel;
    }
    if(bytes.encode(JSON.stringify(patch)).length+40<size){
      frame.count=prev.count+1;
      return patch;
    }
  }
  return {...body,rev:uid};
}
export class Relay {
  constructor(room){
    this.room=room;
    this.host=room.hosting;
    this.id=this.host?'host':room.seat;
    this.key=this.host?token():this.id;
    this.tab=room.tab;
    this.links=new Map();
    this.after=0;this.out=[];this.flight=[];this.failures=0;
    this.good=this.pulse=this.started=time();
    this.lastReply=Date.now();
    if(this.host&&room.hostResume){
      const d=room.hostResume;
      this.rid=d.rid;this.key=d.key;this.after=d.after;
      this.links=new Map(d.links.map(([id,tab,version])=>[id,{tab,last:time(),compact:version===1||version===2,sparse:version===2}]));
    }
    this.wake=()=>{if(!globalThis.document?.hidden)this.schedule(0)};
    globalThis.addEventListener('online',this.wake);
    globalThis.document?.addEventListener('visibilitychange',this.wake);
    this.pump();
  }
  schedule(delay){
    if(this.busy||this.done)return;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>this.pump(),delay);
  }
  send(to,body){
    if(this.done||!this.rid||!this.links.has(to))return false;
    // A delayed HTTP write already retries with the same UID. Only
    // enqueue a new delivery once that write has left the relay queue.
    if(!this.host&&body?.cmd?.type==='pick'&&body.receipt){
      const queued=m=>m.data[1]?.cmd?.type==='pick'&&m.data[1].receipt===body.receipt;
      if(this.flight.some(queued)||this.out.some(queued))return true;
    }
    const link=this.links.get(to),tab=this.host?link.tab:this.tab;
    // Copy now, before another action mutates the match. Superseded public
    // snapshots need not queue up behind a slow mobile connection.
    const envelope=[tab,body];
    if(this.host&&link.sparse&&body?.op==='state'&&link.sample){
      envelope.push(Math.round(time()),link.sample.gap);
    }else if(!this.host&&(body?.sparse===1||this.confirmed)){
      envelope.push(Math.round(time()));
    }
    const payload=JSON.stringify(envelope);
    if(this.host&&body?.op==='reject')this.links.get(to).rejected=true;
    const data=JSON.parse(payload);
    const size=bytes.encode(payload).length;
    if(size>(this.host?61440:3072))return false;
    if(this.host&&body?.op==='state'){
      let i=this.out.length-1;
      while(i>=0&&(this.out[i].to!==to||this.out[i].data[1]?.op!=='state'))i--;
      if(i>=0){
        const prev=this.out[i].data[1];
        if(!prev.fx&&prev.epoch===body.epoch&&prev.g?.round===body.g?.round&&prev.g?.phase===body.g?.phase)this.out.splice(i,1);
      }
    }
    this.out.push({to,data,uid:token(),size});
    if(this.host&&body?.op==='state')this.idleRead?.();
    if(!this.host&&body?.op==='act'){
      // Pre-empt a read, never a write. The next sync reads from the
      // unchanged cursor AND submits the action in the same request.
      this.interactiveUntil=time()+1500;
      // New shop cards and committed routes both need a host reply.
      if(body.cmd?.type==='roll'||body.cmd?.type==='pick')this.fastReads=2;
      this.idleRead?.();
    }
    this.schedule(0);
    return true;
  }
  ready(){
    this.room._status('online',this.host?'온라인 · 다른 와이파이와 모바일 데이터에서도 참가할 수 있습니다.':'온라인 · 방장과 연결됐습니다.');
  }
  read({seq,from,data}){
    if(seq<=this.after||this.done)return;
    this.after=seq;
    if(!Array.isArray(data)||!valid(data[0]))return;
    let [tab,body]=data;
    let link=this.links.get(from);
    if(this.host){
      if(!valid(from))return;
      if(body?.op==='join'){
        if(!link&&this.links.size>=32){
          const idle=[...this.links].find(([,l])=>l.rejected);
          if(!idle)return;
          this.links.delete(idle[0]);
        }
        this.links.set(from,link={tab,compact:body.compact===1,sparse:body.sparse===1});
        this.room.onOpen(from);
      }
      if(link?.tab!==tab)return;
      link.last=time();
      if(link.sparse&&Number.isSafeInteger(data[2]))observe(link,data[2]);
      if(body===false){
        this.links.delete(from);this.room.onClose(from);return;
      }
    }else{
      if(from!=='host'||tab!==this.tab)return;
      if(body?.op==='delta'){
        const base=this.snapshot;
        if(!base||base.rev!==body.base){
          // A dropped mailbox entry must never yield a partially updated
          // board. Re-register once and let the normal join retry take over.
          if(this.confirmed){
            this.snapshot=null;this.confirmed=false;
            this.started=this.pulse=time();this.room.onOpen('host');
          }
          return;
        }
        const players=base.g.players.slice();
        for(const [i,row,removed,squares] of body.changes){
          if(!body.sparse){players[i]=row;continue}
          const next=players[i]={...players[i],...row};
          if(removed)for(const k of removed)delete next[k];
          if(squares){
            next.board=next.board.slice();
            for(const [j,unit] of squares)next.board[j]=unit;
          }
        }
        const {rev,elapsed,fx,draft,total=base.total}=body;
        const carousel=body.sparse&&!('carousel' in body)?base.g.carousel:body.carousel;
        body={...base,rev,elapsed,fx,total,g:{...base.g,players,draft,carousel}};
      }
      if(body?.op==='state'){
        const age=prepAge(link,data[2],data[3],body.timeline);
        if(body.g?.phase==='prep'&&age)body={...body,elapsed:body.elapsed+age};
        this.snapshot=body.rev?body:null;
        this.confirmed=true;this.ready();
      }
    }
    if(body&&typeof body==='object')this.room.onData(from,body);
    // A purchase reply can arrive while a later move or reroll still
    // needs a response. Keep the existing short poll window until then.
    if(!this.host&&body?.op==='state'&&(body.fx||body.g?.draft?.goal>=0)&&!this.room.awaitingInput?.()){
      this.interactiveUntil=0;this.fastReads=0;
    }
  }
  async post(op,msgs=[],closing=false){
    const {id,key,rid,after}=this;
    const payload=JSON.stringify({op,id,key,rid,code:this.room.code,after,msgs});
    const ctrl=new AbortController();
    const idle=op==='sync'&&!msgs.length&&!closing;
    if(idle)this.idleRead=()=>{this.interrupted=true;ctrl.abort()};
    // Don't hold the whole action queue behind one stuck request. Allow
    // the full timeout on retries, slow links, and large phase snapshots.
    const start=time();
    const quick=op==='sync'&&!closing&&!this.failures&&this.rtt&&payload.length<32000;
    const timeout=quick?Math.min(5000,Math.max(2000,this.rtt*5)):5000;
    const timer=setTimeout(()=>ctrl.abort(),timeout);
    try{
      const res=await fetch(endpoint,{method:'POST',body:payload,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal,keepalive:closing});
      if(!res.ok)throw Error('HTTP');
      const result=await res.json();
      if(typeof result.ok!=='boolean'||result.error==='busy')throw Error('unavailable');
      const elapsed=time()-start;
      this.rtt=this.rtt?this.rtt*.75+elapsed*.25:elapsed;
      return result;
    }finally{
      if(idle)this.idleRead=null;
      clearTimeout(timer);
    }
  }
  fail(message,reason='network'){
    this.room.failure=reason;
    this.room._status('error',message);
    this.room.destroy();
  }
  async pump(){
    if(this.done||this.busy)return;
    this.busy=true;
    const phase=this.room.phase?.();
    let delay=this.host?(phase==='prep'||phase==='carousel'?40:155):phase==='battle'?500:215;
    // A suspended tab may still reach the relay while the teacher has
    // already evicted its heartbeat. Re-register even after a clean HTTP
    // response. Old purchases/seat moves must not replay in a later round.
    let gap=Math.max(time()-this.good,Date.now()-this.lastReply);
    // One 5 s timeout is shorter than a seat's lifetime. Retry its exact
    // UIDs before considering a new tab, keeping any queued clicks as well.
    if(!this.host&&this.rid&&!this.reopen&&gap>12000){
      this.confirmed=false;this.snapshot=null;this.started=time();
      this.out=[];this.flight=[];this.tab=token();
      this.links.clear();
      this.room._status('disconnected','이전 자리로 다시 연결하고 있습니다.');
      this.reopen=true;
    }
    const op=this.reopen?'join':this.rid?'sync':this.host?'host':'join';
    try{
      if(op==='sync'){
        if(!this.host&&time()-this.pulse>4000){
          this.pulse=time();
          if(!this.confirmed)this.room.onOpen('host');
          else this.send('host',null);
        }
        if(!this.flight.length){
          let size=0;
          while(this.out.length&&this.flight.length<BATCH&&size+this.out[0].size+64<480000){
            const {to,data,uid,size:n}=this.out.shift();
            const link=this.links.get(to);
            if(this.host&&link?.compact&&link.tab===data[0]&&data[1]?.op==='state'){
              data[1]=compact(link,data[1],uid,n);
              size+=bytes.encode(JSON.stringify(data)).length;
            }else size+=n;
            this.flight.push({to,data,uid});
          }
        }
      }
      let reply;
      this.interrupted=false;
      try{reply=await this.post(op,this.flight)}
      catch{
        if(this.done)return;
        if(this.interrupted){delay=0;return}
        const lost=time()-this.good;
        if(lost>(this.rid?45000:16000))return this.fail('중계 서버와 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 입장해 주세요.');
        // A single slow HTTP request doesn't mean a seat was lost.
        // Preserve the pending writes and distinguish retry from rejoin.
        this.failures++;
        if(lost>2400&&(this.failures>1||lost>=5000)&&!this.reopen)
          this.room._status(this.rid?'slow':'retry','중계 서버 응답이 늦어 다시 시도하고 있어요.');
        const wait=this.failures===1&&op==='sync'?80:Math.min(1900,350*2**(this.failures-1));
        delay=wait+Math.random()*100;
        return;
      }
      if(this.done){
        if(this.host&&op==='host'&&reply.ok){this.rid=reply.rid;this.post('close',[],true).catch(()=>{})}
        return;
      }
      if(!reply.ok){
        if(reply.error==='occupied')return this.room._occupied();
        if(reply.error==='missing')return this.fail('열린 방이 없습니다. 화면에 표시된 방 코드 네 자리를 확인해 주세요.','missing');
        if(reply.error==='closed')return this.fail(this.host?'방이 만료됐습니다. 새 방을 열어 주세요.':'방장이 방을 닫았거나 방이 만료됐습니다.','closed');
        return this.fail('방에 연결하지 못했습니다. 다시 입장해 주세요.');
      }
      if(op==='join'&&(this.rid||this.room.ticket?.rid)&&reply.rid!==(this.rid||this.room.ticket?.rid)){
        return this.fail('이전 방은 종료됐습니다. 새로 참가하려면 방 코드를 입력하세요.','expired');
      }
      const slept=!this.host&&op==='sync'&&Math.max(time()-this.good,Date.now()-this.lastReply)>12000;
      this.failures=0;this.flight=[];
      if(slept){delay=0;return}
      this.good=time();this.lastReply=Date.now();this.reopen=false;
      if(op!=='sync'){
        this.rid=reply.rid;this.after=reply.cursor||0;
        if(!this.host)this.links.set('host',{tab:this.tab,last:time()});
      }
      if(this.host||this.confirmed)this.ready();
      if(this.done)return;
      const readAll=()=>{for(const msg of reply.msgs)this.read(msg)};
      if(this.host&&this.room.batch&&reply.msgs.length>1)this.room.batch(readAll);
      else readAll();
      if(this.done)return;
      // After a background tab wakes, heartbeats for later seats may still
      // be queued behind the first batch. Drain it before expiring links.
      const more=reply.msgs.length>=BATCH;
      if(this.host&&!more){
        for(const [id,l] of this.links){
          if(time()-l.last>19000){
            this.links.delete(id);this.room.onClose(id);
          }
        }
      }else if(op==='join'){
        this.started=this.pulse=time();this.room.onOpen('host');
      }
      if(!this.host&&!this.confirmed&&time()-this.started>26000)return this.fail('방장의 응답이 없습니다. 방을 열어 두었는지 확인해 주세요.');
      // A click interrupts an idle read immediately. Stagger background
      // reads across the class and keep the current and next pickers hot.
      if(!this.host&&this.confirmed){
        const g=this.snapshot?.g,d=g?.draft;
        if(g?.phase==='prep')delay=this.room.awaitingInput?.()?85:480+Math.random()*140;
        if(g?.phase==='carousel'&&d){
          const ahead=d.order.indexOf(this.snapshot.me)-d.turn;
          delay=ahead===0||ahead===1?130:450+Math.random()*120;
        }
      }
      if(!this.host&&time()<this.interactiveUntil){
        delay=65;
        if(this.fastReads>0&&!this.out.length&&!more){
          delay=this.fastReads===2?0:20;
          this.fastReads--;
        }
      }
      delay=this.out.length||more?0:delay;
    }finally{
      this.busy=false;this.schedule(delay);
    }
  }
  close(suspended=false){
    if(this.done)return;
    this.done=true;clearTimeout(this.timer);
    globalThis.removeEventListener('online',this.wake);
    globalThis.document?.removeEventListener('visibilitychange',this.wake);
    if(suspended||!this.rid)return;
    const goodbye=this.host?[]:[{uid:token(),to:'host',data:[this.tab,false]}];
    this.post(this.host?'close':'sync',goodbye,true).catch(()=>{});
  }
}
