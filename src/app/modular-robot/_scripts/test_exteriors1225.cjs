/* eslint-disable @typescript-eslint/no-require-imports -- local Pages QA */
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.PW_MODULE||'playwright-core');
const sharp=require('sharp');
const data=require('../_data/sites-display.json');
const evidence=require('../_data/routes060.json');
const cfg=JSON.parse(process.argv[2]||'{}');
const base=cfg.live?'https://website.fcde.app':'http://127.0.0.1:'+Number(cfg.port||46327);
if(cfg.live)assert(!cfg.cut,'No fault injection on the live site');
const out=cfg.out&&path.resolve(cfg.out);
const report={views:[],errors:[],requests:[],ok:false};
const sha=b=>createHash("sha256").update(b).digest("hex");

async function run(){
 if(out)fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:[
   '--disable-background-networking','--disable-sync','--no-first-run','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'
 ]});
 const page=await browser.newPage({viewport:{width:cfg.width||1260,height:cfg.height||856},locale:'ko-KR',reducedMotion:'reduce'});
 page.setDefaultTimeout(42000);
 let cut=0,restored=0;
 const dropped=base+'/modular-robot/study-v126.js?v=1226';
 await page.route(/^https?:/,r=>{
   const url=new URL(r.request().url());
   if(url.origin!==base)return cfg.live?r.continue():r.abort();
   if(cfg.cut&&url.href===dropped&&!cut){cut++;return r.abort('connectionreset')}
   return r.continue();
 });
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{
   if(m.type()!=='error')return;
   if(cut&&m.location().url===dropped&&m.text().includes('ERR_CONNECTION_RESET'))return;
   report.errors.push(m.text().slice(0,200));
 });
 const received=new Map();
 page.on("response",r=>{
   const url=new URL(r.url());
   if(cut&&r.ok()&&r.url().startsWith(dropped+'&retry='))restored++;
   if(r.status()>=400)report.errors.push(url.pathname+' '+r.status());
   if(/\/journey\/sites0[67]0\//.test(url.pathname)){
     const key=url.pathname.split('/').at(-1).split('.')[0];
     received.set(key,r);
     report.requests.push(key);
   }
 });
 const box=page.locator('#moving-journey [role="img"] canvas').first();
 try{
   await page.goto(base+'/modular-robot?lang=ko#moving-journey',{waitUntil:'domcontentloaded',timeout:95000});
   await page.locator('[data-product-picker]').first().waitFor({timeout:67000});
   await page.locator('summary').filter({hasText:'시뮬레이션 선택'}).first().click();
   await page.getByRole('button',{name:'단지·서울',exact:true}).first().click();
   const extent=page.locator('select:has(option[value=exterior])').first();
   await extent.waitFor();
   const picker=extent.locator('xpath=../..').locator('select:has(option[value=eunma])').first();
   const first=await picker.inputValue();
   assert.equal(await extent.inputValue(),'exterior');
   const queue=[first,...Object.keys(data.sites).filter(x=>x!==first)];
   assert.equal(queue.length,9);
   const seen=new Set();
   for(const mode of ['exterior','street']){
     if(mode==='street'){
       queue.reverse();
       await extent.selectOption(mode);
     }
     for(const id of queue){
       const d=data.sites[id],expect=mode==='exterior'?d:d.street;
       if(id!==await picker.inputValue())await picker.selectOption(id);
       const url='/modular-robot/journey/sites'+d.version.replaceAll('.','')+'/'+expect.asset+'.bin';
       const resp=received.get(expect.asset)||await page.waitForResponse(r=>new URL(r.url()).pathname===url);
       const bytes=await resp.body();
       assert.equal(bytes.length,expect.bytes);
       assert.equal(sha(bytes),expect.assetSha256);
       await box.waitFor();
       assert.equal(await box.getAttribute('data-geometry'),d.version);
       assert.equal(await box.getAttribute('data-extent'),mode);
       assert.equal(await box.getAttribute('data-exterior'),id);
       assert.equal(await box.getAttribute('data-state'),'drawn');
       const source=page.locator('[data-site-evidence="'+id+'"]').first();
       assert((await source.textContent()).endsWith(evidence[id][0]));
       await box.scrollIntoViewIfNeeded();
       await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
       const screenshot=await box.screenshot({type:'png'});
       const planes=await sharp(screenshot).resize(192,144,{fit:'inside'}).removeAlpha().greyscale().raw().toBuffer();
       const m=planes.reduce((s,n)=>s+n,0)/planes.length;
       const contrast=Math.sqrt(planes.reduce((s,n)=>s+(n-m)**2,0)/planes.length);
       assert(contrast>3,id+' '+mode+' blank canvas');
       assert(!seen.has(sha(planes)),id+' '+mode+' stale frame');
       seen.add(sha(planes));
       assert.equal(await picker.inputValue(),id);
       const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
       assert(fits);
       if(out)await sharp(screenshot).resize(1080,720,{fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toFile(path.join(out,id+'_'+mode+'.jpg'));
       report.views.push({id,mode,contrast,hash:sha(bytes),frame:sha(planes)});
     }
   }
   report.recovery={cut,restored};
   if(cfg.cut){assert.equal(cut,1);assert.equal(restored,1)}
   assert.equal(report.views.length,18);
   assert.deepEqual(report.errors,[]);
   report.ok=true;
   console.log('passed 18 of 18 views');
 }finally{
   if(out){
     if(!report.ok)await page.screenshot({path:path.join(out,'error.jpg')}).catch(()=>{});
     fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
   }
   await browser.close();
 }
}
run().catch(e=>{console.error(String(e.stack).slice(0,610));process.exitCode=1});
