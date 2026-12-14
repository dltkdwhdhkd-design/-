import {atlas} from './live-render.js?v=faculty16';

let canvas,view;
self.onmessage=async ({data})=>{
  try{
    if(!view){canvas=new OffscreenCanvas(1,1);view=atlas(canvas)}
    const crops=view.draw(data);
    await view.complete();
    const image=canvas.transferToImageBitmap();
    self.postMessage({image,crops},[image]);
  }catch(error){
    self.postMessage({error:error.message});
  }
};
