import * as T from './three.module.min.js';
import {clearances,prism} from './p0.js';

const {lerp,clamp}=T.MathUtils;
const smooth=x=>x*x*(3-2*x);
const inverse=f=>.5-Math.sin(Math.asin(clamp(1-2*f,-1,1))/3);
const groups={
  pickupApproach:'pickup',rigConnect:'pickup',rigLeft:'pickup',rigRight:'pickup',helperRigging:'pickup',floorLift:'pickup',bedroom:'pickup',handoff:'window',sideLift:'load',dispatch:'departure',originTerrain:'departure',
  road:'road',destinationTerrain:'approach',open:'unload',platform:'unload',walkway:'lobby',guideWalk:'lobby',
  waitLift:'lift',guideHall:'hall',corridor:'hall',corridorStop:'hall',corridorHandoff:'hall',
  receive:'placement',arrival:'placement',helperUnrig:'placement',roomRelease:'placement',
};

// Indoor residential hallway pool: strictly excludes bicycles, scooters, motorcycles, birds, and motor vehicles.
export const CORRIDOR_OBSTACLE_POOL = [
  { dataset: 'p0', id: 'H01', category: 'human', nameKo: '성인 보행자 · 직선 통과', nameEn: 'Adult pedestrian · straight walk', anchorX: 2.05, anchorY: 0 },
  { dataset: 'p0', id: 'H03', category: 'human', nameKo: '성인 보행자 · 멈췄다 재출발', nameEn: 'Adult pedestrian · pause & resume', anchorX: 1.55, anchorY: 0 },
  { dataset: 'p0', id: 'H09', category: 'human', nameKo: '성인 보행자 · 비스듬히 양보', nameEn: 'Adult pedestrian · oblique yield', anchorX: 0.85, anchorY: 0.25 },
  { dataset: 'p0', id: 'H11', category: 'human', nameKo: '아동 보행자 · 옆으로 돌아 지나가기', nameEn: 'Child pedestrian · sidestep pass', anchorX: 1.6, anchorY: 0.2 },
  { dataset: 'p0', id: 'H12', category: 'human', nameKo: '노인 보행자 · 서행 통과', nameEn: 'Senior pedestrian · careful crossing', anchorX: 1.3, anchorY: 0 },
  { dataset: 'p0', id: 'H14', category: 'human', nameKo: '성인 보행자 · 유턴 복귀', nameEn: 'Adult pedestrian · U-turn return', anchorX: 0.4, anchorY: 0.35 },
  { dataset: 'p0', id: 'D01', category: 'dog', nameKo: '반려견(적갈색) · 직진 보행', nameEn: 'Dog (red-brown) · straight walk', anchorX: 0.9, anchorY: 0 },
  { dataset: 'p0', id: 'D02', category: 'dog', nameKo: '반려견(흑색) · 대각선 속보', nameEn: 'Dog (black) · diagonal trot', anchorX: 1.9, anchorY: 0 },
  { dataset: 'p0', id: 'D04', category: 'dog', nameKo: '반려견 · 코너 곡선 주행', nameEn: 'Dog · curved corner turn', anchorX: 0.35, anchorY: 0.45 },
  { dataset: 'p0', id: 'W06', category: 'cart', nameKo: '택배·이사 평판 대차 · 직선 이동', nameEn: 'Flatbed hand-cart · straight roll', anchorX: 1.9, anchorY: 0 },
  { dataset: 'p1', id: 'A11', category: 'cart', nameKo: 'P1 유모차 · 살피며 재출발', nameEn: 'P1 Stroller · pause & resume', anchorX: 2.09, anchorY: 0 },
  { dataset: 'p1', id: 'C01', category: 'human', nameKo: 'P1 상자 운반자 · 상자 들기·내리기', nameEn: 'P1 Box carrier · lift & lower pass', anchorX: 1.14, anchorY: 0 },
  { dataset: 'p1', id: 'C02', category: 'human', nameKo: 'P1 상자 운반자 · 시야 확보 이동', nameEn: 'P1 Box carrier · clear-sight pass', anchorX: 2.1, anchorY: 0 },
  { dataset: 'p1', id: 'D06', category: 'human', nameKo: 'P1 보행자 · 사선 횡단', nameEn: 'P1 Pedestrian · diagonal crossing', anchorX: 1.22, anchorY: -0.46 },
  { dataset: 'p1', id: 'D08', category: 'human', nameKo: 'P1 보행자 · 정지 후 경로 이탈', nameEn: 'P1 Pedestrian · stop & clear lane', anchorX: 1.0, anchorY: 0 },
  { dataset: 'p1', id: 'D15', category: 'dog', nameKo: 'P1 반려견 · 교차 후 측면 이탈', nameEn: 'P1 Dog · side exit crossing', anchorX: 1.67, anchorY: -0.15 },
  { dataset: 'p2', id: 'R01', category: 'human', nameKo: 'P2 입주민 아동 · 책가방 보행', nameEn: 'P2 Resident child · backpack walk', anchorX: 0.71, anchorY: 0 },
  { dataset: 'p2', id: 'R05', category: 'human', nameKo: 'P2 입주민 · 몸 돌려 옆걸음', nameEn: 'P2 Resident · sideways yield', anchorX: 1.58, anchorY: 0 },
  { dataset: 'p2', id: 'R06', category: 'human', nameKo: 'P2 입주민(장신) · 숙인 보행', nameEn: 'P2 Resident (tall) · ducking walk', anchorX: 1.56, anchorY: 0 },
  { dataset: 'p2', id: 'S24', category: 'human', nameKo: 'P2 배송원 · 인사 후 사선 퇴장', nameEn: 'P2 Courier · diagonal exit', anchorX: 0.61, anchorY: 0.4 },
  { dataset: 'p2', id: 'A12', category: 'dog', nameKo: 'P2 반려견 · 방향 전환 정지', nameEn: 'P2 Dog · dash & turn stop', anchorX: 1.79, anchorY: 0 },
  { dataset: 'p2', id: 'E11', category: 'cart', nameKo: 'P2 청소차 · 복도 벽면 밀착 주행', nameEn: 'P2 Cleaning cart · wall-hugging roll', anchorX: 1.41, anchorY: -0.19 },
  { dataset: 'p2', id: 'E27', category: 'cart', nameKo: 'P2 배송차 · 합류 전 일시정지', nameEn: 'P2 Delivery cart · merge pause', anchorX: 0.99, anchorY: -0.08 },
];

