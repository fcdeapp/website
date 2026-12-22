/* eslint-disable @typescript-eslint/no-require-imports -- CLI checks of a locally served Pages build */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PW_MODULE||"playwright-core");
const inventory=require("../../../../public/modular-robot/journey/v1225/items.json");
const cfg=JSON.parse(process.argv[2]||"{}");
const report={plays:[],errors:[],http:[],width:cfg.width||1350,language:cfg.en?"en":"ko"};
const saved=cfg.out?path.resolve(cfg.out):null;
const base=cfg.live?"https://website.fcde.app":"http://127.0.0.1:"+Number(cfg.port||46327);
if(cfg.live)assert(cfg.release&&!cfg.cut&&!cfg.scripts&&!cfg.badAtlas,"live is read-only without test faults");
const estates=Object.keys(inventory.lifts);
const display=require("../_data/sites-display.json").sites;
const productIDs=inventory.products.map(p=>p.id);
const en=!!cfg.en;
async function run(){
  if(saved)fs.mkdirSync(saved,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:[
    "--disable-background-networking","--disable-sync","--no-first-run","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"
  ]});
  const page=await browser.newPage({deviceScaleFactor:1,locale:en?"en-US":"ko-KR",reducedMotion:cfg.motion?"no-preference":"reduce",
    viewport:{width:report.width,height:cfg.height||940}});
  page.setDefaultTimeout(25000);
  page.on("pageerror",e=>report.errors.push(String(e)));
  const cut="/modular-robot/journey/sites060/site-v060-olympic_street.bin";
  report.network={requests:0,reset:0,restored:0,errors:[]};
  const scripts=report.scripts={};
  report.atlas={requests:0,rejected:false};
  if(cfg.scripts)for(const name of ["journey-viewer","cargo-v1225","trial-v1225"]){
    scripts["/modular-robot/"+name+".js"]={dropped:"",recovered:0};
  }
  page.on("console",e=>{
    if(e.type()!=="error")return;
    if(Object.values(scripts).some(row=>row.dropped===e.location().url&&row.dropped)&&e.text().includes("ERR_CONNECTION_RESET")){
      report.network.errors.push(e.text());return;
    }
    if(cfg.cut&&e.location().url===base+cut&&e.text().includes("ERR_CONNECTION_RESET")){
      report.network.errors.push(e.text());
    }else report.errors.push(e.text().slice(0,320));
  });
  page.on("response",r=>{
    if(r.status()>=400)report.http.push([r.status(),r.url().slice(0,175)]);
    if(r.url()===base+cut&&r.ok())report.network.restored++;
    const url=new URL(r.url());
    if(scripts[url.pathname]?.dropped&&r.ok()&&url.searchParams.has("retry"))scripts[url.pathname].recovered++;
  });
  page.on("requestfailed",r=>{
    if(new URL(r.url()).origin===base){
      (report.failedRequests??=[]).push([r.url().split(base)[1],r.failure()?.errorText]);
    }
  });
  await page.route(/^https?:/,r=>{
    const u=new URL(r.request().url());
    if(u.origin!==base||r.request().method()!=="GET")return r.abort();
    if(scripts[u.pathname]&&!scripts[u.pathname].dropped){
      scripts[u.pathname].dropped=u.href;
      return r.abort("connectionreset");
    }
    if(u.pathname==="/modular-robot/journey/v1225/atlas.bin"){
      report.atlas.requests++;
      if(cfg.badAtlas&&report.atlas.requests===1){
        const name=path.join(__dirname,"../../../../public/modular-robot/journey/v1225/atlas.bin");
        const copy=fs.readFileSync(name);copy[65536]^=1;
        return r.fulfill({status:200,contentType:"application/octet-stream",body:copy});
      }
    }
    if(u.pathname===cut){
      report.network.requests++;
      if(cfg.cut&&!report.network.reset){
        report.network.reset++;
        return r.abort("connectionreset");
      }
    }
    return r.continue();
  });
  const one=s=>page.locator(s).first();
  const snapshot=async(name,sel)=>{
    if(!saved)return;
    if(sel)await one(sel).evaluate(e=>window.scrollTo({top:scrollY+e.getBoundingClientRect().top-77,behavior:"instant"}));
    await page.waitForTimeout(180);
    await page.screenshot({path:path.join(saved,name+".jpg"),quality:83});
  };
  const fit=async label=>{
    const [a,b]=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
    assert(b<=a+1,label+" layout "+a+" vs "+b);
  };
  const exact=(a,b)=>({name:en?b:a,exact:true});
  const range=async (n,v)=>n.evaluate((el,t)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,t);
    el.dispatchEvent(new Event("input",{bubbles:true}));
  },v);
  const choose=async (sel,a,b)=>{
    const pair=page.locator(sel);
    if(await pair.nth(1).inputValue()===a){
      const used=await pair.first().inputValue();
      await pair.nth(1).selectOption(estates.find(k=>k!==a&&k!==used&&k!==b));
    }
    await pair.first().selectOption(a);
    await pair.nth(1).selectOption(b);
    assert.deepEqual(await pair.evaluateAll(es=>es.map(e=>e.value)),[a,b]);
  };
  const speed=one("[data-move-playback-controls] input[type=range]");
  const frame=one("[data-full-move-frame]");
  async function play(id,i){
    const [from,to]=cfg.pair||[estates[i%9],estates[(i+3+Math.floor(i/9))%9]];
    assert(estates.includes(from)&&estates.includes(to)&&from!==to,"Invalid test direction");
    const record={from,to,id};
    report.plays.push(record);
    await choose("[data-move-route-form] select",from,to);
    await one('[data-item-choice="'+id+'"]').click();
    assert.equal(await one('[data-item-choice][aria-pressed=true]').getAttribute('data-item-choice'),String(id));
    const history=!id&&cfg.archive;
    if(history)await one("[data-bed-history]").click();
    await one("button[aria-controls=move-vehicles]").click();
    const selectors=page.locator("#move-vehicles fieldset");
    const ladders=selectors.nth(0).locator("button"),trucks=selectors.nth(1).locator("button");
    await ladders.nth(i%2).click();
    const enabled=await trucks.evaluateAll(bb=>bb.map((b,k)=>b.disabled?-1:k).filter(k=>k>=0));
    assert(enabled.length);
    const truck=enabled[i%enabled.length];
    await trucks.nth(truck).click();
    record.truck=truck;record.ladder=i%2?"07":"06";
    await page.keyboard.press("Escape");
    if(i===0||cfg.shots)await snapshot("pick_"+id,"[data-product-picker]");
    await page.getByRole("button",exact("출발하기","Start move")).first().click();
    await one('[data-move-phase="playing"]').waitFor({timeout:95000});
    await frame.getByRole("button",exact("일시 정지","Pause")).first().click();
    const player=frame.locator("journey-viewer");
    const prop=(k)=>player.getAttribute("data-"+k);
    assert.equal(await prop("mode"),history?"move":"shipment");
    assert.equal(await prop("site"),from);
    assert.equal(await prop("destination"),to);
    assert.equal(await prop("ladder"),record.ladder);
    const meta=await player.evaluate(e=>{
      const {chapters,duration,product,autonomousClaim}=e.transport.info;
      return {chapters:chapters.map(q=>[q.action,q.time,q.seconds,q.side]),duration,code:product?.code,autonomousClaim};
    });
    const scenes=meta.chapters;
    record.scenes=scenes.length;record.duration=meta.duration;
    const ref=meta.chapters.map(v=>v[0]);
    assert(meta.duration>0);
    assert(!ref.some(name=>['positionTable','bridgeOut','bridgeIn','out_level','in_level'].includes(name)));
    await fit("player "+id);
    if(history){
      const road=scenes.find(x=>x[0]==="road");
      assert(road);
      const after=scenes[ref.indexOf("road")+1];
      const exteriors=[];
      for(const t of [road[1]-1,road[1]+.3,after[1]-.3,after[1]+1]){
        await range(speed,t);
        await page.waitForTimeout(260);
        const list=await frame.locator("canvas[data-exterior]").evaluateAll(c=>c.map(a=>[a.dataset.exterior,a.dataset.geometry]));
        exteriors.push(...list);
        await snapshot("bed_"+exteriors.length,"[data-move-phase]");
      }
      record.exteriors=exteriors;
      assert(exteriors.some(v=>v[0].endsWith("-"+from)&&v[1]===display[from].version));
      assert(exteriors.some(v=>v[0].endsWith("-"+to)&&v[1]===display[to].version));
      await range(speed,meta.duration);
      return;
    }
    const sku=id?inventory.products.find(p=>p.id===id).code:"F003+F010";
    assert.equal(await prop("item"),String(id||3));
    assert.equal(meta.code,sku);
    assert.equal(meta.autonomousClaim,false);
    const chooser=page.getByRole("combobox",exact("장면 이동","Jump to scene"));
    const opts=await chooser.locator("option").evaluateAll(es=>es.map(e=>[e.value,e.textContent]));
    assert.deepEqual(opts.map(r=>r[0]),ref);
    assert.equal(new Set(ref).size,ref.length);
    assert(!opts.some(([a,label])=>label.endsWith(" "+a)),"Untranslated action");
    const ends=[ref.includes("out_ladder")?"out_ladder":"out_lift",ref.includes("in_ladder")?"in_ladder":"in_lift"];
    record.ends=ends;
    assert.equal(await prop("handoff"),"manual_both_ends");
    assert.equal(ref[0],"out_inspect");
    assert.equal(ref.at(-1),"in_finish");
    const beltNotes=one('[data-controls-active=true] [data-belt-span]');
    record.longerBelt=Number(await beltNotes.getAttribute('data-belt-span'));
    assert(record.longerBelt>0&&record.longerBelt<6,"missing handoff fit");
    if(!id)assert(Math.abs(record.longerBelt-3.463)<.001);
    if(id===34)assert(Math.abs(record.longerBelt-4.494)<.001);
    assert(!ref.some(n=>/_(strap|tilt|raise|place|unstrap|support|unlock|withdraw|approach)$/.test(n)));
    const important=["out_inspect","out_door",ends[0],"deploy","couple","raiseRig","load","rearSupport","originStreet","originSite","road","destinationSite","destinationStreet","unload","legsBack","legsFront","setDown","retrieve",ends[1],"in_finish"];
    let latest=-1;
    for(const name of important){
      assert(ref.indexOf(name)>latest,"missing or unordered "+name);
      latest=ref.indexOf(name);
    }
    for(const name of cfg.all?ref:important){
      const [,start,len,side]=scenes[ref.indexOf(name)];
      await chooser.selectOption(name);
      await page.waitForFunction(n=>document.querySelector("journey-viewer[data-mode=shipment]")?.dataset.action===n,name);
      await range(speed,start+len*.46);
      await page.waitForFunction(t=>Math.abs(+(document.querySelector("journey-viewer[data-mode=shipment]")?.dataset.time??-1)-t)<.001,start+len*.46);
      assert.equal(await prop("active-product"),sku);
      assert.equal(await prop("active-site"),side?to:from);
      assert.equal(await prop("action"),name);
      assert.equal(await prop("geometry"),/(Site|Street)$/.test(name)?display[side?to:from].version:"reference");
      if(important.includes(name)){
        await page.waitForFunction(key=>{
          const a=document.querySelector('[data-seek][aria-current="step"]');
          if(a?.dataset.seek!==key)return false;
          const b=a.getBoundingClientRect(),p=a.parentElement.getBoundingClientRect();
          return b.left>=p.left-1&&b.right<=p.right+1;
        },name);
        const palette=await page.locator('[data-seek][aria-current="step"]').evaluate(button=>{
          const s=getComputedStyle(button);
          return [s.color,s.backgroundColor].map(c=>c.match(/[\d.]+/g).map(Number));
        });
        const lum=rgb=>{
          const [r,g,b]=rgb.map(x=>x/255).map(x=>x>.04045?((x+.055)/1.055)**2.4:x/12.92);
          return .2126*r+.7152*g+.0722*b;
        };
        const [fg,bg]=palette.map(lum);
        assert((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5,"low contrast "+name);
      }
      assert.equal(await frame.locator('[data-r2-band],[data-r2-torque]').count(),0);
      if(/^(deploy|couple|raiseRig|load|rearSupport|unload|legsBack|legsFront|setDown|retrieve)$/.test(name)){
        assert.equal(await frame.locator('[data-r2-transfer]').count(),1);
        const pads=frame.locator('[data-r2-pad]');
        if(name==="deploy"||name==="retrieve")assert.equal(await pads.count(),0);
        else{
          const force=await pads.locator("span").innerText();
          assert(/^\d+[.]\d N$/.test(force)&&parseFloat(force)>0,"invalid contact minimum "+force);
          record[name+"_padN"]=parseFloat(force);
        }
      }
      if(name==="road"){
        const credits=page.locator("[data-move-credits]");
        assert.equal(await credits.locator("a").count(),4);
        const source=await credits.boundingBox(),scene=await frame.boundingBox();
        assert(source&&scene&&source.y>=scene.y+scene.height-1&&source.x>=0&&source.x+source.width<=report.width+1,"obscured attribution");
        assert(await credits.locator("a").evaluateAll(links=>links.every(link=>{
          const r=link.getBoundingClientRect();
          return r.width>0&&r.height>0&&getComputedStyle(link).visibility==="visible";
        })));
      }
      assert(await frame.getByRole("button",exact("재생","Play")).first().isVisible(),"unexpected restart on seek");
      if((i===0||cfg.shots)&&important.includes(name))await snapshot(sku+"_"+name,"[data-move-phase]");
    }
    if(cfg.gear){
      const detail=one("[data-r2-close]");
      await chooser.selectOption("out_inspect");
      await page.waitForFunction(()=>document.querySelector("journey-viewer[data-mode=shipment]")?.dataset.action==="out_inspect");
      await detail.click();
      assert.equal(await prop("view"),"detail");
      for(const [k,f] of [["out_inspect",.5],["out_door",.18],["couple",.8],["load",.6],["rearSupport",.75],["out_turn",.5],["in_finish",.14]]){
        if(!ref.includes(k))continue;
        const [,begin,duration]=scenes[ref.indexOf(k)],when=begin+duration*f;
        await range(speed,when);
        await page.waitForFunction(t=>Math.abs(+(document.querySelector("journey-viewer[data-mode=shipment]")?.dataset.time??-1)-t)<.001,when);
        await snapshot(sku+"_gear_"+k+"_"+Math.round(100*f),"[data-move-phase]");
      }
      if(await detail.getAttribute("aria-pressed")==="true")await detail.click();
    }
    if(cfg.play){
      await range(speed,0);
      await page.waitForFunction(()=>document.querySelector("journey-viewer[data-mode=shipment]")?.dataset.action==="out_inspect");
      await frame.scrollIntoViewIfNeeded();
      await frame.getByRole("combobox",exact("재생 속도","Playback speed")).selectOption(String(cfg.play));
      await player.evaluate((el,source)=>{
        const r=el.timingQA={t:0,phases:[],draws:0,maxStep:0,invalid:false};
        r.observer=new MutationObserver(()=>{
          const a=el.dataset.action,t=+el.dataset.time;
          if(t<r.t||t>el.transport.info.duration+1e-5||!Number.isFinite(t)||!a)r.invalid=true;
          if(el.dataset.activeProduct!==el.transport.info.product.code)r.invalid=true;
          if((a.endsWith("Street")||a.endsWith("Site"))&&el.dataset.geometry!==source[el.dataset.activeSite].version)r.invalid=true;
          if(t>r.t)r.draws++;
          r.maxStep=Math.max(r.maxStep,t-r.t);r.t=t;
          if(r.phases.at(-1)!==a)r.phases.push(a);
        });
        r.observer.observe(el,{attributes:true,attributeFilter:["data-action","data-time"]});
      },display);
      await frame.getByRole("button",exact("재생","Play")).click();
      await page.waitForFunction(()=>{const el=document.querySelector("journey-viewer[data-mode=shipment]");
        return el.dataset.action==="in_finish"&&el.transport.info.duration-Number(el.dataset.time)<.0001;
      },null,{timeout:Math.ceil(meta.duration/cfg.play*3500+95000)});
      record.movie=await player.evaluate(el=>{
        const r=el.timingQA;
        r.observer.disconnect();delete r.observer;
        return r;
      });
      assert.equal(record.movie.invalid,false);
      assert.deepEqual(record.movie.phases,ref);
      assert.ok(record.movie.draws>meta.duration/cfg.play*5);
      assert.ok(record.movie.maxStep<=.11*cfg.play, 'unexpected simulation time jump');
      assert.ok(Math.abs(record.movie.t-meta.duration)<1e-5);
      await snapshot("done_"+sku,"[data-move-phase]");
    }else await range(speed,meta.duration);
    await page.waitForFunction(()=>document.querySelector("journey-viewer[data-mode=shipment]")?.dataset.action==="in_finish");
    if(i===0&&cfg.trials!==false){
      const link=one('[data-controls-active=true] a[href="#v1225"]');
      await link.evaluate(e=>e.closest("details").open=true);
      await link.click();
      await one('#v1225[data-route="'+from+'-'+to+'"]').waitFor({timeout:30000});
    }
    await one("[data-change-move]").click();
    await one('[data-move-phase="idle"]').waitFor();
    assert.equal(await page.locator('journey-viewer[data-mode=shipment]').count(),0);
  }

  async function trials(){
    if(await one("[data-show-trace]").isVisible()){
      const link=one("[data-show-trace]");
      const hash=await link.getAttribute("href");
      assert(["#v1225-desk","#v1225-trace"].includes(hash));
      report.initialScan=hash==="#v1225-desk"?"F076":"F050";
      await link.click();
      await one('#v1225 [data-scan-code="'+report.initialScan+'"]').waitFor({timeout:30000});
      assert.equal(new URL(page.url()).hash,hash);
    }else await page.evaluate(()=>{location.hash="v1225";window.dispatchEvent(new Event("robot-reveal"))});
    const root=one("#v1225");
    await root.waitFor({timeout:45000});
    const press=(ko,us)=>root.getByRole("button",exact(ko,us)).click();
    await press("방향별 기록","By direction");
    const types=await root.locator("[data-autonomy-batch] option").count();
    report.batches=types;
    assert(types>=4);
    if(cfg.release){
      assert.equal(types,6);
      report.downloads=await root.locator("a[download]").evaluateAll(links=>links.map(v=>v.getAttribute("href")));
      assert.deepEqual(report.downloads,["orders.csv","coverage.csv","release.json"].map(v=>"/modular-robot/journey/v1225/"+v));
    }
    for(let i=0;i<types;i++){
      await root.locator("[data-autonomy-batch]").selectOption(String(i));
      await choose("#v1225 [data-autonomy-site]",estates[i],estates[i+2]);
      assert.equal(await root.getAttribute("data-route"),estates[i]+"-"+estates[i+2]);
      await press("출발지와 도착지 바꾸기","Swap pickup and delivery");
      assert.equal(await root.getAttribute("data-route"),estates[i+2]+"-"+estates[i]);
    }
    await snapshot("orders","#v1225");
    await fit("autonomy");
    await press("센서 관측","Sensors");
    // The last selected item may open a desk trace at pickup. TV map assertions need TV input.
    await root.locator('[data-tape="F050"]').click();
    await root.locator('[data-scan-code="F050"]').waitFor();
    assert.equal(new URL(page.url()).hash,"#v1225-trace");
    const scan=root.locator("[data-scan-tick]");
    await scan.waitFor();
    const replay=scan.locator("[data-log-player][data-state=success]");
    await replay.waitFor({timeout:67000});
    const sameFrame=async()=>{
      await page.waitForFunction(()=>{
        const t=document.querySelector("#v1225 [data-scan-tick]")?.dataset.scanTick;
        return t&&t===document.querySelector("#v1225 deulso-trace canvas")?.dataset.stateTick;
      });
    };
    await sameFrame();
    await snapshot("trace","#v1225 [data-log-player]");
    const map=scan.locator("[data-atlas]");
    assert.equal(report.atlas.requests,0,"optional map was not requested");
    await map.locator("summary").click();
    if(cfg.badAtlas){
      await map.locator("[role=status] button").waitFor();
      assert.equal(await map.locator("canvas").count(),0);
      await sameFrame();
      assert.equal(await replay.count(),1);
      report.atlas.rejected=true;
      await map.locator("[role=status] button").click();
    }
    const atlasAt=async k=>{
      await map.locator('canvas[data-map-tick="'+k+'"]').waitFor({timeout:40000});
      await sameFrame();
      assert.equal(await scan.getAttribute("data-scan-tick"),String(k));
      await fit("atlas "+k);
    };
    await atlasAt(5697);
    await snapshot("atlas","#v1225 [data-atlas]");
    await map.locator("[data-map-next]").click();
    await atlasAt(5710);
    await map.locator("[data-map-prev]").click();
    await atlasAt(5697);
    await range(map.locator("input"),5696);
    await atlasAt(5696);
    await snapshot("before_atlas","#v1225 [data-atlas]");
    await range(map.locator("input"),0);
    await sameFrame();
    await map.locator('[data-map-frame="0"] button').first().click();
    await atlasAt(5697);
    assert.equal(report.atlas.requests,cfg.badAtlas?2:1);
    await map.locator("summary").click();
    const play=replay.locator("[data-trace-play]"),tick=await scan.getAttribute("data-scan-tick");
    await play.click();
    await page.waitForFunction(old=>document.querySelector("#v1225 [data-scan-tick]")?.dataset.scanTick!==old,tick);
    await play.click();
    await sameFrame();
    const events=root.locator("[data-scan-event]");
    report.events=[];
    for(let i=0;i<await events.count();i++){
      const btn=events.nth(i);
      await btn.click();
      await sameFrame();
      const tick=await scan.getAttribute("data-scan-tick");
      const n=await root.locator("[data-beam]").count();
      assert(n===32||n===64);
      const key=await btn.getAttribute("data-scan-event");
      report.events.push([key,tick,n]);
      if(key==="contour")await snapshot("scan","#v1225 [data-scan-tick]");
      if(cfg.shots)await snapshot("record_"+key,"#v1225 [data-log-player]");
    }
    assert.equal(new Set(report.events.map(a=>a[1])).size,8);
    const beams=scan.locator("[data-beam]");
    await beams.first().focus();await page.keyboard.press("ArrowRight");
    assert.equal(await beams.nth(1).getAttribute("aria-pressed"),"true");
    assert.equal(await scan.locator("select").first().locator("option").count(),13);
    await scan.locator("select").first().selectOption({index:0});
    await scan.locator("select").first().selectOption({index:12});
    await sameFrame();
    await fit("observation");
    await root.locator('[data-tape="F076"]').click();
    await root.locator('[data-scan-code="F076"] [data-log-player][data-state=success]').waitFor({timeout:67000});
    await sameFrame();
    assert.equal(new URL(page.url()).hash,"#v1225-desk");
    await snapshot("desk_record","#v1225 [data-log-player]");
    await scan.locator('[data-scan-event="contour"]').click();
    await sameFrame();
    assert.equal(await scan.getAttribute("data-scan-tick"),"4676");
    await map.locator("summary").click();
    await atlasAt(4676);
    await snapshot("desk_atlas","#v1225 [data-atlas]");
    await map.locator("summary").click();
    const clearance=scan.locator('[data-departure]');
    await clearance.locator("summary").click();
    for(const delay of [150,350,520,150]){
      await clearance.locator('[data-sweep="'+delay+'"]').click();
      assert.equal(parseInt(await clearance.locator('[data-corner-hits]').innerText()),delay===150?7:0);
    }
    await clearance.locator('[data-guard-seek]').click();
    await sameFrame();
    assert.equal(await scan.getAttribute("data-scan-tick"),"11");
    await fit("departure");
    await snapshot("desk_corner","#v1225 [data-departure]");
    await clearance.locator("summary").click();
    for(const key of ["order","hold","open","stale","truck","arrive","complete"]){
      await scan.locator('[data-scan-event="'+key+'"]').click();
      await sameFrame();
    }
    assert.equal(await scan.getAttribute("data-scan-tick"),"9506");
    await snapshot("desk_release","#v1225 [data-log-player]");
    await root.locator('[data-tape="F050"]').click();
    await root.locator('[data-scan-code="F050"] [data-log-player][data-state=success]').waitFor({timeout:67000});
    await sameFrame();
    assert.equal(await scan.getAttribute("data-scan-tick"),"5697");
    assert.equal(new URL(page.url()).hash,"#v1225-trace");
    await press("회피 판단","Avoidance");
    assert.equal(new URL(page.url()).hash,"#v1225");
    await root.getByRole("slider").press("Home");
    await snapshot("avoidance","#v1225");
    await root.getByRole("slider").press("End");
    await fit("avoidance");
    await press("시험 비교","Trials");
    await snapshot("trials","#v1225");
    await fit("trials");
    const menu=root.locator('[data-scenario]');
    const extra=await menu.locator("option").evaluateAll(options=>options.map(q=>q.value));
    report.contrasts=extra;
    assert(extra.length);
    if(cfg.release)assert.equal(extra.length,14);
    for(const tag of extra){
      await menu.selectOption(tag);
      const pane=root.locator('[data-contrast="'+tag+'"]');
      await pane.waitFor();
      assert((await pane.locator("strong").count())>=2);
      if(tag==="bias"){
        const plot=root.locator('[data-bias-view]');
        await plot.waitFor();
        const choice=plot.locator('[data-bias-order]');
        assert.equal(await choice.locator("option").count(),26);
        for(const j of [0,8,16,25]){
          await choice.selectOption(String(j));
          assert.equal(await plot.getAttribute("data-bias-view"),String(j));
          const chosen=await choice.locator('option:checked').innerText();
          assert.equal(await plot.locator('[data-bias-route]').innerText(),chosen.split(" · ").at(-1));
          await fit("bias "+j);
        }
        const slider=plot.locator('[data-bias-time]');
        for(const [i,key] of [[0,"Home"],[59,"End"]]){
          await slider.press(key);
          await plot.locator('[data-bias-stats="'+i+'"]').waitFor();
        }
        await snapshot("bias","#v1225 [data-bias-view]");
      }
      await fit("scenario "+tag);
    }
    await snapshot("contrast","#v1225 [data-interventions]");
    await press("가구별 결과","Loads");
    const load=root.locator("[data-load-id]");
    const ids=await load.locator("option").evaluateAll(v=>v.map(q=>q.value));
    assert(ids.length>=4&&ids.includes("F072"));
    report.loads=ids;
    for(const id of ids){
      await load.selectOption(id);
      const table=root.locator('[data-load-study="'+id+'"]'),cells=table.locator("[data-cell]");
      assert.equal(await cells.count(),72);
      assert.equal(await table.locator('[data-cell][tabindex="0"]').count(),1);
      const before=await table.locator('[data-cell][aria-pressed=true]').getAttribute("data-cell");
      await table.locator('[data-cell][aria-pressed=true]').press("ArrowRight");
      const next=await table.locator('[data-cell][aria-pressed=true]').getAttribute("data-cell");
      assert.notEqual(before,next);
      await press("반대 방향","Return direction");
      assert.equal(await table.locator('[data-cell][aria-pressed=true]').getAttribute("data-cell"),next.split("-").reverse().join("-"));
      if(id==="F072"){
        await table.locator('[data-cell="bangbae_grand_xi-onebailey"]').click();
        await table.locator('[data-verdict="search_timeout"]').waitFor({timeout:5000});
        await snapshot("loads","#v1225 [data-load-study]");
      }
      if(id==="F090"){
        await table.locator('[data-result=empty]').first().click();
        assert.equal(await table.locator('[data-verdict]').count(),0);
        await snapshot("grid","#v1225 [data-cell]");
      }
      await fit("loads "+id);
    }
    const deskReceipt=root.locator("[data-desk-pilot]");
    await deskReceipt.locator("summary").click();
    const deskMenu=deskReceipt.locator("[data-desk-order]");
    report.deskResults=await deskMenu.locator("option").count();
    if(cfg.release)assert.equal(report.deskResults,72);
    const deskTrips=new Set();
    for(let j=0;j<report.deskResults;j++){
      await deskMenu.selectOption(String(j));
      const k=await deskReceipt.locator("[data-desk-result]").getAttribute("data-desk-result");
      deskTrips.add(k);
    }
    assert.equal(deskTrips.size,report.deskResults);
    await deskMenu.selectOption("0");
    if(await deskReceipt.locator('[data-desk-failure]').count()){
      await deskReceipt.locator('[data-desk-failure]').click();
      const trial=require('../_data/desk1225.json').rows[Number(await deskMenu.inputValue())];
      assert.equal(trial.ok,false);
      if(!trial.originOk)await deskReceipt.locator('[data-desk-initial]').waitFor();
      await snapshot("desk_failed","#v1225 [data-desk-pilot]");
      await deskMenu.selectOption("0");
    }
    await deskReceipt.locator('[data-desk-twin]').click();
    assert.equal(await deskMenu.inputValue(),"1");
    await fit("desk results");
    await snapshot("desk_pilot","#v1225 [data-desk-pilot]");
    const additional=root.locator('[data-load-contrast]');
    if(cfg.release)assert.equal(await additional.count(),2);
    for(const group of await additional.all()){
      await group.locator('summary').click();
      await group.locator('[data-contrast]').waitFor();
      await fit("load detail");
    }
    await press("센서 이상","Sensor faults");
    assert.equal(await root.locator("[data-signals] [data-change]").count(),3);
    await snapshot("signals","#v1225");
    await fit("signals");
    await root.locator("[data-shadow-test] summary").click();
    assert.equal(await root.locator("[data-shadow-test] strong").count(),6);
    await fit("shadow detector");
    await snapshot("shadow","#v1225 [data-shadow-test]");
    await press("방향별 기록","By direction");
  }
  try{
    await page.goto(base+"/modular-robot?lang="+report.language+"#moving-journey",{waitUntil:"domcontentloaded",timeout:130000});
    await one("[data-product-picker]").waitFor({timeout:70000});
    const displayed=await page.locator("[data-item-choice]").evaluateAll(bb=>bb.map(b=>+b.dataset.itemChoice));
    assert.deepEqual(displayed,[0,...productIDs]);
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("[data-item-choice] img"))
      .every(n=>n.complete&&n.naturalWidth===11*208&&n.naturalHeight===160));
    const offsets=await page.locator("[data-item-choice] img").evaluateAll(xs=>xs.map(n=>parseFloat(getComputedStyle(n).objectPosition)));
    assert.deepEqual(offsets,displayed.map((_,i)=>10*i));
    await one("[data-move-map-tiles]").waitFor({timeout:70000});
    await fit("picker");
    await page.waitForTimeout(500);
    for(const [i,id] of (cfg.items||[...productIDs,0]).entries()){
      await play(id,i);
      console.log("checked",id,report.plays.at(-1).scenes);
      if(saved)fs.writeFileSync(path.join(saved,"report.json"),JSON.stringify(report,null,2));
    }
    if(cfg.trials!==false)await trials();
    if(cfg.cut){
      assert.equal(report.network.reset,1);
      assert(report.network.requests>=2&&report.network.restored>=1);
      assert(report.network.errors.length<=1+Object.keys(scripts).length);
    }
    for(const [name,row] of Object.entries(scripts)){
      assert(row.dropped&&row.recovered===1,name+" automatic import recovery");
    }
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.http,[]);
    report.ok=true;
    console.log("pass",report.plays.length,report.batches??"journey",report.width,report.language);
  }catch(e){
    report.cause=String(e).slice(0,400);report.url=page.url().slice(-110);report.mounts=await page.locator("#v1225").count();
    await snapshot("error").catch(()=>{});
    throw e;
  }finally{
    if(saved)fs.writeFileSync(path.join(saved,"report.json"),JSON.stringify(report,null,2));
    await browser.close();
  }
}
run().catch(e=>{console.error(String(e.stack).slice(0,520));process.exitCode=1});
