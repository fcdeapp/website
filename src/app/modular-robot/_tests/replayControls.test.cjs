const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {gunzipSync} = require('node:zlib');
const pub = path.resolve(__dirname,'../../../../public/modular-robot');
const sensors = import(path.join(pub,'record-sensors.js'));

test('replay distinguishes missing scans from a recorded sector without a return',async()=>{
  const {recordedScan} = await sensors;
  const {decode} = await import(path.join(pub,'record-v1230.js'));
  const runs = require('../_data/move1232a.json').runs;
  let recorded=0,missing=0;
  for(const {record} of Object.values(runs)){
    const bytes=gunzipSync(fs.readFileSync(path.join(pub,'journey/v1232a',record+'.bin')));
    const run=decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
    if(!run.sector.samples){
      missing++;
      assert.equal(recordedScan(run,0),null);
      continue;
    }
    recorded++;
    assert.deepEqual(recordedScan(run,.499),recordedScan(run,0));
    const next=recordedScan(run,.5);
    assert.equal(next.time,.5);
    assert.equal(next.count,24);
    const distances=Array.from({length:24},(_,k)=>run.sector.data[2*k*run.sector.samples+1]);
    assert.deepEqual(next.points.map(p=>p[1]),distances.filter(Boolean).map(d=>d*.025));
  }
  assert.deepEqual([recorded,missing],[7,65]);
});

test('diagnostic rays rotate with the frame and skip cargo, self and out-of-range boxes',async()=>{
  const {virtualScanner}=await sensors;
  const {Vector3,Quaternion}=await import(path.join(pub,'three.module.min.js'));
  const body=()=>({position:new Vector3(),rotation:new Quaternion()});
  const carrier=body();
  const box=(tag,x)=>[0,tag,'box',[.1,1,1],[x,0,0],[1,0,0,0]];
  const scan=virtualScanner([box('wall',2),box('goods',.8),box('frame',.5),box('wall',-7)],[body()],carrier);
  const first=scan(1).points;
  assert.deepEqual(first[0],[0,1.9]);
  assert.ok(first.every(([a])=>Math.cos(a)>0));
  carrier.rotation.setFromAxisAngle(new Vector3(0,0,1),Math.PI/2);
  assert.ok(scan(2).points.some(([a,d])=>Math.abs(a-1.5*Math.PI)<1e-6&&Math.abs(d-1.9)<1e-6));
});