export const WALKWAY_OBSTACLE_POOL = [
  { dataset: 'p0', id: 'W01', category: 'bicycle', nameKo: '자전거 · 단지 보행로 감속 주행', nameEn: 'Bicycle · complex path glide & brake', anchorX: 4.5, anchorY: 0 },
  { dataset: 'p0', id: 'H01', category: 'human', nameKo: '단지 보행자 · 직선 통과', nameEn: 'Pedestrian · straight walk', anchorX: 2.05, anchorY: 0 },
  { dataset: 'p0', id: 'H11', category: 'human', nameKo: '아동 보행자 · 옆으로 통과', nameEn: 'Child pedestrian · sidestep pass', anchorX: 1.6, anchorY: 0.2 },
  { dataset: 'p0', id: 'H12', category: 'human', nameKo: '노인 보행자 · 서행 통과', nameEn: 'Senior pedestrian · careful walk', anchorX: 1.3, anchorY: 0 },
  { dataset: 'p0', id: 'D02', category: 'dog', nameKo: '반려견 · 단지 내 속보 횡단', nameEn: 'Dog · diagonal crossing', anchorX: 1.9, anchorY: 0 },
  { dataset: 'p0', id: 'W06', category: 'cart', nameKo: '택배 대차 · 단지 보행로 이동', nameEn: 'Delivery cart · outdoor path', anchorX: 1.9, anchorY: 0 },
  { dataset: 'p1', id: 'B18', category: 'bicycle', nameKo: 'P1 자전거 · 코너 진입 감속', nameEn: 'P1 Bicycle · corner glide', anchorX: 7.82, anchorY: 0 },
  { dataset: 'p1', id: 'B19', category: 'bicycle', nameKo: 'P1 자전거 · 보행자 양보 후 합류', nameEn: 'P1 Bicycle · yield & merge', anchorX: 2.83, anchorY: 0.02 },
  { dataset: 'p1', id: 'A11', category: 'cart', nameKo: 'P1 유모차 · 단지 보행로 이동', nameEn: 'P1 Stroller · walkway pass', anchorX: 2.09, anchorY: 0 },
  { dataset: 'p1', id: 'D14', category: 'dog', nameKo: 'P1 반려견 · 보행로 회차 횡단', nameEn: 'P1 Dog · outdoor return cross', anchorX: 2.66, anchorY: 0.18 },
  { dataset: 'p2', id: 'A17', category: 'bird', nameKo: 'P2 비둘기 · 선회 후 착지', nameEn: 'P2 Pigeon · circling landing', anchorX: 1.15, anchorY: 0.08 },
  { dataset: 'p2', id: 'A20', category: 'bird', nameKo: 'P2 비둘기 · 낮게 횡단 탐색', nameEn: 'P2 Pigeon · low crossing forage', anchorX: 2.03, anchorY: 0.2 },
  { dataset: 'p2', id: 'E01', category: 'cart', nameKo: 'P2 이동 판매차 · 단지 보행로 통과', nameEn: 'P2 Vendor cart · complex walkway', anchorX: 1.51, anchorY: 0 },
];

