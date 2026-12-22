/* eslint-disable @typescript-eslint/no-require-imports -- headless rendering regression */
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {unzipSync}=require("node:zlib");
const root=join(__dirname,"../../../../public/modular-robot");
const read=f=>readFileSync(join(root,"journey",f));
const data=JSON.parse(read("v1225/items.json"));
const dep=f=>import(join(root,f+".js"));

// Compare a yawed, horizontal load prism with a world-aligned architectural box.
// Keep the camera cut out of the test. Hidden sides and moving door leaves count.
function intrusion(p,w,h,length,width,bottom,top){
  const e=w.matrixWorld.elements,dx=p.x-e[12],dy=p.y-e[13];
  const a=(Math.abs(e[0])+Math.abs(e[4]))/2;
  const b=(Math.abs(e[1])+Math.abs(e[5]))/2;
  const dz=Math.min(e[14]+e[10]/2-bottom,top-e[14]+e[10]/2);
  if(dz<1e-6)return 0;
  const x=length/2,y=width/2,c=h.c,s=h.s,A=Math.abs(c),B=Math.abs(s);
  return Math.min(dz,a+A*x+B*y-Math.abs(dx),b+B*x+A*y-Math.abs(dy),
    x+a*A+b*B-Math.abs(dx*c+dy*s),y+a*B+b*A-Math.abs(dy*c-dx*s));
}

test("Real displayed room boxes and moving doors clear the cargo and the four modules",async t=>{
  const T=await dep("three.module.min");
  const {transferBuilding,transferShot}=await dep("cargo-v1225");
  const {planTransfer,truckIDs,INSERT_STROKE}=await dep("transfer-v1225");
  const {ladderStation,fleet}=await dep("move-v123");
  const ladders=["06","07"].map(id=>ladderStation(new Uint8Array(unzipSync(read("v125/ladder-"+id+".bin"))).buffer));
  const scenes=new Set(),problems=new Map();
  let poses=0,comparisons=0,closed=0;
  // Preserve the actual three.js object hierarchy and transforms. No WebGL context
  // or building images are required. Material clipping cannot excuse an overlap.
  const kit={paint:kind=>kind,box(parent,position,size,mat,name){
    const mesh=new T.Object3D();
    mesh.position.fromArray(position);mesh.scale.fromArray(size);
    mesh.name=name||"wall/fixture";mesh.material=mat;
    parent.add(mesh);
    return mesh;
  }};
  const sites=Object.keys(data.lifts).sort();
  for(const product of data.products)for(const a of sites)for(const b of sites)if(a!==b){
    const make=station=>planTransfer({from:a,to:b,product,lifts:data.lifts,station,truckIndex:4,
      deck:fleet[truckIDs[4]].deck,roadMetres:41000});
    const primary=make(ladders[0]);
    const tests=primary.ends.some(s=>s.method==="window")?[primary,make(ladders[1])]:[primary];
    for(const plan of tests)for(const side of [0,1]){
      const {site}=plan.ends[side];
      const key=[product.id,site,side,plan.x].join("-");
      if(scenes.has(key))continue;
      scenes.add(key);
      const scene=new T.Scene();
      const update=transferBuilding({scene},kit,plan,side);
      const d=plan.dims;
      for(const ch of plan.chapters){
        if(ch.side!==side||/Street|Site|^(road|arrive|depart)$/.test(ch.action))continue;
        // Inspect both endpoints and at least ten intermediate poses per chapter.
        const steps=Math.max(11,Math.ceil(ch.seconds*6));
        for(let j=0;j<=steps;j++){
          const p=plan.at(ch.time+ch.seconds*j/steps);
          if(p.side!==side||["street","exterior","road","truck"].includes(p.special))continue;
          update(p,false);
          const shot=transferShot(p,plan);
          assert.ok([...shot.focus,shot.distance,shot.az,shot.el].every(Number.isFinite));
          const h={c:Math.cos(p.yaw),s:Math.sin(p.yaw)};
          // During steering include the full swept disc of every CAD pod.
          // The former width bound held for wheels aligned with the tray only.
          const swivel=plan.axlesAt(p.t).some(a=>Math.abs(a.pivot)>1e-8);
          const lowerX=d.x+2*INSERT_STROKE*(1-p.insert)+(swivel?.010:0);
          const lowerY=d.y+(swivel?.048:.009);
          scene.updateMatrixWorld();
          poses++;
          const inspect=o=>{
            // The product, plate and rail chassis are separate prisms. The
            // centre support is intentional, between the two approaching pairs.
            if(!o.visible||o.name==="retractable-pickup-support")return;
            if(o.material){
              comparisons++;
              const lower=intrusion(p,o,h,lowerX,lowerY,p.z+.0065,p.z+p.rise);
              const upper=intrusion(p,o,h,p.body.l+(d.roll?.062:.014),p.body.w+(d.pitch?.062:.038),p.z+p.rise,p.z+p.rise+p.body.h+d.wrap);
              const amount=Math.max(lower,upper);
              if(amount>1e-5){
                const label=[product.id,site,ch.action,o.parent.name,o.name,lower>upper?"pods":"load"].join("/");
                if(!(problems.get(label)?.delta>=amount)){
                  const at=o.matrixWorld.elements.slice(12,15);
                  problems.set(label,{delta:amount,at,size:o.scale.toArray(),load:[p.x,p.y,p.z,p.yaw],t:p.t});
                }
              }
            }
            for(const c of o.children)inspect(c);
          };
          inspect(scene);
          // Intentional collision. A control with the sliding leaves closed
          // must catch both the carrier and load at the middle of a crossing.
          if(/_(board|leave)$/.test(ch.action)&&Math.abs(p.y)<.22&&p.doors>.99){
            update({...p,doors:0},false);
            scene.updateMatrixWorld();
            const leaves=new Set();
            scene.traverseVisible(o=>{
              if(!/^(landing|cabin)-leaf$/.test(o.name))return;
              const pod=intrusion(p,o,h,d.x,d.y,p.z+.0065,p.z+p.rise);
              const load=intrusion(p,o,h,p.body.l,p.body.w,p.z+p.rise,p.z+p.rise+p.body.h);
              if(pod>1e-5&&load>1e-5)leaves.add(o.name);
            });
            assert.equal(leaves.size,2,key);
            closed++;
          }
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({scenes:scenes.size,poses,comparisons,overlaps:problems.size,deliberateContacts:closed}));
  assert.ok(closed>400&&scenes.size>=180&&poses>45000&&comparisons>1000000);
  assert.deepEqual([...problems].slice(0,6),[]);
});
