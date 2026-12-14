import {MAX_PLAYERS} from './game.js';
// A return ticket is private to this browser profile, never a URL parameter.
// Save one entry per seat so the teacher's PC can also open several student tabs.
const prefix='ssaem:guest:v1:';
const token=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const fresh=t=>Number.isFinite(t)&&Date.now()-t<6*60*60*1000;
const valid=g=>g&&token(g.key)&&(!g.rid||token(g.rid))&&typeof g.name==='string'&&g.name.length<=16&&
  /^\d{4}$/.test(g.code)&&Number.isInteger(g.seat)&&g.seat>=0&&g.seat<MAX_PLAYERS&&fresh(g.at);

export function listGuests(){
  const rows=new Map();
  for(const kind of ['localStorage','sessionStorage']){
    try{
      const store=globalThis[kind];
      for(let i=store.length-1;i>=0;i--){
        const k=store.key(i);
        if(!k?.startsWith(prefix))continue;
        let g;try{g=JSON.parse(store.getItem(k))}catch{}
        if(!valid(g)||k!==prefix+g.key){store.removeItem(k);continue}
        if(!rows.has(g.key)||rows.get(g.key).at<g.at)rows.set(g.key,g);
      }
    }catch{}
  }
  return [...rows.values()].sort((a,b)=>b.at-a.at);
}
export function saveGuest(s){
  const member=s.members[s.me],key=s.room?.seat;
  if(s.mode!=='guest'||!member||!token(key))return;
  const {name,seat}=member,rid=s.room.relay?.rid||null,round=s.match?.round||0,at=Date.now();
  if(s.lastSaved?.round===round&&s.lastSaved.seat===seat&&at-s.lastSaved.at<30000)return;
  const guest={name,seat,key,rid,code:s.code,round,at};
  s.lastSaved=guest;
  for(const kind of ['localStorage','sessionStorage']){
    try{globalThis[kind].setItem(prefix+key,JSON.stringify(guest))}catch{}
  }
}
export function forgetGuest(g){
  if(!token(g?.key))return;
  for(const kind of ['localStorage','sessionStorage']){
    try{globalThis[kind].removeItem(prefix+g.key)}catch{}
  }
}
