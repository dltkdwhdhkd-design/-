// WebGL belongs to the atlas alone. The 2D board can sort individual tiles
// against ground effects, other actors, status rings and floating numbers.
import * as TH from './three.js';
import {make,pose} from './actors.js?v=contact21';
import {heights} from './skeleton.js?v=contact21';
import {lights} from './studio.js';

// Let the shoulders drive attacks while the eyes stay on the target.
// Correct only the head in rig space so the feet, hands and contact frames
// stay identical. The collection still uses the original expressive poses.
const parentQ=new TH.Quaternion(),headQ=new TH.Quaternion(),look=new TH.Euler();
export function steadyGaze(r,action){
  if(action==='Down'||action==='Victory')return;
  parentQ.copy(r.hips.quaternion).multiply(r.spine.quaternion).multiply(r.chest.quaternion).multiply(r.neck.quaternion);
  look.setFromQuaternion(headQ.copy(parentQ).multiply(r.head.quaternion),'YXZ');
  look.y*=.22;
  look.z*=.55;
  r.head.quaternion.copy(parentQ.invert()).multiply(headQ.setFromEuler(look));
}
const maxBones=48;
function surface(template,matrices){
  if(template.isMeshBasicMaterial){
    const material=template.clone();
    material.color.set(0xffffff);material.vertexColors=true;
    material.onBeforeCompile=s=>{
      s.uniforms.joints={value:matrices};
      s.vertexShader=`uniform mat4 joints[${maxBones}];attribute vec3 surfaceData;\n`+s.vertexShader
        .replace('#include <begin_vertex>','vec3 transformed=(joints[int(surfaceData.z)]*vec4(position,1.)).xyz;');
    };
    return material;
  }
  const material=new TH.MeshStandardMaterial({
    side:template.side,vertexColors:true,map:template.map,emissiveMap:template.emissiveMap,
    transparent:template.transparent,opacity:template.opacity,
    depthWrite:template.depthWrite,alphaTest:template.alphaTest
  });
  // All parts are rigidly attached to a joint. Retain the original material's
  // lighting parameters per vertex even when many surfaces share a draw call.
  material.onBeforeCompile=s=>{
    s.uniforms.joints={value:matrices};
    s.vertexShader=`
      uniform mat4 joints[${maxBones}];
      attribute vec3 surfaceData;
      attribute vec3 emission;
      varying vec2 vSurface;
      varying vec3 vEmission;
    `+s.vertexShader.replace('#include <beginnormal_vertex>',`
      mat4 joint=joints[int(surfaceData.z)];
      mat3 rotation=mat3(joint);
      vec3 lengths=vec3(dot(rotation[0],rotation[0]),dot(rotation[1],rotation[1]),dot(rotation[2],rotation[2]));
      vec3 objectNormal=rotation*(normal/max(lengths,vec3(1e-14)));
      vSurface=surfaceData.xy;
      vEmission=emission;
    `).replace('#include <begin_vertex>','vec3 transformed=(joint*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec2 vSurface; varying vec3 vEmission;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vSurface.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vSurface.y;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=vEmission;\n#include <emissivemap_fragment>');
  };
  return material;
}

