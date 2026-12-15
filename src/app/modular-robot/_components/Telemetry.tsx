"use client";

import {useEffect,useState} from "react";
import {monitor} from "../_data/telemetry";
import s from "./live.module.css";

type Series=ReturnType<typeof monitor>;
export default function Telemetry({en,asset,time,paused=false,scout=false,compact=false}:{
  en:boolean;asset:string;time:number;paused?:boolean;scout?:boolean;compact?:boolean;
}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [series,set]=useState<Series>(),[failed,fail]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    const ctrl=new AbortController();
    const path="/modular-robot/study-v126.js?v=129-sight";
    import(/* webpackIgnore: true */ path).then(m=>m.telemetry(asset,ctrl.signal)).then(buffer=>{
      if(!ctrl.signal.aborted)set(monitor(buffer));
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[asset,attempt]);
  if(!series)return failed?<button className={s.plain} onClick={()=>{fail(false);retry(n=>n+1)}}>{t("오차 자료 다시 불러오기","Reload telemetry")}</button>:
    <span>{t("오차 기록 불러오는 중","Loading telemetry")}</span>;
  const r=series.sample(time);
  const mm=(v:number)=>Number.isFinite(v)?v.toFixed(2)+" mm":"—";
  const x=300*r.time/series.duration;
  return <section className={s.meter} data-inline={compact} aria-label={t("주행 오차","Drive errors")}>
    <div className={s.heading}><strong>{t("주행 오차","Drive errors")}</strong>
      <span>{t("기록 시각","Sample")} {r.time.toFixed(2)} s</span></div>
    <dl>
      <div><dt>{scout?t("기준 경로와 거리","Reference offset"):t("경로 이탈","Path deviation")}</dt><dd>{mm(r.path)}</dd></div>
      <div><dt>{t("위치 추정 오차","Position error")}</dt><dd>{mm(r.loc)}</dd></div>
      <div><dt>{t("누적 경로 RMS","Path RMS")}</dt><dd>{mm(r.rms)}</dd></div>
      <div><dt>{t("주행 속도","Speed")}</dt><dd>{(paused?0:r.speed).toFixed(2)} m/s</dd></div>
    </dl>
    {series.points&&series.n>1&&<div className={s.plot}>
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label={t("시간별 경로 이탈과 현재 시점","Path deviation over time with playhead")}>
        <path d="M0 55H300 M0 30H300 M0 5H300" stroke="#e7e8e7" strokeWidth=".8"/>
        <polyline points={series.points} fill="none" stroke="#62696b" strokeWidth="1.3" vectorEffect="non-scaling-stroke"/>
        <line x1={x} x2={x} y1={1} y2={59} stroke="#151718" vectorEffect="non-scaling-stroke"/>
        <circle cx={x} cy={55-50*r.path/series.ceiling} r={2.8} fill="#161818"/>
      </svg>
      <div><span>{t("누적 최대","Peak to date")} {mm(r.peak)}</span><span>{series.duration.toFixed(2)} s</span></div>
    </div>}
    <details><summary>{t("오차 계산 기준","Error definitions")}</summary>
      {scout?t("모의 주행 위치에서 기준 경로의 가장 가까운 점까지 잰 거리입니다. 위치 추정 오차는 H1의 추정 좌표와 모의 좌표 사이 거리입니다.","Distance to the nearest point of the reference path. Position error compares the H1 estimate to its simulated position."):
      t("운반 레일 두 개 중 목표 직선 구간에서 더 멀리 벗어난 값을 10 ms마다 기록했습니다. 위치 추정 오차는 추정 좌표와 모의 좌표 사이 거리입니다.","Each 10 ms sample uses the greater of the two rail distances from the reference segment. Position error compares the estimate with the simulated position.")}
      {" "}{t("RMS는 현재 시점까지의 제곱평균제곱근입니다. 기준 경로나 추정값이 없으면 —로 표시합니다.","RMS uses all samples up to this point. A dash means the reference or estimate was unavailable.")}
    </details>
  </section>;
}
