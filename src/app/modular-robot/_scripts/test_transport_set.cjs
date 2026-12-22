/* eslint-disable @typescript-eslint/no-require-imports -- Playwright CLI for the website */
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PW_MODULE||"playwright-core");
const cfg=JSON.parse(process.argv[2]||"{}");
const out=cfg.out;
const origin=cfg.live?"https://website.fcde.app":"http://127.0.0.1:"+Number(cfg.port||46327);
if(out) fs.mkdirSync(out,{recursive:true});
const report={origin,runs:[]};
async function check(browser,width,en){
  const lang=en?"en":"ko",label=lang+"-"+width;
  const row={label,steps:[],errors:[],http:[]}; report.runs.push(row);
  const page=await browser.newPage({viewport:{width,height:width<600?790:950},deviceScaleFactor:1,
    reducedMotion:"reduce",isMobile:width<600,hasTouch:width<600,locale:en?"en-US":"ko-KR"});
  page.setDefaultTimeout(20000);
  page.on("pageerror",e=>row.errors.push(e.message.slice(0,250)));
  page.on("response",r=>{if(r.status()>=400&&r.url().startsWith(origin))row.http.push([r.status(),r.url()])});
  await page.route(/^https?:/,r=>r.request().method()==="GET"&&new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const pick=sel=>page.locator(sel).first();
  const shot=async name=>{if(out)await page.screenshot({path:path.join(out,label+"-"+name+".jpg"),quality:87})};
  const fit=async name=>{
    const delta=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    assert.ok(delta<=1,label+" "+name+" overflow "+delta);
  };
  const align=async(sel)=>pick(sel).evaluate(el=>el.scrollIntoView({behavior:"instant",block:"start"}));
  const goto=async hash=>{
    await page.goto(origin+"/modular-robot/detail/?lang="+lang+"#"+hash,{waitUntil:"domcontentloaded",timeout:70000});
    await pick('html[lang="'+lang+'"] [data-listed="2920253"]').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(450);
    const top=(await pick("#"+hash).boundingBox()).y;
    row[hash+"Top"]=Math.round(top);
    assert(top>=54&&top<123,label+" "+hash+" anchor "+top);
  };
  try{
    await goto("parts");await fit("parts");await shot("parts");
    const rows=page.locator("#parts [data-item]");
    assert.equal(await rows.count(),20);
    const select=pick("#parts select");
    await select.selectOption("all");assert.equal(await rows.count(),48);
    await select.selectOption("open");assert.equal(await rows.count(),28);
    assert.equal(await pick('[data-item="R07"]').count(),1);
    await pick('[data-item="R07"] summary').click();
    const money=pick('[data-item="R07"] input');
    await money.fill("50,000");
    await pick('[data-applied="2970253"]').waitFor({state:"attached"});
    await fit("RFQ");
    await pick('#parts input[type="search"]').fill("B4B-PH-K-S");
    assert.equal(await rows.count(),1);
    const layout=await rows.first().locator("summary").evaluate(el=>{
      const [name,amount,unit,subtotal]=Array.from(el.children).map(e=>e.getBoundingClientRect());
      return {display:getComputedStyle(el).display, gap:subtotal.x-amount.right, delta:Math.abs((subtotal.y+subtotal.height/2)-(amount.y+amount.height/2)), name:name.width, unit:unit.width};
    });
    assert.equal(layout.display,"grid");assert(layout.gap>=4&&layout.delta<2&&layout.name>=93&&layout.unit>66,JSON.stringify(layout));
    assert.match(await rows.first().textContent(),/72\s*\/\s*100/);
    await pick('[data-item="E01"] summary').click();
    assert.match(await pick('[data-item="E01"] a').getAttribute("href"),/10916132/);
    await align("#price-rows");await fit("listing");await shot("line");
    const reset=page.getByRole("button",{name:en?"Reset entries":"직접 입력 초기화",exact:true});
    await reset.click();
    await pick('[data-applied="2920253"]').waitFor({state:"attached"});
    const file=page.waitForEvent("download");
    await page.getByRole("button",{name:en?"All lines CSV":"전체 견적 CSV",exact:true}).click();
    const csv=await file;
    const text=fs.readFileSync(await csv.path(),"utf8");
    assert.equal(text.split("\r\n").length,53);
    assert.match(text,/"2920253"/);assert.match(text,/"R09"/);
    if(out)await csv.saveAs(path.join(out,csv.suggestedFilename()));
    row.csv=true;
    await goto("assembly");
    const step=pick("#assembly select");
    assert.equal(await step.locator("option").count(),21);
    for(const n of (width<600&&!cfg.full?[0,4,8,10,13,16,20]:Array.from({length:21},(_,i)=>i))){
      await step.selectOption(String(n));
      await pick("[data-assembly-step] [data-ready=true][data-active=true] canvas").waitFor();
      await page.waitForTimeout(110);
      const meta=await pick("[data-assembly-step]").evaluate(el=>{
        const image=el.querySelector('img'),canvas=el.querySelector('canvas');
        return [el.dataset.assemblyStep,image.complete&&image.naturalWidth>0,canvas.width,canvas.height];
      });
      if(!meta[1])await page.waitForFunction(()=>document.querySelector("[data-assembly-step] img")?.naturalWidth>0);
      assert(meta[2]>200&&meta[3]>185);
      row.steps.push(meta[0]);
      await fit("step "+n);
      if(n===0||n===14||n===16||n===20){await align("#assembly");await shot("step-"+n)}
    }
    await page.getByRole("button",{name:en?"Previous step":"이전 단계",exact:true}).click();
    assert.equal(await step.inputValue(),"19");
    await page.getByRole("button",{name:en?"Next step":"다음 단계",exact:true}).click();
    assert.equal(await step.inputValue(),"20");
    assert.match(await pick("[data-assembly-step] a").getAttribute("href"),/#moving-journey$/);
    await pick("[data-assembly-step] details summary").click();
    assert.equal(await page.locator("[data-assembly-step] details li").count(),5);
    await fit("BOM cross-reference");
    await pick("#power input").fill("100");
    assert.deepEqual(row.errors,[]);assert.deepEqual(row.http,[]);
    console.log("pass",label,row.steps.length,"steps");
  }catch(e){
    row.failure=String(e).slice(0,280);await shot("error").catch(()=>{});throw e;
  }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_BIN,args:["--enable-unsafe-swiftshader","--disable-background-networking"]});
 try{
   for(const [width,en] of cfg.sizes||[[1320,false],[360,false],[390,true],[1200,true]])await check(browser,width,en);
   report.ok=true;
 }finally{
   if(out)fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));
   await browser.close();
 }
})().catch(e=>{console.error(String(e.stack).slice(0,650));process.exitCode=1});