function combine(parts,matrices,bounds){
  const geom=new TH.BufferGeometry(),base=parts[0].mesh.material;
  let count=0,indices=0;
  for(const {mesh:{geometry:g}} of parts){
    count+=g.attributes.position.count;
    indices+=g.index?.count??g.attributes.position.count;
  }
  function attr(key,size=3){
    const a=key==='position'?new TH.BufferAttribute(new Float32Array(count*size),size):
      new TH.Float16BufferAttribute(count*size,size);
    geom.setAttribute(key,a);return a;
  }
  const pos=attr('position'),norm=base.isMeshBasicMaterial?null:attr('normal'),rgb=attr('color');
  const params=attr('surfaceData'),emission=norm?attr('emission'):null,uv=base.map?attr('uv',2):null;
  const triangles=count>65535?new Uint32Array(indices):new Uint16Array(indices);
  const p=new TH.Vector3(),local=new TH.Matrix4(),n=new TH.Matrix3(),tint=new TH.Color(),vertex=new TH.Color();
  let start=0,k=0;
  for(const {mesh,bone,slot} of parts){
    const {geometry:g,material:m}=mesh,a=g.attributes;
    local.copy(bone.matrixWorld).invert().multiply(mesh.matrixWorld);
    n.getNormalMatrix(local);
    for(let i=0;i<a.position.count;i++){
      const j=start+i;
      p.fromBufferAttribute(a.position,i).applyMatrix4(local);
      bounds[slot].expandByPoint(p);
      pos.setXYZ(j,p.x,p.y,p.z);
      if(norm){
        p.fromBufferAttribute(a.normal,i).applyNormalMatrix(n);
        norm.setXYZ(j,p.x,p.y,p.z);
      }
      tint.copy(m.color);
      if(m.vertexColors&&a.color)tint.multiply(vertex.fromBufferAttribute(a.color,i));
      rgb.setXYZ(j,tint.r,tint.g,tint.b);
      const e=m.emissive,intensity=m.emissiveIntensity;
      if(emission)emission.setXYZ(j,e.r*intensity,e.g*intensity,e.b*intensity);
      params.setXYZ(j,m.roughness??0,m.metalness??0,slot);
      if(uv)uv.setXY(j,a.uv.getX(i),a.uv.getY(i));
    }
    const reverse=local.determinant()<0;
    for(let i=0,total=g.index?.count??a.position.count;i<total;i+=3){
      const idx=g.index?.array;
      triangles[k++]=start+(idx?idx[i]:i);
      triangles[k++]=start+(idx?idx[i+(reverse?2:1)]:i+(reverse?2:1));
      triangles[k++]=start+(idx?idx[i+(reverse?1:2)]:i+(reverse?1:2));
    }
    start+=a.position.count;
  }
  geom.setIndex(new TH.BufferAttribute(triangles,1));
  const mesh=new TH.Mesh(geom,surface(base,matrices));
  mesh.frustumCulled=false;
  return mesh;
}

function compile(id,star){
  const rig=make(id,star);
  rig.root.updateMatrixWorld(true);
  rig.base.visible=false;
  const joints=[...new Set([...rig.joints,rig.string,rig.compass,rig.orbit,...(rig.cards||[])].filter(Boolean))];
  if(joints.length>maxBones)throw Error('Joint palette capacity exceeded');
  const matrices=new Float32Array(maxBones*16);
  const bounds=joints.map(()=>new TH.Box3());
  const batches=new Map(),keep=new Set();
  for(const joint of joints)for(let p=joint;p;p=p.parent)keep.add(p);
  rig.root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    let bone=mesh;
    while(!joints.includes(bone))bone=bone.parent;
    const m=mesh.material;
    const key=m.map||m.transparent||m.alphaTest?m.uuid:m.type+m.side;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push({mesh,bone,slot:joints.indexOf(bone)});
  });
  const group=new TH.Group();
  for(const batch of batches.values())group.add(combine(batch,matrices,bounds));
  // Pose only the joints (including accessory hinges), never traverse hundreds
  // of source meshes after they have been merged into GPU buffers.
  for(const node of keep)for(const child of node.children.slice())if(!keep.has(child))node.remove(child);
  delete rig.base;
  const envelope=new TH.Box3(),part=new TH.Box3(),view=new TH.Matrix4();
  return {
    group,
    animate({action,frame,variant,flinch,bank}){
      pose(rig,action,frame,variant);
      steadyGaze(rig,action);
      // A hit during an attack must read without cancelling its hand path.
      if(flinch&&(action==='Attack'||action==='Skill')){
        rig.chest.rotateX(-.141*flinch);
        rig.spine.rotateZ(.162*bank);
        rig.head.rotateX(-.184*flinch);
        rig.head.rotateZ(.101*bank);
      }
      rig.root.updateMatrixWorld(true);
      joints.forEach((joint,i)=>joint.matrixWorld.toArray(matrices,16*i));
    },
    frame(camera,size){
      // Measure posed joints in camera space. Tall jumps and released props
      // can leave the default cell by more than an entire character height.
      envelope.makeEmpty();
      camera.updateMatrixWorld(true);
      joints.forEach((joint,i)=>{
        if(bounds[i].isEmpty())return;
        view.multiplyMatrices(camera.matrixWorldInverse,joint.matrixWorld);
        envelope.union(part.copy(bounds[i]).applyMatrix4(view));
      });
      const {min,max}=envelope,h=heights[id];
      const extent=Math.max(1.5*h,Math.max(max.x-min.x,max.y-min.y)*1.05);
      const pixel=extent/size;
      // Place the foot at an integer texel so a moving prop doesn't make a
      // stationary character's subpixel alignment jitter.
      const left=Math.round((min.x+max.x-extent)*.5/pixel)*pixel;
      const top=Math.round((min.y+max.y+extent)*.5/pixel)*pixel;
      camera.left=left;camera.right=left+extent;
      camera.top=top;camera.bottom=top-extent;
      camera.updateProjectionMatrix();
      return {left:left/h,top:top/h,span:extent/h};
    },
    dispose(){
      for(const mesh of group.children){mesh.geometry.dispose();mesh.material.dispose()}
      group.removeFromParent();
    }
  };
}

