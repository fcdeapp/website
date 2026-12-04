/* eslint-disable @typescript-eslint/no-require-imports */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const {courseSelection}=require('../_lib/exam/selection.ts');
const {mdeetSpec,periodicElements,scienceReference}=require('../_lib/exam/reference.ts');
const {defaultSettings,resolvePaperSettings,paperDocument}=require('../_lib/exam/paper.ts');
const {solutionMarkup}=require('../_lib/exam/answers.ts');
test('course selection excludes mixed, stale and duplicate IDs',()=>{
 const c=[{id:'med'},{id:'deet',track:'mdeet'}];
 assert.deepEqual(courseSelection(['med','deet','med','gone'],'medicine',c),['med']);
 assert.deepEqual(courseSelection(['med','deet'],'mdeet',c),['deet']);
});
test('manual science selection supplies 2027 identity, period and 75-minute time',()=>{
 for(const science of ['1','2']){
  const r=resolvePaperSettings({...defaultSettings,course:'mdeet',science,subject:'wrong',minutes:'99',period:'9'});
  assert.equal(r.subject,science==='1'?'자연과학Ⅰ':'자연과학Ⅱ');
  assert.equal(r.period,science);assert.equal(r.minutes,'75');
  assert.equal(r.title,'2027학년도 의․치의학교육입문검사');
 }
 assert.equal(mdeetSpec('1').time,'09:00~10:15');assert.equal(mdeetSpec('2').time,'10:45~12:00');assert.equal(defaultSettings.spacious,false);
});
test('reference sheet renders all 118 elements exactly once with exam values',()=>{
 assert.equal(periodicElements.length,118);assert.equal(new Set(periodicElements.map(e=>e.symbol)).size,118);
 const html=scienceReference(),numbers=[...html.matchAll(/<small>(\d+)<\/small>/g)].map(m=>+m[1]);
 assert.equal(numbers.length,118);assert.deepEqual(numbers.sort((a,b)=>a-b),Array.from({length:118},(_,i)=>i+1));
 assert.ok(html.includes('0.0592 V'));assert.ok(html.includes('8.21 × 10<sup>−2</sup>'));
 assert.equal(periodicElements.find(e=>e.symbol==='Tc').mass,'[97]');
});
test('solution PDFs preserve revision, correct option and every rationale; escape source text',()=>{
 const q={id:'q',revision:'r',fingerprint:'f',options:[{id:'A',text:'<img>'},{id:'B',text:'둘'}]};
 const g={id:'q',revision:'r',fingerprint:'f',answer:'B',explanation:'설명',optionRationales:{A:'첫 선지 해설',B:'둘째 선지 해설'}};
 const html=solutionMarkup(q,g,'solutions').html;
 for(const text of ['정답　②','첫 선지 해설','둘째 선지 해설','&lt;img&gt;'])assert.ok(html.includes(text));
 assert.ok(!html.includes('<img>'));assert.ok(!solutionMarkup(q,g,'answers').html.includes('첫 선지 해설'));
 assert.throws(()=>solutionMarkup(q,{...g,revision:'old'},'solutions'));
 assert.ok(paperDocument([solutionMarkup(q,g,'solutions')],{...defaultSettings,kind:'solutions'}).includes('data-kind="solutions"'));
 assert.equal(resolvePaperSettings({...defaultSettings,kind:'solutions'}).cover,false);
});
