"use client";

import {HistoricalStatus} from "./HistoricalReview";
import {useEffect,useState} from "react";
import data from "../_data/v1217.json";
import {crossingPhase} from "./Study1216";
import StudyView from "./StudyView";
import c from "./study.module.css";

type CabinCase={
  id:string;status:string;passed:boolean;asset:string;duration:number;
  checkpoints:{time:number;phase:string}[];
  metrics:{
    longitudinal_envelope_m:number|null;cabin_depth_m:number;
    cabin_clearance:{front_m:number;back_m:number}|null;closed_width_m:number|null;
  };
};
type CabinDataset={
  version:string;
  site:{label:string;source:string;measured:boolean;width_m:number;lintel_m:number;test_sill_mm:number};
  obstacle:{dataset:string;version:string;clip:string;drive_url:string};
  rows:CabinCase[];
};

const labels:Record<string,[string,string]>={
  f003_compact_cabin_cycle:["짧아진 크래들로 동일 층 탑승·하차","Shorter cradle enters and exits on the same floor"],
  f003_occupied_door_request:["문턱 점유 중 닫힘 요청","Close request while the threshold is occupied"],
  f003_compact_r05:["P2 R05 보행자 횡단","P2 R05 pedestrian crossing"],
  f003_short_cabin:["객실 깊이 부족","Insufficient cabin depth"],
  f003_approach_early_close:["접근 중 문 닫힘","Doors close during approach"],
  f003_compact_partial_pin:["잠금핀 부분 삽입","Locking pin partially inserted"],
  f003_compact_takeup_power:["조임 장치 전원 차단","Power loss at the take-up actuator"],
  COMPACT_CYCLE_COMPLETE:["탑승·문 닫힘·하차·안착 완료","Boarded, closed doors, exited and set down"],
  OCCUPANCY_HOLD_THEN_COMPLETE:["문턱 점유 중 닫힘 억제 후 운반 완료","Door held open while occupied, then cycle complete"],
  R05_HOLD_THEN_COMPLETE:["보행자 통과 대기 후 운반 완료","Waited for pedestrian clearance, then cycle complete"],
  APPROACH_CLOSING_BLOCKED:["문 닫힘 감지 후 문턱 앞 정지","Held before the threshold after detecting closing doors"],
  HOLD_OCCUPIED_THRESHOLD:["문턱 점유 · 닫힘 요청 대기","Threshold occupied · close request held"],
  RESUME_AFTER_THRESHOLD_HOLD:["문 열림을 유지하고 탑승 재개","Boarding resumes with doors held open"],
  BOARD_LIFT:["크래들 객실 탑승","Cradle boards the cabin"],
  CLOSE_LIFT_DOORS:["크래들 탑승 후 문 닫기","Close doors after boarding"],
  CABIN_DOORS_CLOSED:["객실 안 정차 · 문 닫힘","Inside cabin at rest · doors closed"],
  EXIT_LIFT:["같은 승강장으로 후진 하차","Reverse out to the same landing"],
};

const channels=[
  ["door_clear_m","현재 문 개방폭","Door opening",1000,"mm"],
  ["door_margin_m","문 통과 최소 여유","Door clearance margin",1000,"mm"],
  ["cabin_front_margin_m","객실 문쪽 경계 여유","Cabin clearance at doorway",1000,"mm"],
  ["cabin_back_margin_m","객실 안쪽 벽 여유","Cabin clearance at back wall",1000,"mm"],
  ["carrier_speed_mps","운반 속도","Carrier speed",1000,"mm/s"],
  ["wheel_support_N","크래들 바퀴 지지력","Cradle wheel support",1,"N"],
  ["h1_wheel_support_N","H1 바퀴 지지력","H1 wheel support",1,"N"],
  ["bed_floor_N","바닥이 받는 침대 하중","Bed load on floor",1,"N"],
  ["obstacle_gap_m","장애물 간격","Obstacle gap",1000,"mm"],
] as const;

const mm=(metres:number|null)=>metres===null?"—":`${(metres*1000).toFixed(1)} mm`;

