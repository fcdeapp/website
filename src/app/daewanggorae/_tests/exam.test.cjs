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
 for(const text of ['정답</span> <strong>②','첫 선지 해설','둘째 선지 해설','&lt;img&gt;'])assert.ok(html.includes(text));
 assert.ok(!html.includes('<img>'));assert.ok(!solutionMarkup(q,g,'answers').html.includes('첫 선지 해설'));
 assert.throws(()=>solutionMarkup(q,{...g,revision:'old'},'solutions'));
 assert.ok(paperDocument([solutionMarkup(q,g,'solutions')],{...defaultSettings,kind:'solutions'}).includes('data-kind="solutions"'));
 assert.equal(resolvePaperSettings({...defaultSettings,kind:'solutions'}).cover,false);
});
test('paper completeness rejects missing referenced material, empty tables and unsupported media',()=>{
 const {paperIssue}=require('../_lib/exam/eligibility.ts');
 const q={format:'legacy',prompt:'다음은 반응식이다.\n\n<보기>\nㄱ. 문장',options:[{text:'ㄱ'},{text:'ㄴ'}],evidence:[]};
 assert.match(paperIssue(q,false),/누락/);
 assert.equal(paperIssue(q,true),undefined);
 assert.equal(paperIssue({...q,prompt:'가장 적절한 것은?'},false),undefined);
 assert.equal(paperIssue({...q,media:{items:[{stage:'question',type:'table',columns:[{label:'값'}],rows:[{cells:[0]}]}]}},false),undefined);
 assert.match(paperIssue({...q,media:{items:[{stage:'question',type:'table',columns:[],rows:[]}]}},false),/누락/);
 assert.match(paperIssue({...q,media:{items:[{stage:'question',type:'anatomy3d'}]}},false),/미지원/);
});
test('paper eligibility audit is current and catches the incomplete reaction question',()=>{
 const {execFileSync}=require('node:child_process'),path=require('node:path');
 execFileSync(process.execPath,[path.join(__dirname,'../_scripts/audit-exam.cjs'),'--check'],{stdio:'pipe'});
 const audit=require('../_lib/exam/eligibility.generated.json');
 assert.ok(audit.excluded['question.mdeet.chem.general.coupled-reaction-titanium.001']);
 assert.ok(!audit.excluded['question.pathology.hemodynamics.coagulation-control.001']);
});
test('paper isolates dataset responsive/print pagination rules while retaining evidence styles',()=>{
 const {paperEvidenceCSS}=require('../_lib/exam/audit.ts');
 const input='.table{color:black}@media print{.q{break-before:page}.x{margin:4mm}}@media(max-width:480px){.x{font-size:30px}}.after{width:100%}';
 assert.equal(paperEvidenceCSS(input),'.table{color:black}.after{width:100%}');
 assert.throws(()=>paperEvidenceCSS('@media print{.q{color:red}'));
 const html=paperDocument([],{...defaultSettings});
 assert.ok(!html.includes('@media (max-width:480px)'));
 assert.ok(html.includes('page-break-before: auto !important'));
});
test('national, school and comprehensive papers use explicit profiles and retain saved selections',()=>{
 const {paperSelection}=require('../_lib/exam/selection.ts');
 const {inferPurpose}=require('../_lib/exam/purpose.ts');
 const c=[{id:'k',profile:'kmle'},{id:'b',profile:'basic-school'},{id:'c',profile:'clinical-school'},{id:'u'},{id:'m',track:'mdeet',profile:'mdeet-1'}];
 const ids=['k','b','c','u','m'];
 assert.deepEqual(paperSelection(ids,'medicine',c,'kmle'),['k']);
 assert.deepEqual(paperSelection(ids,'medicine',c,'school'),['b','c']);
 assert.deepEqual(paperSelection(ids,'medicine',c,'comprehensive'),['k','b','c','u']);
 assert.deepEqual(paperSelection(ids,'mdeet',c,'school'),['m']);
 assert.deepEqual(ids,['k','b','c','u','m']);
 assert.equal(inferPurpose(['k'],c),'kmle');assert.equal(inferPurpose(['b','c'],c),'school');assert.equal(inferPurpose(['k','b'],c),'comprehensive');
});
test('purpose-specific PDF identity cannot silently mix national and school profiles',()=>{
 const q={id:'school',profile:'basic-school',html:'<article class="q"></article>'};
 const national={...defaultSettings,course:'medicine',medicalPurpose:'kmle'};
 assert.throws(()=>paperDocument([q],national),/시험 목적/);
 assert.throws(()=>paperDocument([{...q,profile:undefined}],national),/시험 목적/);
 assert.doesNotThrow(()=>paperDocument([q],{...national,medicalPurpose:'school'}));
 const resolved=resolvePaperSettings(national);
 assert.equal(resolved.title,'대왕고래 국시 대비 학습지');assert.equal(resolved.subject,'국시 대비');
 const school=resolvePaperSettings({...national,medicalPurpose:'school',subject:'생화학'});
 assert.equal(school.subject,'의대 내신 · 생화학');assert.deepEqual(resolvePaperSettings(school),school);
 assert.equal(resolvePaperSettings({...national,title:'나의 시험'}).title,'나의 시험');
 const html=paperDocument([{...q,profile:'kmle'}],national);
 assert.ok(html.includes('대왕고래 국시 대비 학습지'));assert.ok(!html.includes('320문항으로 구성'));
});

