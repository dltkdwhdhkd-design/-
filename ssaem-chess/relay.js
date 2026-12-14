// Classroom rooms use one HTTPS mailbox per student. A new tab has a fresh
// connection nonce even when it reclaims an existing seat after a refresh.
const endpoint='https://ssaem-chess-rooms.kittien.chatgpt.site/api/room';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const time=()=>performance.now();
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
const bytes=new TextEncoder();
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
    this.wake=()=>{if(!document.hidden)this.schedule(0)};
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
    const tab=this.host?this.links.get(to).tab:this.tab;
    // Copy now, before another action mutates the match. Superseded public
    // snapshots need not queue up behind a slow mobile connection.
    const data=[tab,structuredClone(body)];
    const size=bytes.encode(JSON.stringify(data)).length;
    if(size>(this.host?61440:3072))return false;
    if(this.host&&body?.op==='state'){
      const i=this.out.findLastIndex(x=>x.to===to&&x.data[1]?.op==='state');
      if(i>=0){
        const prev=this.out[i].data[1];
        if(!prev.fx&&prev.epoch===body.epoch&&prev.g?.round===body.g?.round&&prev.g?.phase===body.g?.phase)this.out.splice(i,1);
      }
    }
    this.out.push({to,data,uid:token(),size});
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
    const [tab,body]=data;
    let link=this.links.get(from);
    if(this.host){
      if(!valid(from))return;
      if(body?.op==='join'){
        if(!link&&this.links.size>=32)return;
        this.links.set(from,link={tab});
        this.room.onOpen(from);
      }
      if(link?.tab!==tab)return;
      link.last=time();
      if(body===false){
        this.links.delete(from);this.room.onClose(from);return;
      }
    }else{
      if(from!=='host'||tab!==this.tab)return;
      if(body?.op==='state')this.confirmed=true;
    }
    if(body&&typeof body==='object')this.room.onData(from,body);
  }
  async post(op,msgs=[],closing=false){
    const {id,key,rid,after}=this;
    const payload=JSON.stringify({op,id,key,rid,code:this.room.code,after,msgs});
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),5000);
    try{
      const res=await fetch(endpoint,{method:'POST',body:payload,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal,keepalive:closing});
      if(!res.ok)throw Error('HTTP');
      const result=await res.json();
      if(typeof result.ok!=='boolean'||result.error==='busy')throw Error('unavailable');
      return result;
    }finally{clearTimeout(timer)}
  }
  fail(message){
    this.room._status('error',message);
    this.room.destroy();
  }
  async pump(){
    if(this.done||this.busy)return;
    this.busy=true;
    let delay=this.host?155:215;
    const op=this.rid?'sync':this.host?'host':'join';
    try{
      if(op==='sync'){
        if(!this.host&&time()-this.pulse>4000){
          this.pulse=time();
          if(!this.confirmed)this.room.onOpen('host');
          else this.send('host',null);
        }
        if(!this.flight.length){
          let size=0;
          while(this.out.length&&this.flight.length<24&&size+this.out[0].size<480000){
            const {to,data,uid,size:n}=this.out.shift();
            this.flight.push({to,data,uid});size+=n;
          }
        }
      }
      let reply;
      try{reply=await this.post(op,this.flight)}
      catch{
        if(this.done)return;
        const lost=time()-this.good;
        if(lost>(this.rid?45000:16000))return this.fail('중계 서버와 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 입장해 주세요.');
        if(lost>2400)this.room._status(this.rid?'disconnected':'retry','온라인 교실에 다시 연결하고 있습니다.');
        delay=Math.min(2000,350*2**this.failures++);
        return;
      }
      if(this.done){
        if(this.host&&op==='host'&&reply.ok){this.rid=reply.rid;this.post('close',[],true).catch(()=>{})}
        return;
      }
      if(!reply.ok){
        if(reply.error==='occupied')return this.room._occupied();
        if(reply.error==='missing')return this.fail('열린 방을 찾지 못했습니다. 방 코드 네 자리를 다시 확인해 주세요.');
        if(reply.error==='closed')return this.fail(this.host?'방이 만료됐습니다. 새 방을 열어 주세요.':'방장이 방을 닫았거나 방이 만료됐습니다.');
        return this.fail('방에 연결하지 못했습니다. 다시 입장해 주세요.');
      }
      const recovering=this.failures&&time()-this.good>3500;
      this.good=time();this.failures=0;this.flight=[];
      if(op!=='sync'){
        this.rid=reply.rid;this.after=reply.cursor||0;
        if(!this.host)this.links.set('host',{tab:this.tab,last:time()});
      }
      this.ready();
      for(const msg of reply.msgs)this.read(msg);
      if(this.done)return;
      if(this.host){
        for(const [id,l] of this.links){
          if(time()-l.last>19000){
            this.links.delete(id);this.room.onClose(id);
          }
        }
      }else if(op==='join'||recovering){
        this.pulse=time();this.room.onOpen('host');
      }
      if(!this.host&&!this.confirmed&&time()-this.started>19000)return this.fail('방장의 응답이 없습니다. 방을 열어 두었는지 확인해 주세요.');
      delay=this.out.length||reply.msgs.length===24?0:delay;
    }finally{
      this.busy=false;this.schedule(delay);
    }
  }
  close(){
    if(this.done)return;
    this.done=true;clearTimeout(this.timer);
    globalThis.removeEventListener('online',this.wake);
    globalThis.document?.removeEventListener('visibilitychange',this.wake);
    if(!this.rid)return;
    const goodbye=this.host?[]:[{uid:token(),to:'host',data:[this.tab,false]}];
    this.post(this.host?'close':'sync',goodbye,true).catch(()=>{});
  }
}