function mulberry32(seed) {
  let a = (seed >>> 0) || 12107;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function planRealisticObstacles(seed, segments) {
  const rng = mulberry32(seed);
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const rand = (lo, hi) => lo + (hi - lo) * rng();
  const planned = [];

  // 1. Upper-floor indoor residential corridor(s) — strictly exclude bicycles & motor vehicles
  const corridors = segments.filter(seg => seg.zone === 'corridor' && seg.length >= 9);
  for (const seg of corridors) {
    const count = rng() < 0.45 ? 3 : 2;
    const humans = CORRIDOR_OBSTACLE_POOL.filter(o => o.category === 'human');
    const others = CORRIDOR_OBSTACLE_POOL.filter(o => o.category !== 'human');
    const chosen = [pick(humans), pick(others)];
    while (chosen.length < count) {
      const candidate = pick(CORRIDOR_OBSTACLE_POOL);
      if (!chosen.some(c => c.id === candidate.id && c.dataset === candidate.dataset)) chosen.push(candidate);
    }
    const stations = [];
    const span = Math.max(4.5, seg.length - 5.2);
    const slot = span / count;
    for (let i = 0; i < count; i++) {
      const lo = 4.2 + i * slot + (i === 0 ? 0 : 0.35);
      const hi = Math.min(seg.length - 2.2, 4.2 + (i + 1) * slot - 0.55);
      stations.push(Number(rand(lo, Math.max(lo + 0.15, hi)).toFixed(2)));
    }
    for (let i = 0; i < count; i++) {
      const entry = chosen[i];
      planned.push({
        ...entry,
        zone: 'corridor',
        action: seg.action,
        segmentIndex: seg.segmentIndex,
        chapterIndex: seg.chapterIndex,
        x0: seg.x0,
        y0: seg.y0,
        x1: seg.x1,
        y1: seg.y1,
        z: seg.z,
        length: seg.length,
        station: stations[i],
        side: rng() < 0.5 ? 1 : -1,
        relAngle: Number(rand(0.85, 1.35).toFixed(3)),
      });
    }
  }

  // 2. Outdoor complex walkway (>= 7.5 m straight leg) — permits pedestrians, dogs, carts, and bicycles
  const walkways = segments
    .filter(seg => seg.zone === 'walkway' && seg.length >= 7.5)
    .sort((a, b) => b.length - a.length);
  if (walkways.length > 0) {
    const seg = walkways[0];
    const bikes = WALKWAY_OBSTACLE_POOL.filter(o => o.category === 'bicycle');
    const nonBikes = WALKWAY_OBSTACLE_POOL.filter(o => o.category !== 'bicycle');
    const entry = rng() < 0.38 ? pick(bikes) : pick(nonBikes);
    const station = Number(rand(3.6, Math.max(3.8, seg.length - 2.6)).toFixed(2));
    planned.push({
      ...entry,
      zone: 'walkway',
      action: seg.action,
      segmentIndex: seg.segmentIndex,
      chapterIndex: seg.chapterIndex,
      x0: seg.x0,
      y0: seg.y0,
      x1: seg.x1,
      y1: seg.y1,
      z: seg.z,
      length: seg.length,
      station,
      side: rng() < 0.5 ? 1 : -1,
      relAngle: Number(rand(0.88, 1.32).toFixed(3)),
    });
  }

  return planned;
}

function localSeparation(actor, t, ux, uy, x0, y0, z0, swept, parked) {
  let gLower = Infinity, gLoad = Infinity, pLower = Infinity, pLoad = Infinity;
  const min = new T.Vector3(), max = new T.Vector3(), localBox = new T.Box3();
  const [swLower, swLoad] = swept;
  const [pkLower, pkLoad] = parked;
  const sep = (a, b) => Math.hypot(
    Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x),
    Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y),
    Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z)
  );
  actor.scan(t, b => {
    let sx0 = Infinity, sx1 = -Infinity, sy0 = Infinity, sy1 = -Infinity;
    for (const bx of [b.min.x, b.max.x]) {
      for (const by of [b.min.y, b.max.y]) {
        const dx = bx - x0, dy = by - y0;
        const s = dx * ux + dy * uy;
        const lat = -dx * uy + dy * ux;
        if (s < sx0) sx0 = s;
        if (s > sx1) sx1 = s;
        if (lat < sy0) sy0 = lat;
        if (lat > sy1) sy1 = lat;
      }
    }
    min.set(sx0, sy0, b.min.z);
    max.set(sx1, sy1, b.max.z);
    localBox.set(min, max);
    gLower = Math.min(gLower, sep(localBox, swLower));
    gLoad = Math.min(gLoad, sep(localBox, swLoad));
    pLower = Math.min(pLower, sep(localBox, pkLower));
    pLoad = Math.min(pLoad, sep(localBox, pkLoad));
  });
  return { gLower, gLoad, pLower, pLoad };
}

