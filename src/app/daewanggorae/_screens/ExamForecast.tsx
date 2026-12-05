import { FORECAST_CSS, forecastOverview, forecastGroupMarkup, type ExamForecast } from '../_lib/exam/forecast';
import x from './ExamBuilder.module.css';
export default function ExamForecastPanel({ forecast, loading, retry }: { forecast: ExamForecast | null; loading: boolean; retry: () => void }) {
  return <section className={x.forecast} aria-label="시험 구성과 예상 성적">
    <style>{FORECAST_CSS}</style>
    <div className="forecast-report">
      <h2>시험 구성과 예상 성적</h2>
      {loading ? <p className="forecast-note" role="status">문항별 예측 자료를 확인하고 있습니다.</p> : forecast ? <>
        <div dangerouslySetInnerHTML={{__html:forecastOverview(forecast)}} />
        {(forecast.status==='forecast' || forecast.status==='separate-populations') && forecast.groups.map(g=><section key={g.populationId} dangerouslySetInnerHTML={{__html:forecastGroupMarkup(g)}} />)}
        {forecast.status==='unavailable' && <button type="button" className={x.textButton} onClick={retry}>분석 다시 확인</button>}
        <details className="forecast-assumptions"><summary>예측 기준과 한계</summary><p>실제 응시 결과가 없는 잠정 예측입니다. 실제 평균·표준편차나 점수의 신뢰구간이 아닙니다. {forecast.assumptions}</p><p>막대는 10점 구간별 예상 응시자 비율입니다. 성적 구간 또는 능력 분포를 반영했으며 점수 구간의 확률을 임의로 평활화하지 않았습니다.</p></details>
      </> : <p className="forecast-note">문항을 선택하면 총배점과 예상 성적을 확인할 수 있습니다.</p>}
    </div>
  </section>;
}
