import {idleFrame} from './facing.js';
import {T} from './battle.js?v=lesson1';

// Keep replay time authoritative, including faster attacks and interrupted casts.
// A switch of direction is a camera orbit, never a mirrored face or costume.
function actor(p,m,t,still){
  const {id,star,key,foe,u,action,dead,impact,victory}=p;
  let act='Idle',frame=still?0:idleFrame(t,key),variant=0,yaw=foe?-.37:.37;
  if(p.yaw!=null)yaw=p.yaw;
  if(!still||action){
    if(dead>=0){act='Down';frame=dead*30}
    else if(victory>=0){act='Victory';frame=victory*30}
    else if(u.stunned){act='Hit';frame=3}
    else if(action){
      const {event:e,age}=action,skill=e.type==='skill',spec=T[id];
      act=skill?'Skill':'Attack';
      variant=(e.variant||0)%(id===6?3:id===1||id===12?2:1);
      const land=skill?spec.castFrame:spec.hitFrame,duration=skill?spec.skillFrames:spec.attackFrames;
      frame=still?land:age<e.delay?age*land/e.delay:land+(age-e.delay)*(duration-land)/Math.max(.001,e.duration-e.delay);
    }else if(impact>=0&&impact<8/30){act='Hit';frame=impact*30}
    else if(u.moving){act='Move';frame=t*30%20}
  }
  return {id,star,key,foe,action:act,frame,variant,yaw,flinch:p.flinch||0,bank:p.bank||0};
}

