/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const orders=require('../_data/orders1233.json');
const traces=require('../_data/coast1233.json');

test('matched v1.2.33 runs keep interrupted orders and separate the extra pad check',()=>{
  assert.deepEqual(orders.map(o=>o.id),[2,9,10,11,12,13,16,17,20]);
  assert.deepEqual([0,1,2,3].map(i=>orders.filter(o=>o.mm[i]===null).map(o=>o.id)),[[12],[],[],[]]);
  assert.deepEqual([0,1].map(i=>orders.filter(o=>o.earlier[i]===null).map(o=>o.id)),[[17],[12]]);
  assert.equal(Math.max(...orders.map(o=>o.mm[3])),2.309);
  assert.deepEqual(orders.filter(o=>o.pad<0).map(o=>[o.id,o.pad]),[[10,-1.331]]);
  assert.equal(orders.filter(o=>o.pad>=0).length,8);
  assert.ok(orders.every(o=>o.mm.length===4 && o.mm.every(d=>d===null||Number.isFinite(d))));
});

test('no-renewal traces cross the boundary after cutoff and capture the reported peak',()=>{
  assert.equal(new Set(traces.map(t=>t.id)).size,6);
  for(const t of traces){
    assert.equal(t.gap.length,201);
    assert.ok(t.gap[0]>0 && t.cross>0 && t.cross<t.peak && t.peak<t.rest && t.rest<=1000);
    assert.ok(Math.abs(t.gap.findIndex(x=>x<0)*5-t.cross)<=5);
    assert.ok(Math.abs(Math.min(...t.gap)+t.depth)<0.01);
  }
});

const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {trips,brakes}=require('../_data/trials1233.json');
const asset=file=>readFileSync(join(__dirname,'../../../../public/modular-robot/trials-1233',file),'utf8');
const rows=file=>asset(file+'.csv').trim().split('\n').slice(1);
const sum=(list,key)=>list.reduce((s,r)=>s+r[key],0);

test('A contains the reviewed 62 runs, the unresolved TV halt and complete phase timelines',()=>{
  assert.equal(rows('screen').length,936);
  assert.equal(rows('a').length,62);
  assert.equal(new Set(trips.map(r=>r.id)).size,62);
  assert.equal(trips.filter(r=>r.id.startsWith('x')).length,53);
  assert.deepEqual(trips.filter(r=>r.status!=='pass').map(r=>[r.id,r.seconds,r.placement_mm]),[['o12',142.3,null]]);
  assert.deepEqual(['physical_steps','late_count','raw_first_settling_loss_ms','wheel_loss_ms','bad_contacts'].map(k=>sum(trips,k)),[99923000,19805,510,0,0]);
  for(const t of trips) {
    const {key,maps,steps}=JSON.parse(asset(t.id+'.json'));
    assert.equal(key,t.id);
    assert.equal(maps.length,3);
    assert.equal(steps.length,t.status==='pass'?13:2);
    let cursor=0;
    for(const s of steps){
      assert.equal(s.start,cursor);
      assert.equal(s.points[0][0],cursor);
      assert.equal(s.points.at(-1)[0],s.end-1);
      assert.ok(s.points.every(p=>p.length===7&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7)));
      cursor=s.end;
    }
    assert.equal(cursor/10,t.seconds);
  }
});

test('B compares six pairs, nine transport timelines and the correct slow cycles',()=>{
  assert.equal(rows('b-phases').length,117);
  assert.equal(rows('orders').length,9);
  const paired=orders.filter(o=>o.prior);
  assert.equal(paired.length,6);
  assert.ok(paired.every(o=>o.prior.reference_own_intrusion_mm>0&&o.prior.candidate_own_intrusion_mm===0));
  assert.equal(sum(orders.map(r=>r.strap),'over_100ms'),1884);
  for(const o of orders)assert.equal(+sum(o.stages,'exposure_s').toFixed(1),o.duration[1]);
});

test('C published means match the 104 paired four-fault scenes per controller',()=>{
  const cases=rows('c-stops').map(line=>line.split(','));
  for(const key of ['window','limit']){
    const set=cases.filter(r=>r[0]===key);
    assert.equal(set.length,104);
    const mean=i=>set.reduce((s,r)=>s+Number(r[i]),0)/set.length;
    assert.equal(mean(5).toFixed(3),'10.513');
    assert.equal(mean(6).toFixed(3),key==='window'?'11.654':'10.440');
    assert.equal(mean(8).toFixed(2),key==='window'?'368.82':'360.80');
  }
});

test('D separates placement, abnormal responses and stopping after restraint breaks',()=>{
  assert.equal(rows('d-incidents').length,53);
  assert.equal(rows('d-incidents').filter(r=>/,(module|shared|site|room),True,/.test(r)).length,49);
  assert.equal(sum(orders.map(r=>r.wheels),'episodes'),2592);
  assert.equal(rows('d-braking').length,10);
  assert.equal(brakes.length,10);
  assert.deepEqual(brakes.filter(r=>!r.passed).map(r=>[r.order,r.line]),[[10,3],[11,4]]);
  assert.ok(brakes.every(r=>r.passed===(Math.max(r.frame,r.parcel,r.truck)<5)));
});
