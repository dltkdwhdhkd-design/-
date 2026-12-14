// Character-specific duel effects. Everything is a function of impact-relative
// time, so a slow-motion frame, seek, paused frame and live frame agree.
const {PI,cos,sin,abs,max,min,pow,sqrt,atan2}=Math,TAU=2*PI;
const clamp=x=>max(0,min(1,x)),mix=(a,b,x)=>a+(b-a)*x;
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const rnd=i=>{const x=sin(13.274*i+3.41)*7281.31;return x-Math.floor(x)};
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
const signs=[-1,1],ice='#f6ffff',gold='#ffda71',cream='#fff6cc';
const accents=[
 ['#ff8c18','#fff48b'],['#ff5416','#ffc340'],['#ff238e','#fface6'],
 ['#0871ff','#57faff'],['#4267ff','#7ce9ff'],['#f2a11e','#fff08e'],
 ['#ee173e','#ff745c'],['#ff4272','#ffd8ad'],['#8c2bff','#e387ff'],
 ['#861cd7','#fb74ff'],['#e38a20','#fff2a1'],['#04c982','#cbff52'],
 ['#116bff','#70ffff'],['#7242f9','#c9b4ff']
];
const melee=new Set([1,5,6,9,10,12]);

export function drawDuelFX(c,{id,skill=false,crit=false,kill=false,heal=false,guard=false,origin,dest,time:t,scale=1}){
  if(!accents[id]||!Number.isFinite(t)||t<-.98||t>.96)return;
  const s=Number.isFinite(scale)&&scale>0?scale:1;
  const X=(dest.x-origin.x)/s,Y=(dest.y-origin.y)/s;
  const aid=heal||skill&&[0,2,5,7].includes(id);
  const [dark,light]=accents[id],meleeHit=melee.has(id)&&!aid;
  const start=skill?-.78:-.48,fire=meleeHit?(skill?-.265:-.16):(skill?-.31:-.24);
  const step=(a,b)=>clamp((t-a)/(b-a)),ease=(a,b)=>smooth((t-a)/(b-a));
  const window=(a,b,d,e)=>ease(a,b)*(1-ease(d,e));
  const charge=ease(start,fire),p=step(fire,0),rise=1-pow(1-step(0,.54),2.25);
  const energy=(skill?1:.72)*(crit?1.14:1)*(kill?1.09:1);
  const wind=window(start,start+.193,fire-.035,fire+.131);
  const flight=window(fire-.054,fire+.025,-.02,.075);
  const tail=window(fire-.042,fire+.077,.01,skill?.33:.21);
  const aftermath=window(-.018,.012,.074,skill?.78:.51);
  const seed=i=>rnd(i+id*79+(skill?313:0));
  function alpha(k,fn){
    if(k<=.002)return;
    const before=c.globalAlpha;c.globalAlpha=before*clamp(k);fn();c.globalAlpha=before;
  }
  function local(x,y,a,sx,sy,fn){
    c.save();c.translate(x,y);c.rotate(a);c.scale(sx,sy);fn();c.restore();
  }
  function path(points,color,width=1,fill=false){
    if(points.length<2)return;
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    if(fill){c.closePath();c.fillStyle=color;c.fill()}
    else {c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  }
  const poly=(pts,col)=>path(pts,col,1,true);
  const line=(x,y,u,v,col=ice,w=1)=>path([[x,y],[u,v]],col,w);
  function oval(x,y,rx,ry,col=ice,w=1,a=0,b=TAU,rot=0){
    c.beginPath();c.ellipse(x,y,abs(rx),abs(ry),rot,a,b);
    if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}else{c.fillStyle=col;c.fill()}
  }
  function glow(x,y,r,col=light,k=.55){
    if(r<.6||k<=.002)return;
    alpha(k,()=>{
      const gr=c.createRadialGradient(x,y,0,x,y,r);
      gr.addColorStop(0,col);gr.addColorStop(.22,col+'bc');gr.addColorStop(.51,col+'4e');gr.addColorStop(1,col+'00');
      c.fillStyle=gr;c.fillRect(x-r,y-r,2*r,2*r);
    });
  }
  function flare(x,y,r,col=cream,a=0,rw=1){
    if(r<.6)return;
    local(x,y,a,r*rw,r,()=>poly([[-1,0],[-.115,-.085],[0,-1],[.115,-.085],[1,0],[.115,.085],[0,1],[-.115,.085]],col));
  }
  function neon(pts,col=light,w=3){
    path(pts,col+'28',w*5);path(pts,col+'7c',w*2.5);path(pts,col,w*1.39);path(pts,ice,max(.74,w*.49));
  }
  function ring(x,y,rx,ry,color=light,w=2,a=0,b=TAU,rot=0){
    oval(x,y,rx,ry,color+'28',w*6,a,b,rot);oval(x,y,rx,ry,color+'af',w*2,a,b,rot);
    oval(x,y,rx,ry,ice,w*.69,a,b,rot);
  }
  function beam(x,y,u,v,w,color=light){
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1;
    local(x,y,atan2(dy,dx),len,w,()=>{
      const grad=c.createLinearGradient(0,0,1,0);
      grad.addColorStop(0,color+'00');grad.addColorStop(.8,color);grad.addColorStop(1,ice);
      poly([[0,0],[.89,-.5],[1,0],[.89,.5]],grad);
    });
  }
  // A tapered, direction-aware strip. The local normal follows curved paths.
  function stroke(at,width,col,n=35){
    const center=seq(n,at),left=[],right=[];
    for(let j=0;j<=n;j++){
      const a=center[max(0,j-1)],b=center[min(n,j+1)],dx=b[0]-a[0],dy=b[1]-a[1];
      const d=width(j/n,j)/(Math.hypot(dx,dy)||1),[x,y]=center[j];
      left.push([x-d*dy,y+d*dx]);right.push([x+d*dy,y-d*dx]);
    }
    poly(left.concat(right.reverse()),col);
  }
  function comet(at,u,len=.36,w=12,col=light){
    const head=clamp(u),from=max(0,head-len);
    if(head<=from)return;
    const trace=q=>at(mix(from,head,q));
    stroke(trace,q=>w*q*1.48,col+'3a',20);
    stroke(trace,q=>w*q*.76,col+'cd',20);
    stroke(trace,q=>w*q*.29,ice,20);
  }
  function orbit(x,y,r,phase,k,col=light,ratio=.32){
    for(const d of signs){
      const a=phase+(d<0?PI:0);
      ring(x,y,r,r*ratio,col,1.5,a,a+2.3*k);
      flare(x+r*cos(a),y+r*ratio*sin(a),10*k,cream,phase);
    }
  }
  function gliss(x,y,r,num,col=light){
    for(let i=0;i<num;i++){
      const ph=seed(20+i),q=(t*1.42+ph+5)%1,a=ph*TAU*2+.38*q;
      const d=r*(1-q*.92),u=x+d*cos(a),v=y+.78*d*sin(a);
      alpha(sin(PI*q),()=>beam(u,v,u-19*cos(a),v-14*sin(a),2+4*seed(i),col));
    }
  }
  function symbol(x,y,size,sides,col,a=0,w=2){
    path(seq(sides,k=>[x+size*cos(a+k*TAU),y+size*sin(a+k*TAU)]),col,w);
  }
  function sparks(x,y,count,r,c1=light,c2=cream,gravity=160){
    for(let i=0;i<count;i++){
      const lag=.082*seed(160+i),u=clamp((t+.013-lag)/(.35+.45*seed(i)));
      if(!u||u===1)continue;
      const a=TAU*seed(60+i),dist=r*(.28+.94*seed(91+i)),z=dist*(1-(1-u)**2);
      const xx=x+cos(a)*z,yy=y+sin(a)*z*.76+gravity*u*u;
      const col=i%3?c1:c2;
      alpha(1-smooth((u-.28)/.72),()=>{
        if(i%4===0)flare(xx,yy,4+9*seed(i+7),col,t*4);
        else beam(xx-cos(a)*(1-u)*27,yy-sin(a)*(1-u)*20-gravity*u*.13,xx,yy,2+4*seed(i+4),col);
      });
    }
  }
  function bolt(a,b,k,num=12,col=light,w=2.9){
    const j=Math.floor((t+2)*26);
    const pts=seq(num,(u,i)=>[mix(a[0],b[0],u)+sin(PI*u)*k*.45*(seed(i+j)-.5),
      mix(a[1],b[1],u)+sin(PI*u)*k*(seed(2*i-j)-.5)]);
    neon(pts,col,w);
  }
  function sweep(at,w,col=light){
    stroke(at,u=>w*1.6*sin(PI*u),col+'37');
    stroke(at,u=>w*.83*sin(PI*u),col);
    stroke(at,u=>w*.43*sin(PI*u),ice);
  }
  function staffNote(x,y,s,a=0,col=cream){
    local(x,y,a,s,s,()=>{
      oval(-4,0,10,6,col,0,0,TAU,-.35);line(4,-2,4,-32,col,3.6);
      c.beginPath();c.moveTo(2,-33);c.bezierCurveTo(13,-26,26,-24,12,-11);c.quadraticCurveTo(20,-22,3,-23);
      c.fillStyle=col;c.fill();
    });
  }
  function jewelCard(x,y,size,a,phase){
    const hw=.51+.49*abs(cos(phase));
    local(x,y,a,size*hw,size,()=>{
      glow(0,0,53,'#a977ff',.56);
      const pts=[[-14,-27],[14,-27],[18,-23],[18,23],[14,27],[-14,27],[-18,23],[-18,-23],[-14,-27]];
      const g=c.createLinearGradient(-7,-22,5,27);
      g.addColorStop(0,'#3e216f');g.addColorStop(.58,'#8d53d6');g.addColorStop(1,'#1a1e65');
      poly(pts,g);path(pts,gold,2.3);
      path([[-14,-17],[0,-23],[14,-17],[14,17],[0,23],[-14,17],[-14,-17]],'#ffda9a',.8);
      oval(0,0,10,10,gold,1);
      flare(0,0,14,gold,PI/4);flare(0,0,18,ice,0,.83);
    });
  }

  c.save();
  try{
    c.translate(origin.x,origin.y);c.scale(s,s);c.lineCap='round';c.lineJoin='round';
    c.globalCompositeOperation='source-over';
    const focus=min(78,max(8,X*.124));
    alpha(wind,()=>{
      glow(focus,-8,57+64*charge,dark,.63);
      glow(focus,-8,32+32*charge,light,.82);
      gliss(focus,-8,skill?156:94,skill?23:12);
      flare(focus,-8,12+42*charge,ice,t*2,1.3);
      if(skill){
        orbit(26,158,122*charge,t*5,1,dark,.21);
        if(id===3||id===4||id===10){
          const r=78-31*charge;
          for(let i=0;i<3;i++){
            const a=t*4+i*TAU/3;
            ring(focus,-8,r,r,light,1.4,a,a+1.51);
            flare(focus+r*cos(a),-8+r*sin(a),8,gold);
          }
          if(id===3)symbol(focus,-8,r*.81,3,light,t*4,2);
        }else if(id===8||id===9){
          for(let j=0;j<3;j++){
            const u=(t*1.9+2+j/3)%1;
            alpha(sin(PI*u),()=>ring(focus+85*(1-u),-8,18-13*u,88-60*u,light,2));
          }
        }
      }
    });
    switch(id){
      case 0:{ // Amber soup arcs and upward spiralling restorative steam
        const stream=(u,j)=>[mix(focus,X,u),Y*u-(skill?108:64)*4*u*(1-u)+j*19*sin(PI*u)];
        alpha(wind,()=>{
          const h=charge*TAU;
          orbit(0,-118,85,h,charge,gold);
          for(let i=0;i<5;i++)oval(85*cos(h+i*1.25),-118+24*sin(h+i*1.25),6,6,cream,0);
        });
        alpha(tail,()=>{
          for(let j=-1;j<=1;j++){
            const u=clamp(p-.043*abs(j));
            comet(v=>stream(v,j),u,.62,j?5:15,j?gold:'#ffab1f');
            const [x,y]=stream(u,j),r=j?8:20*energy;
            glow(x,y,r*2.3,gold);oval(x,y,r,r*.85,'#ff9816',0);oval(x,y,r,r*.85,'#fff3ae',2.2);
            oval(x-.29*r,y-.29*r,r*.32,r*.2,ice,0);
          }
        });
        alpha(aftermath,()=>{
          for(let j=0;j<11;j++){
            const a=j*2.39,z=(57+87*seed(j))*rise;
            const x=X+z*cos(a),y=Y+z*.45*sin(a)-285*rise*(1-rise);
            oval(x,y,8-j%5,11-j%6,gold,0);oval(x-2,y-2,1.8,2.1,ice,0);
          }
          if(skill)for(const side of signs){
            const steam=u=>[X+side*(71+26*sin(11*u-5*t)),Y+113-292*u];
            sweep(steam,5,'#69ffd5');
          }
        });
        break;
      }
      case 1:{ // A fast forehand or a descending, incandescent smash
        alpha(wind,()=>{
          orbit(8,134,65+90*charge,8*t,charge,'#ff7d21',.23);
          if(skill)for(let i=0;i<11;i++){
            const v=(t*2.8+i*.621+3)%1,x=-45+i*11;
            alpha(sin(PI*v),()=>beam(x,139-v*104,x+17,27-v*104,5,gold));
          }
        });
        alpha(tail,()=>{
          const head=clamp(p+.042),hit=(u)=>skill?
            [mix(26,X,u)+66*sin(PI*u),mix(-161,Y,u)-97*sin(PI*u)]:
            [mix(15,X,u),mix(62,Y,u)-57*sin(PI*u)];
          for(let j=0;j<8;j++){
            const path=u=>{const [x,y]=hit(u);return [x+(seed(j)-.5)*53*(1-u),y+(seed(j+8)-.5)*102*(1-u)]};
            comet(path,head,.34+.47*seed(j),j?6:29,j%2?gold:dark);
          }
          const [x,y]=hit(head);glow(x,y,60,dark,.88);flare(x,y,32,cream,p*5);
          oval(x,y,14,14,cream,0);
        });
        alpha(aftermath,()=>{
          const w=energy*(64+151*rise);
          ring(X,Y+80,w,w*.218,'#ff7616',4);
          for(let i=0;i<13;i++){
            const a=PI*(1.07+.86*seed(i)),d=(71+144*seed(i+15))*energy;
            beam(X+28*cos(a),Y+72+28*sin(a),X+d*cos(a),Y+72+d*sin(a),8+16*seed(i),i%2?gold:dark);
          }
          if(skill)for(let i=0;i<3;i++){
            const a=TAU*i/3+t*8;
            flare(X+61*cos(a),Y-130+14*sin(a),16,gold,t*6);
          }
        });
        break;
      }
      case 2:{ // Eighth notes travel along a continuous five-line stave
        alpha(window(start,-.34,.11,.64),()=>{
          const progress=smooth((t-start)/(-start));
          const end=clamp(progress*1.04),begin=clamp(t*1.1);
          const wave=(u,j=0)=>[u*X,Y*u-22+(skill?57:26)*sin(7*u-5*t)+j*(6+3*sin(PI*u))];
          for(let j=-2;j<=2;j++){
            const pts=seq(43,v=>wave(mix(begin,end,v),j));
            path(pts,'#ff38ac48',8);path(pts,j%2?light:'#fff6fc',1.85);
          }
          for(let i=0;i<(skill?13:6);i++){
            const q=(i*.147+t*.55+2)%1;if(q<begin||q>end)continue;
            const [x,y]=wave(q,i%3-1);glow(x,y,29,dark,.83);
            staffNote(x,y,.64+.23*sin(7*q+t*4),-.2+.27*sin(7*q),i%3?ice:gold);
          }
        });
        alpha(flight,()=>staffNote(mix(focus,X,p),mix(-34,Y,p)-28*sin(PI*p),1.15,-.3));
        alpha(aftermath,()=>{
          const r=(42+89*rise)*energy;
          for(let i=0;i<7;i++){
            const a=i*TAU/7+t*2.2;
            staffNote(X+r*cos(a),Y+r*sin(a)-88*rise,.8+.45*seed(i),sin(a)*.45,i%2?light:ice);
          }
        });
        break;
      }
      case 3:{ // Calibrated focusing gates and a blue triangular bolt
        alpha(window(start,-.332,.044,.384),()=>{
          const count=skill?3:1;
          for(let i=0;i<count;i++){
            const q=(i+1)/(count+1),x=q*X,y=q*Y-17*(1-q);
            const r=(51+i*21)*smooth(charge*1.52-i*.24);
            if(r<1)continue;
            local(x,y,0,.36,1,()=>{
              ring(0,0,r,r,light,2.3);oval(0,0,r*.84,r*.84,light,1);
              symbol(0,0,r,3,'#b6ffff',t*4+i,2);
              for(let j=0;j<24;j++){
                const a=j*TAU/24-t*3,R=r+(j%3?4:10);
                line(r*cos(a),r*sin(a),R*cos(a),R*sin(a),light,1.8);
              }
            });
            glow(x,y,95,light,.72*clamp(1-abs(p-q)*5));
          }
        });
        alpha(tail,()=>{
          const at=u=>[mix(focus,X,u),mix(-17,Y,u)];comet(at,p,.77,21*energy,dark);
          for(const d of signs)comet(u=>{const [x,y]=at(u);return [x,y+d*15*sin(u*PI)]},p,.58,3,light);
          const [x,y]=at(p);
          local(x,y,atan2(Y+17,X-focus),energy,energy,()=>{
            const tip=[[19,0],[-60,-27],[-39,-6],[-106,0],[-39,6],[-60,27],[19,0]];
            poly(tip,light);path(tip,ice,3);
            poly([[16,0],[-48,-7],[-28,0],[-48,7]],ice);
          });
        });
        alpha(aftermath,()=>{
          for(let i=0;i<11;i++){
            const a=i*2.4,r=rise*(45+117*seed(i));
            symbol(X+r*cos(a),Y+r*sin(a),6+13*seed(i+31),3,i%2?light:ice,a+6*t,2);
          }
        });
        break;
      }
      case 4:{ // Two true compass arcs meet on the cut
        if(skill)alpha(window(start,-.51,.044,.512),()=>{
          const r=137,d=72,h=sqrt(r*r-d*d);
          local(X,Y,-.182,1,1,()=>{
            for(const side of signs){
              const a=-PI/2,u=ease(start+(side+1)*.051,-.104);
              ring(side*d,0,r,r,light,2,a,a+TAU*u);
              line(side*d-6,0,side*d+6,0,ice,1.5);line(side*d,-6,side*d,6,ice,1.5);
              line(side*d,0,side*d+cos(a+TAU*u)*r,sin(a+TAU*u)*r,light,.92);
              flare(side*d+cos(a+TAU*u)*r,sin(a+TAU*u)*r,9,cream);
              if(t>-.18)flare(0,side*h,24*ease(-.18,-.07),gold,t*5);
            }
            const k=ease(-.113,.024);
            if(k>0)neon([[0,-h-96],[0,-h-96+2*(h+96)*k]],light,3+17*window(-.061,0,.033,.189));
          });
        });
        alpha(tail,()=>{
          const at=u=>[mix(focus,X,u),mix(-8,Y,u)-29*sin(PI*u)];
          const [x,y]=at(p);comet(at,p,.54,8);
          sweep(u=>[x+74*(cos(2.66*(u-.5))-1),y+74*sin(2.66*(u-.5))],11,light);
        });
        break;
      }
      case 5:{ // Gavel traced in gold, or a raised honeycomb globe
        if(!skill){
          alpha(tail,()=>{
            const strike=u=>[mix(23,X,u)+44*sin(PI*u),mix(-104,Y,u)-41*sin(PI*u)];
            comet(strike,p,.84,20,gold);const [x,y]=strike(p);
            local(x,y,p*1.19-.72,1,1,()=>{
              poly([[-33,-14],[33,-14],[33,14],[-33,14]],gold);
              for(const j of [-29,-21,21,29])line(j,-16,j,16,ice,4);
            });
          });
          alpha(aftermath,()=>ring(X,Y+63,46+rise*116,16+rise*21,gold,4));
        }else{
          alpha(window(start,-.451,-.084,.204),()=>{
            const r=charge*98;
            ring(0,84,r,r*.25,gold,3);
            for(let i=0;i<6;i++){
              const a=i*PI/3+t*2;
              line(r*cos(a),84+r*.25*sin(a),r*cos(a),84+r*.25*sin(a)-42*charge,light,2);
            }
          });
          alpha(tail,()=>{
            comet(u=>[u*X,mix(84,Y,u)-66*sin(PI*u)],p,.69,22,gold);
          });
          alpha(window(-.198,-.011,.324,.884),()=>{
            const r=(82+61*ease(-.171,.124)),q=ease(-.221,.089);
            local(X,Y,0,1,1.13,()=>{
              oval(0,0,r,r,'#ffc94d15',0);
              ring(0,0,r,r,gold,3.5);
              c.save();c.beginPath();c.arc(0,0,r-3,0,TAU);c.clip();
              for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
                const x=(i+.5*(j&1))*42,y=j*36,v=clamp(q*2.05+y/205-.32);
                if(v<=0||x*x+y*y>(r+23)**2)continue;
                const radius=22*v,lit=Math.exp(-abs(y+214*t-36)/42);
                const pts=seq(6,u=>[x+radius*sin(u*TAU),y+radius*cos(u*TAU)]);
                alpha(.053+.26*lit,()=>poly(pts,gold));
                alpha(.32+.66*lit,()=>path(pts,cream,1.5));
              }
              c.restore();
              orbit(0,0,r+12,t*2.8,1,light,.23);
              flare(.704*r,-.711*r,32,ice);
            });
          });
        }
        break;
      }
      case 6:{ // Dry-brush circle, ragged black strokes and a carved red seal
        function inkStroke(at,width){
          stroke(at,(q,j)=>width*(.75+.37*seed(j))*pow(sin(PI*q),.48),'#ff3217',52);
          stroke(at,(q,j)=>width*(.67+.31*seed(j+7))*pow(sin(PI*q),.56),'#120d19',53);
          for(let j=-4;j<=4;j++){
            const offset=width*j*.249;
            const route=seq(27,u=>{
              const [x,y]=at(u),[nx,ny]=at(u+.001),a=atan2(ny-y,nx-x);
              const w=(offset+4*seed(j*51+u))*sin(PI*u);
              return [x-w*sin(a),y+w*cos(a)];
            });
            path(route,abs(j)>2?'#21101c':j===0?'#ff6441':'#a80e2e',j===0?2.6:1.24);
          }
        }
        if(skill)alpha(window(-.693,-.426,.035,.51),()=>{
          const end=ease(-.624,-.102);
          inkStroke(u=>{
            const a=TAU*(u*end-.214),r=111+15*u;
            return [X+r*cos(a),Y+r*sin(a)];
          },13);
        });
        alpha(window(fire,-.04,.091,.398),()=>{
          const k=ease(fire,.015);
          const slash=u=>skill?[X+44-87*u*k,Y-208+432*u*k]:
            [mix(12,X+123,u*k),mix(37,Y-59,u*k)+24*sin(PI*u*k)];
          inkStroke(slash,skill?28:19);
          const [x,y]=slash(1);glow(x,y,61,'#ff3a12',.63);
        });
        alpha(aftermath,()=>{
          for(let j=0;j<24;j++){
            const a=j*2.41,r=rise*(69+151*seed(j));
            oval(X+cos(a)*r,Y+sin(a)*r+25*rise*rise,2+6*seed(j),1+4*seed(j+33),j%3?'#1b0e17':dark,0,0,TAU,a);
          }
        });
        if(skill)alpha(window(.053,.118,.362,.712),()=>{
          const size=1+.62*(1-ease(.05,.142));
          local(X+63,Y+31,-.17,size,size,()=>{
            const pts=[[-35,-36],[36,-35],[35,35],[-36,36],[-35,-36]];
            poly(pts,'#b61128');path(pts,'#ff4523',3);
            for(let j=0;j<5;j++){
              const a=j*TAU/5-PI/2;
              oval(15*cos(a),15*sin(a),10,6,cream,0,0,TAU,a);
            }
            oval(0,0,4,4,cream,0);path(pts.map(([x,y])=>[x*.85,y*.85]),cream,2);
          });
        });
        break;
      }
      case 7:{ // Illuminated paper, quill strokes and petals
        function page(x,y,angle,k){
          local(x,y,angle,k,k,()=>{
            const shape=[[-13,-17],[10,-20],[17,-13],[14,17],[-10,19],[-16,10],[-13,-17]];
            poly(shape,cream);path(shape,'#ffbd8c',1.3);
            for(let i=-2;i<=2;i++)line(-8,i*4,i===2?1:8,i*4-1,'#cf8868',1);
          });
        }
        alpha(wind,()=>{
          for(let i=-2;i<3;i++){
            const x=focus+i*20*charge;
            beam(x,66,x+i*39*charge,-83-28*charge,17,gold);
          }
        });
        alpha(window(fire-.061,fire+.034,.059,.374),()=>{
          const n=skill?7:3;
          for(let i=0;i<n;i++){
            const q=clamp(p-.046*i+max(0,t)*2.5);
            const curve=u=>[mix(focus,X,u),Y*u+sin(u*PI)*(-114+27*i)+19*sin(12*u+i)*sin(PI*u)];
            comet(curve,q,.38,i?4:11,i%2?light:'#fe829e');
            const [x,y]=curve(q);page(x,y,4*q+i,.57+.37*seed(i));
          }
        });
        alpha(aftermath,()=>{
          for(let j=0;j<21;j++){
            const x=X+rise*(seed(j)-.5)*231+sin(t*6+j)*26;
            const y=Y+91-(106+172*seed(j+19))*rise;
            local(x,y,j+t*4,1,1,()=>{
              poly([[-10,0],[-2,-5],[5,-4],[13,0],[4,4],[-3,4]],j%2?'#ff849b':cream);
              line(-8,0,6,0,ice,.83);
            });
          }
          if(skill){
            const r=100+rise*41;
            for(const d of signs){
              const at=u=>[X+d*r*sin(PI*.9*u),Y+91-232*u];
              sweep(at,7,light);
              for(let j=0;j<7;j++){
                const [x,y]=at(.13+j*.115);
                oval(x+d*14,y-6,21,5,cream,0,0,TAU,-.67*d);
              }
            }
          }
        });
        break;
      }
      case 8:{ // Three sonic rings accelerating out of a megaphone
        alpha(window(start,-.31,.053,.277),()=>{
          for(let i=0;i<3;i++){
            const u=clamp((t-fire-.061*i)/(-fire)),x=mix(focus,X,u);
            const r=charge*(32+u*79)*(1-i*.095);
            ring(x,mix(-11,Y,u),.324*r,r,i%2?light:'#ad58ff',5-i);
            oval(x,mix(-11,Y,u),.276*r,.892*r,light,1.28);
          }
          const u=clamp(p+.02),trail=seq(94,v=>{
            const q=u*v,r=sin(PI*v)*(15+31*p);
            return [mix(focus,X,q),mix(-11,Y,q)+r*sin(14*TAU*q-t*19)*(.52+.48*sin(q*14))];
          });
          if(p>0)neon(trail,light,1.84);
        });
        if(skill)alpha(window(fire+.033,fire+.119,.016,.201),()=>{
          const x=mix(focus,X,p),y=mix(-11,Y,p);
          local(x,y,0,1,1,()=>{
            glow(0,0,92,dark,.79);
            c.beginPath();c.moveTo(-23,28);c.bezierCurveTo(-82,12,-51,-42,0,-38);
            c.bezierCurveTo(76,-38,68,41,2,36);c.lineTo(-36,49);c.closePath();
            c.fillStyle='#6522a4ce';c.fill();c.strokeStyle=light;c.lineWidth=4;c.stroke();
            for(let i=-3;i<=3;i++){
              const h=6+13*abs(cos(17*t+i*1.65));line(i*9,-h,i*9,h,ice,4);
            }
          });
        });
        alpha(aftermath,()=>{
          for(let i=0;i<3;i++){
            const r=(61+130*rise)*(1-i*.21);
            ring(X,Y,r*.64,r,light,3-i*.74,-1.77,1.77);
          }
          if(skill)for(const d of signs){
            const u=ease(.033,.402);
            comet(q=>[X+143*q,Y+d*(101*q+37*sin(PI*q))],u,.5,8,light);
          }
        });
        break;
      }
      case 9:{ // Rectangular impedance waves followed by a bass drop
        alpha(wind,()=>{
          for(let i=-6;i<=6;i++){
            const x=focus+i*14,h=(14+58*abs(sin(i*.68+t*9)))*charge;
            beam(x,126,x,126-h,8,light);
          }
        });
        alpha(tail,()=>{
          const x=mix(focus,X,p),y=mix(skill?90:4,Y,p);
          for(let j=0;j<3;j++){
            const u=x-17*j,r=68+p*28;
            neon([[u-22,y-r],[u+12,y-r*.63],[u+12,y+r*.63],[u-22,y+r]],j?light:'#ffbdff',4-j);
          }
        });
        alpha(aftermath,()=>{
          for(let j=0;j<3;j++){
            const r=(82+rise*204)*(1-j*.215);
            ring(X,Y+107,r,r*.29,j%2?light:'#a551ff',4-j);
          }
          for(let j=-10;j<=10;j++){
            const x=X+j*18,h=(116+74*abs(cos(j*13.71+t*14)))*sin(PI*(j+11)/22)*(1-.61*rise);
            const bottom=Y+111+11*sin(j*.23);
            beam(x,bottom,x,bottom-h,10,light);
            if(skill)for(let i=0;i<h;i+=12){
              c.fillStyle=i>h*.72?'#ffcfffbe':'#d939ff8f';c.fillRect(x-5,bottom-i,10,6);
            }
          }
          if(skill)orbit(X,Y-121,52,t*7,1,cream,.27);
        });
        break;
      }
      case 10:{ // Crossed bronze strokes and a helical timeline
        if(skill)alpha(window(-.59,-.24,.129,.589),()=>{
          const r=94+27*rise;
          orbit(X,Y,r,t*2.5,1,gold,1);
          for(let j=0;j<48;j++){
            const a=TAU*j/48+t*.67,d=j%4?7:16;
            line(X+r*cos(a),Y+r*sin(a),X+(r-d)*cos(a),Y+(r-d)*sin(a),j%4?light:ice,j%4?1:3);
          }
          for(let i=0;i<2;i++)line(X,Y,X+.63*r*cos(t*(i?9:4)+i),Y+.63*r*sin(t*(i?9:4)+i),gold,3.1);
        });
        for(const d of signs){
          const delay=d>0?.04:0;
          alpha(window(fire+delay,-.03+delay,.061+delay,.293+delay),()=>{
            const k=ease(fire+delay,.016+delay);
            const cut=u=>[X-141+279*u*k,Y+d*(117-239*u*k+18*sin(PI*u*k))];
            sweep(cut,13*energy,'#ff9d2b');neon(seq(19,cut),light,2.3);
          });
        }
        if(skill)alpha(aftermath,()=>{
          const spiral=u=>[X+126*sin(15*u-t*4),Y+134-245*u+24*cos(15*u-t*4)];
          stroke(spiral,u=>9*sin(u*PI),'#ffd26ab2',66);
          path(seq(84,spiral),cream,2);
          for(let j=0;j<38;j++){
            const [x,y]=spiral(j/38);line(x,y-5,x,y+5,gold,1.7);
          }
        });
        break;
      }
      case 11:{ // Reagent in a thrown test tube or round-bottom bottle
        const arc=u=>[mix(focus,X,u),mix(-23,Y,u)-(skill?159:93)*4*u*(1-u)];
        alpha(window(start,-.34,.015,.203),()=>{
          const [x,y]=arc(p),r=energy*1.12*charge;
          if(t<fire)for(let j=0;j<9;j++){
            const u=(t*1.5+seed(j)+2)%1,v=x+sin(11*u+7*j)*26,z=y-u*108;
            alpha(sin(PI*u),()=>{
              oval(v,z,2+u*6,2+u*6,light,1.6);
              flare(v-3,z-3,4,cream);
            });
          }
          comet(arc,p,.57,19,'#51ff79');
          for(let i=0;i<11;i++){
            const [u,v]=arc(max(0,p-.031*i));
            oval(u+11*sin(3*i+t*4),v-i*4,2+5*seed(i),2+5*seed(i),light,1.72);
          }
          if(r<.02)return;
          local(x,y,TAU*p+.412,r,r,()=>{
            glow(0,0,54,'#93ff24',.87);
            c.fillStyle='#2c995c';c.fillRect(-8,-31,16,skill?26:53);
            c.strokeStyle=ice;c.lineWidth=2.1;c.strokeRect(-8,-31,16,skill?26:53);
            line(-11,-31,11,-31,gold,5);
            if(skill){
              oval(0,6,22,22,'#0b9444',0);oval(0,6,22,22,ice,2.7);
              oval(0,5,18,18,'#c1ff3e',0,0,PI);
              oval(-9,-5,5,3,ice,0,0,TAU,-.7);
            }else{
              c.fillStyle=light;c.fillRect(-6,-6,12,26);
            }
          });
        });
        alpha(aftermath,()=>{
          for(let i=0;i<13;i++){
            const a=TAU*i/13,r=(61+112*seed(i))*rise*energy;
            const x=X+r*cos(a),y=Y+r*sin(a)*.77-82*rise;
            glow(x,y,53+18*seed(i+9),i%3?'#45f899':'#cffe2c',.47);
            const size=(4+18*seed(i))*energy;
            oval(x,y,size,size,light,1.43);oval(x-size*.38,y-size*.44,2,2,cream,0);
          }
          if(skill)for(let j=0;j<4;j++){
            const a=1.572*j+.43,r=81+89*rise,x=X+r*cos(a),y=Y+.79*r*sin(a)-4;
            for(const d of signs){
              const v=t*2+a+d;
              line(x,y,x+31*cos(v),y+31*sin(v),ice,2.14);
              oval(x+31*cos(v),y+31*sin(v),6,6,gold,0);
            }
            oval(x,y,9,9,light,0);oval(x-2,y-3,3,3,ice,0);
          }
        });
        break;
      }
      case 12:{ // Charged gauntlets, forked blue arcs and a magnetic barrier
        alpha(wind,()=>{
          for(const d of signs){
            const x=focus+d*(98-61*charge);
            glow(x,13,60,light,.87);bolt([x,13],[focus,-21],42,8);
          }
        });
        alpha(window(fire,-.051,.084,.391),()=>{
          const u=ease(fire,.007);
          for(const d of signs){
            const end=[mix(focus,X,u),mix(d*42,Y,u)];
            bolt([focus,32*d],end,42+30*u,13,d>0?light:'#5b8cff',d>0?4:2);
            if(skill)bolt([focus,63*d],[focus+108,-63*d],31,10,light,2.8);
          }
        });
        if(skill)alpha(window(fire,.015,.319,.801),()=>{
          for(const side of signs){
            const loops=u=>[focus+122*sin(PI*u),side*(132-257*u)];
            neon(seq(34,loops),light,3.1);
            for(let k=0;k<5;k++){
              const i=k*.186;
              bolt(loops(i),loops(i+.181),22,5,ice,1.12);
            }
          }
          orbit(focus,25,125,t*5,1,light,.23);
        });
        alpha(aftermath,()=>{
          for(let i=0;i<9;i++){
            const a=TAU*i/9+t*.41,b=a+.23,r=(41+111*rise)*energy;
            const tip=[X+r*cos(a),Y+r*sin(a)];
            bolt([X+.3*r*cos(b),Y+.3*r*sin(b)],tip,41,7,light,2.5);
            if(i%2)bolt(tip,[X+r*1.26*cos(b),Y+r*1.26*sin(b)],22,4,light,1.4);
          }
        });
        break;
      }
      case 13:{ // Karuta fan splitting into three independent flight paths
        const count=skill?3:1;
        for(let j=0;j<count;j++){
          const d=skill?j-1:0,u=clamp(p-.071*abs(d)+max(0,t)*3.8);
          const flightPath=q=>[mix(focus+65*d*charge,X+31*d,q),
            mix(skill?(-105+22*abs(d))*charge:-24,Y+36*d,q)+4*q*(1-q)*(d*91-22)];
          alpha(window(start,start+.26,.023,.208),()=>{
            comet(flightPath,u,.47,13,d?light:gold);
            const [x,y]=flightPath(u);
            jewelCard(x,y,.23+charge*.89,u*TAU+d*.49,PI*3*u);
          });
        }
        alpha(aftermath,()=>{
          for(let j=0;j<9;j++){
            const a=j*2.4+t*.8,r=(43+132*rise)*energy;
            const x=X+r*cos(a),y=Y+.75*r*sin(a);
            if(skill&&j%3===0)jewelCard(x,y,.51+t*.26,TAU*t+j,9*t);
            else flare(x,y,13+9*seed(j),j%2?gold:light,t*2);
          }
        });
        break;
      }
    }

    // Impact and release. A friendly cast rises gently. Crit and knockout
    // accents extend beyond the normal impact without a screen-wide flash.
    if(aid){
      alpha(window(-.105,.023,.192,.9),()=>{
        glow(X,Y,166,id===2?dark:id===5?gold:'#52ffd3',.47);glow(X,Y,102,cream,.51);
        orbit(X,Y+98-209*rise,118,3*t,1,light,.28);
        for(let i=0;i<17;i++){
          const u=(seed(i+95)+t*1.035+2)%1,x=X+213*(seed(i)-.5),y=Y+116-308*u;
          alpha(sin(PI*u),()=>{
            beam(x,y+58,x,y,5,id===2||id===5?light:'#a9ffd7');flare(x,y,7+16*seed(i+57),i%3?ice:gold);
          });
        }
      });
    }else{
      const flash=window(-.051,-.003,.015,.187);
      const punch=window(-.024,.002,.039,.288);
      alpha(flash,()=>{
        glow(X,Y,205*energy,dark,.88);glow(X,Y,112*energy,light,.93);
        const direction=[.37,.93,.18,.03,-1.39,.73,-1.31,.37,0,.073,-.693,.218,-.288,-.55][id];
        flare(X,Y,119*energy,cream,direction,1.95);flare(X,Y,88*energy,ice,direction+.864,1.43);
        glow(X,Y,67*energy,ice,.88);
      });
      alpha(punch,()=>{
        for(let j=0;j<(crit?23:13);j++){
          const a=seed(j+10)*TAU,r=(56+115*seed(j+33))*energy*(.71+rise);
          beam(X+r*cos(a),Y+.8*r*sin(a),X+9*cos(a),Y+8*sin(a),3+6*seed(j),j%2?light:cream);
        }
        if(crit||kill){
          local(X,Y,-.47,1,1,()=>{
            for(const side of signs)beam(side*396*energy,0,0,0,19,side>0?ice:gold);
          });
        }
      });
      if(t>=0){
        const wave=step(0,skill?.43:.291);
        alpha(.83*(1-wave),()=>{
          const r=energy*(23+184*sqrt(wave));
          ring(X,Y,r,.85*r,light,2.02,-1.48,1.21,-.35);
          oval(X,Y,r*.94,.79*r,cream,1.63,1.69,4.21,-.35);
        });
        sparks(X,Y,skill?29:16,energy*206,light,cream);
        if(kill)sparks(X,Y,18,293,gold,ice,66);
      }
    }
    if(guard&&!(id===5&&skill))alpha(window(-.13,.018,.233,.67),()=>{
      const r=73+39*rise;ring(X,Y,r,r*1.25,'#8eeaff',3);
      for(let j=0;j<6;j++){
        const a=TAU*j/6+t*.45;symbol(X+r*cos(a),Y+1.25*r*sin(a),12,6,'#d8ffff',a,2);
      }
    });
  }finally{
    c.restore();
  }
}
