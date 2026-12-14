// Classroom league. The host is the only writer. All state is JSON serializable.
import { T, PERKS, ITEMS, itemById, traits, fight } from './battle.js';

export { ITEMS, itemById };
export const CAROUSEL_TIME = 20;
export const INCOME_BUFFS = [
  ['grant','학급 지원금','지금 1골드를 받고 매 라운드 1골드를 더 받습니다.','coin','#ffbf59'],
  ['interest','저축 장려금','다음 라운드부터 보유한 10골드마다 추가 이자 1골드를 받습니다. 최대 3골드입니다.','savings','#65d1a3'],
  ['coupon','교환권','매 라운드 첫 상점 새로고침이 무료입니다. 남은 횟수는 이월되지 않습니다.','roll','#a5a0f2'],
].map(([id,name,desc,icon,color])=>({id,name,desc,icon,color}));
export const buffById=id=>INCOME_BUFFS.find(buff=>buff.id===id);

export function incomeDetails(p) {
  const base = 5, saved = Math.floor(p.gold / 10);
  const interest = Math.min(5, saved);
  const streak = Math.min(3, Math.floor(Math.abs(p.streak) / 2));
  const trait = traits(p.board)[12] >= 2 ? 1 : 0;
  const bonus = p.incomeBuff === 'grant' ? 1 : p.incomeBuff === 'interest' ? Math.min(3,saved) : 0;
  return { base, interest, streak, trait, bonus, total: base + interest + streak + trait + bonus };
}

