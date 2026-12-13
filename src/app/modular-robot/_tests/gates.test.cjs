/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const assets='../../../../public/modular-robot/';
const journey=resolve(__dirname,assets,'journey');
const read=name=>readFileSync(resolve(journey,name));
const json=name=>JSON.parse(read(name+'.json'));

// Opening width, height over the road, gate parts, extra small parts vs
// the original ground display. Dimensions are trial inputs in metres.
const reference={
  apgujeong:[4.4,3.4,18,0],bangbae_grand_xi:[4.68,3.6,208,194],
  eunma:[5,3.6,46,1],hannam:[4.72,3.2,55,0],jamsil:[4.4,3.6,38,0],
  mokdong:[3.79,3.35,64,0],olympic:[5,3.2,12,5],
  onebailey:[4.5,3.5,6,0],towerpalace:[9.2,4.2,6,0],
};
function near(a,b) {assert.ok(Math.abs(a-b)<.00002,a+' / '+b)}

test('both site views draw each source part once, including small and non-box fittings',async()=>{
  const T=await import(assets+'three.module.min.js');
  const {buildSite}=await import(assets+'truck-v122.js');
  const matrix=new T.Matrix4(),color=new T.Color(),origin=new T.Vector3();
  for(const [site,[width,height,count,extra]] of Object.entries(reference)) {
    const info=json('v125/'+site+'-site');
    const {portal}=info;
    assert.equal(portal.surveyed,false);
    assert.deepEqual([portal.width,portal.height,portal.pieces.length],[width,height,count],site);
    assert.equal(portal.approachYaw===null,site==='onebailey');
    assert.match(portal.sha256,/^[0-9a-f]{64}$/);
    const world=read('v124/'+site+'-routes.bin');
    const {worldCount}=json('v124/'+site+'-routes');
    const rows=new Float32Array(world.buffer,world.byteOffset,worldCount*20);
    const byId=new Map();
    for(let at=0;at<rows.length;at+=20)byId.set(rows[at],rows.subarray(at,at+20));
    assert.equal(portal.pieces.filter(p=>!byId.has(p.id)).length,extra,site);
    const pieces=new Map(portal.pieces.map(p=>[p.id,p]));
    assert.equal(pieces.size,count);
    const header=portal.pieces.find(p=>p.name===info.gate);
    assert.equal(info.parts[header.id],'frame');
    assert.ok(!portal.pieces.some(p=>p.name.includes('grate')));
    for(const guide of [true,false]){
      const scene=new T.Scene(),highlight=guide?header.id:-1;
      buildSite(scene,rows,highlight,new T.MeshLambertMaterial(),{points:[]},true,info,guide);
      const gate=scene.getObjectByName('local-gate');
      assert.deepEqual(gate.children.flatMap(m=>m.userData.ids).sort((a,b)=>a-b),[...pieces.keys()]);
      const proxies=scene.children.filter(m=>m.isInstancedMesh).reduce((n,m)=>n+m.count,0);
      const replaced=[...portal.pieces,...portal.ramp].filter(p=>byId.has(p.id)).length;
      assert.equal(proxies,worldCount-replaced,site);
      for(const m of gate.children) {
        assert.ok(m.userData.gate);
        const ids=m.userData.ids;
        if(!m.isInstancedMesh) {
          const positions=m.geometry.attributes.position;
          let cursor=0;
          for(const id of ids) {
            const p=pieces.get(id);
            assert.equal(p.shape,'mesh');
            for(const v of p.indices)for(let i=0;i<3;i++)near(positions.array[cursor++],p.vertices[v*3+i]);
          }
          assert.equal(positions.array.length,cursor);
          continue;
        }
        assert.equal(m.count,ids.length);
        ids.forEach((id,k)=>{
          const p=pieces.get(id);
          assert.equal(m.geometry.type,p.shape==='cylinder'?'CylinderGeometry':'BoxGeometry');
          m.getMatrixAt(k,matrix);
          m.getColorAt(k,color);
          const rgb=color.getRGB({},T.SRGBColorSpace);
          const expected=highlight===id?[1,.26,.08]:p.rgba;
          near(m.material.opacity,p.rgba[3]);
          const position=origin.setFromMatrixPosition(matrix).toArray();
          for(let axis=0;axis<3;axis++) {
            near(position[axis],p.position[axis]);
            if(byId.has(id))near(position[axis],byId.get(id)[5+axis]);
            near(rgb['rgb'[axis]],expected[axis]);
            for(let col=0;col<3;col++)near(matrix.elements[4*col+axis],p.axes[3*axis+col]*p.half[col]);
          }
        });
      }
      const ramp=scene.getObjectByName('entry-ramp');
      if(site==='onebailey') {
        assert.equal(portal.ramp.length,12);
        const box=new T.Box3().setFromObject(ramp);
        near(box.min.x,15);near(box.max.x,74);
        near(box.min.z,-3.84);
        assert.equal(portal.ramp.filter(p=>p.name.startsWith('A44_B1_ramp_')).length,3);
      } else assert.equal(ramp,undefined);
    }
  }
});

test('gate inspection keeps every modeled part in frame at phone and desktop aspect ratios',async()=>{
  const T=await import(assets+'three.module.min.js');
  const {gateAssembly,gateFraming}=await import(assets+'gate-v125.js');
  for(const site of Object.keys(reference)) {
    const info=json('v125/'+site+'-site'),gate=gateAssembly(info,-1);
    const framing=gateFraming(gate,info.portal,site);
    const {min,max}=new T.Box3().setFromObject(gate);
    const {center,az}=framing;
    if(info.portal.approachYaw!==null)assert.ok(-Math.cos(az-info.portal.approachYaw*Math.PI/180)>.93);
    for(const aspect of [.82,1,1.5,2,2.25])for(const [a,e] of [[az,.26],[az+1.1,.54],[az-.6,1.4]]) {
      const c=new T.PerspectiveCamera(43,aspect,.06,800);
      c.up.set(0,0,1);
      c.position.set(-Math.cos(a)*Math.cos(e),-Math.sin(a)*Math.cos(e),Math.sin(e))
        .multiplyScalar(framing.distance(c,a,e)).add(center);
      c.lookAt(center);
      c.updateMatrixWorld();
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]) {
        const p=new T.Vector3(x,y,z).project(c);
        assert.ok(Math.abs(p.x)<.89&&Math.abs(p.y)<.75&&Math.abs(p.z)<1,site);
      }
    }
  }
});
