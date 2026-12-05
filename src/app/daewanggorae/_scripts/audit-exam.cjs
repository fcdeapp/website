/* Rebuild after a runtime dataset update. Only public question data is read. */
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const root=path.resolve(__dirname,'../../../..'),runtime=path.join(root,'public/daewanggorae/runtime');
global.fetch=async url=>{
 const p=String(url).replace(/^\/daewanggorae\/runtime\//,'');
 if(p.includes('..'))throw Error('Invalid path');
 return new Response(fs.readFileSync(path.join(runtime,p)));
};
const {getCatalog,getManifest}=require('../_lib/content.ts');
const {paperQuestion}=require('../_lib/exam/paper.ts');
(async()=>{
 const catalog=await getCatalog(),excluded={},points={};
 for(const entry of catalog.questions){try{const question=await paperQuestion(entry.id);if(entry.track==='mdeet')points[entry.id]=question.points;}catch(e){excluded[entry.id]=e.message;}}
 const result={fingerprint:(await getManifest()).fingerprint,total:catalog.questions.length,excluded,points};
 const file=path.join(__dirname,'../_lib/exam/eligibility.generated.json');
 if(process.argv.includes('--check')){if(JSON.stringify(JSON.parse(fs.readFileSync(file)))!==JSON.stringify(result))throw Error('Run node src/app/daewanggorae/_scripts/audit-exam.cjs');}
 else fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n');
 console.log(`${result.total} checked; ${Object.keys(excluded).length} unavailable for paper selection`);
})().catch(e=>{console.error(e);process.exitCode=1});
