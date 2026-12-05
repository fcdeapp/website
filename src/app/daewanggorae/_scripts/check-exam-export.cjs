/* Requires a running local website and Chrome --remote-debugging-port=9228.
 * Uses a separate temporary tab. No answers or learner records are written. */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),ts=require('typescript');
const url=process.argv[2],out=process.argv[3]||'/private/tmp/daewanggorae-exam-check';
if(!url||!new URL(url).pathname.endsWith('/daewanggorae/exam'))throw Error('Pass the exam builder URL, including ?ids= if needed');
const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../_lib/exam/audit.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
async function main(){
 const info=await(await fetch('http://127.0.0.1:9228/json/version')).json();
 const ws=new WebSocket(info.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let seq=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}};
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}))});
 let target;
 try{
  target=(await call('Target.createTarget',{url:'about:blank'})).targetId;
  const session=(await call('Target.attachToTarget',{targetId:target,flatten:true})).sessionId;
  const send=(method,params)=>call(method,params,session);
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
  await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url});
  let ready=false;
  for(let i=0;i<120;i++){
   await new Promise(r=>setTimeout(r,500));
   const state=await evaluate(`(()=>{const f=document.querySelector('iframe');return {error:document.querySelector('[role=alert]')?.textContent,ready:!!f?.contentDocument.querySelector('#pages .q')&&getComputedStyle(f).opacity==='1'}})()`);
   if(state.error)throw Error(state.error);if(state.ready){ready=true;break;}
  }
  if(!ready)throw Error('No complete exam preview became ready');
  const proof=await evaluate(`(()=>{const ex={};new Function('exports',${JSON.stringify(code)})(ex);const d=document.querySelector('iframe').contentDocument;d.getElementById('fit').textContent='';const qs=[...d.querySelectorAll('#pages .q')],expected=qs.map(ex.snapshotQuestion);ex.auditPaper(d,expected);const p=qs[0].querySelector('.opts>p');if(!p)throw Error('Question paper required');const parent=p.parentNode,next=p.nextSibling;p.remove();let missing=false;try{ex.auditPaper(d,expected)}catch{missing=true}parent.insertBefore(p,next);const style=qs[0].style.cssText;qs[0].style.height='20px';qs[0].style.overflow='hidden';let clipped=false;try{ex.auditPaper(d,expected)}catch{clipped=true}qs[0].style.cssText=style;if(!missing||!clipped)throw Error('Fault injection was not blocked');ex.auditPaper(d,expected);return {count:qs.length,expected,tokens:qs.map(q=>({id:q.dataset.paperId,n:q.querySelector('.no').textContent,parts:[...q.querySelectorAll('.stem,.lead,.opts>p,.evidence td,.evidence th,.evidence figcaption,.evidence caption')].filter(e=>!e.closest('svg')).flatMap(e=>{const c=e.cloneNode(true);c.querySelectorAll('sup,sub').forEach(s=>s.replaceWith('|||'));return c.textContent.split('|||').filter(t=>t.trim())})})),html:d.documentElement.outerHTML.replace(/<style id="fit">[\\s\\S]*?<\\/style>/,'')}})()`);
  const tree=await send('Page.getFrameTree');await send('Page.setDocumentContent',{frameId:tree.frameTree.frame.id,html:proof.html});
  await send('Emulation.setEmulatedMedia',{media:'print'});await evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode())))');
  await evaluate(`(()=>{const ex={};new Function('exports',${JSON.stringify(code)})(ex);ex.auditPaper(document,${JSON.stringify(proof.expected)});return true})()`);
  const pdf=await send('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false});
  fs.writeFileSync(out+'.pdf',Buffer.from(pdf.data,'base64'));delete proof.html;fs.writeFileSync(out+'.json',JSON.stringify(proof,null,2));
  cp.execFileSync('swift',[path.join(__dirname,'verify-exam-pdf.swift'),out+'.pdf',out+'.json'],{stdio:'inherit',env:{...process.env,CLANG_MODULE_CACHE_PATH:'/private/tmp/exam-swift-cache'}});
  console.log('Removed-option and clipping checks passed. Output: '+out+'.pdf');
 }finally{if(target)await call('Target.closeTarget',{targetId:target});ws.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
