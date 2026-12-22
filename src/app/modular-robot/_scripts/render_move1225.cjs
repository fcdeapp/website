/* eslint-disable @typescript-eslint/no-require-imports -- Node offline render */
// Run with a local server for public/ and a local Chromium path. The only
// inputs are product meshes and finishes already shipped by this site.
const fs=require('node:fs');
const path=require('node:path');

const sharp=require('sharp');
const root=path.resolve(__dirname,'../../../../public/modular-robot/journey/v1225');
const base='http://127.0.0.1:'+Number(process.argv[2]||46325);
async function joinThumbs(){
 const items=[0,...JSON.parse(fs.readFileSync(path.join(root,'items.json'),'utf8')).products.map(q=>q.id)];
 if(new Set(items).size!==11)throw Error("Expected bed plus ten products");
 const files=items.map((id,i)=>({input:path.join(root,(id||'bed')+'.webp'),left:i*208,top:0}));
 const png=await sharp({create:{width:files.length*208,height:160,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
   .composite(files).webp({lossless:true}).toBuffer();
 fs.writeFileSync(path.join(root,'selector.webp'),png);
 console.log(items.join(','),png.length);
}
(async()=>{
 if(process.argv.includes('--atlas'))return joinThumbs();
 const {chromium}=require(process.env.PW_MODULE || 'playwright-core');
 const browser=await chromium.launch({executablePath:process.env.BROWSER_BIN,headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage();
  await p.route('**/*',r=>r.request().url()===base+'/stage'?r.fulfill({contentType:'text/html',body:'<!doctype html><title>3D</title>'}):r.request().url().startsWith(base+'/modular-robot/')?r.continue():r.abort());
  await p.goto(base+'/stage');
  const ids=await p.evaluate(async()=>{
    const T=await import('/modular-robot/three.module.min.js');
    const {lightPayload}=await import('/modular-robot/catalog-finish.js?v=1226');
    const {productShell}=await import('/modular-robot/study-v126.js');
    const {loadSurfaces,illuminate}=await import('/modular-robot/surfaces.js');
    await loadSurfaces();
    const scene=new T.Scene();
    const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    r.setSize(624,480);illuminate(scene,r);
    scene.environmentRotation.x=Math.PI/2;
    r.toneMappingExposure=.97;
    const camera=new T.OrthographicCamera(-1.30,1.30,1,-1,.01,40);
    camera.up.set(0,0,1);
    camera.position.set(3.1,-5.2,2.1);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const key=new T.DirectionalLight(0xfff9ee,2.95);key.position.set(-3.5,-5,6);
    const rim=new T.DirectionalLight(0xe2edff,1.4);rim.position.set(3,1,3);
    scene.add(key,rim,new T.HemisphereLight(0xfdfbfa,0xe2dad0,.98));
    const items=(await (await fetch('/modular-robot/journey/v1225/items.json')).json()).products;
    const records=items.concat({id:3,origin:[780,1035,135]});
    window.studio=async id=>{
      const {origin}=records.find(s=>s.id===id);
      const ctrl=new AbortController();
      const subject=await productShell({id,origin},ctrl.signal);
      lightPayload({renderer:r},ctrl.signal,subject);
      scene.add(subject);subject.updateMatrixWorld();
      const bounds=new T.Box3().setFromObject(subject);
      const size=bounds.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3());
      subject.position.sub(bounds.getCenter(new T.Vector3()));
      camera.zoom=1.9/Math.max(size.x/1.3,size.y);camera.updateProjectionMatrix();
      r.render(scene,camera);
      if(r.getContext().getError())throw Error('WebGL draw failed');
      const img=r.domElement.toDataURL('image/png');
      scene.remove(subject);subject.traverse(m=>{m.geometry?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose()});
      ctrl.abort();
      return img.split(',')[1];
    };
    return records.map(o=>o.id);
  });
  for(const id of ids){
    const png=await p.evaluate(id=>window.studio(id),id);
    const file=path.join(root,(id===3?'bed':id)+'.webp');
    await sharp(Buffer.from(png,'base64')).resize(208,160).webp({quality:94}).toFile(file);
    if((await sharp(file).stats()).channels[3].max<230)throw Error('Blank thumbnail '+id);
    console.log(id,fs.statSync(file).size);
  }
  await joinThumbs();
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
