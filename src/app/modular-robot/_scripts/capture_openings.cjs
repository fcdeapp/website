/* eslint-disable @typescript-eslint/no-require-imports -- Offline capture with Playwright and Chrome. */
// Run after the room and rig exporters with the site served locally.
// node capture_openings.cjs http://127.0.0.1:3000 [output-directory]
const {chromium}=require("playwright");
const {writeFileSync}=require("node:fs");
const {resolve}=require("node:path");
const folder=process.argv[3]||resolve(__dirname,"../../../../public/modular-robot/journey/v125/renders");

async function capture() {
  const browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({deviceScaleFactor:1});
    const url=new URL("/modular-robot/capture.html",process.argv[2]);
    await page.route(url.href,route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
    await page.goto(url.href);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text())});
    const sites=await page.evaluate(async()=>{
      await import("/modular-robot/journey-viewer.js");
      const replay=await fetch("/modular-robot/journey/v125/replay.json");
      return Object.keys((await replay.json()).cases);
    });
    for(const [i,site] of sites.entries()) {
      const opening=await page.evaluate(async({site,destination})=>{
        // The stage is at least 36% as tall as it is wide. Capture its
        // widest possible frame at the same vertical field of view.
        const el=document.createElement("journey-viewer");
        el.style.cssText="display:block;width:2000px;height:720px";
        Object.assign(el.dataset,{mode:"move",time:0,zoom:1,site,destination});
        const ready=new Promise((resolve,reject)=>{
          el.addEventListener("journey-ready",resolve);
          el.addEventListener("journey-error",()=>reject(Error("Failed to render "+site)));
        });
        document.body.replaceChildren(el);
        await ready;
        el.draw();
        const names=new Set();
        el.scene.traverseVisible(o=>{if(o.material)names.add(o.material.name)});
        for(const key of ["Satin aluminium","Moulded tread","Sensor glass","glass"]) {
          if(!names.has(key))throw Error(site+" missing "+key);
        }
        const data=el.renderer.domElement.toDataURL("image/webp",.95);
        el.remove();
        return data.split(",")[1];
      },{site,destination:sites[(i+1)%sites.length]});
      if(errors.length)throw Error(errors.join("\n"));
      writeFileSync(resolve(folder,site+"-start.webp"),Buffer.from(opening,"base64"));
      console.log(site);
    }
  } finally {
    await browser.close();
  }
}
capture().catch(err=>{console.error(err);process.exitCode=1});
