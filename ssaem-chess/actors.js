import * as TH from './three.js';
import {T} from './battle.js?v=faculty16';
import {skeleton,plinth,rest,frames} from './skeleton.js?v=faculty16';
import {dress} from './avatars.js?v=faculty16';
import {head} from './heads.js?v=faculty16';
import {props} from './props.js?v=faculty16';

export function make(id,star=1){
  const r=skeleton(id,star);
  dress(r,id,star);head(r,id,star);props(r,id,star);plinth(r);
  if(id>=14&&star===3){
    r.orbit=r.root.getObjectByName('orbit');
    if(r.orbit)r.orbit.name='float_orbit';
  }
  return rest(r);
}
// Coordinates are metres relative to the unrotated torso. Wrist angles in degrees.
const rad=Math.PI/180,pi=Math.PI,{sin,cos}=Math;
const A=(x,y,z,p=0,w=0,b=0)=>[x,y,z,p,w,b];
const hip=A(.18,1.04,.127),back=A(.09,.94,-.176),ear=A(.182,1.54,.068),chest=A(.04,1.26,.193);
// Poses match the full-length tier artwork. R = figure's right, viewer's left.
const waits=[
 [A(-.292,1.344,.016,-3,27,-74),hip],
 [A(-.292,1.344,.016,-3,27,-74),hip],
 [A(-.413,1.43,.175,0,0,-39),A(.44,1.215,.24,-40,-12,-43)],
 [A(-.412,1.174,.176,0,-7,3),A(.19,1.025,.078,0,0,8)],
 [A(-.34,1.42,.13,0,0,-2),hip],
 [A(-.322,1.364,.19,0,0,17),A(.32,1.144,.217,1,16,-4)],
 [A(-.406,1.296,.136,157,0,21),A(.464,1.287,.215,-28,0,-44)],
 [A(-.33,1.4,.22,0,0,38),A(.34,1.24,.248)],
 [A(-.29,1.29,.241,-5,-51,-9),hip],
 [A(-.322,1.31,.21,0,0,30),A(.371,1.091,.203,0,16,13)],
 [A(-.37,1.41,.19,0,0,34),A(.397,1.233,.226,0,0,-22)],
 [A(-.294,1.559,.234,0,0,6),hip],
 [A(-.445,.897,.213,57,-12,3),A(.445,.897,.213,57,12,-3)],
 [A(-.359,1.39,.21,0,0,7),A(.45,1.038,.19,-20,0,-34)],
 [A(-.329,.939,.143),A(.379,1.073,.234,-6,29,-6)],
 [A(-.434,1.203,.19,1,7,-9),A(.487,1.282,.205)],
 [A(-.389,1.32,.253,2,-5,1),A(.351,1.134,.27,5,20,-6)],
 [A(-.416,1.153,.219,5,12,12),A(.292,1.064,.254,-20,-4,7)],
 [A(-.39,1.278,.244,28,-7,34),A(.475,1.069,.131)]
];
// Foot placement, hip turn and head attitude for each portrait pose.
const stances=[
 [14,8,-18,-11,-6, 3,-12], [11,15,-19,-11,1, 4,-16], [13,-7,-12,-9,-5, 5,13],
 [12,17,-23,-11,5,-4,-18], [2,10,-17,-8,-6, 4,-14], [-6,-2,-17,-11,-3, 3,-17],
 [7,-3,-18,-8,-5, 4,15], [6,-6,-8,-10,-8, 5,-16], [15,1,10,-22,-7, 5,20],
 [12,11,-18,-6,6,-5,-18], [16,1,-4,-15,4, 5,25], [7,6,12,-24,-5,-6,21],
 [13,12,-15,-11,-4,-4,-18], [16,-3,-13,-9,-6, 5,18],
 [10,12,-14,-9, 4, 1,-12], [3,2,-9,-7,-2,-2,-8], [8,-3,-7,-9, 8,-2,11],
 [17,3,-12,-9, 8,-3,13], [12,9,-5,-12, 6, 3,10]
];
const down=new TH.Vector3(0,-1,0),d=new TH.Vector3(),pole=new TH.Vector3(),elbow=new TH.Vector3(),q=new TH.Quaternion(),eu=new TH.Euler();
function arm(r,side,sign,[x,y,z,rx,ry,rz]){
  const upper=r['upper'+side],fore=r['fore'+side],item=r['gear'+side];
  d.set(x-sign*.20,y-1.31,z);
  const distance=TH.MathUtils.clamp(d.length(),.054,.5348);
  d.normalize();
  const along=(distance*distance+.255**2-.28**2)/(2*distance);
  pole.set(sign*.68,-.94,-.82);
  pole.addScaledVector(d,-d.dot(pole)).normalize();
  elbow.copy(d).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,.255**2-along**2)));
  d.multiplyScalar(distance).sub(elbow).normalize();
  upper.quaternion.setFromUnitVectors(down,elbow.normalize());
  q.setFromUnitVectors(down,d);
  fore.quaternion.copy(upper.quaternion).invert().multiply(q);
  item.quaternion.copy(q).invert().multiply(q.setFromEuler(eu.set(rx*rad,ry*rad,rz*rad,'YXZ')));
}
const clamp=x=>Math.min(1,Math.max(x,0)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
function mix(a,b,x){return a.map((v,i)=>v+(b[i]-v)*x)}
function key(f,initial,end,keys){
  let t=0,a=initial;
  for(const [g,b] of keys){if(f<=g)return mix(a,b,smooth((f-t)/(g-t||1)));t=g;a=b}
  return mix(a,initial,smooth((f-t)/(end-t||1)));
}
export function pose(r,act,frame,variant=0){
  rest(r);
  if(r.string)r.string.scale.x=.18;
  if(r.compass)r.compass.rotation.z=-.335;
  if(r.cards)for(const o of r.cards){o.position.fromArray(o.userData.home);o.rotation.set(0,0,0);o.scale.setScalar(1)}
  if(act==='Rest'){
    if(r.orbit){r.orbit.position.set(0,0,0);r.orbit.scale.setScalar(1)}
    return r;
  }
  const id=r.id,n=frames(id,act),f=Math.max(0,Math.min(n,frame)),phase=f*pi*2/n;
  const window=(a,b,c,d)=>smooth((f-a)/(b-a))*smooth((d-f)/(d-c));
  const [a,b]=waits[id],R=(...ks)=>key(f,a,n,ks),L=(...ks)=>key(f,b,n,ks);
  let right=a,left=b,pitch=0,yaw=0,roll=0,look=0,nod=0,tilt=0,stride=0,bend=0,dip=0,rise=0,shift=0,sway=0;
  let gust=0,walk=0;
  const sweep=sin(phase),pulse=sin(phase/2),turn=cos(phase);
  if(act==='Idle'){
    const h=window(31,39,42,51);
    r.chest.position.y+=.01*sweep;
    yaw=1.3*sweep;tilt=sweep*1.14;sway=.009*sweep;gust=1.6*sweep;
    switch(id){
      case 0:right=mix(a,A(-.28+.091*sin(f*.57),.94,.29,61+9*cos(f*.57),21*sin(f*.57),10),h);nod=16*h;break;
      case 1:tilt=16*h*sin((f-32)*.368);look=9*h*cos((f-32)*.368);break;
      case 2:right=mix(a,A(-.24+.09*cos(f*1.31),1.241+.072*sin(f*1.31),.35,55+24*cos(f*1.31),8,18),h);break;
      case 3:left=mix(b,A(.116,1.52,.161),h);tilt-=5*h;break;
      case 4:r.compass.rotation.z-=h*.67;look=-13*h;break;
      case 5:left=L([36,b],[40,A(.424,1.124,.316,0,20)],[44,A(.41,.72,.32,0,18)],[51,b]);dip=.072*window(40,44,45,51);break;
      case 6:left=mix(b,A(.066,1.512,.159),h);nod=7*h;break;
      case 7:left=mix(b,A(.27,1.035,.331,17,-15,-14+16*sin(.68*f)),h);look=12*h;nod=13*h;break;
      case 8:left=mix(b,A(.2+.025*cos(f*1.24),1.536,.088),h);tilt=4*h;break;
      case 9:right=mix(a,A(-.149,1.21,.277,14,12,41),h);nod=24*h;look=-11*h;break;
      case 10:rise=.032*sweep*sweep;right=[...a];right[3]+=360*smooth((f-31)/18);break;
      case 11:right=[...a];right[5]+=12*sin(phase*3);nod=-18*h;look=-15*h;pitch=-7*h;break;
      case 12:right=mix(a,A(-.137,1.277,.356,0,40),h);left=mix(b,A(.137,1.277,.356,0,-40),h);break;
      case 13:right=mix(a,A(-.27,1.387,.236,0,32*sin(f),36*sin(f*1.3)),h);break;
      case 14:{ // Two knocks on the shield rim.
        const tap=A(-.011,1.18,.284);
        right=R([29,a],[36,A(-.17,1.23,.354)],[39,tap],[42,A(-.102,1.213,.375)],[45,tap],[54,a]);
        left=mix(b,A(.266,1.082,.223,-5,6,-7),window(29,36,45,54));
        look=18*h;nod=12*h;break}
      case 15:left=mix(b,A(.104,1.535,.143),h);nod=10*h;tilt-=6*h;break;
      case 16:
        right=mix(a,A(-.34,1.417,.287,-6,-12,-7),h);right[1]+=.024*sin(phase*2);
        left=mix(b,A(.305,1.105,.306,16,20,-2),h);look=-24*h;tilt+=9*h;nod=-6*h;break;
      case 17:
        right=mix(a,A(-.203,1.309,.386,0,1,-109),h);right[5]+=5*h*sin(f*1.12);
        left=mix(b,A(.253,1.049,.279,-32,-5,9),h);nod=23*h;look=12*h;break;
      case 18:
        right=mix(a,A(-.348,1.148,.268,-4,18,6),h);right[4]+=h*18*sin((f-36)*.43);
        left=mix(b,hip,h);look=-23*h;tilt+=8*h;break;
    }
  }else if(act==='Move'){
    walk=sweep;pitch=15;stride=sweep*32;rise=.055*sweep*sweep;dip=.035;nod=-8;
    yaw=-12*sweep;sway=.025*turn;gust=16+5*sin(phase*2);
    right=[...a];left=[...b];right[2]+=(id<2?.03:.14)*sweep;left[2]-=.14*sweep;
    right[1]+=.05*turn;left[1]-=.05*turn;
    switch(id){
      case 14:
        right=A(-.28,1.118+.092*turn,.121+.29*sweep);
        left=A(.297,1.19-.037*turn,.35-.072*sweep,-14,9+10*sweep,-3);
        stride*=.88;bend=7;roll=4*turn;break;
      case 15:
        right=A(-.428,1.294+.046*turn,.234+.117*sweep,8+11*sweep,9,-7);
        left=A(.33,1.11-.087*turn,.13-.27*sweep);
        pitch=9;stride*=.8;gust*=1.24;break;
      case 16:
        right=A(-.366,1.192+.051*turn,.271+.091*sweep,-12,-3,-6+8*sweep);
        left=A(.258,1.052-.024*turn,.289-.053*sweep,-5,17,6);
        pitch=11;yaw*=.52;stride*=.91;break;
      case 17:
        right=A(-.403,1.188+.098*turn,.143+.238*sweep,37+21*sweep,7,22-15*turn);
        left=A(.294,1.101-.033*turn,.226-.088*sweep,-29,15,3);
        roll=6*turn;rise*=1.46;break;
      case 18:
        right=A(-.33,1.272+.076*turn,.083+.195*sweep,-39+18*sweep,0,21);
        left=A(.36,1.149-.112*turn,.082-.332*sweep);
        pitch=19;yaw*=1.36;stride*=1.08;break;
    }
  }else if(act==='Hit'){
    pitch=-10*pulse;nod=-9*pulse;roll=5*pulse;shift=-.06*pulse;bend=9*pulse;gust=-12*pulse;
    switch(id){
      case 14:left=mix(b,A(.086,1.331,.353,11,-8),pulse);right=mix(a,chest,pulse);yaw=8*pulse;break;
      case 15:right=mix(a,A(-.382,1.294,.278,-9,3,-22),pulse);left=mix(b,chest,pulse);roll*=-1;break;
      case 16:right=mix(a,A(-.256,1.158,.209,12,8,14),pulse);left=mix(b,A(.191,1.256,.216,14,10,14),pulse);yaw=-17*pulse;break;
      case 17:right=mix(a,A(-.558,1.198,.097,-13,-6,47),pulse);left=mix(b,A(.084,1.307,.327,15,-7,-22),pulse);yaw=-24*pulse;break;
      case 18:right=mix(a,A(-.406,1.187,.29,6,0,-17),pulse);left=mix(b,A(.47,1.01,-.115),pulse);yaw=21*pulse;break;
    }
  }else if(act==='Down'){
    const knees=smooth(f/11),fall=smooth((f-9)/17),release=smooth((f-8)/11);
    r.hips.rotation.z=1.56*fall;dip=.35*knees+.278*fall;sway=-.12*fall;
    pitch=19*knees;nod=26*knees;roll=5*fall;bend=115*knees;gust=16*sweep;
    right=mix(a,A(-.32,.86,.225,95,0,77),knees);left=mix(b,A(.28,.91,.114,63,0,-64),knees);
    switch(id){
      case 14:left=mix(b,A(.401,1.024,.248,48,13,8),knees);roll+=10*knees;break;
      case 15:right=mix(a,A(-.356,1.114,.266,64,-17,12),knees);left=mix(b,chest,knees);break;
      case 16:right=mix(a,A(-.373,.977,.289,-27,-36,-19),knees);left=mix(b,A(.208,1.057,.261,12,7,-13),knees);tilt=17*knees;break;
      case 17:right=mix(a,A(-.381,.972,.187,66,2,63),knees);left=mix(b,A(.338,1.02,.194,51,12,-8),knees);yaw=16*knees;break;
      case 18:right=mix(a,A(-.372,.988,.245,54,-9,26),knees);left=mix(b,A(.082,1.11,.147),knees);roll-=7*knees;break;
    }
    for(const [obj,s] of [[r.gearR,-1],[r.gearL,1]]){
      obj.position.set(.13*s*release,-.045-.18*release,.085*release);
      obj.scale.setScalar(Math.max(.0001,1-(id>=14?smooth((f-12)/7):smooth((f-17)/8))));
    }
  }else if(act==='Attack'){
    const t=T[id].hitFrame,w=window(t-5,t,t+1,n);
    gust=11*w;pitch=8*w-3*window(0,t-4,t-3,t);yaw=18*w-13*window(0,t-4,t-3,t);
    shift=.065*w;bend=9*pulse;stride=14*w;
    switch(id){
      case 0:right=R([5,A(-.45,.91,-.186,125,0,19)],[9,A(-.249,1.274,.482,56,0,13)],[12,A(-.232,1.394,.424,33,0,12)]);break;
      case 1:{
        const rev=variant%2;
        right=rev?R([3,A(.13,1.18,.293,49,0,-66)],[7,A(-.242,1.16,.504,90)],[10,A(-.63,1.219,.125,66,0,65)]):
          R([3,A(-.57,1.19,-.22,64,0,66)],[7,A(-.187,1.162,.523,85)],[10,A(.124,1.27,.33,57,0,-64)]);
        yaw=(rev?-1:1)*(-24*window(0,3,4,7)+34*w);stride=23*w;break}
      case 2:right=R([4,A(.099,1.404,.291,18,0,-35)],[8,A(-.202,1.137,.479,94,0,13)],[12,A(-.372,1.168,.314,69,0,60)]);break;
      case 3:
        right=R([3,A(-.199,1.31,.49,0,-81)],[8,A(-.189,1.31,.528,0,-81)]);
        left=L([3,A(-.051,1.31,.38)],[7,A(.163,1.449,.138)],[9,A(.31,1.41,-.048)]);
        r.string.scale.x+=1.17*window(3,7,7,8);yaw=21*window(0,4,9,n);break;
      case 4:r.compass.rotation.z-=.75*window(0,4,10,n);
        right=R([4,A(-.502,1.24,.229,-52,-33,27)],[7,A(-.304,1.432,.357,-94,5,8)],[9,A(.103,1.222,.354,-59,51,-29)]);break;
      case 5:right=R([4,A(-.322,1.704,.056,-35,0,32)],[9,A(-.212,1.033,.441,104,0,8)]);break;
      case 6:{
        let style=variant%3;
        right=R([3,style===1?A(-.28,1.615,.168,-12,0,12):A(.09,1.313,.325,30,0,-61)],
          [7,A(-.229,1.204,.5,87,0,8)],[10,[A(-.621,1.242,.22,79,0,68),A(-.297,.926,.309,127),A(-.489,1.036,.283,129,0,49)][style]]);
        yaw*=-1;break}
      case 7:right=R([4,A(-.069,1.315,.362,71,0,-48)],[9,A(-.262,1.398,.432,57,0,17)]);nod=11*pulse;break;
      case 8:right=R([3,A(-.271,1.31,.29)],[6,A(-.259,1.297,.457)],[8,A(-.264,1.323,.312,-13)]);shift=-.052*window(6,8,9,n);yaw=3*w;break;
      case 9:left=L([4,A(.381,.924,.206)],[9,A(.19,1.132,.497)]);yaw*=-1;stride=-19*w;break;
      case 10:right=R([2,A(.119,1.371,.301,24,0,-44)],[6,A(-.382,.978,.302,108,0,48)]);
        left=L([6,A(-.115,1.344,.33,33,0,58)],[10,A(.418,1.015,.339,97,0,-39)]);yaw=-24*sin(phase*1.3);break;
      case 11:left=L([3,A(.179,.976,.174)],[5,A(.34,1.495,-.067,-38)],[9,A(.182,1.246,.512,91)]);yaw*=-1;r.gearL.scale.setScalar(1-.9999*window(8,9,14,n));break;
      case 12:if(variant%2){left=L([3,A(.39,1.21,.071)],[7,A(.111,1.256,.525)]);yaw*=-1;stride*=-1}
        else right=R([3,A(-.39,1.21,.071)],[7,A(-.111,1.256,.525)]);break;
      case 13:right=R([2,A(-.461,1.447,.11,-37,14,43)],[6,A(-.185,1.22,.518,72,0,-44)]);break;
      case 14:{ // Pull the guard in, then drive its flat side forward.
        const load=window(0,4,5,t);
        left=L([4,A(.415,1.104,.134,4,14,-16)],[t,A(.158,1.274,.528,-14,18)],[11,A(.138,1.245,.48,-12,21,3)]);
        right=R([4,A(-.053,1.282,.217)],[t,A(-.393,1.064,-.158)]);
        yaw=19*load-19*w;pitch=-5*load+14*w;stride=21*w;shift=.19*w-.07*load;dip=.054*load;break}
      case 15:
        right=R([5,A(-.54,1.426,.109,-15,-2,24)],[t,A(-.342,1.338,.459,42,9,-6)],[13,A(-.398,1.229,.393,51,6,-11)]);
        left=L([5,A(.093,1.298,.229)],[11,A(.511,1.145,.062)]);
        yaw*=.65;stride*=-.74;nod=-6*w;break;
      case 16: // Pick up a slip at the inner edge of the book.
        left=L([3,A(.162,1.039,.291,35,12,8)],[9,A(.396,1.064,.184,-5,24)]);
        right=R([3,A(.005,1.232,.377,5,16,-8)],[t,A(-.213,1.328,.521,-8,23,6)],[11,A(-.482,1.378,.358,-7,2,17)]);
        nod=19*window(0,3,3,t);stride*=-1;break;
      case 17:
        right=R([3,A(-.203,1.309,.386,0,1,-109)],[t,A(-.226,1.27,.527,65,-10,-9)],[10,A(-.593,1.092,.245,88,-4,58)]);
        left=L([3,A(.253,1.049,.279,-32,-5,9)],[9,A(.412,1.077,.079,-12,10,4)]);
        yaw*=-1;roll=-9*w;stride*=-1;nod=16*window(0,3,3,t);break;
      case 18:
        right=R([3,A(-.39,1.635,.091,-21,2,24)],[t,A(-.172,1.158,.489,66,-11,1)],[9,A(-.206,1.163,.438,71,-10,2)]);
        left=L([3,A(.145,1.336,.29)],[t,A(.477,1.145,-.237)]);
        pitch=18*w-7*window(0,3,3,t);yaw*=.72;stride=-19*w;shift=.164*w;dip=.037*w;break;
    }
  }else if(act==='Skill'){
    const t=T[id].castFrame,w=window(t-5,t,t+3,n),prepare=window(0,t/2,t-5,t);
    pitch=12*w-7*prepare;stride=16*w;shift=.098*w;gust=17*w;bend=12*pulse;
    switch(id){
      case 0:
        right=R([8,A(-.283,1.77,.121,77,0,90)],[10,A(-.105,1.813,.069,90,90,90)],[12,A(-.09,1.798,.082,90,180,90)],[14,A(-.118,1.748,.143,90,270,90)],[16,A(-.146,1.258,.501,84,360,10)],[26,A(-.22,1.15,.47,76,360,11)],[40,A(...a.slice(0,4),360,a[5])]);
        left=mix(b,chest,window(14,21,34,40));break;
      case 1:{
        left=L([4,A(.029,1.455,.181)],[7,A(.029,1.455,.181)],[14,A(.481,1.56,.207)],[21,A(.38,.938,.208)]);
        right=R([8,A(-.32,1.073,.188,-42,0,29)],[14,A(-.331,1.713,-.167,-36,0,31)],[17,A(-.33,1.634,-.194,-52,0,18)],[20,A(-.237,1.168,.474,116)],[24,A(-.334,1.035,.253,124)]);
        dip=.153*window(6,9,9,13)+.228*window(20,24,26,36);
        rise=.8*Math.max(0,1-((f-14)/(f<14?5:9))**2);bend=44*rise+230*dip;pitch=19*w-14*prepare;break}
      case 2:{
        const beat=f>14&&f<31?sin((f-14)*pi/5.333)**2:0;
        right=R([6,A(-.072,1.196,.271,43,0,-19)],[14,A(-.57,1.637,.105,0,0,28)],[30,A(-.57,1.637,.105,0,0,28)]);
        left=L([6,A(.072,1.196,.271)],[14,A(.57,1.637,.105)],[30,A(.57,1.637,.105)]);
        right[1]-=.47*beat;left[1]-=.42*beat;right[3]+=64*beat;pitch=-5*w+12*beat;break}
      case 3:right=R([6,A(-.192,1.29,.499,0,-80,89)],[16,A(-.165,1.293,.529,0,-80,89)],[19,A(-.182,1.345,.383,0,-80,93)]);
        left=L([6,A(-.031,1.31,.363)],[15,A(.189,1.423,.096)],[18,A(.343,1.419,-.105)]);
        r.string.scale.x+=1.17*window(6,15,15,16);yaw=21*window(0,5,21,n);shift=-.142*window(16,19,21,n);break;
      case 4:right=R([8,A(-.285,1.32,.289,0,0,2)],[15,A(-.399,1.323,.28,0,-84,3)],[20,A(-.26,1.303,.278,-63,84,0)],[22,A(-.202,1.345,.342,5,0,2)]);
        r.compass.rotation.z-=.82*window(6,10,21,32);yaw=17*sin(phase*2)*pulse;pitch=12*pulse;break;
      case 5:left=L([6,A(.416,1.531,.257,0,9)],[14,A(.243,.788,.245,0,7)],[28,A(.243,.788,.245,0,7)]);
        dip=.253*window(7,14,28,n);bend=240*dip;right=mix(a,A(-.057,1.079,.308,27,0,59),window(13,18,28,n));break;
      case 6:right=R([2,A(-.419,1.21,.254,45,0,90)],[4,A(-.146,1.097,.417,57,0,180)],[6,A(.065,1.232,.397,47,0,270)],[8,A(-.189,1.529,.261,0,0,360)],[13,A(-.289,1.724,.079,-32,0,368)],[18,A(-.167,.996,.423,109,0,371)],[22,A(-.247,1.203,.327,55,0,370)],[26,A(-.173,1.264,.519,88,0,361)],[36,A(-.321,.945,.191,147,10,383)]);yaw=22*w;break;
      case 7:right=R([8,A(-.124,1.068,.32,8,0,65)],[18,A(-.124,1.152,.32,8,0,65)],[30,A(-.31,1.32,.49,48,0,22)],[36,A(-.31,1.32,.49,48,0,22)]);
        left=L([8,A(.062,1.063,.324,16)],[18,A(.062,1.14,.324,16)],[36,A(.112,1.084,.321,18)]);nod=-15*w;pitch=0;break;
      case 8:left=L([5,ear],[7,ear],[15,A(.016,1.144,.356)],[18,A(.039,1.118,.277)]);
        right=R([14,A(-.177,1.224,.37)],[16,A(-.107,1.201,.481)],[19,A(-.109,1.297,.261,-16)]);
        pitch=-13*prepare+19*window(14,16,16,19)-11*window(16,19,22,n);shift=-.196*window(16,20,22,n);break;
      case 9:right=R([4,A(-.016,1.427,.188,0,0,7)],[7,A(-.016,1.427,.188)],[15,A(-.198,1.734,.25)],[16,A(-.17,1.143,.326)],[28,A(-.17,1.143,.326)]);
        left=L([7,A(.338,.915,.317)],[15,A(.269,1.735,.285)],[16,A(.148,.866,.285)],[28,A(.148,.866,.285)]);
        dip=.195*window(15,16,27,n);bend=220*dip;look=27*sin((f-16)*.38)*window(16,19,27,n);break;
      case 10:dip=.141*prepare;bend=43*prepare;shift=.344*w-.13*prepare;pitch=14*prepare+12*w;
        right=R([5,A(-.498,1.038,-.175,104,0,35)],[12,A(-.062,1.189,.477,86)],[20,A(.057,1.354,.345,15,0,-52)]);
        left=L([5,A(.498,1.038,-.175,104,0,-35)],[12,A(.062,1.189,.477,86)],[20,A(-.067,1.362,.301,14,0,52)]);break;
      case 11:right=R([6,A(-.098,1.172,.33)],[9,A(-.098,1.172,.33)],[15,A(-.318,1.528,.224,-24)],[16,A(-.314,1.613,-.125,-39)],[18,A(-.172,1.438,.489,63)],[26,A(-.16,1.1,.35,87)]);
        left=L([4,A(.162,1.34,.232)],[8,A(.018,1.436,.339,0,0,125)],[12,A(.199,1.299,.179)]);
        right[5]+=31*sin(f*2.4)*window(8,9,14,16);r.gearR.scale.setScalar(1-.9999*window(17,18,29,37));nod=13*prepare-10*w;break;
      case 12:right=R([5,A(-.696,1.368,.115,0,-25)],[12,A(-.14,1.293,.344,0,58)],[15,A(-.146,1.273,.341,0,58)],[21,A(.128,1.36,.31,0,16,36)],[24,A(.128,1.36,.31,0,16,36)]);
        left=L([5,A(.696,1.368,.115,0,25)],[12,A(.14,1.293,.344,0,-58)],[15,A(.146,1.273,.341,0,-58)],[21,A(-.102,1.175,.389,0,-16,-36)],[24,A(-.102,1.175,.389,0,-16,-36)]);bend=24*w;dip=.046*w;break;
      case 13:right=R([2,A(-.301,.89,.239)],[6,A(-.308,1.709,.133,-12,0,19)],[13,A(-.308,1.709,.133)],[14,A(-.16,1.028,.428,71,0,-24)]);
        left=L([6,b],[13,A(.127,1.303,.52)],[18,A(.127,1.303,.52)]);break;
      case 14:{ // Plant the shield, then extend the free arm to link a second barrier.
        const plant=window(11,t,26,n),guard=A(.204,1.025,.437,-39);
        left=L([6,A(.315,1.104,.306,-6,10,-19)],[11,A(.367,1.568,.288,8,13,-11)],[t,guard],[26,guard],[31,A(.318,1.091,.331,-18,12)]);
        right=R([11,A(-.422,1.365,.206)],[t,A(-.098,1.28,.232)],[21,A(-.465,1.523,.398)],[26,A(-.465,1.523,.398)]);
        pitch=39*plant-7*prepare;yaw=-11*prepare;nod=-22*plant;
        stride=-13*plant;shift=.121*plant;dip=[.36,.28,.223][r.star-1]*plant;
        gust=11*plant+17*window(13,t,17,23);break}
      case 15:{ // Measure the angle, sweep the orb up and follow its arc.
        const arc=window(12,t,22,35);
        right=R([7,A(-.391,1.151,.295,19,2,21)],[12,A(-.602,1.349,.112,-9,4,42)],
          [t,A(-.319,1.706,.244,27,8,-2)],[24,A(-.357,1.449,.407,54,4,-6)],[32,A(-.435,1.251,.246,31,9,7)]);
        left=L([7,A(.157,1.207,.295)],[13,A(.298,1.609,.31)],[t,A(.535,1.498,.309)],[26,A(.363,1.278,.361)]);
        yaw=-19*prepare+13*arc;pitch=6*prepare-9*arc+7*window(22,28,31,n);
        nod=11*prepare-14*arc;tilt=-8*arc;stride=-12*w;dip=.057*prepare;break}
      case 16:{ // Fold over the pages, open both arms and let the crane fly.
        const release=window(11,t,22,35);
        right=R([8,A(-.027,1.222,.344,0,28,-11)],[11,A(-.057,1.322,.369,-3,27,-4)],
          [t,A(-.547,1.558,.294,-8,32,5)],[22,A(-.606,1.461,.257,-4,19,14)],[31,A(-.325,1.214,.31)]);
        left=L([8,A(.109,1.006,.31,46,6)],[11,A(.143,1.078,.357,39,2)],
          [t,A(.547,1.463,.294,6,14)],[22,A(.601,1.365,.253,4,19)],[31,A(.318,1.129,.304,18,8)]);
        r.gearR.scale.setScalar(1-.9999*window(t-1,t+1,29,35));
        pitch=11*prepare-8*release;nod=16*prepare-9*release;look=-8*release;
        stride=8*w;shift=.05*w;dip=.072*prepare;gust=22*release;break}
      case 17:{
        const fan=window(10,18,21,n);
        right=R([5,A(-.203,1.309,.386,0,1,-109)],[10,A(-.633,1.106,-.05,7,2,67)],
          [13,A(-.541,1.477,.321,32,-10,31)],[t,A(-.245,1.423,.513,62,-21,3)],
          [19,A(.16,1.133,.338,39,6,-73)],[24,A(-.021,1.096,.412,65,12,-44)],[28,A(-.504,1.406,.253,16,8,25)]);
        left=L([5,A(.253,1.049,.279,-32,-5,9)],[10,A(.319,1.274,.341,-26,9,-8)],
          [t,A(.393,1.014,-.081,-13,8)],[20,A(.418,1.005,-.272,-15,13,-6)],[28,A(.352,1.122,.123,-21,4)]);
        yaw=-33*prepare+42*fan;roll=13*prepare-17*fan;pitch=13*w;nod=16*window(0,4,5,9);
        shift=.115*w-.074*prepare;stride=-21*w;dip=.07*prepare+.04*fan;gust=27*fan;break}
      case 18:{ // Anticipation, airborne arc, flat stamp and compression on landing.
        const launch=window(0,5,5,9),jump=window(5,10,13,t),land=window(13,t,21,32);
        const press=A(-.254,1.167,.503,27);
        right=R([5,A(-.318,1.157,.264,52,-6,19)],[10,A(-.493,1.638,.042,-19,5,32)],
          [13,A(-.356,1.763,.046,-37,0,17)],[t,press],[21,press],[27,A(-.42,1.174,.364,54,2,17)]);
        left=L([5,A(.316,1.092,-.123)],[12,A(.258,1.393,.48)],[t,A(.478,1.368,-.256)],[22,A(.435,1.318,-.232)]);
        rise=.46*Math.max(0,1-((f-11.5)/5.5)**2);
        pitch=18*launch-17*jump+63*land;yaw=-23*jump;nod=-12*launch+6*jump-40*land;
        shift=-.069*launch+.24*window(6,t,21,n);stride=16*jump+13*land;
        bend=41*launch+63*jump+11*land;dip=.082*launch+(.458-.016*(r.star-1))*land;
        gust=28*jump+39*window(14,t,18,26);break}
    }
  }else if(act==='Victory'){
    const h=smooth(f/15),v=window(5,19,32,45);
    switch(id){
      case 0:right=mix(a,A(-.118,1.02,.312,183,0,-3),h);left=mix(b,A(-.035,1.082,.319),h);tilt=9*h;break;
      case 1:right=R([16,A(-.36,1.719,.109,8,0,27)],[27,A(-.36,1.719,.109,8,0,27)],[45,A(-.372,1.26,.229,-43,0,28)]);left=mix(b,A(.302,1.44,.214),smooth((f-21)/12));break;
      case 2:right=mix(a,A(-.019,1.25,.194,0,0,65),h);pitch=41*v;nod=11*v;break;
      case 3:right=mix(a,A(-.173,1.02,-.359,-8,0,55),h);left=mix(b,A(.254,1.478,.212),h);tilt=-12*h;break;
      case 4:right=mix(a,A(-.311,1.218,.121,32,0,15),h);left=mix(b,A(.081,1.521,.173),v);nod=10*v;break;
      case 5:right=R([10,A(-.276,1.435,.213,0,0,-17)],[15,A(-.02,1.2,.31,0,0,-95)],[22,A(-.269,1.437,.21,0,0,-22)],[27,A(-.025,1.204,.318,0,0,-95)]);break;
      case 6:right=R([13,A(.082,1.381,.303,34,0,-15)],[21,A(-.513,1.299,.317,52,0,42)],[26,A(-.45,1.363,.221,42,0,33)],[30,A(-.511,1.318,.231,73,0,57)]);break;
      case 7:left=mix(b,A(.052,1.083,.232,65,0,4),h);right=mix(a,A(-.042,1.198,.26,24,0,48),h);tilt=11*h;break;
      case 8:right=mix(a,A(-.352,1.344,.15,-31,-17,9),h);left=L([15,A(.281,1.309,.316)],[21,A(.359,1.486,.214)],[45,A(.387,1.303,.17)]);break;
      case 9:right=mix(a,A(-.183,1.194,.27,44,0,33),v);nod=18*window(16,22,23,30);break;
      case 10:right=mix(a,A(-.29,1.234,.303,27,0,33),h);nod=-19*v;break;
      case 11:right=mix(a,A(-.087,1.328,.321,0,0,-28),h);left=mix(b,A(.081,1.343,.316,0,0,35),h);break;
      case 12:right=mix(a,A(-.139,1.786,.117,0,49),h);left=mix(b,A(.139,1.786,.117,0,-49),h);nod=-12*h;break;
      case 13:right=R([7,A(-.384,.996,.231)],[14,A(-.381,1.744,.221)],[34,A(-.328,1.582,.227)],[45,A(-.291,1.435,.176)]);nod=-17*v;break;
      case 14:
        right=R([8,A(-.379,1.365,.158)],[14,A(.047,1.274,.198)],[45,A(.047,1.274,.198)]);
        left=mix(b,A(.453,1.114,.158,3,28,-9),h);nod=15*window(11,16,18,28)-6*h;pitch=6*v;break;
      case 15:
        right=mix(a,A(-.414,1.257,.187,-28,8,-7),v);
        left=L([11,A(.016,1.241,.216)],[30,A(.016,1.241,.216)],[45,A(.489,1.381,.276)]);
        pitch=28*v;nod=8*v;break;
      case 16:
        right=R([12,A(-.247,1.216,.331,-13,13,4)],[26,A(-.451,1.62,.223,-12,-4,6)],[45,A(-.386,1.471,.215,-7,8)]);
        left=mix(b,A(.225,1.106,.245,8,18,3),h);pitch=17*window(1,10,12,22);
        tilt=11*v;look=-19*smooth((f-14)/13);nod=-14*v;break;
      case 17:
        right=R([7,A(-.512,1.401,.25,48,0,34)],[15,A(.056,1.223,.395,47,1,-38)],[20,A(-.398,1.177,.382,58,-7,8)],
          [26,A(-.465,1.686,.108,4,5,26)],[45,A(-.405,1.421,.198,4,-2,13)]);
        left=mix(b,A(.378,1.055,.175,-21,6,8),h);yaw=16*v;tilt=8*h;break;
      case 18:
        right=R([9,A(-.266,1.067,.292,43,-3,22)],[16,A(-.432,1.721,.184,-6,3,19)],[26,A(-.432,1.721,.184,-6,3,19)],[45,A(-.347,1.296,.341,15,-4,23)]);
        left=mix(b,hip,h);nod=-11*v;roll=-5*v;tilt=9*h;break;
    }
  }
  const [rLeg,lLeg,body,face,tip,lean,hipTurn]=stances[id];
  const strength=act==='Idle'?1:act==='Move'?0:act==='Down'?1-smooth(f/10):1-window(0,n*.19,n*.8,n);
  const baseTurn=hipTurn*strength;
  r.hips.rotation.y=baseTurn*rad;
  roll+=lean*strength;
  yaw+=(body-hipTurn)*strength;look+=(face-.69*body-.31*hipTurn)*strength;tilt+=(tip-lean*.64)*strength;
  nod-=1.5*strength;
  const legs=[rLeg,lLeg].map(x=>(x*strength+4*(1-strength))*rad);
  const sink=.72*(1-Math.cos(Math.min(Math.abs(legs[0]),Math.abs(legs[1]))));
  // For the five new rigs, solve each knee from the hip height. This lets the
  // feet stay on the board at different stance widths and during deep plants.
  const running=id>=14&&act==='Move',grounded=id>=14&&!running&&act!=='Down';
  const reach=.72*cos(stride*rad);
  dip+=grounded?.72-reach*Math.min(cos(legs[0]),cos(legs[1]))*cos((bend+5)*rad*.5):sink;
  if(running){rise=.047*turn*turn;dip=.121+.013*(id===14)}
  r.hips.position.set(sway,.8+rise-dip,shift);
  r.spine.rotation.set(pitch*rad*.62,yaw*rad*.42,roll*rad*.56);
  r.chest.rotation.set(pitch*rad*.38,yaw*rad*.58,roll*rad*.44);
  r.neck.rotation.x=nod*rad*.38;
  r.head.rotation.set(nod*rad*.62,(look-yaw*.69)*rad,tilt*rad);
  for(const [s,side] of [[1,'L'],[-1,'R']]){
    const knee=(s>0?4:9)*strength+bend+Math.max(0,-s*walk)*44;
    const stance=legs[s>0?1:0];
    const toe=s*(.12+.28*strength)-baseTurn*.32*rad;
    if(grounded||running){
      const lift=running?Math.max(0,s*turn)**2:0;
      const height=(.72+rise-dip-.205*lift)/cos(stance),z=.678*sin(s*stride*rad);
      const angle=running?Math.atan2(z,height):s*stride*rad;
      const flex=Math.acos(clamp(running?Math.hypot(height,z)/.72:(.72-dip)/(reach*cos(stance))));
      r['thigh'+side].rotation.set(-flex-angle,0,stance*s,'ZXY');
      r['shin'+side].rotation.x=2*flex;
      r['foot'+side].rotation.set(angle-flex+.68*lift,toe,-stance*s,'XZY');
    }else{
      r['thigh'+side].rotation.set((-knee*(act==='Down'?.21:.55)-s*stride)*rad,0,stance*s,'XYZ');
      r['thigh'+side].position.y=sink-.72*(1-cos(stance));
      r['shin'+side].rotation.x=knee*rad;
      r['foot'+side].rotation.set((s*stride*.73-knee*.48)*rad,toe,-stance*s,'ZXY');
    }
    if(r['coat'+side])r['coat'+side].rotation.x=(gust+s*stride*.48)*rad;
  }
  if(r.cape)r.cape.rotation.x=(id>=14?Math.min(gust,47-pitch):gust)*rad;
  if(r.orbit){
    r.orbit.position.set(sway,rise-dip+.024*sin(phase*2),shift);
    r.orbit.scale.setScalar(act==='Down'?Math.max(.0001,1-smooth((f-6)/10)):1);
  }
  for(const bone of [r.hair,r.hair2,r.hair3])if(bone)bone.rotation.set((gust*.41+2*sweep)*rad,-.24*yaw*rad,tilt*rad*.24);
  arm(r,'R',-1,right);arm(r,'L',1,left);
  if(id===10&&act==='Victory'){
    const fly=clamp((f-11)/21);
    r.gearR.position.z+=.633*sin(fly*pi);r.gearR.rotateZ(fly*pi*2);
  }
  if(r.cards)r.cards.forEach((o,i)=>{
    const [x,y,z]=o.userData.home;
    o.position.y+=.027*sin(phase+i);o.rotation.y=.18*sin(phase+i*.41);
    if(act==='Skill'&&i<3){
      const u=smooth(f/7),out=smooth((f-13)/6);
      o.position.set(x+(i*.27-.27-x)*u+(i-1)*out*.53,y+(1.86+.094*(i%2)-y)*u-out*.575,z+(.21-z)*u+out*.83);
      o.scale.setScalar(1-.9999*window(14,18,26,32));
      if(f>=26)o.position.set(x,y,z);
    }else if(act==='Attack'&&i===0){
      o.position.lerp(d.set(...right.slice(0,3)),window(6,12,12,14));
    }else if(act==='Victory'){
      o.position.y+=.684*window(7,17+i%5,25,42);o.rotation.z=pi*2*smooth((f-9)/26);
    }
  });
  return r;
}
