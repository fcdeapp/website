import * as T from './three.module.min.js';
import { material } from './studio-rig.js';
import { studioReflection } from './surfaces.js';

const { clamp, lerp } = T.MathUtils;

function h1Mat(name, color, metal, rough, grain, ribs = false) {
  const m = material(name, { color, metal, rough, grain, ribs });
  return studioReflection(m, metal > 0.5 ? 5.5 : 1.65);
}

// Soft edges catch the light in the fastening close-ups. Outer sizes stay exact.
function softBox([w, d, h], radius) {
  const n = 5, g = new T.BoxGeometry(1, 1, 1, n, n, n), { position, normal } = g.attributes;
  const half = [w / 2, d / 2, h / 2], r = Math.min(radius, ...half.map(v => v * 0.9));
  const edge = v => Math.sign(v) * Math.max(0, n * Math.abs(v) - 0.5), o = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    o.set(...p.map(edge)).normalize();
    position.setXYZ(i, ...p.map((v, k) => Math.sign(v) * (half[k] - r) + o.getComponent(k) * r));
    normal.setXYZ(i, o.x, o.y, o.z);
  }
  return g;
}

function addBox(parent, size, pos, mat, name = '', radius = Math.min(0.006, 0.22 * Math.min(...size))) {
  const mesh = new T.Mesh(softBox(size, radius), mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

export function createHelperH1() {
  const root = new T.Group();
  root.name = 'helper-h1';

  const mat = {
    shell: h1Mat('h1-shell', [0.47, 0.465, 0.45], 0.68, 0.33, 2100),
    hatch: h1Mat('h1-hatch', [0.34, 0.35, 0.36], 0.72, 0.34, 1550),
    metal: h1Mat('h1-metal', [0.61, 0.62, 0.63], 0.92, 0.205, 1400),
    drive: h1Mat('h1-drive', [0.165, 0.19, 0.205], 0.74, 0.39, 1550),
    gold: h1Mat('h1-gold', [0.57, 0.31, 0.084], 0.7, 0.33, 1500),
    tyre: h1Mat('h1-tyre', [0.36, 0.174, 0.053], 0.02, 0.56, 1120),
    rubber: h1Mat('h1-rubber', [0.032, 0.033, 0.034], 0.04, 0.64, 890),
    dark: h1Mat('h1-dark', [0.034, 0.035, 0.037], 0.52, 0.35, 1000),
    glass: studioReflection(
      new T.MeshPhysicalMaterial({
        color: new T.Color().setRGB(0.018, 0.032, 0.042, T.SRGBColorSpace),
        metalness: 0.18,
        roughness: 0.1,
        clearcoat: 0.5,
      }),
      1.8
    ),
  };

  const screw = (parent, x, y, z, axis = 'z', size = 0.0052) => {
    const g = new T.CylinderGeometry(size, size, 0.003, 6);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    const m = new T.Mesh(g, mat.metal);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
  };

  // Base chassis matching H1 folded.bin bounds (0.52 x 0.42 x 1.48 m)
  addBox(root, [0.52, 0.42, 0.165], [0, 0, 0.1175], mat.shell, 'h1_chassis', 0.014);
  // Deck seam, vents, front status strip and cover screws. All stay inside the same outline.
  addBox(root, [0.006, 0.386, 0.0016], [0.122, 0, 0.2002], mat.dark);
  addBox(root, [0.006, 0.386, 0.0016], [-0.122, 0, 0.2002], mat.dark);
  for (let k = 0; k < 6; k++) addBox(root, [0.004, 0.092, 0.0016], [0.168 + 0.012 * k, 0, 0.2003], mat.rubber);
  addBox(root, [0.0016, 0.150, 0.007], [0.2600, 0, 0.168], mat.glass);
  for (const x of [-0.092, 0.092]) for (const y of [-0.180, -0.084, 0.084, 0.180]) screw(root, x, y, 0.2072);
  for (const x of [-0.238, 0.238]) for (const y of [-0.188, 0.188]) screw(root, x, y, 0.2008);
  addBox(root, [0.212, 0.122, 0.008], [0, -0.132, 0.202], mat.hatch, 'h1_hatch_L');
  addBox(root, [0.212, 0.122, 0.008], [0, 0.132, 0.202], mat.hatch, 'h1_hatch_R');
  addBox(root, [0.015, 0.178, 0.108], [0.267, -0.12, 0.066], mat.drive, 'h1_blade_L');
  addBox(root, [0.015, 0.178, 0.108], [0.267, 0.12, 0.066], mat.drive, 'h1_blade_R');

  // Drive wheels & 4 floor casters
  const wheelGeo = new T.CylinderGeometry(0.05, 0.05, 0.03, 24);
  const wheels = [-0.175, 0.175].map((y, idx) => {
    const w = new T.Mesh(wheelGeo, mat.tyre);
    w.position.set(0, y, 0.05);
    w.castShadow = true;
    w.receiveShadow = true;
    w.name = idx ? 'h1_wheel_R' : 'h1_wheel_L';
    const hub = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.032, 16), mat.metal);
    w.add(hub);
    root.add(w);
    return w;
  });

  const casterGeo = new T.SphereGeometry(0.025, 14, 10);
  for (const x of [-0.21, 0.21]) {
    for (const y of [-0.15, 0.15]) {
      const c = new T.Mesh(casterGeo, mat.rubber);
      c.position.set(x, y, 0.025);
      c.castShadow = true;
      root.add(c);
    }
  }

  // Mast, linear guide rail, display head, forward optics & top LiDAR turret
  addBox(root, [0.08, 0.10, 1.12], [-0.18, 0, 0.76], mat.metal, 'h1_mast');
  addBox(root, [0.012, 0.07, 1.12], [-0.136, 0, 0.76], mat.drive, 'h1_guide');
  addBox(root, [0.04, 0.26, 0.108], [-0.175, 0, 1.374], mat.dark, 'h1_head');
  addBox(root, [0.004, 0.236, 0.07], [-0.154, 0, 1.367], mat.glass, 'h1_screen');
  addBox(root, [0.008, 0.11, 0.022], [-0.153, 0, 1.415], mat.rubber, 'h1_optics');

  const lidar = new T.Group();
  lidar.position.set(-0.175, 0, 1.455);
  addBox(lidar, [0.064, 0.064, 0.012], [0, 0, -0.022], mat.metal, 'h1_lidar_bracket');
  const cylBase = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.023, 20).rotateX(Math.PI / 2), mat.dark);
  cylBase.position.z = -0.004;
  const cylCap = new T.Mesh(new T.CylinderGeometry(0.027, 0.027, 0.018, 20).rotateX(Math.PI / 2), mat.drive);
  cylCap.position.z = 0.016;
  lidar.add(cylBase, cylCap);
  root.add(lidar);

  // Elevating slide carriage + 2-link arm + parallel-jaw gripper
  const slide = new T.Group();
  slide.name = 'h1_slide';
  slide.position.set(-0.115, 0, 0.68);
  addBox(slide, [0.044, 0.12, 0.10], [0, 0, 0], mat.gold, 'h1_slide_block');
  root.add(slide);

  const shoulder = new T.Group();
  shoulder.name = 'h1_shoulder';
  shoulder.position.set(0.025, 0, 0.01);
  const shCyl = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.046, 16).rotateX(Math.PI / 2), mat.drive);
  shoulder.add(shCyl);
  addBox(shoulder, [0.28, 0.042, 0.04], [0.14, 0, 0], mat.metal, 'h1_arm1', 0.010);
  addBox(shoulder, [0.170, 0.026, 0.0016], [0.14, 0, 0.0203], mat.drive);
  for (const x of [0.062, 0.218]) screw(shoulder, x, 0, 0.0215, 'z', 0.0046);
  slide.add(shoulder);

  const elbow = new T.Group();
  elbow.position.set(0.28, 0, -0.02);
  const elCyl = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.072, 16).rotateX(Math.PI / 2), mat.drive);
  elbow.add(elCyl);
  addBox(elbow, [0.26, 0.036, 0.036], [0.13, 0, -0.01], mat.metal, 'h1_arm2', 0.009);
  addBox(elbow, [0.150, 0.021, 0.0016], [0.13, 0, 0.0083], mat.drive);
  for (const x of [0.062, 0.198]) screw(elbow, x, 0, 0.0095, 'z', 0.0042);
  const cap = new T.Mesh(new T.CylinderGeometry(0.0232, 0.0232, 0.005, 24).rotateX(Math.PI / 2), mat.metal);
  cap.position.z = 0.0385;
  elbow.add(cap);
  shoulder.add(elbow);

  const wrist = new T.Group();
  wrist.position.set(0.26, 0, -0.015);
  const wrCyl = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 0.052, 16).rotateX(Math.PI / 2), mat.gold);
  wrist.add(wrCyl);
  addBox(wrist, [0.034, 0.12, 0.046], [0.024, 0, -0.032], mat.drive, 'h1_palm', 0.007);
  addBox(wrist, [0.0016, 0.104, 0.010], [0.0412, 0, -0.032], mat.metal);
  addBox(wrist, [0.012, 0.030, 0.0016], [0.024, 0, -0.0086], mat.glass);
  const fingerL = addBox(wrist, [0.068, 0.012, 0.034], [0.068, -0.048, -0.032], mat.rubber, 'h1_finger_L', 0.004);
  const fingerR = addBox(wrist, [0.068, 0.012, 0.034], [0.068, 0.048, -0.032], mat.rubber, 'h1_finger_R', 0.004);
  for (const finger of [fingerL, fingerR]) {
    const rib = addBox(finger, [0.030, 0.0128, 0.030], [-0.018, 0, 0], mat.metal, '', 0.003);
    rib.receiveShadow = true;
  }
  // Push tool held between the fingers while H1 works on a terminal.
  const tool = new T.Group();
  tool.name = 'h1_tool';
  addBox(tool, [0.044, 0.019, 0.019], [0.102, 0, -0.032], mat.metal);
  addBox(tool, [0.006, 0.026, 0.026], [0.122, 0, -0.032], mat.rubber);
  tool.traverse(o => { o.userData.tool = true; });
  tool.visible = false;
  wrist.add(tool);
  elbow.add(wrist);

  function setPose({
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    slideZ = 0.68,
    reach = 0,
    yawBias = 0,
    pitch = 0,
    gripOpen = 0.85,
    wheelAngle = 0,
    scanAngle = 0,
    target = null,
    targetBlend = 0,
    tool: holding = false,
    visible = true,
  }) {
    tool.visible = holding;
    root.visible = visible;
    if (!visible) return;
    root.position.set(x, y, z);
    root.rotation.set(0, 0, yaw);
    let resolvedSlideZ = slideZ;
    let shAngle;
    let elAngle;
    if (target && targetBlend > 0) {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const localX = (target.x - x) * cosY + (target.y - y) * sinY;
      const localY = -(target.x - x) * sinY + (target.y - y) * cosY;
      const wx = localX + 0.022;
      const wy = localY;
      const L1 = 0.28;
      const L2 = 0.26;
      const d = clamp(Math.hypot(wx, wy), 0.04, L1 + L2 - 0.002);
      const cosEl = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
      const elIK = -Math.acos(cosEl);
      const shIK = Math.atan2(wy, wx) - Math.atan2(L2 * Math.sin(elIK), L1 + L2 * Math.cos(elIK));
      const slideIK = clamp((target.z - z) + 0.057, 0.22, 1.24);
      const b = clamp(targetBlend, 0, 1);
      shAngle = lerp(1.18, shIK, b) + yawBias;
      elAngle = lerp(-2.28, elIK, b);
      resolvedSlideZ = lerp(slideZ, slideIK, b);
    } else {
      const r = clamp(reach, 0, 1);
      shAngle = lerp(1.18, 0.10, r) + yawBias;
      elAngle = lerp(-2.28, -0.20, r);
    }
    slide.position.z = clamp(resolvedSlideZ, 0.22, 1.24);
    shoulder.rotation.set(0, pitch * 0.4, shAngle);
    elbow.rotation.set(0, pitch * 0.6, elAngle);
    wrist.rotation.set(0, 0, -(shAngle + elAngle));
    const halfGap = 0.018 + clamp(gripOpen, 0, 1) * 0.036;
    fingerL.position.y = -halfGap;
    fingerR.position.y = halfGap;
    for (const w of wheels) w.rotation.y = wheelAngle;
    lidar.rotation.z = scanAngle;
  }

  return { root, setPose };
}
