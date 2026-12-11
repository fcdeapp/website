import * as T from './three.module.min.js';
class ApartmentViewer extends HTMLElement {
 static get observedAttributes(){return ['data-time','data-zoom','data-overview','data-environment'];}
 connectedCallback(){this.dead=false;this.abort=new AbortController();this.start().catch(()=>{if(!this.dead)this.dispatchEvent(new CustomEvent('replay-error',{bubbles:true}));});}
 async start(){const response=await fetch(this.getAttribute('data-src'),{signal:this.abort.signal});if(!response.ok)throw Error('Replay unavailable');const data=await response.json();
 if (data.posesFile) {
  const url = new URL(data.posesFile, response.url);
  if (url.origin !== location.origin) throw Error('Invalid replay origin');
  const poseResponse = await fetch(url, { signal: this.abort.signal });
  if (!poseResponse.ok) throw Error('Pose data unavailable');
  let buffer = await poseResponse.arrayBuffer();
  const header = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (url.pathname.endsWith('.gz') && header[0] === 0x1f && header[1] === 0x8b) {
   const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'), { signal: this.abort.signal });
   buffer = await new Response(stream).arrayBuffer();
  }
  const count = data.poseCount;
  if (!Number.isInteger(count) || count < 1 || buffer.byteLength !== data.frames.length * count * 7 * 4) throw Error('Invalid pose data');
  const values = new Float32Array(buffer);
  if (!values.every(Number.isFinite)) throw Error('Invalid pose coordinates');
  data.frames.forEach((frame, j) => {
   frame.poses = Array.from({ length: count }, (_, i) => values.subarray((j * count + i) * 7, (j * count + i + 1) * 7));
  });
 }
 if(this.dead)return;this.data=data;
 this.scene=new T.Scene();this.scene.background=new T.Color('#f7f8f9');this.camera=new T.PerspectiveCamera(42,1,.02,180);this.camera.up.set(0,0,1);
 this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.2;this.appendChild(this.renderer.domElement);
 this.scene.add(new T.HemisphereLight(0xffffff,0x78818b,3));const key=new T.DirectionalLight(0xffffff,3);key.position.set(3,-5,12);this.scene.add(key);
 this.materials=new Map();this.geometries=[];this.moving=[];this.environment=[];
 for(const g of data.geoms){let geo;if(g.type===0)geo=new T.PlaneGeometry(g.size[0]*2,g.size[1]*2);else if(g.type===6)geo=new T.BoxGeometry(...g.size.map(x=>x*2));else if(g.type===5){geo=new T.CylinderGeometry(g.size[0],g.size[0],g.size[1]*2,16);geo.rotateX(Math.PI/2);}else if(g.type===3){geo=new T.CapsuleGeometry(g.size[0],g.size[1]*2,4,12);geo.rotateX(Math.PI/2);}else if(g.type===2)geo=new T.SphereGeometry(g.size[0],12,8);else if(g.type===7){geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.vertices,3));geo.setIndex(g.faces);geo.computeVertexNormals();}else throw Error('Unsupported geometry');this.geometries.push(geo);
 const color=(data.version==='1.0.4'||data.posesFile)?(g.payload?'#b8a58c':g.moving?'#697c88':'#d3d8da'):g.moving?(g.name==='cargo'?'#9caeb4':g.name.includes('tire')?'#353c40':'#747f84'):'#d3d8da';const matkey=color+g.moving;if(!this.materials.has(matkey))this.materials.set(matkey,new T.MeshStandardMaterial({color,roughness:.8,metalness:0,transparent:!g.moving,opacity:g.moving?1:(data.posesFile?.08:.4),depthWrite:g.moving,side:T.DoubleSide}));const mesh=new T.Mesh(geo,this.materials.get(matkey));this.apply(mesh,g.pose);this.scene.add(mesh);if(g.moving)this.moving.push(mesh);else this.environment.push(mesh);}
 this.target=new T.Vector3();this.theta=-.9;this.phi=1.05;this.radius=7;this.setTime();
 this.resize=new ResizeObserver(()=>this.draw());this.resize.observe(this);const canvas=this.renderer.domElement;canvas.style.touchAction='pan-y';let drag=null;
 this.down=e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};this.move=e=>{if(!drag)return;this.theta-=(e.clientX-drag.x)*.008;this.phi=Math.max(.15,Math.min(1.5,this.phi+(e.clientY-drag.y)*.008));drag={x:e.clientX,y:e.clientY};this.draw()};this.up=()=>drag=null;this.wheel=e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();this.radius=Math.max(2,Math.min(25,this.radius*Math.exp(e.deltaY*.002)));this.draw()};this.lost=e=>{e.preventDefault();this.dispatchEvent(new CustomEvent('replay-error',{bubbles:true}));};
 canvas.addEventListener('pointerdown',this.down);canvas.addEventListener('pointermove',this.move);canvas.addEventListener('pointerup',this.up);canvas.addEventListener('pointercancel',this.up);canvas.addEventListener('wheel',this.wheel,{passive:false});canvas.addEventListener('webglcontextlost',this.lost);this.draw();this.dispatchEvent(new CustomEvent('replay-ready',{bubbles:true}));
 }
 apply(mesh,p){mesh.position.set(...p.slice(0,3));mesh.quaternion.set(p[4],p[5],p[6],p[3]);}
 attributeChangedCallback(){if(this.data)this.setTime();}
 setTime(){const t=Number(this.getAttribute('data-time')||0),frames=this.data.frames;let lo=0,hi=frames.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].t<=t)lo=mid;else hi=mid-1;}const a=frames[lo],b=frames[Math.min(lo+1,frames.length-1)],f=b.t>a.t?Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t))):0;
 cancelAnimationFrame(this.animation);const starts=this.moving.map(mesh=>({p:mesh.position.clone(),q:mesh.quaternion.clone()}));const goals=a.poses.map((p,i)=>{const q=b.poses[i];return {p:new T.Vector3(...p.slice(0,3)).lerp(new T.Vector3(...q.slice(0,3)),f),q:new T.Quaternion(p[4],p[5],p[6],p[3]).slerp(new T.Quaternion(q[4],q[5],q[6],q[3]),f)}});const duration=this.initialized&&!matchMedia('(prefers-reduced-motion: reduce)').matches?180:0;this.initialized=true;const start=performance.now();const update=now=>{if(this.dead)return;const v=duration?Math.min(1,(now-start)/duration):1;this.moving.forEach((mesh,i)=>{mesh.position.lerpVectors(starts[i].p,goals[i].p,v);mesh.quaternion.copy(starts[i].q).slerp(goals[i].q,v)});const cargo=this.moving[this.data.targetIndex??(this.moving.length-1)];if(cargo)this.target.copy(cargo.position);this.draw();if(v<1)this.animation=requestAnimationFrame(update)};update(start);}
 draw(){if(!this.renderer||this.dead)return;this.environment?.forEach(mesh=>mesh.visible=this.getAttribute('data-environment')!=='false');const w=this.clientWidth,h=this.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();let r=this.radius/Number(this.getAttribute('data-zoom')||1);let target=this.target;if(this.getAttribute('data-overview')==='true'&&this.data.bounds?.length===6){const b=this.data.bounds;target=new T.Vector3((b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2);r=Math.max(b[3]-b[0],b[4]-b[1],b[5]-b[2])*1.7/Number(this.getAttribute('data-zoom')||1);}this.camera.position.set(target.x+r*Math.sin(this.phi)*Math.cos(this.theta),target.y+r*Math.sin(this.phi)*Math.sin(this.theta),target.z+r*Math.cos(this.phi));this.camera.lookAt(target);this.renderer.render(this.scene,this.camera);}
 disconnectedCallback(){this.dead=true;cancelAnimationFrame(this.animation);this.abort?.abort();this.resize?.disconnect();const c=this.renderer?.domElement;if(c){c.removeEventListener('pointerdown',this.down);c.removeEventListener('pointermove',this.move);c.removeEventListener('pointerup',this.up);c.removeEventListener('pointercancel',this.up);c.removeEventListener('wheel',this.wheel);c.removeEventListener('webglcontextlost',this.lost);}this.geometries?.forEach(g=>g.dispose());this.materials?.forEach(m=>m.dispose());this.renderer?.dispose();this.renderer?.forceContextLoss();this.replaceChildren();}
}
if(!customElements.get('apartment-viewer'))customElements.define('apartment-viewer',ApartmentViewer);
