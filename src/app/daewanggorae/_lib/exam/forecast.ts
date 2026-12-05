import { historicalBenchmark, historicalLabel } from "./benchmarks";
import type { PaperSettings } from "./paper";
export type ForecastSelection = { id: string; revision: string; fingerprint: string; points: number };
export type ForecastGroup = {
  benchmark?: { year: string; mean100: number; sd100?: number; mean: number; sd?: number; maxScore: number; source: string };
  populationId: string; populationLabel: string; questionCount: number; maxScore: number;
  mean: number; sd: number; mean100: number; sd100: number;
  withinVariance: number; betweenVariance: number;
  bands: { id: string; weight: number; mean: number; variance: number; sd: number }[];
  bins: { from: number; to: number; probability: number }[];
  referenceMean100: number; referenceQuestionCount: number; comparison: 'easier' | 'harder' | 'similar'; difference: number; staleCount: number;
};
export type ExamForecast = {
  version?: string; status: 'forecast' | 'separate-populations' | 'incomplete' | 'unavailable';
  questionCount: number; maxScore: number; covered: number; missingCount: number;
  groups: ForecastGroup[]; assumptions: string; error?: string;
};
const escape = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const decimal = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
export const bandLabels: Record<string,string> = {top_0_10:'상위 0–10%', top_10_30:'상위 10–30%', top_30_70:'상위 30–70%', top_70_90:'상위 70–90%', top_90_100:'상위 90–100%'};
export function comparisonText(g: ForecastGroup) {
  return g.comparison === 'easier' ? '문제은행 기준보다 쉬운 구성' : g.comparison === 'harder' ? '문제은행 기준보다 어려운 구성' : '문제은행 기준과 비슷한 구성';
}
export function unavailableForecast(questions: ForecastSelection[], error = ''): ExamForecast {
  return {status:'unavailable', questionCount:questions.length, maxScore:questions.reduce((s,q)=>s+q.points,0), covered:0, missingCount:questions.length, groups:[], assumptions:'예측 자료가 없는 문항의 난이도는 임의로 추정하지 않습니다.', error};
}
/** Aggregate-only API. Question-level editorial predictions never enter public assets. */
export async function loadForecast(questions: ForecastSelection[], signal: AbortSignal): Promise<ExamForecast> {
  const response=await fetch('https://kr.fcde.app/api/daewanggorae/exams/forecast', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({questions}),signal});
  if(!response.ok) throw new Error(response.status === 404 || response.status === 503 ? '시험 분석 자료를 준비 중입니다.' : '시험 분석을 불러오지 못했습니다.');
  const result = await response.json() as ExamForecast;
  if(!['forecast','separate-populations','incomplete'].includes(result.status) || result.questionCount!==questions.length || result.maxScore!==questions.reduce((s,q)=>s+q.points,0) || !Array.isArray(result.groups) || result.groups.some(g=>![g.mean,g.sd,g.mean100,g.sd100,g.referenceMean100].every(Number.isFinite) || g.bins.length!==10 || Math.abs(g.bins.reduce((s,b)=>s+b.probability,0)-1)>1e-6)) throw new Error('시험 분석 자료 형식이 올바르지 않습니다.');
  return result;
}
/** Exact weighted Bernoulli-mixture histogram; no smoothing or invented candidate counts. */
export function distributionSVG(g: ForecastGroup) {
  const width=640, height=255, left=52, right=18, top=20, bottom=48, w=width-left-right, h=height-top-bottom;
  const max=Math.max(0.1,Math.min(1,Math.ceil(Math.max(...g.bins.map(b=>b.probability))*10-1e-12)/10));
  const x=(n:number)=>left+w*n/100, y=(n:number)=>top+h*(1-n/max);
  const ticks=Array.from({length:5},(_,i)=>max*i/4);
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(g.populationLabel)}의 예상 점수 분포. 100점 환산 평균 ${decimal(g.mean100)}점, 표준편차 ${decimal(g.sd100)}점." xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1">${ticks.map(n=>`<path d="M${left} ${y(n)}H${width-right}" opacity="${n ? '.13':'1'}"/>`).join('')}${g.bins.map(b=>`<rect x="${x(b.from)+2}" y="${y(b.probability)}" width="${w/10-4}" height="${h*b.probability/max}"/>`).join('')}<path d="M${x(g.mean100)} ${top}V${height-bottom}" stroke-width="1.7"/>${g.benchmark?`<path d="M${x(g.benchmark.mean100)} ${top}V${height-bottom}" stroke-width="1.5" stroke-dasharray="8 3 2 3"/>`:""}<path d="M${x(g.referenceMean100)} ${top}V${height-bottom}" stroke-dasharray="4 4"/></g><g fill="currentColor" font-size="16" font-family="inherit">${ticks.map(n=>`<text x="${left-9}" y="${y(n)+4}" text-anchor="end">${decimal(n*100)}%</text>`).join('')}${[0,20,40,60,80,100].map(n=>`<text x="${x(n)}" y="${height-bottom+21}" text-anchor="middle">${n}</text>`).join('')}<text x="${left+w/2}" y="${height-4}" text-anchor="middle">점수 (100점 환산)</text></g></svg>`;
}
export function forecastGroupMarkup(g: ForecastGroup) {
  const benchmark = g.benchmark;
  const comparison = benchmark ? `기출 평균보다 ${decimal(Math.abs((g.mean100-benchmark.mean100)*benchmark.maxScore/100))}점 ${g.mean100>=benchmark.mean100?'높게':'낮게'} 예상됩니다.${Math.abs(g.mean100-benchmark.mean100)<5?' 비슷한 난이도입니다.':g.mean100>benchmark.mean100?' 비교적 쉬운 구성입니다.':' 비교적 어려운 구성입니다.'}` : comparisonText(g);
  return `<div class="forecast-population">${escape(g.populationLabel.replace('MDEET 준비 수험생 · ',''))}</div><dl class="forecast-metrics"><div><dt>예상 평균</dt><dd>${decimal(g.mean)}<small>점</small></dd></div><div><dt>표준편차</dt><dd>${decimal(g.sd)}<small>점</small></dd></div><div><dt>100점 환산 평균</dt><dd>${decimal(g.mean100)}<small>점</small></dd></div></dl><div class="forecast-reference"><span>기출 평균${benchmark ? ` · ${escape(historicalLabel(benchmark.year))}` : ''}</span><strong>${benchmark ? `${decimal(benchmark.mean)}점${benchmark.sd!==undefined ? ` <small>표준편차 ${decimal(benchmark.sd)}점</small>` : ""}` : '기준 미등록'}</strong><span>문제은행 평균</span><strong>${decimal(g.referenceMean100*(benchmark?.maxScore || 100)/100)}점</strong></div><p class="forecast-scale">비교 기준: ${benchmark?.maxScore || 100}점 만점.</p>${distributionSVG(g)}<p class="forecast-legend"><span>━ 예상 평균</span>${benchmark?'<span>┅ 기출 평균</span>':''}<span>┄ 문제은행 평균</span></p><p class="forecast-comparison">${comparison}</p><table class="forecast-bands"><thead><tr><th>성적 구간</th><th>비중</th><th>예상 평균</th><th>표준편차</th></tr></thead><tbody>${g.bands.map(b=>`<tr><th>${bandLabels[b.id] || escape(b.id)}</th><td>${decimal(b.weight*100)}%</td><td>${decimal(b.mean)}점</td><td>${decimal(b.sd)}점</td></tr>`).join('')}</tbody></table>${benchmark?`<p class="forecast-footnote">기출 비교 자료: ${escape(benchmark.source)}</p>`:''}`;
}
export function forecastOverview(f: ExamForecast) {
  return `<p class="forecast-total">${f.questionCount}문항 <span>총 ${decimal(f.maxScore)}점</span></p>${f.status==='separate-populations'?'<p class="forecast-note">과목별 성적을 나누어 표시합니다.</p>':''}${f.status==='incomplete'||f.status==='unavailable'?`<p class="forecast-note">${escape(f.error || `${f.missingCount}문항의 난이도 자료를 확인할 수 없어 성적 예측을 표시하지 않습니다.`)}</p>`:''}`;
}
export const FORECAST_CSS = `
.forecast-report{color:#222;font-family:inherit}.forecast-report h2{margin:0 0 12px;font-size:19px;font-weight:700}.forecast-total{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:2px solid currentColor;border-bottom:1px solid #bbb;font-size:14px}.forecast-population{font-size:14px;font-weight:600;margin:20px 0 12px}.forecast-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:16px 0 20px}.forecast-metrics dt{font-size:12px;color:#555}.forecast-metrics dd{font-size:23px;margin:6px 0 0;font-variant-numeric:tabular-nums}.forecast-metrics small{font-size:12px;margin-left:3px}.forecast-reference{display:grid;grid-template-columns:1fr auto;gap:10px;font-size:13px;border-top:1px solid #bbb;padding-top:14px}.forecast-reference strong small{display:block;font-size:11px;color:#666;margin-top:4px}.forecast-reference strong{font-weight:500;font-variant-numeric:tabular-nums}.forecast-scale{font-size:11px;color:#777;text-align:right;margin:8px 0}.forecast-report svg{display:block;width:100%;height:auto;margin:16px 0 0;color:#222}.forecast-legend{display:flex;gap:16px;flex-wrap:wrap;justify-content:center;font-size:12px;margin:8px 0 16px}.forecast-note,.forecast-comparison{font-size:13px;line-height:1.7;color:#444;margin:12px 0}.forecast-bands{width:100%;border-collapse:collapse;font-size:14px;border-top:1px solid #333;border-bottom:1px solid #333;margin:20px 0}.forecast-bands th,.forecast-bands td{padding:13px 6px;border-bottom:1px solid #ddd;text-align:right;font-weight:400;white-space:nowrap}.forecast-bands th:first-child{text-align:left}.forecast-bands thead th{background:transparent;font-weight:600}.forecast-footnote{font-size:11px;line-height:1.7;color:#666;margin:16px 0 0}.forecast-assumptions{border-top:1px solid #ddd;padding-top:12px;margin-top:16px}.forecast-assumptions summary{font-size:12px;color:#666}.forecast-year{display:flex;gap:20px;align-items:center;padding-top:14px;font-size:13px}.forecast-year select{padding:8px 12px;border:1px solid #ddd;border-radius:8px;background:white;color:inherit;font:inherit}
`;
/** Keep benchmark inputs isolated by exam; never treat T scores as raw scores. */
export function forecastForPaper(f: ExamForecast | null, settings: PaperSettings): ExamForecast | null {
  if (!f) return null;
  const key = settings.course === 'mdeet' ? `mdeet-${settings.science || '1'}` : `medicine-${settings.medicalPurpose || 'comprehensive'}`;
  const b=settings.benchmarks?.[key] || (settings.course==='mdeet' ? historicalBenchmark(settings.science || '1') : undefined);
  const valid=b && (/\d{4}/.test(b.year) || b.year==='average') && b.mean.trim()!=='' && Number.isFinite(+b.mean) && Number.isFinite(+b.maxScore) && +b.maxScore>0 && +b.mean>=0 && +b.mean<=+b.maxScore && b.source.trim();
  const groups = settings.course === 'mdeet' ? f.groups.filter(g => g.populationId === `mdeet-natural-science-${settings.science || '1'}`) : f.groups;
  if(groups.length!==f.groups.length)return {...f,status:'incomplete',groups:[],missingCount:f.questionCount,error:'시험 과목과 문항 구성을 다시 확인해 주세요.'};
  return {...f,groups:groups.map(g=>({...g,benchmark:valid?{year:b.year,mean:+b.mean,maxScore:+b.maxScore,mean100:100*+b.mean/+b.maxScore,...(b.sd?.trim() && Number.isFinite(+b.sd) && +b.sd>=0 ? {sd:+b.sd,sd100:100*+b.sd/+b.maxScore}:{}),source:b.source.trim()}:undefined}))};
}
