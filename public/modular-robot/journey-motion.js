// Metres, Z up. The reference paths identify rooms, not collision-free trajectories.
// Each entry identifies the living-room waypoint and doors in order from the bedroom.
const layouts = {
  apgujeong: [4, '03', '01'],
  bangbae_grand_xi: [4, '02', '01'],
  eunma: [5, '02', '01'],
  hannam: [3, '03', '01'],
  jamsil: [5, '02', '01'],
  mokdong: [4, null, '01'],
  olympic: [2, '02', '01'],
  onebailey: [4, '05', '02'],
  towerpalace: [5, '07', '06', '01'],
};
const step = .025;
const margin = .012;
const quarter = Math.PI / 2;
const deck = .134;
const stroke = .020;
export const rail = .016;
export const post = .025;

export function cargoSize([width, depth, height]) {
  return {length: Math.max(width, depth), span: Math.min(width, depth), height,
    offset: depth > width ? -quarter : 0};
}

export function bounds([id, c, h, axes]) {
  const extent = i => Math.abs(axes[i]) * h[0] + Math.abs(axes[i+1]) * h[1] + Math.abs(axes[i+2]) * h[2];
  const x = extent(0), y = extent(3), z = extent(6);
  return {id, x0:c[0]-x, x1:c[0]+x, y0:c[1]-y, y1:c[1]+y, z0:c[2]-z, z1:c[2]+z};
}

// The four 320 × 234 mm modules stay upright. The conceptual cross rails
// span the loaded width. Lift and roll are independent of planar heading.
export function envelope(size, tilt, lift = stroke) {
  const {length, span, height} = size;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const rise = (span + 2*rail) * s + (height + rail) * c;
  const edge = ((span + 2*rail) * c + (height + rail) * s)/2;
  const bottom = deck + lift;
  return {
    length: Math.max(.68, length),
    width: Math.max(.52, (edge+post)*2),
    edge,
    top: bottom + rise, center: bottom + rise / 2, bottom,
  };
}

function sweptRoll(size, tilt) {
  const span = size.span + 2*rail, height = size.height + rail;
  const widest = envelope(size, Math.min(tilt, Math.atan2(height,span)));
  const tallest = envelope(size, Math.min(tilt, Math.atan2(span,height)));
  return {...widest, top:tallest.top};
}

function footprint(shape, turned) {
  const x = shape.length / 2, y = shape.width / 2;
  return turned ? [y,x] : [x,y];
}

// First entry into the Minkowski-expanded room geometry. This checks the
// entire translation, including thin skins between playback frames.
function hit(boxes, a, b, [rx,ry], top, bottom = 0, gap = margin) {
  const dx = b.x-a.x, dy = b.y-a.y;
  let first = null;
  for (const box of boxes) {
    if (box.z1 <= bottom + 1e-7 || box.z0 > top + gap) continue;
    const x0 = box.x0-rx-gap-a.x, x1 = box.x1+rx+gap-a.x;
    const y0 = box.y0-ry-gap-a.y, y1 = box.y1+ry+gap-a.y;
    if (x0 > Math.max(dx,0) || x1 < Math.min(dx,0) || y0 > Math.max(dy,0) || y1 < Math.min(dy,0)) continue;
    const start = Math.max(0, dx ? (dx>0 ? x0 : x1)/dx : 0, dy ? (dy>0 ? y0 : y1)/dy : 0);
    const end = Math.min(1, dx ? (dx>0 ? x1 : x0)/dx : 1, dy ? (dy>0 ? y1 : y0)/dy : 1);
    if (start <= end && (!first || start < first.t)) first = {id:box.id, t:start};
  }
  return first;
}

