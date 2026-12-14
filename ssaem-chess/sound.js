// 쌤토체스 · 48 kHz mono Ogg Vorbis cues, panned in stereo across the board.
// Synthesise missing cues until each original recording has decoded.
const banks = ['common','m01-t02','t03-t06','t07-t10','t11-t14']
const RATE = 48000, TAU = Math.PI * 2
const audible = context => !!context?.startRendering || (context?.state==='running' && !globalThis.document?.hidden)
// One cycle shared across all oscillators. Synthesis happens on the UI thread.
const sine = Float32Array.from({length:32768},(_,i)=>Math.sin(TAU*i/32768))
const phaseUnits = sine.length / TAU
const mix = new Float32Array(RATE * 2)
const pitch = steps => 2 ** (steps / 12)
const C = 523.25, E = 659.26, G = 783.99
function patch(context, kind, id, variant) {
  const data = mix
  let end = 0, seed = ((Number(id)||0) + 11) * 132721 + variant * 71 + 13
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296
  // Glissando, mallet transients, and a frequency-modulated edge for the brass.
  function tone(t,f,d,g=1,target=f,a=.002,fm=0,decay=2,vibrato=0) {
    let p=0, off=Math.round(t*RATE), n=Math.round(d*RATE), k=Math.max(1,Math.round(a*RATE))
    const slope=(target-f)/n, inc=sine.length/RATE
    for(let i=0;i<n;i++){
      const u=i/n, e=i<k ? i/k : (n-i)/(n-k)
      p += (f+slope*i)*(1+(vibrato ? vibrato*sine[(i*inc*12)&32767] : 0))*inc
      data[off+i] += g*(i<k || decay===1 ? e : e*e)*sine[(p+(fm ? fm*phaseUnits*(1-u)*sine[(p*2.013)&32767] : 0))&32767]
    }
    end=Math.max(end,off+n)
  }
  // Swept band noise. Two damped states avoid harsh full-band noise on phone speakers.
  function noise(t,f,target,d,g=1,a=.004,q=.72){
    let low=0, band=0, off=Math.round(t*RATE), n=Math.round(d*RATE), k=Math.max(1,Math.round(a*RATE))
    const start=2*Math.sin(Math.PI*f/RATE), step=(2*Math.sin(Math.PI*target/RATE)-start)/n
    for(let i=0;i<n;i++){
      const f0=start+step*i, e=i<k ? i/k : (n-i)/(n-k)
      low+=f0*band
      band+=f0*(2*random()-1-low-q*band)
      data[off+i]+=g*band*(i<k?e:e*e)
    }
    end=Math.max(end,off+n)
  }
  function chime(t,f,d=.28,g=.6){
    tone(t,f,d,g)
    tone(t,f*2.012,d*.59,g*.28)
    tone(t,f*3.32,d*.31,g*.13)
    tone(t,f*4.83,d*.12,g*.08)
  }
  function mallet(t,f,d=.12,g=.65){
    noise(t,3800,540,.022,g*.46,.0007)
    tone(t,f,d,g,f*.96,.0015,.24)
    tone(t,f*1.62,d*.44,g*.33)
    tone(t,f*2.72,d*.32,g*.27)
  }
  function clang(t,f,d=.18,g=.6){
    noise(t,5100,960,.055,g*.7,.002)
    ;[1,1.506,2.48,3.93,5.42].forEach((m,i)=>tone(t,f*m,d*(1-.14*i),g/(i+1),f*m*.994,.001,.3))
  }
  function drum(t,f=65,d=.32,g=1){
    tone(t,f*3.3,.051,g*.72,f,.001,.35)
    tone(t+.008,f*1.3,d,g,f*.84,.009,.16)
    noise(t,1800,140,d*.49,g*1.1,.001)
    tone(t+.012,2*f,d*.56,g*.33,f*1.83)
  }
  function rush(t,d=.2,g=1,f=1200){
    noise(t,f*.38,f*2.08,d,g*1.25,d*.46,.46)
    noise(t,f*2.2,f*.6,d*.86,g*.55,d*.26)
  }
  function bubbles(t,n=7,d=.32,g=.45){
    for(let i=0;i<n;i++){
      const f=285+random()*620
      tone(t+d*i/n,f,.042+random()*.06,g*(.45+random()*.55),f*(1.4+random()*.6),.004)
    }
  }
  function sparks(t,n=6,d=.16,g=.7){
    for(let i=0;i<n;i++) noise(t+i*d/n,1900+4000*random(),900,.01+random()*.029,g*(.5+random()),.0006)
  }
  function glass(t,d=.24,g=.4){
    for(let i=0;i<8;i++) chime(t+i*d*.06,1100+random()*1400,d*(1-i*.075),g*(1-i*.095))
    noise(t,6400,2700,d*.55,g*1.8)
  }
  function motif(notes,step=.085,len=.3,level=.6,t=0) {
    notes.forEach((note,i)=>chime(t+i*step,note,len,level))
  }
  function stars(rank){
    if(rank>=2) chime(.005,1568,.2,.25)
    if(rank>=3){ drum(.008,67,.38,.74); chime(.035,G,.52,.45) }
  }
  const b=variant!==0
  if(kind==='ui'){
    switch(id){
      case 'click': mallet(0,610,.068); break
      case 'start': rush(0,.32,.68); motif([C/2,G/2,C,E,G],.058,.4); break
      case 'buy': clang(0,1046,.13,.29); chime(.055,1318,.23); break
      case 'move': noise(0,3100,440,.084,.6); mallet(.024,309,.105); break
      case 'roll': for(let i=0;i<5;i++){noise(i*.034,1400+i*380,5200,.066,.64); mallet(i*.034,245+i*38,.071,.29)} break
      case 'lock': mallet(0,457,.061); clang(.049,370,.125); break
      case 'xp': motif([E,G,C*2],.053,.247); break
      case 'sell': motif([G*1.5,G,E],.044,.19); break
      case 'star2': case 'star3': {
        const gold=id==='star3'
        rush(0,.38,.7); drum(.16,gold?62:85,.34,.9)
        motif(gold?[C/2,G/2,C,E,G,C*2]:[G/2,C,E,G],.061,.55,.68)
        if(gold){glass(.34,.31,.17); motif([C,E,G],.018,.8,.39,.35)}
        break
      }
      case 'round': motif([G/2,C,G],.076,.39); break
      case 'battle': drum(0,91,.24); rush(0,.32,.64); drum(.16,59,.44); clang(.17,348,.52,.39); break
      case 'win': motif([C,E,G,C*2],.094,.49); drum(0,83,.34,.55); break
      case 'lose': motif([392,311.13,261.63,196],.13,.45); break
      case 'champion': drum(0,71,.37,.89); rush(0,.63,.49)
        motif([C/2,E/2,G/2,C,G,E,G,C*2],.1,.65)
        motif([C/2,G/2,C,E],.021,.86,.48,.72); glass(.72,.4,.15); break
      case 'perk': motif([G/2,C,E,G],.055,.39); rush(0,.3,.29); break
      case 'error': tone(0,194,.14,.6,132,.006,1.65); mallet(.07,128,.09); break
      case 'tick': mallet(0,630,.045,.32); break
      case 'ready': motif([C,G],.065,.27); break
      default: return null
    }
  } else if(kind==='attack'){
    switch(id){
      case 0: mallet(0,353,.12,.59); tone(.018,b?530:500,.21,.81,b?962:908); break
      case 1: rush(0,.15); drum(.092,b?104:155,.106,.79); break
      case 2: rush(0,.143,.8,1760); chime(.045,b?G:C,.155); break
      case 3: clang(0,b?830:783,.14,.4); rush(.02,.214,.84,1950); break
      case 4: clang(0,b?615:730,.1); clang(.048,b?410:492,.135,.41); rush(.05,.18,.69,2400); break
      case 5: mallet(0,b?223:252,.2); break
      case 6: noise(0,2050,4900,b?.128:.25,.63,.011); rush(.012,b?.121:.214,.96,760); break
      case 7: noise(0,5420,2560,.12,.69); chime(.023,b?988:G,.18,.46); break
      case 8: tone(0,b?206:184,.2,.65,b?103:92,.008,1.1); noise(.015,6400,1900,.054,.42); break
      case 9: drum(0,b?109:90,.19); break
      case 10: clang(0,b?660:699,.105); clang(.079,b?880:932,.125); break
      case 11: chime(0,b?1245:1046,.18); rush(.026,.164,.77); break
      case 12: clang(0,b?320:367,.21); sparks(.038,7,.17,.43); break
      case 13: rush(0,.151,1,b?2550:1890); break
      case -1: tone(0,303,.306,.63,164,.048,.53,1,.016); noise(0,1700,630,.3,.28,.075); break
      case -2: rush(0,.2,1.2,1560); break
      case -3: for(let i=0;i<6;i++)tone(i*.033,156,.033,.66,124,.004,1.7)
        motif([G,C*1.7],.101,.1,.29); break
      case -4: for(let i=0;i<6;i++) tone(i*.026,170+random()*100,.123,.42,180+random()*150,.023,1.9,1,.07); break
      case -5: drum(0,78,.31); for(let i=1;i<5;i++)mallet(i*.063,123+i*13,.139,.49); break
      case -6: drum(0,112,.27); sparks(.037,7,.29,.71); tone(.089,680,.411,.44,1580,.061,.16,1,.036); break
    }
  } else if(kind==='hit'){
    switch(id){
      case 0: bubbles(0,5,.06); noise(0,1900,4900,.15,.63); break
      case 1: noise(0,1150,3580,.11,1.1); mallet(0,197,.12,.54); break
      case 2: chime(0,1230,.12); break
      case 3: mallet(0,659,.1); break
      case 4: noise(0,2100,6350,.103,.83,.013); break
      case 5: clang(0,228,.12); break
      case 6: noise(0,3400,530,.118,.96); tone(0,253,.11,.37,116); break
      case 7: noise(0,2830,1450,.066); noise(.047,4230,900,.056); break
      case 8: tone(0,682,.12,.63,189,.002,.5); break
      case 9: drum(0,95,.093); break
      case 10: noise(0,5120,1870,.084,.92); mallet(.016,296,.08,.43); break
      case 11: glass(0,.145,.37); break
      case 12: sparks(0,5,.093); break
      case 13: case -2: mallet(0,376,.108); break
      case -1: tone(0,259,.18,.51,173,.006,.2); break
      case -3: drum(0,154,.118); break
      case -4: tone(0,318,.145,.53,673,.002,.4); break
      case -5: case -6: drum(0,81,.177); break
    }
  } else if(kind==='cast'){
    switch(id){
      case 0: clang(0,466,.2); bubbles(.14,9,.35); break
      case 1: tone(0,2730,.245,.27,2810,.019,.025,1,.024); noise(0,4150,2500,.24,.31,.03); break
      case 2: tone(0,216,.31,.48,220,.09,1.1,1,.007); tone(0,324,.31,.36,330,.093,.97,1); break
      case 3: tone(0,215,.5,.59,855,.37,.6,1); tone(0,322,.5,.29,1282,.38,.27,1); break
      case 4: noise(0,3890,1540,.161,.87,.012); noise(.196,2040,5100,.188,.76,.018); break
      case 5: drum(0,70,.295); clang(.007,330,.216,.34); break
      case 6: noise(0,372,941,.3,.96,.094,.31); noise(.109,2100,717,.19,.29); break
      case 7: for(let i=0;i<7;i++) noise(i*.039,1480,5000,.072,.83,.01); break
      case 8: mallet(0,319,.059); tone(.019,935,.18,.36,960,.01,.19,1); break
      case 9: motif([G,E,C,G/2],.106,.18); break
      case 10: noise(0,5100,1760,.24,.73,.059); sparks(0,13,.2,.16); break
      case 11: noise(0,1150,3970,.306,.62,.094); bubbles(.117,13,.365); break
      case 12: tone(0,126,.4,.49,658,.32,1.3,1); sparks(.12,7,.212,.18); break
      case 13: for(let i=0;i<8;i++){noise(.033*i,4160,2150,.05,.82); mallet(.033*i,396+i*17,.048,.2)} break
    }
  } else if(kind==='skill'){
    switch(id){
      case 0: motif([C,E,G],.143,.51); break
      case 1: rush(0,.185,1.1); drum(.182,60,.584); glass(.18,.34,.29); break
      case 2:
        for(const f of [C/2,E/2,G/2]){
          tone(0,f,1.18,.29,f,.104,.54,1,.007)
          tone(.019,f*1.006,1.14,.21,f,.115,.84,1,.003)
        }
        noise(0,4650,6900,1.21,.25,.71); break
      case 3: tone(0,1220,.32,.7,103,.019,.62); rush(0,.292,1,1790); break
      case 4: tone(0,557,.303,.5,1760,.19,.09,1); glass(.295,.3,.39); break
      case 5: tone(0,184,.51,.51,790,.37,.61,1); chime(.398,1046,.33); break
      case 6: rush(0,.304,1.62,1360); drum(.259,86,.34); break
      case 7: motif([G/2,C,E,G,C*2,E*2,G*2],.095,.45); noise(0,930,2700,1,.31,.174); break
      case 8: tone(0,106,.21,.84,368,.084,1.43,1); tone(.159,368,.26,.69,86,.015,.97,1); break
      case 9: tone(.15,173,.5,.68,62,.035,1.02,1,.058); drum(.15,59,.45); break
      case 10: rush(0,.157,.96,1820); clang(.112,467,.218,.79); break
      case 11: rush(0,.22,1.16); chime(.056,1130,.26,.31); break
      case 12: drum(0,71,.42); clang(.04,245,.47); sparks(.042,23,.541,.74); break
      case 13: for(let i=0;i<3;i++)rush(.098*i,.127,1,1360+i*538); break
    }
  } else if(kind==='impact'){
    switch(id){
      case 0: noise(0,960,3260,.428,1,.106); break
      case 1: tone(0,650,.36,.56,214,.009,.72,1,.29); break
      case 2: chime(0,1174,.2); break
      case 3: drum(0,82,.44); motif([G,1174],.084,.29,.51,.11); break
      case 4: drum(0,90,.22); break
      case 5: chime(0,1320,.24); break
      case 6: mallet(0,166,.187); noise(0,2620,432,.109,.67); break
      case 7: glass(0,.28,.21); break
      case 8: {const f=[C,E,G][variant%3]; tone(0,f*1.5,.145,.63,f,.001,.36); break}
      case 9: tone(0,1430,.337,.32,1410,.005,.01,1); break
      case 10: drum(0,84,.317); break
      case 11: drum(0,63,.484); noise(0,562,4720,.69,1.12,.016); sparks(.087,18,.52,.37); break
      case 12: sparks(0,7,.15,.83); break
      case 13: mallet(0,[284,357,426][variant%3],.126); break
    }
  } else if(kind==='contact'){
    // The strike has its own signature. The second transient belongs to the
    // surface it hit, so a shield catch never sounds like an unguarded hit.
    if(id===1){
      clang(.006,402,.13,.42);tone(.003,176,.081,.72,113,.001,.29)
    }else if(id===2){
      noise(.004,4210,1220,.087,.86,.002);tone(.011,704,.14,.31,462,.001,.29)
    }else{
      noise(.004,2900,395,.085,.94,.001);tone(.007,167,.126,.81,73,.001,.24)
      mallet(.018,209,.047,.29)
    }
  } else if(kind==='duel'){
    // Short, independent phrases leave the release point free to move with
    // the replay clock. No baked-in impact on the end of a charge.
    switch(id){
      case 'entrance':
        noise(0,1370,163,.27,.7,.012)
        tone(0,121,.38,.65,66,.006,.32)
        tone(.016,182,.31,.31,100,.008,.28)
        noise(.03,310,1240,.36,.35,.25,.49)
        break
      case 'charge':
        tone(.01,147,.47,.4,294,.26,.53,1)
        tone(.014,221,.49,.21,441,.27,.33,1)
        noise(.008,266,2300,.46,.27,.32,.57)
        sparks(.08,5,.24,.13)
        break
      case 'swing':
        rush(0,.165,.78,932)
        tone(0,226,.134,.52,76,.004,.24)
        noise(.009,6200,1320,.073,.56,.002)
        break
      case 'launch':
        noise(0,4200,1320,.097,.61,.002)
        noise(.006,940,2750,.128,.58,.043,.37)
        tone(.01,851,.16,.27,204,.004,.32)
        break
      case 'smash':
        noise(0,3740,465,.061,1.35,.0006)
        tone(0,226,.057,.96,67,.0008,.53)
        tone(.008,97,.32,1.14,48,.003,.17)
        tone(.013,184,.23,.67,107,.003,.21)
        noise(.022,514,97,.26,.58,.014,.62)
        mallet(.029,174,.08,.53)
        break
      case 'critical':
        clang(0,645,.17,.66);sparks(.018,8,.13,.52)
        tone(0,1075,.084,.8,324,.001,.91)
        break
      case 'finish':
        drum(.016,60,.46,.83)
        noise(.026,1770,287,.39,.65,.04)
        tone(.038,276,.37,.36,84,.018,.24)
        tone(.069,414,.34,.23,126,.018,.24)
        break
      case 'guard':
        clang(0,361,.25,.61)
        tone(.008,196,.27,.55,392,.082,.43)
        chime(.052,784,.34,.38)
        break
      case 'heal':
        rush(0,.28,.35,953)
        motif([G/2,C,E,G],.055,.42,.39)
        tone(.02,261.63,.49,.39,261.63,.086,.29,1)
        break
      default: return null
    }
  } else if(kind==='stun') {
    motif([1047,1318,1175],.061,.171,.52)
  } else if(kind==='death'){
    noise(0,1140,285,.32,1.04,.024); tone(0,297,.29,.63,75,.009,.48)
    if(id===-6){ sparks(0,18,.7,.83); motif([G,E,C,G/2],.118,.39) }
  } else if(kind==='break') {
    glass(0,.212,.31); drum(.018,123,.188,.58)
  } else if(kind==='heal'){
    motif([E,G],.059,.213)
  } else if(kind==='shield'){
    tone(0,302,.234,.59,702,.115,.28,1); chime(.123,1211,.182,.41)
  } else if(kind==='stars'){
    stars(variant)
  } else if(kind==='hum'){
    tone(0,98,1,.29,98,.082,.15,1,.008)
  }
  if(!end)return null
  // Quiet early reflections give the longer cues a little space.
  if(kind==='skill' || kind==='ui' || kind==='stars' || kind==='duel'){
    const ms=Math.round(.079*RATE)
    for(let i=end-1;i>=0;i--)data[i+ms]+=.105*data[i]
    end+=ms
  }
  let peak=.0001
  for(let i=0;i<end;i++)peak=Math.max(peak,Math.abs(data[i]))
  const dst=context.createBuffer(1,end,RATE),mono=dst.getChannelData(0)
  const factor=(kind==='skill' || kind==='ui' || kind==='duel' ? .631 : .355)/peak
  for(let i=0;i<end;i++)mono[i]=factor*data[i]
  data.fill(0,0,end)
  return dst
}

