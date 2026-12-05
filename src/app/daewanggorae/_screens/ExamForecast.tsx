"use client";
import { useId, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import styles from "./ExamForecast.module.css";
import { historicalBenchmark, historicalYears, historicalLabel } from "../_lib/exam/benchmarks";
import { decimal, FORECAST_CSS, forecastOverview, forecastGroupMarkup, type ExamForecast } from '../_lib/exam/forecast';
import type { PaperSettings } from "../_lib/exam/paper";
import x from './ExamBuilder.module.css';
export default function ExamForecastPanel({ forecast, loading, retry, settings, onSettings }: { forecast: ExamForecast | null; loading: boolean; retry: () => void; settings: PaperSettings; onSettings: (settings: PaperSettings) => void }) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const reduceMotion = useReducedMotion();
  const group = forecast?.status === "forecast" && forecast.groups.length === 1 ? forecast.groups[0] : undefined;
  const key=settings.course==='mdeet'?`mdeet-${settings.science || '1'}`:`medicine-${settings.medicalPurpose || 'comprehensive'}`;
  const benchmark=settings.benchmarks?.[key] || historicalBenchmark(settings.science || '1');
  const chooseYear=(year: string)=>onSettings({...settings,benchmarks:{...settings.benchmarks,[key]:historicalBenchmark(settings.science || '1',year)}});
  return <section className={styles.panel} data-expanded={expanded} aria-label="시험 분석">
    <div className={styles.header}>
      <h2>시험 분석</h2>
      <button type="button" className={styles.expand} aria-expanded={expanded} aria-controls={detailId} onClick={() => setExpanded(v => !v)}>
        {expanded ? <Minimize2 size={16} strokeWidth={1.5} aria-hidden /> : <Maximize2 size={16} strokeWidth={1.5} aria-hidden />}
        <span>{expanded ? "접기" : "확대"}</span>
      </button>
    </div>
    {!expanded && <div className={styles.summary}>
      {forecast && <dl className={styles.metrics}>
        <div><dt>문항</dt><dd>{forecast.questionCount}<small>문항</small></dd></div>
        <div><dt>총배점</dt><dd>{decimal(forecast.maxScore)}<small>점</small></dd></div>
        {group && <>
          <div><dt>예상 평균</dt><dd>{decimal(group.mean)}<small>점</small></dd></div>
          <div><dt>표준편차</dt><dd>{decimal(group.sd)}<small>점</small></dd></div>
        </>}
      </dl>}
      {loading ? <p className={styles.note} role="status">예상 성적을 계산하고 있습니다.</p>
        : group ? <p className={styles.note}>{group.benchmark ? `기출 기준 평균 ${decimal(group.benchmark.mean100)}점 · 100점 환산` : group.comparison === "easier" ? "문제은행 기준보다 쉬운 구성" : group.comparison === "harder" ? "문제은행 기준보다 어려운 구성" : "문제은행 기준과 비슷한 구성"}</p>
        : <p className={styles.note}>{forecast ? "예상 성적을 아직 확인할 수 없습니다." : "문항을 선택하면 예상 성적을 확인할 수 있습니다."}</p>}
      {!loading && forecast?.status === "unavailable" && <button type="button" className={x.textButton} onClick={retry}>다시 확인</button>}
    </div>}
    <AnimatePresence initial={false}>{expanded && <motion.div id={detailId} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .35, ease: [.22, .68, 0, 1] }} style={{ overflow: "hidden" }}>
    <style>{FORECAST_CSS}</style>
    <div className="forecast-report">
      {loading ? <p className="forecast-note" role="status">성적 분포를 계산하고 있습니다.</p> : forecast ? <>
        <div dangerouslySetInnerHTML={{__html:forecastOverview(forecast)}} />
        {(forecast.status==='forecast' || forecast.status==='separate-populations') && forecast.groups.map(g=><section key={g.populationId} dangerouslySetInnerHTML={{__html:forecastGroupMarkup(g)}} />)}
        {forecast.status==='unavailable' && <button type="button" className={x.textButton} onClick={retry}>분석 다시 확인</button>}
        <p className="forecast-footnote">문항 난이도로 예상한 결과이며, 실제 성적과 차이가 있을 수 있습니다.</p>
        {settings.course==='mdeet' && <details className="forecast-assumptions"><summary>기출 비교 연도</summary><label className="forecast-year"><span>비교 기준</span><select value={benchmark.year} onChange={e=>chooseYear(e.target.value)}>{historicalYears.map(year=><option key={year} value={year}>{historicalLabel(year)}</option>)}</select></label><p className="forecast-footnote">5개년 값은 2023–2027학년도 평균입니다.</p></details>}
      </> : <p className="forecast-note">문항을 선택하면 총배점과 예상 성적을 확인할 수 있습니다.</p>}
    </div>
    </motion.div>}</AnimatePresence>
  </section>;
}