// Rasterize forbidden centres for two headings. A stationary quarter turn
// requires the full swept diameter. Every route shortcut is swept again.
function gridFor(site, boxes, carried, roll) {
  const xs = site.route.map(p=>p[0]), ys = site.route.map(p=>p[1]);
  const left = Math.min(...xs)-1.4, low = Math.min(...ys)-1.4;
  const cols = Math.ceil((Math.max(...xs)+1.4-left)/step);
  const rows = Math.ceil((Math.max(...ys)+1.4-low)/step);
  const count = rows * cols;
  const flags = new Uint8Array(count);
  const radius = Math.hypot(carried.length, carried.width)/2;
  const floor = 32, turn = 4;
  // Thousands of overlapping trim and panel boxes share cells. Add each
  // rectangle at its four corners, then take a 2D prefix sum once per mask.
  const stride = cols+1;
  const difference = new Int32Array((rows+1)*stride);
  function paint(mask, rx, ry, top) {
    difference.fill(0);
    for (const box of boxes) {
      if (mask===floor) {
        if (box.z1<=-.11 || box.z1>1e-7) continue;
      } else if (box.z1<=1e-7 || box.z0>top+margin) continue;
      const x0 = Math.max(0, Math.ceil((box.x0-rx-left)/step));
      const x1 = Math.min(cols, Math.floor((box.x1+rx-left)/step)+1);
      const y0 = Math.max(0, Math.ceil((box.y0-ry-low)/step));
      const y1 = Math.min(rows, Math.floor((box.y1+ry-low)/step)+1);
      if (x0>=x1 || y0>=y1) continue;
      difference[y0*stride+x0]++;
      difference[y0*stride+x1]--;
      difference[y1*stride+x0]--;
      difference[y1*stride+x1]++;
    }
    for (let y=0; y<rows; y++) {
      let sum = 0;
      for (let x=0; x<cols; x++) {
        const i = y*stride+x;
        sum += difference[i];
        difference[i] = sum+(y ? difference[i-stride] : 0);
        if (difference[i]) flags[y*cols+x] |= mask;
      }
    }
  }
  paint(floor,0,0,0);
  paint(turn,radius+margin,radius+margin,carried.top);
  for (const [shape,mask] of [[carried,1],[roll,8]]) {
    const [x,y] = footprint(shape,false);
    paint(mask,x+margin,y+margin,shape.top);
    paint(mask*2,y+margin,x+margin,shape.top);
  }
  const point = i => ({
    x: left + (i%cols)*step,
    y: low + Math.floor((i%count)/cols)*step,
    yaw: i>=count ? quarter : 0,
  });
  const free = (p, heading) => (flags[p] & (floor | (1 << heading))) === floor;
  function supported(a,b) {
    const steps = Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(step/2));
    for (let i=1; i<steps; i++) {
      const x = Math.round((a.x+(b.x-a.x)*i/steps-left)/step);
      const y = Math.round((a.y+(b.y-a.y)*i/steps-low)/step);
      if (!(flags[y*cols+x] & floor)) return false;
    }
    return true;
  }
  function nearest(target, limit, test, preferred) {
    let best = -1, distance = limit;
    for (let p=0; p<count; p++) {
      const dx = left + (p%cols)*step-target[0];
      const dy = low + Math.floor(p/cols)*step-target[1];
      if (Math.abs(dx)>distance || Math.abs(dy)>distance) continue;
      const d = Math.hypot(dx,dy);
      if (d > distance) continue;
      for (const heading of [preferred,1-preferred]) {
        const i = p + heading*count;
        if (test(i,p,heading)) {
          best = i;
          distance = d;
          break;
        }
      }
    }
    return best;
  }
  function search(origin, goal, preferred, doors) {
    const canRoll = (p,h) => free(p,h) && !(flags[p] & (8 << h));
    const first = nearest(origin,.75,(_,p,h)=>canRoll(p,h),preferred);
    if (first < 0) return {points:[], status:'start'};
    const parent = new Int32Array(count*2).fill(-1);
    const queue = new Int32Array(count*2);
    let tail = 0;
    function visit(i) {
      if (parent[i] !== -1 || !free(i%count, i>=count ? 1 : 0)) return;
      parent[i] = current;
      queue[tail++] = i;
    }
    let current = first;
    visit(first);
    for (let n=0; n<tail; n++) {
      current = queue[n];
      const p = current%count;
      if (p%cols) visit(current-1);
      if (p%cols < cols-1) visit(current+1);
      if (p>=cols) visit(current-cols);
      if (p<count-cols) visit(current+cols);
      if (!(flags[p] & turn)) visit(current>=count ? p : p+count);
    }
    const end = nearest(goal,.65,(i,p,h)=>parent[i]!==-1 && canRoll(p,h),preferred);
    let target = end;
    let obstruction;
    if (end < 0) {
      // Approach the first inaccessible opening from the reachable side.
      for (const door of [...doors,goal]) {
        const aligned = nearest(door,2.5,(i,_,heading)=>heading===door[2] && parent[i]!==-1,preferred);
        const closest = aligned>=0 ? aligned : nearest(door,Infinity,i=>parent[i]!==-1,preferred);
        const p = point(closest);
        const block = hit(boxes,p,{x:door[0],y:door[1]},footprint(carried,p.yaw),carried.top);
        if (block || door === goal) {
          target = closest;
          obstruction = block?.id;
          break;
        }
      }
    }
    const path = [];
    for (let i=target; ; i=parent[i]) {
      path.push(point(i));
      if (i===first) break;
    }
    path.reverse();
    const points = [path[0]];
    for (let i=0; i<path.length-1;) {
      const a = path[i];
      let j = i+1;
      if (a.yaw===path[j].yaw) {
        while (j+1<path.length && a.yaw===path[j+1].yaw) j++;
        // Prefer the longest visible straight run. Binary search avoids a
        // scan over every grid cell along a long, obstructed corridor.
        let near = i+1, far = j;
        while (near < far) {
          const mid = Math.ceil((near+far)/2);
          if (!supported(a,path[mid]) || hit(boxes,a,path[mid],footprint(carried,a.yaw),carried.top)) far = mid-1;
          else near = mid;
        }
        j = near;
      }
      points.push(path[j]);
      i = j;
    }
    return {points, status:end<0 ? 'blocked' : 'clear', obstruction};
  }
  return search;
}