export class Live3D {
  constructor(){
    const option=new URLSearchParams(location.search).get('render');
    this.forceSheet=option==='2d';
    this.light=false;this.adaptive=false;this.slowFrames=0;
    this.mode=option==='2d'?'fallback':'waiting';
    this.allowWorker=option!=='main'&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined';
    this.version=0;this.cost=0;this.tiles=new Map();
  }
  configure(light,sheets,adaptive){
    // Only a new session or an explicit menu choice tries WebGL again.
    // Changing rounds must not restart an overloaded GPU.
    this.light=light;
    this.adaptive=adaptive;
    this.cost=this.slowFrames=0;
    this.activeAt=null;
    if(sheets||this.forceSheet||adaptive&&!this.allowWorker){this.fail();return}
    if(this.mode==='fallback')this.mode='waiting';
    if(adaptive&&(this.mode==='loading'||this.mode==='main'))this.fail();
    else this.resetTiles();
  }
  start(){
    if(this.allowWorker){
      try{
        const worker=new Worker(new URL('./live-worker.js?v=lesson1',import.meta.url),{type:'module'});
        this.worker=worker;
        this.mode='worker';
        worker.onmessage=({data})=>{
          if(this.worker!==worker){data.image?.close();return}
          if(data.error){this.main();return}
          this.receive(data.image,data.crops);
        };
        worker.onerror=e=>{e.preventDefault();if(this.worker===worker)this.main()};
        return;
      }catch{}
    }
    this.main();
  }
  main(){
    // On classroom PCs avoid moving a failed worker onto the input thread.
    if(this.adaptive){this.fail();return}
    this.worker?.terminate();this.worker=null;
    this.busy=null;this.last=null;this.cost=0;this.mode='loading';
    const load=this.load={};
    import('./live-render.js?v=lesson1').then(({atlas})=>{
      if(this.load!==load||this.mode!=='loading')return;
      const canvas=this.canvas=document.createElement('canvas');
      this.view=atlas(canvas);
      this.stage=document.createElement('canvas').getContext('2d');
      this.mode='main';
    }).catch(()=>{if(this.load===load)this.fail()});
  }
  fail(){
    this.load=null;this.resetTiles();this.view?.dispose();
    this.view=this.canvas=this.stage=this.busy=null;
    this.worker?.terminate();this.worker=null;
    this.mode='fallback';
  }
  resetTiles(){
    this.version++;
    this.last=null;
    for(const image of new Set([...this.tiles.values()].map(tile=>tile.image)))image.close?.();
    this.image=null;this.tiles.clear();
  }
  clear(){
    this.resetTiles();
    // Keep the GPU warm across a carousel. Release the context and procedural
    // geometry if the player returns to the menu for more than a minute.
    if(this.mode==='worker'||this.mode==='main'){
      const v=this.version;
      setTimeout(()=>{
        if(this.version!==v||this.last||this.mode==='fallback')return;
        this.worker?.terminate();this.worker=null;
        this.view?.dispose();this.view=this.stage=this.canvas=null;
        this.busy=null;this.mode='waiting';
      },60000);
    }
  }
  receive(image,crops){
    const req=this.busy;
    this.busy=null;
    if(!req||req.version!==this.version){image.close?.();return}
    const {size,cols,actors,t,stable,partial}=req;
    if(this.worker&&stable){
      const duration=performance.now()-req.sent;
      const cost=duration/actors.length;
      this.cost=this.cost ? .7*this.cost+.3*cost : cost;
      // Measure a whole board even if only a few poses were requested.
      if(this.adaptive&&!globalThis.document?.hidden){
        this.slowFrames=cost*req.capacity>135?this.slowFrames+1:0;
        if(this.slowFrames>=3){image.close?.();this.fail();return}
      }
    }
    const old=new Set([...this.tiles.values()].map(tile=>tile.image));
    if(!partial)this.tiles.clear();
    this.image=image;
    actors.forEach((a,i)=>{
      const x=i%cols*size,y=Math.floor(i/cols)*size;
      this.tiles.set(a.key,{...a,...crops[i],image,x,y,size,t,stable,sent:req.sent});
    });
    for(const tile of this.tiles.values())old.delete(tile.image);
    for(const stale of old)stale.close?.();
  }
  render(points,m,t,still,battle,dpr){
    if(this.mode==='fallback')return;
    const visible=points.filter(p=>p.id>=0&&p.dead<1&&!p.useSheet);
    if(!visible.length)return;
    if(this.mode==='waiting')this.start();
    // A stalled worker may never deliver an error or a bitmap. Count
    // only active frames so resuming a hidden tab is not a GPU timeout.
    if(this.worker&&this.busy){
      const now=performance.now();
      if(now-(this.activeAt??this.busy.sent)>1000)this.busy.sent=now;
      if(now-this.busy.sent>(this.adaptive?2200:10000))this.main();
      this.activeAt=now;
    }
    if(this.mode==='loading'||this.mode==='fallback')return;
    const n=visible.length;
    const pixels=Math.max(...visible.map(p=>p.high))*dpr;
    // Supersample small faces; cap the total render target including retina displays.
    const samples=this.light?Math.ceil(Math.max(96,pixels*1.75)/8)*8:Math.ceil(Math.max(96,pixels*1.5)/8)*16;
    const roster=visible.map(p=>[p.key,p.id,p.star,+p.foe].join(':')).join('|');
    const last=this.last;
    const stable=last&&last.roster===roster&&last.samples===samples&&last.battle===battle;
    const slow=this.cost*n>60;
    const interval=still?1/8:this.light?(battle?1/25:1/5):battle?1/30:slow?1/6:1/10;
    if(!this.busy&&(!stable||(!still||battle)&&Math.abs(t-last.t)>=interval-.001)){
      const actors=visible.map(p=>actor(p,m,t,still));
      // If a GPU can't refresh a crowd between poses, spend the next frame on
      // new actions and the oldest tiles. Every pose uses current replay time.
      // Worker bitmaps are immutable. The main thread reuses one canvas,
      // so a partial redraw there would overwrite other characters' tiles.
      const partial=!!this.worker&&stable&&slow&&battle&&!still&&t>=last.t&&t-last.t<.7;
      if(partial){
        for(const a of actors){
          const tile=this.tiles.get(a.key);
          const age=tile?t-tile.t:Infinity;
          a.priority=age+(a.action===tile?.action?0:.105)+(a.action==='Idle'?0:.072)+(a.flinch>.2?.048:0);
        }
        actors.sort((a,b)=>b.priority-a.priority);
        actors.length=Math.min(n,Math.max(1,Math.ceil(46/this.cost)));
      }
      const cols=Math.ceil(Math.sqrt(actors.length)),rows=Math.ceil(actors.length/cols);
      const cap=this.light?176:slow?(battle?224:304):416;
      const size=Math.min(cap,samples,Math.floor(Math.sqrt((this.light?420000:1800000)/(cols*rows))/8)*8);
      this.busy={actors,size,cols,rows,capacity:n,version:this.version,t,stable,partial,sent:performance.now()};
      this.last={roster,samples,battle,t};
      try{
        if(this.worker)this.worker.postMessage(this.busy);
        else{
          const crops=this.view.draw(this.busy);
          const c=this.stage,canvas=this.canvas;
          if(c.canvas.width!==canvas.width||c.canvas.height!==canvas.height){
            c.canvas.width=canvas.width;c.canvas.height=canvas.height;
          }
          c.globalCompositeOperation='copy';
          c.drawImage(canvas,0,0);
          this.receive(c.canvas,crops);
        }
      }catch{this.fail();return}
    }
    for(const p of visible){
      const tile=this.tiles.get(p.key);
      if(tile&&tile.id===p.id&&tile.star===p.star&&tile.foe===p.foe)p.live=tile;
    }
  }
}
