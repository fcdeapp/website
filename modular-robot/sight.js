import * as T from './three.module.min.js';

// Diagnostic lenses, not calibrated camera intrinsics. All passes share the
// current scene and the main WebGL context, never a second animation clock.
export function cameraRig(renderer,scene,placement,signal,walls){
  const width=320,height=180;
  const camera=new T.PerspectiveCamera(65,width/height,.015,24);
  camera.up.set(0,0,1);
  const frame=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace});
  const depth=new T.WebGLRenderTarget(width,height);
  const pixels=new Uint8Array(width*height*4);
  const image=new ImageData(width,height);
  const black=new T.Color(0),background=new T.Color(0xe1e5e6);
  const linear=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying float forward;
      void main(){
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        vec4 v=modelViewMatrix*p;
        forward=-v.z;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying float forward;
      void main(){
        float mm=floor(forward*1000.+.5);
        gl_FragColor=vec4(floor(mm/256.)/255.,mod(mm,256.)/255.,0.,1.);
      }`
  });
  signal.addEventListener('abort',()=>{frame.dispose();depth.dispose();linear.dispose()},{once:true});
  function render(canvas,target,range){
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
    let centre=null;
    for(let i=0;i<height;i++){
      const dst=4*(height-i-1)*width,src=i*width*4;
      if(!range){
        image.data.set(pixels.subarray(src,src+4*width),dst);
        continue;
      }
      for(let j=0;j<width;j++){
        const k=src+4*j,out=dst+4*j;
        const mm=pixels[k]*256+pixels[k+1];
        if(i===height/2&&j===width/2&&mm>0&&mm<=6000)centre=mm;
        const a=!mm||mm>6000?0:Math.round(245-196*Math.sqrt(mm/6000));
        image.data[out]=a;
        image.data[out+1]=a;
        image.data[out+2]=a;
        image.data[out+3]=255;
      }
    }
    const ctx=canvas.getContext('2d');
    ctx.putImageData(image,0,0);
    if(range){
      ctx.strokeStyle='#eab772';
      ctx.strokeRect(width/2-4.5,height/2-4.5,9,9);
    }
    return centre;
  }
  return function capture(canvases,selected=0){
    if(signal.aborted||canvases.length!==5)return null;
    const pose=placement();
    if(!pose)return null;
    const {x,y,z,yaw,along,across}=pose;
    const old={target:renderer.getRenderTarget(),shadow:renderer.shadowMap.autoUpdate,
      clip:renderer.localClippingEnabled,background:scene.background,override:scene.overrideMaterial};
    let centre=null;
    try{
      renderer.shadowMap.autoUpdate=false;
      renderer.localClippingEnabled=false;
      walls?.(true);
      for(let i=0;i<4;i++){
        const a=yaw+[0,Math.PI/2,-Math.PI/2,Math.PI][i];
        const dx=Math.cos(a),dy=Math.sin(a);
        const extent=i===0||i===3?along:across;
        camera.position.set(x+dx*extent,y+dy*extent,z);
        camera.lookAt(camera.position.x+dx,camera.position.y+dy,z-.18);
        scene.background=background;
        scene.overrideMaterial=null;
        render(canvases[i],frame,false);
        if(i===selected){
          scene.background=black;
          scene.overrideMaterial=linear;
          centre=render(canvases[4],depth,true);
        }
      }
    }finally{
      walls?.(false);
      renderer.localClippingEnabled=old.clip;
      renderer.shadowMap.autoUpdate=old.shadow;
      renderer.setRenderTarget(old.target);
      scene.background=old.background;
      scene.overrideMaterial=old.override;
    }
    return {centre};
  };
}