// One timeline is built for the viewed matchup. Every cue is in simulation seconds,
// including casts cut short by stuns and each separate bounce of the English skill.
function timeline({events,frames},side) {
  const cues=[], counts=[], casts=[], deaths=[], current=[]
  for(const e of events) if(e.type==='death') deaths[e.to]=e.t
  let frame=0
  for(const e of events){
    const {from,to,id,t,star}=e
    while(frames[frame+1]?.t<=t)frame++
    const units=frames[frame].units, actor=units[from], target=units[to]
    function add(kind,time,who=actor,code=id,volume=1,variant=0,rate=1){
      const pan=((who?.x??3)-3)*(side?-1:1)*.16
      cues.push({kind,t:time,id:code,source:id,event:e,pan,volume:volume*(who?.side===side?1:.73),variant,rate})
    }
    switch(e.type){
      case 'attack': {
        const count=counts[from]=(counts[from]||0)+1
        add('attack',t,actor,id,.49,(count-1)%2,.96+Math.random()*.08)
        break
      }
      case 'hit': {
        if(e.blocked>0 && (e.blocked<e.value || target.shield===0))add('break',t,target,0,.6)
        if(!e.skill)add('hit',t,target,id,e.crit?.82:.52,0,.96+Math.random()*.08)
        // The actual hit is authoritative. Skip cracks for targets that die
        // before a projectile arrives, and separate each real ricochet.
        const cast=current[from]
        if(e.skill&&cast){
          const index=cast.targets.indexOf(to)
          if(id===8||id===13||!cast.sounded){
            add('impact',t,target,id,id===9?.13:.71,id===8||id===13?Math.max(0,index)%3:0,id===10?pitch(Math.min(6,cast.stack)*2):1)
            cast.sounded=true
          }
        }
        const material=e.blocked>0||[5,12,-5,-6].includes(target.id)?1:[2,7,8,9,13].includes(target.id)?2:0
        const level=e.crit?.61:e.skill?.49:.35
        add('contact',t,target,material,level,0,e.crit?.84:.95+Math.random()*.1)
        break
      }
      case 'skill': {
        const release=t+e.delay, land=release+e.flight, stack=casts[from]||0
        add('cast',t,actor,id,id===1?.23:.49,0,id===3?pitch(3*Math.min(stack,5)):1)
        if(e.cancelAt!=null || deaths[from]<release-1e-5 || release>frames.at(-1).t+1e-5)break
        casts[from]=stack+1
        add('skill',release+(id===9?.15:0),actor,id,.65)
        if(star>1)add('stars',release,actor,0,.55,star)
        current[from]={targets:e.targets,stack,sounded:false}
        if([0,2,5,7,12].includes(id)){
          add('impact',land,target,id,.63)
          current[from].sounded=true
        }
        break
      }
      case 'shield':
        if(!t)add('shield',t,target,0,.28)
        if(id===12){
          for(let j=0;j<e.duration;j++){
            if(j&&!frames.find(f=>f.t>=t+j)?.units[to]?.shield)break
            add('hum',t+j,target,0,.057)
          }
        }
        break
      case 'heal':
        if(e.value>=55 && id!==7 && id!==0)add('heal',t,target,0,.25)
        break
      case 'death': add('death',t,target,target.id===-6?-6:0,.64); break
      case 'stun': add('stun',t,target,0,.31); break
    }
  }
  return cues.sort((a,b)=>a.t-b.t)
}

