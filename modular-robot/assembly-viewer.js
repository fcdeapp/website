import * as T from "./three.module.min.js";

const meshPath = "/modular-robot/assembly-guide/";
const decoder = new TextDecoder();
const elevationLimit = Math.PI / 2 - .04;

export function decodeAssemblyMesh(buffer) {
  const headerLength = new DataView(buffer).getUint32(0, true);
  const metadata = JSON.parse(decoder.decode(new Uint8Array(buffer, 4, headerLength)));
  if (metadata.version !== 1 || !Number.isFinite(metadata.scale) || metadata.scale <= 0) {
    throw new Error("Unsupported assembly mesh");
  }
  if (!Array.isArray(metadata.eye) || metadata.eye.length !== 3 || !metadata.eye.every(Number.isFinite)) {
    throw new Error("Invalid assembly camera");
  }
  return {
    metadata,
    groups: metadata.groups.map(group => ({
      color: group.color,
      positions: new Int16Array(buffer, group.positionOffset, group.vertices * 3),
      normals: new Int8Array(buffer, group.normalOffset, group.vertices * 3),
      indices: new Uint32Array(buffer, group.indexOffset, group.triangles * 3),
    })),
  };
}

async function fetchMesh(id, signal) {
  const review = /^R1-(carrier|pod|joint|box|wiring|pickup|under)$/.exec(id);
  const dryFit = /^T-(axle|drives|cover|pad|frame|ground|roller|key|dock|travel|transfer|aboard)$/.exec(id);
  if (!review && !dryFit && !/^\d{2}$/.test(id)) throw new Error("Unknown assembly illustration");
  const url = dryFit ? `/modular-robot/journey/assembly-r2/${dryFit[1]}.bin` : review
    ? `/modular-robot/journey/hardware1226/${review[1]}.bin`
    : `${meshPath}scene-${id}.bin.gz`;
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error("Assembly model unavailable");
  let data = await response.arrayBuffer();
  const prefix = new Uint8Array(data, 0, Math.min(data.byteLength, 2));
  if (prefix[0] === 0x1f && prefix[1] === 0x8b) {
    const source = new Blob([data]).stream();
    data = await new Response(source.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  signal.throwIfAborted();
  return decodeAssemblyMesh(data);
}

function makeModel(groups, scale) {
  const model = new T.Group();
  for (const {color, positions, normals, indices} of groups) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new T.BufferAttribute(normals, 3, true));
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    const material = new T.MeshStandardMaterial({color, roughness: .68, side: T.DoubleSide});
    const mesh = new T.Mesh(geometry, material);
    mesh.scale.setScalar(scale);
    model.add(mesh);
  }
  return model;
}

function angles(direction) {
  const [x, y, z] = direction;
  return {
    azimuth: Math.atan2(x, z),
    elevation: T.MathUtils.clamp(Math.atan2(y, Math.hypot(x, z)), -elevationLimit, elevationLimit),
  };
}

function disposeModel(group) {
  if (!group) return;
  const materials = new Set();
  group.traverse(node => {
    node.geometry?.dispose();
    if (node.material) materials.add(node.material);
  });
  for (const material of materials) material.dispose();
  group.removeFromParent();
}

function makeGuides(arrows, radius, color) {
  if (!arrows.length) return null;
  const guides = new T.Group();
  const material = new T.LineDashedMaterial({
    color, dashSize: radius * .035, gapSize: radius * .022, transparent: true, opacity: .88, depthTest: false,
  });
  const tipMaterial = new T.MeshBasicMaterial({color, transparent: true, opacity: .88, depthTest: false});
  const up = new T.Vector3(0, 1, 0);
  for (const [from, to] of arrows) {
    const start = new T.Vector3().fromArray(from);
    const end = new T.Vector3().fromArray(to);
    const direction = end.clone().sub(start);
    const distance = direction.length();
    if (distance <= 0) continue;
    direction.divideScalar(distance);
    const head = Math.min(radius * .045, distance * .2);
    const base = end.clone().addScaledVector(direction, -head);
    const line = new T.Line(new T.BufferGeometry().setFromPoints([start, base]), material);
    line.computeLineDistances();
    line.renderOrder = 2;
    const tip = new T.Mesh(new T.ConeGeometry(head * .43, head, 12), tipMaterial);
    tip.position.copy(base).addScaledVector(direction, head / 2);
    tip.quaternion.setFromUnitVectors(up, direction);
    tip.renderOrder = 2;
    guides.add(line, tip);
  }
  return guides;
}

