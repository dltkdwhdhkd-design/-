import assert from 'node:assert/strict';
const path = '..';
const { XP, startingHp, PVE, create, action, sellPrice, startBattle, finishBattle, nextRound, fastForward } = await import('./'+path+'/game.js');
const { T, traits, fight, PERKS } = await import('./'+path+'/battle.js');
const u = (id,star=1) => ({id,star});
const num = a => a.filter(Boolean).length;
const sum = a => a.reduce((n,s)=>n+sellPrice(s),0);
const ok=(g,a)=>assert.equal(action(g,0,a),undefined);
const nope=(g,a,i=0)=>{
  const snapshot=JSON.stringify(g);
  assert.ok(action(g,i,a),JSON.stringify(a));
  assert.equal(JSON.stringify(g),snapshot);
};
const base = () => create(['연습'], 123456);
let count = 0, paired = 0, ghost = 0, rounds = 0, streaks = 0, invalid = 0, elite = 0;
function invariants(g){
  count++;
  assert.deepEqual(g,JSON.parse(JSON.stringify(g)));
  const ranks=new Set();
  assert.ok(Number.isSafeInteger(g.round) && g.round>0);
  for(const p of g.players){
    assert.ok(Number.isInteger(p.hp)&&p.hp>=0&&p.hp<=g.startHp);
    assert.ok(p.level>=1&&p.level<=9);
    assert.ok(p.xp>=0&&p.xp<(XP[p.level]||1));
    assert.ok(Number.isInteger(p.gold)&&p.gold>=0);
    assert.equal(p.board.length,28);
    assert.equal(p.bench.length,9);
    assert.equal(p.shop.length,5);
    assert.ok(num(p.board)<=p.level);
    assert.equal(new Set(p.choices.concat(p.perks)).size,p.perks.length+p.choices.length);
    if(p.hp===0)assert.ok(p.rank);
    if(p.rank){assert.ok(!ranks.has(p.rank));ranks.add(p.rank);}
    for(const id of p.shop) assert.ok(id===null||T[id]);
    const all=p.bench.concat(p.board).filter(Boolean);
    for(const t of all){
      assert.ok(T[t.id]&&t.star>=1&&t.star<=3);
      if(t.star<3)assert.ok(all.filter(u=>u.id===t.id&&u.star===t.star).length<3);
      else elite++;
    }
  }
  if(g.phase==='end'){
    assert.equal(ranks.size,g.players.length);
    assert.equal(g.players[g.winner].rank,1);
  }
}
{
  const g=base(),p=g.players[0];
  assert.equal(p.hp,startingHp(8));assert.equal(p.gold,6);assert.equal(p.level,1);assert.equal(p.xp,0);
  assert.equal(g.players.length,8);
  assert.deepEqual(g,base());
  assert.throws(()=>create([],12));
  assert.throws(()=>create(Array(17).fill('abc'),1));
  assert.equal(create(['a','b'],2,false).players.length,2);
  assert.equal(create(['a','b'],2).players.length,8);
  assert.ok(new Set(g.players.map(p=>p.shop.join(','))).size===8);
  nope(g,{type:'buy',i:0},'0');nope(g,{type:'roll'},-1);
  for(const x of [null,NaN,Infinity,-1, '0',2.7,99,{},true,[],undefined]){
    for(const type of ['buy','sell','move','perk']){
      nope(g,{type,i:x,id:x,from:x,to:x});invalid++;
    }
  }
  nope(g,null);nope(g,{type:'constructor'});nope(g,{type:'__proto__'});
  ok(g,{type:'ready'});nope(g,{type:'xp'});ok(g,{type:'ready'});
  ok(g,{type:'buy',i:0});nope(g,{type:'buy',i:0});
  ok(g,{type:'buy',i:1});nope(g,{type:'buy',i:2});
  nope(g,{type:'xp'});nope(g,{type:'roll'});
  const first=p.bench[0],second=p.bench[1];
  ok(g,{type:'move',from:28,to:0});assert.equal(p.board[0],first);
  nope(g,{type:'move',from:29,to:1});nope(g,{type:'move',from:28,to:1});
  ok(g,{type:'move',from:29,to:0});assert.equal(p.board[0],second);assert.equal(p.bench[1],first);
  ok(g,{type:'move',from:0,to:27});assert.equal(p.board[27],second);
  ok(g,{type:'move',from:29,to:36});assert.equal(p.bench[8],first);
  ok(g,{type:'sell',i:36});nope(g,{type:'sell',i:36});
  ok(g,{type:'sell',i:27});assert.equal(p.gold,6);
  ok(g,{type:'xp'});assert.equal(p.level,2);assert.equal(p.xp,2);
  ok(g,{type:'roll'});assert.equal(p.gold,0);
  p.gold=1000;
  while(p.level<9)ok(g,{type:'xp'});
  assert.equal(p.xp,0);nope(g,{type:'xp'});
  invariants(g);
}
{
  const g=base(),p=g.players[0];
  p.gold=27;
  for(let n=1;n<=9;n++){
    p.shop[0]=0;
    ok(g,{type:'buy',i:0});
    if(n===1)ok(g,{type:'move',from:28,to:21});
    if(n===3)assert.deepEqual(p.board[21],u(0,2));
    assert.equal(p.gold+sum(p.bench)+sum(p.board),27);
    invariants(g);
  }
  assert.deepEqual(p.board[21],u(0,3));
  assert.equal(num(p.bench),0);
  ok(g,{type:'sell',i:21});assert.equal(p.gold,27);
}
{
  const g=base(),p=g.players[0];
  p.bench=[u(0,2),u(0,2),u(1),u(2),u(3),u(4),u(5),u(0),u(0)];
  p.shop=[6,0,null,null,null];
  nope(g,{type:'buy',i:0});
  ok(g,{type:'buy',i:1});
  assert.deepEqual(p.bench[0],u(0,3));
  assert.equal(num(p.bench),6);invariants(g);
}
{
  const g=base(),p=g.players[0];
  p.board[4]=u(0);
  p.bench=[u(0,2),u(0,2),u(1),u(2),u(3),u(4),u(5),u(6),u(0)];
  p.shop=[0,1,2,3,4];
  ok(g,{type:'buy',i:0});
  assert.deepEqual(p.board[4],u(0,3));assert.equal(num(p.bench),6);invariants(g);
}
{
  const g=base(),p=g.players[0];
  const prior=p.shop.slice();ok(g,{type:'lock'});
  p.gold=50;p.streak=-6;p.bench[0]=u(0);p.bench[1]=u(5,2);
  const first=startBattle(g);
  assert.ok(p.board.some(o=>o&&o.id===5&&o.star===2));
  assert.deepEqual(first,startBattle(g));
  nope(g,{type:'ready'});
  finishBattle(g);assert.equal(g.phase,'result');
  p.level=2;p.board[0]=u(0);p.bench[0]=null;
  nextRound(g);assert.equal(p.income,14);assert.equal(p.gold,64);
  assert.deepEqual(p.shop,prior);assert.equal(p.locked,false);
  startBattle(g);finishBattle(g);nextRound(g);
  assert.equal(p.choices.length,3);
  nope(g,{type:'perk',id:'unknown'});
  const pick=p.choices[1];
  ok(g,{type:'perk',id:pick});assert.deepEqual(p.perks,[pick]);
  nope(g,{type:'perk',id:pick});
}
{
  const g=base(),p=g.players[0];
  p.hp=1;
  startBattle(g); finishBattle(g);
  assert.equal(p.hp,0);
  assert.equal(p.rank,8);
  fastForward(g);assert.equal(g.phase,'end');
  invariants(g);
}
{
  // An early disconnect can leave the full carousel schedule to the bots.
  const g=create(['연습'],99,true,true);
  g.players[0].bot=true;
  fastForward(g);
  assert.equal(g.phase,'end');
  invariants(g);
}
let seed=2428751;
const random=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor((seed/2**32)*n);};
for (let k=0;k<5000;k++){
  const g=base(),p=g.players[0];
  p.gold=400;p.level=1+random(9);
  const n=random(20)+5;
  for(let j=0;j<n;j++){
    p.shop[0]=random(7);action(g,0,{type:'buy',i:0});
    action(g,0,{type:'move',from:28+random(9),to:random(28)});
    if(random(2))action(g,0,{type:'sell',i:random(37)});
    assert.equal(sum(p.board)+sum(p.bench)+p.gold,400);
  }
  invariants(g);
}
console.log('unit checks passed',count,'invalid action cases',invalid);
const total=Number(process.argv[3]||100);
const start=performance.now();
let maxTime=0,mostBotsTick=0;
for(let k=0;k<total;k++){
  const n=1+k%8;
  const g=create(Array.from({length:n},(_,i)=>'사람'+i),1894731*k,k%3===0||n===1);
  while(g.phase!=='end'){
    const live=g.players.filter(p=>p.hp>0);
    assert.equal(g.phase,'prep');
    assert.equal(g.pve,PVE.includes(g.round));
    for(const [i,p] of g.players.entries()){
      if(p.bot||p.rank) continue;
      if([3,7,12].includes(g.round)) {
        assert.equal(p.choices.length,3);
        if(k%3!==0) assert.ok(!action(g,i,{type:'perk',id:p.choices[random(3)]}));
      }
      for(let a=0;a<12;a++){
        const type=['move','buy','xp','buy','roll','buy','sell','lock','move','move'][random(10)];
        const obj={type,i:random(type==='sell'?37:5),from:28+random(9),to:random(28)};
        const before=sum(p.board)+sum(p.bench)+p.gold;
        const err=action(g,i,obj);
        const after=sum(p.board)+sum(p.bench)+p.gold;
        assert.equal(before-after,err?0:type==='xp'?4:type==='roll'?2:0);
      }
    }
    const play=performance.now();
    const pairs=startBattle(g);
    mostBotsTick=Math.max(mostBotsTick,performance.now()-play);
    assert.equal(g.phase,'battle');
    assert.equal(pairs.length,g.pve?live.length:Math.ceil(live.length/2));
    assert.equal(pairs.filter(p=>p.ghost).length,g.pve?0:live.length%2);
    for(const [i,p] of g.players.entries()) {
      assert.equal(pairs.filter(m=>m.a===i||(!m.ghost&&m.b===i)).length,p.hp>0?1:0);
    }
    const before=g.players.map(p=>p.hp), streakBefore=g.players.map(p=>p.streak);
    const predictions = [];
    for(const {a,b,seed,ghost:gmatch} of pairs) {
      paired++;
      if(gmatch)ghost++;
      if(k<4){
        const {winner,remaining}=fight(g.players[a],b===-1?{monster:g.round}:g.players[b],seed);
        predictions.push({a,b,gmatch,winner,remaining});
      }
    }
    invariants(g);
    const combat=performance.now();
    finishBattle(g);
    maxTime=Math.max(maxTime,performance.now()-combat);
    for(const {a,b,gmatch,winner,remaining} of predictions){
      assert.equal(g.players[a].last.win,winner===0?1:winner===1?-1:0);
      if(b>=0&&!gmatch)assert.equal(g.players[b].last.win,winner===1?1:winner===0?-1:0);
    }
    for(const [i,p] of g.players.entries()){
      if(before[i]>0){
        assert.equal(p.hp,Math.max(0,before[i]-p.last.damage));
        const r=p.last;
        const previous=streakBefore[i];
        const current=g.pve?previous:r.win*previous>0?previous+r.win:r.win;
        assert.equal(p.streak,current);
        assert.equal(r.pve,g.pve);
        assert.equal(r.winBonus,Number(!p.rank&&!g.pve&&r.win===1));
        assert.equal(r.lossBonus,Number(!p.rank&&!g.pve&&r.win===-1));
        assert.equal(r.streakBonus,p.rank?0:[2,4,5].filter(k=>Math.abs(current)>=k).length);
        assert.equal(r.bonusGold,r.winBonus+r.lossBonus+r.streakBonus);
        if(Math.abs(p.streak)>=2)streaks++;
      }
    }
    invariants(g);
    if(g.phase==='result'){
      const gold=g.players.map(p=>p.gold);
      nextRound(g);
      for(const [i,p] of g.players.entries()){
        if(p.rank){assert.equal(p.gold,gold[i]);continue;}
        assert.equal(p.last.paid,true);
        const expected=5+Math.min(5,Math.floor(gold[i]/10))+Number(traits(p.board)[12]>=2)+p.last.bonusGold;
        assert.equal(p.income,expected);
        assert.equal(p.gold,gold[i]+expected);
      }
    }
    else assert.equal(g.phase,'end');
  }
  rounds+=g.round;
}
console.log({total,paired,ghost,avgRound:rounds/total,streaks,elite,checks:count,ms:performance.now()-start,maxFightMs:maxTime,maxBotMs:mostBotsTick});
