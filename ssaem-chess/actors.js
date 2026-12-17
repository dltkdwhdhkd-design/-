import * as TH from './three.js';
import {T} from './battle.js?v=lesson1';
import {skeleton,plinth,rest,frames} from './skeleton.js?v=lesson1';
import {dress} from './avatars.js?v=faculty16';
import {head} from './heads.js?v=faculty16';
import {props} from './props.js?v=roles1';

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
  if(r.arrow)r.arrow.scale.setScalar(.0001);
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
  let gust=0,walk=0,twist=0,legLift=0;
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
    const snap=window(0,1.7,2.1,n);
    pitch=-21*snap+5*window(3,5,5.3,n);nod=-13*snap;roll=9*snap;shift=-.097*snap;
    bend=21*pulse;gust=-21*snap;
    right=mix(a,A(-.53,1.19,.079,12,4,58),snap*.75);
    left=mix(b,A(.52,1.278,.114,12,5,-42),snap*.7);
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
    const t=T[id].hitFrame;
    // Start the weight transfer before the hand, then let the shoulder and
    // free arm follow through. All releases are tied to the replay hit frame.
    const load=window(0,t-4,t-3,t),drive=window(t-3,t,t+.4,n-1),carry=window(t,t+2,t+2,n);
    const launch=(wind,turn,lean,step,bank)=>{
      yaw=wind*load+turn*drive+turn*.24*carry;
      pitch=-6*load+lean*drive+3*carry;
      roll=bank*(drive-.68*load)+2*carry;
      shift=-.046*load+.082*drive+.021*carry;
      sway=.002*bank*(load-drive);
      stride=step*window(t-5,t-.6,t+2,n);
      bend=14*load+9*drive+6*carry;
      nod=5*load-lean*.65*drive-2*carry;
      tilt=-.54*roll;
      gust=-4*load+12*drive+9*carry;
    };
    // The front foot lands before the arm reaches its target. Hips lead the
    // shoulders, which keep turning after the contact frame.
    const step=(side,coil,turn,lean,reach,bank)=>{
      const plant=window(t-5,t-1,t+2,n),push=window(t-4,t,t+.6,n);
      stride=side*24*plant;
      legLift=window(.5,t-3,t-2.8,t-.8)*.13+window(t+2,t+4,t+4.25,n)*.068;
      twist=side*(8*plant-9*load);
      yaw=coil*load+turn*drive+(turn*.38+side*7)*carry-twist;
      pitch=-9*load+lean*drive+(lean*.26+1)*carry;
      sway=side*(.039*drive-.025*load);
      shift=-.097*load+reach*push;
      roll=bank*(drive-.75*load)+bank*.43*carry;
      tilt=-.55*roll;nod=8*load-.77*lean*drive;
      bend=26*load+14*plant+13*carry;
      dip=.039*load+.019*drive;
      gust=-9*load+23*push+12*carry;
    };
    switch(id){
      case 0: // Scoop low at the hip and toss in a rising arc.
        launch(-29,21,11,14,7);
        right=R([3,A(-.52,1.11,.15,78,5,55)],[t-3,A(-.482,.994,-.184,127,-2,28)],
          [t,A(-.231,1.296,.512,64,-18,4)],[t+3,A(-.124,1.542,.374,26,-8,-15)]);
        left=L([t-3,A(.169,1.284,.409)],[t,A(.49,1.137,-.136)],[t+3,A(.423,1.017,-.069)]);break;
      case 1:{
        const rev=variant%2;
        step(rev?-1:1,rev?49:-48,rev?-6:16,13,.18,rev?-9:9);
        right=rev?
          R([3,A(.177,1.346,.263,32,24,-70)],[5,A(.094,1.31,.41,50,16,-48)],
            [t,A(-.02,1.304,.503,73,11,-4)],[t+3,A(-.691,1.338,.095,47,-33,68)]):
          R([3,A(-.573,1.44,-.282,27,-39,75)],[5,A(-.656,1.169,.205,65,-29,58)],
            [t,A(-.249,1.31,.53,73,-9,5)],[t+3,A(.168,1.448,.287,35,32,-65)]);
        left=rev?L([3,A(.472,1.126,.212)],[t,A(.344,1.123,-.24)],[t+3,A(.246,1.25,.132)]):
          L([3,A(.158,1.322,.457)],[t,A(.467,1.116,-.214)],[t+3,A(.446,1.305,.14)]);
        break}
      case 2: // Raise both hands for the upbeat, snap the baton down and out.
        launch(-18,17,13,12,-6);
        right=R([t-3,A(.028,1.616,.244,-12,6,-42)],[t-1,A(-.094,1.49,.46,32,-15,-29)],
          [t,A(-.203,1.244,.512,81,-16,7)],[t+3,A(-.623,1.082,.16,117,-9,55)]);
        left=L([t-3,A(.495,1.515,.242,-21,0,-39)],[t,A(.178,1.17,.269,41)],[t+3,A(.39,1.032,.197)]);break;
      case 3: { // The drawing hand tracks the string nock until the release.
        launch(28,21,5,10,-4);
        const draw=window(3,t-1,t-1,t);
        right=R([3,A(-.108,1.365,.43,0,-111)],[t-1,A(-.095,1.393,.509,0,-111)],
          [t,A(-.096,1.396,.522,0,-111)],[t+3,A(-.206,1.467,.424,-12,-112,7)]);
        left=L([3,A(-.08,1.365,.359)],[t-1,A(.081,1.393,.05)],[t+1,A(.323,1.431,-.183)],[t+3,A(.477,1.332,-.214)]);
        r.string.scale.x+=1.02*draw;
        shift-=.062*carry;pitch-=9*carry;look=-7*draw;break}
      case 4: // Open the compass out to one side, then close it through the aim line.
        launch(-31,23,9,14,8);
        r.compass.rotation.z-=.87*window(0,t-3,t-2,t+1);
        right=R([t-3,A(-.57,1.307,.182,-51,-29,21)],[t,A(-.268,1.414,.5,-96,-22,5)],
          [t+3,A(.16,1.192,.318,-61,27,-33)]);
        left=L([t-3,A(.194,1.41,.35)],[t,A(.472,1.193,.107)],[t+3,A(.649,1.336,-.083)]);break;
      case 5:
        step(1,-33,14,19,.18,4);
        right=R([4,A(-.396,1.717,-.201,-43,0,27)],[6,A(-.28,1.81,.146,-8,-9,8)],
          [t,A(-.244,1.305,.531,78,-14,2)],[t+2,A(-.18,1.008,.424,104,-20,-6)],
          [t+5,A(-.432,1.086,.252,78,-6,27)]);
        left=L([5,A(.249,1.246,.397,5,10)],[t,A(.474,1.201,.007,-6,26,-14)],[t+4,A(.242,1.196,.4)]);
        pitch+=8*carry;break;
      case 6:{
        const style=variant%3;
        step(1,style===0?-47:style===1?-18:-32,14,style===1?17:12,.145,style===0?10:-6);
        const start=[A(-.642,1.353,-.154,63,-38,84),A(-.32,1.766,-.02,-15,-11,14),A(-.53,.951,.064,133,-22,47)];
        const end=[A(.145,1.361,.33,63,28,-72),A(-.314,.943,.35,123,-4,12),A(.065,1.638,.266,14,30,-55)];
        right=R([3,start[style]],[5,[A(-.638,1.314,.29,72,-21,47),A(-.26,1.674,.351,27,-16,8),A(-.426,1.015,.37,106,-14,27)][style]],
          [t,A(-.245,1.321,.529,74,-31,10)],[t+3,end[style]]);
        left=L([3,A(.184,1.22,.34,-18,10,-19)],[t,A(.467,1.125,-.182,-15,36,-52)],[t+3,A(.45,1.28,.121,-30,35,-36)]);
        break}
      case 7: // Write at the edge of the book, flick the last stroke towards the target.
        launch(19,-14,10,-11,6);
        right=R([t-4,A(.128,1.304,.366,11,4,31)],[t-3,A(.083,1.28,.391,22,7,27)],
          [t,A(-.084,1.413,.502,65,13,9)],[t+3,A(-.617,1.499,.195,42,7,62)]);
        left=L([t-3,A(.244,1.035,.357,21,-4,9)],[t,A(.414,1.112,.244,2,16,-8)],
          [t+3,A(.478,1.259,.137,-7,19,-12)]);
        nod+=18*load;break;
      case 8: // Brace the horn with the second hand, then absorb the recoil.
        launch(-16,12,9,12,3);
        right=R([t-3,A(-.19,1.202,.238,13,12,-7)],[t,A(-.129,1.272,.509,-9,-12,2)],
          [t+2,A(-.219,1.354,.251,-24,-4,7)],[t+5,A(-.213,1.228,.313,1,-2)]);
        left=L([t-3,A(-.064,1.204,.292)],[t,A(-.018,1.283,.471)],[t+2,A(-.098,1.364,.306)],[t+5,A(-.093,1.237,.351)]);
        shift-=.146*carry;pitch-=21*carry;nod+=6*carry;yaw-=8*carry;break;
      case 9:
        step(-1,31,-16,14,.21,-8);
        left=L([5,A(.453,1.007,.095,9,20,-19)],[t-2,A(.306,1.27,.269,4,13,-7)],
          [t,A(.201,1.285,.532,-14,13,2)],[t+3,A(.19,1.18,.441,-16,21,8)]);
        right=R([5,A(-.17,1.387,.401,-17,3,13)],[t,A(-.552,1.208,-.194,-22,-16,58)],[t+4,A(-.329,1.18,.094,12,-8,45)]);
        break;
      case 10:
        step(-1,-26,1,15,.226,5);
        right=R([2,A(-.573,1.621,.131,-3,-14,46)],[t-2,A(-.501,1.544,.353,38,6,19)],
          [t,A(-.045,1.35,.508,64,17,-16)],[t+2,A(.132,1.035,.287,119,28,-41)]);
        left=L([2,A(.612,1.493,.069,-17,15,-47)],[t-2,A(.511,1.43,.38,34,-5,-17)],
          [t,A(.037,1.206,.494,84,-14,14)],[t+3,A(-.124,1.035,.222,121,-28,46)]);
        pitch+=6*carry;break;
      case 11: // Throw with the left arm. Keep the flask clear as the elbow leads.
        launch(27,-22,14,-15,-9);
        left=L([3,A(.442,1.34,.146)],[t-3,A(.402,1.624,-.22,-56,12,-21)],
          [t-1,A(.285,1.629,.333,19,19)],[t,A(.199,1.409,.517,73,23,5)],
          [t+3,A(-.076,1.049,.339,119,8,43)]);
        right=R([t-3,A(-.111,1.394,.388)],[t,A(-.427,1.177,-.083)],[t+3,A(-.474,1.072,.04)]);
        r.gearL.scale.setScalar(1-.9999*window(t-1,t,t+5,n));break;
      case 12:{
        const hand=variant%2?1:-1;
        step(-hand,hand*36,-hand*21,15,.208,-hand*9);
        const punch=[[3,A(hand*.429,1.198,-.092,31)],[t-2,A(hand*.33,1.358,.217,22)],
          [t,A(hand*.19,1.352,.533,4)],[t+2,A(hand*.184,1.26,.471,11)],[t+5,A(hand*.294,1.243,.172,13)]];
        const guard=[[3,A(-hand*.164,1.378,.403,4,hand*18)],[t,A(-hand*.289,1.256,.117,14,hand*12)],
          [t+4,A(-hand*.244,1.374,.366,12)]];
        right=R(...(hand<0?punch:guard));left=L(...(hand>0?punch:guard));break}
      case 13: // Cock the wrist by the ear and fan out the cards on the flick.
        launch(-26,23,10,13,8);
        right=R([t-3,A(-.421,1.532,-.113,-41,17,55)],[t,A(-.185,1.333,.522,65,-18,-31)],
          [t+2,A(.153,1.163,.293,103,-14,-68)]);
        left=L([t-3,A(.151,1.228,.321)],[t,A(.431,1.049,-.172)],[t+2,A(.563,1.12,-.107)]);break;
      case 14:
        step(-1,37,-18,17,.23,-4);
        left=L([5,A(.45,1.09,.047,17,23,-19)],[t-2,A(.338,1.152,.281,3,15,-12)],
          [t,A(.201,1.342,.532,-17,18)],[t+2,A(.16,1.4,.454,-27,25,6)],[t+5,A(.294,1.213,.363,-15,16,4)]);
        right=R([5,A(-.086,1.304,.383)],[t,A(-.45,1.033,-.293)],[t+3,A(-.416,1.163,-.135)]);
        dip+=.042*load;break;
      case 15: // Tip the staff back and drive the orb forward over the front knee.
        launch(-23,19,13,13,5);
        right=R([t-4,A(-.547,1.402,.004,-19,8,25)],[t-3,A(-.515,1.47,-.093,-26,9,24)],
          [t,A(-.301,1.357,.504,49,-18,1)],[t+3,A(-.245,1.184,.425,69,-12,-9)]);
        left=L([t-3,A(.082,1.287,.288)],[t,A(.539,1.222,-.099)],[t+3,A(.457,1.057,-.185)]);break;
      case 16: // Gather the crane above the notebook and sweep it up on an open palm.
        launch(16,-11,8,-10,-7);
        right=R([t-4,A(.012,1.239,.363,11,7,-9)],[t-3,A(-.015,1.166,.38,16,14,-6)],
          [t,A(-.09,1.412,.503,-6,36,3)],[t+3,A(-.543,1.555,.26,-18,18,22)]);
        left=L([t-3,A(.212,1.016,.269,26,7,4)],[t,A(.418,1.05,.212,-3,25,-7)],[t+3,A(.49,1.179,.137,-12,18)]);
        nod+=17*load;pitch-=6*carry;break;
      case 17: // Load the brush on the palette, then sweep a broad backhand stroke.
        launch(27,-19,13,-14,-10);
        right=R([t-3,A(-.226,1.292,.379,1,0,-111)],[t,A(-.154,1.365,.517,62,17,-12)],
          [t+3,A(-.622,1.074,.177,94,4,61)]);
        left=L([t-3,A(.245,1.047,.297,-27,-4,6)],[t,A(.44,1.086,.087,-17,12,4)],
          [t+3,A(.487,1.264,.016,-8,14,11)]);
        nod+=15*load;break;
      case 18:
        step(1,-28,16,18,.212,7);
        right=R([3,A(-.447,1.687,-.158,-42,9,29)],[5,A(-.354,1.672,.359,7,-6,18)],
          [t,A(-.214,1.364,.532,61,-16,1)],[t+2,A(-.18,1.115,.475,84,-12,-5)],
          [t+4,A(-.292,1.395,.292,18,6,24)]);
        left=L([3,A(.156,1.348,.429)],[t,A(.49,1.145,-.27)],[t+3,A(.407,1.039,.079)]);
        break;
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
      case 3:{
        const lock=window(0,6,20,n),draw=window(5,14,15,16),snap=window(15,17,18,23);
        right=R([6,A(-.145,1.30,.425,0,-116)],[14,A(-.131,1.399,.522,0,-116)],
          [16,A(-.131,1.399,.522,0,-116)],[19,A(-.15,1.475,.487,-11,-116,6)],[23,A(-.216,1.326,.446,2,-110,3)]);
        // Keep the draw hand on the moving nock up to the release frame.
        r.string.scale.x+=1.045*draw;
        const len=.41*r.string.scale.x;
        const nock=A(right[0]-len*cos(-116*rad),right[1],right[2]+len*sin(-116*rad));
        left=f<15?mix(b,nock,smooth(f/6)):L([15,A(.089,1.399,.071)],
          [18,A(.364,1.457,-.156,-11,17,-24)],[22,A(.42,1.37,-.121)]);
        if(r.arrow){
          r.arrow.position.x=.50-len+.23*snap;
          r.arrow.scale.setScalar(.0001+.9999*window(6,10,15,16));
        }
        yaw=26*lock;pitch=3*lock-12*snap;nod=-3*lock+9*snap;
        twist=5*lock;stride=18*lock;shift=.05*lock-.074*snap;
        bend=18*lock+10*snap;gust=-7*lock+29*window(16,20,21,29);
        break;
      }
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
      case 11:{
        const coil=window(8,14,15,18),follow=window(15,19,22,35);
        right=R([4,A(-.147,1.265,.381)],[9,A(-.147,1.265,.381)],
          [14,A(-.547,1.407,-.165,-33,0,38)],[16,A(-.407,1.666,-.224,-71,0,23)],
          [17,A(-.303,1.78,.102,-17)],[18,A(-.181,1.571,.454,66)],
          [22,A(.099,1.12,.355,118)],[28,A(-.183,1.013,.267,49)],[36,A(-.453,1.144,.231,16)]);
        left=L([4,A(.117,1.434,.367)],[8,A(-.039,1.418,.389,0,0,132)],
          [14,A(.188,1.345,.507,-22)],[19,A(.486,1.103,-.234)],[25,A(.37,1.09,-.07)]);
        right[5]+=21*sin(f*2.1)*window(8,9,11,13);
        r.gearR.scale.setScalar(1-.9999*window(17,18,31,37));
        pitch=-14*coil+24*follow;nod=16*prepare+12*coil-18*follow;
        yaw=-39*coil+32*follow;twist=-11*coil+9*follow;
        stride=20*window(9,17,24,39);legLift=.072*window(10,14,14,17);
        bend=20*coil+24*follow;shift=-.098*coil+.16*follow;
        gust=31*window(16,22,23,34);break;
      }
      case 12:{
        // Gather, clash on frame 12 and brace with the lead arm high.
        const load=window(0,7,8,12),slam=window(8,12,13,17),brace=window(13,18,28,32);
        for(const s of [-1,1]){
          const p=key(f,s<0?a:b,n,[
            [4,A(s*.452,1.162,.325,14,-s*19)],[8,A(s*.68,1.466,-.074,-12,s*25,s*22)],
            [10,A(s*.495,1.458,.31,4,-s*27,s*10)],[12,A(s*.216,1.319,.418,5,-s*57)],
            [14,A(s*.216,1.319,.418,5,-s*57)],
            [19,s>0?A(.112,1.42,.471,0,-23,-15):A(-.308,1.196,.199,8,21,12)],
            [23,s>0?A(.136,1.36,.39,6,-21,-12):A(-.26,1.26,.249,4,20,10)],
            [27,s>0?A(.194,1.369,.502,2,-9,-7):A(-.289,1.244,.178,13,24,12)]]);
          if(s<0)right=p;else left=p;
        }
        bend=30*load+39*slam+24*brace;dip=.053*load+.07*slam+.025*brace;
        stride=19*window(4,12,28,32);legLift=.068*window(4,8,8,12);
        shift=-.072*load+.126*slam+.05*brace;twist=-10*brace;
        pitch=-9*load+17*slam+8*brace;nod=8*load-12*slam-6*brace;
        yaw=-17*brace;gust=-9*load+29*window(10,15,16,24);break;
      }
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
  const baseTurn=hipTurn*strength+twist;
  r.hips.rotation.y=baseTurn*rad;
  roll+=lean*strength;
  yaw+=(body-hipTurn)*strength;look-=twist;look+=(face-.69*body-.31*hipTurn)*strength;tilt+=(tip-lean*.64)*strength;
  nod-=1.5*strength;
  const legs=[rLeg,lLeg].map(x=>(x*strength+4*(1-strength))*rad);
  const sink=.72*(1-Math.cos(Math.min(Math.abs(legs[0]),Math.abs(legs[1]))));
  // Solve both knees from hip height during attacks. Blend older rigs
  // into this solution so the first and last poses match their idle stance.
  const plant=(act==='Attack'&&id<14)||(act==='Skill'&&[3,11,12].includes(id))?1-strength:0;
  const running=id>=14&&act==='Move',grounded=id>=14&&!running&&act!=='Down';
  const reach=.72*cos(stride*rad);
  const crouch=.72-reach*Math.min(cos(legs[0]),cos(legs[1]))*cos((bend+5)*rad*.5);
  dip+=grounded?crouch:sink+(crouch-sink)*plant;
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
    if(grounded||running||plant>0){
      const lift=running?Math.max(0,s*turn)**2:0;
      const toeLift=s*stride>0?legLift:0;
      const height=(.72+rise-dip-.205*lift-toeLift)/cos(stance),z=.678*sin(s*stride*rad);
      const angle=running?Math.atan2(z,height):s*stride*rad;
      const flex=Math.acos(clamp(running?Math.hypot(height,z)/.72:height/reach));
      const blend=grounded||running?1:plant;
      const thigh=r['thigh'+side];
      thigh.position.y=(sink-.72*(1-cos(stance)))*(1-blend);
      thigh.rotation.set((-knee*.55-s*stride)*rad*(1-blend)-(flex+angle)*blend,0,stance*s,'ZXY');
      r['shin'+side].rotation.x=2*flex*blend+knee*rad*(1-blend);
      r['foot'+side].rotation.set((angle-flex+.68*lift-toeLift)*blend+(s*stride*.73-knee*.48)*rad*(1-blend),toe,-stance*s,'XZY');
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
