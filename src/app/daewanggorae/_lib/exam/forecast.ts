export type ForecastSelection = { id: string; revision: string; fingerprint: string; points: number };
export type ForecastGroup = {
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
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(g.populationLabel)}의 예상 점수 분포. 100점 환산 평균 ${decimal(g.mean100)}점, 표준편차 ${decimal(g.sd100)}점." xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1">${ticks.map(n=>`<path d="M${left} ${y(n)}H${width-right}" opacity="${n ? '.13':'1'}"/>`).join('')}${g.bins.map(b=>`<rect x="${x(b.from)+2}" y="${y(b.probability)}" width="${w/10-4}" height="${h*b.probability/max}"/>`).join('')}<path d="M${x(g.mean100)} ${top}V${height-bottom}" stroke-width="1.7"/><path d="M${x(g.referenceMean100)} ${top}V${height-bottom}" stroke-dasharray="4 4"/></g><g fill="currentColor" font-size="12" font-family="inherit">${ticks.map(n=>`<text x="${left-9}" y="${y(n)+4}" text-anchor="end">${decimal(n*100)}%</text>`).join('')}${[0,20,40,60,80,100].map(n=>`<text x="${x(n)}" y="${height-bottom+21}" text-anchor="middle">${n}</text>`).join('')}<text x="${left+w/2}" y="${height-4}" text-anchor="middle">점수 (100점 환산)</text></g></svg>`;
}
export function forecastGroupMarkup(g: ForecastGroup) {
  return `<div class="forecast-population">${escape(g.populationLabel)} · ${g.questionCount}문항 · ${decimal(g.maxScore)}점 만점</div><dl class="forecast-metrics"><div><dt>예상 평균</dt><dd>${decimal(g.mean)}<small>점</small></dd></div><div><dt>예상 표준편차</dt><dd>${decimal(g.sd)}<small>점</small></dd></div><div><dt>100점 환산</dt><dd>${decimal(g.mean100)}<small>점</small><span class="forecast-normalized-sd">표준편차 ${decimal(g.sd100)}점</span></dd></div></dl>${distributionSVG(g)}<p class="forecast-legend"><span>━ 예상 평균</span><span>┄ 문제은행 기준 평균</span></p><h3>${comparisonText(g)}</h3><p class="forecast-comparison">기준 평균 ${decimal(g.referenceMean100)}점과 ${decimal(Math.abs(g.difference))}점 차이 (100점 환산). 동일 집단의 출제 가능한 ${g.referenceQuestionCount}문항을 동일 비중으로 비교했습니다. ±5점 이내는 비슷한 구성으로 표시합니다. 실제 일반 시험의 실측 평균과 비교한 결과는 아닙니다.</p><table class="forecast-bands"><thead><tr><th>성적 구간</th><th>모집단 비중</th><th>예상 평균</th><th>구간 내 표준편차</th></tr></thead><tbody>${g.bands.map(b=>`<tr><th>${bandLabels[b.id] || escape(b.id)}</th><td>${decimal(b.weight*100)}%</td><td>${decimal(b.mean)}점</td><td>${decimal(b.sd)}점</td></tr>`).join('')}</tbody></table>${g.staleCount ? `<p class="forecast-note">${g.staleCount}문항에는 내용 개정 전 예측이 일부 반영되어 있어 최신 응시자료로 보정이 필요합니다.</p>`:''}`;
}
export function forecastOverview(f: ExamForecast) {
  return `<p class="forecast-note">실제 응시 통계가 아닌 문항별 예측에 따른 분석입니다.</p><p class="forecast-total">${f.questionCount}문항 <span>총배점 ${decimal(f.maxScore)}점</span></p><p class="forecast-note">MDEET는 문항별 3·4·5점 배점을 반영합니다. 의학 문항은 별도 배점이 없으면 학습지 기준 1점입니다.</p>${f.status==='separate-populations'?'<p class="forecast-note">기준 응시 집단이 달라 전체 평균과 분포를 합치지 않았습니다. 아래는 집단별 분석입니다.</p>':''}${f.status==='incomplete'||f.status==='unavailable'?`<p class="forecast-note">${escape(f.error || `선택한 문항 중 ${f.missingCount}문항에 현재 버전과 일치하는 난이도 자료가 없어 전체 평균·표준편차·성적분포를 계산하지 않았습니다.`)}</p>`:''}`;
}
export const FORECAST_CSS = `
.forecast-report{color:#222;font-family:inherit}.forecast-report h2{margin:0 0 16px;font-size:21px;font-weight:700}.forecast-report h3{font-size:15px;margin:18px 0 8px}.forecast-total{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid currentColor;border-bottom:1px solid #ccc;font-size:15px}.forecast-population{font-size:13px;margin:22px 0 12px}.forecast-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:20px 0}.forecast-metrics dt{font-size:12px;color:#555}.forecast-metrics dd{font-size:25px;margin:6px 0 0;font-variant-numeric:tabular-nums}.forecast-normalized-sd{display:block;font-size:11px;line-height:1.7;margin-top:4px;color:#555}.forecast-metrics small{font-size:12px;margin-left:3px}.forecast-report svg{display:block;width:100%;height:auto;margin:20px 0 0;color:#222}.forecast-legend{display:flex;gap:20px;justify-content:center;font-size:12px;margin:8px 0 20px}.forecast-note,.forecast-comparison{font-size:12px;line-height:1.8;color:#555;margin:12px 0}.forecast-bands{width:100%;border-collapse:collapse;font-size:12px;border-top:1px solid #333;border-bottom:1px solid #333;margin:18px 0}.forecast-bands th,.forecast-bands td{padding:9px 5px;border-bottom:1px solid #ddd;text-align:right;font-weight:400}.forecast-bands th:first-child{text-align:left}.forecast-bands thead th{background:transparent}.forecast-assumptions{border-top:1px solid #ccc;padding-top:12px;margin-top:20px}.forecast-assumptions p{font-size:11px;line-height:1.8;color:#555}.forecast-mean-warning{font-size:13px;line-height:1.8}
`;
