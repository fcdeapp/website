// Make transparent fallback diagrams directly from the public meshes. No external requests.
const fs = require("node:fs");
const path = require("node:path");
const {chromium} = require(process.env.PW_MODULE || "playwright");
const root = path.resolve(__dirname, "../../../../public/modular-robot");
const location = path.join(root, "journey/assembly-r2");
async function render() {
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1200,height:780},reducedMotion:"reduce"});
    await page.route("**/*",route=>{
      const {origin,pathname}=new URL(route.request().url());
      if(origin!=="http://assembly.test")return route.abort();
      if(pathname==="/")return route.fulfill({contentType:"text/html",body:'<body style="margin:0"><div style="width:100vw;height:100vh"></div></body>'});
      if(!/^\/(assembly-viewer\.js|three\.[a-z.]+\.js|modular-robot\/journey\/assembly-r2\/[a-z]+\.bin)$/.test(pathname))return route.abort();
      return route.fulfill({path:path.join(root,pathname.replace(/^\/modular-robot/,"")),contentType:pathname.endsWith(".js")?"text/javascript":"application/octet-stream"});
    });
    await page.goto("http://assembly.test/");
    await page.evaluate(async()=>{
      const {createAssemblyViewer}=await import("/assembly-viewer.js");
      window.viewer=createAssemblyViewer(document.querySelector("div"));
    });
    for(const name of Object.keys(JSON.parse(fs.readFileSync(path.join(location,"views.json"))).views)){
      const webp=await page.evaluate(async name=>{
        const {signal}=new AbortController();
        await window.viewer.load("T-"+name,signal);
        return new Promise((resolve,reject)=>requestAnimationFrame(()=>{
          const image=document.querySelector("canvas").toDataURL("image/webp",.94);
          if (!image.startsWith("data:image/webp;base64,") || image.length<3000)reject(Error(name));
          resolve(image.split(",")[1]);
        }));
      },name);
      fs.writeFileSync(path.join(location,name+".webp"),Buffer.from(webp,"base64"));
    }
    await page.evaluate(()=>window.viewer.dispose());
  } finally {await browser.close();}
}
render().catch(e=>{console.error(e);process.exitCode=1});
