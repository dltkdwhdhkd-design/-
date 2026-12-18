// 쌤토체스 · shared, indexed effect banks and independent stereo scores.
// Generated fallbacks cover the first click, a partial download or codec failure.
const banks=['hits','swings','casts','spells']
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
      case 14: rush(0,.19,.86,690); clang(.042,b?262:221,.143,.41); break
      case 15: chime(0,b?G:E,.148); tone(.046,b?392:330,.159,.54,b?1176:988,.013); break
      case 16: noise(0,3460,1130,.093,.8); rush(.053,.138,.73,b?1980:1750); break
      case 17: noise(0,540,2540,.145,1,.045); tone(.064,b?352:298,.122,.55,b?670:610,.01); break
      case 18: mallet(0,b?344:288,.075); rush(.02,.165,.7,880); break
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
      case 14: drum(0,94,.149); clang(.006,260,.19,.46); break
      case 15: clang(0,659,.135,.65); chime(.026,988,.15,.32); break
      case 16: noise(0,4210,810,.094); chime(.015,G,.135,.29); break
      case 17: noise(0,2850,350,.122,1.1); bubbles(0,4,.085,.48); break
      case 18: mallet(0,180,.116); noise(.009,1680,290,.066,.71); mallet(.056,354,.08,.26); break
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
      case 14: for(let i=0;i<3;i++)clang(.136*i,131*(i+1),.22,.46)
        tone(0,98,.51,.4,261,.39,.18,1); break
      case 15: for(let i=0;i<9;i++)mallet(.059*i,392*pitch(i*2),.117,.33)
        tone(0,262,.602,.39,784,.478,.19,1); break
      case 16: for(let i=0;i<3;i++)noise(.112*i,3660,710,.154,.86,.021)
        motif([E,G,880],.127,.239,.32,.028); break
      case 17: rush(0,.426,.76,805); bubbles(.084,9,.34,.28); break
      case 18: mallet(0,246,.138); mallet(.131,328,.122)
        tone(.181,330,.335,.46,880,.227,.18,1); rush(.284,.27,.81,820); break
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
      case 14: drum(0,69,.43,.94); clang(.017,196,.45,.65); motif([G/2,C,G],.064,.374,.35,.038); break
      case 15: rush(0,.27,.68,1420); tone(0,510,.17,.47,1360,.097)
        tone(.146,1360,.192,.54,316,.019); break
      case 16: rush(0,.194,.71,1660); rush(.101,.173,.47,1940)
        motif([G,880,C*2],.071,.281,.39); break
      case 17: noise(0,890,4170,.211,1.22,.074); motif([C,E,G,C*2],.035,.16,.25); break
      case 18: drum(0,74,.32); mallet(.004,184,.226,1.05); clang(.034,392,.275,.62); break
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
      case 14: chime(0,C,.27); chime(.055,C*2,.39,.39); break
      case 15: drum(0,84,.276); glass(.021,.31,.15); chime(.026,G,.336,.51); break
      case 16: motif([E,G,C*2],.076,.374,.52); break
      case 17: noise(0,2540,300,.258,1.36); bubbles(.004,11,.254,.54); drum(0,129,.134,.64); break
      case 18: mallet(0,276,.174); motif([G,C*2],.12,.31,.61,.061); break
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
  } else if(kind==='accent'){
    // A single short accent can rise above overlapping board hits.
    if(id==='guard'){
      clang(0,361,.14,.61)
      tone(.008,196,.16,.55,392,.04,.43)
      chime(.03,784,.15,.38)
    }else if(id==='critical'){
      clang(0,645,.17,.66);sparks(.018,8,.13,.52)
      tone(0,1075,.084,.8,324,.001,.91)
    }else{
      noise(0,3740,465,.061,1.35,.0006)
      tone(0,226,.057,.96,67,.0008,.53)
      tone(.008,97,.19,1.14,48,.003,.17)
      tone(.013,184,.17,.67,107,.003,.21)
      mallet(.029,174,.08,.53)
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
  if(kind==='skill' || kind==='ui' || kind==='stars'){
    const ms=Math.round(.079*RATE)
    for(let i=end-1;i>=0;i--)data[i+ms]+=.105*data[i]
    end+=ms
  }
  let peak=.0001
  for(let i=0;i<end;i++)peak=Math.max(peak,Math.abs(data[i]))
  const dst=context.createBuffer(1,end,RATE),mono=dst.getChannelData(0)
  const factor=(kind==='skill' || kind==='ui' ? .631 : .355)/peak
  for(let i=0;i<end;i++)mono[i]=factor*data[i]
  data.fill(0,0,end)
  return dst
}

// One timeline is built for the viewed matchup. Every cue is in simulation seconds,
// including casts cut short by stuns and each separate bounce of the English skill.
function timeline({events,frames},side) {
  const cues=[], hits=[], casts=[], deaths=[], current=[]
  for(const e of events) if(e.type==='death') deaths[e.to]=e.t
  let frame=0
  for(const e of events){
    const {from,to,id,t,star}=e
    while(frames[frame+1]?.t<=t)frame++
    const units=frames[frame].units, actor=units[from], target=units[to]
    function add(kind,time,who=actor,code=id,volume=1,variant=0,rate=1){
      const dx=who?.px==null ? (who?.x??3)-3 : who.px-3.25
      const pan=dx*(side?-1:1)*.17
      cues.push({kind,t:time,id:code,pan,volume:volume*(who?.side===side?1:.82),variant,rate})
    }
    // Support spells can be interrupted or lose their target mid-flight.
    // Tie their impact to the first actual recipient, once per cast.
    if(e.type==='shield'||e.type==='heal'||e.type==='haste'){
      const cast=current[from]
      if(cast&&!cast.sounded&&Math.abs(cast.land-t)<.0001&&cast.targets.includes(to)){
        add('impact',t,target,id,.66)
        cast.sounded=true
      }
    }
    switch(e.type){
      case 'attack': {
        // Keep the accelerating part of the gesture just before the real
        // release, including very fast attacks. A cancelled swing has no hit.
        const release=t+e.delay,begin=Math.max(t,release-.145)
        if(e.cancelAt!=null&&e.cancelAt<=begin)break
        const rate=clamp(.145/Math.max(.065,e.delay),.96,1.23)
        add('attack',begin,actor,id,e.cancelAt==null?.45:.23,(e.variant||0)%2,rate*(.97+Math.random()*.06))
        break
      }
      case 'hit': {
        const blocked=e.blocked>0 && e.blocked>=e.value
        if(e.blocked>0 && e.shieldAfter===0)add('break',t,target,0,.63)
        if(!e.skill){
          const seq=hits[from]||0
          hits[from]=seq+1
          add('hit',t,target,id,blocked?.3:e.crit?.92:e.reaction?.84:.72,e.reaction?1:seq%2,.966+Math.random()*.068)
          if(e.reaction&&!blocked)add('pulse',t,target,12,.52)
        }
        // The actual hit is authoritative. Skip cracks for targets that die
        // before a projectile arrives, and separate each real ricochet.
        const cast=current[from]
        if(e.skill&&cast){
          const index=cast.targets.indexOf(to)
          if(id===8||id===13||!cast.sounded){
            add('impact',t,target,id,id===9?.49:.76,id===8||id===13?Math.max(0,index)%3:0,id===10?pitch(Math.min(6,cast.stack)*2):1)
            cast.sounded=true
          }
        }
        // The actual recipient determines the pan, even after an interception.
        if(blocked||e.covered!=null)add('accent',t,target,'guard',.61)
        else if(e.crit)add('accent',t,target,'critical',.69)
        else if(!e.hpAfter||e.skill)add('accent',t,target,'strong',e.hpAfter?.53:.7,0,e.hpAfter?1:.88)
        else{
          const material=e.blocked>0||[5,12,14,-5,-6].includes(target.id)?1:[2,7,8,9,13,16].includes(target.id)?2:0
          add('contact',t,target,material,.34,0,.95+Math.random()*.1)
        }
        break
      }
      case 'skill': {
        const release=t+e.delay, stack=casts[from]||0
        add('cast',t,actor,id,.5,0,id===3?pitch(3*Math.min(stack,5)):1)
        if(e.cancelAt!=null || deaths[from]<release-1e-5 || release>frames.at(-1).t+1e-5)break
        if(e.kind!=='ambush')casts[from]=stack+1
        add('skill',release+(id===9?.15:0),actor,id,.71)
        if(star>1)add('stars',release,actor,0,.55,star)
        current[from]={targets:e.targets,stack,sounded:false,land:release+e.flight}
        break
      }
      case 'shield':
        if(!t)add('shield',t,target,0,.28)
        if(t>0&&id===12&&e.duration>0){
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

const burst = {pulse:1,attack:2,hit:2,contact:2,heal:1,shield:1,stun:1,death:2,cast:2,impact:3,skill:3,stars:1,break:1,hum:1,accent:1}
const priority = {pulse:7,impact:10,skill:9,death:8,accent:7,cast:6,stars:5,break:5,hit:4,stun:3,contact:2,attack:2,heal:1,shield:1,hum:0}
const uiGain={tick:.28,click:.32,lock:.55,sell:.54,roll:.50,move:.48,error:.54,ready:.54,buy:.62,equip:.61,unequip:.51,tactic:.55,champion:.93,battle:.77,star2:.81,star3:.88,win:.83,lose:.71}
// Each file is one gapless MP3 stream. The short table indexes source frames
// at 48 kHz, so timing also holds on devices running a 44.1 kHz audio context.
const defaults={music:46,battle:86,ui:72}
const levelsKey='chess:mixer-v1'
const mixVersion='stage1'
const asset=name=>new URL('./sfx/'+name+'?v='+mixVersion,import.meta.url)
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const gainAt=(param,value,time,tau=.025)=>{
  param.cancelScheduledValues(time)
  param.setTargetAtTime(value,time,tau)
}
function gain(ctx,amount,out){
  const node=ctx.createGain()
  node.gain.value=amount
  if(out)node.connect(out)
  return node
}

// A short stereo hall, shared across all characters. The direct signal carries
// the strike. A diffuse, darker field behind it gives the board a sense of size.
function hall(ctx,output){
  if(!ctx.createConvolver)return null
  const h=ctx.createConvolver(),rate=ctx.sampleRate
  const ir=ctx.createBuffer(2,Math.round(.66*rate),rate)
  let seed=7971
  for(let ch=0;ch<2;ch++){
    const channel=ir.getChannelData(ch)
    let smooth=0,slow=0
    for(let i=Math.floor(.016*rate);i<channel.length;i++){
      const t=i/rate
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      smooth+=.42*(seed/2147483648-1-smooth)
      slow+=.036*(smooth-slow)
      channel[i]=(smooth-slow)*Math.exp(-9*t)*.055
    }
    for(const [t,g] of [[.022,.41],[.037,-.3],[.053,.23],[.083,.15]])
      channel[Math.round((t+ch*.005)*rate)]+=g
  }
  h.normalize=false;h.buffer=ir;h.connect(output)
  return h
}

export class Sound {
  constructor(){
    this.cache=new Map()
    this.voices=new Set()
    this.levels={...defaults}
    try{
      const stored=JSON.parse(localStorage.getItem(levelsKey))
      for(const key of Object.keys(defaults)){
        if(Number.isFinite(stored?.[key]))this.levels[key]=clamp(stored[key],0,100)
      }
    }catch{}
    this.muted=false
    this.scene='home'
    this.musicBuffers=new Map()
    this.starts={prep:0,battle:0}
    this.stop()
  }
  async _loadBank(name){
    const response=await fetch(asset(name+'.bin'))
    if(!response.ok)return
    const data=await response.arrayBuffer(),bytes=new Uint8Array(data)
    const end=bytes.indexOf(10)
    if(end<0)return
    const [length,index]=JSON.parse(new TextDecoder().decode(bytes.subarray(0,end)))
    const buffer=await this.ctx.decodeAudioData(data.slice(end+1))
    // Some decoders preserve the LAME encoder priming samples.
    const pad=buffer.duration-length/RATE>.019 ? 1105 : 0
    for(const [key,offset,n] of index){
      if(offset<0||n<=0||offset+n>length)continue
      this.cache.set(key,{buffer,offset:(offset+pad)/RATE,length:n/RATE})
    }
  }
  async _loadMusic(name){
    const response=await fetch(asset(name+'.mp3'))
    if(!response.ok)return
    const buffer=await this.ctx.decodeAudioData(await response.arrayBuffer())
    if(buffer.duration<39.995)return
    this.musicBuffers.set(name,buffer)
    this._syncMusic()
  }
  unlock(){
    if(this.muted)return
    try {
      if(!this.ctx){
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
        if(!Audio)return
        const ctx=new Audio({latencyHint:'interactive'})
        const limiter=ctx.createDynamicsCompressor()
        limiter.threshold.value=-8
        limiter.ratio.value=10
        limiter.knee.value=6
        limiter.attack.value=.002
        limiter.release.value=.12
        limiter.connect(ctx.destination)
        this.ctx=ctx
        this.master=gain(ctx,globalThis.document?.hidden?0:.94,limiter)
        this.duck=gain(ctx,1,this.master)
        this.bus={}
        for(const key of Object.keys(defaults))
          this.bus[key]=gain(ctx,this.levels[key]/100,key==='music'?this.duck:this.master)
        try{
          const room=hall(ctx,this.master)
          if(room){
            this.bus.battle.connect(gain(ctx,.166,room))
            this.bus.ui.connect(gain(ctx,.096,room))
          }
        }catch{} // The dry channels remain available on restricted devices.
        this.loading=Promise.allSettled([
          this._loadBank('touch'),this._loadBank('touch2'),this._loadMusic('prep'),
          ...banks.map(name=>this._loadBank(name)),this._loadMusic('battle')
        ])
      }
      if(['suspended','interrupted'].includes(this.ctx.state))this.ctx.resume().catch(()=>{})
    }catch{ /* Audio is optional. Never hold up a match. */ }
  }
  setLevel(key,value){
    if(!Object.hasOwn(defaults,key)||!Number.isFinite(value))return
    this.levels[key]=Math.round(clamp(value,0,100))
    if(this.ctx)gainAt(this.bus[key].gain,this.levels[key]/100,this.ctx.currentTime)
    if(key==='music')this._syncMusic()
    try{localStorage.setItem(levelsKey,JSON.stringify(this.levels))}catch{}
  }
  sceneFor(phase){
    this.scene=phase
    this._syncMusic()
  }
  _syncMusic(){
    const ctx=this.ctx
    if(!ctx)return
    const t=ctx.currentTime,want=this.scene==='battle'?'battle':'prep'
    const available=!this.muted&&this.levels.music&&!globalThis.document?.hidden
    const buffer=available&&this.musicBuffers.get(want)
    const prev=this.track
    const target=({battle:.88,result:.45,end:.61,carousel:.91,prep:1,home:.78})[this.scene]??.78
    if(prev&&buffer&&prev.name===want){
      if(prev.target!==target)gainAt(prev.fade.gain,target,t,.18)
      prev.target=target
      return
    }
    if(prev){
      // Enter at a different bar on the next round. Switching the observed
      // player within one battle never restarts either loop.
      const elapsed=t-prev.at+prev.offset
      this.starts[prev.name]=(Math.floor(elapsed/4)+1)*4%40
      gainAt(prev.fade.gain,0,t,.103)
      prev.src.stop(t+.63)
      this.track=null
    }
    if(!buffer)return
    const src=ctx.createBufferSource(),fade=gain(ctx,0,this.bus.music)
    src.buffer=buffer;src.loop=true
    const start=buffer.duration>40.019?1105/RATE:0
    src.loopStart=start;src.loopEnd=Math.min(buffer.duration,start+40)
    src.connect(fade)
    const offset=this.starts[want]
    src.start(t,start+offset)
    gainAt(fade.gain,target,t,want==='battle'?.068:.22)
    this.track={name:want,src,fade,offset,at:t,target}
  }
  _dip(intensity=.69,hold=.105){
    const t=this.ctx.currentTime,g=this.duck.gain
    if(this.duckUntil>t+hold)return
    this.duckUntil=t+hold
    gainAt(g,intensity,t,.021)
    g.setTargetAtTime(1,this.duckUntil,.19)
  }
  visibility(){
    if(!this.ctx)return
    const hidden=globalThis.document?.hidden
    gainAt(this.master.gain,hidden||this.muted?0:.94,this.ctx.currentTime,.012)
    if(hidden)this._fade(true)
    this._syncMusic()
  }
  mute(value){
    this.muted=!!value
    if(!value)this.unlock()
    if(!this.ctx)return
    if(value)this._fade(true)
    this.visibility()
  }
  ui(key){
    if(this.muted||!this.ctx||!this.levels.ui||globalThis.document?.hidden)return
    if(['star2','star3','win','champion','battle','lose','draw'].includes(key))
      this._dip(.53,key==='champion'?1.52:.54)
    const light=['click','buy','move','roll','equip','sell'].includes(key)
    const rate=light?.977+Math.random()*.046:1
    this._voice({kind:'ui',id:key,volume:uiGain[key]??.72,variant:0,rate,pan:0})
  }
  preview(key){
    if(!this.ctx||this.muted)return
    if(key==='ui')this.ui('buy')
    if(key==='battle')this._voice({kind:'hit',id:12,variant:1,rate:1,volume:.7,pan:0})
  }
  _sample({kind,id,variant=0}){
    if(kind==='impact'&&(id===8||id===13))variant%=3
    const key=kind+'/'+id+'/'+variant
    if(!this.cache.has(key)){
      const code=kind==='ui'?({equip:'lock',unequip:'move',turn:'round',pick:'buy',tactic:'ready',draw:'round'}[id]||id):id
      const clip=patch(this.ctx,kind==='pulse'?'accent':kind,kind==='pulse'?'strong':code,variant)
      const offset=kind==='skill'&&id===9?.15:0
      this.cache.set(key,clip?{buffer:clip,offset,length:clip.duration-offset}:null)
    }
    return this.cache.get(key)
  }
  _voice(cue){
    const ctx=this.ctx,ui=cue.kind==='ui',family=ui?'ui':'battle'
    if(!ctx||ctx.state==='closed'||this.muted||!this.levels[family])return
    const clip=this._sample(cue)
    if(!clip)return
    const bus=this.bus[family]
    const src=ctx.createBufferSource(), gain=ctx.createGain()
    src.buffer=clip.buffer
    src.playbackRate.value=cue.rate
    gain.gain.value=cue.volume
    src.connect(gain)
    if(cue.pan&&ctx.createStereoPanner){
      const p=ctx.createStereoPanner()
      p.pan.value=clamp(cue.pan,-.79,.79)
      gain.connect(p)
      p.connect(bus)
    }else gain.connect(bus)
    const voice={src,gain,ui}
    this.voices.add(voice)
    src.onended=()=>this.voices.delete(voice)
    src.start(ctx.currentTime,clip.offset,clip.length)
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
    let i=0
    const warm=deadline=>{
      if(this.cues!==queue || this.muted)return
      const start=performance.now()
      while(i<queue.length && deadline.timeRemaining()>2 && performance.now()-start<3)this._sample(queue[i++])
      if(i<queue.length)requestIdleCallback(warm)
    }
    requestIdleCallback(warm)
  }
  // Read the shared board clock on every frame. Crossing a marker emits one
  // cue at most, even after pausing, resuming or changing playback speed.
  update(t,rate=1){
    if(!this.cues.length||!Number.isFinite(t))return
    if(t<this.last-.04){
      this._fade();this.i=0;this.used={};this.resetAt=0
    }
    this.last=t
    const clock=this.ctx,enabled=audible(clock)&&!this.muted&&this.levels.battle>0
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
    // Preserve the pitch of each attack. At higher playback rates lower
    // the level of simultaneous effects and reserve voices for key skills.
    const crowded=1/Math.sqrt(Math.max(1,speed**.5,pending.length/7))
    pending.sort((a,b)=>priority[b.kind]-priority[a.kind] || b.volume-a.volume)
    for(const cue of pending){
      const {kind,id,variant}=cue
      const count=this.used[kind]||0,key=kind+'/'+id+'/'+variant
      if(this.used[key]||count>=burst[kind]||this.voices.size>=(priority[kind]<5?14:20))continue
      if(kind==='impact'||kind==='skill')this._dip(.68,.15)
      else if(kind==='accent'&&id==='critical')this._dip(.79,.07)
      this.used[key]=true
      this.used[kind]=count+1
      const scale=priority[kind]>=7?Math.max(.78,crowded):Math.max(.48,crowded)
      this._voice({...cue,volume:cue.volume*scale/(1+count*.63)})
    }
  }
  seek(t,rate){this.update(t,rate)}
  stop(){
    this._fade()
    this.cues=[]
    this.i=0
    this.last=-1
    this.resetAt=0
    this.used={}
  }
}