// The upright bed follows -X on the landing when spec is omitted, or an arbitrary
// straight corridor/walkway segment when spec is provided.
export function crossing(actor, lane, spec = null){
  if (spec) {
    const ux = (spec.x1 - spec.x0) / spec.length;
    const uy = (spec.y1 - spec.y0) / spec.length;
    const segYaw = Math.atan2(uy, ux);
    const stop = Math.max(2.6, Math.min(spec.length - 1.5, spec.station - 2.88));
    const vehicleLocal = (s0, s1) => [
      prism(s0, s1, 0, .64, spec.z, spec.z + .42),
      prism(s0 + .19, s1 - .19, 0, .33, spec.z + .18, spec.z + 2.14),
    ];
    const swept = vehicleLocal(Math.max(.2, stop - 1.32), Math.min(spec.length, spec.station + 2.4));
    const parked = vehicleLocal(Math.max(.2, stop - 1.32), stop + 1.32);
    const px = spec.x0 + ux * spec.station;
    const py = spec.y0 + uy * spec.station;

    const attempts = [
      { relAngle: spec.relAngle, ax: spec.anchorX, ay: spec.anchorY },
      { relAngle: Math.PI / 2, ax: spec.anchorX, ay: spec.anchorY },
      { relAngle: Math.PI / 2, ax: spec.anchorX * 0.75, ay: 0 },
      { relAngle: 1.15, ax: spec.anchorX * 0.55, ay: 0 },
      { relAngle: Math.PI / 2, ax: 0.2, ay: 0 },
    ];

    for (const att of attempts) {
      const worldAngle = segYaw + spec.side * att.relAngle;
      const ca = Math.cos(worldAngle), sa = Math.sin(worldAngle);
      actor.root.rotation.z = worldAngle;
      actor.root.position.set(
        px - (att.ax * ca - att.ay * sa),
        py - (att.ax * sa + att.ay * ca),
        spec.z
      );
      let first, last, lower = Infinity, load = Infinity;
      const steps = Math.ceil(actor.duration * 60);
      for (let i = 0; i <= steps; i++) {
        const t = Math.min(i / 60, actor.duration);
        const r = localSeparation(actor, t, ux, uy, spec.x0, spec.y0, spec.z, swept, parked);
        if (Math.min(r.gLower, r.gLoad) <= .35) {
          first ??= t;
          last = t;
        }
        lower = Math.min(lower, r.pLower);
        load = Math.min(load, r.pLoad);
      }
      if (first != null && last < actor.duration && Math.min(lower, load) > 0.02) {
        actor.root.visible = false;
        const materials = new Map();
        actor.root.traverse(o => { if (o.isMesh) materials.set(o.material, o.material.opacity); });
        return {
          id: actor.id,
          category: spec.category,
          nameKo: spec.nameKo,
          nameEn: spec.nameEn,
          zone: spec.zone,
          action: spec.action,
          segmentIndex: spec.segmentIndex,
          chapterIndex: spec.chapterIndex,
          segmentLength: spec.length,
          station: spec.station,
          angleDeg: Math.round((worldAngle * 180) / Math.PI),
          stop, first, last, lower, load, duration: actor.duration, root: actor.root,
          draw(t) {
            actor.root.visible = t >= 0 && t < actor.duration;
            if (!actor.root.visible) return;
            actor.pose(t);
            const opacity = smooth(clamp(Math.min(t, actor.duration - t) / .28, 0, 1));
            for (const [mat, alpha] of materials) {
              const transparent = opacity * alpha < 1;
              if (mat.transparent !== transparent) {
                mat.transparent = transparent;
                mat.depthWrite = !transparent;
                mat.needsUpdate = true;
              }
              mat.opacity = opacity * alpha;
            }
          },
        };
      }
    }
    actor.root.visible = false;
    return null;
  }

  const {x,y,z}=lane;
  const person=actor.id==='H01';
  const station=person?7:10.65,stop=station-2.88;
  const angle=person?1.01:-.98;
  const offset=person?2.04:1.9;
  actor.root.rotation.z=angle;
  actor.root.position.set(x-station-offset*Math.cos(angle),y-offset*Math.sin(angle),z);
  // Conservative envelopes for the 1.2.5 rig and upright strapped bed.
  const vehicle=(front,back)=>[
    prism(front,back,y,.64,z,z+.42),
    prism(front+.19,back-.19,y,.33,z+.18,z+2.14),
  ];
  const swept=vehicle(x-station-2.4,x-stop+1.32);
  const parked=vehicle(x-stop-1.32,x-stop+1.32);
  let first,last,lower=Infinity,load=Infinity;
  for(let i=0;i<=Math.ceil(actor.duration*120);i++){
    const t=Math.min(i/120,actor.duration);
    const gap=clearances(actor,t,...swept);
    if(Math.min(gap.lower,gap.load)<=.35){
      first??=t;
      last=t;
    }
    const rest=clearances(actor,t,...parked);
    lower=Math.min(lower,rest.lower);
    load=Math.min(load,rest.load);
  }
  if(first==null||last>=actor.duration)throw Error('Unresolved P0 crossing '+actor.id);
  actor.root.visible=false;
  const materials=new Map();
  actor.root.traverse(o=>{if(o.isMesh)materials.set(o.material,o.material.opacity)});
  return {id:actor.id,stop,first,last,lower,load,duration:actor.duration,root:actor.root,
    draw(t){
      actor.root.visible=t>=0&&t<actor.duration;
      if(!actor.root.visible)return;
      actor.pose(t);
      const opacity=smooth(clamp(Math.min(t,actor.duration-t)/.28,0,1));
      for(const [mat,alpha] of materials){
        const transparent=opacity*alpha<1;
        if(mat.transparent!==transparent){
          mat.transparent=transparent;
          mat.depthWrite=!transparent;
          mat.needsUpdate=true;
        }
        mat.opacity=opacity*alpha;
      }
    }};
}

