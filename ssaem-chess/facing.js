// Presentation only. Work in board space, before screen scaling, lunges and
// knockback. Build once on replay start so seeking and fast playback agree.
const {abs,min,max,round,atan2,sin,cos,PI}=Math;
const hz=60, step=1/hz, wrap=a=>atan2(sin(a),cos(a));

// The first part of the idle clip is breathing. The later portrait gestures
// are for the collection, not a new head turn between each pair of attacks.
export const idleFrame=(t,key)=>13.5*(1-cos(2.2*t+key*1.37));

function travel(frames,key){
  const path=[];
  for(let i=0;i<frames.length;){
    if(!frames[i].units?.[key]?.moving){i++;continue}
    const start=i;
    while(i<frames.length&&frames[i].units?.[key]?.moving)i++;
    const end=min(frames.length-1,i);
    for(let k=start;k<i;k++){
      // A straight walk alternates left and right on the offset hex rows.
      // Take two strides together, including at the ends of a walk.
      const a=frames[max(start,min(k-2,end-6))].units[key];
      const b=frames[min(end,max(k+4,start+6))].units[key];
      let x=b.px-a.px,y=b.py-a.py;
      if(abs(y)>1.4&&abs(x)<=.51)x=0;
      if(x||y)path[k]=[x,y];
    }
  }
  return path;
}
export function facingTracks(frames,aims,side,cheerAt,winner){
  const end=round((cheerAt+.55)*hz),dir=side?-1:1;
  return frames[0].units.map((first,key)=>{
    if(first.id<0)return null;
    const foe=first.side!==side,walk=travel(frames,key),events=aims[key];
    const yaw=new Float32Array(end+1),flip=new Uint8Array(end+1);
    let n=0,j=0,e,reverse=foe,goal=foe?-.28:PI-.28,angle=goal;
    for(let k=0;k<=end;k++){
      const t=k*step;
      while(n+1<frames.length&&frames[n+1].t<=t+1e-7)n++;
      const f=frames[n],u=f.units?.[key]||first;
      while(j<events.length&&events[j].t<=t+1e-7)e=events[j++];
      if(u.hp>0){
        let dx=0,dy=0;
        if(walk[n]&&(!e||f.t>e.t+1e-7)){
          [dx,dy]=walk[n];
          e=null; // Do not turn back to a previous opponent at the next stop.
        }else if(e&&e.aim!==key&&e.aim!=null){
          const v=f.units[e.aim];
          if(v&&(v.hp>0||t<=e.t+e.duration)){
            const next=frames[n+1],w=next?.units?.[e.aim];
            const a=w?(t-f.t)/(next.t-f.t):0;
            dx=v.px-u.px;dy=v.py-u.py;
            if(a){dx+=a*(w.px-v.px);dy+=a*(w.py-v.py)}
          }
        }
        dx*=dir;dy*=dir;
        if(abs(dx)+abs(dy)>.05){
          goal=atan2(dx,1.12*dy);
          // Keep the existing profile when a target is nearly vertical.
          if(abs(dx)>.22)reverse=dx<0;
        }
        if(first.side===winner&&t>=cheerAt)goal=(foe?-1:1)*.233;
        const delta=wrap(goal-angle);
        // Shortest turn at a bounded speed. Settle before contact; never
        // spin via the other side of the circle when crossing +/- pi.
        const speed=first.side===winner&&t>=cheerAt ? .135 : .25;
        angle=k===0?goal:angle+max(-speed,min(speed,abs(delta)<.018?delta:delta*.43));
      }
      yaw[k]=angle;flip[k]=+reverse;
    }
    return {yaw,flip};
  });
}
export function face(p,track,t){
  if(!track)return;
  const tick=min(t*hz,track.yaw.length-1),i=Math.floor(tick);
  const a=track.yaw[i],b=track.yaw[i+1]??a;
  p.yaw=a+(b-a)*(tick-i);
  p.reverse=!!track.flip[i];
}