test('MDEET subject controls selected questions, order and printed document, without erasing the other subject draft',()=>{
 const {paperSelection}=require('../_lib/exam/selection.ts');
 const c=[{id:'i1',track:'mdeet',profile:'mdeet-1'},{id:'ii1',track:'mdeet',profile:'mdeet-2'},{id:'ii2',track:'mdeet',profile:'mdeet-2'}];
 const ids=['i1','ii1','ii2'];assert.deepEqual(paperSelection(ids,'mdeet',c,'kmle','2'),['ii1','ii2']);assert.deepEqual(paperSelection(ids,'mdeet',c,'kmle','1'),['i1']);assert.equal(ids.length,3);
 const settings={...defaultSettings,course:'mdeet',science:'2'};
 assert.throws(()=>paperDocument([{...c[0],html:'<article class="q"></article>'}],settings),/자연과학/);
 assert.doesNotThrow(()=>paperDocument([{...c[1],html:'<article class="q"></article>'}],settings));
});

test('random MDEET selection reaches 120 points in each actual paper without duplicates',()=>{
 const {randomScoredSelection}=require('../_lib/exam/selection.ts');
 const audit=require('../_lib/exam/eligibility.generated.json');
 const manifest=JSON.parse(fs.readFileSync('public/daewanggorae/runtime/manifest.json'));
 const catalog=JSON.parse(fs.readFileSync('public/daewanggorae/runtime/content/'+manifest.files['compiled/catalog.json'].file));
 for(const profile of ['mdeet-1','mdeet-2']) {
  const pool=catalog.questions.filter(q=>q.profile===profile && audit.points[q.id]).map(q=>({id:q.id,points:audit.points[q.id]}));
  const original=JSON.stringify(pool),results=new Set();
  for(let i=0;i<5;i++) {
   const ids=randomScoredSelection(pool,30,120);
   assert.equal(ids.length,30);assert.equal(new Set(ids).size,30);
   assert.equal(ids.reduce((sum,id)=>sum+audit.points[id],0),120);
   results.add([...ids].sort().join(','));
  }
  assert.ok(results.size>1);assert.equal(JSON.stringify(pool),original);
 }
});
test('scored selection preserves count and finds nearest available total for restricted pools',()=>{
 const {randomScoredSelection}=require('../_lib/exam/selection.ts');
 const pool=Array.from({length:35},(_,i)=>({id:String(i),points:3}));
 assert.equal(randomScoredSelection(pool,30,120).length,30);
 assert.equal(randomScoredSelection(pool,30,120).reduce((sum,id)=>sum+pool[+id].points,0),90);
 assert.equal(randomScoredSelection(pool,40,160).length,35);
 assert.deepEqual(randomScoredSelection([],30,120),[]);
 const remainder=[{id:'a',points:3},{id:'b',points:4},{id:'c',points:5}];
 const ids=randomScoredSelection(remainder,2,9);
 assert.equal(ids.reduce((sum,id)=>sum+remainder.find(q=>q.id===id).points,0),9);
 assert.throws(()=>randomScoredSelection([{id:'bad',points:NaN}],1,4));
});

