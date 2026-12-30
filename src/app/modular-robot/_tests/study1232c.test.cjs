/* eslint-disable @typescript-eslint/no-require-imports -- Offline checks of the FCDE C study links */
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync,statSync}=require("node:fs");
const {join}=require("node:path");
const {createRequire}=require("node:module");
const ts=require("typescript");
const React=require("react");
const {renderToStaticMarkup}=require("react-dom/server");

const directory=join(__dirname,"..");
const root=join(directory,"../../../public/modular-robot/study1232c");
const data=require("../_data/study1232c.json");
const report=JSON.parse(readFileSync(join(root,"data/study.json"),"utf8"));
const page=readFileSync(join(root,"index.html"),"utf8");
const source=file=>readFileSync(join(directory,"_components",file),"utf8");

function load(file) {
  const local=createRequire(join(directory,"_components",file));
  const {outputText,diagnostics}=ts.transpileModule(source(file), {
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,
                     esModuleInterop:true,target:ts.ScriptTarget.ES2022},
    reportDiagnostics:true
  });
  assert.deepEqual(diagnostics,[]);
  const exports={};
  new Function("require","exports",outputText)(name=>name.endsWith(".css")?{}:local(name),exports);
  return exports;
}
const View=load("Study1232C.tsx").default;
const picker=load("TrialVersion.tsx");
const render=(View,props)=>renderToStaticMarkup(React.createElement(View,props));

test("Both pickers include C. The existing A and B fragment behavior stays intact",()=>{
  for(const en of [false,true])for(const archive of [false,true]) {
    const html=render(picker.default,{value:"v1232-c",en,onChange:()=>{},archive});
    assert.equal((html.match(/value="v1232-c"/g)||[]).length,1);
    assert.equal((html.match(/ selected=""/g)||[]).length,1);
    assert.match(html,/value="v1232-c" selected=""/);
    assert.match(html,/v1\.2\.32-c/);
  }
  assert.equal(picker.latestTrial,"v1232");
  for(const trial of [null,"app","gate","walk"])assert.equal(picker.trialFromLink("v1232-c",trial),"v1232-c");
  assert.equal(picker.trialFromLink("latest","app"),"v1232");
  assert.equal(picker.trialFromLink("v1232","walk"),"v1232-b");
  assert.match(source("ResearchDock.tsx"),/case "v1232-c":return <Study1232C en=\{en\}\/>/);
  assert.match(source("SimulationTrials.tsx"),/version==="v1232-c"&&<Study1232C en=\{en\} anchor=\{false\}\/>/);
});