function summary(key,start){
  return {key,start,peak:0,peakTime:start,angle:0,rms:0,weight:0,sum:0,wait:0,issues:[]};
}
function add(row,t,error,angle,dt){
  if(error>row.peak){row.peak=error;row.peakTime=t}
  row.angle=Math.max(row.angle,angle);
  row.sum+=error*error*dt;
  row.weight+=dt;
}

// Compute one repeatable closed-loop run before drawing. "time" addresses
// the source animation. "at" is the player's clock. The model clock slows
// the compressed movements to the stated velocity caps. The actuator has
// first-order lag, velocity feedforward and proportional position feedback.
// It follows the supplied track, without solving lateral or contact dynamics.
export function simulate({duration,chapters,measure,issues={},crossings=[]}){
  const rows=[],timeline=[],events=[],schedule=[],total=summary('all',0);
  let row,at=0;
  function point(time,error=0,angle=0,dt=0){
    if(!Number.isFinite(error+angle+time+at))throw Error('Invalid drive sample');
    if(dt>0){add(row,at,error,angle,dt);add(total,at,error,angle,dt)}
    timeline.push({at,time,error,angle,key:row.key});
  }
  function run(action,span,source,skip=false){
    const vehicle=action==='departure'||action==='approach';
    const speed=action==='road'?11.1:vehicle?3.2:['ladder','elevator'].includes(action)?1:.45;
    const n=Math.max(1,Math.ceil(span*60));
    const refs=[],start=at;
    let distance=0;
    for(let i=0;i<=n;i++){
      const time=source(i/n);
      const {position,quaternion}=measure(time,action);
      if(i){
        const prev=refs[i-1];
        // One metre of virtual lever arm keeps a pure turn controllable.
        distance+=Math.hypot(position.distanceTo(prev.position),quaternion.angleTo(prev.quaternion));
      }
      refs.push({time,position,quaternion,distance});
    }
    if(skip||distance<.00001){
      point(refs[0].time,null,null);
      at+=span;
      point(refs[n].time,null,null);
      return;
    }
    // Forward and backward passes ensure room to accelerate and brake.
    // A fifth of the speed limit is reserved for feedback correction.
    const accel=action==='road'?1.5:vehicle?.9:.45;
    const limits=new Float64Array(n+1);
    for(let i=1;i<n;i++){
      const ds=refs[i].distance-refs[i-1].distance;
      limits[i]=Math.min(.8*speed,ds*n/span,Math.sqrt(limits[i-1]**2+2*accel*ds));
    }
    for(let i=n-1;i>0;i--){
      const ds=refs[i+1].distance-refs[i].distance;
      limits[i]=Math.min(limits[i],Math.sqrt(limits[i+1]**2+2*accel*ds));
    }
    let s=0,v=0,j=0;
    const pos=new T.Vector3(),q=new T.Quaternion();
    point(refs[0].time);
    for(let i=1;i<=n;i++){
      const a=refs[i-1],b=refs[i],ds=b.distance-a.distance;
      const va=limits[i-1],vb=limits[i];
      const dt=va+vb?2*ds/(va+vb):Math.max(span/n,2*Math.sqrt(ds/accel));
      const count=Math.ceil(dt/.02),step=dt/count;
      const slope=(vb-va)/dt;
      for(let k=0;k<count;k++){
        const elapsed=k*step;
        const mid=elapsed+.5*step;
        const target=a.distance+(va+vb?elapsed*(va+.5*slope*elapsed):ds*k/count);
        const demand=clamp((va+vb?va+slope*mid:ds/dt)+1.8*(target-s),0,speed);
        v+=(demand-v)*(1-Math.exp(-step/.12));
        s=Math.min(distance,s+v*step);
      }
      at=start+span*i/n;
      while(j<n-1&&refs[j+1].distance<s)j++;
      const lo=refs[j],hi=refs[j+1];
      const f=clamp((s-lo.distance)/Math.max(1e-12,hi.distance-lo.distance),0,1);
      const settled=Math.abs(b.distance-s)<1e-8;
      const time=Math.max(timeline.at(-1).time,settled?b.time:lerp(lo.time,hi.time,f));
      const error=1000*pos.copy(lo.position).lerp(hi.position,f).distanceTo(b.position);
      const angle=q.copy(lo.quaternion).slerp(hi.quaternion,f).angleTo(b.quaternion)*180/Math.PI;
      point(time,error,angle,dt);
    }
    // Brake to the waypoint before permitting the next transfer. Do not
    // turn a residual error into a fictitious successful final sample.
    for(let i=0;distance-s>.00001&&i<300;i++){
      const dt=.02;
      v+=(Math.min(speed,1.8*(distance-s))-v)*(1-Math.exp(-dt/.12));
      s=Math.min(distance,s+v*dt);
      while(j<n-1&&refs[j+1].distance<s)j++;
      const lo=refs[j],hi=refs[j+1];
      const f=clamp((s-lo.distance)/Math.max(1e-12,hi.distance-lo.distance),0,1);
      at+=dt/10;
      point(lerp(lo.time,hi.time,f),1000*pos.copy(lo.position).lerp(hi.position,f).distanceTo(refs[n].position),
        q.copy(lo.quaternion).slerp(hi.quaternion,f).angleTo(refs[n].quaternion)*180/Math.PI,dt);
    }
    if(distance-s>.00001)row.issues.push('settle');
  }
  const hasTargeted = crossings.some(c => c.chapterIndex != null);
  for(let i=0;i<chapters.length;i++){
    const {action,time,scripted}=chapters[i];
    const span=(chapters[i+1]?.time??duration)-time;
    const key=action==='arrive'&&row?.key==='approach'?'unload':groups[action]??row?.key;
    if(key!==row?.key){row=summary(key,at);rows.push(row)}
    if(issues[action]&&!row.issues.includes(issues[action]))row.issues.push(issues[action]);
    schedule.push({action,time:at});
    const chapterCrossings = hasTargeted
      ? crossings.filter(c => c.chapterIndex === i).sort((a, b) => a.stop - b.stop)
      : (action === 'corridor' ? crossings : []);
    if(!chapterCrossings.length){
      run(action,span,f=>time+f*span,scripted||['entryGap','levelGap','separate'].includes(action));
      continue;
    }
    // Split the path at observed conflict zones, easing to rest before
    // the first occupied sample. Re-arm only after 600 ms clear.
    let from=0;
    for(const item of [...chapterCrossings,null]){
      const segLen = item?.segmentLength ?? 16;
      const to = item ? clamp(item.stop / segLen, from + .04, .94) : 1;
      const part=span*(to-from);
      run(action,part,f=>time+span*inverse(lerp(from,to,smooth(f))));
      if(item){
        const hold=at,wait=item.last-item.first+.6;
        const start=hold-item.first;
        at+=wait;
        events.push({
          id:item.id,
          category:item.category??(item.id==='H01'?'human':'dog'),
          nameKo:item.nameKo,
          nameEn:item.nameEn,
          zone:item.zone??'corridor',
          action:item.action??action,
          station:item.station,
          angleDeg:item.angleDeg,
          start,hold,clear:start+item.last,resume:at,end:Math.max(at,start+item.duration),
          lower:item.lower,load:item.load
        });
        if(Math.min(item.lower,item.load)<=0)row.issues.push('contact');
        row.wait+=wait;
        total.wait+=wait;
        point(time+span*inverse(to),0,0);
      }
      from=to;
    }
  }
  for(const r of [total,...rows])r.rms=r.weight?Math.sqrt(r.sum/r.weight):null;
  function sample(t){
    t=clamp(t,0,at);
    let lo=0,hi=timeline.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(timeline[mid].at<=t)lo=mid;else hi=mid;
    }
    const a=timeline[lo],b=timeline[hi],f=clamp((t-a.at)/Math.max(1e-12,b.at-a.at),0,1);
    const event=events.find(v=>v.start<=t&&t<v.end);
    const mix=key=>a[key]==null||b[key]==null?null:lerp(a[key],b[key],f);
    const waiting=!!event&&event.hold<=t&&t<event.resume;
    return {time:waiting?a.time:lerp(a.time,b.time,f),key:a.key,error:mix('error'),angle:mix('angle'),event,waiting};
  }
  return {duration:at,chapters:schedule,rows,total,events,sample};
}
