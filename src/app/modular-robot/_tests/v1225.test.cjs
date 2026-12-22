/* eslint-disable @typescript-eslint/no-require-imports -- Node tests of the published view */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const data = require('../_data/v1225.json');
const diag = require('../_data/diagnostics1225.json');
const controls = require('../_data/controls1225.json');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function compile(file){
  const mod = {};
  const {diagnostics,outputText} = ts.transpileModule(read(file),{
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
    reportDiagnostics:true
  });
  assert.deepEqual(diagnostics,[]);
  new Function('exports','require',outputText)(mod,n=>{
    if(n.endsWith('.module.css'))return {default:{}};
    if(n.endsWith('v1225.json'))return {default:data};
    if(n.endsWith('diagnostics1225.json'))return {default:diag};
    if(n.endsWith('controls1225.json'))return {default:controls};
    if(n.endsWith('sceneModule'))return compile('_components/sceneModule.ts');
    if(n.endsWith('Audit1225'))return compile('_components/Audit1225.tsx');
    if(n.endsWith('siteNames'))return compile('_data/siteNames.ts');
    if(n.endsWith('localMap1225.json'))return {default:require('../_data/localMap1225.json')};
    if(n.endsWith('desk1225.json'))return {default:require('../_data/desk1225.json')};
    if(n.endsWith('localMapDesk1225.json'))return {default:require('../_data/localMapDesk1225.json')};
    if(n.endsWith('otherOrders1225.json'))return {default:require('../_data/otherOrders1225.json')};
    if(n.endsWith('Desk1225'))return compile('_components/Desk1225.tsx');
    if(n.endsWith('LocalMap1225'))return compile('_components/LocalMap1225.tsx');
    if(n.endsWith('Observation1225'))return compile('_components/Observation1225.tsx');
    return require(n);
  });
  return mod;
}
const Study=compile('_components/Study1225.tsx').default;
const render=props=>renderToStaticMarkup(React.createElement(Study,props));
const sum=(rows,key)=>rows.reduce((v,r)=>v+Number(r[key]),0);
const groups=data.batches, here=data.routes;
const ids=groups.map(g=>g.id);

test('The public release contains exactly the completed locked sets, including failures',()=>{
  assert.equal(data.version,'1.2.25');
  if(process.env.DEULSO_AUDIT_PREVIEW==='1'){
    assert.ok(data.preview);
    assert.ok(render({en:false}).includes('검수 중'));
  }else{
    assert.equal(data.preview,false);
    assert.deepEqual(ids,['autonomous','survey_repeat','survey_unseen','contour_preserve','contour_recheck','contour_fresh']);
    assert.equal(data.totals.n,216);
    assert.equal(data.totals.seeds,108);
    assert.equal(data.solvers.length,5);
  }
  assert.equal(data.registered,0);
  assert.equal(data.sites.length,9);
  assert.equal(data.phases.length,13);
  assert.equal(here.length,72);
  assert.equal(data.sample.code,'F050');
  assert.equal(data.sample.net,6.5);
  assert.ok(data.sample.carried>data.sample.net);
  const all=new Set(here.map(r=>r.origin+' '+r.destination));
  for(const a of data.sites)for(const b of data.sites)assert.equal(all.has(a+' '+b),a!==b);
  assert.deepEqual(groups.slice(0,3).map(r=>r.passed),[61,72,70]);
  assert.equal(groups[ids.indexOf('contour_recheck')].passed,72);
  assert.equal(groups[0].reasons.dock_timeout,11);
  assert.equal(groups[2].reasons['actor_clearance_1ms+separation'],2);
  assert.deepEqual(data.doors,{samples:9,adaptive:9,openLoopContacts:9});
  assert.deepEqual(data.solvers.slice(0,2).map(q=>q.aligned),[8,9]);
  assert.doesNotMatch(JSON.stringify(data),/\/Users\/|\/private\/|https?:|\.zip|drive\.google|\.npz|\.xml|qpos|qvel|latitude|longitude|address|<script/i);
});

