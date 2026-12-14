import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {T} from '../battle.js';
import map from '../motion-index.js';
import {reel} from '../film.js';
let actions=0,count=0;
globalThis.Image=class{complete=true;naturalWidth=1024};
assert.equal(Object.keys(map).length,57);
for(const t of T)for(let s=1;s<=3;s++){
  const key='t'+String(t.id+1).padStart(2,'0')+'_s'+s;
  const data=readFileSync(new URL('../moves/'+key+'.webp',import.meta.url));
  assert.equal(data.subarray(8,16).toString(),'WEBPVP8X');
  const w=1+data.readUIntLE(24,3),h=1+data.readUIntLE(27,3);
  const p={id:t.id,key:t.id,u:{},high:90,star:s,impact:-1,dead:-1,victory:-1};
  const cfg={idle:60,move:20,attack:t.attackFrames,skill:t.skillFrames,down:30,hit:8,victory:45};
  if([1,6,12].includes(t.id))cfg.attack1=t.attackFrames;
  if(t.id===6)cfg.attack2=t.attackFrames;
  for(const [act,n] of Object.entries(cfg)){
    const clip=map[key][act];
    assert.equal(clip.n,n);
    assert.equal(Math.ceil(n/clip.step),clip.frames.length);
    for(const [x,y,fw,fh,dx,dy] of clip.frames){
      assert.ok(x>=0&&y>=0&&fw>0&&fh>0&&x+fw<=w&&y+fh<=h, key+'/'+act);
      assert.ok(Number.isFinite(dx+dy)&&clip.scale>0);
    }
    actions++;count+=n;
  }
  for(const [type,land,duration] of [['attack',t.hitFrame,t.attackFrames],['skill',t.castFrame,t.skillFrames]]){
    for(let variant=0;variant<6;variant++){
      const action={event:{type,variant,delay:land/30,duration:duration/30},age:land/30};
      const result=reel({...p,action},0);
      assert.equal(result.rect,map[key][result.clip].frames[land]);
    }
  }
  assert.equal(reel({...p,dead:.2},0).clip,'down');
  assert.equal(reel({...p,victory:.3},0).clip,'victory');
  assert.equal(reel({...p,u:{moving:true}},0).clip,'move');
  assert.equal(reel({...p,impact:.05},0).clip,'hit');
}
console.log('Verified 57 sprite sheets,',actions,'clips,',count,'source frames and alternate attacks.');
