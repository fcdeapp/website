const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const {questionPoints}=require('../_lib/exam/score.ts');
const {distributionSVG,forecastGroupMarkup,forecastOverview,unavailableForecast,forecastForPaper}=require('../_lib/exam/forecast.ts');
const {calculate}=require('../../../../../daewanggorae/server/src/exam-forecast.cjs');
const metadata=require('../../../../../backend/daewanggorae/content/exam-metadata.private.json');
const selected=metadata.items.filter(q=>q.eligible&&q.populationId==='kmle-ready-kr').slice(0,20).map(q=>({id:q.id,revision:q.revision,fingerprint:q.fingerprint,points:1}));
const report=calculate(metadata,selected),g=report.groups[0];
test('printed MDEET weights and explicit question scores override classroom defaults',()=>{
 assert.equal(questionPoints({prompt:'옳은 것은?',profile:'mdeet-1',points:3}),3);
 assert.equal(questionPoints({prompt:'옳은 것은?',profile:'kmle'}),1);
 assert.equal(questionPoints({prompt:'옳은 것은?',profile:'mdeet-1'}),4);
 assert.equal(questionPoints({prompt:'옳은 것은? [3점]',profile:'mdeet-2'}),3);
 assert.equal(questionPoints({prompt:'질문',leadIn:'옳은 것은? [5점]',profile:'mdeet-1'}),5);
});
test('SVG keeps all ten score bins, mean and baseline distinct, no colour or random smoothing',()=>{
 const svg=distributionSVG(g);assert.equal((svg.match(/<rect /g)||[]).length,10);assert.match(svg,/stroke-dasharray="4 4"/);
 assert.match(svg,/100점 환산 평균/);assert.doesNotMatch(svg,/#(?:[0-9a-f]{3,8})\b|<image|<script|NaN|Infinity/);
 assert.ok(forecastGroupMarkup(g).includes('문제은행 기준'));assert.ok(!forecastOverview(report).includes('실제 응시 통계가 아닌'));
 assert.match(forecastGroupMarkup(g),/기출 평균/);
 assert.doesNotMatch(forecastGroupMarkup(g),/2,000|조건부 독립|신뢰구간|모집단/);
 assert.ok(forecastGroupMarkup({...g,populationLabel:'<img src=x>'}).includes('&lt;img src=x&gt;'));
});
test('missing data is explicit and does not masquerade as an empirical score report',()=>{
 const unavailable=unavailableForecast(selected,'<script>');assert.equal(unavailable.maxScore,20);assert.equal(unavailable.groups.length,0);
 assert.ok(forecastOverview(unavailable).includes('&lt;script&gt;'));
 assert.equal(report.mean,undefined);assert.ok(g.bands.every(b=>b.sd>=0));
});

test('historical raw-score comparison stays with its own paper and never invents an unregistered mean',()=>{
 const ii={...g,populationId:'mdeet-natural-science-2'};
 const input={...report,groups:[ii]};
 const settings={course:'mdeet',science:'2',benchmarks:{'mdeet-1':{year:'2027',mean:'60',maxScore:'120',source:'I only'}}};
 assert.equal(forecastForPaper(input,settings).groups[0].benchmark.mean,65.5);
 settings.benchmarks['mdeet-2']={year:'2027',mean:'60',maxScore:'120',source:'<source>'};
 const out=forecastForPaper(input,settings);assert.equal(out.groups[0].benchmark.mean100,50);
 assert.match(distributionSVG(out.groups[0]),/stroke-dasharray="8 3 2 3"/);assert.ok(forecastGroupMarkup(out.groups[0]).includes('&lt;source&gt;'));
 for(const mean of ['','NaN','121','-1']){settings.benchmarks['mdeet-2'].mean=mean;assert.equal(forecastForPaper(input,settings).groups[0].benchmark,undefined);}
 const wrong=forecastForPaper({...report,groups:[ii,{...g,populationId:'mdeet-natural-science-1'}]},settings);assert.equal(wrong.status,'incomplete');assert.equal(wrong.groups.length,0);
});

test('user supplied five-year and yearly exam benchmarks preserve the raw-score scale and SD',()=>{
 const {historicalBenchmark}=require('../_lib/exam/benchmarks.ts');
 assert.deepEqual([historicalBenchmark('1').mean,historicalBenchmark('1').sd],['66.78','22.2']);
 assert.deepEqual([historicalBenchmark('2').mean,historicalBenchmark('2').sd],['65.5','22.06']);
 assert.equal(historicalBenchmark('2','2027').mean,'67.84');assert.equal(historicalBenchmark('1','2023').sd,'22.43');
 const {LegacyQuestionAdapter}=require('../_lib/questions/model.ts');
 const raw={id:'q',kind:'original_concept_question',lessonId:'lesson',prompt:'질문',options:[{id:'A',text:'선지1'},{id:'B',text:'선지2'}],examMetadata:{paper:'natural-science-2',points:3}};
 const q=LegacyQuestionAdapter(raw,'r','f');assert.equal(q.profile,'mdeet-2');assert.equal(q.points,3);
});
