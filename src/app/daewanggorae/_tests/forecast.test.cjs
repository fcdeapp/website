const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const {questionPoints}=require('../_lib/exam/score.ts');
const {distributionSVG,forecastGroupMarkup,forecastOverview,unavailableForecast}=require('../_lib/exam/forecast.ts');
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
 assert.ok(forecastGroupMarkup(g).includes('문제은행 기준'));assert.ok(forecastOverview(report).includes('실제 응시 통계가 아닌'));
 assert.ok(forecastGroupMarkup({...g,populationLabel:'<img src=x>'}).includes('&lt;img src=x&gt;'));
});
test('missing data is explicit and does not masquerade as an empirical score report',()=>{
 const unavailable=unavailableForecast(selected,'<script>');assert.equal(unavailable.maxScore,20);assert.equal(unavailable.groups.length,0);
 assert.ok(forecastOverview(unavailable).includes('&lt;script&gt;'));
 assert.equal(report.mean,undefined);assert.ok(g.bands.every(b=>b.sd>=0));
});
