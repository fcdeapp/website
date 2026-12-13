import * as T from './three.module.min.js';

const base = '/modular-robot/electronics/';
// Linear colours from the Blender review material library.
const palette = [[.032,.107,.165],[.87,.197,.041],[.39,.49,.58],[.05,.064,.083],
  [.019,.07,.132],[.04,.58,.73],[.024,.23,.10],[.81,.82,.70]];

async function asset(file,signal,version='v122') {
  const response = await fetch(base+version+'/'+file,{signal});
  if (!response.ok) throw new Error('Missing enclosure asset');
  return file.endsWith('.json') ? response.json() : response.arrayBuffer();
}

export function housing(data,service=false) {
  let offset = 0;
  const group = new T.Group();
  const material = new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.14,side:T.DoubleSide});
  // Three common layers followed by one optional batch per connector, in
  // the same order as the lead exit table for this enclosure.
  for (let layer=0;layer<3 || offset<data.byteLength;layer++) {
    const name = ['shell','lid','pcb'][layer] ?? 'exit-'+(layer-3);
    const [count,indices] = new Uint32Array(data,offset,2);
    const vertices = new Float32Array(data,offset+8,count*4);
    offset += 8+count*16;
    const faces = new Uint16Array(data,offset,indices);
    offset += (indices+indices%2)*2;
    if (!service && layer>=2) continue;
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

export async function loadHousings(signal,version='v122') {
  const [mounts,pod,column] = await Promise.all(['mounts.json','pod.bin','column.bin'].map(file=>asset(file,signal,version)));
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

// Blender scenes 01 and 02. Dimensions in the source script are millimetres.
export function assembledPods(data,optics,fleet,driveWheel) {
  const group = new T.Group(), pads=[], necks=[];
  const shell=housing(data);
  const metal=new T.MeshStandardMaterial({color:0x9baebc,metalness:.35,roughness:.54});
  const dark=new T.MeshStandardMaterial({color:0x27343c});
  const orange=new T.MeshStandardMaterial({color:0xe06427});
  const axes=new T.Group();
  group.add(axes);
  const units=fleet ? [0,1,2,3] : [2];
  for (const id of units) {
    const pod=shell.clone();
    if (fleet) pod.position.set(id<2?-.48:.48,id%2?.28:-.28,0);
    group.add(pod);
    const add=(parent,geo,mat,x,y,z)=>{
      const mesh=new T.Mesh(geo,mat);
      mesh.position.set(x,y,z);
      parent.add(mesh);
      return mesh;
    };
    const cylinder=(diameter,height)=>new T.CylinderGeometry(diameter/2000,diameter/2000,height/1000,48);
    for(const sign of [-1,1]) {
      if (driveWheel) {
        const wheel=driveWheel.clone();
        wheel.position.y=sign*.115;
        wheel.rotation.x=-sign*Math.PI/2;
        wheel.name='drive-'+sign;
        pod.add(wheel);
      } else {
      add(pod,cylinder(100,23),dark,0,sign*.105,0);
      for (const [d,h,mat] of [[67,1.2,dark],[42,1.45,metal],[17,1.7,orange]]) {
        add(pod,cylinder(d,h/4),mat,0,sign*(116.5+h/8-d*.0004)/1000,0);
      }
      }
      add(pod,new T.SphereGeometry(.018,24,16),dark,sign*.138,0,-.032);
    }
    const pad=new T.Group();
    pod.add(pad);
    pads.push(pad);
    add(pod,cylinder(116,8).rotateX(Math.PI/2),dark,0,0,.034);
    necks.push(add(pod,cylinder(78,2).rotateX(Math.PI/2),metal,0,0,.039));
    add(pad,cylinder(97,10).rotateX(Math.PI/2),orange,0,0,.045);
    add(pad,cylinder(126,2).rotateX(Math.PI/2),metal,0,0,.051);
    add(pad,new T.BoxGeometry(.230,.156,.008),metal,0,0,.056);
    add(pad,new T.BoxGeometry(.230,.156,.004),dark,0,0,.062);
    for (const [unit,slot,,x,y,z,dx,dy,dz] of optics) {
      if (unit!=='P'+id) continue;
      const axis=new T.ArrowHelper(new T.Vector3(+dx,+dy,+dz).normalize(),
        new T.Vector3(x/1000,y/1000,z/1000).add(pod.position),fleet?.1:.094,
        [0x007782,0xac440e,0xac440e,0x4257ba][+slot],.020,.012);
      axis.name=unit+'-'+slot;
      axes.add(axis);
    }
  }
  return {group,axes,pads,necks,setFrame(frame) {
    const u=T.MathUtils.clamp((frame-1)/40,0,1);
    for (const pad of pads) pad.position.z=.02*u;
    for (const neck of necks) {neck.position.z=.039+.010*u;neck.scale.z=1+10*u;}
  }};
}

if (typeof customElements!=='undefined' && !customElements.get('housing-viewer')) {
  customElements.define('housing-viewer',class extends HTMLElement {
    static observedAttributes = ['data-open','data-zoom','data-route','data-frame','data-axes'];
    connectedCallback() {
      this.abort = new AbortController();
      const {signal} = this.abort;
      this.setup(signal).catch(error=>{
        if (error.name!=='AbortError' && !signal.aborted) this.dispatchEvent(new Event('housing-error',{bubbles:true}));
      });
    }
    async setup(signal) {
      const column = this.dataset.kind==='column';
      const fleet = this.dataset.kind==='fleet';
      const assembly = fleet || this.dataset.kind==='assembly';
      const [data,wiring] = await Promise.all([asset(column?'column.bin':'pod.bin',signal),
        assembly ? asset('wiring.json',signal) : null]);
      if (signal.aborted) return;
      const scene = new T.Scene();
      scene.background = new T.Color('#e9efef');
      const motion = assembly ? assembledPods(data,wiring.optics,fleet) : null;
      const rig = this.rig = motion?.group ?? housing(data,true);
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
      let azimuth=assembly?-.98:-1.35, elevation=assembly?.65:1.46, drag;
      const target = new T.Vector3();
      this.draw = ()=>{
        const width=this.clientWidth, height=this.clientHeight;
        if (!width || !height) return;
        const open = !assembly && this.dataset.open==='true';
        if (motion) {
          motion.setFrame(Number(this.dataset.frame));
          motion.axes.visible=this.dataset.axes==='true';
        } else {
          rig.getObjectByName('lid').visible = !open;
          rig.children.forEach((part,i)=>{
            if (i>=3) part.visible=open && (this.dataset.route==='all' || this.dataset.route===String(i-3));
          });
        }
        target.set(open ? (column ? .415 : .099) : 0,0,0);
        const size = fleet ? 1.96 : assembly ? .61 : open ? (column ? .132 : .29) : (column ? 1.18 : .46);
        const span = size/Number(this.dataset.zoom);
        camera.right = span/2*Math.max(1,width/height*.7);
        camera.left = -camera.right;
        camera.top = camera.right*height/width;
        camera.bottom = -camera.top;
        camera.position.set(Math.cos(azimuth)*Math.cos(elevation),Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation)).multiplyScalar(2).add(target);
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
      const resources=new Set();
      this.rig?.traverse(part=>{
        if (part.geometry) resources.add(part.geometry);
        if (part.material) resources.add(part.material);
      });
      resources.forEach(item=>item.dispose());
      this.renderer?.dispose();
      this.renderer?.forceContextLoss();
      this.replaceChildren();
    }
  });
}
