import assert from 'node:assert/strict';
import {Arena} from '../arena.js';
import {Live3D} from '../live3d.js';

// The opponent moving their last piece cannot move a drop target on our side.
{
  const a=Object.assign(Object.create(Arena.prototype),{
    start(){this.running=true},
    canvas:{getBoundingClientRect:()=>({width:800,height:450,left:0,top:0})}
  });
  const board=Array(28).fill(null),enemy=board.slice();
  board[24]={id:4,star:1};
  for(const occupied of [true,false,true]){
    enemy[1]=occupied?{id:14,star:1}:null;
    a.prep(board,-1,-1,0,enemy.slice());
    assert.equal(a.slot(426,359),24);
  }
}

// After worker failover a single mutable canvas backs all the actors. Each
// frame must still contain every visible actor even on a very slow renderer.
{
  globalThis.location={search:'?render=main'};
  const board=new Live3D();
  board.mode='main';board.cost=28;
  board.canvas={};board.stage={canvas:{},drawImage(){}};
  board.view={draw({actors,cols,rows,size}){
    board.canvas.width=cols*size;board.canvas.height=rows*size;
    return actors.map(()=>({top:1,span:1,left:0}));
  }};
  for(let step=0;step<75;step++){
    const points=[14,15,16,17,18].map((id,key)=>({
      id,star:1,key,foe:false,u:{},high:step<25?66:step<50?155:57,impact:-1,dead:-1,victory:-1
    }));
    const time=step/10;
    board.render(points,{},time,false,true,2);
    const coords=new Set();
    for(const {live} of points){
      assert.equal(live.t,time);
      assert(live.x+live.size<=live.image.width);
      assert(live.y+live.size<=live.image.height);
      coords.add(live.x+','+live.y);
    }
    assert.equal(coords.size,points.length);
  }
}
// Simulate losing the board and the separately cached background mid-round.
{
  globalThis.window={devicePixelRatio:2};
  const ctx=new Proxy({isContextLost:()=>false},{get:(o,k)=>o[k]??(()=>ctx)});
  const canvas=()=>Object.assign(new EventTarget(),{
    getContext:()=>ctx,getBoundingClientRect:()=>({width:1600,height:900})
  });
  globalThis.document={createElement:canvas};
  const board=new Arena(canvas(),()=>null);
  board.start=()=>{};
  board.prep(Array(28).fill(null));
  board.paint(1);
  assert(board.canvas.width*board.canvas.height<2410000);
  const bg=board.cache[0];
  bg.dispatchEvent(new Event('contextlost'));
  board.paint(2);
  assert.notEqual(board.cache[0],bg);
  const replay=board.replay={duration:10};
  board.canvas.dispatchEvent(new Event('contextlost'));
  board.seek(4);
  board.paint(3);
  assert.equal(board.cache,null);
  board.canvas.dispatchEvent(new Event('contextrestored'));
  assert.equal(board.replay,replay);
  assert.equal(board.clock,4);
  assert.equal(board.live.mode,'fallback');
  board.replay=null;
  board.paint(4);
  assert(board.cache[0]);

  // Failure path where the browser never emits contextrestored.
  const old=board.canvas,fresh=canvas();
  let attached=false;
  Object.assign(old,{isConnected:true,cloneNode:()=>fresh,replaceWith(el){attached=el===fresh}});
  old.dispatchEvent(new Event('contextlost'));
  board.paint(board.recoverAt+1);
  assert(attached&&board.canvas===fresh&&board.cache[0]);
  assert.equal(board.clock,4);
  const cache=board.cache;
  old.dispatchEvent(new Event('contextrestored'));
  assert.equal(board.cache,cache);
}
console.log('Stable drop targets, distinct 3D tiles and canvas recovery OK');