export const XP = Object.freeze([0, 2, 4, 6, 10, 14, 20, 26, 34, 0]);
export const MAX_ROUND = 24;
export const PVE = Object.freeze([1, 2, 6, 11, 16]);
const TRAINING = [3, 7, 12];
const LEVEL_CAP = XP.length - 1;
const B = 28, S = 9, N = B + S;
const BOT_NAMES = ['분필', '지우개', '출석부', '실내화', '급식판', '종소리', '사물함'];
const PLANS = [
  [1, 2, 3, 4], [0, 5, 11, 12],
  [6, 7, 10, 13], [3, 4, 11, 12],
  [1, 2, 6, 7], [5, 8, 9, 10], [1, 2, 8, 13]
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
function roll(p) {
  p.shop = Array.from({ length: 5 }, (_,i) =>
    p.locks[i] && p.shop[i] != null ? p.shop[i] : Math.floor(random(p) * T.length));
  p.locked = false;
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
export function create(names, seed, fill = true, opening = false) {
  if (!Array.isArray(names) || !names.length || names.length > 8) throw new RangeError('참가 인원은 1~8명입니다.');
  const count = fill || names.length === 1 ? 8 : names.length;
  const g = {
    seed: Number(seed) >>> 0, rng: (Number(seed) >>> 0) || 0xa4c31ef7,
    round: 1, pve: true, phase: 'prep', winner: -1, pairs: [], players: [],
    meetings: Array.from({ length: count }, () => Array(count).fill(0))
  };
  const plans = shuffle(g, PLANS.map((_, i) => i));
  const bots = BOT_NAMES.slice();
  for (let i = 0; i < count; i++) {
    const bot = i >= names.length;
    let name = bot ? bots.shift() : String(names[i]).trim().slice(0, 16) || '참가자 ' + (i + 1);
    if (bot) while (names.includes(name) || g.players.some(q => name === q.name)) name += '봇';
    const p = {
      name, bot, hp: 40, gold: 6, income: 6, level: 1, xp: 0,
      board: Array(B).fill(null), bench: Array(S).fill(null),
      shop: [], locked: false, locks: Array(5).fill(false), streak: 0, perks: [], choices: [], ready: bot,
      items: [], pick: -1, incomeBuff: null, incomeChoices: [], freeRolls: 0,
      rank: 0, wins: 0, ghostRounds: 0, lastGhost: 0, last: null, rng: subSeed(g),
      plan: bot ? plans[i - names.length] : -1, style: i % 3
    };
    roll(p);
    g.players.push(p);
  }
  if (opening) {
    const teachers = shuffle(g, T.map(t=>t.id));
    const equipment = shuffle(g, ITEMS.map(t=>t.id));
    g.carousel = teachers.slice(0,8).map((id,i)=>({id,item:equipment[i],takenBy:-1}));
    g.phase = 'carousel';
  }
  return g;
}

export function sellPrice(unit) {
  return unit ? 3 ** unit.star : 0;
}
function get(p, i) { return i < B ? p.board[i] : p.bench[i - B]; }
function put(p, i, unit) {
  if (i < B) p.board[i] = unit;
  else p.bench[i - B] = unit;
}
function valid(i, n = N) { return Number.isInteger(i) && i >= 0 && i < n; }

function pick(g,index,i) {
  const p = g.players[index];
  if (p.pick !== -1) return '이미 선생님과 장비를 골랐어요.';
  if (!valid(i,g.carousel.length)) return '회전판에서 한 칸을 골라 주세요.';
  const slot = g.carousel[i];
  if (slot.takenBy !== -1) return '다른 참가자가 먼저 골랐어요.';
  slot.takenBy = index;
  p.pick = i;
  p.board[isFront(slot) ? 3 : 24] = {id:slot.id,star:1,item:slot.item};
}

function gearFit(item,unit) {
  if (['lunch','badge','cover'].includes(item)) return isFront(unit) ? 2 : 0;
  if (['note','flash'].includes(item)) return T[unit.id].role === '지원' ? 2 : 1;
  return T[unit.id].role === '사격' ? 2 : 1;
}

function autoPick(g,index) {
  const p = g.players[index], plan = PLANS[p.plan] || [];
  let high = -1, chosen = -1;
  g.carousel.forEach((slot,i)=>{
    if (slot.takenBy !== -1) return;
    const score = (plan.includes(slot.id) ? 3 : 0) + gearFit(slot.item,slot) + random(p);
    if (score > high) { high = score; chosen = i; }
  });
  pick(g,index,chosen);
}

function selectIncome(p,id) {
  if (!p.incomeChoices.includes(id)) return '고를 수 없는 수입 혜택입니다.';
  p.incomeBuff = id;
  p.incomeChoices = [];
  if (id === 'grant') { p.gold++; p.income++; }
  if (id === 'coupon') p.freeRolls = 1;
}

// The host resolves claims sequentially, even if several players clicked the
// same slot simultaneously. The elapsed time is supplied by the match clock.
export function advanceCarousel(g,elapsed) {
  if (g.phase !== 'carousel') return false;
  const finish = elapsed >= CAROUSEL_TIME || g.players.every(p=>p.bot || p.pick !== -1);
  let changed = false, bot = 0;
  g.players.forEach((p,index)=>{
    const due = p.bot && elapsed >= 4 + 1.5 * bot++;
    if (p.pick === -1 && (finish || due)) {
      autoPick(g,index);
      changed = true;
    }
  });
  if (finish) {
    for (const p of g.players) {
      p.incomeChoices = INCOME_BUFFS.map(buff=>buff.id);
      if (p.bot) selectIncome(p,['grant','coupon','interest'][p.style]);
    }
    g.phase = 'prep';
  }
  return finish || changed;
}

function returnItem(p,u) {
  if (u.item) {
    p.items.push(u.item);
    delete u.item;
  }
}

// If the bench is full, a purchase is legal only if it immediately combines.
// Prefer to keep deployed pieces, also when two upgrades happen in succession.
function buy(p, i) {
  if (!valid(i, p.shop.length) || p.shop[i] == null) return '이미 뽑은 선생님입니다.';
  if (p.gold < 3) return '선생님을 뽑으려면 3골드가 필요해요.';
  const id = p.shop[i];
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
      // Keep equipment on the deployed survivor, including a double upgrade.
      // Spare items return to the backpack only after the purchase succeeds.
      if (gear.length) {
        const kept = gear.find(x=>x.i===slot) || gear.find(x=>x.i<B) || gear[0];
        unit.item = kept.item;
        for (const x of gear) if (x !== kept) p.items.push(x.item);
      }
      put(p,slot,unit);
      break;
    }
    for (const j of matching) {
      const item = get(p,j).item;
      if (item) gear.push({i:j,item});
      put(p, j, null);
    }
    if (slot < 0 || slot >= B || matching[0] < B) slot = matching[0];
  }
  p.gold -= 3;
  p.shop[i] = null;
  p.locks[i] = false;
  if (p.shop.every(id=>id==null)) p.locked = false;
}

