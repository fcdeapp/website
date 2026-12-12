import * as T from './three.module.min.js';

const base = '/modular-robot/journey/';
const smooth = t => t * t * (3 - 2 * t);
const read = async (path, signal, binary = false) => {
  const response = await fetch(base + path, {signal});
  if (!response.ok) throw new Error('Journey data unavailable');
  return binary ? response.arrayBuffer() : response.json();
};

class JourneyViewer extends HTMLElement {
  static observedAttributes = ['data-time', 'data-stage', 'data-trial'];
  connectedCallback() {
    this.abort = new AbortController();
    this.load(this.abort.signal).catch(error => {
      if (error.name !== 'AbortError') this.dispatchEvent(new Event('journey-error', {bubbles:true}));
    });
  }

  async load(signal) {
    const [mesh, source, destination] = await Promise.all([
      read('furniture-' + this.dataset.item + '.bin', signal, true),
      read(this.dataset.origin + '.json', signal),
      read(this.dataset.destination + '.json', signal),
    ]);
    if (signal.aborted) return;
    const counts = new Uint32Array(mesh, 0, 2);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(mesh, 8, counts[0] * 3), 3));
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(mesh, 8 + counts[0] * 12, counts[1]), 1));
    geometry.computeVertexNormals();
    this.geometry = geometry;
    this.box = new T.BoxGeometry();
    this.materials = {};
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#f2f3f1');
    this.camera = new T.PerspectiveCamera(42, 1, .05, 400);
    this.camera.up.set(0, 0, 1);
    this.renderer = new T.WebGLRenderer({antialias:true, powerPreference:'low-power'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.append(this.renderer.domElement);
    this.scene.add(new T.HemisphereLight('#fffaf0', '#9ca8a9', 2));
    const light = new T.DirectionalLight('#fff8ee', 2);
    light.position.set(7, -5, 11);
    this.scene.add(light);
    const condition = Number(this.dataset.door);
    this.locations = [source, destination].map(site => {
      const group = new T.Group();
      const boxes = [...site.walls, ...site.doors[condition]].filter(([, center, half, axes]) => {
        const verticalExtent = Math.abs(axes[6])*half[0] + Math.abs(axes[7])*half[1] + Math.abs(axes[8])*half[2];
        return center[2] - verticalExtent < 1.15 && center[2] + verticalExtent > -.25;
      });
      const dimensions = (row, i) => row[2][i] * 2;
      const structure = this.material('#b8c1bf');
      structure.transparent = true;
      structure.opacity = .43;
      structure.depthWrite = false;
      const masonry = new T.InstancedMesh(this.box, structure, boxes.length);
      masonry.renderOrder = 1;
      const transform = new T.Matrix4();
      const offWhite = new T.Color('#eef0eb');
      boxes.forEach((row, i) => {
        const [, [x,y,z], , a] = row;
        const height = dimensions(row, 2);
        const cut = height > .9 && Math.abs(a[8]) > .99 && z > .4;
        transform.set(
          a[0]*dimensions(row,0),a[1]*dimensions(row,1),a[2]*(cut ? .85 : height),x,
          a[3]*dimensions(row,0),a[4]*dimensions(row,1),a[5]*(cut ? .85 : height),y,
          a[6]*dimensions(row,0),a[7]*dimensions(row,1),a[8]*(cut ? .85 : height),cut ? .425 : z,
          0,0,0,1,
        );
        masonry.setMatrixAt(i,transform);
        if (row[0].startsWith('D41')) masonry.setColorAt(i, new T.Color('#be9868'));
        else if (height < .18) masonry.setColorAt(i, offWhite);
        else masonry.setColorAt(i, new T.Color('#ffffff'));
      });
      group.add(masonry);
      this.scene.add(group);
      return {...site, group};
    });
    this.cargo = new T.Mesh(geometry, this.material('#34695f'));
    this.scene.add(this.cargo);
    this.collision = new T.Mesh(new T.SphereGeometry(.12, 16, 12),this.material('#a14430'));
    this.scene.add(this.collision);

    this.pods = [-1,1].flatMap(x => [-1,1].map(y => {
      const body = new T.Group();
      this.block(body,[.32,.184,.06],[0,0,.05],'#194f60');
      const pad = this.block(body,[.23,.156,.012],[0,0,.114],'#c99444');
      this.block(body,[.1,.234,.08],[0,0,.04],'#303c41');
      this.scene.add(body);
      return {body,pad,x,y};
    }));
    this.road = new T.Group();
    this.truck = new T.Group();
    this.block(this.road,[23,2.7,.12],[0,0,-.12],'#aeb5b6');
    for (let x=-10;x<=10;x++) this.block(this.road,[.45,.04,.01],[x,0,-.05],'#faf9ef');
    for (const side of [-1,1]) {
      for (let x=-10;x<=10;x+=2) {
        const height = .35 + ((x + 10) % 6) * .15;
        this.block(this.road,[1.2,.92,height],[x,side*2.2,height/2],'#dce2df');
      }
    }
    this.block(this.truck,[2.6,1.48,.14],[0,0,.35],'#4e6267');
    this.block(this.truck,[.65,1.48,.63],[1.25,0,.68],'#557b7c');
    for (const x of [-.85,1.05]) for (const y of [-.64,.64]) this.block(this.truck,[.37,.22,.32],[x,y,.17],'#323b3f');
    this.road.add(this.truck);
    this.scene.add(this.road);
    this.options = {width:Number(this.dataset.width), depth:Number(this.dataset.depth), height:Number(this.dataset.height)};
    this.resize = new ResizeObserver(() => this.draw());
    this.resize.observe(this);
    this.draw();
    this.dispatchEvent(new Event('journey-ready', {bubbles:true}));
  }

  material(color) {
    return this.materials[color] ??= new T.MeshStandardMaterial({color, roughness:.83, side:T.DoubleSide});
  }

  block(parent, size, position, color) {
    const mesh = new T.Mesh(this.box,this.material(color));
    mesh.position.fromArray(position);
    mesh.scale.fromArray(size);
    parent.add(mesh);
    return mesh;
  }

  attributeChangedCallback() { this.draw(); }

  draw() {
    if (!this.road || !this.clientWidth || !this.clientHeight) return;
    const stage = Number(this.dataset.stage);
    const time = Math.max(0, Math.min(1, Number(this.dataset.time)));
    const survey = this.dataset.trial !== undefined;
    const from = this.locations[0];
    const to = this.locations[1];
    const r = stage === 2 || stage === 4 ? to : from;
    const road = stage === 1;
    const catalog = stage < 0;
    const {width, depth, height} = this.options;
    const radius = Math.max(width, depth, height, 1);
    from.group.visible = r === from && !road && !catalog;
    to.group.visible = r === to && !road && !catalog;
    this.road.visible = road;
    const position = new T.Vector3();
    let yaw = 0;
    let lift = 0;
    this.collision.visible = false;
    if (road) {
      this.truck.position.x = -9 + smooth(time) * 18;
      position.set(this.truck.position.x-.23,0,.42);
    } else if (!catalog) {
      const points = r.route.map(p => new T.Vector3(...p));
      const records = r.trials[Number(this.dataset.door)][this.dataset.item];
      const trial = records[Number(this.dataset.trial ?? 0)];
      yaw = T.MathUtils.degToRad(trial.yaw_deg);
      if (survey && trial.first_block) {
        const [x,y,z] = trial.first_block.position_m;
        const contact = new T.Vector3(x,y,z-r.floor);
        points.splice(trial.first_block.segment + 1, points.length, contact);
        this.collision.visible = time >= .98;
        this.collision.position.copy(contact).z += height + .14;
      }
      const forward = stage === 0 || survey;
      const travel = survey ? time : smooth(Math.max(0, Math.min(1, (time-.25)/.62)));
      const parts = (forward ? travel : 1-travel) * (points.length-1);
      const edge = Math.min(points.length-2, Math.floor(parts));
      if (edge >= 0) position.copy(points[edge]).lerp(points[edge+1], parts-edge);
      else position.copy(points[0]);
      lift = survey ? .016 : .02 * smooth(Math.min(time/.25,1)) * smooth(Math.min((1-time)/.13,1));
    }
    this.cargo.position.copy(position);
    this.cargo.position.z += lift;
    this.cargo.rotation.z = catalog ? -.27 : yaw;
    for (const {body,pad,x,y} of this.pods) {
      body.visible = !catalog && !road && !survey;
      const approach = 1 - smooth(Math.min(1,time/.23));
      body.position.set(
        x * (Math.max(.12,width*.25) + .7*approach),
        y * (Math.max(.1,depth*.26) + .32*approach),0,
      ).applyAxisAngle(new T.Vector3(0,0,1),yaw).add(position);
      body.rotation.z=yaw;
      pad.position.z=.114+lift;
    }
    const target = position.clone().add(new T.Vector3(0,0,height*.42));
    const aspect = this.clientWidth / this.clientHeight;
    const cameraDistance = (catalog ? radius*1.86 : radius*2.9+2.2) / Math.min(aspect,1);
    this.camera.position.copy(target).add(new T.Vector3(cameraDistance*.67,-cameraDistance*.83,cameraDistance*(road ? .66 : .96)));
    this.camera.lookAt(target);
    if (this.width !== this.clientWidth || this.height !== this.clientHeight) {
      this.width = this.clientWidth;
      this.height = this.clientHeight;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width,this.height,false);
    }
    this.renderer.render(this.scene,this.camera);
  }

  disconnectedCallback() {
    this.abort.abort();
    this.resize?.disconnect();
    this.locations?.forEach(({group})=>group.children[0].dispose());
    this.geometry?.dispose();
    this.collision?.geometry.dispose();
    this.box?.dispose();
    Object.values(this.materials ?? {}).forEach(material=>material.dispose());
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.replaceChildren();
    this.road = null;
  }
}
customElements.define('journey-viewer', JourneyViewer);