test('paper and solution text preserve authored scientific typography without executing HTML',()=>{
 const {paperText}=require('../_lib/exam/paper.ts');
 assert.equal(paperText('Δ<i>G</i>°, <i>T</i><sub>m</sub>, x<sup>2</sup>'), 'Δ<i>G</i>°, <i>T</i><sub>m</sub>, x<sup>2</sup>');
 assert.equal(paperText('<EM>a</EM><br/>**강조** H₂O'), '<em>a</em><br><b>강조</b> H<sub>2</sub>O');
 const unsafe=paperText('<i onclick="alert(1)">a</i><img src=x onerror=alert(1)><script>alert(1)</script>');
 assert.ok(!unsafe.includes('<img'));assert.ok(!unsafe.includes('<script'));assert.ok(!unsafe.includes('<i onclick'));
 assert.equal(paperText('a < b & c > d'),'a &lt; b &amp; c &gt; d');
 const q={id:'q',revision:'r',fingerprint:'f',options:[{id:'A',text:'<i>a</i>'},{id:'B',text:'<i>b</i>'}]};
 const html=solutionMarkup(q,{...q,answer:'A',explanation:'Δ<i>G</i>',optionRationales:{A:'<i>T</i><sub>m</sub>',B:'<i>E</i>°'}},'solutions').html;
 assert.ok(html.includes('Δ<i>G</i>'));assert.ok(html.includes('<i>T</i><sub>m</sub>'));assert.ok(!html.includes('&lt;i&gt;'));
});

test('medical exam sections isolate selection, titles and PDF output',()=>{
 const {paperSelection}=require('../_lib/exam/selection.ts');
 const {medicalSectionOf}=require('../_lib/exam/medicalSections.ts');
 const catalog=[{id:'g',profile:'kmle',domainId:'03-pathology-pharmacology'},{id:'s',profile:'kmle',domainId:'05-internal-medicine'},{id:'l',profile:'kmle',domainId:'10-prevention-clerkships',subjectId:'medical-law'},{id:'unknown',profile:'kmle'}];
 const ids=catalog.map(q=>q.id);
 for(const [section,id,title] of [['general','g','의학총론'],['specific','s','의학각론'],['law','l','보건의약관계법규']]){
  assert.deepEqual(paperSelection(ids,'medicine',catalog,'kmle',undefined,section),[id]);
  const settings=resolvePaperSettings({...defaultSettings,course:'medicine',medicalPurpose:'kmle',medicalSection:section});
  assert.equal(settings.subject,title);assert.ok(settings.title.includes(title));assert.ok(!settings.title.includes('국시 대비'));
  const q={id,profile:'kmle',medicalSection:section,html:'<article class="q"><b class="no"></b>문항</article>'};
  assert.doesNotThrow(()=>paperDocument([q],settings));
  assert.throws(()=>paperDocument([{...q,medicalSection:'all'}],settings));
 }
 assert.deepEqual(paperSelection(ids,'medicine',catalog,'kmle'),ids);
 assert.equal(medicalSectionOf({subjectId:'medical-law',domainId:'10-prevention-clerkships'}),'law');
 assert.equal(medicalSectionOf({}),undefined);
 assert.deepEqual(ids,['g','s','l','unknown']);
 const custom=resolvePaperSettings({...defaultSettings,title:'내 시험',course:'medicine',medicalPurpose:'kmle',medicalSection:'law'});assert.equal(custom.title,'내 시험');
});

