/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const assets='../../../../public/modular-robot/';
const read=name=>readFileSync(resolve(__dirname,assets,'journey/v125',name));

test('bedroom entry is a seekable placement plan and stops at every incomplete doorway trial',async()=>{
  const {roomRecord}=await import(assets+'move-v123.js');
  const {planBedroomEntry}=await import(assets+'bedroom-entry.js');
  const {Group}=await import(assets+'three.module.min.js');
  const bodies=()=>Array.from({length:16},()=>new Group());
  const a=bodies(),b=bodies();
  function same(indices) {
    for(const i of indices) {
      assert.ok(a[i].position.distanceTo(b[i].position)<1e-6,'position '+i);
      assert.ok(a[i].quaternion.angleTo(b[i].quaternion)<1e-6,'rotation '+i);
    }
  }
  const all=Array.from({length:15},(_,i)=>i+1);
  let planned=0;
  for(const [id,info] of Object.entries(JSON.parse(read('replay.json')).cases)) {
    const raw=read(id+'.bin'),frames=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length);
    const record=roomRecord(frames,null,info,1);
    const plan=planBedroomEntry(record,frames);
    assert.equal(plan.blocked,!info.passed);
    record.sample(a,record.duration);
    plan.sample(b,0);
    same(all);
    const {duration,chapters}=plan;
    assert.equal(chapters[0].action,'arrival');
    if(plan.blocked) {
      assert.equal(chapters.length,1);
      for(const t of [duration/2,duration]){plan.sample(b,t);same(all)}
      continue;
    }
    planned++;
    record.sample(a,0);
    plan.sample(b,duration);
    // Wheel roll is integrated along the entry path, independent of trial spin.
    same([1,2,5,8,11,14,15]);
    const level=chapters.find(c=>c.action==='roomLevel').time;
    const settle=chapters.find(c=>c.action==='roomSettle').time;
    for(const {time} of chapters) {
      plan.sample(a,time-1e-7);
      plan.sample(b,time+1e-7);
      same(all);
    }
    let z=Infinity;
    for(let i=0;i<=240;i++) {
      const t=duration*i/240;
      plan.sample(a,t);
      plan.sample(b,duration-t);
      plan.sample(b,t);
      same(all);
      if(t<level)assert.ok(Math.abs(a[15].quaternion.angleTo(a[14].quaternion)-Math.PI/2)<.001);
      if(t>=settle){
        assert.ok(a[15].quaternion.angleTo(a[14].quaternion)<.001);
        assert.ok(a[15].position.z<=z+1e-6);
        z=a[15].position.z;
      }
    }
  }
  assert.equal(planned,3);
});

test('placement keeps the 131 component boxes clear of the supplied wall and door boxes',async()=>{
  const {roomRecord}=await import(assets+'move-v123.js');
  const {planBedroomEntry}=await import(assets+'bedroom-entry.js');
  const {bounds}=await import(assets+'journey-motion.js');
  const {Box3,Group,Matrix4,Quaternion,Vector3}=await import(assets+'three.module.min.js');
  const meta=JSON.parse(read('replay.json'));
  const bodies=Array.from({length:16},()=>new Group());
  const parts=meta.parts.map(([i,kind,,center,r,q])=>{
    const half=new Vector3(...(kind===6?r:[r[0],r[0],kind===5?r[1]:r[0]]));
    const pose=new Matrix4().compose(new Vector3(...center),new Quaternion(q[1],q[2],q[3],q[0]),new Vector3(1,1,1));
    return {i,pose,box:new Box3(half.clone().negate(),half)};
  });
  assert.equal(parts.length,131);
  const box=new Box3(),matrix=new Matrix4();
  for(const [id,info] of Object.entries(meta.cases))if(info.passed) {
    const raw=read(id+'.bin'),frames=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length);
    const room=JSON.parse(read(id+'.json'));
    const record=roomRecord(frames,room,info,1);
    const plan=planBedroomEntry(record,frames),offset=new Vector3(...record.offset);
    const solids=room.walls.concat(room.doors).map(bounds).filter(b=>b.z1>1e-6);
    for(let k=0;k<=1000;k++) {
      plan.sample(bodies,plan.duration*k/1000);
      for(const body of bodies){body.position.sub(offset);body.updateMatrix()}
      const root=bodies[1].position;
      const near=solids.filter(b=>b.x0<root.x+1.6&&b.x1>root.x-1.6&&b.y0<root.y+1.6&&b.y1>root.y-1.6&&b.z0<2.2);
      for(const part of parts) {
        matrix.multiplyMatrices(bodies[part.i].matrix,part.pose);
        const {min,max}=box.copy(part.box).applyMatrix4(matrix);
        assert.ok(max.z<2.18&&Math.max(max.x-root.x,root.x-min.x,max.y-root.y,root.y-min.y)<1.58);
        for(const b of near) {
          const gap=Math.max(b.x0-max.x,min.x-b.x1,b.y0-max.y,min.y-b.y1,b.z0-max.z,min.z-b.z1);
          if(gap<.01)assert.fail(id+' '+b.id+' gap '+gap+' at sample '+k);
        }
      }
    }
  }
});
