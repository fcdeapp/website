/* eslint-disable @typescript-eslint/no-require-imports -- local browser regression tests */
const { chromium }=require(process.env.PW_MODULE||"playwright-core");
const fs=require("node:fs");
const assert=require("node:assert/strict");
const cfg=JSON.parse(process.argv[2]||"{}");
const out=cfg.out||"qa-touch";
// The legacy tilt experiment has a separate player and requires an explicit opt-in.
// Preserve the old bed fault checks and exercise the new upright load with crewBed.
const bed=!!cfg.bed;
assert(!(cfg.crewBed&&bed));
const mode=bed?"move":"shipment";
const id=bed||cfg.crewBed?0:10;
const base="http://127.0.0.1:"+Number(cfg.port||46328);
const report={errors:[],views:[]};
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:["--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--disable-background-networking"]});
 const p=await b.newPage({viewport:{width:360,height:738},hasTouch:true,deviceScaleFactor:2,isMobile:true,locale:"ko-KR",reducedMotion:cfg.reduce?"reduce":"no-preference"});
 p.setDefaultTimeout(35000);
 const first=selector=>p.locator(selector).first();
 const snap=async name=>{
   const frame=first("[data-move-phase]");
   await frame.evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY-72,behavior:"instant"}));
   await p.waitForTimeout(210);
   await p.screenshot({path:out+"/"+name+".jpg",quality:87});
 };
 p.on("pageerror",e=>report.errors.push(String(e)));
 const limit=key=>cfg.exhaust&&key.endsWith('/p0/index.json')?3:1;
 const interrupted=(cfg.cut||cfg.exhaust)&&bed?["p0/index.json","p0/human_01.bin","p0/dog_02.bin","v125/studio-rig.bin","v125/ladder-07.bin","v124/03_mighty_24_high.bin"]:[];
 const reads=report.reads=Object.fromEntries(interrupted.map(k=>["/modular-robot/journey/"+k,{cut:0,complete:0}]));
 p.on("response",r=>{
   const rec=reads[new URL(r.url()).pathname];
   if(r.ok()&&rec)rec.complete++;
 });
 await p.route(/^https?:/,async r=>{
   const req=r.request(),url=new URL(req.url());
   if(url.origin!==base||req.method()!=="GET")return r.abort();
   const rec=reads[url.pathname];
   if(rec&&rec.cut<limit(url.pathname)){
     rec.cut++;
     return r.abort("connectionreset");
   }
   return r.continue();
 });
 try{
   await p.goto(base+"/modular-robot?lang=ko#moving-journey",{waitUntil:"domcontentloaded"});
   await first("[data-product-picker]").waitFor();
   await first('[data-item-choice="'+id+'"]').tap();
   if(bed)await first("[data-bed-history]").tap();
   await first("[data-move-map-tiles]").waitFor();
   if(bed){
     // Pin both historical vehicle assets that the interrupted load checks below.
     await first('button[aria-controls="move-vehicles"]').tap();
     const fields=p.locator("#move-vehicles fieldset");
     await fields.nth(0).locator("button").nth(1).tap();
     await fields.nth(1).locator("button").nth(2).tap();
     await p.keyboard.press("Escape");
   }
   const go=p.getByRole("button",{name:"출발하기",exact:true}).first();
   await go.tap();
   await first('[data-move-phase=playing],[data-move-phase][data-player-state=failed]').waitFor({timeout:95000});
   if(cfg.exhaust){
     assert(bed);
     assert.equal(reads["/modular-robot/journey/p0/index.json"].cut,3);
     await first('[data-player-state=failed]').waitFor();
     await snap("attempt-limit");
     await first('[data-controls-active=true] [data-move-recovery] button').tap();
     await first('[data-move-phase=playing]').waitFor({timeout:90000});
     report.manualRetry=true;
   }
   assert.equal(await first('[data-move-phase]').getAttribute("data-move-phase"),"playing");
   for(const [key,r]of Object.entries(reads))assert.ok(r.cut===limit(key)&&r.complete>=1,key);
   const frame=first("[data-full-move-frame]");
   const player=first("journey-viewer[data-mode="+mode+"]");
   const chapter=first('select[aria-label="장면 이동"]');
   if(bed){
     await frame.tap();
     await frame.locator('input[type=range]').first().evaluate(el=>{
       Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"12.8");
       el.dispatchEvent(new Event("input",{bubbles:true}));
     });
     await p.waitForFunction(()=>Number(document.querySelector('journey-viewer[data-mode=move]')?.dataset.time)===12.8);
   }else{
     await frame.getByRole("button",{name:"일시 정지",exact:true}).tap();
     await chapter.selectOption('out_turn');
     await p.waitForFunction(()=>document.querySelector('journey-viewer[data-mode=shipment]')?.dataset.action==="out_turn");
   }
   const state=()=>player.evaluate(e=>[e.dataset.time,e.dataset.action,e.dataset.item,e.dataset.site,e.dataset.destination,e.dataset.zoom]);
   if(!bed)await first('[data-controls-active=true] button[aria-label="확대"]').tap();
   report.before=await state();
   if(cfg.crewBed)assert.equal(report.before[2],"3");
   for(const [width,height] of [[320,690],[760,390],[412,822]]){
     await p.setViewportSize({width,height});
     await p.waitForTimeout(350);
     await snap("touch"+width);
     const fit=await player.evaluate(e=>{
       const c=e.querySelector("canvas"),r=c.getBoundingClientRect();
       return {css:r.width,cssHeight:r.height,width:c.width,height:c.height,page:document.documentElement.scrollWidth,v:innerWidth};
     });
     report.views.push(fit);
     assert.ok(fit.css>100&&fit.cssHeight>100&&fit.width>0&&fit.height>0&&fit.page<=fit.v+1);
     assert.deepEqual(await state(),report.before);
   }
   const advance=async from=>{
     if(bed)await frame.tap();
     await frame.getByRole("button",{name:"재생",exact:true}).tap();
     await p.waitForFunction(([m,t])=>Number(document.querySelector('journey-viewer[data-mode="'+m+'"]').dataset.time)>Number(t)+.2,[mode,from]);
   };
   if(cfg.running)await advance(report.before[0]);
   report.atLoss=await state();
   await player.evaluate(el=>{
     const gl=el.querySelector('canvas').getContext("webgl2");
     const loss=gl.getExtension("WEBGL_lose_context");
     if(!loss)throw Error("no context-loss extension");
     loss.loseContext();
   });
   await first("[data-controls-active=true] [role=alert], [data-full-move-frame] [role=alert]").waitFor();
   await snap("lost");
   report.controlsAfterLoss=await p.locator('[data-move-playback-controls]').count();
   const retry=p.getByRole("button",{name:/다시 불러오기|이어서 보기/}).first();
   await retry.tap();
   await first('[data-move-phase=playing][data-player-state=ready]').waitFor({timeout:80000});
   await p.waitForTimeout(500);
   await snap("restored");
   report.after=await state();
   report.ticking=await frame.getByRole("button",{name:"일시 정지",exact:true}).count();
   assert.equal(report.controlsAfterLoss,0);
   if(cfg.running){
     assert.equal(report.ticking,1);
     assert.deepEqual(report.after.slice(2),report.before.slice(2));
     assert.ok(+report.after[0]>+report.atLoss[0]&&+report.after[0]-report.atLoss[0]<5);
   }else{
     assert.deepEqual(report.after,report.before);
     assert.equal(report.ticking,0);
     await advance(report.before[0]);
   }
   if(!bed){
     await first('[data-change-move]').tap();
     await first('[data-move-phase=idle]').waitFor();
   }
   assert.deepEqual(report.errors,[]);
   report.ok=true;
 }catch(error){
   report.error=String(error.stack).slice(0,560);
   await p.screenshot({path:out+"/error.jpg"}).catch(()=>{});
   process.exitCode=1;
 }finally{
   fs.writeFileSync(out+"/report.json",JSON.stringify(report,null,2));
   console.log(JSON.stringify(report));
   await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
