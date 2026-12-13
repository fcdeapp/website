/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {inflateSync}=require("node:zlib");
const assets="../../../../public/modular-robot/";
const base=resolve(__dirname,assets);
const file=name=>readFileSync(resolve(base,"journey",name));
const binary=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const json=name=>JSON.parse(file(name+".json"));
const exits=json("v125/departures"),data=binary(file("v125/departures.bin"));
const sites=Object.keys(json("v125/replay").cases);
const rad=Math.PI/180;

test("all departure and approach tracks move cab first, stopping at the last permitted point",async()=>{
  const {accessTrack,wheelPath}=await import(assets+"truck-drive.js");
  const {fleet}=await import(assets+"move-v123.js");
  assert.equal(createHash("sha256").update(new Uint8Array(data)).digest("hex"),exits.sha256);
  let outgoing=0,incoming=0,shortened=0,offset=0;
  for(const site of sites.sort()) {
    const index=json("v124/"+site+"-routes"),world=binary(file("v124/"+site+"-routes.bin"));
    for(const [id,spec] of Object.entries(fleet)) {
      const trial=index.trials.find(t=>t.approach==="inbound"&&t.truck===id);
      const out=accessTrack(index,world,spec,id,{site,index:exits,data});
      const enter=accessTrack(index,world,spec,id);
      assert.equal(!!out,trial.status==="clear");
      assert.equal(enter.points.length,trial.count);
      incoming++;
      if(out) {
        const row=exits.sites[site][id];
        assert.equal(row.offset,offset);
        offset+=row.count;
        assert.ok(Math.abs(out.length-row.length)<.001);
        assert.ok(out.points[0].distanceTo(enter.points.at(-1))<.0001);
        if(site!=="onebailey")assert.ok(row.axleTravelAfterGate>spec.length-spec.axle);
        if(row.endedAtRoadLimit)shortened++;
        outgoing++;
      }
      for(const track of [out,enter].filter(Boolean)) {
        const {points,distances,length}=track;
        for(let k=1;k<points.length;k++) {
          const ds=distances[k]-distances[k-1];
          if(ds<1e-6)continue;
          const yaw=rad*track.sample((distances[k]+distances[k-1])/(2*length))[3];
          const d=points[k].clone().sub(points[k-1]);
          const forward=-d.x*Math.cos(yaw)-d.y*Math.sin(yaw);
          assert.ok(forward>ds*.999,site+" "+id+" "+k);
        }
        for(const {center} of exits.wheels[id]) {
          const sample=wheelPath(track,center,spec.axle);
          let angle=0;
          for(let k=0;k<=120;k++) {
            const [roll,steer]=sample(k/120);
            assert.ok(Number.isFinite(roll)&&roll<=angle);
            if(center[0]>spec.axle-.01)assert.ok(Math.abs(steer)<1e-6);
            angle=roll;
          }
          assert.ok(angle<0);
        }
      }
    }
  }
  assert.equal(offset*20,data.byteLength);
  assert.deepEqual([outgoing,incoming,shortened],[29,45,5]);
});

test("both terrain flyovers advance and both ladder decks follow the commanded descent",async()=>{
  const {districtShot}=await import(assets+"district-v125.js");
  const {ladderStation}=await import(assets+"move-v123.js");
  for(const i of [0,1]) {
    const first=districtShot(i,0),last=districtShot(i,1);
    assert.ok(last.az>first.az);
    assert.equal(last.span>first.span,i===0);
    const station=ladderStation(binary(inflateSync(file("v125/ladder-0"+(6+i)+".bin"))));
    const top=station.sample(0).z;
    assert.ok(top>station.bottom.z);
    for(let k=0;k<=1000;k++) {
      const f=k/1000;
      assert.ok(Math.abs(station.sample(f).z-(top+(station.bottom.z-top)*f))<1e-5);
    }
  }
});

test("actual Three.js player moves the truck forward relative to the site even after a chapter seek",async t=>{
  const {prepareMove}=await import(assets+"move-v123.js");
  const T=await import(assets+"three.module.min.js");
  t.mock.method(globalThis,"fetch",async url=>{
    assert.ok(url.startsWith("/modular-robot/"));
    return new Response(readFileSync(resolve(base,url.slice("/modular-robot/".length))));
  });
  const read=async (name,signal,bin)=>bin?binary(file(name)):JSON.parse(file(name));
  const ctrl=new AbortController();
  t.after(()=>ctrl.abort());
  const mount=await prepareMove(read,ctrl.signal,"mokdong","hannam","03_mighty_24_high","07");
  const view={camera:new T.PerspectiveCamera(),scene:new T.Scene(),box:new T.BoxGeometry(),
    dataset:{},sun:new T.DirectionalLight(),clientWidth:1100,clientHeight:570,
    azimuth:0,elevation:.66,cut:new T.Plane(),skirting:new T.Plane(),aboveSkirting:new T.Plane(),
    foreground:new T.Plane(),buildRoom(){},renderFrame(){}};
  const {draw,info}=mount(view);
  const truck=view.scene.getObjectByName("moving-truck");
  for(const action of ["departure","approach"]) {
    const road=view.scene.getObjectByName(action+"-road");
    const i=info.chapters.findIndex(c=>c.action===action);
    const a=info.chapters[i].time,b=info.chapters[i+1].time;
    function matrix(f){
      draw(a+(b-a)*f);
      assert.ok(road.visible&&truck.visible);
      road.updateMatrix();
      return road.matrix.clone().invert().multiply(truck.matrix);
    }
    const first=matrix(.1);
    let before=first;
    for(let j=11;j<=90;j++) {
      const m=matrix(j/100);
      const delta=new T.Vector3().setFromMatrixPosition(m).sub(new T.Vector3().setFromMatrixPosition(before));
      assert.ok(delta.dot(new T.Vector3(-1,0,0).transformDirection(m))>0,action+" "+j);
      before=m;
    }
    assert.deepEqual(matrix(.1).elements,first.elements);
  }
});
