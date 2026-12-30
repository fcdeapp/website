/* eslint-disable @typescript-eslint/no-require-imports */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../../../public/modular-robot');
const load=()=>import(path.join(root,'record-surfaces.js'));
test('D27U keeps matched source records, independent repeats and unverified routes separate',()=>{
 const d=require('../_data/d27u.json'),a=require('../_data/move1232a.json');
 const selected=require('../_data/progress1233.json').eligible;
 assert.equal(a.runs.length-d.routes.length,63);
 for(const [group,n,m] of [[d.routes,9,9],[d.faults,41,1],[d.changes,12,2]]){
   assert.equal(new Set(group.map(r=>r.case)).size,n);assert.equal(group.filter(r=>r.fresh).length,m);
   assert.ok(group.every(r=>r.seconds>0&&Number.isFinite(r.wh)&&r.origin!=='D27U'));
 }
 for(const r of d.routes){
   const row=a.runs.find(t=>t.src===r.src&&t.dst===r.dst);
   assert.equal(row.load,r.load);assert.ok(Object.values(selected).flat().includes(r.load));
   assert.equal(r.reason,'pass');assert.ok(r.metres>0&&r.error>=0&&r.wh>r.terminal);
 }
 assert.deepEqual(d.signal,[781,868,868]);
 assert.equal(d.sensor.find(r=>r.mode==='static'&&r.blank).final,27);
});
test('recorded floor coverage is preserved while removing coplanar overlap in all 72 runs',async()=>{
 const {separateFloors}=await load();
 const runs=require('../_data/move1232a.json').runs;
 let repaired=0;
 for(const {record} of runs){
  const b=require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,'journey/v1232a',record+'.bin')));
  const {shapes}=JSON.parse(b.subarray(4,4+b.readUInt32LE()));
  const before=JSON.stringify(shapes),after=separateFloors(shapes);
  assert.equal(JSON.stringify(shapes),before);
  assert.deepEqual(shapes.filter(r=>r[1]!=='floor'),after.filter(r=>r[1]!=='floor'));
  const bounds=rows=>rows.filter(r=>r[1]==='floor').map(([,,, [w,h,d],[x,y,z]])=>[x-w,x+w,y-h,y+h,z+d]);
  const a=bounds(shapes),c=bounds(after);
  if(JSON.stringify(a)!==JSON.stringify(c))repaired++;
  for(const z of new Set(a.map(r=>r[4]))){
   const cuts=i=>[...new Set([...a,...c].flatMap(r=>r.slice(i,i+2)))].sort((u,v)=>u-v).flatMap((v,j,A)=>j&&v-A[j-1]>1e-6?[(v+A[j-1])/2]:[]);
   for(const x of cuts(0))for(const y of cuts(2)){
    const count=rects=>rects.filter(r=>r[4]===z&&r[0]<x&&x<r[1]&&r[2]<y&&y<r[3]).length;
    assert.equal(count(c),Number(count(a)>0),record);
   }
  }
 }
 assert.ok(repaired>0);console.log('runs with coplanar overlap removed',repaired);
});
test('opposite winding duplicate ground is dropped, vertical and distinct faces remain',async()=>{
 const {uniqueHorizontalFaces}=await load();
 const geo={index:{array:[0,1,2,2,1,0,0,1,3,0,1,3]},attributes:{position:{array:[0,0,0,1,0,0,0,0,1,0,1,0]}},setDrawRange(i,n){this.count=n}};
 assert.equal(uniqueHorizontalFaces(geo),1);assert.equal(geo.count,9);
});
