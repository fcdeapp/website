/* eslint-disable @typescript-eslint/no-require-imports -- Node offline render */
// Picker images of the loads in the v1.2.30 records. The ten products already drawn for v1.2.25
// are copied. The 43-inch TV and the two box sets are drawn in the same studio.
//   PW_MODULE=… BROWSER_BIN=… node render_move1230.cjs
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const sharp=require('sharp');
const site=path.resolve(__dirname,'../../../../public'),out=path.join(site,'modular-robot/journey/v1230/loads'),old=path.join(site,'modular-robot/journey/v1225');
const {loads}=require('../_data/move1230.json');
const type={'.js':'text/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const server=http.createServer((q,r)=>{
  const name=decodeURIComponent(new URL(q.url,'http://x').pathname);
  if(name==='/'){r.setHeader('content-type','text/html');return r.end('<!doctype html><title>3D</title>')}
  const file=path.join(site,name);
  if(!file.startsWith(site)||!fs.existsSync(file)){r.statusCode=404;return r.end()}
  r.setHeader('content-type',type[path.extname(file)]??'application/octet-stream');fs.createReadStream(file).pipe(r);
}).listen(0,'127.0.0.1',async()=>{
  const {chromium}=require(process.env.PW_MODULE||'playwright-core');
  const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    fs.mkdirSync(out,{recursive:true});
    const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.evaluate(async()=>{
      const T=await import('/modular-robot/three.module.min.js'),{lightPayload}=await import('/modular-robot/catalog-finish.js?v=1226');
      const {productShell}=await import('/modular-robot/study-v126.js?v=1226'),{cartons,boxes}=await import('/modular-robot/move-v1230.js?v=1230');
      const {loadSurfaces,illuminate}=await import('/modular-robot/surfaces.js');await loadSurfaces();
      const scene=new T.Scene(),r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
      r.setSize(624,480);illuminate(scene,r);scene.environmentRotation.x=Math.PI/2;r.toneMappingExposure=.97;
      const camera=new T.OrthographicCamera(-1.30,1.30,1,-1,.01,40);camera.up.set(0,0,1);
      camera.position.set(3.1,-5.2,2.1);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      const key=new T.DirectionalLight(0xfff9ee,2.95);key.position.set(-3.5,-5,6);
      const rim=new T.DirectionalLight(0xe2edff,1.4);rim.position.set(3,1,3);
      scene.add(key,rim,new T.HemisphereLight(0xfdfbfa,0xe2dad0,.98));
      window.studio=async load=>{
        const ctrl=new AbortController(),box=boxes[load.id];
        const subject=box?cartons({size:load.size.map(v=>v/1000)},box.cells):await productShell({id:Number(load.id),origin:[0,0,0]},ctrl.signal);
        if(!box)lightPayload({renderer:r},ctrl.signal,subject);
        scene.add(subject);subject.updateMatrixWorld();
        const bounds=new T.Box3().setFromObject(subject),size=bounds.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3());
        subject.position.sub(bounds.getCenter(new T.Vector3()));camera.zoom=1.9/Math.max(size.x/1.3,size.y);camera.updateProjectionMatrix();
        r.render(scene,camera);const image=r.domElement.toDataURL('image/png');scene.remove(subject);ctrl.abort();
        return image.split(',')[1];
      };
    });
    for(const load of loads){
      const file=path.join(out,load.id+'.webp'),known=path.join(old,(load.id==='3'?'bed':load.id)+'.webp');
      if(fs.existsSync(known)){fs.copyFileSync(known,file);continue}
      const png=await page.evaluate(l=>window.studio(l),load);
      await sharp(Buffer.from(png,'base64')).resize(208,160).webp({quality:94}).toFile(file);
      if((await sharp(file).stats()).channels[3].max<230)throw Error('Blank image '+load.id);
      console.log(load.id,fs.statSync(file).size);
    }
  }finally{await browser.close();server.close()}
});
process.on('unhandledRejection',e=>{console.error(e);process.exit(1)});
