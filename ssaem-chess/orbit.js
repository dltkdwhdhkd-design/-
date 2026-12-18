// Coordinates span the same unit square on a phone and on the host display.
// Movement paths and interception points are computed once by the host.
const tau=Math.PI*2;
export const CAROUSEL_TIME=10;
export const isCarouselRound=round=>round===1||round>0&&round%5===0;
export const owner=g=>g.draft.order[g.draft.turn];
export const canCollect=(g,i)=>g.phase==='carousel'&&owner(g)===i&&g.draft.taken===-1;
// A remote pick can still be in transit when the visible countdown ends.
// Only the host sets this allowance. Walking and AI keep their own timing.
export const pickDeadline=g=>g.draft.until+(g.players[owner(g)].bot?0:g.pickGrace||0);
const polar=(a,r)=>({x:.5+Math.sin(a)*r,y:.5-Math.cos(a)*r});
export const ring=(i,t,count=9)=>polar(tau*(i/count+t/24),count>9 ? .349 : .327);
export const seat=(g,i)=>polar(tau*(i/g.players.length+.5),.465);
export function runner(d,t){
  const f=d.arrive>d.at?Math.min(1,Math.max(0,(t-d.at)/(d.arrive-d.at))):1;
  return {x:d.x+(d.toX-d.x)*f,y:d.y+(d.toY-d.y)*f};
}
export function openTurn(g,turn,start){
  const {order}=g.draft;
  const turnOwner=order[turn],{x,y}=seat(g,turnOwner);
  g.draft={order,turn,start,until:start+CAROUSEL_TIME,taken:-1,goal:-1,
    at:start,arrive:start,x,y,toX:x,toY:y,auto:false,converted:false};
}
export function pursue(g,i,cmd,at,auto=false){
  const d=g.draft;
  if(!canCollect(g,i))return '차례가 되면 움직일 수 있어요.';
  if(!Number.isFinite(at)||at<d.start||at>=(cmd.type==='pick'?pickDeadline(g):d.until))return '선택 시간이 끝났습니다.';
  if(d.goal>=0||d.contact<=at)return '선생님을 데리러 가고 있어요.';
  const {x,y}=runner(d,at);
  let goal=-1,toX,toY,arrive,contact,catchSlot;
  if(cmd.type==='pick'){
    if(!Number.isInteger(cmd.i)||!g.carousel[cmd.i])return '돌아가는 선생님을 골라 주세요.';
    if(g.carousel[cmd.i].takenBy!==-1)return '이미 다른 팀이 영입했어요.';
    goal=cmd.i;
    const target=ring(goal,at,g.carousel.length);
    const dt=Math.hypot(x-target.x,y-target.y);
    // Lead the rotating target. Once aimed the runner is committed to this pick.
    arrive=at+(auto?.32+dt*.22:.28+dt*1.04);
    ({x:toX,y:toY}=ring(goal,arrive,g.carousel.length));
  }else if(cmd.type==='walk'){
    if(![cmd.x,cmd.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))return '회전판 안을 눌러 주세요.';
    const k=Math.min(1,.467/Math.max(.001,Math.hypot(cmd.x-.5,cmd.y-.5)));
    toX=.5+(cmd.x-.5)*k;toY=.5+(cmd.y-.5)*k;
    arrive=Math.min(d.until,at+Math.hypot(toX-x,toY-y)/.48);
    // Continuous collision along a free walk, including the time spent standing still.
    const path={x,y,toX,toY,at,arrive};
    route: for(let t=at;t<=d.until;t+=1/75){
      const pt=runner(path,t);
      for(let j=0;j<g.carousel.length;j++){
        if(g.carousel[j].takenBy>=0)continue;
        const target=ring(j,t,g.carousel.length);
        if(Math.hypot(target.x-pt.x,target.y-pt.y)<.057){
          if(t<=arrive+.014){
            goal=j;arrive=Math.max(t,at+.085);
            ({x:toX,y:toY}=ring(j,arrive,g.carousel.length));
          }else{contact=t;catchSlot=j}
          break route;
        }
      }
    }
  }else return '내 차례에 선생님을 향해 움직여 주세요.';
  Object.assign(d,{x,y,toX,toY,at,arrive,goal,auto,contact,catchSlot});
}
