// Classroom league. The host is the only writer. All state is JSON serializable.
import { T, LESSONS, partnerFor, unitValue, TRAITS, PERKS, ITEMS, ADVANCED_ITEMS, GEAR_KEYS, itemById, fusionFor, equipment, traits, fight, monsterBoard, previewBoard, planFlank } from './battle.js';

export { ITEMS, itemById };
import {owner,openTurn,pursue,pickDeadline,CAROUSEL_TIME,isCarouselRound} from './orbit.js';
export {CAROUSEL_TIME,isCarouselRound};
export const INCOME_BUFFS = [
  ['grant','학급 지원금','지금 1골드를 받고 매 라운드 1골드를 더 받습니다.','coin','#ffbf59'],
  ['interest','저축 장려금','다음 라운드부터 보유한 10골드마다 추가 이자 1골드를 받습니다. 최대 3골드입니다.','savings','#65d1a3'],
  ['coupon','교환권','매 라운드 첫 상점 새로고침이 무료입니다. 남은 횟수는 이월되지 않습니다.','roll','#a5a0f2'],
].map(([id,name,desc,icon,color])=>({id,name,desc,icon,color}));
export const buffById=id=>INCOME_BUFFS.find(buff=>buff.id===id);

export function streakGold(streak) {
  const n = Math.abs(streak);
  return n >= 5 ? 3 : n === 4 ? 2 : n >= 2 ? 1 : 0;
}

export function incomeDetails(p) {
  const base = 5, saved = Math.floor(p.gold / 10);
  const interest = Math.min(5, saved);
  const streak = p.rank ? 0 : streakGold(p.streak);
  // Before battle, the preview has no single-match award. Once settled, its
  // winner or comeback reward is paid exactly once alongside the next income.
  const pending = p.last && !p.last.paid ? p.last : null;
  const winBonus = pending?.winBonus ?? 0, lossBonus = pending?.lossBonus ?? 0;
  const trait = traits(p.board)[12] >= 2 ? 1 : 0;
  const bonus = p.incomeBuff === 'grant' ? 1 : p.incomeBuff === 'interest' ? Math.min(3,saved) : 0;
  return { base, interest, streak, trait, bonus, winBonus, lossBonus,
    total: base + interest + streak + trait + bonus + winBonus + lossBonus };
}

export const XP = Object.freeze([0, 2, 4, 6, 8, 10, 14, 18, 22, 0]);
export const MAX_PLAYERS = 16;
export const PVE = Object.freeze([1, 2, 6, 11, 16]);
// Short fields concentrate losses on fewer teams. Set the health budget
// once at creation, including fill bots. Never rescale it on elimination.
export const startingHp=count=>5*Math.round(7+33/count);
// Old checkpoints predate the per-room budget. Keep their original scale.
export const teamHp=g=>g.startHp??60;
export const extraDamage=g=>g.pve?0:Math.floor(g.round/4);
// Round the total once. Three surviving 1-stars carry the same value as
// one 2-star. There is no shop price for monsters.
export const lossDamage=(g,count,cost)=>g.pve?count:extraDamage(g)+Math.ceil(g.round*cost/60);
export const drawDamage=g=>g.round>=17?Math.ceil(extraDamage(g)/2):0;
const TRAINING = [3, 7, 12];
const LEVEL_CAP = XP.length - 1;
const B = 28, S = 9, N = B + S;
const BOT_NAMES = ['분필', '지우개', '출석부', '실내화', '급식판', '종소리', '사물함'];
const PLANS = [
  [1, 2, 3, 4], [0, 5, 11, 12],
  [6, 7, 10, 13], [3, 4, 11, 12],
  [1, 2, 6, 7], [5, 8, 9, 10], [1, 2, 8, 13],
  [14, 15, 3, 4], [14, 15, 2, 17], [16, 18, 8, 9, 13],
  [17, 10, 1, 2], [12, 17, 15, 11], [5, 6, 7, 16], [5, 18, 16, 9]
];

