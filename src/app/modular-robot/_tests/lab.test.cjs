/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const orders=require('../_data/orders1233.json');
const traces=require('../_data/coast1233.json');

test('matched v1.2.33 runs keep interrupted orders and separate the extra pad check',()=>{
  assert.deepEqual(orders.map(o=>o.id),[2,9,10,11,12,13,16,17,20]);
  assert.deepEqual([0,1,2,3].map(i=>orders.filter(o=>o.mm[i]===null).map(o=>o.id)),[[12],[],[],[17]]);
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
