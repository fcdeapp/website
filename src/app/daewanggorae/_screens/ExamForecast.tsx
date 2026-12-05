import { historicalBenchmark, historicalYears, historicalLabel } from "../_lib/exam/benchmarks";
import { FORECAST_CSS, forecastOverview, forecastGroupMarkup, type ExamForecast } from '../_lib/exam/forecast';
import type { PaperSettings } from "../_lib/exam/paper";
import x from './ExamBuilder.module.css';
export default function ExamForecastPanel({ forecast, loading, retry, settings, onSettings }: { forecast: ExamForecast | null; loading: boolean; retry: () => void; settings: PaperSettings; onSettings: (settings: PaperSettings) => void }) {
  const key=settings.course==='mdeet'?`mdeet-${settings.science || '1'}`:`medicine-${settings.medicalPurpose || 'comprehensive'}`;
  const benchmark=settings.benchmarks?.[key] || historicalBenchmark(settings.science || '1');
  const chooseYear=(year: string)=>onSettings({...settings,benchmarks:{...settings.benchmarks,[key]:historicalBenchmark(settings.science || '1',year)}});
  return <section className={x.forecast} aria-label="시험 분석">
    <style>{FORECAST_CSS}</style>
    <div className="forecast-report">
      <h2>시험 분석</h2>
      {loading ? <p className="forecast-note" role="status">성적 분포를 계산하고 있습니다.</p> : forecast ? <>
        <div dangerouslySetInnerHTML={{__html:forecastOverview(forecast)}} />
        {(forecast.status==='forecast' || forecast.status==='separate-populations') && forecast.groups.map(g=><section key={g.populationId} dangerouslySetInnerHTML={{__html:forecastGroupMarkup(g)}} />)}
        {forecast.status==='unavailable' && <button type="button" className={x.textButton} onClick={retry}>분석 다시 확인</button>}
        <p className="forecast-footnote">문항 난이도로 예상한 결과이며, 실제 성적과 차이가 있을 수 있습니다.</p>
        {settings.course==='mdeet' && <details className="forecast-assumptions"><summary>기출 비교 연도</summary><label className="forecast-year"><span>비교 기준</span><select value={benchmark.year} onChange={e=>chooseYear(e.target.value)}>{historicalYears.map(year=><option key={year} value={year}>{historicalLabel(year)}</option>)}</select></label><p className="forecast-footnote">5개년 값은 2023–2027학년도 평균입니다.</p></details>}
      </> : <p className="forecast-note">문항을 선택하면 총배점과 예상 성적을 확인할 수 있습니다.</p>}
    </div>
  </section>;
}
