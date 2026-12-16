import * as T from './three.module.min.js';

const base = '/modular-robot/journey/obstacles/';

async function compressed(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw Error('Obstacle ' + res.status + ' ' + url);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function obstacleIndex(dataset, signal) {
  if (!/^p[1-4]$/.test(dataset)) throw Error('Unknown obstacle dataset ' + dataset);
  const version = /^p[34]$/.test(dataset) ? '?v=050' : '';
  const res = await fetch(`${base}${dataset}/index.json${version}`, { signal });
  if (!res.ok) throw Error('Obstacle manifest ' + res.status);
  return res.json();
}

function readSection(buffer) {
  const len = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len)));
  return { header, offset: 4 + len };
}

export function decodeObstacle(modelBuffer, clipBuffer, id) {
  const { header: mHead, offset: mStart } = readSection(modelBuffer);
  const { header: cHead, offset: cStart } = readSection(clipBuffer);
  const nb = cHead.nb;
  if (mHead.nb !== nb) throw Error('Body count mismatch for ' + id);

  let off = mStart;
  const meshGeos = mHead.meshes.map(([vn, fn]) => {
    const verts = new Float32Array(modelBuffer, off, vn * 3);
    off += vn * 12;
    const faces = new Uint32Array(modelBuffer, off, fn * 3);
    off += fn * 12;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(verts, 3));
    geo.setIndex(new T.BufferAttribute(faces, 1));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return geo;
  });

  const times = new Float32Array(clipBuffer, cStart, cHead.n);
  const poses = new Float32Array(clipBuffer, cStart + cHead.n * 4, cHead.n * nb * 7);

  const boxGeo = new T.BoxGeometry(1, 1, 1);
  boxGeo.computeBoundingBox();
  const sphereGeo = new T.SphereGeometry(1, 16, 10);
  sphereGeo.computeBoundingBox();
  const cylGeo = new T.CylinderGeometry(1, 1, 2, 24).rotateX(Math.PI / 2);
  cylGeo.computeBoundingBox();

  const mats = new Map();
  const getMat = rgba => {
    const k = rgba.join(',');
    let mat = mats.get(k);
    if (!mat) {
      const a = rgba[3];
      mat = new T.MeshStandardMaterial({
        color: new T.Color(rgba[0], rgba[1], rgba[2]),
        roughness: 0.68,
        metalness: 0.08,
        side: T.DoubleSide,
        opacity: a,
        transparent: a < 1,
        depthWrite: a >= 1,
      });
      mats.set(k, mat);
    }
    return mat;
  };

  const root = new T.Group();
  root.name = 'OBSTACLE_' + id;
  const bodies = Array.from({ length: nb }, (_, i) => {
    const g = new T.Group();
    g.name = mHead.names[i] || 'b' + i;
    return g;
  });
  root.add(...bodies);

  const parts = [];
  for (const [bodyId, gtype, meshIdx, pos, size, quat, rgba] of mHead.geoms) {
    let geo;
    if (gtype === 7) geo = meshGeos[meshIdx];
    else if (gtype === 6) geo = boxGeo;
    else if (gtype === 2 || gtype === 4) geo = sphereGeo;
    else if (gtype === 5) geo = cylGeo;
    else if (gtype === 3) {
      geo = new T.CapsuleGeometry(size[0], 2 * size[1], 5, 10).rotateX(Math.PI / 2);
      geo.computeBoundingBox();
    } else continue;

    if (!geo) continue;
    const mesh = new T.Mesh(geo, getMat(rgba));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(pos[0], pos[1], pos[2]);
    // MuJoCo quaternions are [w, x, y, z] -> Three.js expects (x, y, z, w)
    mesh.quaternion.set(quat[1], quat[2], quat[3], quat[0]);
    if (gtype === 6) mesh.scale.set(size[0] * 2, size[1] * 2, size[2] * 2);
    else if (gtype === 2) mesh.scale.setScalar(size[0]);
    else if (gtype === 4) mesh.scale.set(size[0], size[1], size[2]);
    else if (gtype === 5) mesh.scale.set(size[0], size[0], size[1]);

    bodies[bodyId].add(mesh);
    parts.push(mesh);
  }

  const next = new T.Vector3();
  const target = new T.Quaternion();
  const duration = cHead.duration;

  function pose(seconds) {
    let lo = 0;
    let hi = times.length - 1;
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1;
      if (times[mid] <= seconds) lo = mid;
      else hi = mid;
    }
    const f = hi === lo ? 0 : T.MathUtils.clamp((seconds - times[lo]) / (times[hi] - times[lo]), 0, 1);
    for (let k = 0; k < nb; k++) {
      const a = 7 * (lo * nb + k);
      const b = 7 * (hi * nb + k);
      const body = bodies[k];
      body.position.set(poses[a], poses[a + 1], poses[a + 2]).lerp(next.set(poses[b], poses[b + 1], poses[b + 2]), f);
      body.quaternion
        .set(poses[a + 4], poses[a + 5], poses[a + 6], poses[a + 3])
        .slerp(target.set(poses[b + 4], poses[b + 5], poses[b + 6], poses[b + 3]), f);
    }
  }

  const box = new T.Box3();
  function scan(seconds, visit) {
    pose(seconds);
    root.updateMatrixWorld(true);
    for (const mesh of parts) {
      if (mesh.geometry.boundingBox) {
        visit(box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
      }
    }
  }

  function frame() {
    const bounds = new T.Box3();
    for (let i = 0; i <= 60; i++) scan((i * duration) / 60, b => bounds.union(b));
    root.userData.bounds = bounds;
    pose(0);
    return bounds;
  }

  pose(0);
  return { root, pose, scan, frame, duration, id };
}

export async function loadDriveObstacle(dataset, id, signal, preloadedIndex = null) {
  const index = preloadedIndex ?? (await obstacleIndex(dataset, signal));
  if (!Object.hasOwn(index.clips, id)) throw Error(`Unknown ${dataset} clip ${id}`);
  const modelKey = index.clips[id].model;
  const version = /^p[34]$/.test(dataset) ? `?v=${index.sha256.slice(0, 12)}` : '';
  const [modelBuf, clipBuf] = await Promise.all([
    compressed(`${base}${dataset}/models/${modelKey}.bin${version}`, signal),
    compressed(`${base}${dataset}/clips/${id}.bin${version}`, signal),
  ]);
  signal?.throwIfAborted?.();
  return decodeObstacle(modelBuf, clipBuf, id);
}