const burst = {attack:2,hit:2,contact:2,heal:1,shield:1,stun:1,death:2,cast:3,impact:4,skill:4,stars:2,break:1,hum:1}
const priority = {skill:9,death:8,impact:7,stars:6,cast:5,stun:4,break:4,contact:3,hit:3,attack:2,heal:1,shield:1,hum:0}
const uiGain = {tick:.16,click:.27,lock:.32,sell:.35,roll:.38,move:.42,error:.36,ready:.45,buy:.45,champion:.79}

export class Sound {
  constructor(){
    this.cache=new Map()
    this.voices=new Set()
    this.muted=false
    this.stop()
  }
  async _loadBank(name){
    // A single JSON line of [cue key, byte length] pairs precedes complete Ogg streams.
    const response=await fetch(new URL('./sfx/'+name+'.bin',import.meta.url))
    if(!response.ok)return
    const data=await response.arrayBuffer(), bytes=new Uint8Array(data)
    const end=bytes.indexOf(10)
    if(end<0)return
    const index=JSON.parse(new TextDecoder().decode(bytes.subarray(0,end)))
    let offset=end+1
    // Allow one asynchronous decode per bank at a time. A bad clip falls back alone.
    for(const [key,size] of index){
      if(this.ctx.state==='closed'||!Number.isInteger(size)||size<1||offset+size>data.byteLength)return
      const clip=data.slice(offset,offset+size)
      offset+=size
      try {
        const buffer=await this.ctx.decodeAudioData(clip)
        if(!buffer?.length)continue
        // The T10 skill file had its 150 ms opening rest trimmed. The synth still has it.
        if(key==='skill/9/0')this.delayedSkill=buffer
        this.cache.set(key,buffer)
      } catch { /* Keep this cue available through patch(). */ }
    }
  }
  unlock(){
    if(this.muted)return
    try {
      if(!this.ctx){
        const Audio=globalThis.AudioContext || globalThis.webkitAudioContext
        if(!Audio)return
        const ctx=new Audio({latencyHint:'interactive'})
        const master=ctx.createGain(), limiter=ctx.createDynamicsCompressor()
        master.gain.value=.79
        limiter.threshold.value=-12
        limiter.ratio.value=6
        limiter.knee.value=8
        limiter.attack.value=.003
        limiter.release.value=.14
        master.connect(limiter)
        limiter.connect(ctx.destination)
        this.battle=ctx.createGain()
        this.battle.connect(master)
        this.master=master
        this.ctx=ctx
        if(ctx.decodeAudioData && globalThis.document?.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"')){
          this.loading=Promise.allSettled(banks.map(name=>this._loadBank(name)))
        }
        if(globalThis.requestIdleCallback){
          const keys=['buy','move','roll','xp','sell','battle','round','win','lose','star2','star3','champion']
          const prepare=deadline=>{
            if(keys.length && deadline.timeRemaining()>3)this._sample({kind:'ui',id:keys.shift(),variant:0})
            if(keys.length)requestIdleCallback(prepare)
          }
          requestIdleCallback(prepare)
        }
      }
      if(['suspended','interrupted'].includes(this.ctx.state)) this.ctx.resume().catch(()=>{})
    } catch { /* Gameplay remains available in browsers with audio disabled. */ }
  }
  mute(value){
    this.muted=!!value
    if(!value)this.unlock()
    if(!this.ctx)return
    this.master.gain.setTargetAtTime(value?0:.79,this.ctx.currentTime,.008)
    if(value)this._fade(true)
  }
  ui(key){
    if(!this.muted)this._voice({kind:'ui',id:key,volume:uiGain[key]??.59,variant:0,rate:1,pan:0})
  }
  _sample({kind,id,variant=0}){
    if(kind==='impact'&&(id===8||id===13))variant%=3
    const key=kind+'/'+id+'/'+variant
    if(!this.cache.has(key))this.cache.set(key,patch(this.ctx,kind,id,variant))
    return this.cache.get(key)
  }
  _voice(cue){
    const ctx=this.ctx
    if(!ctx || ctx.state==='closed' || this.muted)return
    const buffer=this._sample(cue)
    if(!buffer)return
    const bus=cue.kind==='ui'||cue.foreground?this.master:this.battle
    const src=ctx.createBufferSource(), gain=ctx.createGain()
    src.buffer=buffer
    src.playbackRate.value=cue.rate
    gain.gain.value=cue.volume
    src.connect(gain)
    if(cue.pan && ctx.createStereoPanner){
      const p=ctx.createStereoPanner()
      p.pan.value=cue.pan
      gain.connect(p)
      p.connect(bus)
    } else gain.connect(bus)
    const voice={src,gain,ui:cue.kind==='ui',foreground:cue.foreground}
    this.voices.add(voice)
    src.onended=()=>this.voices.delete(voice)
    // T10's rest is in the replay timeline, never a wall-clock delay.
    const trim=(cue.kind==='skill'&&cue.id===9&&buffer!==this.delayedSkill) ? .15 : 0
    src.start(0,trim)
  }
  _fade(all=false){
    for(const v of this.voices)if(all||!v.ui){
      const t=this.ctx.currentTime
      v.gain.gain.setTargetAtTime(0,t,.006)
      v.src.stop(t+.03)
      this.voices.delete(v)
    }
  }
  play(replay,side=0){
    this.stop()
    this.cues=timeline(replay,side)
    // Warm distinct samples in idle time, without blocking the first frame.
    if(!this.ctx || this.muted || !globalThis.requestIdleCallback)return
    const queue=this.cues
    const effects=['entrance','charge','launch','swing','smash','critical','finish','guard','heal']
    const samples=[...effects.map(id=>({kind:'duel',id})),...queue]
    let i=0
    const warm=deadline=>{
      if(this.cues!==queue || this.muted)return
      const start=performance.now()
      while(i<samples.length && deadline.timeRemaining()>2 && performance.now()-start<3)this._sample(samples[i++])
      if(i<samples.length)requestIdleCallback(warm)
    }
    requestIdleCallback(warm)
  }
  _duck(level,hold) {
    const now=this.ctx.currentTime,param=this.battle.gain
    const old=param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(old,now)
    param.setTargetAtTime(level,now,.013)
    param.setTargetAtTime(1,now+hold,.15)
  }
  cueDuel(info,phase){
    if(!info||!this.battle||!audible(this.ctx)||this.muted)return
    const {id,skill,crit,kill,heal,guard}=info
    const now=this.ctx.currentTime
    if((this.foreground.get(phase+'/'+id)??-1)>now)return
    this.foreground.set(phase+'/'+id,now+.1)
    // Toggling the theater mid-shot or catching up after a long frame can
    // cross multiple markers at once. Keep just the most recent accent.
    if(this.focus?.id===id&&now-this.focus.at<.016){
      for(const v of this.voices)if(v.foreground){
        v.gain.gain.setTargetAtTime(0,now,.002)
        v.src.stop(now+.009)
        this.voices.delete(v)
      }
    }
    this.focus={id,phase,at:now,action:info.action,hit:info.e,contact:false}
    const play=(kind,id,volume,pan,rate=1)=>{
      if(kind!=='duel')this.foreground.set(kind+'/'+id,now+.125)
      this._voice({kind,id,volume,pan,rate,foreground:true})
    }
    const accent=(name,volume,pan=0,rate=1)=>play('duel',name,volume,pan,rate)
    // The foreground always travels from the left to the right of the duel.
    // Ambient battle sound stays spatially tied to the underlying board.
    if(phase==='start'){
      this._duck(.33,1.1)
      accent('entrance',.69,-.22)
      if(skill){
        accent('charge',.43,-.26,heal?1.18:1)
        play('cast',id,id===1?.33:.62,-.35)
      }
    }else if(phase==='release'){
      this._duck(.23,.62)
      accent([1,5,6,9,12,-5].includes(id)?'swing':'launch',(heal||guard) ? .24 : .51,-.21)
      if(!skill||id!==9)play(skill?'skill':'attack',id,skill?.66:.82,-.24)
    }else if(phase==='impact'){
      this._duck(.17,kill?.52:.32)
      if(heal||guard||(info.blocked>0&&!info.amount)){
        accent(heal?'heal':'guard',.83,.14)
      }else{
        if(info.covered||info.blocked>0)accent('guard',.32,.38,1.3)
        accent('smash',(skill||crit||kill) ? .94 : .72,.09,kill ? .86 : 1)
        if(crit)accent('critical',.63,.32)
        if(kill)accent('finish',.61,-.06)
      }
      play(skill?'impact':'hit',id,(id===9&&skill) ? .22 : .7,.28)
    }
  }
  // The caller passes simulation seconds, never wall time. Emit only after
  // crossing a marker so hit stops, camera cuts and speed changes cannot
  // leave pre-scheduled sounds playing ahead of the animation.
  update(t,rate=1){
    if(!this.cues.length||!Number.isFinite(t))return
    if(t<this.last-.04){
      this._fade();this.i=0;this.used={};this.resetAt=0;this.focus=null;this.foreground.clear()
      this._resetBattle()
    }
    this.last=t
    const clock=this.ctx,enabled=audible(clock)&&!this.muted
    const pending=[]
    const speed=Number.isFinite(rate)?Math.max(.05,rate):1
    const grace=Math.min(.3,Math.max(.065,speed*.13))
    while(this.i<this.cues.length&&this.cues[this.i].t<=t+1e-6){
      const cue=this.cues[this.i++]
      if(enabled&&cue.t>=t-grace)pending.push(cue)
    }
    if(!pending.length)return
    const now=clock.currentTime
    if(now>=this.resetAt){
      this.resetAt=now+.06
      this.used={}
    }
    const focus=this.focus
    // Dampen pitch moderately in slow motion. Attack timing still follows
    // the replay exactly, and speed-up never turns instruments into chirps.
    const bend=Math.max(.81,Math.min(1.095,speed**.12))
    pending.sort((a,b)=>priority[b.kind]-priority[a.kind] || b.volume-a.volume)
    for(const cue of pending){
      const {kind,id,variant}=cue
      if(focus&&cue.event===focus.action){
        if(kind==='attack'||kind==='cast'||kind==='skill'&&id!==9)continue
      }
      if((this.foreground.get(kind+'/'+id)??-1)>now)continue
      if(kind==='contact'&&focus?.phase==='impact'&&(focus.hit?cue.event===focus.hit:cue.source===focus.id)&&now-focus.at<.13){
        if(!focus.contact)this._voice({...cue,pan:.38,foreground:true,volume:.48})
        focus.contact=true
        continue
      }
      const count=this.used[kind]||0,key=kind+'/'+id+'/'+variant
      if(this.used[key]||count>=burst[kind]||this.voices.size>=(priority[kind]<5?14:20))continue
      this.used[key]=true
      this.used[kind]=count+1
      this._voice({...cue,volume:cue.volume/(1+count*.63),rate:cue.rate*bend})
    }
  }
  seek(t,rate){this.update(t,rate)}
  _resetBattle(){
    if(!this.battle)return
    const now=this.ctx.currentTime
    this.battle.gain.cancelScheduledValues(now)
    this.battle.gain.setValueAtTime(1,now)
  }
  stop(){
    this._fade()
    this.focus=null
    this.foreground=new Map()
    this._resetBattle()
    this.cues=[]
    this.i=0
    this.last=-1
    this.resetAt=0
    this.used={}
  }
}