export function createAssemblyViewer(host) {
  const renderer = new T.WebGLRenderer({alpha: true, antialias: true, powerPreference: "low-power"});
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera();
  const key = new T.DirectionalLight(0xffffff, 2.1);
  key.position.set(2, 4, 3);
  const fill = new T.DirectionalLight(0xe6f1ff, .8);
  fill.position.set(-2, 1, -3);
  scene.add(key, fill, new T.HemisphereLight(0xfffeff, 0x9caabe, 2.05));

  const target = new T.Vector3();
  const bounds = new T.Box3();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const controls = {azimuth: 0, elevation: .55, zoom: 1};
  const view = {...controls};
  const pointers = new Map();
  const events = new AbortController();
  let home = {...controls};
  let radius = 1;
  let frame = 0;
  let lastFrame = 0;
  let width = 0;
  let height = 0;
  let userMoved = false;
  let active = true;
  let model;
  let guides;
  let loaded;
  let referenceEye;
  let guideColor = "#294f74";

  function requestFrame() {
    if (!active || frame || !model || !width || !height) return;
    frame = requestAnimationFrame(draw);
  }

  function draw(time) {
    frame = 0;
    const follow = reducedMotion.matches ? 1 : 1 - Math.exp(-.028 * (lastFrame ? Math.min(time - lastFrame, 34) : 17));
    lastFrame = time;
    let moving = false;
    for (const axis of ["azimuth", "elevation", "zoom"]) {
      const delta = controls[axis] - view[axis];
      if (Math.abs(delta) <= .0007) view[axis] = controls[axis];
      else {
        view[axis] += delta * follow;
        moving = true;
      }
    }
    const distance = Math.max(.1, radius * 3);
    const horizontal = Math.cos(view.elevation) * distance;
    camera.position.set(
      target.x + Math.sin(view.azimuth) * horizontal,
      target.y + Math.sin(view.elevation) * distance,
      target.z + Math.cos(view.azimuth) * horizontal,
    );
    camera.lookAt(target);
    const aspect = width / height;
    const halfHeight = fittedHalfHeight(aspect) / view.zoom;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.near = Math.max(distance - 2 * radius, .002);
    camera.far = distance + 2 * radius;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (moving && follow < 1) requestFrame();
    else lastFrame = 0;
  }

  let fitAspect = 0;
  let fitHeight = 1;

  function fittedHalfHeight(aspect) {
    if (aspect === fitAspect) return fitHeight;
    const look = new T.Vector3().fromArray(referenceEye).normalize();
    const right = new T.Vector3().set(0, 1, 0).cross(look).normalize();
    const up = look.clone().cross(right);
    let halfWidth = 0;
    let halfHeight = 0;
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          const offset = new T.Vector3(x, y, z).sub(target);
          halfWidth = Math.max(halfWidth, Math.abs(offset.dot(right)));
          halfHeight = Math.max(halfHeight, Math.abs(offset.dot(up)));
        }
      }
    }
    fitAspect = aspect;
    fitHeight = 1.1 * Math.max(halfHeight, halfWidth / aspect, radius * .4);
    return fitHeight;
  }

  function resize() {
    if (!active) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    requestFrame();
  }

  function rotate(x, y) {
    userMoved = true;
    controls.azimuth += x;
    controls.elevation = T.MathUtils.clamp(controls.elevation + y, -elevationLimit, elevationLimit);
    requestFrame();
  }

  function zoomBy(factor) {
    userMoved = true;
    controls.zoom = T.MathUtils.clamp(controls.zoom * factor, .5, 3.5);
    requestFrame();
  }

  function reset() {
    userMoved = false;
    controls.azimuth = view.azimuth + T.MathUtils.euclideanModulo(home.azimuth - view.azimuth + Math.PI, 2 * Math.PI) - Math.PI;
    controls.elevation = home.elevation;
    controls.zoom = home.zoom;
    requestFrame();
  }

  function pinchDistance() {
    const points = [...pointers.values()];
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  const signal = events.signal;
  canvas.addEventListener("pointerdown", event => {
    if (!active || !model || event.button !== 0 || pointers.size === 2) return;
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === "mouse") host.focus({preventScroll: true});
  }, {signal});
  canvas.addEventListener("pointermove", event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const pinch = pointers.size === 2 ? pinchDistance() : 0;
    const point = {x: event.clientX, y: event.clientY};
    pointers.set(event.pointerId, point);
    if (pinch > 0) zoomBy(pinchDistance() / pinch);
    else if (pointers.size === 1) rotate((previous.x - point.x) * .009, (point.y - previous.y) * .009);
  }, {signal});
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, event => pointers.delete(event.pointerId), {signal});
  }
  canvas.addEventListener("wheel", event => {
    if (!active || !model || (!event.ctrlKey && document.activeElement !== host)) return;
    event.preventDefault();
    const steps = event.deltaY * (event.deltaMode === 1 ? 12 : 1);
    zoomBy(Math.exp(-T.MathUtils.clamp(steps, -130, 130) * .004));
  }, {signal, passive: false});
  canvas.addEventListener("webglcontextrestored", requestFrame, {signal});
  host.addEventListener("keydown", event => {
    if (!active || !model) return;
    switch (event.key) {
      case "ArrowLeft": rotate(.16, 0); break;
      case "ArrowRight": rotate(-.16, 0); break;
      case "ArrowUp": rotate(0, .14); break;
      case "ArrowDown": rotate(0, -.14); break;
      case "+":
      case "=": zoomBy(1.2); break;
      case "-": zoomBy(1 / 1.2); break;
      case "Home": reset(); break;
      default: return;
    }
    event.preventDefault();
  }, {signal});

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  return {
    async load(id, requestSignal) {
      if (id === loaded) return;
      const {metadata, groups} = await fetchMesh(id, requestSignal);
      if (signal.aborted || requestSignal.aborted) return;
      const replacement = makeModel(groups, metadata.scale);
      bounds.setFromObject(replacement);
      bounds.getCenter(target);
      radius = Math.max(.001, bounds.getBoundingSphere(new T.Sphere()).radius);
      referenceEye = metadata.eye;
      fitAspect = 0;
      home = {...angles(referenceEye), zoom: 1};
      if (!userMoved) {
        Object.assign(controls, home);
        Object.assign(view, home);
      }
      disposeModel(model);
      disposeModel(guides);
      model = replacement;
      guides = makeGuides(metadata.arrows, radius, guideColor);
      scene.add(model);
      if (guides) scene.add(guides);
      loaded = id;
      requestFrame();
    },
    setActive(value) {
      active = value;
      if (active) {
        resize();
        requestFrame();
      } else {
        pointers.clear();
        cancelAnimationFrame(frame);
        frame = 0;
        lastFrame = 0;
      }
    },
    setBackground(background) {
      guideColor = background === "dark" ? "#c0e1fe" : "#294f74";
      guides?.traverse(node => node.material?.color.set(guideColor));
      requestFrame();
    },
    zoomBy,
    reset,
    dispose() {
      events.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      disposeModel(model);
      disposeModel(guides);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
