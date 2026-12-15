/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {gunzipSync}=require('node:zlib');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const dir='../../../../public/modular-robot/';
const read=file=>readFileSync(resolve(__dirname,dir,'journey',file));
const sites=Object.keys(JSON.parse(read('v125/replay.json')).cases);
const wheels=JSON.parse(read('v125/departures.json')).wheels;
function asset(site){
  const bytes=gunzipSync(read('v126/gate-'+site+'.bin'));
  return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}

test('current entrance layers are site-specific and keep metre scale and orientation',async()=>{
  const {gateData,entranceModel}=await import(dir+'entrance-v126.js');
  const layer={onebailey:'arch','onebailey-north':'arch',mokdong:'booth',bangbae_grand_xi:'post',
    apgujeong:'barrier',jamsil:'paint',eunma:'stone',olympic:'terrain',towerpalace:'canopy',hannam:'boundary'};
  assert.equal(sites.length,9);
  for(const id of [...sites,'onebailey-north']){
    const data=gateData(asset(id),id);
    const [[a,b,c],[d,e,f],[g,h,i]]=data.axes;
    const determinant=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
    assert.ok(Math.abs(determinant-1)<1e-6,id);
    assert.equal(data.lanes.length,id.endsWith('-north')?0:2);
    const {group}=entranceModel(data);
    assert.ok(group.getObjectByName(layer[id]),id);
    for(const {name,index,xyz} of data.parts) {
      assert.ok(index.length%3===0&&index.every(i=>i*3<xyz.length),id+' '+name);
      assert.ok(xyz.every(Number.isFinite));
    }
  }
  assert.throws(()=>gateData(asset('onebailey'),'eunma'));
});

test('all 90 approaches travel cab first, with deterministic wheel contact and no blocked-arm crossing',async()=>{
  const {gateData,entranceTrack}=await import(dir+'entrance-v126.js');
  const {fleet}=await import(dir+'move-v123.js');
  let checked=0;
  for(const site of sites){
    const data=gateData(asset(site),site);
    const {trials}=JSON.parse(read('v124/'+site+'-routes.json'));
    for(const [id,spec] of Object.entries(fleet))for(const out of [false,true]){
      const blocked=trials.find(t=>t.truck===id&&t.approach==='inbound').status!=='clear';
      const track=entranceTrack(data,spec,out,blocked,wheels[id][0].center[0]);
      const sign=out?-1:1;
      const first=track.sample(0);
      let prev;
      for(let i=0;i<=100;i++){
        const pose=track.sample(i/100);
        const {center,lift}=track.pose(i/100);
        assert.ok(pose.every(Number.isFinite));
        assert.ok(prev===undefined||(pose[0]-prev)*sign>0);
        assert.ok(Math.abs(pose[4])<15&&Math.abs(pose[5])<.15);
        prev=pose[0];
        if(site==='apgujeong'||(blocked&&['bangbae_grand_xi','mokdong','eunma','olympic'].includes(site))){
          assert.ok(center+spec.length/2<=-1.14);
        }
        if(site==='mokdong'&&Math.abs(center+.38)<=spec.length/2+.1)assert.equal(lift,1);
        if(blocked)assert.equal(lift,0);
      }
      assert.deepEqual(track.sample(0),first);
      checked++;
    }
  }
  assert.equal(checked,90);
});

test('the booth retains all three hinged signs and moves only the selected arm',async()=>{
  const {gateData,entranceModel}=await import(dir+'entrance-v126.js');
  const {group,open}=entranceModel(gateData(asset('mokdong'),'mokdong'));
  for(const lane of ['visitor','exit']){
    const hinge=group.getObjectByName(lane).parent;
    open(lane,1);
    assert.ok(Math.abs(hinge.rotation.x)===Math.PI/2);
    assert.equal(group.getObjectByName('resident').parent.rotation.x,0);
    open(lane,0);
    assert.ok(hinge.rotation.x===0);
  }
});