test("New language views link only to supplied sections and the last recorded G7 poses",()=>{
  assert.equal(data.version,report.version);
  assert.equal(data.provenance,report.provenance);
  assert.equal(data.preview,report.partial);
  const g7=Object.values(report.missions).filter(r=>r.control==="G7");
  assert.equal(data.runs.length,g7.length);
  if(!data.preview)assert.equal(g7.length,6);
  for(const anchor of [true,false])for(const en of [false,true]) {
    const html=render(View,{en,anchor}).replaceAll("&amp;","&");
    assert(!/undefined|NaN|Infinity|>null<|(?:href|src)="https?:/i.test(html));
    assert.equal(html.includes('id="v1232-c"'),anchor);
    assert.match(html,en?/When the signal drops/:/운반 중 신호가 끊기면/);
    assert.equal((html.match(/data-c-run=/g)||[]).length,g7.length);
    const all=Array.from(html.matchAll(/href="([^"]+)"/g),r=>r[1]);
    const videos=Number(data.elevatorVideo)+Number(data.compare66);
    assert.equal(all.length,17+g7.length+data.extra.length+videos);
    assert.equal(all.filter(h=>h==="/modular-robot/study1232c/orders.html").length,1);
    assert.equal(data.compare66,Boolean(report.release.retryPlayer));
    assert.equal(all.filter(url=>url.endsWith("?pair=66#release")).length,Number(data.compare66));
    assert.equal(all.filter(url=>url.endsWith("#release")).length,5+data.extra.filter(x=>x.tab==="release").length+videos);
    for(const [id,tab] of [["loadIntro","release"],["orderIntro","release"],["linkStudy","timing"],...data.extra.map(x=>[x.focus,x.tab])]) {
      assert.equal(all.filter(url=>url.endsWith("?focus="+id+"#"+tab)).length,1);
      assert(html.includes('data-c-focus="'+id+'"'));
    }
    for(const job of [17,6])assert.equal(all.filter(url=>url.endsWith("?pair="+job+"#release")).length,1);
    assert(html.includes('data-c-gpu="'+data.cuda.n+'"'));
    assert(html.includes(data.control.before.toLocaleString(en?"en-US":"ko-KR")+" → "+data.control.after));
    if(data.control.complete)assert(html.includes((data.control.speed/1000).toFixed(3)+" rad/s"));
    assert.equal(all.filter(url=>url.endsWith("#routes")).length,1);
    for(const link of all) {
      const url=new URL(link,"https://example.invalid");
      if(url.pathname==="/modular-robot/study1232c/orders.html"){
        assert(readFileSync(join(root,"orders.html"),"utf8").includes(data.provenance));
        continue;
      }
      assert.equal(url.pathname,"/modular-robot/study1232c/index.html");
      assert(page.includes('data-panel="'+url.hash.slice(1)+'"'));
    }
    for(const run of g7) {
      const row=data.runs.find(r=>r.id===run.key);
      const expected="?run="+run.key+"&frame="+run.score.frames+"#mission";
      assert.equal(all.filter(url=>url.endsWith(expected)).length,1);
      assert.equal(row.done,run.score.success);
      assert.equal(row.mm,run.score.checks.placed?run.score.placement_mm:null);
      assert.equal(row.met,run.met);
      assert.equal(row.kind,row.done?"complete":run.anticipated?"anticipated":run.score.checks.placed?"placed":run.score.halt_checked?"stopped":"incomplete");
      assert(html.includes('data-c-outcome="'+row.kind+'"'));
      if(row.kind==="placed"&&row.loss)assert(html.includes(row.loss+" ms"));
      assert.equal(row.seconds,run.score.time_s);
      assert(html.includes(en?row.routeEn:row.routeKo));
      for(const asset of [run.key,run.route+"_scene"]){
        if(!page.includes('id="p-'+asset+'"'))assert(statSync(join(root,"records",asset+".js")).size>1024);
      }
    }
    assert.equal(html.includes("<video"),data.video);
    if(data.elevatorVideo){
      assert.equal(all.filter(url=>url.endsWith("?pair=44#release")).length,1);
      assert.equal((html.match(/<video/g)||[]).length,2);
      for(const name of ["cover.jpg","journey.mp4","description.vtt"]){
        assert(html.includes('lift44/'+name));
        assert(statSync(join(root,'lift44',name)).size>250);
      }
      assert.equal(readFileSync(join(root,'lift44/description.vtt'),'utf8').match(/ --> /g).length,9);
    }
    if(data.video) {
      for(const asset of ["cover.jpg","journey.mp4"])assert(statSync(join(root,asset)).size>10000);
      const vtt=readFileSync(join(root,"description.vtt"),"utf8");
      assert.equal(vtt.match(/ --> /g).length,14);
      assert(html.includes('kind="descriptions"')&&html.includes('description.vtt'));
      assert.doesNotMatch(html,/auto[Pp]lay/);
    }
  }
});

test("The chart denominators match the stopping, timing and physics populations",()=>{
  const stops=report.board.lease.rows.filter(r=>r.expected_stop);
  assert.deepEqual(data.stops,{all:24,hold:stops.length,max:Math.max(...stops.map(x=>x.travel_mm))});
  const good=report.timing.ack.extended.filter(r=>r.fault==="control");
  assert.equal(good.length,2);
  for(const x of good){
    assert.equal(data.clocks.total,x.n);
    assert.equal(x.continuous,x.version==="G7R"?data.clocks.before:data.clocks.after);
  }
  const physical=report.gpu.lease.rows;
  assert.deepEqual(data.physics,{total:physical.length,differ:physical.filter(r=>r.disagree).length,
      both:physical.filter(r=>r.disagree&&r.disagree_support).length});
});

test("Matched routes separate expected stairs stops, lost passes and new passes",()=>{
  const rows=report.steeringPairs.rows;
  assert.equal(data.pairs.all,rows.length);
  assert.equal(data.pairs.gain,rows.filter(r=>r.g7s.met&&!r.g7.met).length);
  assert.equal(data.pairs.regression,rows.filter(r=>r.g7.met&&!r.g7s.met).length);
  for(const key of ["delivery","stop"]){
    const sub=rows.filter(r=>r.expect===(key==="stop"?"stop":"deliver"));
    assert.deepEqual(data.pairs[key],{before:sub.filter(r=>r.g7.met).length,after:sub.filter(r=>r.g7s.met).length,total:sub.length});
  }
  if(!data.preview){
    assert.equal(data.pairs.delivery.total,50);
    assert.equal(data.pairs.stop.total,22);
  }
});

test("C release counts commands after a fault separately from route and support outcomes",()=>{
  const c=data.control;
  const ref=report.release;
  const left=new Map(report.directions.rows.map(r=>[r.index,r]));
  const arm=k=>new Map(ref.arms["release_"+k].map(r=>[r.index,r]));
  const a=arm(245),b=arm(200);
  const matched=[...a.keys()].filter(k=>left.has(k));
  const reduced=[...a.keys()].filter(k=>b.has(k));
  const sum=src=>matched.reduce((n,k)=>n+(src.get(k).steering?.motion_after||0),0);
  assert.deepEqual(c,{
    feedback:matched.length,faults:matched.filter(k=>a.get(k).steering?.fault_ms!=null).length,
    before:sum(left),after:sum(a),paired:reduced.length,
    gain:reduced.filter(k=>!a.get(k).met&&b.get(k).met).length,
    lost:reduced.filter(k=>a.get(k).met&&!b.get(k).met).length,
    support:reduced.filter(k=>!a.get(k).wheel_loss_ms&&b.get(k).wheel_loss_ms).length,
    speed:ref.selection.default,complete:ref.selection.complete
  });
  assert.equal(c.after,0);
  if(!data.preview){
    assert.equal(c.feedback,72);
    assert.equal(c.paired,72);
    assert(c.complete);
    if(c.support||c.lost)assert.equal(c.speed,245);
  }
});

test("Load stop, order and D26x counts come from distinct comparisons",()=>{
  const ref=report.release;
  const arm=ref.summary["release_"+ref.selection.default];
  const stop=ref.loadStops.rows.find(r=>r.name==="G7F200-D26");
  const pair=ref.loadStops.pairs.find(r=>r.name===stop.name);
  const guard=ref.guard.summary.all;
  const order=ref.order.summary.counts["2"];
  const clean=report.timing.link.sensor.groups.find(r=>r.length===4&&r.link==="clean");
  assert.equal(stop.held,true);
  assert.equal(stop.delivered,false);
  assert.deepEqual(data.follow,{
    delivery:[arm.delivery.met,arm.delivery.n],stops:[arm.stops.met,arm.stops.n],
    lead:pair.lead_ms,loss:stop.loss_ms,fired:guard.fired,interrupted:guard.interrupted.length,
    scenes:order.n,motion:order.motion,flips:order.flips,groups:order.groups,host:clean.host,chain:clean.n
  });
  if(!data.preview)assert.deepEqual([guard.n,arm.delivery.n,arm.stops.n,guard.pending.length],[260,50,22,0]);
});

test("Additional study links use the correct population and permit partial previews",()=>{
  const r=report.release;
  const rows=r.portal.rows;
  const g=rows.flatMap(row=>row.observations);
  const expected=[{focus:"portalIntro",tab:"release",values:[rows.length,g.length,g.filter(v=>v.swivel_only).length]}];
  if(r.waiting){
    const p=r.waiting.pairs.filter(t=>t.group==="primary");
    expected.push({focus:"waitIntro",tab:"release",values:[p.length,p.filter(q=>q.transitions.clear!=null).length,p.filter(q=>q.new.met).length]});
  }
  if(r.liftPlayer){
    const q=r.exitWidth.pairs.find(r=>r.index===44);
    assert(!q.old.met && q.new.met && q.new.wheel_loss_ms===0 && q.new.bad_contacts===0);
    expected.push({focus:"exitIntro",tab:"release",values:[q.first/10,q.new.checks,q.new.total,q.new.placement_mm]});
  }
  if(r.liftRoutes){
    const all=r.liftRoutes.pairs;
    const counts=type=>["old","new"].map(key=>all.filter(q=>q.expect===type&&q[key].met).length);
    expected.push({focus:"liftRoutesIntro",tab:"release",values:[all.length,...counts("deliver"),...counts("stop"),
      all.filter(q=>q.old.met&&!q.new.met).length]});
  }
  if(r.liftPanel){
    const all=r.liftPanel.rows;
    const joint=all.filter(({outcomes:o})=>o.WE245.met&&!o.W80.met&&!o.E245.met&&!o.G7F.met);
    expected.push({focus:"liftPanelIntro",tab:"release",values:[all.length,joint.length,
      ...["G7F","W80","E245","WE245"].map(k=>all.filter(v=>v.outcomes[k].met).length)]});
  }
  if(r.boarding?.pairs.length){
    const byGroup=["P0","P8"].flatMap(group=>{
      const rows=r.boarding.pairs.filter(v=>v.group===group);
      return [rows.length,rows.filter(v=>v.new.met&&!v.old.met).length,rows.filter(v=>!v.new.met&&v.old.met).length];
    });
    expected.push({focus:"boardingIntro",tab:"release",values:byGroup});
  }
  const m=report.timing.link.motion?.summary;
  if(m?.paired)expected.push({focus:"movingD26x",tab:"timing",values:[m.alarms,m.host,m.stopped]});
  const supply=report.timing.link.motion?.supply;
  if(supply){
    const group=supply.rows.Linux;
    expected.push({focus:"supplyD27",tab:"timing",values:[group.length,
      ...["tx","feedback","inhibit","clamped","torque"].map(k=>group.filter(v=>v.channels[k].n>0).length)]});
  }
  const s=r.approach?.comparison.total;
  if(s?.n)expected.push({focus:"approachIntro",tab:"release",values:[s.n,s.before,s.after,s.gains,s.lost]});
  if(r.foyer){
    const values=["WE245","H30"].flatMap(arm=>{
      const trials=r.foyer.rows.filter(q=>q.arm===arm);
      const moves=trials.flatMap(q=>q.trace).filter(q=>q.kind==="forward");
      return [trials.length,moves.length,moves.filter(q=>q.band==="below").length];
    });
    expected.push({focus:"foyerIntro",tab:"release",values});
  }
  if(r.rangeScreen){
    const {fixture:{cases},rows,pairs}=r.rangeScreen;
    const changes=cases.WE245.filter((v,i)=>v.portal_mm_s!==cases.R255[i].portal_mm_s);
    expected.push({focus:"rangeIntro",tab:"release",values:[cases.WE245.length,changes.length,rows.length,
      rows.reduce((n,q)=>n+q.zeros,0),pairs.length,pairs.filter(q=>q.first!==null).length]});
  }
  if(r.straight?.rows.length){
    const {rows,pairs}=r.straight;
    expected.push({focus:"straightIntro",tab:"release",values:[rows.length,rows.filter(q=>q.first!==null).length,
      pairs.length,pairs.filter(q=>q.old.met).length,pairs.filter(q=>q.new.met).length,
      pairs.filter(q=>q.old.met&&!q.new.met).length]});
  }
  if(supply?.closed?.pairs.length){
    const {pairs}=supply.closed;
    const faults=pairs.filter(q=>q.mode!=="clean");
    expected.push({focus:"powerMotion",tab:"timing",values:[pairs.length,pairs.filter(q=>q.same_result).length,
      faults.length,...["matched","supply"].map(arm=>faults.filter(q=>q[arm].pass_motion).length),
      pairs.filter(q=>q.tx).length,pairs.filter(q=>q.brake.n>0).length,pairs.filter(q=>q.same_pose).length]});
  }
  const moved=supply?.closed?.onset?.rows.filter(q=>/^offset\d{2}$/.test(q.tag))||[];
  const faultsMoved=moved.filter(q=>q.mode!=="clean");
  if(faultsMoved.length){
    const clean=moved.filter(q=>q.mode==="clean");
    const delay=faultsMoved.map(q=>q.cut_ms-q.event);
    expected.push({focus:"faultClock",tab:"timing",values:[faultsMoved.length,Math.min(...delay),Math.max(...delay),
      delay.filter(v=>v>60).length,faultsMoved.reduce((n,q)=>n+q.requested,0),
      faultsMoved.filter(q=>q.pass_motion).length,clean.filter(q=>q.pass_motion).length,clean.length]});
  }
  const spans=supply?.closed?.encoderSpan?.rows||[];
  if(spans.length){
    const brief=spans.filter(q=>q.hits>0&&q.hits<4);
    const steady=spans.filter(q=>q.hits===4);
    const cuts=rows=>rows.filter(q=>q.cut_ms!=null).length;
    expected.push({focus:"encoderSpan",tab:"timing",values:[spans.length,brief.length,
      brief.filter(q=>q.steer_ms!=null).length,cuts(brief),brief.filter(q=>!q.same_pose).length,
      steady.length,cuts(steady),spans.reduce((n,q)=>n+q.late,0)]});
  }
  if(r.retryTrace){
    const rows=r.retryTrace.rows;
    const actions=arm=>rows.filter(q=>q.arm===arm).flatMap(q=>q.moves);
    const side=actions("P8").filter(q=>q.side),candidate=actions("C17");
    const missed=table=>table.filter(q=>[150,350,520].some(k=>q.samples[k][4]<17)).length;
    expected.push({focus:"retryIntro",tab:"release",values:[rows.length,rows.flatMap(q=>q.moves).length,
      side.length,missed(side),candidate.length,missed(candidate)]});
  }
  if(r.coverage?.grid.length){
    const values=["C17","L49"].flatMap((arm,j)=>{
      const rows=r.coverage.grid.filter(v=>v[arm]);
      return [rows.length,rows.filter(v=>v[j?"l_source":"c_source"]==="full").length,rows.filter(v=>v[arm].met).length];
    });
    expected.push({focus:"coverageIntro",tab:"release",values});
  }
  const compare=(pairs)=>[pairs.length,pairs.filter(q=>q.old.met).length,pairs.filter(q=>q.new.met).length,
    pairs.filter(q=>q.old.met&&!q.new.met).length,pairs.filter(q=>!q.old.wheel_loss_ms&&q.new.wheel_loss_ms).length];
  if(r.reseed?.pairs.length){
    const rows=r.reseed.pairs;
    expected.push({focus:"redrawIntro",tab:"release",values:[...compare(rows),
      rows.flatMap(q=>q.windows).filter(v=>v.passed).length]});
  }
  if(r.lastWait?.pairs.length){
    const rows=r.lastWait.pairs.filter(q=>q.draw==="original");
    const [n,b,a,,loss]=compare(rows);
    expected.push({focus:"lastWaitIntro",tab:"release",values:[n,rows.filter(q=>q.new.shift.length).length,
      b,a,loss,r.lastWait.pairs.length]});
  }
  if(r.shift?.runs.some(r=>r.arm==="C17")){
    const rows=r.shift.runs.find(v=>v.arm==="C17").rows;
    expected.push({focus:"shiftIntro",tab:"release",values:[r.shift.runs.length,rows.length,
      rows.reduce((s,v)=>s+v.input,0),rows.filter(v=>v.guard).length,
      rows.filter(v=>v.guard&&v.range.hit.swivel_only).length,Math.max(...rows.map(v=>v.count))]});
  }
  if(r.liftCall){
    const distinct=new Map(r.liftCall.runs.map(v=>[v.model,v]));
    const calls=[...distinct.values()].flatMap(v=>v.rows);
    expected.push({focus:"callIntro",tab:"release",values:[r.liftCall.runs.length,distinct.size,calls.length,
      calls.filter(v=>v.only).length,calls.filter(v=>v.horizon===520).length]});
  }
  if(r.confirmation?.pairs.length){
    const rows=r.confirmation.pairs;
    expected.push({focus:"confirmationIntro",tab:"release",values:[...compare(rows),
      rows.filter(q=>q.new.shift.length).length]});
  }
  if(r.followWheels?.rows.length){
    const rows=r.followWheels.rows;
    expected.push({focus:"followWheelIntro",tab:"release",values:[rows.length,
      ...["loss_ms","missing","exact_ms"].map(k=>rows.reduce((s,q)=>s+q[k],0)),
      rows.flatMap(q=>q.events).filter(e=>e.swap).length]});
  }
  if(r.contactStep?.rows.length){
    const cases=r.contactStep.rows;
    const extra=r.contactStep.validation?.rows||[];
    const samples=rows=>rows.reduce((total,v)=>total+v.minimum.length*1000/v.step_us,0);
    expected.push({focus:"contactStepIntro",tab:"release",values:[cases.length+extra.length,
      cases.length,24,samples(cases),extra.length,8,samples(extra)]});
  }
  if(r.liftMatrix?.rows.length){
    const {rows,scans}=r.liftMatrix;
    const counts=["G7F","W80","E245","WE245"].map(k=>rows.filter(x=>x.cells[k].met).length);
    expected.push({focus:"matrixIntro",tab:"release",values:[rows.length,...counts,scans.filter(q=>q.kind==="reuse").length]});
  }
  if(r.exitRetry?.rows.length){
    const rows=r.exitRetry.rows;
    const delivered=k=>{
      const group=rows.filter(q=>q.draw===k&&q.goal==="deliver");
      return [...["old","new"].map(arm=>group.filter(q=>q[arm].met).length),group.length];
    };
    expected.push({focus:"exitRetryIntro",tab:"release",values:[...delivered("original"),...delivered("reserve"),
      rows.filter(q=>q.draw==="reserve").length,rows.filter(q=>q.record!==null).length]});
  }
  if(r.retryOnly?.rows.length){
    const rows=r.retryOnly.rows;
    const news=rows.filter(q=>q.draw>0);
    const proposals=news.flatMap(q=>q.proposals);
    expected.push({focus:"retryOnlyIntro",tab:"release",values:[rows.length,news.length,
      ...["old","new"].map(k=>news.filter(q=>q[k].ride!==null).length),news.filter(q=>q.first!==null).length,
      news.filter(q=>q.old.ride!==null&&q.new.ride===null).length,
      proposals.filter(q=>q.reason==="accepted").length,proposals.length]});
  }
  if(r.retryPath?.rows.length){
    const all=r.retryPath.rows.flatMap(v=>v.moves);
    const group=r.retryPath.rows.filter(x=>x.level_um===17000).flatMap(x=>x.moves);
    const below=end=>group.filter(q=>q.samples.slice(0,end+1).some(v=>v[4]<=17)).length;
    expected.push({focus:"retryPathIntro",tab:"release",values:[r.retryPath.rows.length,all.length,
      all.reduce((n,t)=>n+t.samples.length,0),group.length,group.filter(v=>v.changed_ms===100).length,
      below(100),below(520),all.reduce((n,t)=>n+t.requests.length,0)]});
  }
  assert.deepEqual(data.extra,expected);
  if(!data.preview)assert.equal(expected.length,28);
});

test("The steering fixture and dual player trace to matched runs",()=>{
  const ref=report.release;
  const events=ref.gpu.pairs.filter(r=>!r.control);
  const at=(arm,r)=>ref.gpu.rows.find(x=>x.arm===arm&&x.id===r.id&&x.sub===r.sub);
  const pairs=events.map(r=>[at("G7",r),at("G7F",r)]);
  assert.deepEqual(data.cuda,{
    n:pairs.length,before:pairs.reduce((s,[v])=>s+v.after,0),after:pairs.reduce((s,[,v])=>s+v.after,0),
    poses:pairs.filter(([x,y])=>x.pose_hash===y.pose_hash).length,
    stopped:pairs.filter(([x,y])=>x.pass_motion&&y.pass_motion).length
  });
  if(!data.preview)assert.equal(events.length,208);
  const row=ref.playback.rows.find(r=>r.job===6&&r.rate===200);
  assert.equal(data.loss,row.loss_ms);
  assert.equal(data.loss,row.spans.reduce((s,[a,b])=>s+b-a+1,0));
  assert.deepEqual(ref.examples.rows.map(r=>r.job).sort((a,b)=>a-b),[6,6,17,17]);
  assert(ref.pairs.slower.changes.gain.includes(17));
});
