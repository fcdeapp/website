// A shared Z-up world in metres. The two site origins are placed along a
// schematic road. Inside either site all coordinates are in its source frame.
export const hannam = [-30.44,-41,3.2];
export const bangbae = [0,0,12];
export const speed = 5;
export const toRad = Math.PI/180;
const ease = t => t*t*(3-2*t);
export const mix = (a,b,t) => a+(b-a)*t;
export const ramp = (t,a,b) => ease(Math.min(1,Math.max(0,(t-a)/(b-a))));
export const bridge = x => .036*ramp(x,14.8,16.8)*ramp(x,22.25,20.25);
export const isCabin = id => /H20015(5[1-9]|60|61)(_|$)/.test(id);
export const sash = id => /^B20005(7[89]|8[012])$/.test(id);

// End states include the moving equipment. Scrubbing and playing sample the
// same function, so the carrier never reparents or jumps at a handoff.
export function transferPath(start,finish) {
  const segments = [];
  let previous = {...start,table:0,ladder:0,truck:-10.5,gate:.82,extension:0,
    cabin:0,doors:0,range:6.6,angle:-.43,elevation:0,pitch:0};
  let clock = 0;
  function move(action,seconds,changes) {
    const next = {...previous,...changes};
    segments.push({action,from:previous,to:next,seconds,start:clock});
    clock += seconds;
    previous = next;
  }
  const [hx,hy,hz] = hannam;
  // The removable sash is out. Retain the 528 mm sill, jambs and header.
  move('align',1.5,{x:5.5,y:2.34,yaw:0,range:7,angle:-.95});
  move('turn',2,{yaw:-90,angle:-1.95});
  move('align',1.5,{x:5.06,y:1.58,angle:-2.28});
  move('restore',2.2,{roll:0});
  move('lower',1.3,{axis:.43,range:8});
  move('table',1.6,{z:12.60,table:.60,angle:-2.42});
  move('window',3.3,{y:-1.68,range:10.5,angle:-2.28,elevation:-.23});
  move('ladder',6.8,{y:-7.5,z:.82,ladder:1,range:15,angle:-2.88,elevation:-.15});
  move('loading',2.7,{y:-10.5,range:10,angle:-3.45,elevation:0});
  move('road',6.8,{y:-41,truck:-41,range:12,angle:-3.75});
  move('gate',1.2,{extension:1,angle:-3.4});
  move('unload',2.5,{y:-38,range:9});
  move('gate',1.4,{gate:0,z:0,angle:-2.65});
  move('turn',2,{yaw:0,angle:-1.85});
  move('lift',1.5,{axis:1.005});
  move('tilt',2.2,{roll:90,angle:-1.06});
  move('lobby',5.4,{x:hx+25.05,y:hy+3,range:7.8,angle:-.92});
  move('turn',2.1,{yaw:90,doors:1,angle:-1.05});
  move('boarding',3.5,{y:hy+6.38,range:6.6,angle:-1.4});
  // Align diagonally to clear the rear handrail and the closed landing.
  move('boarding',1.25,{x:hx+25.11,y:hy+6.47,yaw:60});
  move('doors',1.05,{doors:0,range:10.5,angle:-1.15,elevation:-.29});
  move('elevator',3.9,{cabin:hz,z:hz,angle:-1.95});
  move('doors',1.05,{doors:1,range:7.2,elevation:0});
  move('exit',1.25,{x:hx+25.05,y:hy+6.38,yaw:90});
  move('exit',3.5,{y:hy+2.85,angle:-2.45});
  move('turn',2.1,{yaw:0,doors:0,angle:-1.96});
  move('entrance',8.8,{x:hx+8.5,angle:-.7,range:7});
  move('align',2.4,{...finish,angle:-.43,range:6.6});
  function at(seconds) {
    const t = Math.min(clock,Math.max(0,seconds));
    const leg = segments.find(s=>s.start+s.seconds>t) ?? segments.at(-1);
    const f = ease((t-leg.start)/leg.seconds);
    const state = {action:leg.action};
    for (const key of Object.keys(leg.from)) state[key] = mix(leg.from[key],leg.to[key],f);
    // Shallow temporary bridge over the two raised thresholds. The carrier
    // follows the heights at the two axle lines, not the chassis centre.
    const x = state.x-hx;
    if (leg.action==='entrance') {
      const front=bridge(x+.837),rear=bridge(x-.837);
      const slope=(rear-front)/1.674;
      state.pitch = Math.atan(slope);
      // Also clear the leading and trailing edges of each pod on a slope.
      const support = dx => bridge(x+dx)+slope*dx;
      state.z += Math.max((front+rear)/2,...[-1.003,-.671,.671,1.003].map(support));
    }
    if (leg.action==='ladder') {
      state.range += 5*Math.sin(Math.PI*f);
      state.elevation -= .16*Math.sin(Math.PI*f);
    }
    return state;
  }
  return {segments,duration:clock,at};
}