export default function Study1217({en}:{en:boolean}){
  const release:CabinDataset=data;
  const [open,setOpen]=useState(false);
  const [selected,select]=useState(release.rows[0].id);
  const trial=release.rows.find(row=>row.id===selected)??release.rows[0];
  const t=(ko:string,english:string)=>en?english:ko;
  const label=(phase:string)=>labels[phase]?.[+en]??crossingPhase(phase,en)??phase.replaceAll("_"," ");
  useEffect(()=>{
    const reveal=()=>{if(location.hash==="#cabin-1217")setOpen(true)};
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  const {longitudinal_envelope_m:envelope,cabin_depth_m:depth,cabin_clearance:clearance,closed_width_m:closedWidth}=trial.metrics;
  return <section id="cabin-1217" className={c.study} style={{scrollMarginTop:100}}>
    <h2>v{data.version} · {t("짧아진 크래들의 승강기 탑승·하차","Lift entry and exit with shorter cradles")}</h2>
    <p>{t("F003 침대와 같은 크래들을 한 MuJoCo 시간축에서 체결하고 기립시켜, 지면을 따라 객실에 들어가 문을 닫습니다. 문을 다시 열고 같은 층으로 후진 하차해 침대를 놓고 웨빙을 풉니다. H1은 승강장에 대기합니다.","One MuJoCo run follows the same F003 bed and cradles from fastening and lifting through ground travel into the cabin, door closure, reverse exit on the same floor, set-down and release. H1 waits on the landing.")}</p>
    <p>{data.site.label} · {t(data.site.measured?"현장 실측 치수 사용":"승강기 모형 치수 · 현장 실측 전",data.site.measured?"Uses site-measured dimensions":"Model dimensions · awaiting site measurements")} · {t("정렬을 구속한 직선 주행 시험","Straight travel with lateral and rotational constraints")}</p>
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t("승강기 탑승·하차 시험 재생","Play the lift entry and exit trial")}</summary>
      {open&&<>
        <div className={c.inputs}><label>{t("시험 조건","Trial condition")} <select value={trial.id} onChange={e=>select(e.target.value)}>
          {data.rows.map(row=><option key={row.id} value={row.id}>{label(row.id)}</option>)}
        </select></label></div>
        <div className={c.info}><HistoricalStatus compact group="v1217-fixture" id={trial.id} en={en}/><strong>{t("당시","Original")}: {label(trial.status)}</strong><span>{trial.passed?t("예상 결과 재현","Expected result reproduced"):t("예상 결과와 다름","Result differs from expectation")}</span></div>
        <div className={c.info}>
          <span>{t("객실 깊이","Cabin depth")} {mm(depth)}</span>
          {envelope!==null&&<span>{t("기립한 조립체 길이","Upright assembly length")} {mm(envelope)}</span>}
          {clearance&&<span>{t("객실 정차 여유 · 문쪽 / 안쪽","Cabin parking clearance · doorway / back")} {mm(clearance.front_m)} / {mm(clearance.back_m)}</span>}
          {closedWidth!==null&&<span>{t("문이 닫힌 뒤 개방폭","Opening after door closure")} {mm(closedWidth)}</span>}
        </div>
        {trial.id==="f003_compact_r05"&&<p>{t("원본 보행자 동작의 외곽을 시험장 좌표에 배치했습니다.","The source pedestrian motion envelope is placed in the test coordinates.")} <a href={data.obstacle.drive_url}>{data.obstacle.dataset} {data.obstacle.version} · {data.obstacle.clip}</a></p>}
        <StudyView key={trial.asset} asset={trial.asset} en={en} label={t("크래들의 승강기 탑승·문 닫힘·하차 시험","Cradle boarding, door closure and exit trial")}
          duration={trial.duration} compact phaseLabel={label}
          checkpoints={trial.checkpoints.map(event=>({time:event.time,label:label(event.phase)}))}
          readout={(_,sample)=>{
            const measurements=sample?.transport;
            if(!measurements)return null;
            return <div className={c.crossingRecords}>
              <table>
                <caption>{t("문턱과 문 상태","Threshold and door status")}</caption>
                <tbody>
                  <tr><th scope="row">{t("문턱 점유","Threshold occupancy")}</th><td>{measurements.threshold_occupied===1?t("점유 중","Occupied"):t("비어 있음","Clear")}</td></tr>
                  <tr><th scope="row">{t("닫힘 요청","Close request")}</th><td>{measurements.close_request===1?t("요청 있음","Requested"):t("요청 없음","None")}</td></tr>
                  <tr><th scope="row">{t("주행 허가","Travel permit")}</th><td>{measurements.permit===1?t("허가","Permitted"):t("대기","Held")}</td></tr>
                  <tr><th scope="row">{t("좌우 웨빙 장력","Left / right webbing tension")}</th><td>{sample.leftTension.toFixed(1)} / {sample.rightTension.toFixed(1)} N</td></tr>
                </tbody>
              </table>
              <table>
                <caption>{t("운반과 하중 기록","Transport and load readings")}</caption>
                <tbody>{channels.map(([key,ko,english,scale,unit])=>{
                  const value=measurements[key];
                  if(key==="obstacle_gap_m"&&measurements.obstacle_t_s<0)return null;
                  return <tr key={key}><th scope="row">{t(ko,english)}</th><td>{Number.isFinite(value)?`${(value*scale).toFixed(1)} ${unit}`:"—"}</td></tr>;
                })}</tbody>
              </table>
            </div>;
          }}/>
        <details><summary>{t("환경 모델 치수와 출처","Geometry dimensions and source")}</summary>
          <p>{t("문 폭 × 높이","Door width × height")} {mm(data.site.width_m)} × {mm(data.site.lintel_m)} · {t("시험 문턱","Test sill")} {data.site.test_sill_mm} mm</p>
          <p>{data.site.source}</p>
        </details>
      </>}
    </details>
  </section>;
}
