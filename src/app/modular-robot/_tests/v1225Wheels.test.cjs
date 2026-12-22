/* eslint-disable @typescript-eslint/no-require-imports -- offline node:test */
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {unzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const web=join(__dirname,'../../../../public/modular-robot');
const read=name=>readFileSync(join(web,'journey',name));
const load=name=>import(join(web,name+'.js'));
const bytes=file=>new Uint8Array(unzipSync(file)).buffer;
const data=JSON.parse(read('v1225/items.json'));

test('The 422 CAD parts retain geometry, winding and finish across three rigid groups',async t=>{
  const raw=read('v126/POD.bin');
  assert.equal(createHash('sha256').update(raw).digest('hex'),'b240802d27def6ee948c4ec37b2e0a189561265d7a8181cb0a19ecc9c5113634');
  const T=await load('three.module.min');
  const {assembly}=await load('study-v126');
  const {rollingPod,axleMarker}=await load('cargo-v1225');
  const a=assembly(bytes(raw),false,true),b=rollingPod(bytes(raw));
  a.updateMatrixWorld(true);b.updateMatrixWorld(true);
  const seen=new Set(),q=new T.Matrix4(),v=new T.Vector3(),u=new T.Vector3();
  let error=0,n=0,draws=0,radius=0,wheel=0;
  b.traverse(o=>{
    if(!o.isMesh)return;
    draws++;
    const geo=o.geometry;
    let slot=0,k=0;
    for(const index of geo.userData.partIDs){
      assert.ok(!seen.has(index));seen.add(index);
      const m=a.children[index];
      assert.equal(o.material.color.getHex(),m.material.color.getHex());
      assert.equal(o.material.metalness,m.material.metalness);
      assert.equal(o.material.roughness,m.material.roughness);
      m.getMatrixAt(0,q);
      q.premultiply(m.matrixWorld);
      const pos=m.geometry.attributes.position;
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).applyMatrix4(q);
        u.fromBufferAttribute(geo.attributes.position,j+slot).applyMatrix4(o.matrixWorld);
        error=Math.max(error,u.distanceTo(v));
        radius=Math.max(radius,Math.hypot(v.x,v.y));
        if(o.parent.name!=='frame'){
          assert.ok((o.parent.name==='left'?v.y:-v.y)>.039);
          wheel=Math.max(wheel,Math.hypot(v.x,v.z-.05));
          assert.ok(Math.abs(v.y)<.14);
        }
        n++;
      }
      for(const s of m.geometry.index.array)if(geo.index.array[k++]!==s+slot)assert.fail('winding or topology differs');
      slot+=pos.count;
    }
    assert.equal(slot,geo.attributes.position.count);
    assert.equal(k,geo.index.count);
  });
  assert.equal(seen.size,422);assert.equal(draws,11);
  assert.ok(error<2e-7);
  assert.ok(radius<.172&&radius>.171);
  assert.ok(wheel<.050001&&wheel>.0499);
  // The added amber marker stays within the CAD steering envelope.
  assert.ok(Math.hypot(axleMarker.offset+axleMarker.depth/2,axleMarker.span/2)<radius);
  t.diagnostic(JSON.stringify({n,error,radius,wheel,draws,original:a.children.length}));
});