// Keep the pairing stream and each player's shop stream independent.
function random(obj) {
  let x = obj.rng;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  obj.rng = x >>> 0;
  return obj.rng / 4294967296;
}
function subSeed(obj) {
  random(obj);
  // SplitMix32 avalanche keeps consecutive seats from drawing shifted copies
  // of the same opening shop.
  let x = obj.rng | 0;
  x = Math.imul(x ^ x >>> 16, 0x21f0aaad);
  x = Math.imul(x ^ x >>> 15, 0x735a2d97);
  return (x ^ x >>> 15) >>> 0;
}
function shuffle(obj, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(obj) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export const COPIES_PER_TEAM = 6;

// Only the host (or solo game) has all benches and shops. Derive stock
// from the current holders so a merge, sale, elimination or restored save
// needs no second, independently persisted ledger.
export function remainingCopies(g) {
  const stock = Array(T.length).fill(g.players.length * COPIES_PER_TEAM);
  for (const p of g.players) {
    if (p.hp <= 0 || p.rank) continue;
    for (const row of [p.board, p.bench]) {
      for (const u of row) if (u) stock[u.id] -= 3 ** (u.star - 1);
    }
    for (const id of p.shop) if (id != null) stock[id]--;
  }
  // The last wheel stays in the match for the round history. Only live,
  // unclaimed offers reserve a card. A collected card is already on a team.
  if (g.phase === 'carousel') {
    for (const slot of g.carousel) if (slot.takenBy === -1) stock[slot.id]--;
  }
  // Old, unlimited games can already hold more than today's supply.
  return stock.map(n => Math.max(0, n));
}

function drawTeacher(source, stock) {
  const total = stock.reduce((sum,n) => sum+n, 0);
  if (!total) return null;
  let ticket = Math.floor(random(source) * total);
  for (let id=0; id<stock.length; id++) {
    if (ticket < stock[id]) {
      stock[id]--;
      return id;
    }
    ticket -= stock[id];
  }
}

function refreshShops(g, players) {
  // Return every unlocked offer before any seat draws the next round.
  for (const p of players) {
    p.shop = p.shop.map((id,i) => p.locks[i] ? id : null);
  }
  const stock = remainingCopies(g);
  for (const p of players) {
    for (let i=0; i<p.shop.length; i++) {
      if (p.shop[i] == null) p.shop[i] = drawTeacher(p,stock);
    }
  }
}
function gainXP(p, amount) {
  p.xp += amount;
  while (p.level < LEVEL_CAP && p.xp >= XP[p.level]) {
    p.xp -= XP[p.level];
    p.level++;
  }
  if (p.level === LEVEL_CAP) p.xp = 0;
}

// Headless balance simulations may start directly in preparation. Every live
// session starts with the shared draft, including local practice against bots.
export function create(names, seed, fill = true, opening = false, previousLesson = null) {
  if (!Array.isArray(names) || !names.length || names.length > MAX_PLAYERS)
    throw new RangeError(`참가 인원은 1~${MAX_PLAYERS}명입니다.`);
  const count = fill || names.length === 1 ? Math.max(8,names.length) : names.length;
  const g = {
    seed: Number(seed) >>> 0, rng: (Number(seed) >>> 0) || 0xa4c31ef7,
    round: 1, pve: true, phase: 'prep', winner: -1, pairs: [], players: [], startHp:startingHp(count),
    meetings: Array.from({ length: count }, () => Array(count).fill(0))
  };
  // Pick once without consuming a shop, combat or draft draw. A legacy
  // checkpoint with no lesson keeps its original rules.
  const rules=previousLesson?LESSONS.filter(rule=>rule.id!==previousLesson):LESSONS;
  const lesson=opening?rules[g.seed%rules.length].id:null;
  const plans = shuffle(g, PLANS.map((_, i) => i));
  const bots = BOT_NAMES.slice();
  for (let i = 0; i < count; i++) {
    const bot = i >= names.length;
    let name = bot ? bots.shift() : String(names[i]).trim().slice(0, 16) || '참가자 ' + (i + 1);
    if (bot) while (names.includes(name) || g.players.some(q => name === q.name)) name += '봇';
    const p = {
      name, bot, lesson, hp: g.startHp, gold: 6, income: 6, level: 1, xp: 0,
      board: Array(B).fill(null), bench: Array(S).fill(null),
      shop: Array(5).fill(null), locked: false, locks: Array(5).fill(false), streak: 0, perks: [], choices: [], ready: bot,
      items: [], pick: -1, incomeBuff: null, incomeChoices: [], freeRolls: 0,
      rank: 0, wins: 0, ghostRounds: 0, lastGhost: 0, last: null, rng: subSeed(g),
      plan: bot ? plans[i - names.length] : -1, style: i % 3, tactic:null, botRound:0
    };
    g.players.push(p);
  }
  refreshShops(g,g.players);
  if (opening) openCarousel(g);
  else prepare(g);
  return g;
}

export const sellPrice=unitValue;
function get(p, i) { return i < B ? p.board[i] : p.bench[i - B]; }
function put(p, i, unit) {
  if (i < B) p.board[i] = unit;
  else p.bench[i - B] = unit;
}
function valid(i, n = N) { return Number.isInteger(i) && i >= 0 && i < n; }

function openCarousel(g){
  const equip=shuffle(g,ITEMS.map(o=>o.id));
  const order=shuffle(g,g.players.map((_,i)=>i).filter(i=>g.players[i].hp>0&&!g.players[i].rank));
  const count=Math.max(9,order.length+1);
  while(equip.length<count)equip.push(...shuffle(g,ITEMS.map(o=>o.id)));
  const stock=remainingCopies(g),teachers=[];
  // Offer distinct teachers unless fewer different names remain than slots.
  let distinct=stock.slice();
  while(teachers.length<count){
    if(!distinct.some(Boolean))distinct=stock.slice();
    const id=drawTeacher(g,distinct);
    if(id==null)return prepare(g);
    distinct[id]=0;
    stock[id]--;
    teachers.push(id);
  }
  g.carousel=teachers.map((id,i)=>({id,item:equip[i],takenBy:-1}));
  if(g.round!==1)order.sort((a,b)=>g.players[a].hp-g.players[b].hp);
  for(const p of g.players)p.pick=-1;
  g.phase='carousel';g.draft={order};
  openTurn(g,0,0);
}

function collect(g,t){
  const d=g.draft,index=owner(g),p=g.players[index],slot=g.carousel[d.goal];
  p.pick=d.taken=d.goal;
  slot.takenBy=index;
  if(g.round===1){
    p.board[isFront(slot)?3:24]={id:slot.id,star:1,item:slot.item};
  }else if(hire(p,slot.id,slot.item)){
    // A packed bench never destroys equipment or displaces a locked card.
    p.items.push(slot.item);p.gold+=sellPrice({star:1});d.converted=slot.converted=true;
  }
  d.until=t+(d.auto?.38:.77);
}

function gearFit(item,unit) {
  const {recommend,upgrade,role,style,job,range}=T[unit.id];
  if (item===upgrade) return 10;
  // Scores above the three recommended base items also mark worthwhile crafts.
  if (item==='fork') return style==='평타형' ? 9 : job==='hybrid' ? 7 : 2;
  if (item==='resonance') return job==='tank'||job==='support'||job==='rangedSkill' ? 8 : isFront(unit)||job==='hybrid' ? 7 : 2;
  if (item==='fortress'||item==='rescue') return job==='tank' ? 8 : isFront(unit) ? 7 : 2;
  if (item==='ace'||item==='swift'||item==='siphon') return style==='평타형' ? 8 : job==='hybrid' ? 7 : 2;
  if (item==='tempo') return job==='hybrid' ? 8 : style==='평타형' ? 7 : 2;
  if (item==='halo') return job==='hybrid'||style==='스킬형' ? 8 : 2;
  if (item==='scholar') return job==='support'||style==='스킬형' ? 8 : job==='tank'||job==='hybrid' ? 7 : 3;
  if (item==='spectrum') return style==='스킬형' ? 8 : job==='hybrid'||recommend.includes('ink') ? 7 : 2;
  if (item==='council') return job==='support' ? 8 : job==='tank' ? 3 : 2;
  const rank=recommend.indexOf(item);
  if (rank>=0) return 6-rank;
  // Fallbacks stay below all three personal recommendations.
  if (item==='sweep'||item==='split') return (item==='sweep')===(range===1) ? (style==='평타형'?3:2) : 1;
  if (item==='coil') return job==='tank' ? 3 : isFront(unit) ? 2 : 0;
  if (item==='echo') return style==='스킬형'||role==='지원' ? 3 : 1;
  if (['flask','ruler','bell','quill','marker','watch','lens','ribbon'].includes(item))
    return style==='평타형' ? 3 : role==='돌격'||job==='hybrid' ? 2 : 1;
  if (item==='prism') return style==='스킬형' ? 3 : role==='사격'||role==='돌격' ? 2 : 0;
  if (item==='memo') return role==='지원' ? 3 : style==='스킬형'||job==='hybrid' ? 2 : 1;
  if (item==='flag') return role==='지원' ? 3 : role==='탱커' ? 2 : 1;
  if (item==='mat'||item==='kit') return role==='탱커' ? 3 : role==='돌격' ? 2 : 1;
  if (['lunch','badge','cover'].includes(item)) return isFront(unit) ? 2 : 0;
  if (item==='ink' && unit.id===2) return 0; // 합창의 공속은 스킬 증폭을 받지 않는다.
  if (['note','flash','ink'].includes(item)) return job==='support'||style==='스킬형' ? 3 : job==='tank'||job==='hybrid' ? 2 : 1;
  if (item==='charm') return job==='hybrid' ? 3 : style==='스킬형' ? 2 : 1;
  return role === '사격' ? 2 : 1;
}

function ownedGear(p){
  return new Set([...p.items,...p.board.concat(p.bench).filter(Boolean).flatMap(equipment)]);
}
function autoPick(g,index) {
  const p = g.players[index], plan = PLANS[p.plan] || [];
  const owned=ownedGear(p);
  const pairBonus=[...owned].some(id=>itemById(id)?.parts)?1.5:3.5;
  let high = -1, chosen = -1;
  g.carousel.forEach((slot,i)=>{
    if (slot.takenBy !== -1) return;
    const match=owned.has(partnerFor(slot.item)?.id);
    const score = (plan.includes(slot.id) ? 3 : 0) + gearFit(slot.item,slot) + (match?pairBonus:0) + random(p);
    if (score > high) { high = score; chosen = i; }
  });
  return chosen;
}

function claimReward(p,id){
  if(!p.rewardChoices?.includes(id))return '고를 수 없는 보상입니다.';
  p.items.push(id);
  p.last.item=id;
  delete p.rewardChoices;
}

// Guests can immediately reflect the cost but cannot draw from private stock.
export function payForRoll(p){
  if (p.locked || p.locks.every(Boolean)) return '새로고침할 칸의 잠금을 풀어 주세요.';
  if (p.freeRolls > 0) p.freeRolls--;
  else {
    if (p.gold < 2) return '새로고침에는 2골드가 필요해요.';
    p.gold -= 2;
  }
}

function selectIncome(p,id) {
  if (!p.incomeChoices.includes(id)) return '고를 수 없는 수입 혜택입니다.';
  p.incomeBuff = id;
  p.incomeChoices = [];
  if (id === 'grant') { p.gold++; p.income++; }
  if (id === 'coupon') p.freeRolls = 1;
}

// One continuous host clock per carousel. The owner alone can commit a route.
// At most three transitions per seat, including when a sleeping tab wakes up.
export function advanceCarousel(g,elapsed) {
  if(g.phase!=='carousel'||!Number.isFinite(elapsed))return false;
  let changed=false;
  const steps=3*g.draft.order.length;
  for(let k=0;k<steps&&g.phase==='carousel';k++){
    const d=g.draft,i=owner(g),p=g.players[i];
    if(d.taken>=0){
      if(elapsed<d.until)break;
      if(d.turn+1===d.order.length){
        if(g.round===1)for(const u of g.players){
          u.incomeChoices=INCOME_BUFFS.map(buff=>buff.id);
          if(u.bot)selectIncome(u,['grant','coupon','interest'][u.style]);
        }
        delete g.draft;
        prepare(g);
      }else openTurn(g,d.turn+1,d.until);
    }else if(d.goal>=0){
      if(elapsed<d.arrive)break;
      collect(g,d.arrive);
    }else{
      const due=p.bot?Math.max(d.start+.25,d.at):pickDeadline(g);
      if(d.contact<=due && d.contact<=elapsed){
        d.goal=d.catchSlot;
        collect(g,d.contact);
        changed=true;
        continue;
      }
      if(elapsed<due)break;
      const when=Math.min(pickDeadline(g)-.00001,due);
      pursue(g,i,{type:'pick',i:autoPick(g,i)},when,true);
    }
    changed=true;
  }
  return changed;
}

function returnAll(p,u) {
  p.items.push(...equipment(u));
  for (const key of GEAR_KEYS) delete u[key];
}

// Decide before mutating either inventory. A matching ingredient upgrades
// its own slot, even with all slots full or a different slot selected.
function placement(u,id,requested) {
  const fusion=fusionFor(u,id);
  const stored=fusion?.result.id ?? id;
  if (GEAR_KEYS.some(k=>u[k]===id || u[k]===stored)) return;
  if (fusion) return {slot:fusion.slot,stored};
  const open=GEAR_KEYS.findIndex(k=>!u[k]);
  const slot=open<0 ? requested??0 : Math.min(open,requested??open);
  return {slot,stored,swap:u[GEAR_KEYS[slot]]};
}

// Promotion and carousel gear can complete a recipe, never evict existing gear.
function keepItem(p,unit,id) {
  const move=placement(unit,id);
  if (!move || move.swap) p.items.push(id);
  else unit[GEAR_KEYS[move.slot]]=move.stored;
}

// If the bench is full, a purchase is legal only if it immediately combines.
// Prefer to keep deployed pieces, also when two upgrades happen in succession.
function buy(p, i) {
  if (!valid(i, p.shop.length) || p.shop[i] == null) return '이미 뽑은 선생님입니다.';
  if (p.gold < 3) return '선생님을 뽑으려면 3골드가 필요해요.';
  const err=hire(p,p.shop[i]);
  if(err)return err;
  p.gold -= 3;
  p.shop[i] = null;
  p.locks[i] = false;
  if (p.shop.every(id=>id==null)) p.locked = false;
}
function hire(p,id,reward){
  let slot = -1;
  const gear = [];
  for (let star = 1; star <= 3; star++) {
    const matching = [];
    if (star < 3) for (let j = 0; j < N && matching.length < 2; j++) {
      const u = get(p, j);
      if (u && u.id === id && u.star === star) matching.push(j);
    }
    if (matching.length < 2) {
      if (slot === -1) {
        const free = p.bench.indexOf(null);
        if (free === -1) return '대기석이 가득 찼어요. 한 자리를 비워 주세요.';
        slot = free + B;
      }
      const unit = { id, star };
      // The surviving piece has priority, then other fielded units, then
      // higher-star spares. Do not move any items until the purchase succeeds.
      const priority=i=>i===slot?0:i<B?1:2;
      gear.sort((a,b)=>priority(a.i)-priority(b.i)||b.star-a.star);
      for(const source of gear)for(const item of source.items)keepItem(p,unit,item);
      if(reward)keepItem(p,unit,reward);
      put(p,slot,unit);
      break;
    }
    for (const j of matching) {
      gear.push({i:j,star,items:equipment(get(p,j))});
      put(p, j, null);
    }
    if (slot < 0 || slot >= B || matching[0] < B) slot = matching[0];
  }
}
// A student can send several clicks before receiving the next host state.
// Bind each click only to the visible slots it uses. Actions on different
// cards remain independent, even if the rest of the board has changed.
export function actionTarget(p,a) {
  const unit=i=>{
    const u=valid(i)&&get(p,i);
    if (!u) return null;
    // Keep the previous wire value for a teacher with no third item.
    const target=[u.id,u.star,u.item,u.item2];
    if (u.item3) target.push(u.item3);
    return target;
  };
  switch(a?.type){
    case 'buy': return JSON.stringify(p.shop[a.i]??null);
    case 'lock': return a.i===undefined?JSON.stringify([p.locked,p.shop]):
      JSON.stringify([p.shop[a.i],p.locks[a.i]]);
    case 'move': return JSON.stringify([unit(a.from),unit(a.to)]);
    case 'sell': case 'unequip': return JSON.stringify(unit(a.i));
    case 'equip': return JSON.stringify([p.items[a.i],unit(a.to)]);
    case 'roll': return JSON.stringify([p.freeRolls,p.shop]);
    case 'ready': return String(p.ready);
  }
}
export function action(g, index, a, elapsed = g.draft?.start) {
  if (!valid(index, g.players.length) || !a || typeof a !== 'object') return '잘못된 요청입니다.';
  const p = g.players[index];
  if (p.hp <= 0 || p.rank) return '관전 중입니다.';
  if (g.phase === 'carousel') return pursue(g,index,a,elapsed);
  if (g.phase !== 'prep') return '준비 시간에만 할 수 있어요.';
  if (a.expected !== undefined && a.expected !== actionTarget(p,a))
    return '선택한 칸의 상태가 바뀌었어요. 다시 확인해 주세요.';
  if (a.type === 'ready') {
    p.ready = !p.ready;
    return;
  }
  if (p.ready) return '준비 완료를 해제해 주세요.';
  switch (a.type) {
    case 'tactic':
      if(a.plan===null){p.tactic=null;return}
      if(!['focus','flank','cover','charge'].includes(a.plan)||!valid(a.lane,3))
        return '작전과 구역을 확인해 주세요.';
      p.tactic={plan:a.plan,lane:a.lane};
      return;
    case 'buy': return buy(p, a.i);
    case 'sell': {
      if (!valid(a.i) || !get(p, a.i)) return '팔 선생님을 선택해 주세요.';
      p.gold += sellPrice(get(p, a.i));
      returnAll(p,get(p,a.i));
      put(p, a.i, null);
      return;
    }
    case 'equip': {
      if (!valid(a.i,p.items.length) || !itemById(p.items[a.i])) return '가방에서 장비를 골라 주세요.';
      if (!valid(a.to) || !get(p,a.to)) return '장비를 줄 선생님을 골라 주세요.';
      if (a.slot!==undefined && !valid(a.slot,GEAR_KEYS.length)) return '장비 칸을 확인해 주세요.';
      const u=get(p,a.to),move=placement(u,p.items[a.i],a.slot);
      if (!move) return '한 선생님에게 같은 장비를 두 번 줄 수 없어요.';
      if (move.swap) p.items[a.i]=move.swap;
      else p.items.splice(a.i,1);
      u[GEAR_KEYS[move.slot]]=move.stored;
      return;
    }
    case 'unequip': {
      const slot=a.slot===undefined?0:a.slot;
      if (!valid(slot,GEAR_KEYS.length)) return '장비 칸을 확인해 주세요.';
      const u=valid(a.i)&&get(p,a.i),key=GEAR_KEYS[slot];
      if (!u?.[key]) return '장착한 장비가 없어요.';
      p.items.push(u[key]);
      for (let j=slot; j<GEAR_KEYS.length; j++) {
        const next = GEAR_KEYS[j+1];
        if (next && u[next]) u[GEAR_KEYS[j]] = u[next];
        else delete u[GEAR_KEYS[j]];
      }
      return;
    }
    case 'income': return selectIncome(p,a.id);
    case 'move': {
      const { from, to } = a;
      if (!valid(from) || !valid(to) || !get(p, from)) return '놓을 위치를 확인해 주세요.';
      const u = get(p, from), v = get(p, to);
      if (from >= B && to < B && !v && p.board.filter(Boolean).length >= p.level)
        return '레벨을 올리면 더 많이 세울 수 있어요.';
      put(p, from, v);
      put(p, to, u);
      return;
    }
    case 'roll': {
      const error=payForRoll(p);
      if(error)return error;
      refreshShops(g,[p]);
      return;
    }
    case 'reward': return claimReward(p,a.id);
    case 'lock':
      if (a.i === undefined) {
        if (!p.locked && p.shop.every(id=>id==null)) return '잠글 선생님이 없습니다.';
        p.locked = !p.locked;
      } else {
        if (!valid(a.i,p.shop.length) || p.shop[a.i] == null) return '상점의 선생님을 골라 주세요.';
        p.locks[a.i] = !p.locks[a.i];
      }
      return;
    case 'xp':
      if (p.level >= LEVEL_CAP) return '최고 레벨입니다.';
      if (p.gold < 4) return '경험치를 사려면 4골드가 필요해요.';
      p.gold -= 4;
      gainXP(p, 4);
      return;
    case 'perk':
      if (!p.choices.includes(a.id)) return '고를 수 없는 연수입니다.';
      p.perks.push(a.id);
      p.choices = [];
      return;
    default: return '알 수 없는 요청입니다.';
  }
}

const isFront = u => T[u.id].range === 1 && u.id!==10;
function deploy(p) {
  if (p.board.some(Boolean)) return;
  let best = -1;
  p.bench.forEach((u, i) => {
    if (u && (best < 0 || u.star > p.bench[best].star)) best = i;
  });
  if (best !== -1) {
    const u = p.bench[best];
    p.board[isFront(u) ? 3 : 24] = u;
    p.bench[best] = null;
  }
}

// Bots use the same unit prices, merge rules, shop odds, XP and income as humans.
function arrange(p, plan) {
  const synergy = [.6, 1.4, 2][p.style];
  const pool = p.board.concat(p.bench).filter(Boolean);
  const team = [], own = new Set();
  let front = 0, supports = 0;
  while (pool.length && team.length < p.level) {
    let high = -Infinity, pick = 0;
    for (let i = 0; i < pool.length; i++) {
      const u = pool[i], wanted = front < Math.ceil(p.level * .35);
      // Count completed breakpoints, not a fictitious third math or fourth
      // language bonus. The plan can still favor a stepping stone.
      const bonus = traits([...team, u]).reduce((n, v, j) =>
        n + TRAITS[j].tiers.reduce((sum, threshold) => sum + Number(v >= threshold), 0), 0);
      const balance = p.level < 3 ? 0 :
        !front && isFront(u) ? 1.5 :
        T[u.id].job==='support' && supports>=Math.ceil(p.level/4) ? -2 : 0;
      const score = u.star * 6 + balance + (isFront(u) === wanted ? 1.2 : 0) +
        (plan.includes(u.id) ? 1.5 : 0) + bonus * synergy - (own.has(u.id) ? 2 : 0);
      if (score > high) { high = score; pick = i; }
    }
    const u = pool.splice(pick, 1)[0];
    team.push(u);
    own.add(u.id);
    if (isFront(u)) front++;
    if (T[u.id].job==='support') supports++;
  }
  p.board.fill(null);
  p.bench.fill(null);
  // Each classroom has a recognizable formation. Avoid forcing every
  // formation down the middle where lane scouting would be redundant.
  const cols = p.lesson==='space' ? [0,2,4,6,3,1,5] :
    p.lesson==='pair' ? [0,1,5,6,3,2,4] : p.plan%3===0 ? [1,2,0,3,4,5,6] :
    p.plan%3===2 ? [5,4,6,3,2,1,0] : [3,4,2,5,1,6,0];
  for (const u of team) {
    const rows = isFront(u) ? (p.lesson==='second'?[1,0]:[0,1]) : T[u.id].range > 3 ? [3, 2] : [2, 3];
    for (const row of rows) {
      const col = cols.find(c => !p.board[row * 7 + c]);
      if (col != null) { p.board[row * 7 + col] = u; break; }
    }
  }
  pool.forEach((u, i) => p.bench[i] = u);
}

// Compare the value of a recipe on one wearer with using its parts separately.
// The bot equips through the same host command as a human, one piece at a time.
function equipBot(g,index) {
  const p=g.players[index];
  for (const u of [...p.bench,...p.board]) if (u) returnAll(p,u);
  while (p.items.length) {
    const choices=new Map(),bag=new Map();
    p.items.forEach((id,i)=>{if(!bag.has(id))bag.set(id,i)});
    function wearer(id,parts){
      if (choices.has(id)) return choices.get(id);
      let best={score:0,fit:0};
      p.board.forEach((u,to)=>{
        // A mounted half is scored by the single-item pass below.
        if (!u || (parts && GEAR_KEYS.some(k=>parts.includes(u[k])))) return;
        const move=placement(u,id);
        if (!move || move.swap) return;
        const fit=gearFit(move.stored,u),score=fit+u.star*.3-move.slot*.1;
        if (score>best.score) best={score,fit,to};
      });
      choices.set(id,best);
      return best;
    }
    let high=0,best;
    for (const [id,i] of bag) {
      const {score,to}=wearer(id);
      if (score>high) { high=score; best={to,indices:[i]}; }
    }
    for (const {id,parts} of ADVANCED_ITEMS) {
      const [a,b]=parts;
      if (bag.has(id) || !bag.has(a) || !bag.has(b)) continue;
      const {score,fit,to}=wearer(id,parts);
      if (fit<7) continue;
      const cost=wearer(a).score+wearer(b).score;
      if (fit<10 && cost>score+1) continue;
      const value=score-cost*.08;
      if (value>high) {
        high=value;
        // Consume the higher index first so the second index stays valid.
        best={to,indices:[bag.get(a),bag.get(b)].sort((x,y)=>y-x)};
      }
    }
    if (!best) break;
    for (const i of best.indices) {
      if (action(g,index,{type:'equip',i,to:best.to})) return;
    }
  }
}

function shopBot(g, index) {
  const p = g.players[index], plan = PLANS[p.plan] ?? PLANS[index % PLANS.length];
  p.ready = false;
  const urgent = p.hp <= teamHp(g) * .3 || g.round >= 16;
  // A free reroll provides extra buying opportunities, so leave enough gold
  // for interest and XP before filling the bench with distant upgrades.
  const coupon = p.incomeBuff === 'coupon' && !urgent;
  const reserve = coupon ? Math.min(30,10*Math.ceil(g.round/4)) :
    urgent || p.style === 0 ? 0 : Math.min(10 * (1 + p.style), 10 * Math.floor((g.round - 1) / 4));
  let budget = Math.max(0, p.gold - reserve);
  if (p.level < LEVEL_CAP && p.bench.some(Boolean)) {
    const cost = 4 * Math.ceil((XP[p.level] - p.xp) / 4);
    if (cost <= budget && (g.round >= 4 || urgent)) {
      while (budget >= 4 && p.level < LEVEL_CAP && XP[p.level] - p.xp > 0) {
        const before = p.level;
        if (action(g, index, { type: 'xp' })) break;
        budget -= 4;
        if (p.level !== before) break;
      }
    }
  }
  arrange(p, plan);
  const rerolls = p.freeRolls + (coupon ? 0 : urgent ? 1 + p.style : g.round >= 8 ? p.style : 0);
  for (let r = 0; r <= rerolls; r++) {
    if (r && ((!p.freeRolls && p.gold < reserve + 5) || action(g, index, { type: 'roll' }))) break;
    while (p.gold >= 3) {
      const field = p.board.filter(Boolean), team = field.concat(p.bench.filter(Boolean));
      const missing = field.length < p.level;
      const copies = Array(T.length).fill(0);
      for (const u of team) copies[u.id] += sellPrice(u) / 3;
      const existing = traits(field);
      let top = -1, choice = -1;
      p.shop.forEach((id, i) => {
        if (id == null || copies[id] >= 9) return;
        const combine = copies[id] % 3 === 2;
        const starter = field.some(u => u.id === id);
        if (!missing && !combine && p.gold < reserve + 3) return;
        if (!missing && !starter && !plan.includes(id) && !copies[id]) return;
        const extra = traits([...field, { id, star: 1 }]).some((n, j) =>
          n > existing[j] && TRAITS[j].tiers.includes(n));
        const score = (combine ? 10 : 0) + (starter ? 3 : 0) + (extra ? 2 : 0) +
          (plan.includes(id) ? 3 : 0) + (copies[id] ? 1 : 0) +
          (missing && !field.some(isFront) && isFront({id}) ? 3 : 0) + random(p);
        if (score > top) { top = score; choice = i; }
      });
      if (choice === -1) break;
      if (!p.bench.includes(null) && copies[p.shop[choice]] % 3 !== 2) {
        // Sell the least useful spare when it frees a slot for an upgrade.
        const spare = p.bench.findIndex(u => u.star === 1 && !plan.includes(u.id) && u.id !== p.shop[choice]);
        if (spare < 0 || action(g, index, { type: 'sell', i: B + spare })) break;
      }
      if (action(g, index, { type: 'buy', i: choice })) break;
      arrange(p, plan);
    }
  }
  // Hold a card we cannot afford yet when it completes a three-of-a-kind.
  if (g.carousel && p.gold < 3) {
    const team = p.board.concat(p.bench);
    const i = p.shop.findIndex(id=>id!=null && team.filter(u=>u?.id===id && u.star===1).length===2);
    if (i>=0 && !p.locks[i]) action(g,index,{type:'lock',i});
  }
  equipBot(g,index);
  p.ready = true;
}

function matching(g, live) {
  const pairs = [];
  function add(a, b, ghost = false) {
    random(g);
    pairs.push({ a, b, ghost, seed: g.rng });
    if (b !== -1) g.meetings[a][b] = g.meetings[b][a] = g.round;
  }
  if (g.pve) {
    live.forEach(i => add(i, -1));
    return pairs;
  }
  // The circle method covers every pair once in n-1 rotations. Rebuild
  // the same circle while the field is unchanged, then choose the round
  // with the fewest recent meetings. O(n²) even at sixteen seats.
  const circle = shuffle({rng:g.seed || 0xa4c31ef7}, live.slice());
  if (circle.length % 2) circle.push(-1);
  const rounds = [];
  for (let turn=1; turn<circle.length; turn++) {
    const row = {matches:[], bye:-1, score:0};
    for (let j=0; j<circle.length/2; j++) {
      const a=circle[j], b=circle[circle.length-1-j];
      if (a===-1 || b===-1) row.bye = a===-1 ? b : a;
      else {
        row.matches.push([a,b]);
        const last = g.meetings[a][b];
        if (last) row.score += 5 ** last;
      }
    }
    rounds.push(row);
    circle.splice(1,0,circle.pop());
  }
  // In odd fields rotate ghost assignments fairly, as in smaller rooms.
  // A seeded tie-break varies the schedule and home/away orientation.
  const best = shuffle(g,rounds).sort((a,b)=>{
    if (a.bye!==-1) {
      const x=g.players[a.bye], y=g.players[b.bye];
      const fairness=x.ghostRounds-y.ghostRounds || x.lastGhost-y.lastGhost;
      if (fairness) return fairness;
    }
    return a.score-b.score;
  })[0];
  if (!best) return pairs;
  if (best.bye!==-1) {
    const a=best.bye;
    const others=shuffle(g,live.filter(i=>i!==a));
    if (others.length) {
      g.players[a].ghostRounds++;
      g.players[a].lastGhost=g.round;
      const b=others.sort((i,j)=>g.meetings[a][i]-g.meetings[a][j])[0];
      add(a,b,true);
    }
  }
  for (const [a,b] of best.matches) {
    if (random(g)<.5) add(a,b);
    else add(b,a);
  }
  return pairs;
}

function finalizePlayer(g,i){
  const p=g.players[i];
  if(p.rewardChoices?.length)claimReward(p,p.rewardChoices[0]);
  if(p.incomeChoices.length)selectIncome(p,'grant');
  if(p.bot&&p.botRound!==g.round){
    shopBot(g,i);
    p.botRound=g.round;
  }
  if(p.choices.length){
    p.perks.push(p.choices[0]);
    p.choices=[];
  }
  deploy(p);
  p.ready=true;
}

function botTactic(g,i){
  const p=g.players[i];
  const pair=g.pairs.find(m=>m.a===i||(!m.ghost&&m.b===i));
  const enemy=pair.a===i?pair.b:pair.a;
  const board=enemy<0?monsterBoard(g.round):g.players[enemy].board;
  // Only public formations inform this decision. Orders and benches are
  // never read. Do not respond to another player's last-second changes.
  const own=previewBoard(p).filter(Boolean);
  const foes=previewBoard({board}).filter(Boolean);
  if(!foes.length||!own.length)return null;
  const melee=own.some(u=>u.data.range===1);
  const rear=foes.filter(u=>u.depth>=2&&u.data.range>1);
  const frail=own.filter(u=>u.data.range>1).sort((a,b)=>a.hp-b.hp)[0];
  const turn=(p.style+g.round+i)%4;
  if(turn===0&&melee&&frail&&foes.some(u=>u.data.range===1)){
    return {plan:'cover',lane:frail.lane};
  }
  if(turn===1&&melee&&rear.length){
    const threat=rear.sort((a,b)=>b.atk-a.atk).find(v=>planFlank(own,foes,2-v.lane)?.mark===v);
    if(threat)return {plan:'flank',lane:2-threat.lane};
  }
  if(turn===2||foes.length===1){
    const front=foes.sort((a,b)=>a.depth-b.depth||a.hp-b.hp)[0];
    return {plan:'charge',lane:2-front.lane};
  }
  return {plan:'focus',lane:2-foes.sort((a,b)=>a.hp-b.hp)[0].lane};
}

function prepare(g){
  g.phase='prep';
  const live=g.players.map((_,i)=>i).filter(i=>g.players[i].hp>0&&!g.players[i].rank);
  g.pairs=matching(g,live);
  g.pairRound=g.round;
  // In live matches a scout sees the actual AI field and gear. Headless
  // economy tests intentionally keep an unspent income checkpoint.
  if(g.carousel){
    const bots=live.filter(i=>g.players[i].bot);
    for(const i of bots)finalizePlayer(g,i);
    for(const i of bots)g.players[i].tactic=botTactic(g,i);
  }
}

export function startBattle(g) {
  if (g.phase !== 'prep') return g.pairs;
  // Loading a custom round or old save may require rebuilding the schedule.
  if(g.pairRound!==g.round||!g.pairs.length||g.pairs.some(m=>(m.b<0)!==g.pve))prepare(g);
  const newcomers=[];
  g.players.forEach((p,i)=>{
    if(p.hp<=0||p.rank)return;
    if(p.bot&&p.botRound!==g.round)newcomers.push(i);
    finalizePlayer(g,i);
  });
  for(const i of newcomers)g.players[i].tactic=botTactic(g,i);
  g.phase = 'battle';
  return g.pairs;
}

function settle(p, opponent, win, damage, dealt, ghost, pve, survivors, cost) {
  p.last = { opponent, win, damage, dealt, ghost, pve, survivors, cost };
  p.hp -= damage;
  if (!pve) {
    if (win === 1) p.wins++;
    p.streak = Math.sign(p.streak) === win ? p.streak + win : win;
  }
}
function boardStrength(p) {
  // Hundredths keep equal line-ups tied regardless of field position.
  return p.board.reduce((v, u) => v + (u ? [0,100,180,324][u.star] : 0), 0);
}

function rankPlayers(g, final) {
  const live = g.players.filter(p => !p.rank);
  // Preserve all earlier eliminations. Simultaneous eliminations use raw HP
  // including overkill. Equal HP, wins and force use a seeded draw.
  shuffle(g, live);
  live.sort((a, b) => b.hp - a.hp || b.wins - a.wins || boardStrength(b) - boardStrength(a));
  live.forEach((p, i) => {
    if (p.hp <= 0 || final) p.rank = i + 1;
    p.hp = Math.max(0, p.hp);
  });
  return live;
}

// The host can call time in any phase. Do not settle unfinished fights,
// auto-pick a carousel item, or trigger another round's income.
export function endMatch(g, reason = 'host') {
  if (g.phase === 'end') return false;
  const ranked = rankPlayers(g, true);
  g.winner = g.players.indexOf(ranked[0]);
  g.endReason = reason;
  g.phase = 'end';
  delete g.draft;
  return true;
}

export function finishBattle(g) {
  if (g.phase !== 'battle') return;
  const live = g.players.filter(p => p.hp > 0 && !p.rank);
  const draw=drawDamage(g);
  for (const { a, b, seed, ghost } of g.pairs) {
    const pa = g.players[a], pb = b < 0 ? { monster: g.round } : g.players[b];
    const { winner, remaining, remainingCost } = fight(pa, pb, seed, false);
    const survivors=remaining[winner]??0, cost=remainingCost[winner]??0;
    const loss=winner<0?draw:lossDamage(g,survivors,cost);
    const win = winner < 0 ? 0 : winner === 0 ? 1 : -1;
    // Late draws chip away at both teams, even on two empty boards.
    // A ghost can never cost its owner HP in someone else's fight.
    const aDamage = win <= 0 ? loss : 0;
    const bDamage = !ghost && b >= 0 && win >= 0 ? loss : 0;
    settle(pa, b, win, aDamage, bDamage, ghost, g.pve, survivors, cost);
    if (g.carousel && g.pve && win === 1) {
      // Draw from equipment not yet owned, so the five monster rewards offer
      // different ways to equip the team without an extra shop currency.
      const owned = ownedGear(pa);
      const pool = ITEMS.filter(item=>!owned.has(item.id));
      const choices = pool.length ? pool : ITEMS;
      const item = choices[Math.floor(random(pa)*choices.length)].id;
      if((g.round===6||g.round===11)&&choices.length>=2){
        // The second option is sampled without replacement. Put a matching
        // piece first for timeouts and bots. Neither gets a second grant.
        const other=choices.filter(o=>o.id!==item);
        const alt=other[Math.floor(random(pa)*other.length)].id;
        const pairs=id=>owned.has(partnerFor(id).id);
        pa.rewardChoices=pairs(alt)&&!pairs(item)?[alt,item]:[item,alt];
        if(pa.bot)claimReward(pa,pa.rewardChoices[0]);
      }else{
        pa.items.push(item);
        pa.last.item = item;
      }
    }
    if (b >= 0 && !ghost) settle(pb, a, win ? -win : 0, bDamage, aDamage, false, false, survivors, cost);
  }
  if (live.filter(p => p.hp > 0).length < 2) endMatch(g, 'elimination');
  else {
    rankPlayers(g, false);
    g.phase = 'result';
  }
  live.forEach(p => {
    // Carry the streak through monster rounds. Eliminated players and the
    // final standings have no next-round payout.
    const r = p.last;
    r.winBonus = !p.rank && !r.pve && r.win === 1 ? 1 : 0;
    r.lossBonus = !p.rank && !r.pve && r.win === -1 ? 1 : 0;
    r.streakBonus = p.rank ? 0 : streakGold(p.streak);
    r.bonusGold = r.winBonus + r.lossBonus + r.streakBonus;
    r.paid = false;
  });
}

export function nextRound(g) {
  if (g.phase !== 'result') return;
  g.round++;
  g.pve = PVE.includes(g.round);
  g.pairs = [];
  refreshShops(g, g.players.filter(p => p.hp > 0 && !p.rank &&
    (!p.locked || p.shop.every(id => id == null))));
  for (const p of g.players) {
    p.tactic=null;
    if (p.hp <= 0 || p.rank) continue;
    p.income = incomeDetails(p).total;
    if (p.last) p.last.paid = true;
    p.gold += p.income;
    p.freeRolls = p.incomeBuff === 'coupon' ? 1 : 0;
    if(p.lesson==='market'&&[4,8,12].includes(g.round))p.freeRolls+=2;
    gainXP(p, 2);
    p.locked = false;
    p.ready = p.bot;
    if (TRAINING.includes(g.round)) {
      const options = PERKS.map(perk => perk.id).filter(id => !p.perks.includes(id));
      p.choices = shuffle(p, options).slice(0, 3);
    } else p.choices = [];
  }
  if (g.carousel && isCarouselRound(g.round)) openCarousel(g);
  else prepare(g);
}

// Once the last human is out, compute the final standings without replaying bots.
export function fastForward(g) {
  if (g.players.some(p => !p.bot && p.hp > 0 && !p.rank)) return;
  // After the final PvE wave every pairing costs at least one team HP,
  // including draws. Resolve the remaining games until elimination.
  while (g.phase !== 'end') {
    if (g.phase === 'result') nextRound(g);
    if (g.phase === 'carousel') advanceCarousel(g,1e5);
    if (g.phase === 'prep') startBattle(g);
    if (g.phase !== 'battle') throw new Error('진행할 수 없는 경기 상태입니다.');
    finishBattle(g);
  }
}
