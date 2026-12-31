// Technical smoke matrix for the interactive simulator. Node 22+, no network.
// Specify one empty output directory on the test volume. --collect only reads
// existing traces, verifies the paired inputs and rebuilds the two public tables.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {configuration,worlds,furnish} from '../../../../public/modular-robot/field/geom.js';
import {engine} from '../../../../public/modular-robot/field/physics.js';
import {Mission} from '../../../../public/modular-robot/field/mission.js';
const root=fileURLToPath(new URL('../../../../public/modular-robot/field/',import.meta.url));
const args=process.argv.slice(2);
const suite=['--loads','--heavy'].includes(args[0])?args.shift().slice(2):'matrix';
const [out,collect,which]=args;
if(!out||collect&&!['--collect','--case'].includes(collect)||(collect==='--case'&&(!which||suite!=='matrix')))
  throw Error('check_field.mjs [--loads | --heavy] <new-directory> [--case 0-1 | --collect]');
const get=f=>JSON.parse(readFileSync(f,'utf-8'));
const hash=f=>createHash('sha256').update(readFileSync(path.join(root,f))).digest('hex');
const data=k=>get(path.join(root,'sites',k+'.json'));
const manifest=data('index'),catalog=manifest.cargo.concat(data('catalog'));
const keys=Object.keys(manifest.sites);
const limits=['step','blocked','stuck','uncertain','fit','handoff'];
const study=suite==='loads'?catalog:catalog.filter(o=>suite==='heavy'?['57','38'].includes(o.id):o.id==='50');
const largePairs=['1-7','7-1','7-3','3-7','8-7','7-8'];
const purpose={matrix:'one technical trial per directed pair',loads:'one furnished route with each load configuration',heavy:'two loads on six directed routes'}[suite];
const source=['geom.js','mission.js','navigator.js','search.js','mapping.js','sensors.js','physics.js',
  'engine/mujoco.js','engine/mujoco.wasm','sites/index.json','sites/catalog.json'];
const inputs=Object.fromEntries(source.map(f=>[f,hash(f)]));
assert.equal(manifest.catalog_sha,inputs['sites/catalog.json']);
for(const k of keys)assert.equal(hash('sites/'+k+'.json'),manifest.sites[k].sha);
const write=(name,body)=>writeFileSync(path.join(out,name),body,{flag:'wx'});
const run=collect!=='--collect';
if(run)mkdirSync(out);
const mj=run?await engine():null;
const rows=[];
const rounded=(n,scale=1)=>Number.isFinite(n)?Number((n*scale).toFixed(4)):null;
for(const [i,a] of keys.entries())for(const [j,b] of keys.entries())for(const load of study){
  if(i===j||which&&which!==i+'-'+j)continue;
  if(suite==='loads'&&(i!==0||j!==1))continue;
  if(suite==='heavy'&&!largePairs.includes(i+'-'+j))continue;
  const seed=1772+12*i+j,key=[i,j,seed].join('-')+(suite==='matrix'?'':'-'+load.id);
  const from=data(a),to=data(b),w=worlds(from,to,seed);
  const start=configuration(from,load,seed,'from'),end=configuration(to,load,seed,'to');
  let items=furnish(w.fromHome,catalog,start,load,[],seed);
  items=furnish(w.toHome,catalog,end,load,items,seed+9981);
  const cfg={seed,start,end,load,items,mode:'full'};
  let record;
  if(run){
    const s=new Mission(mj,from,to,cfg);
    try{
      let held=0;
      for(let ticks=0;ticks<5000&&!s.result;ticks++){
        s.step();
        held=limits.includes(s.reason)?held+1:0;
        if(held>100)break;
      }
      const {initialization,events,stats,result,stage,reason,time,track}=s;
      record={cfg,initialization,events,stats,result,stage,reason,time,track};
      write(key+'.json',JSON.stringify(record));
    }finally{s.dispose()}
  }else record=get(path.join(out,key+'.json'));
  const {stats:d,result,stage,reason,time,track}=record;
  assert.deepEqual(record.cfg,cfg);
  assert.equal(track.length,Math.round(time*10));
  assert.equal(track.at(-1)[0],time);
  if(!result&&time<500)assert.ok(track.length>=101&&track.slice(-101).every(q=>limits.includes(q[19])));
  if(result==='done')assert.ok(!d.collisions&&d.placement<=.06&&d.stableTime>=.5&&d.minLoad>=2&&d.minPad>=2);
  const status=result||(time>=500?'timeout':reason);
  const row={from:a,to:b,seed,load:load.id,furniture:items.length,status,phase:stage,elapsed_s:time,
    contacts:d.collisions,replans:d.replans,robot_m:rounded(d.distance),road_m:rounded(d.road),
    wheel_min_N:rounded(d.minLoad),pad_min_N:rounded(d.minPad),slip_max_mm:rounded(d.maxSlip,1000),
    tilt_max_deg:rounded(d.maxTilt),placement_mm:rounded(d.placement,1000),stable_s:rounded(d.stableTime)};
  rows.push(row);
  if(run)console.log(key,status,stage,time);
}
assert.equal(rows.length,which?1:suite==='loads'?103:suite==='heavy'?12:keys.length*(keys.length-1));
const outcomes={};
for(const q of rows)outcomes[q.status]=(outcomes[q.status]||0)+1;
const validation={format:'deulso-field-check/1',purpose,
  assumptions:{engine:'MuJoCo 4.1.0',step_ms:5,decision_ms:100,range_error_mm:2,load:suite==='matrix'?'50':study.map(q=>q.id),manual_gate:false,
    cut_after_consecutive_ticks:101,cut_reasons:limits,limit_s:500},inputs,outcomes,rows};
write(suite+'.json',JSON.stringify(validation,null,1)+'\n');
write(suite+'.csv',[Object.keys(rows[0]),...rows.map(q=>Object.values(q))].map(r=>r.join(',')).join('\n')+'\n');
console.log(outcomes);
