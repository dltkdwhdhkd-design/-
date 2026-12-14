import * as T from './three.js';
// Broad neutral key, warm bounce from below, cool edge light on the back.
export function lights(scene){
  scene.add(new T.HemisphereLight(0xfff8fa,0xdbc4d2,1.39));
  for(const [tint,power,x,y,z] of [[0xffe9cf,1.96,-3.8,5.5,5.3],[0xffedff,.65,2,2,4],[0xfff3cf,3.1,4,3,-4],[0xb1d3ff,2.03,-3,1.8,-3]]){
    const light=new T.DirectionalLight(tint,power);light.position.set(x,y,z);scene.add(light);
  }
}