test('Each destination decision belongs to one reciprocal pair. No extra credit for packet replay',()=>{
  for(const [i,g] of groups.entries()){
    const records=here.map(a=>a.results[i]);
    assert.equal(records.length,g.count);
    assert.equal(sum(records,'completed'),g.passed);
    assert.equal(sum(records,'frames'),g.frames);
    assert.equal(sum(records,'exact'),g.exact);
    assert.equal(sum(records,'contacts'),g.contacts);
    assert.equal(sum(records,'camera'),g.optical);
    assert.equal(sum(records,'proof'),2*g.proved);
    assert.equal(g.count,2*g.pairs);
    assert.equal(g.passed+Object.values(g.reasons).reduce((v,q)=>v+q,0),g.count);
    for(const {results,origin,destination} of here){
      const r=results[i];
      assert.equal(results.length,groups.length);
      assert.notEqual(destination,r.other);
      const twin=here.find(a=>a.origin===origin&&a.destination===r.other).results[i];
      assert.equal(twin.other,destination);
      assert.equal(twin.proof,r.proof);
      assert.ok(!r.proof||r.completed&&r.camera&&r.exact&&twin.completed&&twin.camera&&twin.exact);
      assert.equal(r.stages.reduce((v,q)=>v+q,0),r.frames);
      assert.equal(Math.round(10*r.seconds),r.frames);
      if(r.completed){
        assert.equal(r.stages.length,13);
        assert.equal(r.cause,'pass');
        assert.ok(r.mm>=0&&r.mm<=20&&r.contacts===0&&r.gap>=250);
      }else{
        assert.notEqual(r.cause,'pass');
        assert.equal(r.mm,null);
      }
    }
  }
  const final=groups.filter(g=>g.id.startsWith('contour_'));
  assert.equal(new Set(final.map(r=>r.controller)).size,1);
  assert.equal(new Set(final.map(r=>r.seed)).size,final.length);
  assert.equal(data.totals.passed,sum(final,'passed'));
  assert.equal(data.totals.backed,sum(final,'backed'));
  assert.equal(data.totals.frames,sum(final,'frames'));
  assert.equal(data.totals.pairs,sum(final,'proved'));
});

test('Clearance plot bins match measured minima and keep the shared approach as one encounter',()=>{
  const e=data.encounter;
  assert.equal(e.src,'onebailey');
  assert.equal(e.count,1);
  const relevant=data.routes.filter(r=>r.origin===e.src&&e.dest.includes(r.destination));
  const col=data.batches.findIndex(r=>r.id==="contour_recheck");
  assert.equal(relevant.length,2);
  assert.equal(e.rerun.displayed,relevant.find(r=>r.destination===e.dest[0]).results[col].frames);
  assert.equal(e.rerun.frames,relevant.reduce((a,r)=>a+r.results[col].frames,0));
  assert.equal(e.rerun.orders,2);
  assert.equal(e.rerun.credit,0);
  assert.equal(e.limit,250);
  assert.equal(e.cap,900);
  assert.equal(e.common,e.tick+1);
  assert.deepEqual(e.traces.map(q=>Math.min(...q.mm)),[211.42,691.93]);
  for(const q of e.traces){
    assert.ok(q.mm.every(x=>x>=0&&x<=e.cap));
    assert.equal(+q.low.toFixed(2),q.mm[q.bin-q.first]);
    assert.equal(q.mm[q.bin-q.first],Math.min(...q.mm));
  }
  assert.ok(e.traces[0].under>0);
  assert.equal(e.traces[1].under,0);
});

test('Bilingual results open from the chosen move, the archive, the research page and the main page',()=>{
  const initial={from:'eunma',to:'hannam'};
  for(const en of [true,false]){
    const body=render({en,initial});
    assert.match(body,/id="v1225"/);
    assert.match(body,/data-route="eunma-hannam"/);
    assert.match(body,/data-trial-version="1\.2\.25"/);
    assert.match(body,/0\/9/);
    assert.match(body,/LiDAR/);
    assert.match(body,/F050/);
    if(en)assert.doesNotMatch(body,/[가-힣]/);
    const archive=render({en,archive:true});
    assert.match(archive,/id="simulation-1225"/);
    assert.doesNotMatch(archive,/id="v1225"/);
  }
  for(const file of ['_components/ResearchDock.tsx','_components/SimulationTrials.tsx','research/ResearchWorkbench.tsx']){
    const src=read(file);
    assert.ok(src.indexOf('<Study1225 ')>0&&src.indexOf('<Study1225 ')<src.indexOf('<Study1224 '));
    if(!file.includes('SimulationTrials'))assert.match(src,/"v1225"/);
  }
});

