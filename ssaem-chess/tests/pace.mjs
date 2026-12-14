// Run a full league with the regular draft, shop, items, auto-battles and
// elimination rules. Pass the number of games per field size, then the sizes.
import assert from 'node:assert/strict';
import {create,advanceCarousel,startBattle,finishBattle,nextRound,startingHp} from '../game.js';

const games=Number(process.argv[2]||6),sizes=process.argv.slice(3).map(Number);
if(!sizes.length)sizes.push(...Array.from({length:15},(_,i)=>i+2));
assert(Number.isSafeInteger(games)&&games>0);
for(const n of sizes){
  const end=[],first=[],hist={};
  for(let seed=1;seed<=games;seed++){
    const g=create(Array.from({length:n},(_,i)=>'학생'+(i+1)),Math.imul(2654435761,seed),false,true);
    assert.equal(g.startHp,startingHp(n));
    g.players.forEach((p,i)=>{
      assert.equal(p.hp,g.startHp);
      p.bot=true;p.plan=(i*5+seed)%14;
    });
    while(g.phase!=='end'){
      if(g.phase==='carousel')advanceCarousel(g,1e5);
      startBattle(g);
      assert.equal(g.phase,'battle');
      const before=g.players.reduce((s,p)=>s+p.hp,0);
      finishBattle(g);
      if(g.round>=17)assert(g.players.reduce((s,p)=>s+p.hp,0)<before);
      const live=g.players.filter(p=>p.hp>0).length;
      if(live<n&&first.length<seed)first.push(g.round);
      assert.equal(g.phase==='end',live<2);
      if(g.phase==='result')nextRound(g);
    }
    assert.equal(g.endReason,'elimination');
    assert.equal(g.players[g.winner].rank,1);
    assert.equal(new Set(g.players.map(p=>p.rank)).size,n);
    end.push(g.round);
    hist[g.round]=(hist[g.round]||0)+1;
  }
  end.sort((a,b)=>a-b);
  const mean=xs=>+(xs.reduce((s,t)=>s+t,0)/games).toFixed(2);
  const median=(end[(games-1)>>1]+end[games>>1])/2;
  const near=end.filter(r=>r>=18&&r<=22).length;
  console.log(JSON.stringify({n,hp:startingHp(n),games,mean:mean(end),median,near,firstOut:mean(first),hist}));
  if(games>=40)assert(median>=18&&median<=22,'Check the distribution for '+n+' teams');
}
