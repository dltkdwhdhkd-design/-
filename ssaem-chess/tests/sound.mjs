import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Sound} from '../sound.js';
import {fight,T} from '../battle.js';

const files=name=>readFileSync(new URL('../sfx/'+name,import.meta.url));
for(const track of ['battle','prep'])assert(files(track+'.mp3').length>100000);
const keys=new Set();
for(const bank of ['swings','hits','touch','touch2','casts','spells']){
  const b=files(bank+'.bin'),end=b.indexOf(10);
  assert(end>0);
  const [length,clips]=JSON.parse(b.subarray(0,end));
  const pcm=b.subarray(end+1);
  assert(pcm.subarray(0,3).toString()==='ID3'||pcm[0]===255);
  let last=0;
  for(const [key,offset,n] of clips){
    assert(!keys.has(key)&&n>0&&offset>=last&&offset+n<=length,key);
    keys.add(key);last=offset+n;
  }
}
for(const t of T){
  for(const kind of ['cast','skill','impact','attack','hit'])assert(keys.has(kind+'/'+t.id+'/0'));
  for(const kind of ['attack','hit'])assert(keys.has(kind+'/'+t.id+'/1'));
}
for(const s of ['equip','turn','move','lock','star3','battle','draw','champion'])assert(keys.has('ui/'+s+'/0'));
const solo=id=>({board:Array.from({length:28},(_,i)=>i===3?{id,star:1}:null)});
const replay=fight(solo(12),{...solo(5),practice:true},18);
const left=new Sound(),right=new Sound();
left.play(replay,0);right.play(replay,1);
for(const [i,cue] of left.cues.entries()){
  assert(keys.has([cue.kind,cue.id,cue.variant].join('/')));
  assert(Math.abs(right.cues[i].pan+cue.pan)<1e-8);
}
assert.deepEqual(left.cues.filter(e=>e.kind==='pulse').map(e=>e.t),
  replay.events.filter(e=>e.reaction).map(e=>e.t));
const start=left.cues.find(e=>e.kind==='attack');
const contact=left.cues.find(e=>e.kind==='hit');
assert(start.t<contact.t&&contact.t-start.t<.16);
const heard=[];
left.ctx={state:'running',currentTime:0};
left._voice=c=>heard.push(c);left._dip=()=>{};
for(let j=0;j<720;j++){
  left.ctx.currentTime=j/60;
  left.update(j/60);left.update(j/60);
}
assert.deepEqual(heard.filter(e=>e.kind==='pulse').map(e=>e.t),replay.events.filter(e=>e.reaction).map(e=>e.t));
left.stop();
assert.equal(left.cues.length,0);
left.play(replay);heard.length=0;
left.seek(10,1);
assert(heard.every(e=>e.t>=9.87));
console.log(keys.size,'indexed cues, charge accents, stereo, seek and duplicate prevention OK');
