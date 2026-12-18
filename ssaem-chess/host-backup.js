import {MAX_PLAYERS} from './game.js';
// Host checkpoints never go into a URL, guest snapshot, or public room list.
// A code can be reused. Only the original room generation and owner can resume.
const prefix='ssaem-chess:host:v1:';
const token=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
const stamp=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const leases=new WeakMap();
const retired=new WeakSet();
const fresh=d=>d.at<=Date.now()&&Date.now()-d.at<60000;
const available=d=>!d.owner||Date.now()-d.saved>7500;
const noop=()=>{};

// A normal unload marks the snapshot available immediately. The short lease
// also covers a killed process that could never run its pagehide listener.
async function lock(rid){
  let locks;
  try{locks=globalThis.navigator?.locks}catch{}
  if(!locks?.request)return noop;
  return new Promise(resolve=>{
    locks.request(prefix+rid,{ifAvailable:true},held=>{
      if(!held){resolve(null);return}
      return new Promise(release=>resolve(release));
    }).catch(()=>resolve(noop));
  }).catch(()=>noop);
}

function valid(d,rid){
  if(!d||d.rid!==rid||!token(d.key)||!/^\d{4}$/.test(d.code)||
     !Number.isSafeInteger(d.after)||d.after<0||!Number.isFinite(d.saved)||
     !Array.isArray(d.members)||d.members.length>MAX_PLAYERS||!Array.isArray(d.links)||
     !d.links.every(pair=>Array.isArray(pair)&&token(pair[0])&&token(pair[1]))||
     !d.members.every(m=>token(m.key)&&typeof m.name==='string'&&
       Number.isInteger(m.seat)&&m.seat>=0&&m.seat<MAX_PLAYERS&&typeof m.active==='boolean')||
     new Set(d.members.map(m=>m.seat)).size!==d.members.length||
     new Set(d.members.map(m=>m.key)).size!==d.members.length||
     !Number.isSafeInteger(d.epoch)||typeof d.fill!=='boolean'||
     !Number.isFinite(d.roundTime)||d.rate!==1)return false;
  const g=d.match;
  if(g===null)return true;
  return g&&Number.isFinite(d.total)&&Number.isFinite(d.elapsed)&&d.elapsed>=0&&
    ['carousel','prep','battle','result','end'].includes(g.phase)&&
    Number.isInteger(g.round)&&g.round>0&&Array.isArray(g.players)&&
    g.players.length>=d.members.length&&g.players.length<=MAX_PLAYERS&&
    d.members.every((m,i)=>m.name===g.players[i].name)&&
    g.players.every(p=>p.board.length===28&&p.bench.length===9&&p.shop.length===5)&&
    Array.isArray(g.pairs)&&(g.phase!=='carousel'||(g.draft.order.length&&g.carousel.length===Math.max(9,g.draft.order.length+1)));
}
function read(rid){
  if(!token(rid))return null;
  try{
    const d=JSON.parse(localStorage.getItem(prefix+rid));
    if(valid(d,rid)&&fresh(d))return d;
  }catch{}
  try{localStorage.removeItem(prefix+rid)}catch{}
  return null;
}
export function listHosts(){
  const entries=[];
  try{
    for(let i=localStorage.length-1;i>=0;i--){
      const slot=localStorage.key(i);
      if(!slot?.startsWith(prefix))continue;
      const d=read(slot.slice(prefix.length));
      if(d&&available(d))entries.push({rid:d.rid,code:d.code,round:d.match?.round||0,count:d.members.length,at:d.at});
    }
  }catch{}
  return entries.sort((a,b)=>b.at-a.at);
}
export async function claimHost(rid){
  const initial=read(rid);
  if(!initial||!available(initial))return null;
  let unlock=await lock(rid);
  // A refresh can open the new document just before the old document's
  // Web Lock release has propagated across browsing contexts.
  if(!unlock&&!initial.owner){
    await new Promise(resolve=>setTimeout(resolve,80));
    unlock=await lock(rid);
  }
  if(!unlock)return null;
  const d=read(rid);
  if(!d||!available(d)){unlock();return null}
  const owner=stamp();
  d.owner=owner;d.saved=Date.now();
  try{localStorage.setItem(prefix+rid,JSON.stringify(d))}
  catch{unlock();return null}
  let released=false;
  d.release=()=>{
    if(released)return;
    released=true;
    const current=read(rid);
    if(current?.owner===owner){
      current.owner=null;
      try{localStorage.setItem(prefix+rid,JSON.stringify(current))}catch{}
    }
    unlock();
  };
  return d;
}
export function attachHost(s,data){
  if(s.mode!=='host'||s.closed||!data||leases.has(s)||retired.has(s))return false;
  s.hostResume=data;
  leases.set(s,{rid:data.rid,owner:data.owner,unlock:data.release});
  return true;
}
// Call only after the server has confirmed a sync with the existing rid.
// Never create a fresh room as a side effect of a failed resume.
export function restoreHost(s){
  const d=s?.hostResume,r=s?.room?.relay;
  if(!d||s.closed||retired.has(s)||d.code!==s.code||d.rid!==r?.rid||d.key!==r.key)return false;
  const {members,match,epoch,rate,roundTime,fill}=d;
  Object.assign(s,{members,match,epoch,rate,roundTime,fill});
  delete s.hostResume;
  delete s.room.hostResume;
  if(match){
    s.setClock(d.total);
    s.anchor-=Math.min(d.elapsed,d.total)/s.rateForPhase();
  }
  s.sync();
  return true;
}
export function saveHost(s){
  const r=s?.room?.relay;
  if(s?.mode!=='host'||s.closed||s.hostResume||retired.has(s)||!r?.host||
     !token(r.rid)||!token(r.key)||!Number.isFinite(r.good))return false;
  // On some phones performance.now() stops during sleep, while the server's
  // TTL keeps ticking. Never extend a checkpoint from an offline device.
  const saved=Date.now(),at=Math.min(saved-Math.max(0,performance.now()-r.good),r.lastReply??saved);
  if(saved-at>=60000)return false;
  const {rid,key,after}=r;
  let lease=leases.get(s);
  if(!lease){
    // New rooms have a freshly issued rid. Existing rooms must use claimHost.
    if(read(rid))return false;
    lease={rid,owner:stamp(),unlock:noop};
    leases.set(s,lease);
    lock(rid).then(unlock=>{
      if(leases.get(s)!==lease){unlock?.();return}
      if(!unlock){releaseHost(s);return}
      lease.unlock=unlock;
    });
  }
  if(lease.rid!==rid)return false;
  const {code,members,match,epoch,rate,roundTime,fill,total}=s;
  // Retain negotiated capability only. A resumed host sends a fresh baseline.
  const links=Array.from(r.links,([id,l])=>l.compact?[id,l.tab,l.sparse?2:1]:[id,l.tab]).filter(([id])=>members.some(m=>m.key===id));
  try{
    const current=JSON.parse(localStorage.getItem(prefix+rid));
    if(current&&current.owner!==lease.owner)return false;
    localStorage.setItem(prefix+rid,JSON.stringify({rid,key,after,links,at,saved,owner:lease.owner,
      code,members,match,epoch,rate,roundTime,fill,total,elapsed:s.elapsed()}));
    return true;
  }catch{return false}
}

function finish(s,remove){
  const lease=leases.get(s);
  if(!lease)return;
  leases.delete(s);retired.add(s);
  const d=read(lease.rid);
  if(d?.owner===lease.owner)try{
    if(remove)localStorage.removeItem(prefix+d.rid);
    else{d.owner=null;localStorage.setItem(prefix+d.rid,JSON.stringify(d))}
  }catch{}
  lease.unlock();
}
export function releaseHost(s){finish(s,false)}
export function suspendHost(s){saveHost(s);releaseHost(s)}
export function clearHost(s){finish(s,true)}
