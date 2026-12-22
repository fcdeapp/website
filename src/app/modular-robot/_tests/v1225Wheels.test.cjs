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

test('The eight displayed wheel contacts roll through steering, rotations, crew handoffs and measured transfers',async t=>{
  const {planTransfer,truckIDs,RADIUS,HALF_TRACK,bedSet}=await load('transfer-v1225');
  const {ladderStation,fleet}=await load('move-v123');
  const station=ladderStation(bytes(read('v125/ladder-06.bin')));
  const kinds=new Set(),sites=Object.keys(data.lifts).sort();
  const dt=1e-5;
  let residual=0,samples=0,swivel=0,detected=0,minGap=Infinity,minStand=Infinity;
  function patch(p,corner,m,side){
    const x=corner.x,y=corner.y;
    const u=p.yaw+m.pivot;
    return [p.x+x*Math.cos(p.yaw)-y*Math.sin(p.yaw)-side*HALF_TRACK*Math.sin(u),
            p.y+x*Math.sin(p.yaw)+y*Math.cos(p.yaw)+side*HALF_TRACK*Math.cos(u)];
  }
  for(const product of [bedSet,...data.products])for(const from of sites)for(const to of sites)if(from!==to){
    const plan=planTransfer({from,to,station,product,lifts:data.lifts,truckIndex:4,
      deck:fleet[truckIDs[4]].deck,roadMetres:8080});
    const variant=product.id+'/'+plan.ends.map(a=>a.method).join('/');
    if(kinds.has(variant))continue;
    kinds.add(variant);
    // Preserve the original empty clearance between the paired beams.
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


test('Crew handoffs have visible load paths from native catalogue triangles down to the four wheeled pods',async t=>{
  const T=await load('three.module.min');
  const {planTransfer,truckIDs,bedSet}=await load('transfer-v1225');
  const {productGeometry}=await load('catalog-v123');
  const {productFile}=await load('catalog-finish');
  const {shipmentPayload}=await load('cargo-v1225');
  const {ladderStation,fleet}=await load('move-v123');
  const {profiles}=await load('manual-profiles');
  const station=ladderStation(bytes(read('v125/ladder-06.bin')));
  const pod=bytes(read('v126/POD.bin'));
  const shape=new T.BoxGeometry(),mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  const kit={paint:()=>mat,box(parent,xyz,size,m,name){
    const q=new T.Mesh(shape,m);q.position.fromArray(xyz);q.scale.fromArray(size);
    q.name=name||'fixture';parent.add(q);return q;
  }};
  const close=(a,b,key)=>assert.ok(Math.abs(a-b)<2e-6,key+' '+a+' vs '+b);
  const bounds=o=>new T.Box3().setFromObject(o,true);
  const results=[];
  for(const product of [bedSet,...data.products]){
    const id=product.id;
    const native=(n,center)=>{
      const raw=read(productFile(n));
      assert.equal(createHash('sha256').update(raw).digest('hex'),profiles[id].hashes[n]);
      const model=productGeometry(bytes(raw),center);
      model.traverse(o=>{if(o.isMesh)o.material=mat;});
      return model;
    };
    const plan=planTransfer({from:'onebailey',to:'towerpalace',station,product,lifts:data.lifts,
      truckIndex:4,deck:fleet[truckIDs[4]].deck,roadMetres:8150});
    const scene=new T.Scene(),frame=native(id,product.origin);
    let body=frame;
    if(id===3){
      const mattress=native(10,[750,1000,120]);
      body=new T.Group();body.add(frame,mattress);
      frame.position.z=-.12;mattress.position.set(.030,0,.135);
    }
    const {root,update}=shipmentPayload({scene},kit,body,pod,plan);
    for(const name of ['tilt-bearing','bearing-pin-A','drive-rail','restraints','rising-support','retractable-pickup-support'])
      assert.equal(scene.getObjectByName(name),undefined);
    const get=n=>root.getObjectsByProperty('name',n);
    const liners=get('support-liner'),jacks=get('loaded-jack');
    assert.equal(liners.length,4);assert.equal(jacks.length,4);assert.equal(get('tied-band').length,2);
    assert.equal(get('tray-anchor').length,4);
    const rotation=root.getObjectByName('manual-orientation').quaternion.clone();
    const witness=[];
    for(const time of [0,plan.duration]){
      const p=plan.at(time);update(p);scene.updateMatrixWorld(true);
      const tray=bounds(root.getObjectByName('portable-tray')),item=bounds(body);
      close(item.max.z-item.min.z,plan.dims.height,id);
      const ray=new T.Raycaster(),up=new T.Vector3(0,0,1);
      for(const [i,liner] of liners.entries()){
        const contact=bounds(liner),cap=bounds(get('pad-head')[i]);
        close(contact.min.z,cap.max.z,id+' liner to cap');close(cap.min.z,tray.max.z,id+' cap to tray');
        close(item.min.z+(i%2?profiles[id].rearChord:0),contact.max.z,id+' envelope');
        // A box-only test would miss the gap between a foot and a misplaced pad.
        const z=contact.max.z,center=contact.getCenter(new T.Vector3());
        const touches=(x,y)=>{
          ray.set(new T.Vector3(x,y,z-.002),up);ray.far=.004;
          return ray.intersectObject(body,true).some(h=>Math.abs(h.point.z-z)<2e-6);
        };
        let hits=0,hit;
        for(const x of [-.054,-.036,-.018,0,.018,.036,.054])
          for(const y of [-.025,-.012,0,.012,.025])if(touches(center.x+x,center.y+y)){hits++;hit=[center.x+x,center.y+y];}
        assert(hits>0,id+' seat '+i+' misses actual surfaces');
        if(time===0)witness.push(hits);
        if(i===0){
          body.parent.position.z+=.005;body.parent.updateMatrixWorld(true);
          assert.equal(touches(...hit),false);
          body.parent.position.z-=.005;body.parent.updateMatrixWorld(true);
        }
        const j=bounds(jacks[i]),chassis=root.getObjectByName('mobile-pod-'+i);
        const beam=bounds(chassis.parent.getObjectByName('jack-beam'));
        const seat=bounds(chassis.parent.getObjectByName('beam-seat'));
        close(j.min.z,bounds(chassis.getObjectByName('frame')).max.z,id+' jack on pod');
        close(j.max.z,seat.min.z,id+' jack to rail');close(seat.max.z,beam.min.z,id+' beam');
        close(beam.max.z,tray.min.z,id+' rail to tray');
        for(const axle of ['left','right']){
          const wheel=chassis.getObjectByName(axle);
          close(wheel.getWorldPosition(new T.Vector3()).z-.05,p.z,id+' rolling radius');
          // The exported polygonal tyre has chords. A rotated axle need not
          // put a tessellated vertex exactly at the analytic contact patch.
          assert(Math.abs(bounds(wheel).min.z-p.z)<.00005,id+' polygon chord');
        }
      }
      for(const a of get('tray-anchor'))close(bounds(a).min.z,tray.max.z,id+' anchor');
      const helper=scene.getObjectByName('helper-h1');
      assert(!bounds(helper.getObjectByName('h1_chassis')).intersectsBox(tray));
    }
    for(const c of plan.chapters){
      update(plan.at(c.time+c.seconds*.6));scene.updateMatrixWorld(true);
      assert(root.getObjectByName('manual-orientation').quaternion.equals(rotation));
      assert.equal(get('tied-band').length,2);
    }
    results.push([id,witness]);
  }
  assert.equal(results.length,11);
  t.diagnostic(JSON.stringify({nativeSurfaceSamples:results}));
});