test('The 13-stage sensor example matches its paired transport and contains summaries only',()=>{
  const scan=require('../../../../public/modular-robot/journey/v1225/observations.json');
  const q=here.find(r=>r.origin===scan.src&&r.destination===scan.dst).results[ids.indexOf(scan.set)];
  assert.equal(q.frames,scan.count);
  assert.ok(q.proof&&q.exact&&q.completed);
  assert.equal(scan.credited,0);
  assert.equal(scan.stepMs,100);
  assert.equal(scan.bins,16);
  assert.equal(scan.frames[0].t,0);
  assert.equal(scan.frames.at(-1).t,scan.count-1);
  assert.equal(scan.frames.length,1245);
  assert.equal(scan.starts.length,13);
  for(const [i,j] of scan.starts.entries()){
    assert.equal(scan.frames[j].phase,i);
    assert.equal(scan.frames[j].t,q.stages.slice(0,i).reduce((a,b)=>a+b,0));
  }
  for(const [i,z] of scan.frames.entries()){
    if(i)assert.ok(z.t>scan.frames[i-1].t&&z.t-scan.frames[i-1].t<=10);
    assert.deepEqual(Object.keys(z).sort(),'angle cm errorMM jack kind light phase ray speed stale t truck'.split(' '));
    assert.equal(z.light.length,z.truck?32:64);
    assert.equal(z.cm.length,z.light.length);
    assert.equal(z.ray.length,z.cm.length);
    assert(z.ray.every((k,i)=>Number.isInteger(k)&&(z.cm[i]?(k>=0&&k<(z.truck?40:30)):k===-1)));
    assert.equal(z.stale,z.kind==='stale');
    assert.ok(z.light.every(l=>Number.isInteger(l)&&l>=0&&l<=255));
    assert.ok(z.cm.every(r=>Number.isInteger(r)&&r>=0&&r<=(z.truck?1600:850)));
    assert.ok(z.speed>=0);
    if(z.kind==='stale')assert.equal(z.speed,0);
  }
  const at=k=>scan.frames[scan.events[k]];
  for(const k of ['order','hold','open','stale','contour','truck','arrive','complete'])assert.equal(at(k).kind,k);
  assert.equal(at('contour').t,data.encounter.tick);
  assert.equal(at('order').truck,true);
  assert.equal(at('complete').t,scan.count-1);
});

const {EvidenceTitle,LoadResults,SignalResults}=compile('_components/Audit1225.tsx');
const staticView=(component,props)=>renderToStaticMarkup(React.createElement(component,props));
test('One-bay counts keep untested directions, repetitions and failures separate from demonstrations',()=>{
  const {coverage:c}=diag;
  assert.equal(diag.version,data.version);
  assert.equal(diag.preview,data.preview);
  assert.deepEqual(diag.sites,data.sites);
  assert.equal(c.count,100);
  assert.equal(c.grid,7200);
  assert.equal(c.qualifying,11);
  assert.equal(c.withoutMass,6);
  assert.equal(c.outside,83);
  if(!data.preview){
    assert.equal(c.products.length,c.qualifying);
    assert.equal(c.measured,225);
    assert.equal(c.trials,369);
  }
  let n=0,measured=0,passed=0,always=0;
  const names=new Set();
  for(const row of c.products){
    assert(row.kg>0&&!names.has(row.id));names.add(row.id);
    assert.equal(Object.keys(row.routes).length,["F050","F072"].includes(row.id)?72:9);
    assert.equal(row.n,Object.values(row.routes).flat().length);
    for(const [slot,tests] of Object.entries(row.routes)){
      const [a,b]=slot.split("-");
      assert.ok(a!==b&&data.sites.includes(a)&&data.sites.includes(b));
      assert.equal(tests.length,row.id==="F050"?3:1);
      measured++;
      if(tests.every(t=>t.reason==="pass"))always++;
      for(const run of tests){
        assert(run.seconds>=0&&run.contacts>=0);
        if(run.reason==="pass"){
          assert.equal(run.contacts,0);
          assert.equal(run.stage,"release");
          passed++;
        }
        n++;
      }
    }
  }
  assert.deepEqual([measured,always,n,passed],[c.measured,c.always,c.trials,c.passed]);
  const table=c.products.find(v=>v.id==="F072");
  assert.equal(table.routes["bangbae_grand_xi-onebailey"][0].reason,"search_timeout");
  for(const en of [false,true]){
    const page=staticView(LoadResults,{initial:'bangbae_grand_xi-onebailey',en});
    assert.equal((page.match(/data-cell=/g)||[]).length,72);
    assert.equal((page.match(/data-result="no"/g)||[]).length,1);
    const choices=key=>page.match(new RegExp('<select[^>]*data-'+key+'[^>]*>([\\s\\S]*?)</select>'))?.[1].match(/<option /g)?.length;
    assert.equal(choices("load-id"),c.products.length);
    assert.equal(choices("desk-order"),require('../_data/desk1225.json').total);
    assert.match(page,/data-verdict="search_timeout"/);
    assert.doesNotMatch(page,/undefined|NaN/);
    assert.ok(staticView(EvidenceTitle,{en,load:true}).includes('7,200'));
  }
});