test('home papers use sixty specific-medicine items and thirty natural-science-II items at 120 points',()=>{
 const {createPracticePaper,validPracticePaper}=require('../_lib/exam/presets.ts');
 const m=JSON.parse(fs.readFileSync('public/daewanggorae/runtime/manifest.json'));
 const c=JSON.parse(fs.readFileSync('public/daewanggorae/runtime/content/'+m.files['compiled/catalog.json'].file));
 const audit=require('../_lib/exam/eligibility.generated.json');
 c.questions=c.questions.filter(q=>!Object.hasOwn(audit.excluded,q.id));
 for(const paper of ['medicine','mdeet']){
  const ids=createPracticePaper(c,paper);
  assert.equal(ids.length,paper==='medicine'?60:30);assert.equal(new Set(ids).size,ids.length);
  assert.ok(validPracticePaper(c,paper,ids));
  assert.ok(!validPracticePaper(c,paper,ids.slice(1)));
  assert.ok(!validPracticePaper(c,paper,[...ids.slice(1),ids[1]]));
  assert.ok(!validPracticePaper(c,paper,['missing',...ids.slice(1)]));
  if(paper==='mdeet')assert.equal(ids.reduce((sum,id)=>sum+audit.points[id],0),120);
 }
 assert.throws(()=>createPracticePaper({...c,questions:[]},'medicine'));
});

test('automatic assembly reserves one slot per authored similarity group and preserves score choice',()=>{
 const {randomScoredSelection}=require('../_lib/exam/selection.ts');
 const pool=[{id:'a',points:3,similarityGroups:['objective-1']},{id:'b',points:5,similarityGroups:['objective-1']},{id:'c',points:4,similarityGroups:['objective-2']},{id:'d',points:4}];
 for(let i=0;i<30;i++){
  const ids=randomScoredSelection(pool,3,13);
  assert.equal(ids.length,3);assert.ok(!(ids.includes('a')&&ids.includes('b')));
  assert.equal(ids.reduce((sum,id)=>sum+pool.find(q=>q.id===id).points,0),13);
 }
 assert.equal(randomScoredSelection(pool.slice(0,2),2,8).length,1);
 const overlap=[{id:'a',points:1,similarityGroups:['x']},{id:'bridge',points:1,similarityGroups:['x','y']},{id:'b',points:1,similarityGroups:['y']}];
 assert.equal(randomScoredSelection(overlap,3,3).length,1);
});
test('automatic additions honor existing paper groups and exported groups match source metadata',()=>{
 const {randomScoredSelection,hasSimilarityConflict}=require('../_lib/exam/selection.ts');
 const groups=require('../_lib/exam/similarity.generated.json');
 const medicine=require('path').resolve(__dirname,'../../../../../daewanggorae/medicine');
 const version=JSON.parse(fs.readFileSync(medicine+'/manifest.json','utf8')).version;
 const source=JSON.parse(fs.readFileSync(medicine+`/question-system-v2/metadata/daewanggorae-item-metadata-${version}.json`,'utf8'));
 for(const item of source.items.filter(q=>q.assemblyConstraints?.similarityGroups?.length))assert.deepEqual(groups[item.questionId],[...new Set(item.assemblyConstraints.similarityGroups)].sort());
 const byGroup=new Map();
 for(const [id,values] of Object.entries(groups))for(const group of values){if(!byGroup.has(group))byGroup.set(group,[]);byGroup.get(group).push(id);}
 const pair=[...byGroup.values()].find(ids=>ids.length>1);assert.ok(pair);
 assert.equal(hasSimilarityConflict(pair),true);
 const added=randomScoredSelection(pair.map(id=>({id,points:1})),10,10,Math.random,[pair[0]]);
 assert.equal(added.length,0);
});
test('PDF rights footer embeds a complete QR PNG and keeps support and external-license notices',()=>{
 const {pdfCopyrightMarkup}=require('../_lib/pdfCopyright.ts');
 for(const kind of ['textbook','exam']){
  const html=pdfCopyrightMarkup(kind),encoded=html.match(/src="data:image\/png;base64,([^"]+)"/)[1];
  assert.equal(Buffer.from(encoded,'base64').toString('base64'),encoded);
  assert.equal(Buffer.from(encoded,'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.match(html,/https:\/\/website.fcde.app\/daewanggorae\/support/);
  assert.match(html,/주식회사 파사드커넥트/);assert.match(html,/해당 라이선스/);
 }
});