test('The eight displayed wheel contacts roll through steering, rotations, pickup and measured transfers',async t=>{
  const {planTransfer,truckIDs,RADIUS,HALF_TRACK,INSERT_STROKE}=await load('transfer-v1225');
  const {ladderStation,fleet}=await load('move-v123');
  const station=ladderStation(bytes(read('v125/ladder-06.bin')));
  const kinds=new Set(),sites=Object.keys(data.lifts).sort();
  const dt=1e-5;
  let residual=0,samples=0,swivel=0,detected=0,minGap=Infinity,minStand=Infinity;
  function patch(p,corner,m,side){
    const x=corner.x+corner.sx*INSERT_STROKE*(1-p.insert),y=corner.y;
    const u=p.yaw+m.pivot;
    return [p.x+x*Math.cos(p.yaw)-y*Math.sin(p.yaw)-side*HALF_TRACK*Math.sin(u),
            p.y+x*Math.sin(p.yaw)+y*Math.cos(p.yaw)+side*HALF_TRACK*Math.cos(u)];
  }
  for(const product of data.products)for(const from of sites)for(const to of sites)if(from!==to){
    const plan=planTransfer({from,to,station,product,lifts:data.lifts,truckIndex:4,
      deck:fleet[truckIDs[4]].deck,roadMetres:8080});
    const variant=product.id+'/'+plan.ends.map(a=>a.method).join('/');
    if(kinds.has(variant))continue;
    kinds.add(variant);
    // The portable stand is lowered before driving away. With both beams
    // inserted, it is 294 mm long and centred in the gap between the pods.
    const L=plan.layout;
    minStand=Math.min(minStand,L[2].x-.172-.147);
    minGap=Math.min(minGap,L[1].y-L[0].y-.344,L[2].x-L[0].x-.344);
    for(const chapter of plan.chapters){
      const {time,seconds}=chapter;
      const near=plan.axlesAt(time-1e-6),start=plan.axlesAt(time);
      for(let j=0;j<4;j++)for(const axis of ['left','right','pivot'])
        assert.ok(Math.abs(near[j][axis]-start[j][axis])<1e-7);
      for(let r=1;r<=25;r++){
        const s=time+r*seconds/26;
        const p=plan.at(s),a=plan.at(s-dt),b=plan.at(s+dt);
        const q=plan.axlesAt(s),l=plan.axlesAt(s-dt),h=plan.axlesAt(s+dt);
        for(let j=0;j<4;j++){
          swivel=Math.max(swivel,Math.abs((h[j].pivot-l[j].pivot)/(2*dt)));
          for(const sign of [-1,1]){
            const axle=sign>0?'left':'right';
            const omega=(h[j][axle]-l[j][axle])/(2*dt);
            if(p.special==='ladder'||p.special==='truck'||p.special==='handling'){
              assert.ok(Math.abs(omega)<1e-7);
              continue;
            }
            const x=patch(a,L[j],l[j],sign),y=patch(b,L[j],h[j],sign);
            const angle=p.yaw+q[j].pivot;
            const vx=(y[0]-x[0])/(2*dt),vy=(y[1]-x[1])/(2*dt);
            const mismatch=Math.hypot(vx-RADIUS*omega*Math.cos(angle),vy-RADIUS*omega*Math.sin(angle));
            residual=Math.max(residual,mismatch);
            samples++;
            // Deliberately locking an axle must fail the same contact check.
            if(Math.hypot(vx,vy)>.005)detected++;
          }
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({variants:kinds.size,swivel,residual,samples,detected,minGap,minStand}));
  assert.ok(kinds.size>=10&&samples>80000&&detected>14000);
  assert.ok(residual<1e-6&&swivel>1&&swivel<1.18);
  assert.ok(minGap>.02&&minStand>.025);
});


test('Both driven pilots seat in the two real receiver spaces without the restraint passing through the steel tray',async t=>{
  const T=await load('three.module.min');
  const {planTransfer,truckIDs}=await load('transfer-v1225');
  const {shipmentPayload}=await load('cargo-v1225');
  const {ladderStation,fleet}=await load('move-v123');
  const station=ladderStation(bytes(read('v125/ladder-06.bin')));
  const pod=bytes(read('v126/POD.bin'));
  const cube=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
  const kit={paint:()=>mat,box(parent,xyz,size,m,name){
    const q=new T.Mesh(cube,m);
    q.position.fromArray(xyz);q.scale.fromArray(size);q.name=name||"fixture";
    parent.add(q);return q;
  }};
  const bound=o=>new T.Box3().setFromObject(o,true);
  const tests=new Set();
  const measure={hits:0,poses:0,closed:0,under:0,over:0,cross:0,skin:0,adjacent:0,hinges:0,hingeGap:0};
  const {bedSet}=await load('fit-r2');
  for(const product of [bedSet,...data.products]){
    const plan=planTransfer({from:'onebailey',to:'towerpalace',station,product,lifts:data.lifts,
      truckIndex:4,deck:fleet[truckIDs[4]].deck,roadMetres:8150});
    const scene=new T.Scene(),box=new T.Mesh(cube,mat);
    box.scale.fromArray(product.mm.map(v=>v/1000));
    const {root,update}=shipmentPayload({scene},kit,box,pod,plan);
    const straps=root.getObjectByName("restraints");
    const helper=scene.getObjectByName("helper-h1");
    const grip=["L","R"].map(k=>helper.getObjectByName("h1_finger_"+k));
    const base=helper.getObjectByName("h1_chassis");
    for(const ch of plan.chapters){
      if(!/_(strap|unstrap|tilt|raise|place|approach|withdraw|support|inspect|unlock)$/.test(ch.action))continue;
      const bands=ch.action.endsWith("strap");
      const steps=bands?200:60;
      for(let j=0;j<steps;j++){
        const f=j/steps;
        const p=plan.at(ch.time+f*ch.seconds);
        update(p);
        scene.updateMatrixWorld();
        measure.poses++;
        const surface=p.z+p.rise;
        straps.traverseVisible(q=>{
          if(!q.isMesh)return;
          const r=bound(q);
          if(surface-r.min.z>measure.under)measure.worst=[product.id,ch.action,f,q.parent.name,q.name,p.tilt,surface,r.min.z];
          measure.under=Math.max(measure.under,surface-r.min.z);
          if(r.max.z-(surface+p.body.h+plan.dims.wrap)>measure.over)measure.high=[product.id,ch.action,f,q.parent.name,q.name,p.tilt,surface,r.max.z];
          measure.over=Math.max(measure.over,r.max.z-(surface+p.body.h+plan.dims.wrap));
        });
        if(ch.action.endsWith("_tilt")){
          for(const tag of ["A","B"]){
            const shaft=root.getObjectByName("bearing-pin-"+tag);
            const slide=root.getObjectByName("moving-housing-"+tag);
            const block=slide.getObjectByName("bearing-block"),sole=bound(slide.getObjectByName("slide-sole"));
            const pin=shaft.getWorldPosition(new T.Vector3());
            const socket=new T.Vector3(0,0,.5).applyMatrix4(block.matrixWorld);
            measure.hinges++;
            measure.hingeGap=Math.max(measure.hingeGap,pin.distanceTo(socket));
            assert.ok(Math.abs(sole.min.z-surface)<1e-7);
            assert.ok(sole.min.x>=p.x-plan.dims.x/2&&sole.max.x<=p.x+plan.dims.x/2);
            const half=Math.max(plan.dims.y,p.body.w)/2;
            assert.ok(sole.min.y>=p.y-half&&sole.max.y<=p.y+half);
            const arm=bound(root.getObjectByName("rotary-cheek-"+tag));
            assert.ok(arm.min.z>=surface&&arm.max.z<surface+p.body.h+plan.dims.wrap);
          }
        }
        const lower=bound(root.getObjectByName("portable-tray"));
        const upper=bound(box);
        const pad=bound(root.getObjectByName('protective-pad'));
        if(bands){
          // Both feed units and the two pin receivers must stay on the
          // carrier. Merely raising the entire harness would also hide a clash.
          for(const part of ["drive-base","catch-base"]){
            const bases=straps.getObjectsByProperty("name",part);
            assert.equal(bases.length,2);
            for(const m of bases)assert.ok(Math.abs(bound(m).min.z-surface)<1e-6);
          }
          const guards=straps.getObjectsByProperty("name","edge-guard");
          assert.equal(guards.length,4);
          for(const g of guards)assert.ok(Math.abs(bound(g).min.z-upper.max.z)<1e-6);
        }
        measure.skin=Math.max(measure.skin,Math.abs(upper.min.z-pad.max.z));
        if(!helper.visible||!bands)continue;
        if(bound(base).intersectsBox(lower))measure.adjacent++;
        helper.traverseVisible(q=>{
          if(!q.isMesh)return;
          const r=bound(q);
          if(!upper.intersectsBox(r))return;
          measure.cross=Math.max(measure.cross,r.max.y-upper.min.y);
        });
        // Only the chain carriages operate the locks. H1 does not contact
        // either clasp. Inspect real pin alignment during measured proof.
        if(![.995,.005].some(k=>Math.abs(k-f)<1e-6))continue;
        if((ch.action==='out_strap')!==(f>.5))continue;
        for(const idx of [0,1]){
          const state=p.straps[idx];
          const buckle=root.getObjectByName('buckle-'+idx),tip=root.getObjectByName('pilot-'+idx);
          const pin=buckle.getObjectByName('cross-pin');
          const lock=bound(buckle);
          for(const finger of grip)assert.equal(bound(finger).intersectsBox(lock),false);
          const delta=tip.getWorldPosition(new T.Vector3()).sub(pin.getWorldPosition(new T.Vector3()));
          assert.ok(state.locked&&state.reaction>5&&state.tension>5);
          assert.ok(Math.abs(delta.x)<.0006&&Math.abs(delta.y)<.0006&&Math.abs(delta.z)<.0017);
          tests.add([product.id,ch.action,idx].join('/'));measure.hits++;
          if(plan.dims.roll){
            const slide=root.getObjectByName('tilt-bearing');
            const q=slide.quaternion.clone(),z=slide.position.z;
            slide.rotation.x=Math.PI/2;slide.position.z=plan.dims.across/2;
            scene.updateMatrixWorld();
            if(bound(root.getObjectByName('take-up-'+idx)).min.z<surface-.017)measure.closed++;
            slide.quaternion.copy(q);slide.position.z=z;scene.updateMatrixWorld();
          }
        }
      }
    }
  }
  t.diagnostic(JSON.stringify(measure));
  assert.equal(tests.size,44);
  assert.equal(measure.closed,8);
  assert.ok(measure.skin<1e-6&&measure.under<1e-6&&measure.over<1e-6);
  assert.equal(measure.hinges,720);
  assert.ok(measure.hingeGap<1e-7);
  assert.equal(measure.adjacent,0);
  assert.ok(measure.cross<1e-6);
});