function timeline(points, status, obstruction, size, survey = false) {
  const segments = [];
  let duration = 0;
  for (let i=1; i<points.length; i++) {
    const a = points[i-1], b = points[i];
    const distance = Math.hypot(b.x-a.x,b.y-a.y);
    const tilt = b.tilt-a.tilt, yaw = b.yaw-a.yaw;
    const rise = b.lift-a.lift;
    const seconds = Math.max(distance/.54, Math.abs(tilt)/.55, Math.abs(yaw)/.68, Math.abs(rise)/.025);
    if (seconds < 1e-6) continue;
    const action = tilt ? (tilt>0 ? 'tilt' : 'restore') : yaw ? 'turn' : rise ? (rise>0 ? 'lift' : 'lower') : 'move';
    segments.push({a,b,start:duration,seconds,action});
    duration += seconds;
  }
  return {points,segments,status,obstruction,duration,size,survey};
}

export function poseAt(plan, time) {
  if (!plan.points.length) return null;
  const segment = plan.segments.find(s=>time<s.start+s.seconds-1e-7);
  if (!segment) return {...plan.points.at(-1),action:plan.status};
  const {a,b,start,seconds,action} = segment;
  const t = Math.max(0,(time-start)/seconds);
  const f = t*t*(3-2*t);
  const interpolate = key => a[key]+(b[key]-a[key])*f;
  return {x:interpolate('x'),y:interpolate('y'),yaw:interpolate('yaw'),
    tilt:interpolate('tilt'),lift:interpolate('lift'),action};
}

function referencePlan(site, boxes, size, trial) {
  const yaw = trial.yaw_deg*Math.PI/180-size.offset;
  const half = footprint({length:size.length,width:size.span},Math.abs(Math.sin(yaw))>.5);
  const {first_block:block} = trial;
  const route = site.route.slice(0,block ? block.segment+1 : undefined);
  if (block) route.push(block.position_m);
  const points = [];
  for (const [x,y] of route) {
    const b = {x,y,yaw,tilt:0,lift:0};
    const a = points.at(-1) ?? b;
    const collision = hit(boxes,a,b,half,size.height+.016,.016,.002);
    if (collision) {
      const t = Math.max(0,collision.t-.001);
      if (t>0) points.push({...a,x:a.x+(x-a.x)*t,y:a.y+(y-a.y)*t});
      return timeline(points,points.length ? 'blocked':'start',collision.id,size,true);
    }
    points.push(b);
  }
  return timeline(points,block ? 'blocked':'clear',block?.geom,size,true);
}

export function planJourney(site, boxes, item, location, mode, inbound, trial) {
  const size = cargoSize(item.mesh_size_m);
  if (mode==='reference') return referencePlan(site,boxes,size,trial);
  const [living,...names] = layouts[location];
  const elevator = mode==='elevator';
  if (!elevator) names.pop();
  const doors = names.map(name => {
    // Mokdong has a fixed opening, without a replaceable D41 leaf.
    if (!name) return [site.route[2][0],3.25,1];
    const [,c,h] = site.doors[0].find(([id])=>id==='D41_'+name+'_header_000');
    return [c[0],c[1],h[0]>h[1] ? 1 : 0];
  });
  if (inbound) doors.reverse();
  const outside = elevator ? site.route.at(-1) : site.route[living];
  const origin = inbound ? outside : site.route[0];
  const goal = inbound ? site.route[0] : outside;
  const tilt = size.span>.68 && size.span>size.height ? quarter : 0;
  const carried = envelope(size,tilt);
  const roll = sweptRoll(size,tilt);
  const search = gridFor(site,boxes,carried,roll);
  const {points, status, obstruction} = search(origin,goal,doors[0][2],doors);
  if (!points.length) return {...timeline([],status,obstruction,size),origin};
  const first = points[0], last = points.at(-1);
  const steps = [{...first,tilt:0,lift:0},{...first,tilt:0,lift:stroke},
    ...points.map(p=>({...p,tilt,lift:stroke}))];
  if (status==='clear') steps.push({...last,tilt:0,lift:stroke},{...last,tilt:0,lift:0});
  return {...timeline(steps,status,obstruction,size),doorAxis:doors[0][2]};
}
