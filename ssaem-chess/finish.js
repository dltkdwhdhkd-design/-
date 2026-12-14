// Orthographic portrait pass. Keep fine ink edges and ambient contact shadows
// tied to the real depth buffer as the model rotates and moves.
import * as T from './three.js';
export function portraitPass(view){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:4});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const uniforms={paint:{value:target.texture},depths:{value:target.depthTexture},stepUV:{value:new T.Vector2()},zRange:{value:40},span:{value:2},inkWidth:{value:1}};
  const plate=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    varying vec2 st;
    uniform sampler2D paint,depths;
    uniform vec2 stepUV;
    uniform float zRange,span,inkWidth;
    float z(vec2 uv){return texture2D(depths,uv).r;}
    void main(){
      vec4 src=texture2D(paint,st);
      float d=z(st);
      vec3 col=src.rgb/max(.005,src.a);
      vec2 dx=vec2(stepUV.x,0.)*inkWidth;
      vec2 dy=vec2(0.,stepUV.y)*inkWidth;
      vec4 diff=(vec4(z(st+dx),z(st-dx),z(st+dy),z(st-dy))-d)*zRange;
      vec4 edges=smoothstep(vec4(.008),vec4(.038),abs(diff));
      float line=max(max(edges.x,edges.y),max(edges.z,edges.w));
      float rim=clamp(dot(smoothstep(vec4(.032),vec4(.12),diff),vec4(.25,.07,.39,.0)),0.,.5);
      // Paired depths suppress false shading on flat, angled fabric.
      vec2 r=vec2(.91,.415);
      float occ=0.;
      for(int j=0;j<6;j++){
        float h=.008+float(j)*.006;
        vec2 off=stepUV*r*h/(span*stepUV.y);
        vec2 dz=(d-vec2(z(st+off),z(st-off)))*zRange;
        vec2 block=smoothstep(vec2(.002),vec2(h),dz)*(1.-smoothstep(vec2(.04),vec2(.14),dz));
        occ+=max(0.,block.x+block.y-.32)*smoothstep(.001,h*.85,dz.x+dz.y);
        r=mat2(.065,.998,-.998,.065)*r;
      }
      float cover=min(.5,occ*.102);
      col=col*(1.-cover*vec3(.87,1.,.83));
      // Delicate cool shadow tones against warm upper edges.
      col=col*vec3(1.025,.985,1.015)+vec3(.009,.003,.012);
      col+=rim*vec3(.56,.39,.21);
      col=mix(col,vec3(.018,.007,.026),line*.29);
      col=col/(1.+.18*max(col-.75,vec3(0.)));
      gl_FragColor=vec4(col,src.a);
      #include <colorspace_fragment>
      gl_FragColor.rgb*=src.a;
    }`
  }));
  scene.add(plate);
  return {
    paint(main,camera){
      const size=view.getDrawingBufferSize(new T.Vector2());
      target.setSize(size.x,size.y);
      uniforms.inkWidth.value=Math.max(.8,Math.min(2.1,size.y/720));
      uniforms.stepUV.value.set(1/size.x,1/size.y);
      uniforms.zRange.value=camera.far-camera.near;
      uniforms.span.value=(camera.top-camera.bottom)/camera.zoom;
      view.setRenderTarget(target);
      view.render(main,camera);
      view.setRenderTarget(null);
      view.render(scene,cam);
    },
    dispose(){plate.geometry.dispose();plate.material.dispose();target.dispose()}
  };
}
