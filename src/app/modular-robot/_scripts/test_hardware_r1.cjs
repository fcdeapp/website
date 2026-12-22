/* eslint-disable @typescript-eslint/no-require-imports -- run locally against the static build or public site */
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require(process.env.PW_MODULE||"playwright-core");
const cfg=JSON.parse(process.argv[2]||"{}");
const src=cfg.live?"https://website.fcde.app":"http://127.0.0.1:"+Number(cfg.port||46327);
const out=path.resolve(cfg.out||"r1-review");fs.mkdirSync(out,{recursive:true});
const summary=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:[
  "--disable-background-networking","--disable-sync","--no-first-run","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"
 ]});
 try{
  const grids=cfg.grids||[[1350,940,false],[390,844,false],[390,844,true],[1024,768,true]];
  for(const [width,height,en] of grids){
    const q=en?"?lang=en":"";
    const report={width,height,en,views:[],errors:[],models:[]}; summary.push(report);
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:en?"en-US":"ko-KR",reducedMotion:"reduce"});
    page.setDefaultTimeout(cfg.live?50000:16000);
    const prefix=width+"-"+(en?"en":"ko");
    page.on("pageerror",e=>report.errors.push(String(e)));
    page.on("response",resp=>{
      const u=new URL(resp.url());
      if(u.pathname.includes("/hardware1226/")&&u.pathname.endsWith(".bin"))report.models.push(u.pathname);
      if(resp.status()>=400&&u.href.startsWith(src+"/modular-robot/"))report.errors.push(resp.status()+" "+u.pathname);
    });
    await page.goto(src+"/modular-robot/detail/"+q+"#design",{waitUntil:"domcontentloaded"});
    const root=page.locator('[data-review="1.2.25-R1"]');
    await root.waitFor({state:"visible"});
    await root.getByRole("heading",{name:en?"Carrier and electronics":"운반체와 전장 설계",exact:true}).waitFor();
    const b=root.locator('[data-view]');
    await b.locator('img').evaluate(e=>e.decode());
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>location.hash==="#design"&&document.getElementById("design").getBoundingClientRect().top<=108);
    await page.waitForTimeout(200);
    const top=await root.evaluate(e=>e.getBoundingClientRect().top);
    report.anchor=top;assert(top>=55&&top<=108,'anchor '+top);
    assert.equal(report.models.length,0,"3D requested before activation");
    const screen=label=>page.screenshot({path:path.join(out,prefix+"-"+label+".jpg"),type:"jpeg",quality:89});
    await screen("overview");
    const toggle=b.locator('button[aria-pressed]').last();
    await toggle.click();
    for(const id of ["carrier","pod","joint","under","box","wiring","pickup"]){
        await root.locator('[data-part="'+id+'"]').click();
        await root.locator('[data-view="'+id+'"] [data-ready="true"] canvas').waitFor({state:"visible"});
        await b.scrollIntoViewIfNeeded();
        const rect=await b.boundingBox();
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert(overflow<=1,"overflow "+id+" "+overflow);
        assert(rect&&rect.width>250&&rect.x>=0&&rect.x+rect.width<=width+1);
        if(id==="carrier"){
          await page.mouse.move(rect.x+rect.width*.38,rect.y+rect.height*.4);
          await page.mouse.down();
          await page.mouse.move(rect.x+rect.width*.6,rect.y+rect.height*.48,{steps:6});
          await page.mouse.up();
          const commands=b.locator('[data-ready="true"] button');
          assert.equal(await commands.count(),3);
          for(const i of [1,0,2])await commands.nth(i).click();
        }
        if(width>1000||id==="carrier"||id==="wiring"){
          await page.waitForTimeout(180);
          await b.screenshot({path:path.join(out,prefix+"-"+id+".jpg"),type:"jpeg",quality:90});
        }
        report.views.push(id);
    }
    await toggle.click();
    await b.locator('img').evaluate(e=>e.decode());
    assert.equal(await b.locator("canvas").count(),0);
    await root.locator("summary").click();
    for(const name of ["HOLD_IO","FRAME_IO"]){
        await root.getByRole('button',{name,exact:true}).click();
        const board=root.locator('img[alt^="'+name+'"]');await board.evaluate(e=>e.decode());
        assert((await board.evaluate(e=>e.naturalHeight))>1500);
    }
    await root.locator('details').scrollIntoViewIfNeeded();
    await screen("pcb");
    assert((await root.innerText()).includes("1,103"));
    assert.equal(new Set(report.models).size,7);
    assert.deepEqual(report.errors,[]);
    await page.close();
    console.log(prefix,'7 views, two boards, exit and controls passed');
  }
 } finally{
   fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(summary,null,2)+"\n");await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
