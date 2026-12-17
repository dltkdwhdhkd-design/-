import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {T} from '../battle.js';
import map from '../motion-index.js';
import attacks from '../attack-index.js';
import {reel} from '../film.js';
let actions=0,count=0;
globalThis.Image=class{complete=true;naturalWidth=1024};
assert.equal(Object.keys(map).length,57);
for(const t of T)for(let s=1;s<=3;s++){
  const key='t'+String(t.id+1).padStart(2,'0')+'_s'+s;
  const data=readFileSync(new URL('../moves/'+key+'.webp',import.meta.url));
  assert.equal(data.subarray(8,16).toString(),'WEBPVP8X');
  const w=1+data.readUIntLE(24,3),h=1+data.readUIntLE(27,3);
  const extra=readFileSync(new URL('../moves/'+key.slice(0,3)+'_attack.webp',import.meta.url));
  assert.equal(extra.subarray(8,16).toString(),'WEBPVP8X');
  const sw=1+extra.readUIntLE(24,3),sh=1+extra.readUIntLE(27,3);
  assert.deepEqual(Object.keys(attacks[key]).sort(),Object.keys(map[key]).filter(c=>c.startsWith('attack')).sort());
  for(const clip of Object.values(attacks[key])){
    assert.equal(clip.frames.length,t.attackFrames);
    assert.equal(clip.step,1);
    for(const [x,y,w,h,ax,ay] of clip.frames)
      assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=sw&&y+h<=sh&&Number.isFinite(ax+ay));
  }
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
      assert.equal(reel({...p,action},0,true).rect,result.rect);
      if(type==='skill'&&[3,11,12].includes(t.id)){
        const file=readFileSync(new URL('../moves/'+key+'_skill.webp',import.meta.url));
        assert.equal(file.subarray(8,16).toString(),'WEBPVP8X');
        assert.equal(1+file.readUIntLE(24,3),158*6);
        assert.equal(1+file.readUIntLE(27,3),160*Math.ceil(t.skillFrames/6));
        assert.deepEqual(result.rect,[land%6*158,Math.floor(land/6)*160,158,160,-79,-140]);
      }else assert.equal(result.rect,(type==='attack'?attacks:map)[key][result.clip].frames[land]);
    }
  }
  assert.equal(reel({...p,dead:.2},0).clip,'down');
  assert.equal(reel({...p,victory:.3},0).clip,'victory');
  assert.equal(reel({...p,u:{moving:true}},0).clip,'move');
  assert.equal(reel({...p,impact:.05},0).clip,'hit');
}
console.log('Verified 57 complete motion sheets and 19 attack sheets,',actions,'clips,',count,'source frames and alternate attacks.');
