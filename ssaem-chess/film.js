// The board uses packed transparent frames rendered with the same skeleton as the guide.
import attacks from './attack-index.js';
import clips from './motion-index.js';
import {heights} from './stature.js';
import {T} from './battle.js';
// Up to nine pieces on each side. Bound decoded motion sheets when the
// host watches different teams or a phone needs the non-WebGL renderer.
const general=new Map(),strikes=new Map(),MAX_SHEETS=20;
const number=id=>'t'+String(id+1).padStart(2,'0');
export function warmAttack(id){
  return id>=0?source(number(id)+'_attack',strikes):null;
}
function source(key,sheets=general){
  let img=sheets.get(key);
  if(img)sheets.delete(key);
  else{
    img=new Image();img.decoding='async';
    img.src='moves/'+key+'.webp';
    if(sheets.size>=MAX_SHEETS)sheets.delete(sheets.keys().next().value);
  }
  sheets.set(key,img);
  return img.complete&&img.naturalWidth?img:null;
}
export function reel(p,t,still=false){
  if(p.id<0)return null;
  const key=number(p.id)+'_s'+p.star;
  if(!clips[key])return null;
  const {id,u,action,dead,impact,victory}=p;
  let clip='idle',frame=still?0:(t*30+p.key*13)%60;
  if(!still||action){
    if(dead>=0){clip='down';frame=dead*30}
    else if(victory>=0){clip='victory';frame=victory*30}
    else if(u.stunned){clip='hit';frame=3}
    else if(action){
      const {event:e,age}=action;
      const variant=(e.variant||0)%(id===6?3:(id===1||id===12)?2:1);
      clip=e.type==='skill'?'skill':'attack'+(variant||'');
      const land=e.type==='skill'?T[id].castFrame:T[id].hitFrame;
      frame=still?land:age<e.delay?age*land/e.delay:land+(age-e.delay)*(clips[key][clip].n-land)/Math.max(.001,e.duration-e.delay);
    }else if(impact>=0&&impact<8/30){clip='hit';frame=impact*30}
    else if(u.moving){clip='move';frame=t*30%20}
  }
  // Prefer newly rendered attack poses. Use the existing general sheet if
  // the attack art is still in transit or unavailable on this device.
  const strike=attacks[key]?.[clip]&&warmAttack(id);
  const image=strike||source(key);if(!image)return null;
  const seq=(strike?attacks:clips)[key][clip],i=Math.min(seq.frames.length-1,Math.max(0,Math.floor(frame/seq.step)));
  return {image,rect:seq.frames[i],ratio:p.high/(heights[id]*seq.scale),clip};
}
export function expose(c,p,m,tape){
  const [x,y,w,h,dx,dy]=tape.rect,k=tape.ratio;
  const aim=p.action?.event.aim,target=m[aim];
  const reverse=target&&Math.abs(target.x-p.x)>p.rad*.7?target.x<p.x:p.foe;
  if(reverse)c.scale(-1,1);
  c.drawImage(tape.image,x,y,w,h,dx*k,dy*k,w*k,h*k);
}
