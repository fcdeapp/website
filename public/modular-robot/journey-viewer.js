import * as T from './three.module.min.js';
import {loadAsset,journeyReader} from './scene-input-v1225.js';

// Failed module URLs can stay in the browser's module map after a network reset.
const failures=new Map();
function loadScene(path,signal){
  return loadAsset(async()=>{
    const count=failures.get(path)||0;
    const url=new URL(path,import.meta.url);
    if(count)url.searchParams.set('retry',String(count));
    try{return await import(url.href)}
    catch(error){failures.set(path,count+1);throw error}
  },signal);
}
import {apartmentSurfaces,batches,illuminate,loadSurfaces,roomMaterial} from './surfaces.js';
import {bounds, cargoSize, envelope, planJourney, poseAt, rail, post} from './journey-motion.js';

const base = '/modular-robot/journey/';
const smooth = t => t * t * (3 - 2 * t);
const read = async (path, signal, binary = false) => {
  const response = await fetch(base + path, {signal});
  if (!response.ok) throw Object.assign(new Error('Journey data unavailable'),{status:response.status});
  return binary ? response.arrayBuffer() : response.json();
};

const clamp = T.MathUtils.clamp;

class JourneyViewer extends HTMLElement {
  static observedAttributes = ['data-time', 'data-view', 'data-zoom'];

  connectedCallback() {
    this.abort = new AbortController();
    this.load(this.abort.signal).catch(error => {
      if (error.name !== 'AbortError'&&!this.abort?.signal.aborted) this.fail();
    });
  }

  fail() {
    this.dispatchEvent(new Event('journey-error', {bubbles:true}));
  }

