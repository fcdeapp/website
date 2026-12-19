export const LAUNCH_SOURCE="0.9.0";
const ASSETS="/modular-robot/journey/launch-seoul-v090";
type Point=[number,number];
type Mesh={vao:WebGLVertexArrayObject;count:number;span:number;x:number;y:number;floor:number};
const start:[number,number,number]=[700,350,1400];
const metersPerUnit=(mapY:number)=>Math.cos(Math.atan(Math.sinh(Math.PI*(1-2*(1586+mapY/350)/4096))))*6378137*2*Math.PI/(4096*350);
const cubic=(t:number)=>t*t*(3-2*t);
const bound=(t:number)=>Math.min(1,Math.max(0,t));
const interpolation=(a:number,b:number,t:number)=>a+(b-a)*t;

export function createSeoulLaunch(
  canvas:HTMLCanvasElement, site:string, center:Point, reduced:boolean,
  onReady:()=>void, canFly:()=>boolean, onSettled:()=>void, onUnavailable:()=>void,
):()=>void {
  const fetchAbort=new AbortController();
  let gl:WebGL2RenderingContext|null=null, readonlyGl:WebGL2RenderingContext;
  let frame=0, timeout=0, disposed=false, ready=false, settled=false, flying=false;
  let observer:ResizeObserver|undefined;
  const buffers:WebGLBuffer[]=[], shaders:WebGLShader[]=[], programs:WebGLProgram[]=[], vaos:WebGLVertexArrayObject[]=[];
  let broad:Mesh, close:Mesh, program:WebGLProgram, blend:WebGLProgram, lens:WebGLUniformLocation|null, shift:WebGLUniformLocation|null;
  let crossFade:WebGLUniformLocation|null, target:WebGLFramebuffer|null=null, texture:WebGLTexture|null=null, depth:WebGLRenderbuffer|null=null;
  let textureWidth=0,textureHeight=0, last=0,elapsed=0, prevSize="",prevProgress=-1;
  const loss=(event:Event)=>{event.preventDefault();if(!disposed)onUnavailable()};
  function shader(type:number, src:string) {
    const g=readonlyGl, s=g.createShader(type);
    if(!s)throw new Error("Seoul allocation failed");
    shaders.push(s);g.shaderSource(s,src);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(s)??"Seoul shader failed");
    return s;
  }
  function link(vertex:string,fragment:string) {
    const g=readonlyGl,p=g.createProgram();
    if(!p)throw new Error("Seoul display program unavailable");
    programs.push(p);
    g.attachShader(p,shader(g.VERTEX_SHADER,"#version 300 es\n"+vertex));
    g.attachShader(p,shader(g.FRAGMENT_SHADER,"#version 300 es\n"+fragment));
    g.linkProgram(p);
    if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p)??"Seoul display link failed");
    return p;
  }
  const vertex=[
    "precision highp float;",
    "layout(location=0) in vec3 p; layout(location=1) in vec4 base;",
    "out vec4 color; out vec3 surface; uniform vec3 lens; uniform vec3 offset;",
    "void main(){",
    " vec3 q=p+offset; float cs=cos(lens.z), sn=sin(lens.z);",
    " float down=q.y*cs-q.z*sn, near=q.y*sn+q.z*cs;",
    " float w=max(.75,1.-near/lens.x*.12*sn);",
    " surface=p; color=base;",
    " gl_Position=vec4(2.*q.x/lens.x,-2.*down/lens.x*lens.y,clamp(-near/lens.x*.35,-.95,.95),w);",
    "}",
  ].join("\n");
  const fragment=[
    "precision highp float; in vec4 color; in vec3 surface; out vec4 drawColor;",
    "void main(){",
    " vec3 cv=cross(dFdx(surface),dFdy(surface));",
    " vec3 n=cv/max(.000001,length(cv));",
    " float face=abs(dot(n,normalize(vec3(-.45,-.56,.72))));",
    " float shadow=mix(.76,1.,smoothstep(.06,.84,face));",
    " drawColor=vec4(color.rgb*shadow,color.a);",
    "}",
  ].join("\n");
  function mesh(asset:ArrayBuffer, wanted:Point) {
    const g=readonlyGl,data=new DataView(asset);
    if(asset.byteLength<32||data.getUint32(0)!==0x44533344||data.getUint32(4,true)!==1)throw new Error("Seoul tile header mismatch");
    const positions=data.getUint32(8,true), count=data.getUint32(12,true);
    const span=data.getFloat32(16,true),x=data.getFloat32(20,true),y=data.getFloat32(24,true),floor=data.getFloat32(28,true);
    if(!positions||!count||count%3!==0||span<=0||!Number.isFinite(span)||!Number.isFinite(floor)||Math.abs(x-wanted[0])>.001||Math.abs(y-wanted[1])>.001||
      asset.byteLength!==32+positions*16+count*4)throw new Error("Seoul launch tile mismatch");
    const vao=g.createVertexArray();if(!vao)throw new Error("Seoul display array unavailable");
    vaos.push(vao);g.bindVertexArray(vao);
    function bind(kind:number,value:ArrayBufferView) {
      const b=g.createBuffer();if(!b)throw new Error("Seoul display buffer unavailable");buffers.push(b);
      g.bindBuffer(kind,b);g.bufferData(kind,value,g.STATIC_DRAW);
    }
    bind(g.ARRAY_BUFFER,new Float32Array(asset,32,positions*3));
    g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0);
    bind(g.ARRAY_BUFFER,new Uint8Array(asset,32+positions*12,positions*4));
    g.enableVertexAttribArray(1);g.vertexAttribPointer(1,4,g.UNSIGNED_BYTE,true,0,0);
    const ids=new Uint32Array(asset,32+positions*16,count);
    if(ids.some(i=>i>=positions))throw new Error("Seoul tile index bounds");
    bind(g.ELEMENT_ARRAY_BUFFER,ids);return {vao,count,span,x,y,floor};
  }
  function frameBuffer(w:number,h:number) {
    const g=readonlyGl;
    if(!target){target=g.createFramebuffer();texture=g.createTexture();depth=g.createRenderbuffer();}
    if(!target||!texture||!depth)throw new Error("Seoul approach buffer unavailable");
    g.bindFramebuffer(g.FRAMEBUFFER,target);
    if(textureWidth!==w||textureHeight!==h) {
      textureWidth=w;textureHeight=h;
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,texture);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0);
      g.bindRenderbuffer(g.RENDERBUFFER,depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,w,h);
      g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth);
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw new Error("Seoul approach buffer incomplete");
    }
  }
  function draw(now:number):boolean {
    if(disposed||!gl||!broad||!close||gl.isContextLost())return false;
    const g=gl,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return false;
    const density=Math.min(window.devicePixelRatio||1,1.5),px=Math.round(w*density),py=Math.round(h*density);
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;}
    // Do not move the camera until the 2D map is transparent. The initial
    // orthographic frame uses exactly the 2D map's 1400-unit width and centre.
    if(ready&&!flying&&canFly()){flying=true;last=now;}
    if(flying) {elapsed+=Math.min(100,Math.max(0,now-last));last=now;}
    const q=flying?(reduced?1:bound(elapsed/1850)):0,e=cubic(q);
    const zoom=start[2]*Math.pow(close.span/start[2],e), focusX=interpolation(start[0],center[0],e),focusY=interpolation(start[1],center[1],e);
    const tilt=.66*cubic(bound(q/.82)),local=cubic(bound((q-.48)/.42));
    const floorLocal=close.floor/metersPerUnit(close.y),heightFocus=floorLocal*e;
    const size=px+"x"+py;
    if(q!==prevProgress||size!==prevSize) {
      const paint=(m:Mesh)=>{
        g.useProgram(program);g.uniform3f(lens,zoom,w/h,tilt);g.uniform3f(shift,m.x-focusX,m.y-focusY,(m===close?floorLocal:0)-heightFocus);
        g.bindVertexArray(m.vao);g.drawElements(g.TRIANGLES,m.count,g.UNSIGNED_INT,0);
      };
      g.viewport(0,0,px,py);g.disable(g.BLEND);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
      g.bindFramebuffer(g.FRAMEBUFFER,null);
      g.clearColor(.886,.906,.855,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
      paint(local>=1?close:broad);
      if(local>0&&local<1) {
        frameBuffer(px,py);
        g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);paint(close);
        g.bindFramebuffer(g.FRAMEBUFFER,null);
        g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
        g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,texture);
        g.useProgram(blend);g.uniform1f(crossFade,local);g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3);g.disable(g.BLEND);
      }
      g.flush();prevProgress=q;prevSize=size;
      canvas.dataset.flightProgress=String(q);canvas.dataset.tilt=String(tilt);
      canvas.dataset.cameraX=String(focusX);canvas.dataset.cameraY=String(focusY);canvas.dataset.cameraSpan=String(zoom);
      canvas.dataset.tileBlend=String(local);
    }
    if(ready&&q<1)frame=requestAnimationFrame(tick);
    else if(ready&&!settled){settled=true;onSettled();}
    return true;
  }
  function tick(now:number){
    try {draw(now);}
    catch(error){if(!disposed){console.warn("Seoul launch:",error);onUnavailable();}}
  }
  function load(a:ArrayBuffer,b:ArrayBuffer){
    if(disposed||fetchAbort.signal.aborted)return;
    gl=canvas.getContext("webgl2",{alpha:false,antialias:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
    if(!gl||gl.isContextLost())throw new Error("WebGL2 context unavailable");
    readonlyGl=gl;canvas.addEventListener("webglcontextlost",loss);
    program=link(vertex,fragment);lens=gl.getUniformLocation(program,"lens");shift=gl.getUniformLocation(program,"offset");
    blend=link("out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}",
      "precision highp float; in vec2 uv; uniform sampler2D image0; uniform float amount; out vec4 color;void main(){vec4 c=texture(image0,uv);color=vec4(c.rgb,c.a*amount);}");
    gl.useProgram(blend);gl.uniform1i(gl.getUniformLocation(blend,"image0"),0);crossFade=gl.getUniformLocation(blend,"amount");
    broad=mesh(a,[start[0],start[1]]);close=mesh(b,center);
    if(broad.span!==start[2]||!draw(performance.now())||gl.getError()!==gl.NO_ERROR)throw new Error("Seoul first frame failed");
    canvas.dataset.firstRender="true";canvas.dataset.triangles=String(close.count/3);
    canvas.dataset.overviewTriangles=String(broad.count/3);canvas.dataset.source=LAUNCH_SOURCE;
    clearTimeout(timeout);ready=true;onReady();
    observer=new ResizeObserver(()=>{cancelAnimationFrame(frame);tick(performance.now());});observer.observe(canvas);
    frame=requestAnimationFrame(tick);
  }
  timeout=window.setTimeout(()=>{fetchAbort.abort();if(!disposed)onUnavailable();},18000);
  const get=async(path:string)=>{
    const response=await fetch(ASSETS+"/"+path+".dlsm.gz",{signal:fetchAbort.signal});
    if(!response.ok)throw new Error("Seoul tile unavailable");
    const bytes=await response.arrayBuffer();
    const signature=new Uint8Array(bytes,0,Math.min(4,bytes.byteLength));
    if(signature[0]===0x44&&signature[1]===0x53&&signature[2]===0x33&&signature[3]===0x44)return bytes;
    if(signature[0]!==0x1f||signature[1]!==0x8b||typeof DecompressionStream!=="function"){
      throw new Error("Seoul tile decompression unavailable");
    }
    // Some hosts return a gzip file directly, others already apply Content-Encoding.
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    let size=0;const parts:Uint8Array[]=[];
    try {
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.byteLength;
        if(size>5*1024**2||fetchAbort.signal.aborted){
          await reader.cancel();throw new Error("Seoul tile size or load aborted");
        }
        parts.push(value);
      }
      const result=new Uint8Array(size);let cursor=0;
      for(const part of parts){result.set(part,cursor);cursor+=part.byteLength;}
      return result.buffer;
    } finally {reader.releaseLock();}
  };
  Promise.all([get("overview"),get(encodeURIComponent(site))]).then(([a,b])=>load(a,b))
    .catch(error=>{if(!disposed&&!fetchAbort.signal.aborted){clearTimeout(timeout);console.warn("Seoul launch:",error);onUnavailable();}});
  return ()=>{
    disposed=true;fetchAbort.abort();clearTimeout(timeout);cancelAnimationFrame(frame);observer?.disconnect();
    canvas.removeEventListener("webglcontextlost",loss);
    const g=gl;if(!g)return;
    for(const b of buffers)g.deleteBuffer(b);for(const s of shaders)g.deleteShader(s);
    for(const p of programs)g.deleteProgram(p);for(const v of vaos)g.deleteVertexArray(v);
    if(texture)g.deleteTexture(texture);if(depth)g.deleteRenderbuffer(depth);if(target)g.deleteFramebuffer(target);
    g.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
