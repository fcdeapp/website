const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f);
const {paperFilename}=require('../_lib/exam/filename.ts');
test('PDF names identify exam, paper kind and actual question count',()=>{
 const date=new Date('2026-12-05T00:00:00Z');
 assert.equal(paperFilename({course:'medicine',kind:'solutions'},60,date),'대왕고래_의학_261205_해설지_60문항.pdf');
 assert.equal(paperFilename({course:'mdeet',science:'2',kind:'questions'},30,date),'대왕고래_자연과학Ⅱ_261205_문제지_30문항.pdf');
 assert.equal(paperFilename({course:'mdeet',science:'1',kind:'answers'},27,date),'대왕고래_자연과학Ⅰ_261205_정답지_27문항.pdf');
});
test('date follows Korea midnight rather than the browser timezone',()=>{
 assert.match(paperFilename({course:'medicine'},1,new Date('2026-12-04T14:59:59Z')),/_261204_/);
 assert.match(paperFilename({course:'medicine'},1,new Date('2026-12-04T15:00:00Z')),/_261205_/);
});
