import * as T from './three.module.min.js';

const base = '/modular-robot/electronics/v121/';
// Linear colours from the Blender review material library.
const palette = [[.032,.107,.165],[.87,.197,.041],[.39,.49,.58],[.05,.064,.083],
  [.019,.07,.132],[.04,.58,.73],[.024,.23,.10],[.81,.82,.70]];

async function asset(file,signal) {
  const response = await fetch(base+file,{signal});
  if (!response.ok) throw new Error('Missing enclosure asset');
  return file.endsWith('.json') ? response.json() : response.arrayBuffer();
}

export function housing(data,service=false) {
  let offset = 0;
  const group = new T.Group();
  const material = new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.14,side:T.DoubleSide});
  for (const name of ['shell','lid','pcb']) {
    const [count,indices] = new Uint32Array(data,offset,2);
    const vertices = new Float32Array(data,offset+8,count*4);
    offset += 8+count*16;
    const faces = new Uint16Array(data,offset,indices);
    offset += (indices+indices%2)*2;
    if (!service && name==='pcb') continue;
    const positions = new Float32Array(3*count), colors = new Float32Array(3*count);
    for (let i=0;i<count;i++) {
      positions.set(vertices.subarray(i*4,i*4+3),i*3);
      colors.set(palette[vertices[i*4+3]],i*3);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometry.setIndex(new T.BufferAttribute(faces,1));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry,material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (offset!==data.byteLength) throw new Error('Unexpected enclosure data');
  return group;
}

export async function loadHousings(signal) {
  const [mounts,pod,column] = await Promise.all(['mounts.json','pod.bin','column.bin'].map(file=>asset(file,signal)));
  const templates = {pod:housing(pod),column:housing(column)};
  return (index,center)=>{
    const kind = mounts[index];
    if (!kind) return null;
    const group = templates[kind].clone();
    group.position.fromArray(center);
    if (kind==='column') {
      // Blender maps local Y along the mast and local Z to the outboard face.
      const sign = Math.sign(center[0]);
      group.setRotationFromMatrix(new T.Matrix4().set(0,0,sign,0, sign,0,0,0, 0,1,0,0, 0,0,0,1));
    }
    return group;
  };
}

// The inspection view uses the same reference frame as the transport shells.
// No drive or lift components are added to the packaging review.
if (typeof customElements!=='undefined' && !customElements.get('housing-viewer')) {
  customElements.define('housing-viewer',class extends HTMLElement {
    static observedAttributes = ['data-open','data-zoom'];
    connectedCallback() {
      this.abort = new AbortController();
      const {signal} = this.abort;
      this.setup(signal).catch(error=>{
        if (error.name!=='AbortError' && !signal.aborted) this.dispatchEvent(new Event('housing-error',{bubbles:true}));
      });
    }
    async setup(signal) {
      const column = this.dataset.kind==='column';
      const data = await asset(column?'column.bin':'pod.bin',signal);
      if (signal.aborted) return;
      const scene = new T.Scene();
      scene.background = new T.Color('#e9efef');
      const rig = this.rig = housing(data,true);
      if (column) rig.rotation.z = -Math.PI/2;
      scene.add(rig,new T.HemisphereLight('#fffefa','#dae4ec',1.95));
      const light = new T.DirectionalLight('#fff8e6',2.6);
      light.position.set(.4,-.6,1);
      scene.add(light);
      const camera = new T.OrthographicCamera(-1,1,1,-1,.01,6);
      camera.up.set(0,0,1);
      const renderer = this.renderer = new T.WebGLRenderer({antialias:true});
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
      const canvas = renderer.domElement;
      this.append(canvas);
      let azimuth=-1.35, elevation=1.46, drag;
      const target = new T.Vector3();
      this.draw = ()=>{
        const width=this.clientWidth, height=this.clientHeight;
        if (!width || !height) return;
        const open = this.dataset.open==='true';
        rig.getObjectByName('lid').visible = !open;
        target.set(open ? (column ? .415 : .099) : 0,0,0);
        const span = (open ? (column ? .132 : .29) : (column ? 1.18 : .46))/Number(this.dataset.zoom);
        camera.right = span/2*Math.max(1,width/height*.7);
        camera.left = -camera.right;
        camera.top = camera.right*height/width;
        camera.bottom = -camera.top;
        camera.position.set(Math.cos(azimuth)*Math.cos(elevation),Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation)).add(target);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        if (this.width!==width || this.height!==height) {
          this.width=width;this.height=height;
          renderer.setSize(width,height,false);
        }
        renderer.render(scene,camera);
      };
      canvas.addEventListener('pointerdown',e=>{
        drag=[e.clientX,e.clientY];
        canvas.setPointerCapture(e.pointerId);
      },{signal});
      canvas.addEventListener('pointermove',e=>{
        if (!drag) return;
        azimuth-=(e.clientX-drag[0])*.009;
        elevation=T.MathUtils.clamp(elevation+(e.clientY-drag[1])*.009,-1.54,1.54);
        drag=[e.clientX,e.clientY];
        this.draw();
      },{signal});
      canvas.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
      canvas.addEventListener('webglcontextlost',()=>this.dispatchEvent(new Event('housing-error',{bubbles:true})),{signal});
      this.observer = new ResizeObserver(this.draw);
      this.observer.observe(this);
      this.draw();
    }
    attributeChangedCallback() { this.draw?.(); }
    disconnectedCallback() {
      this.abort.abort();
      this.observer?.disconnect();
      this.draw = null;
      this.rig?.children.forEach(part=>part.geometry.dispose());
      this.rig?.children[0].material.dispose();
      this.renderer?.dispose();
      this.renderer?.forceContextLoss();
      this.replaceChildren();
    }
  });
}