test('Fault interventions and host retests cannot create completed journeys',()=>{
  assert.equal(diag.signals.hidden,14);
  assert.equal(diag.signals.cycles,19757);
  assert.deepEqual(diag.signals.probes.map(p=>[p.n,p.prior]),[[28,28],[28,28],[28,0]]);
  if(!data.preview)assert(diag.signals.probes.every(p=>p.retest!==null));
  assert.deepEqual(diag.receiver.map(r=>[r.os,r.original,r.later,r.identical]),[
    ["Linux",false,true,false],["Darwin",true,true,true]]);
  for(const en of [false,true]){
    const page=staticView(SignalResults,{en});
    assert.equal((page.match(/data-change=/g)||[]).length,3);
    assert.ok(page.includes("19,757"));
    assert.doesNotMatch(page,/undefined|NaN/);
  }
  assert.doesNotMatch(JSON.stringify(diag),/\/Users\/|\/private\/|https?:|\.zip|drive\.google|\.npz|\.xml|qpos|qvel|latitude|longitude|address|<script/i);
});

test('Intervention panels preserve the unit of analysis for every reported outcome',()=>{
  const {Comparisons}=compile('_components/Audit1225.tsx');
  const cards=controls.panels;
  assert.equal(controls.version,data.version);
  assert.equal(controls.shadow.events+controls.shadow.missing,72*14*2);
  assert.deepEqual(controls.shadow.table.map(t=>[t.prior,t.shadow]),[[2016,2016],[0,2016],[0,0]]);
  assert.equal(controls.shadow.extra,0);
  assert.equal(controls.preview,data.preview);
  assert.equal(cards.length,new Set(cards.map(r=>r.key)).size);
  if(!data.preview){
    assert.equal(cards.length,16);
    const cab=cards.find(p=>p.key==="cab");
    assert.equal(cab.values.length,15);
    assert.deepEqual(cab.values.map(v=>v.n),Array.from({length:5},()=>[9,9,18]).flat());
    assert.match(cab.values[8].caption[1],/contact/);
    assert.ok(cab.values[8].passed>=2);
  }
  for(const panel of cards){
    assert.match(panel.proof,/^[a-f0-9]{64}$/);
    for(const row of panel.values){
      assert(Number.isInteger(row.passed)&&Number.isInteger(row.n)&&row.n>0&&row.passed>=0&&row.passed<=row.n);
      assert.equal(row.caption.length,2);
    }
  }
  const visible=cards.filter(q=>!['payloads','stand'].includes(q.key));
  for(const en of [true,false]){
    const view=staticView(Comparisons,{en});
    assert.doesNotMatch(view,/NaN|undefined/);
    assert.equal((view.match(/<option /g)||[]).length,visible.length);
    assert.match(view,/data-contrast=/);
  }
  assert.doesNotMatch(JSON.stringify(controls),/\/Users\/|\/private\/|https?:|\.zip|drive\.google|\.npz|\.xml|qpos|qvel|latitude|longitude|<script/i);
});

test('Steering deviations preserve all 26 paired traces including regressions',()=>{
  const {course:b}=controls;
  assert.deepEqual([b.physicalCredit,b.lines.length,b.stepMs,b.points],[0,26,100,1560]);
  assert.equal(b.files.length,3);
  assert(b.files.every(x=>/^[a-f0-9]{64}$/.test(x)));
  const last=k=>b.lines.map(q=>q[k][59]).sort((x,y)=>x-y);
  const median=k=>(last(k)[12]+last(k)[13])/2;
  assert.equal(median('live'),b.medianLive);
  assert.equal(median('recorded'),b.medianRecorded);
  const better=b.lines.filter(q=>q.live[59]<q.recorded[59]).length;
  assert.equal(better,18);
  assert.equal(controls.panels.find(p=>p.key==='bias').values.at(-1).passed,better);
  for(const [i,q]of b.lines.entries()){
    assert.equal(q.phase,Math.floor(i/2));
    assert.equal(q.sign,q.phase%2?-1:1);
    assert.ok(q.src!==q.dst&&data.sites.includes(q.src)&&data.sites.includes(q.dst));
    assert.ok(q.reacted>0&&q.reacted<=30);
    assert.equal(q.live[0],q.recorded[0]);
    for(const series of [q.live,q.recorded]){
      assert.equal(series.length,60);
      assert.ok(series.every(x=>Number.isFinite(x)&&x>=0));
    }
  }
});
