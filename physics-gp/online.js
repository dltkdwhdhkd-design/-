/* PHYSICS GP online. One teacher or player is the authority for each room.
   Discovery is a private challenge, never a list of classrooms. WebRTC is
   preferred for driving. One encrypted broadcast per active relay is sufficient
   even if every device is on an isolated Wi-Fi network. */
var Net = (function(){
  'use strict';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const servers = ['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const validCode = c => typeof c==='string' && /^[a-hjkmnp-z2-9]{8}$/.test(c);
  const validId = x => typeof x==='string' && /^p[0-9a-f]{16}$/.test(x);
  const hex = a => Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
  const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
  const cleanCode = c => String(c||'').toLowerCase().replace(/[\s-]/g,'');
  const tv = /^#tv\b/.test(location.hash);
  const invite = cleanCode((location.hash.match(/^#join=([a-z0-9]{8})$/i)||[])[1]);
  const inviteCode = () => validCode(invite) ? invite : '';
  const link = c => location.origin + location.pathname + (validCode(c) ? '#join='+c : '');
  const sub = crypto.subtle;
  const zipped = !!(window.CompressionStream && window.DecompressionStream);
  const ecdsa = {name:'ECDSA',namedCurve:'P-256'}, sig = {name:'ECDSA',hash:'SHA-256'};
  let active=null, adopted=false, kind='detecting', peers=[], notice='', opening=false;
  const events = {peers:[],rooms:[],status:[]};
  const fire = (k,v)=>events[k].forEach(f=>{try{f(v)}catch(e){console.error(e)}});
  const logStatus = msg=>{notice=msg;fire('status',kind)};
  const get = (key,store=sessionStorage)=>{try{return JSON.parse(store.getItem('physgp.'+key))}catch{return null}};
  const save = (key,value,store=sessionStorage)=>{try{store.setItem('physgp.'+key,JSON.stringify(value))}catch{}};
  function newCode(){
    let s='';
    while(s.length<8){
      const n=crypto.getRandomValues(new Uint8Array(1))[0];
      if(n<Math.floor(256/alphabet.length)*alphabet.length) s+=alphabet[n%alphabet.length];
    }
    return s;
  }
  // Recover a reload without making two live tabs drive the same car.
  const reload = (performance.getEntriesByType('navigation')[0]||{}).type==='reload';
  let pid=get('webPlayer'), last=get('webLast',localStorage);
  if(!tv && !reload && validId(pid) && last && last.id===pid && Date.now()-last.at<5500){
    pid=null; save('mp',null); save('snap',null);
  }
  if(!validId(pid)){
    const age=last ? Date.now()-last.at : Infinity;
    if(!tv && last && validId(last.id) && age>5500 && age<1800000 && (!inviteCode() || inviteCode()===last.code)){
      pid=last.id; adopted=true;
    } else pid='p'+random(8);
    save('webPlayer',pid);
  }
  if(tv && !reload && get('tvRooms') && get('tvStamp',localStorage)===get('tvStamp')) save('tvRooms',[]);
  if(tv){ const stamp=random(8); save('tvStamp',stamp);save('tvStamp',stamp,localStorage); }
  function remember(){
    if(tv || !active || !active.opened) return;
    save('webLast',{id:pid,at:Date.now(),code:active.code},localStorage);
  }
  setInterval(remember,2000);
  window.addEventListener('pagehide',()=>{
    if(!tv && active && active.opened) save('webLast',{id:pid,at:Date.now()-6000,code:active.code},localStorage);
  });
  function warn(msg){
    let el=document.getElementById('connectionNote');
    if(!el && !msg)return;
    if(!el){
      el=document.createElement('div'); el.id='connectionNote';el.role='status';
      el.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:99999;background:#862e22;color:white;padding:10px 18px;border-radius:8px;font:600 14px sans-serif;pointer-events:none';
      document.body.appendChild(el);
    }
    if(el.textContent!==msg)el.textContent=msg;el.hidden=!msg;
  }
  async function derive(code){
    const pw=await sub.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
    const b=new Uint8Array(await sub.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('physics-gp/online/2026/1'),iterations:150000},pw,384));
    return {topic:'physics-gp/1/'+hex(b.slice(0,16))+'/',key:await sub.importKey('raw',b.slice(16),'AES-GCM',false,['encrypt','decrypt'])};
  }
  async function signing(code){
    const name='hostKey.'+code, prev=get(name);
    if(prev){
      try{return {pub:prev.pub,key:await sub.importKey('jwk',prev.secret,ecdsa,false,['sign'])}}catch{}
    }
    const pair=await sub.generateKey(ecdsa,true,['sign','verify']);
    const pub=hex(new Uint8Array(await sub.exportKey('raw',pair.publicKey)));
    save(name,{pub,secret:await sub.exportKey('jwk',pair.privateKey)});
    return {pub,key:pair.privateKey};
  }
  async function unzip(data){
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const chunks=[]; let n=0;
    for(;;){
      const {done,value}=await reader.read();if(done) break;
      n+=value.length;
      if(n>90000){reader.cancel();throw Error('oversize')}
      chunks.push(value);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  }
  async function pack(r,msg,zip=false){
    let data=enc.encode(JSON.stringify(msg));
    const compress=zip && zipped && data.length>920;
    if(compress){
      const stream=new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
      data=new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const iv=crypto.getRandomValues(new Uint8Array(12)), mode=new Uint8Array([compress?1:0]);
    const ct=new Uint8Array(await sub.encrypt({name:'AES-GCM',iv,additionalData:mode},r.key,data));
    const out=new Uint8Array(13+ct.length+(r.host?64:0));
    out.set(mode);out.set(iv,1);out.set(ct,13);
    if(r.host)out.set(new Uint8Array(await sub.sign(sig,r.sign.key,out.subarray(0,-64))),out.length-64);
    return out;
  }
  async function unpack(r,b,live=false){
    const fromPlayer=r.host || live;
    if(b.length>96000 || b.length<(fromPlayer?29:93) || b[0]>1 || (live&&(b.length>2500||b[0])))return;
    const raw=fromPlayer?b:b.subarray(0,-64);
    let data=new Uint8Array(await sub.decrypt({name:'AES-GCM',iv:raw.slice(1,13),additionalData:raw.slice(0,1)},r.key,raw.slice(13)));
    if(raw[0])data=await unzip(data);
    const msg=JSON.parse(dec.decode(data));
    if(!msg || !validId(msg.id) || !Number.isSafeInteger(msg.b) || !Number.isSafeInteger(msg.n))return;
    if(live && (msg.t!=='p' || !msg.p?.c || msg.p.st!=='race'))return;
    if(!fromPlayer){
      let key=r.verifier;
      if(!key){
        if(msg.t!=='ok'||msg.to!==r.id||msg.echo!==r.nonce||typeof msg.pub!=='string'|| !/^04[0-9a-f]{128}$/.test(msg.pub))return;
        const pinned=get('pinned.'+r.code);
        if(pinned && pinned!==msg.pub)return;
        key=await sub.importKey('raw',new Uint8Array(msg.pub.match(/../g).map(x=>parseInt(x,16))),ecdsa,false,['verify']);
      }
      if(!await sub.verify(sig,key,b.slice(-64),raw))return;
      if(!r.verifier){r.verifier=key;save('pinned.'+r.code,msg.pub)}
    }
    return msg;
  }

  // ICE offers and answers are exchanged inside the encrypted room. Driving
  // packets are independent, so a late packet never stalls the following one.
  function stopDirect(side){
    const old=side.pc;
    side.pc=null;side.dc=null;side.rtcAt=0;
    if(old)try{old.close()}catch{}
  }
  function listenRTC(r,side,pc,dc){
    if(side.pc!==pc || r.closed){dc.close();return}
    dc.binaryType='arraybuffer';
    dc.onopen=()=>{if(side.pc===pc){side.dc=dc;side.rtcAt=Date.now();r.dirty=true}};
    dc.onclose=()=>{if(side.pc===pc)stopDirect(side)};
    dc.onmessage=e=>{
      if(side.pc===pc && e.data instanceof ArrayBuffer)incoming(r,'rtc',new Uint8Array(e.data),side);
    };
  }
  async function signal(r,side,offer){
    if(!window.RTCPeerConnection || r.closed)return;
    stopDirect(side);
    let pc;
    try{
      pc=side.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      pc.onconnectionstatechange=()=>{if(side.pc===pc && ['failed','closed'].includes(pc.connectionState))stopDirect(side)};
      if(offer){
        pc.ondatachannel=e=>listenRTC(r,side,pc,e.channel);
        await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});
        await pc.setLocalDescription(await pc.createAnswer());
      }else{
        side.attempt=random(6);
        listenRTC(r,side,pc,pc.createDataChannel('gp',{ordered:false,maxRetransmits:0}));
        await pc.setLocalDescription(await pc.createOffer());
      }
      if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
        const t=setTimeout(resolve,1550);
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);resolve()}};
      });
      if(r.closed || side.pc!==pc || !pc.localDescription)return;
      const msg=frame(r,offer?'answer':'offer',{to:side.id,a:offer?offer.a:side.attempt,sdp:pc.localDescription.sdp});
      const b=await pack(r,msg);
      if(!r.closed && side.pc===pc)publish(r,side.route,offer?'to/'+side.id:'up',b);
    }catch{if(side.pc===pc)stopDirect(side)}
  }
  function direct(side,bytes){
    const dc=side.dc;
    if(!dc||dc.readyState!=='open'||Date.now()-side.rtcAt>4000)return false;
    try{
      if(dc.bufferedAmount<49152)dc.send(bytes);
      return true;
    }catch{return false}
  }
  function frame(r,t,extra){return Object.assign({id:r.id,b:r.boot,n:++r.seq,t},extra)}
  function publish(r,i,part,b){
    const sock=r.sockets.get(i);
    return !!(sock && sock.ready && sock.publish(r.topic+part,b));
  }
  const dead = (r)=>r.closed;
  // A second signaling path, using the same PeerJS version as Spacecraft.
  // A class can still connect directly when its network blocks MQTT ports.
  let peerLib;
  function getPeer(){
    if(window.Peer)return Promise.resolve(window.Peer);
    if(!peerLib)peerLib=new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
      s.crossOrigin='anonymous';s.referrerPolicy='no-referrer';
      s.onload=()=>window.Peer?resolve(window.Peer):reject();
      s.onerror=()=>reject();document.head.appendChild(s);
    });
    return peerLib;
  }
  const peerRoute=i=>typeof i==='string' && i.startsWith('peer-');
  function listenPeer(r,c){
    const via='peer-'+random(8);
    function close(){
      const sock=r.sockets.get(via);
      if(!sock)return;
      r.sockets.delete(via);
      if(!r.host && r.server.route===via){r.server.route=null;r.server.seen=0;r.dialAt=0}
      if(!r.closed)status(r);
    }
    c.on('close',close);
    c.on('error',()=>{close();try{c.close()}catch{}});
    c.on('open',()=>{
      if(r.closed || r.sockets.size>60 || (!r.host && r.server.route!==null)){c.close();return}
      r.sockets.set(via,{
        get ready(){return !!c.open},
        publish(_,bytes){
          if(!c.open || c.bufferSize>2 || c.dataChannel?.bufferedAmount>49152)return false;
          try{c.send(bytes.buffer);return true}catch{return false}
        },
        close(){close();try{c.close()}catch{}}
      });
      if(!r.host)hello(r,via);
      status(r);
    });
    c.on('data',d=>{
      if(!r.sockets.has(via)||r.closed)return;
      if(d instanceof ArrayBuffer)d=new Uint8Array(d);
      if(d instanceof Uint8Array)incoming(r,via,d);
    });
  }
  function checkPeer(r,now){
    if(r.closed || !window.RTCPeerConnection || (!r.host && r.server.route!==null))return;
    if(!r.host && now-r.boot<1900)return;
    const dest='physgp-'+r.topic.split('/')[2];
    const dial=()=>{
      if(r.host || r.closed || r.server.route!==null || !r.peer?.open || Date.now()-(r.dialAt||0)<6000)return;
      r.dialAt=Date.now();
      try{listenPeer(r,r.peer.connect(dest,{reliable:false,serialization:'binary'}))}catch{}
    };
    if(r.peer?.open){dial();return}
    if(now-(r.peerAt||0)<7500)return;
    r.peerAt=now;
    if(r.peer && !r.peer.destroyed){
      if(r.peer.disconnected)try{r.peer.reconnect()}catch{}
      return;
    }
    getPeer().then(Peer=>{
      if(r.closed || (r.peer && !r.peer.destroyed) || (!r.host && r.server.route!==null))return;
      const peer=r.peer=new Peer(r.host?dest:'physgp-guest-'+random(10),{debug:0,secure:true});
      peer.on('open',()=>{if(!r.closed){dial();status(r)}});
      peer.on('connection',c=>{if(r.host&&!r.closed)listenPeer(r,c);else c.close()});
      peer.on('error',()=>{});
      peer.on('disconnected',()=>{if(!r.closed)status(r)});
    }).catch(()=>{});
  }
  function connect(r,i){
    if(dead(r)||r.sockets.has(i))return;
    const topics=(r.host?['up','live']:['to/'+r.id,'down','live']).map(t=>r.topic+t);
    const s=GPBroker(servers[i],topics,(topic,b)=>incoming(r,i,b,null,topic===r.topic+'live'),up=>{
      if(dead(r))return;
      if(up && !r.host)hello(r,i);
      status(r);
    });
    r.sockets.set(i,s);
  }
  function median(values){
    if(!values.length)return 0;
    const a=values.slice().sort((a,b)=>a-b),i=a.length>>1;
    return a.length%2?a[i]:Math.round((a[i-1]+a[i])/2);
  }
  function status(r){
    if(r.closed)return;
    const count=Array.from(r.sockets.values()).filter(s=>s.ready).length;
    const now=Date.now();
    if(r.host){
      const live=Array.from(r.people.values()).filter(x=>x.p && x.p.st!=='left' && now-x.seen<6000);
      const n=live.filter(x=>peerRoute(x.route) || x.dc && now-x.rtcAt<4000).length;
      r.open=!!(count || n || r.peer?.open);
      const delays=live.map(x=>x.delay).filter(Boolean);
      r.delay=median(delays);
      r.label=r.open?(live.length?'직접 연결 '+n+'명 · 중계 '+(live.length-n)+'명':'입장 가능'):
        now-r.boot<9000?'온라인 방 여는 중…':'연결 재시도 중 · 인터넷 연결을 확인하세요';
      if(r.open && !r.opened){r.opened=true;r.resolve(r.code)}
      if(tv){
        const b=document.getElementById('tvGo'), label=document.getElementById('tvNote');
        const any=Array.from(sessions).some(x=>x.open);
        b.disabled=!any;
        label.textContent=any?'방이 열렸어요. 중계 시작을 누르면 방 코드와 QR 코드가 보입니다.':r.label;
      }else if(r.opened)warn(r.open?'':'중계 연결을 복구하고 있어요. 창을 닫지 마세요.');
    }else{
      const age=now-r.server.seen;
      r.open=!!(r.opened && age<6500);
      if(r.opened)warn(r.open?'':'방장에게 다시 연결하고 있어요. 방장 화면이 열려 있는지 확인하세요.');
    }
  }
  async function hello(r,i){
    if(!r.host && !r.closed && r.sockets.get(i)?.ready){
      const b=await pack(r,frame(r,'hi',{nonce:r.nonce,zip:zipped}));
      if(!r.closed)publish(r,i,'up',b);
    }
  }
  // While the roster is small a driver's existing encrypted uplink doubles
  // as a motion update for classmates on that broker. Only a pose for a
  // confirmed driver in this race can be previewed. The host still owns
  // the roster, clock, grid, crew orders, lap count, finishes and results.
  function preview(r,id,boot,v){
    const old=r.byId.get(id);
    if(!old || old.boot!==boot || old.isMe || old.p.host || !old.p.c || !v?.c ||
       old.p.rid!==v.rid || old.p.st!=='race' || old.p.fin || old.p.sq>=v.sq ||
       v.sq>old.base+25 || (old.preview && old.preview.sq>=v.sq))return;
    old.preview={sq:v.sq,c:v.c,d:v.d};
    if(!r.previewTimer)r.previewTimer=setTimeout(()=>{
      r.previewTimer=0;
      if(!r.closed && r.lastRows)display(r);
    },12);
  }
  function display(r){
    r.onSnap(r.lastRows.map(x=>({id:x.id,isMe:x.isMe,p:x.preview?
      Object.assign({},x.p,{c:x.preview.c,d:x.preview.d,sq:'v'+x.preview.sq}):x.p})));
  }
  function install(r,rows){
    if(r.previewTimer){clearTimeout(r.previewTimer);r.previewTimer=0}
    const byId=new Map();
    for(const row of rows){
      const prev=r.byId.get(row.id);
      row.base=row.p.sq;
      if(prev && prev.boot===row.boot && prev.p.rid===row.p.rid && row.p.st==='race' &&
         !row.p.fin && prev.preview && prev.preview.sq>row.base)row.preview=prev.preview;
      byId.set(row.id,row);
    }
    r.byId=byId;r.lastRows=rows;display(r);
  }
  // Bundle only changed positions between full snapshots. For larger rooms
  // this saves every device from decrypting a separate stream for each car.
  function enqueue(r,p){
    if(r.pres.st!=='race' || p.p.st!=='race' || !p.p.c || p.p.fin)return;
    r.moved.set(p.id,[p.id,p.boot,p.p.sq,p.p.rid,p.p.c,p.p.d,p.route]);
    if(r.flush || r.sendingDelta)return;
    const wait=r.people.size>8?34:17;
    if(Date.now()-r.sent+wait>=94)return;
    r.flush=setTimeout(async()=>{
      r.flush=0;
      if(r.closed || !r.moved.size || r.pres.st!=='race' || Date.now()-r.sent>91)return;
      const batch=Array.from(r.moved.values());
      r.moved.clear();
      for(const [id,boot,sq,rid,c,d] of batch)preview(r,id,boot,{sq,rid,c,d});
      const directPeers=[],relays=new Set();
      for(const other of r.people.values()){
        if(!other.p || other.p.st!=='race' || (batch.length===1&&batch[0][0]===other.id))continue;
        if(other.dc || peerRoute(other.route))directPeers.push(other);
        else if(r.people.size>8 || batch.some(x=>x[6]!==other.route))relays.add(other.route);
      }
      if(!directPeers.length && !relays.size)return;
      r.sendingDelta=true;
      try{
        const data=await pack(r,frame(r,'move',{v:batch.map(x=>x.slice(0,6))}));
        if(r.closed)return;
        for(const other of directPeers){
          if(peerRoute(other.route))publish(r,other.route,'down',data);else direct(other,data);
        }
        for(const i of relays)publish(r,i,'down',data);
      }finally{r.sendingDelta=false}
    },wait);
  }
  async function incoming(r,via,bytes,rtcSide,live=false){
    if(r.closed || r.pending>=96 || (!r.host && r.server.route!==null && via!=='rtc' && via!==r.server.route))return;
    r.pending++;
    try{
      const m=await unpack(r,bytes,live);
      if(!m||r.closed||m.id===r.id)return;
      const now=Date.now();
      if(r.host){
        let p=r.people.get(m.id);
        if(m.t==='hi' && via!=='rtc'){
          if(typeof m.nonce!=='string' || !/^[0-9a-f]{24}$/.test(m.nonce))return;
          if(p && (m.b<p.boot || (m.b===p.boot && m.n<=p.hi)))return;
          if(!p || m.b>p.boot){
            if(!p && r.people.size>=48)return;
            if(p)stopDirect(p);
            p={id:m.id,boot:m.b,route:via,zip:!!m.zip,seen:now,last:0,hi:0,p:null};
            r.people.set(m.id,p);
          }
          p.hi=m.n;
          const confirmation=frame(r,'ok',{to:p.id,echo:m.nonce,pub:r.sign.pub});
          const b=await pack(r,confirmation);
          if(!r.closed)publish(r,via,'to/'+p.id,b);
          return;
        }
        if(!p || p.boot!==m.b || (rtcSide && p!==rtcSide))return;
        if(m.t==='offer' && via!=='rtc' && m.to===r.id && typeof m.sdp==='string' && m.sdp.length<12000 && typeof m.a==='string' && m.a.length===12){
          if(now-(p.tried||0)<4000)return;
          p.route=via;p.tried=now;signal(r,p,m);return;
        }
        if(m.t!=='p' || m.n<=p.last)return;
        const v=gpValidate(m.p,false,m.id);if(!v)return;
        if(v.st==='left' && p.p?.st==='left')return;
        if(via==='rtc')p.rtcAt=now;else p.route=via;
        p.last=m.n;p.seen=now;
        p.delay=Number.isSafeInteger(m.delay) && m.delay>0 && m.delay<10000 && v.st==='race'?m.delay:0;
        if(!p.p || v.st!==p.p.st || v.sa!==p.p.sa || String(v.seat)!==String(p.p.seat))r.changed=true;
        p.p=v;
        enqueue(r,p);
      }else{
        const s=r.server;
        if(live){
          const base=r.byId.get(m.id);
          if(base && base.boot===m.b && m.id!==s.id)preview(r,m.id,m.b,gpValidate(m.p,false,m.id));
          return;
        }
        if(s.id && (m.id!==s.id || m.b<s.boot))return;
        if(m.t==='ok' && m.to===r.id && m.echo===r.nonce && via!=='rtc'){
          if(s.route!==null && s.route!==via)return;
          if(s.boot!==m.b){stopDirect(s);s.last=0;s.tried=0}
          s.route=via;s.id=m.id;s.boot=m.b;s.seen=now;
          for(const [j,sock] of r.sockets)if(j!==via){r.sockets.delete(j);sock.close()}
          if(!peerRoute(via) && r.peer){try{r.peer.destroy()}catch{}r.peer=null}
          if(!r.opened){r.opened=true;r.resolve(r.code)}
          r.dirty=true;status(r);
          return;
        }
        if(!s.id || s.boot!==m.b)return;
        if(m.t==='answer' && s.pc && m.a===s.attempt && m.to===r.id && typeof m.sdp==='string' && m.sdp.length<12000){
          s.pc.setRemoteDescription({type:'answer',sdp:m.sdp}).catch(()=>{});return;
        }
        if(m.t==='move' && m.n>s.last && Array.isArray(m.v) && m.v.length<=16){
          for(const row of m.v){
            if(!Array.isArray(row) || row.length!==6)continue;
            const [id,boot,sq,rid,c,d]=row;
            if(!validId(id) || !Number.isSafeInteger(sq) || !Array.isArray(c) || c.length!==6 ||
               !c.every(Number.isFinite) || Math.abs(c[2])>7 || !Number.isFinite(d))continue;
            preview(r,id,boot,{sq,rid,c,d});
          }
          return;
        }
        if(m.t!=='snap'||m.n<=s.last||!Array.isArray(m.rows)||!m.rows.length||m.rows.length>49)return;
        const list=[],ids=new Set();
        for(const row of m.rows){
          if(!Array.isArray(row)||!validId(row[0])||ids.has(row[0]))return;
          const [id,p]=row,v=gpValidate(p,id===s.id,id);
          if(!v)continue;
          ids.add(id);list.push({id,isMe:id===r.id,p:v,boot:row[2]});
          // Only the first echo of a given update counts. Both timestamps use
          // the same local monotonic clock, including the host's send interval.
          if(id===r.id && v.st==='race' && r.times.has(v.sq)){
            const ms=performance.now()-r.times.get(v.sq);
            r.times.delete(v.sq);
            if(ms>=0 && ms<10000){
              r.samples.push(Math.max(1,Math.round(ms)));
              if(r.samples.length>15)r.samples.shift();
              r.delay=median(r.samples);
            }
          }
        }
        if(!ids.has(s.id))return;
        s.seen=now;s.last=m.n;
        if(via==='rtc')s.rtcAt=now;
        if(!r.open)status(r);
        r.share=m.share===true;
        install(r,list);
      }
    }catch{ /* Unrelated, malformed, stale, or unauthenticated packets are dropped. */ }
    finally{r.pending--}
  }
  // One bounded snapshot per tick, shared across the direct connections and
  // relays. Idle lobbies only need changes and an occasional heartbeat.
  async function broadcast(r,now){
    const people=[], rows=[[r.id,Object.assign({},r.pres,{sq:++r.sq})]];
    for(const [id,p] of r.people){
      const age=now-p.seen;
      if(age>(p.p?.st==='left'?650:15000)){stopDirect(p);r.people.delete(id);continue}
      if(!p.p)continue;
      rows.push([id,p.p,p.boot]);
      if(p.p.st!=='left')people.push(p);
    }
    r.moved.clear();
    if(r.flush){clearTimeout(r.flush);r.flush=0}
    install(r,rows.map(([id,p,boot])=>({id,isMe:id===r.id,p,boot})));
    if(!people.length)return;
    const msg=frame(r,'snap',{rows,share:r.people.size<=8});
    const data=await pack(r,msg,people.every(x=>x.zip));
    if(r.closed)return;
    const relays=new Set();
    for(const p of people)if(!direct(p,data) || now-(p.rtcAt||0)>1800) relays.add(p.route);
    for(const i of relays)publish(r,i,'down',data);
  }
  async function sendState(r,now){
    const s=r.server;
    const msg=frame(r,'p',{p:Object.assign({},r.pres,{sq:++r.sq}),delay:r.delay});
    if(r.pres.st==='race'){
      r.times.set(r.sq,performance.now());
      if(r.times.size>40)r.times.delete(r.times.keys().next().value);
    }else if(r.delay){r.samples=[];r.delay=0;r.times.clear()}
    const b=await pack(r,msg);
    if(r.closed)return;
    const live=r.share && msg.p.st==='race' && !!msg.p.c && !peerRoute(s.route) && b.length<2500;
    if(!direct(s,b) || now-(s.rtcAt||0)>1800 || r.pres.st==='left')publish(r,s.route,live?'live':'up',b);
  }
  function pump(r){
    const now=Date.now();
    if(r.closed||!r.key||r.sending||now-r.sent<(r.host?93:65)||(!r.host && !r.opened))return;
    if(!r.pres.st && !r.pres.tv)return;
    const racing=r.pres.st==='race'||r.pres.race||r.pres.st==='left';
    if(!racing && !r.changed && now-r.sent<(r.host?600:1000))return;
    if(!r.host && !r.dirty && now-r.sent<950)return;
    r.changed=false;r.dirty=false;r.sent=now;r.sending=true;
    (r.host?broadcast(r,now):sendState(r,now)).catch(e=>console.error(e)).finally(()=>{r.sending=false});
  }
  function maintain(r){
    const now=Date.now(),s=r.server;
    if(r.closed || !r.key)return;
    checkPeer(r,now);
    if(!r.host){
      if(s.route===null || now-s.seen>3200){
        if(now-s.seen>3200)s.route=null;
        for(let i=0;i<servers.length;i++)connect(r,i);
        if(now-r.helloAt>1300){r.helloAt=now;for(const i of r.sockets.keys())hello(r,i)}
      }else if(!peerRoute(s.route) && !s.dc && now-(s.tried||0)>30000){
        s.tried=now;signal(r,s);
      }
      if(s.dc && now-s.rtcAt>5500){stopDirect(s);s.tried=now-24000}
    }
    status(r);
  }
  const sessions=new Set();
  function session(code,host,id,onSnap){
    let resolve,reject;
    const ready=new Promise((ok,bad)=>{resolve=ok;reject=bad});
    const r={code,id,host,onSnap,open:false,opened:false,closed:false,dirty:true,changed:true,seq:0,sq:0,sent:0,
      ready,resolve,reject,label:'온라인 방 여는 중…',boot:Date.now(),nonce:random(12),people:new Map(),sockets:new Map(),times:new Map(),byId:new Map(),moved:new Map(),samples:[],delay:0,
      pres:{},server:{route:null,seen:0,last:0},pending:0,helloAt:0};
    r.setPresence=p=>{
      if(!r.host || !tv || p.st!==r.pres.st || p.rid!==r.pres.rid || p.race!==r.pres.race || p.ended!==r.pres.ended)r.changed=true;
      r.pres=p||{};r.dirty=true;
      if(!r.host || !tv)pump(r);
    };
    r.pump=()=>pump(r);
    r.advertise=()=>{};
    let tick,health;
    r.close=()=>{
      r.closed=true;sessions.delete(r);clearInterval(tick);clearInterval(health);clearTimeout(r.flush);clearTimeout(r.previewTimer);
      for(const s of r.sockets.values())s.close();
      for(const x of r.people.values())stopDirect(x);
      stopDirect(r.server);
      if(r.peer)try{r.peer.destroy()}catch{}
    };
    sessions.add(r);
    Promise.all([derive(code),host?signing(code):null]).then(([keys,sign])=>{
      if(r.closed)return;
      Object.assign(r,keys,{sign});
      servers.forEach((_,i)=>connect(r,i));
      tick=setInterval(r.pump,24);
      health=setInterval(()=>maintain(r),450);
    }).catch(()=>{reject(Error('이 브라우저에서 방을 열 수 없어요. 최신 브라우저로 접속하세요.'));r.close()});
    return r;
  }
  function wake(){
    for(const r of sessions){
      r.changed=true;r.dirty=true;
      if(!r.host)r.helloAt=0;
      maintain(r);
    }
  }
  window.addEventListener('online',wake);window.addEventListener('pageshow',wake);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
  function roomSocket(code,onSnap){
    let id=get('tvId.'+code);
    if(!validId(id)){id='p'+random(8);save('tvId.'+code,id)}
    const r=session(code,true,id,onSnap);
    r.ready.catch(e=>{document.getElementById('tvNote').textContent=e.message});
    return r;
  }
  function leave(){
    if(active){active.close();active=null}
    peers=[];warn('');fire('peers',peers);
  }
  async function join(c,host=false){
    const code=cleanCode(c);
    if(opening)throw Error('이미 연결을 시도하고 있어요.');
    if(!validCode(code))throw Error('방 코드 8자리를 확인하세요.');
    leave();opening=true;logStatus(host?'온라인 방을 열고 있어요…':'방장에게 연결하고 있어요…');
    const r=active=session(code,host,pid,list=>{if(active===r){peers=list;fire('peers',list)}});
    const limit=setTimeout(()=>r.reject(Error(host?'중계 서버에 연결할 수 없어요. 인터넷 연결을 확인하세요.':'방 코드와 방장 화면이 열려 있는지 확인하세요.')),15000);
    try{
      await r.ready; remember();notice='';
      return code;
    }catch(e){
      if(active===r)leave();
      notice=e.message;throw e;
    }finally{
      clearTimeout(limit);opening=false;fire('status',kind);
    }
  }
  function detect(){
    kind=sub && window.WebSocket && /^https?:$/.test(location.protocol)?'web':'off';
    fire('status',kind);return Promise.resolve(kind);
  }
  return {
    newCode,join,leave,detect,roomSocket,inviteCode,link,validCode,adopted:()=>adopted,online:()=>kind==='web',
    on:(k,f)=>events[k].push(f),kind:()=>kind,id:()=>pid,code:()=>active?.code,peers:()=>peers,rooms:()=>[],
    busy:()=>opening,note:()=>notice,info:()=>null,refreshRooms:()=>{},advertise:()=>{},
    setPresence:p=>active?.setPresence(p),presence:p=>{if(active)active.setPresence(Object.assign({},active.pres,p))},
    transport:()=>active?.host?'host':active?.server.dc || peerRoute(active?.server.route)?'webrtc':active?.opened?'relay':'idle'
  };
})();
