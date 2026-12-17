// Exercise the actual board pipeline with a delayed worker and recording images.
import assert from 'node:assert/strict';
import {Arena} from '../arena.js';
import {fight} from '../battle.js';

globalThis.location={search:''};
globalThis.window={devicePixelRatio:1};
globalThis.requestAnimationFrame=()=>1;
const requests=[];
globalThis.Image=class{
  complete=true;naturalWidth=1024;
  set src(url){requests.push(url)}
};
const ctx=new Proxy({}, {get:(_,k)=>k==='measureText'?s=>({width:s.length*6}):()=>ctx});
const canvas=()=>Object.assign(new EventTarget(),{
  getContext:()=>ctx,getBoundingClientRect:()=>({width:800,height:450})
});
globalThis.document={createElement:canvas};
const lineup=(first,n)=>Array.from({length:28},(_,i)=>i<n?{id:first+i,star:1}:null);
const home=lineup(0,8),away=lineup(8,7);
let portraits=0;
function board(student){
  const a=new Arena(canvas(),()=>{portraits++;return {width:64,height:90}});
  a.student=student;a.light=true;
  a.live.light=true;a.live.mode='worker';
  a.live.worker={postMessage(){},terminate(){}};
  a.prep(home,-1,-1,0,away);
  return a;
}
const guest=board(true);
guest.paint(1000);
assert.equal(guest.live.busy.actors.length,15);
assert.equal(portraits,15);
assert.deepEqual(requests,[]);
guest.live.receive({},guest.live.busy.actors.map(()=>({top:1,span:1,left:0})));
guest.paint(1100);
assert.equal(portraits,15);
assert.deepEqual(requests,[]);

const replay=fight({board:home},{board:away},20);
guest.play(replay);
guest.paint(1200);
assert.deepEqual(requests,[]);
// Sheet-only and failed workers keep the original animated characters.
guest.live.fail();
guest.prep(home,-1,-1,0,away);
guest.paint(1300);
const attacks=()=>requests.filter(url=>url.endsWith('_attack.webp')).length;
assert.equal(requests.length,15);
assert.equal(attacks(),0);
guest.play(replay);
assert.equal(attacks(),15);

const host=board(false);
host.prep(lineup(15,2));
host.paint(1400);
assert.equal(attacks(),17);
assert.deepEqual(requests.filter(url=>url.endsWith('_skill.webp')).sort(),
  ['moves/t04_s1_skill.webp','moves/t12_s1_skill.webp','moves/t13_s1_skill.webp']);
assert.equal(requests.length,37);

// At 60 Hz, count idle repaints over ten seconds after promotions settle.
function idle(a){
  let count=0;
  a.paint=()=>count++;
  const start=performance.now()+2000;
  for(let i=0;i<600;i++)a.update(start+i*1000/60);
  const result=count;
  a.update(start+10000);
  assert.equal(count,result+1);
  a.prep(home,0,-1,0,away);
  a.update(start+10000+1000/60);
  assert.equal(count,result+2,'selection must draw on the next frame');
  return result;
}
const studentPaints=idle(board(true)),hostPaints=idle(board(false));
assert.equal(studentPaints,50);
assert.equal(hostPaints,120);
console.log('15 teachers, no speculative student WebP sheets, low-mode and host fallback OK. Idle paints in 10 s:',{studentPaints,hostPaints});