export function action(g, index, a) {
  if (!valid(index, g.players.length) || !a || typeof a !== 'object') return '잘못된 요청입니다.';
  const p = g.players[index];
  if (p.hp <= 0 || p.rank) return '관전 중입니다.';
  if (g.phase === 'carousel') {
    if (a.type !== 'pick') return '회전판에서 한 칸을 골라 주세요.';
    const err = pick(g,index,a.i);
    if (err) return err;
    advanceCarousel(g,0);
    return;
  }
  if (g.phase !== 'prep') return '준비 시간에만 할 수 있어요.';
  if (a.type === 'ready') {
    p.ready = !p.ready;
    return;
  }
  if (p.ready) return '준비 완료를 해제해 주세요.';
  switch (a.type) {
    case 'buy': return buy(p, a.i);
    case 'sell': {
      if (!valid(a.i) || !get(p, a.i)) return '팔 선생님을 선택해 주세요.';
      p.gold += sellPrice(get(p, a.i));
      returnItem(p,get(p,a.i));
      put(p, a.i, null);
      return;
    }
    case 'equip': {
      if (!valid(a.i,p.items.length) || !itemById(p.items[a.i])) return '가방에서 장비를 골라 주세요.';
      if (!valid(a.to) || !get(p,a.to)) return '장비를 줄 선생님을 골라 주세요.';
      const u = get(p,a.to), item = p.items[a.i];
      if (u.item) p.items[a.i] = u.item;
      else p.items.splice(a.i,1);
      u.item = item;
      return;
    }
    case 'unequip': {
      if (!valid(a.i) || !get(p,a.i)?.item) return '장착한 장비가 없어요.';
      returnItem(p,get(p,a.i));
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
    case 'roll':
      if (p.locked || p.locks.every(Boolean)) return '새로고침할 칸의 잠금을 풀어 주세요.';
      if (p.freeRolls > 0) p.freeRolls--;
      else {
        if (p.gold < 2) return '새로고침에는 2골드가 필요해요.';
        p.gold -= 2;
      }
      roll(p);
      return;
    case 'lock':
      if (a.i === undefined) {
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

const isFront = u => T[u.id].range === 1;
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
  let front = 0;
  while (pool.length && team.length < p.level) {
    let high = -Infinity, pick = 0;
    for (let i = 0; i < pool.length; i++) {
      const u = pool[i], wanted = front < Math.ceil(p.level * .35);
      const bonus = traits([...team, u]).reduce((n, v) => n + Math.max(0, v - 1), 0);
      const score = u.star * 6 + (isFront(u) === wanted ? 1.2 : 0) +
        (plan.includes(u.id) ? 1.5 : 0) + bonus * synergy - (own.has(u.id) ? 2 : 0);
      if (score > high) { high = score; pick = i; }
    }
    const u = pool.splice(pick, 1)[0];
    team.push(u);
    own.add(u.id);
    if (isFront(u)) front++;
  }
  p.board.fill(null);
  p.bench.fill(null);
  const cols = p.plan % 2 ? [3, 2, 4, 1, 5, 0, 6] : [3, 4, 2, 5, 1, 6, 0];
  for (const u of team) {
    const rows = isFront(u) ? [0, 1] : T[u.id].range > 3 ? [3, 2] : [2, 3];
    for (const row of rows) {
      const col = cols.find(c => !p.board[row * 7 + c]);
      if (col != null) { p.board[row * 7 + col] = u; break; }
    }
  }
  pool.forEach((u, i) => p.bench[i] = u);
}
function shopBot(g, index) {
  const p = g.players[index], plan = PLANS[p.plan] ?? PLANS[index % PLANS.length];
  p.ready = false;
  const urgent = p.hp <= 12 || g.round >= 19;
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
        const extra = traits([...field, { id, star: 1 }]).some((n, j) => n >= 2 && n > existing[j]);
        const score = (combine ? 10 : 0) + (starter ? 3 : 0) + (extra ? 2 : 0) +
          (plan.includes(id) ? 3 : 0) + (copies[id] ? 1 : 0) +
          (missing && !field.some(isFront) && T[id].range === 1 ? 3 : 0) + random(p);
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
  // Prefer deployed units that benefit from this gear. The bench and the
  // backpack stay available for future turns, including after a disconnect.
  for (const u of [...p.bench,...p.board]) if (u) returnItem(p,u);
  const slots = p.board.map((u,i)=>u ? i : -1).filter(i=>i>=0);
  while (slots.length && p.items.length) {
    let high = -1, item = 0, slot = 0;
    p.items.forEach((id,i)=>slots.forEach((pos,j)=>{
      const u = p.board[pos];
      const score = gearFit(id,u) + u.star;
      if (score > high) { high = score; item = i; slot = j; }
    }));
    action(g,index,{type:'equip',i:item,to:slots.splice(slot,1)[0]});
  }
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
  const order = shuffle(g, live.slice());
  if (order.length % 2) {
    const p = g.players;
    order.sort((a, b) => p[a].ghostRounds - p[b].ghostRounds || p[a].lastGhost - p[b].lastGhost);
    const a = order.shift();
    p[a].ghostRounds++;
    p[a].lastGhost = g.round;
    const b = order.slice().sort((i, j) => g.meetings[a][i] - g.meetings[a][j])[0];
    add(a, b, true);
  }
  // At most eight seats, so testing every pairing is inexpensive. Break ties
  // using the shuffled order and avoid opponents met in the last few rounds.
  let bestScore = Infinity, best = [];
  function search(ids, selected, score) {
    if (score >= bestScore) return;
    if (!ids.length) { bestScore = score; best = selected; return; }
    const [a, ...rest] = ids;
    rest.forEach((b, k) => {
      const last = g.meetings[a][b];
      search(rest.filter((_, j) => j !== k), selected.concat([[a, b]]), score + (last ? 5 ** last : 0));
    });
  }
  search(order, [], 0);
  for (const [a, b] of best) add(a, b);
  return pairs;
}

export function startBattle(g) {
  if (g.phase !== 'prep') return g.pairs;
  const live = [];
  g.players.forEach((p, i) => {
    if (p.hp <= 0 || p.rank) return;
    live.push(i);
    if (p.incomeChoices.length) selectIncome(p,'grant');
    if (p.bot) shopBot(g, i);
    if (p.choices.length) {
      p.perks.push(p.choices[0]);
      p.choices = [];
    }
    deploy(p);
    p.ready = true;
  });
  g.pairs = matching(g, live);
  g.phase = 'battle';
  return g.pairs;
}

function settle(p, opponent, win, damage, dealt, ghost, pve) {
  p.last = { opponent, win, damage, dealt, ghost };
  p.hp -= damage;
  if (!pve) {
    if (win === 1) p.wins++;
    p.streak = Math.sign(p.streak) === win ? p.streak + win : win;
  }
}
function boardStrength(p) {
  return p.board.reduce((v, u) => v + (u ? 1.8 ** (u.star - 1) : 0), 0);
}

export function finishBattle(g) {
  if (g.phase !== 'battle') return;
  const live = g.players.filter(p => p.hp > 0 && !p.rank);
  const extra = Math.max(0, g.round - 16);
  for (const { a, b, seed, ghost } of g.pairs) {
    const pa = g.players[a], pb = b < 0 ? { monster: g.round } : g.players[b];
    const { winner, remaining } = fight(pa, pb, seed, false);
    const win = winner < 0 ? 0 : winner === 0 ? 1 : -1;
    const aDamage = win < 0 ? remaining[1] + extra : 0;
    const bDamage = win > 0 && !ghost && b >= 0 ? remaining[0] + extra : 0;
    settle(pa, b, win, aDamage, bDamage, ghost, g.pve);
    if (g.carousel && g.pve && win === 1) {
      // Draw from equipment not yet owned, so the five monster rewards offer
      // different ways to equip the team without an extra shop currency.
      const owned = new Set([...pa.items,...pa.board.concat(pa.bench).map(u=>u?.item)]);
      const pool = ITEMS.filter(item=>!owned.has(item.id));
      const choices = pool.length ? pool : ITEMS;
      const item = choices[Math.floor(random(pa)*choices.length)].id;
      pa.items.push(item);
      pa.last.item = item;
    }
    if (b >= 0 && !ghost) settle(pb, a, win ? -win : 0, bDamage, aDamage, false, false);
  }
  const ended = g.round >= MAX_ROUND || live.filter(p => p.hp > 0).length < 2;
  // Resolve simultaneous eliminations using HP before clamping to zero.
  // Equal HP, wins and force use a seeded draw rather than seat order.
  shuffle(g, live);
  live.sort((a, b) => b.hp - a.hp || b.wins - a.wins || boardStrength(b) - boardStrength(a));
  live.forEach((p, i) => {
    if (p.hp <= 0 || ended) p.rank = i + 1;
    p.hp = Math.max(0, p.hp);
  });
  if (ended) g.winner = g.players.indexOf(live[0]);
  g.phase = ended ? 'end' : 'result';
}

export function nextRound(g) {
  if (g.phase !== 'result') return;
  g.round++;
  g.pve = PVE.includes(g.round);
  g.pairs = [];
  for (const p of g.players) {
    if (p.hp <= 0 || p.rank) continue;
    p.income = incomeDetails(p).total;
    p.gold += p.income;
    p.freeRolls = p.incomeBuff === 'coupon' ? 1 : 0;
    gainXP(p, 2);
    if (!p.locked) roll(p);
    p.locked = false;
    p.ready = p.bot;
    if (TRAINING.includes(g.round)) {
      const options = PERKS.map(perk => perk.id).filter(id => !p.perks.includes(id));
      p.choices = shuffle(p, options).slice(0, 3);
    } else p.choices = [];
  }
  g.phase = 'prep';
}

// Once the last human is out, compute the final standings without replaying bots.
export function fastForward(g) {
  if (g.players.some(p => !p.bot && p.hp > 0 && !p.rank)) return;
  for (let i = 0; i <= MAX_ROUND && g.phase !== 'end'; i++) {
    if (g.phase === 'carousel') advanceCarousel(g,CAROUSEL_TIME);
    if (g.phase === 'result') nextRound(g);
    if (g.phase === 'prep') startBattle(g);
    if (g.phase === 'battle') finishBattle(g);
  }
}