  async load(signal) {
    const {item, site, door, mode, direction, inbound} = this.dataset;
    if (['replay','through','move','product','shipment','record'].includes(mode)) {
      const prepare=async()=>{
        if(mode==='record'){
          const {prepareRecord}=await loadScene('./move-v1230.js?v=1230surface2',signal);
          return prepareRecord(read,signal,this.dataset);
        }
        if(mode==='shipment'){
          const {prepareShipment}=await loadScene('./cargo-v1225.js?v=1230final',signal);
          return prepareShipment(read,signal,this.dataset);
        }
        if (mode==='move') {
          const {prepareMove} = await loadScene('./move-v123.js?v=1230final',signal);
          const seedRaw=this.dataset.obstacleSeed;
          const obstacleSeed=seedRaw&&seedRaw!=='fixed'&&Number.isFinite(Number(seedRaw))?Number(seedRaw):null;
          const routeArg=this.dataset.metres
            ?{metres:Number(this.dataset.metres),alignment:Number(this.dataset.alignment),heightConflict:this.dataset.heightConflict==='true',
              referenceCorridor:this.dataset.referenceCorridor==='true',obstacleSeed}
            :obstacleSeed!==null?{obstacleSeed}:null;
          return prepareMove(journeyReader(read,signal),signal,site,this.dataset.destination,this.dataset.truck,this.dataset.ladder,routeArg);
        }
        if (mode==='product') {
          const {prepareProduct} = await import('./catalog-v123.js?v=1226');
          return prepareProduct(read,signal,this.dataset);
        }
        const {prepareTransport} = await import('./journey-v121.js');
        return prepareTransport(read,signal,site,mode==='through',this.dataset.release);
      };
      const [scene]=await Promise.all([prepare(),loadSurfaces()]);
      if (signal.aborted) return;
      this.setup();
      this.azimuth = 0;
      this.elevation = .66;
      this.transport = scene(this);
      this.observe(signal);
      this.draw();
      this.dispatchEvent(new CustomEvent('journey-ready',{bubbles:true,detail:this.transport.info}));
      return;
    }
    const road = mode === 'road';
    const [mesh, location] = await Promise.all([
      read('furniture-' + item + '.bin',signal,true),
      road ? null : read(site+'.json',signal),
    ]);
    if (signal.aborted) return;
    const dimensions = JSON.parse(this.dataset.dimensions);
    const size = cargoSize(dimensions);
    const trials = location?.trials[door][item];
    const rows = location ? location.walls.concat(location.doors[door]) : [];
    const boxes = rows.map(bounds);
    this.plan = road ? {size, duration:7, status:'road'} :
      planJourney(location,boxes,{mesh_size_m:dimensions},site,mode,inbound==='true',trials[direction]);
    this.location = location;
    this.azimuth = road ? -.98 : this.plan.doorAxis ? 1.14 : -.43;
    this.elevation = .66;
    this.setup();
    const [vertices,indices] = new Uint32Array(mesh,0,2);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(mesh,8,vertices*3),3));
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(mesh,8+vertices*12,indices),1));
    geometry.translate(0,0,-size.height/2);
    geometry.rotateZ(size.offset);
    geometry.computeVertexNormals();
    this.cargo = new T.Mesh(geometry,this.material('#1b7167'));
    this.cargo.castShadow = this.cargo.receiveShadow = true;
    this.loadGroup = new T.Group();
    this.loadGroup.add(this.cargo);
    this.scene.add(this.loadGroup);
    if (road) this.buildRoad(size);
    else {
      this.buildRoom(rows,boxes);
      if (!this.plan.survey) this.buildCarrier();
    }
    this.observe(signal);
    const {status,obstruction,duration} = this.plan;
    this.dispatchEvent(new CustomEvent('journey-ready',{bubbles:true,detail:{duration,status,obstruction,trials}}));
    this.draw();
  }

  buildRoom(rows,boxes,parent=this.scene) {
    const {points,obstruction} = this.plan;
    const [startX,startY] = this.plan.origin ?? this.location.route[0];
    const path = points.length ? points : [{x:startX,y:startY}];
    const x = path.map(p=>p.x), y = path.map(p=>p.y);
    const minX = Math.min(...x), maxX = Math.max(...x), minY = Math.min(...y), maxY = Math.max(...y);
    this.overview = {x:(minX+maxX)/2,y:(minY+maxY)/2,width:maxX-minX+4.5,height:maxY-minY+4.5};

    // Keep the physical wall and lintel heights. Only cut the camera-facing
    // foreground above the skirting board. Collision uses the complete scene.
    this.cut ??= new T.Plane();
    this.skirting ??= new T.Plane(new T.Vector3(0,0,-1),.21);
    this.foreground ??= new T.Plane();
    this.aboveSkirting ??= new T.Plane(new T.Vector3(0,0,1),-.21);
    if(this.location.surfaces) {
      const parts=[];
      rows.forEach((row,i)=>{
        const [id,,half]=row,b=boxes[i];
        if(b.z1<-.012||b.z0>2.65||b.x0>maxX+6||b.x1<minX-6||b.y0>maxY+6||b.y1<minY-6)return;
        if(b.z0>2.18&&(half[2]<.09||Math.min(half[0],half[1])>.24||id.startsWith("C42_"))
          && !/(^|:)D4[124]_/.test(id)&&id!==obstruction)return;
        parts.push({row,floor:b.z1<=.002});
      });
      const {floors,finishes}=this.location.surfaces;
      for(const row of floors)parts.push({row,floor:true});
      const {windows}=finishes;
      if(windows.rows.length)apartmentSurfaces(parent,windows.rows.map(row=>({row})),{...windows,finishes},this.cut);
      apartmentSurfaces(parent,parts,this.location.surfaces,this.cut);
      return {};
    }
    const building = new T.MeshStandardMaterial({roughness:.83,side:T.DoubleSide});
    building.clippingPlanes = [this.cut,this.skirting];
    building.clipIntersection = true;
    const structure = new T.InstancedMesh(this.box,building,rows.length);
    // Keep the door leaf legible even when it stands between the camera and
    // the load. Only the portion removed by the foreground cut is translucent.
    const doorSkin = new T.MeshBasicMaterial({
      color:'#ad692e', transparent:true, opacity:.28, side:T.DoubleSide, depthWrite:false,
      clippingPlanes:[this.foreground,this.aboveSkirting],
    });
    const leaves = new T.InstancedMesh(this.box,doorSkin,rows.filter(([id])=>id.includes('_skin_in')).length);
    leaves.count = 0;
    this.openings = [];
    const finishes=[];
    const matrix = new T.Matrix4();
    let n = 0;
    rows.forEach(([id,[x,y,z],[w,d,h],a],index)=>{
      const b = boxes[index];
      if (b.z1<-.012 || b.z0>2.65 || b.x0>maxX+6 || b.x1<minX-6 || b.y0>maxY+6 || b.y1<minY-6) return;
      const door = /(^|:)D4[124]_/.test(id);
      if (door && id.includes('_header_') && id.endsWith('_000')) this.openings.push(b);
      const ceiling = b.z0>2.18 && (h<.09 || Math.min(w,d)>.24);
      if (ceiling && !door && id!==obstruction) return;
      const floor = b.z1<=1e-7;
      const trim = b.z1<.14 || b.z0>1.96;
      let color = trim ? '#91a39f' : '#c4ceca';
      if (floor) color = id.startsWith('C41') ? '#e2d6c1' : '#d8d9d1';
      if (door) color = /jamb|header|stop/.test(id) ? '#715541' : '#cd945b';
      if (id===obstruction) color = '#de562d';
      matrix.set(
        a[0]*2*w,a[1]*2*d,a[2]*2*h,x,
        a[3]*2*w,a[4]*2*d,a[5]*2*h,y,
        a[6]*2*w,a[7]*2*d,a[8]*2*h,z,
        0,0,0,1,
      );
      finishes.push(roomMaterial(id,b,obstruction));
      structure.setMatrixAt(n,matrix);
      structure.setColorAt(n++,new T.Color(color));
      if (door && id.includes('_skin_in')) leaves.setMatrixAt(leaves.count++,matrix);
      if (id===obstruction) {
        const outline = new T.Box3Helper(new T.Box3(new T.Vector3(b.x0,b.y0,b.z0),new T.Vector3(b.x1,b.y1,b.z1)).expandByScalar(.012),0xc43e16);
        outline.material.depthTest = false;
        outline.renderOrder = 3;
        parent.add(outline);
      }
    });
    structure.count = n;
    structure.receiveShadow = true;
    if (['move','replay'].includes(this.dataset.mode)) {
      batches(parent,structure,finishes);
      building.dispose();
    } else parent.add(structure);
    parent.add(leaves);
    this.leaves = leaves;
    if (parent!==this.scene || points.length<2) return {structure,leaves};
    const line = new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(p.x,p.y,.009)));
    const guide = new T.Line(line,new T.LineDashedMaterial({color:0x155c54,dashSize:.11,gapSize:.075}));
    guide.computeLineDistances();
    this.scene.add(guide);
    const end = points.at(-1);
    const marker = new T.Mesh(new T.RingGeometry(.1,.15,40),new T.MeshBasicMaterial({
      color: this.plan.status==='clear' ? 0x247c68 : 0xdb5426,
    }));
    marker.position.set(end.x,end.y,.011);
    this.scene.add(marker);
  }

  buildCarrier() {
    const {length,span,height} = this.plan.size;
    // The cradle is rigid in the load frame. Its bottom rails support the
    // feet while level and the side rail bears on the cross bars at 90°.
    this.cradle = new T.Group();
    this.loadGroup.add(this.cradle);
    this.cradle.add(this.cargo);
    this.cargo.position.z = rail/2;
    for (const side of [-1,1]) {
      this.block(this.cradle,[length,.075,rail],[0,side*(span/2-.0375),-height/2],'#495d65');
      this.block(this.cradle,[length,rail,.06],[0,side*(span+rail)/2,-(height+rail)/2+.03],'#ac7027');
      this.block(this.cradle,[.065,span-.15,rail],[side*(length/2-.0325),0,-height/2],'#495d65');
    }
    this.beams = [-1,1].map(sign=>{
      const beam = this.block(this.loadGroup,[.19,1,.02],[0,0,0],'#db9942');
      const support = this.block(this.loadGroup,[.06,post,1],[0,0,0],'#647780');
      this.block(this.cradle,[.06,span-.15,rail],[sign*length*.3,0,-height/2],'#495d65');
      const pods = [-1,1].map(side=>{
        const body = new T.Group();
        this.block(body,[.32,.184,.066],[0,0,.063],'#20475a');
        const pad = this.block(body,[.23,.156,.018],[0,0,0],'#b87a31');
        const stem = this.block(body,[.12,.125,.04],[0,0,.09],'#5b7075');
        for (const y of [-.099,.099]) for (const x of [-.102,.102]) {
          const wheel = new T.Mesh(new T.CylinderGeometry(.041,.041,.036,20),this.material('#213339'));
          wheel.position.set(x,y,.041);
          body.add(wheel);
        }
        this.loadGroup.add(body);
        return {body,pad,stem,side};
      });
      return {beam,pods,sign,support};
    });
  }

  buildRoad({length,span}) {
    const bed = Math.max(2.65,length+.28);
    const width = Math.max(1.65,span+.18);
    this.road = new T.Group();
    this.truck = new T.Group();
    this.block(this.road,[24,3,.1],[0,0,-.05],'#aeb5b6');
    for (let x=-11;x<=11;x++) this.block(this.road,[.45,.04,.01],[x,-1.17,0],'#faf9ef');
    for (const side of [-1,1]) {
      for (let x=-10;x<=10;x+=2) {
        const height = .35 + ((x+10)%6)*.15;
        this.block(this.road,[1.2,.92,height],[x,side*2.2,height/2],'#dce2df');
      }
    }
    this.block(this.truck,[bed,width,.14],[0,0,.35],'#4e6267');
    this.block(this.truck,[.8,width,1.15],[bed/2+.4,0,.87],'#557b7c');
    this.block(this.truck,[.58,width+.01,.35],[bed/2+.42,0,1.18],'#283d49');
    for (const x of [-bed*.31,bed/2+.3]) for (const y of [-width*.43,width*.43]) {
      const wheel = new T.Mesh(new T.CylinderGeometry(.22,.22,.22,24),this.material('#323b3f'));
      wheel.position.set(x,y,.22);
      this.truck.add(wheel);
    }
    this.road.add(this.truck);
    this.scene.add(this.road);
  }

  material(color) {
    return this.materials[color] ??= new T.MeshStandardMaterial({color, roughness:.83, side:T.DoubleSide});
  }

  block(parent, size, position, color) {
    const mesh = new T.Mesh(this.box,this.material(color));
    mesh.position.fromArray(position);
    mesh.scale.fromArray(size);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  controls(signal) {
    const canvas = this.renderer.domElement;
    let drag;
    canvas.addEventListener('pointerdown',e=>{
      drag = {x:e.clientX,y:e.clientY};
      canvas.setPointerCapture(e.pointerId);
    },{signal});
    canvas.addEventListener('pointermove',e=>{
      if (!drag || this.dataset.view==='plan') return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(this.dataset.view==='module') {
        // Stay out from under the yoke and preserve the wide camera orbit.
        this.moduleYaw=clamp((this.moduleYaw??-.86)-dx*.005,-1.65,-.28);
        this.moduleHeight=clamp((this.moduleHeight??.117)+dy*.00075,.015,.188);
      } else {
        this.azimuth -= dx*.009;
        this.elevation = clamp(this.elevation+dy*.008,.18,1.5);
      }
      drag = {x:e.clientX,y:e.clientY};
      this.draw();
    },{signal});
    canvas.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.fail();},{signal});
  }

  attributeChangedCallback() {
    this.draw();
  }

  positionLoad(pose) {
    const {size,survey} = this.plan;
    const shape = envelope(size,pose.tilt,pose.lift);
    this.loadGroup.position.set(pose.x,pose.y,0);
    this.loadGroup.rotation.z = pose.yaw;
    if (survey) {
      this.cargo.position.z = .016+size.height/2;
      return shape;
    }
    this.cradle.rotation.x = pose.tilt;
    this.cradle.position.z = shape.center;
    for (const {beam,pods,sign,support} of this.beams) {
      const x = sign * Math.min(shape.length*.34,shape.length/2-.16);
      beam.position.set(x,0,shape.bottom-.01);
      beam.scale.y = shape.width;
      const rise = (size.span+2*rail)*Math.sin(pose.tilt);
      support.visible = rise>.001;
      support.position.set(x,shape.edge+post/2,shape.bottom+rise/2);
      support.scale.z = rise;
      for (const {body,pad,stem,side} of pods) {
        body.position.set(x,side * Math.min(shape.width*.32,shape.width/2-.117),0);
        pad.position.z = shape.bottom-.029;
        stem.scale.z = shape.bottom-.11;
        stem.position.z = .072+stem.scale.z/2;
      }
    }
    return shape;
  }

  draw() {
    if (!this.resize || !this.clientWidth || !this.clientHeight) return;
    if (this.transport) {
      this.transport.draw(Number(this.dataset.time));
      return;
    }
    const {size,duration,status} = this.plan;
    const time = clamp(Number(this.dataset.time),0,duration);
    const road = Boolean(this.road);
    const pose = road ? null : poseAt(this.plan,time);
    this.loadGroup.visible = road || Boolean(pose);
    let x,y,action,tilt=0,width;
    if (road) {
      x = -8+16*smooth(time/duration);
      y = 0;
      this.truck.position.x = x;
      this.loadGroup.position.set(x,0,.42+size.height/2);
      action = 'road';
    } else if (pose) {
      ({x,y,action,tilt} = pose);
      const shape = this.positionLoad(pose);
      width = this.plan.survey ? size.span : shape.width;
      if (!this.plan.survey && action==='move') {
        const rx = (pose.yaw ? shape.width : shape.length)/2;
        const ry = (pose.yaw ? shape.length : shape.width)/2;
        const crossing = this.openings.some(b=>x+rx>b.x0 && x-rx<b.x1 && y+ry>b.y0 && y-ry<b.y1);
        if (crossing) action = 'passage';
      }
    } else {
      [x,y] = this.plan.origin ?? this.location.route[0];
      action = status;
    }
    const detail = {action,tilt:Math.round(tilt*180/Math.PI),width:width && Math.round(width*1000)};
    if (action!==this.last?.action || detail.tilt!==this.last?.tilt || detail.width!==this.last?.width) {
      this.last = detail;
      this.dispatchEvent(new CustomEvent('journey-pose',{bubbles:true,detail}));
    }
    const aspect = this.clientWidth/this.clientHeight;
    const overhead = this.dataset.view==='plan' && !road;
    if (this.leaves) this.leaves.visible = !overhead;
    const target = new T.Vector3(x,y,road ? 1 : clamp(size.height*.48,.65,.95));
    const direction = new T.Vector3(Math.cos(this.azimuth),Math.sin(this.azimuth),0);
    const zoom = Number(this.dataset.zoom) || 1;
    if (overhead) {
      const overview = this.overview;
      target.set(overview.x,overview.y,0);
      const altitude = Math.max(overview.width/aspect,overview.height)*1.53/zoom+1;
      this.camera.position.copy(target).add(new T.Vector3(0,-.001,altitude));
      this.cut.set(new T.Vector3(0,0,-1),.65);
    } else {
      const distance = (road ? 7.6 : Math.max(4.65,size.length*2.95,size.height*2.8)) / Math.min(aspect,1.07) / zoom;
      this.camera.position.copy(target).addScaledVector(direction,distance*Math.cos(this.elevation));
      this.camera.position.z += distance*Math.sin(this.elevation);
      this.cut?.set(direction.clone().negate(),direction.dot(target)+.52);
      this.foreground?.copy(this.cut).negate();
    }
    this.sun.target.position.set(x,y,0);
    this.sun.position.set(x+3,y-4,10);
    this.renderFrame(target);
  }

  renderFrame(target) {
    const aspect = this.clientWidth/this.clientHeight;
    this.camera.lookAt(target);
    if (this.width!==this.clientWidth || this.height!==this.clientHeight) {
      this.width = this.clientWidth;
      this.height = this.clientHeight;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width,this.height,false);
    }
    this.renderer.render(this.scene,this.camera);
  }

  setup() {
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#f6f6f5');
    this.camera = new T.PerspectiveCamera(38,1,.04,150);
    this.camera.up.set(0,0,1);
    this.renderer = new T.WebGLRenderer({antialias:true, powerPreference:'low-power'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
    this.renderer.localClippingEnabled = true;
    illuminate(this.scene,this.renderer);
    this.append(this.renderer.domElement);
    this.scene.add(new T.HemisphereLight('#fffcf7','#cfc3b6',1.25));
    this.sun = new T.DirectionalLight('#ffedd8',2.65);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024,1024);
    Object.assign(this.sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:.5,far:30});
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias = .005;
    this.sun.shadow.bias=-.00016;
    this.scene.add(this.sun,this.sun.target);
    this.box = new T.BoxGeometry();
    this.materials = {};
  }

  observe(signal) {
    this.controls(signal);
    this.resize = new ResizeObserver(()=>this.draw());
    this.resize.observe(this);
  }

  disconnectedCallback() {
    this.abort.abort();
    this.resize?.disconnect();
    this.resize = null;
    this.transport = null;
    const geometries = new Set(), materials = new Set();
    this.scene?.traverse(object=>{
      if (object.isInstancedMesh) object.dispose();
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) materials.add(object.material);
    });
    geometries.forEach(g=>g.dispose());
    materials.forEach(m=>m.dispose());
    this.sun?.shadow.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.replaceChildren();
  }
}
if(!customElements.get('journey-viewer'))customElements.define('journey-viewer',JourneyViewer);
