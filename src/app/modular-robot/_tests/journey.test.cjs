/* eslint-disable @typescript-eslint/no-require-imports -- Node's CommonJS test runner. */
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const assets = path.resolve(__dirname, "../../../../public/modular-robot");
const read = name => JSON.parse(fs.readFileSync(path.join(assets,"journey",name+".json"),"utf8"));
const catalog = read("catalog");
// Run the browser's ES module without changing the Next project's package type.
const motion = import("data:text/javascript;base64,"+fs.readFileSync(path.join(assets,"journey-motion.js")).toString("base64"));

async function simulate(id, door, itemId, mode="room", inbound=false, direction=0) {
  const {bounds,planJourney} = await motion;
  const site = read(id);
  const boxes = site.walls.concat(site.doors[door]).map(bounds);
  const item = catalog.find(entry=>entry.id===itemId);
  const plan = planJourney(site,boxes,item,id,mode,inbound,site.trials[door][itemId][direction]);
  return {plan,boxes,site};
}

// Independent SAT test in the floor plane. A translating rectangle swept along
// a segment has three edge normals: world X, world Y and the path normal.
function checkSweep(plan, boxes, envelope) {
  const obstacles = boxes.filter(box=>box.z1>(plan.survey ? .016 : 1e-7));
  for (const {a,b} of plan.segments) {
    const dx=b.x-a.x, dy=b.y-a.y;
    let {length,width,top} = envelope(plan.size,a.tilt,a.lift);
    if (plan.survey) {
      length = plan.size.length;
      width = plan.size.span;
      top = plan.size.height+.016;
    } else if (a.yaw!==b.yaw) {
      assert.equal(Math.hypot(dx,dy),0);
      width = length = Math.hypot(length,width);
    } else if (a.tilt!==b.tilt || a.lift!==b.lift) {
      assert.equal(Math.hypot(dx,dy),0);
      for (let i=1;i<=180;i++) {
        const shape = envelope(plan.size,a.tilt+(b.tilt-a.tilt)*i/180,a.lift+(b.lift-a.lift)*i/180);
        width = Math.max(width,shape.width);
        top = Math.max(top,shape.top);
      }
    }
    if (Math.abs(Math.sin(a.yaw))>.5) [length,width]=[width,length];
    for (const box of obstacles) {
      if (box.z0>=top) continue;
      const x=(a.x+b.x-box.x0-box.x1)/2, y=(a.y+b.y-box.y0-box.y1)/2;
      const rx=(length+box.x1-box.x0)/2, ry=(width+box.y1-box.y0)/2;
      if (Math.abs(x)>rx+Math.abs(dx)/2 || Math.abs(y)>ry+Math.abs(dy)/2) continue;
      if (Math.abs(x*dy-y*dx)>rx*Math.abs(dy)+ry*Math.abs(dx)) continue;
      assert.fail("Swept load intersects "+box.id+" at "+JSON.stringify({a,b}));
    }
  }
}

test("the bed lifts, tips, turns, passes the Bangbae doorway on edge and returns to level", async()=>{
  const {plan,boxes,site} = await simulate("bangbae_grand_xi",1,3);
  const {poseAt,envelope} = await motion;
  assert.equal(plan.status,"clear");
  const [,center,half] = site.doors[1].find(([id])=>id==="D41_02_header_angle90_000");
  const crossing = plan.segments.find(({a,b})=>a.x<center[0] && b.x>center[0]);
  assert.ok(crossing);
  assert.equal(crossing.a.tilt,Math.PI/2);
  assert.ok(envelope(plan.size,0).width>2*half[1]);
  assert.ok(envelope(plan.size,crossing.a.tilt).width<2*half[1]);
  assert.deepEqual(plan.segments.filter(s=>s.action!=="move").map(s=>s.action),["lift","tilt","turn","restore","lower"]);
  const final = poseAt(plan,plan.duration);
  assert.equal(final.tilt,0);
  assert.equal(final.lift,0);
  assert.equal(final.action,"clear");
  checkSweep(plan,boxes,envelope);
});

test("closed leaf stops the same bed on the bedroom side, including seeks past the end", async()=>{
  const {plan,boxes} = await simulate("bangbae_grand_xi",2,3);
  const {poseAt,envelope} = await motion;
  assert.equal(plan.status,"blocked");
  assert.match(plan.obstruction,/^D41_02_.*angle00/);
  const final = poseAt(plan,plan.duration+10);
  assert.equal(final.action,"blocked");
  assert.ok(final.x+plan.size.length/2<3.75);
  checkSweep(plan,boxes,envelope);
});

test("both indoor directions, the elevator route and horizontal records respect all nine building models", async()=>{
  const {envelope} = await motion;
  const scenarios = [["room",false,3],["room",true,3],["elevator",false,84],["reference",false,1],["reference",false,3,1]];
  for (const {id} of read("../apartments/index").sites) {
    for (const [mode,inbound,item,direction] of scenarios) {
      const {plan,boxes} = await simulate(id,0,item,mode,inbound,direction);
      assert.ok(Number.isFinite(plan.duration));
      if (plan.status==="start") assert.equal(plan.points.length,0);
      else checkSweep(plan,boxes,envelope);
    }
  }
});

test("initial interference does not create an overlapping still or a fabricated trajectory", async()=>{
  const {plan} = await simulate("bangbae_grand_xi",0,1,"reference",false,1);
  const {poseAt} = await motion;
  assert.equal(plan.status,"start");
  assert.equal(plan.duration,0);
  assert.equal(poseAt(plan,0),null);
});
