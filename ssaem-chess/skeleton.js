// A common 22-joint hierarchy. Y up and +Z forward in glTF coordinates.
import * as THREE from './three.js';
import {T} from './battle.js?v=faculty16';
import {heights} from './stature.js?v=faculty16';
export {heights};
export const motions=['Idle','Move','Attack','Skill','Hit','Down','Victory'];
export const frames=(id,act)=>[60,20,T[id].attackFrames,T[id].skillFrames,8,30,45][motions.indexOf(act)]||1;
export function skeleton(id,star){
  const rig={id,star,joints:[]},s=heights[id]/1.705;
  function j(key,name,parent,x=0,y=0,z=0){
    const bone=rig[key]=new THREE.Bone();bone.name=name;
    bone.position.set(x,y,z);if(parent)parent.add(bone);
    rig.joints.push(bone);return bone;
  }
  const root=j('root','root');
  root.scale.setScalar(s);
  j('hips','hips',root,0,.80);
  j('spine','spine',rig.hips,0,.12);
  j('chest','chest',rig.spine,0,.12);
  j('neck','neck',rig.chest,0,.31);
  j('head','head',rig.neck,0,.045);
  for(const side of ['R','L']){
    const sign=side==='R'?-1:1;
    j('shoulder'+side,'shoulder.'+side,rig.chest,.115*sign,.27);
    j('upper'+side,'upperarm.'+side,rig['shoulder'+side],.085*sign);
    j('fore'+side,'forearm.'+side,rig['upper'+side],0,-.255);
    j('hand'+side,'hand.'+side,rig['fore'+side],0,-.235);
    j('gear'+side,side==='R'?'weapon':'offhand',rig['hand'+side],0,-.045);
    j('thigh'+side,'thigh.'+side,rig.hips,.10*sign);
    j('shin'+side,'shin.'+side,rig['thigh'+side],0,-.36);
    j('foot'+side,'foot.'+side,rig['shin'+side],0,-.36);
  }
  return rig;
}
export function plinth(r){
  const b=r.base=new THREE.Group();b.name='Base';r.root.add(b);
  function disc(rad,y,h,col,met=0){
    const m=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,h,48),new THREE.MeshStandardMaterial({color:col,roughness:.4,metalness:met}));
    m.position.y=y;b.add(m);
  }
  disc(.45,-.021,.038,r.star===3?0xF7C843:r.star===2?0xD3DBE3:T[r.id].color,r.star>1?.53:.05);
  disc(.42,-.008,.016,T[r.id].dark);
  return b;
}
export function rest(r){
  for(const j of r.joints)j.quaternion.identity();
  r.thighR.position.y=r.thighL.position.y=0;
  r.hips.position.set(0,.8,0);r.chest.position.set(0,.12,0);
  r.upperR.rotation.z=-Math.PI/4;r.upperL.rotation.z=Math.PI/4;
  r.gearR.scale.setScalar(1);r.gearL.scale.setScalar(1);
  r.gearR.position.set(0,-.045,0);r.gearL.position.set(0,-.045,0);
  return r;
}
