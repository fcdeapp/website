/* eslint-disable @typescript-eslint/no-require-imports */
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const release=require('../_data/v1214a.json');

test('continuous mission tracks belt fastening through transport and supported release',async()=>{
  const {record,unpackStudy}=await import(path.join(assets,'study-v126.js'));
  const gzip=readFileSync(path.join(assets,'journey/v1214a/mission.bin'));
  assert.equal(createHash('sha256').update(gzip).digest('hex'),release.sha256);
  const container=Uint8Array.from(gunzipSync(gzip)).buffer;
  assert.equal(new DataView(container).getUint32(0,true),release.rows.length);
  const payloads=new Map();
  for(const [index,row] of release.rows.entries()){
    const clip=record(unpackStudy(container,index));
    assert.equal(clip.h.contactStudy,'mission');
    assert.equal(clip.h.belts.length,2);
    assert.equal(clip.h.n,row.frames);
    assert.ok(clip.poses.every(Number.isFinite));
    for(let i=1;i<clip.h.n;i++)assert.ok(clip.timeline[9*i]>clip.timeline[9*(i-1)]);
    payloads.set(row.id,clip);
  }
  const run=release.rows.find(row=>row.id==='f003_full_fixture');
  assert.equal(run.status,'DELIVERED_FIXTURE');
  assert.equal(run.passed,true);
  assert.equal(run.metrics.release_confirmed,true);
  const clip=payloads.get(run.id),frames=clip.h.n;
  const at=phase=>run.events.find(event=>event.phase===phase).time;
  assert.ok(at('LOCK_STRAP_LEFT')<at('LOCK_STRAP_RIGHT')&&at('LOCK_STRAP_RIGHT')<at('FLOOR_LIFT'));
  assert.ok(at('SET_DOWN')<at('RELEASE_STRAPS_ON_SUPPORT'));
  const travel=clip.poses[clip.frame(frames-1,clip.h.item)]-clip.poses[clip.frame(0,clip.h.item)];
  assert.ok(travel>10.5);
  const transport=Array.from({length:frames},(_,i)=>i*9).filter(i=>clip.timeline[i]>=at('BOARD_LIFT')&&clip.timeline[i]<at('RAISE_TO_LOWER_BED'));
  assert.ok(transport.length>100);
  assert.ok(transport.every(i=>clip.timeline[i+7]>10&&clip.timeline[i+8]>10));
  assert.ok(transport.some(i=>clip.timeline[i+6]<-.45));
  assert.ok(clip.timeline[9*(frames-1)+7]<5&&clip.timeline[9*(frames-1)+8]<5);
  const blocked=release.rows.filter(row=>row.kind==='safety_interlock');
  assert.equal(blocked.length,4);
  assert.ok(blocked.every(row=>row.passed&&Math.abs(row.metrics.deck_x_m)<.01));
  assert.deepEqual(new Set(blocked.map(row=>row.status)),new Set(['STRAP_PATH','LOCK_SLIP','DOOR_INTERLOCK']));
});

test('map candidates retain explicit independent records and gaps for all directions',()=>{
  const {coverage}=release;
  assert.equal(coverage.directional_road_candidates,72);
  assert.equal(coverage.continuous_named_site_trips_verified,0);
  assert.equal(new Set(coverage.routes.map(route=>`${route.origin}/${route.destination}`)).size,72);
  assert.equal(coverage.routes[0].origin,'eunma');
  assert.equal(coverage.routes[0].destination,'towerpalace');
  for(const route of coverage.routes){
    assert.equal(route.full_trip_closed,false);
    assert.equal(route.boundaries.length,11);
    assert.equal(route.boundaries.find(stage=>stage.boundary==='seoul_road').status,'route_candidate');
    assert.equal(route.boundaries.find(stage=>stage.boundary==='carrier_to_truck').status,'evidence_gap');
  }
  assert.doesNotMatch(JSON.stringify(release),/\/Users\/|drive\.google\.com|"qpos"/);
});