export function atlas(canvas){
  const context=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});
  if(!context)throw Error('WebGL 2 unavailable');
  const renderer=new TH.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  renderer.debug.onShaderError=()=>{throw Error('The live actor shader did not compile')};
  renderer.autoClear=false;
  renderer.setClearColor(0x000000,0);
  const scene=new TH.Scene(),camera=new TH.OrthographicCamera(-1,1,1,-1,.1,15);
  lights(scene);
  const cache=new Map();
  function model(id,star){
    const key=id*3+star;
    const rig=cache.get(key)||compile(id,star);
    cache.delete(key);cache.set(key,rig);
    return rig;
  }
  return {
    draw({actors,size,cols,rows,capacity=actors.length}){
      if(context.isContextLost())throw Error('WebGL context lost');
      const width=size*cols,height=size*rows;
      if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
      renderer.clear();
      const crops=[];
      for(let i=0;i<actors.length;i++){
        const a=actors[i],actor=model(a.id,a.star);
        actor.animate(a);
        scene.add(actor.group);
        camera.position.set(-6*Math.sin(a.yaw),.96,6*Math.cos(a.yaw));
        camera.lookAt(0,0,0);
        crops.push(actor.frame(camera,size));
        renderer.setViewport((i%cols)*size,(rows-1-Math.floor(i/cols))*size,size,size);
        renderer.render(scene,camera);
        scene.remove(actor.group);
      }
      while(cache.size>Math.max(12,capacity)){
        const [key,rig]=cache.entries().next().value;
        cache.delete(key);rig.dispose();
      }
      return crops;
    },
    // OffscreenCanvas submission is asynchronous. Limit the worker to one
    // GPU frame in flight even with a software rasterizer or a busy phone.
    async complete(){
      const fence=context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(!fence)throw Error('WebGL fence unavailable');
      context.flush();
      try{
        while(true){
          const state=context.clientWaitSync(fence,0,0);
          if(state===context.WAIT_FAILED)throw Error('WebGL wait failed');
          if(state!==context.TIMEOUT_EXPIRED)return;
          await new Promise(done=>setTimeout(done,2));
        }
      }finally{context.deleteSync(fence)}
    },
    dispose(){
      for(const rig of cache.values())rig.dispose();
      cache.clear();renderer.dispose();
    }
  };
}
