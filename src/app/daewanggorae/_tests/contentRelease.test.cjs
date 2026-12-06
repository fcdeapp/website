const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const ts=require('typescript');
const vm=require('node:vm');

// A page opened before a content release holds the old manifest; the release removed the files it
// names. Reading must pick up the new manifest and its file instead of failing until a reload.
function load(server){
 const exports={};
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../_lib/content.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const repository=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../_lib/repository.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const repo={};vm.runInNewContext(repository,{exports:repo,Map,Promise,JSON,Error});
 const requests=[];
 const fetch=async(url,init)=>{requests.push([url,init?.cache]);const body=server(url);return body===undefined?{ok:false,status:404}:{ok:true,status:200,json:async()=>JSON.parse(body),arrayBuffer:async()=>new TextEncoder().encode(body).buffer};};
 vm.runInNewContext(code,{exports,require:p=>p==='./repository'?repo:{parseQuestionMedia:()=>{}},fetch,crypto:crypto.webcrypto,TextEncoder,TextDecoder,Uint8Array,Array,Error,Promise,JSON});
 return {exports,requests};
}
const sha=t=>crypto.createHash('sha256').update(t).digest('hex');
const manifest=(fingerprint,file,body)=>JSON.stringify({version:'x',fingerprint,files:{'compiled/catalog.json':{file,sha256:sha(body),bytes:Buffer.byteLength(body),kind:'json'}}});

test('a read after a content release switches to the new manifest instead of failing',async()=>{
 const oldBody='{"v":1}',newBody='{"v":2}';
 let current=manifest('old','a.medical',oldBody);
 const files={'a.medical':oldBody};
 const {exports,requests}=load(url=>url.endsWith('/manifest.json')?current:files[url.split('/').pop()]);
 assert.equal(await exports.readText('compiled/catalog.json'),oldBody);
 // Release: new manifest, old file deleted.
 current=manifest('new','b.medical',newBody);delete files['a.medical'];files['b.medical']=newBody;
 assert.equal(await exports.readText('compiled/catalog.json'),newBody);
 assert.ok(requests.some(([url,cache])=>url.endsWith('/manifest.json')&&cache==='reload'));
 assert.ok(requests.filter(([url])=>url.endsWith('/manifest.json')).every(([,cache])=>cache==='no-cache'||cache==='reload'));
});

test('a genuinely missing file still reports the error rather than retrying forever',async()=>{
 const body='{"v":1}';
 const {exports,requests}=load(url=>url.endsWith('/manifest.json')?manifest('same','gone.medical',body):undefined);
 await assert.rejects(()=>exports.readText('compiled/catalog.json'),/자료를 불러오지 못했습니다/);
 assert.equal(requests.filter(([url])=>url.endsWith('/manifest.json')).length,2);
});
