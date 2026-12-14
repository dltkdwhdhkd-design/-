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
console.log('Stable drop targets and distinct 3D tiles after renderer fallback OK');
