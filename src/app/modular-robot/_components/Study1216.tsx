"use client";

import {HistoricalStatus} from "./HistoricalReview";
import {useEffect,useState} from "react";
import data from "../_data/v1216.json";
import {fasteningPhase} from "./Study1215";
import StudyView from "./StudyView";
import c from "./study.module.css";

const labels:Record<string,[string,string]>={
  f003_portal_nominal:["F003 모형 문 통과·안착·해제","F003 fixture crossing, set-down and release"],
  f003_crossing_r05:["운반 중 P2 R05 장애물 통과","P2 R05 crosses ahead of the carrier"],
  f003_cabin_depth:["운반대보다 짧은 승강기 내부","Cabin depth shorter than the carrier"],
  f003_door_closing:["운반대 앞에서 승강기 문 닫힘","Lift doors close ahead of carrier"],
  f003_terminal_offset:["웨빙 끝단 정렬 오차","Webbing terminal misaligned"],
  f003_missing_tool_contact:["H1 공구와 끝단 접촉 누락","H1 tool misses the terminal"],
  f003_pin_partial:["잠금핀 부분 삽입","Locking pin partially inserted"],
  f003_takeup_power:["조임 장치 전원 차단","Power loss at the take-up actuator"],
  h1_portal_out_and_back:["H1 단독 문턱 진입과 복귀","H1 solo crossing and return"],
  h1_door_closing:["H1 앞에서 승강기 문 닫힘","Lift doors close ahead of H1"],
  DELIVERED_TEST_FIXTURE:["시험대 통과 후 안착·해제 완료","Set-down and release complete on fixture"],
  CABIN_FIT_BLOCKED:["승강기 내부 길이 부족으로 진입 전 정지","Held at the entrance for insufficient cabin depth"],
  DOOR_CLOSING_BLOCKED:["문 닫힘 감지로 운반대 정지","Carrier held by closing-door interlock"],
  TERMINAL_ALIGNMENT:["웨빙 끝단 정렬 실패로 인양 차단","Hoist inhibited by a misaligned terminal"],
  PIN_PARTIAL:["핀 부분 삽입으로 인양 차단","Hoist inhibited by an incompletely inserted pin"],
  TAKEUP_POWER_LOSS:["조임 장치 전원 차단으로 인양 차단","Hoist inhibited after loss of take-up power"],
  H1_RETURNED:["H1 진입·복귀 완료","H1 completed crossing and return"],
  H1_CLOSING_BLOCKED:["문 닫힘 감지로 H1 정지","H1 held by closing-door interlock"],
  CONTACT:["금지 접촉이 기록되어 시험 중단","Trial aborted after prohibited contact"],
  H1_BOARD:["H1 승강기 문턱 진입","H1 crosses the lift threshold"],
  H1_WAIT_LANDING:["H1 승강장 대기","H1 waits on the landing"],
  H1_EXIT:["H1 승강기 하차","H1 exits the lift"],
  H1_CABIN_HOLD:["H1 승강기 내부 정차","H1 holds inside the lift"],
  WAIT_OBSTACLE:["장애물 감지 후 정지","Stopped for obstacle"],
  HOLD_DOOR_CLOSING:["문 닫힘 감지 후 정지","Stopped as doors close"],
  WAIT_POWER:["전원 차단 후 대기","Held after power cut"],
  TAKEUP_POWER_CUT:["조임 장치 전원 차단","Power cut at the take-up actuator"],
  HOLD_ON_FLOOR:["바닥 지지 상태 유지","Held with floor support"],
  TOOL_CONTACT:["끝단 접촉 확인 실패","Terminal contact check failed"],
  LOCK_STRAP_LEFT:["왼쪽 웨빙 · 잠금핀 체결 확인","Left webbing · check pin engagement"],
  LOCK_STRAP_RIGHT:["오른쪽 웨빙 · 잠금핀 체결 확인","Right webbing · check pin engagement"],
  RESUME_AFTER_OBSTACLE:["통로가 비면 운반 재개","Resume after obstacle clears"],
  CARRIER_BOARD:["침대 운반대가 승강기 문턱 통과","Bed carrier crosses the lift threshold"],
  CARRIER_EXIT:["침대 운반대가 승강기에서 하차","Bed carrier exits the lift"],
  CABIN_FIT_CHECK:["운반대와 승강기 내부 길이 비교","Compare carrier and cabin lengths"],
  HOLD_CABIN_FIT:["승강기 내부 길이 부족으로 정지","Held for insufficient cabin depth"],
};

const channels=[
  ["door_clear_m","현재 문 개방폭","Door opening",1000,"mm"],
  ["door_margin_m","문 통과 여유","Door clearance margin",1000,"mm"],
  ["obstacle_gap_m","장애물 간격","Obstacle gap",1000,"mm"],
  ["obstacle_t_s","장애물 원본 재생 위치","Obstacle source time",1,"s"],
  ["carrier_speed_mps","진행 방향 속도","Forward speed",1000,"mm/s"],
  ["h1_x_m","H1 전후 위치","H1 position along route",1000,"mm"],
  ["h1_z_m","H1 차체 기준점 높이","H1 chassis reference height",1000,"mm"],
  ["h1_wheel_support_N","H1 휠 지지력","H1 wheel support",1,"N"],
] as const;

const mm=(metres:number)=>`${(metres*1000).toFixed(1)} mm`;

export function crossingPhase(phase:string,en:boolean){
  return labels[phase]?.[+en]??fasteningPhase(phase,en);
}

export default function Study1216({en}:{en:boolean}){
  const [open,setOpen]=useState(false);
  const [selected,select]=useState(data.rows[0].id);
  const trial=data.rows.find(row=>row.id===selected)??data.rows[0];
  const t=(ko:string,eng:string)=>en?eng:ko;
  const label=(phase:string)=>crossingPhase(phase,en)??phase.replaceAll("_"," ");
  useEffect(()=>{
    const reveal=()=>{if(location.hash==="#crossing-1216")setOpen(true)};
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  return <section id="crossing-1216" className={c.study} style={{scrollMarginTop:100}}>
    <h2>v{data.version} · {t("체결과 승강기 통과","Fastening and lift crossing")}</h2>
    <p>{t("F003 침대는 뒤쪽이 열린 시험대에서 체결, 모형 문 통과, 안착과 해제를 연속으로 시험합니다. 승강기 내부 길이를 적용한 조건에서는 운반대를 문 앞에 정지시킵니다. H1의 바퀴로 문턱을 넘는 동작은 단독 시험에서 재생합니다.","The F003 bed trial covers fastening, passage through a model doorway, set-down and release on an open-back fixture. The cabin-depth condition holds the carrier before the doorway. H1 crosses a threshold on its wheels in separate trials.")}</p>
    <p>{data.site.label} · {t(data.site.measured?"현장 실측 치수 사용":"승강기 모형 치수 · 현장 실측 전",data.site.measured?"Uses site-measured dimensions":"Model dimensions · awaiting site measurements")}</p>
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t("승강기 통과 시험 재생","Play the lift crossing trial")}</summary>
      {open&&<>
        <div className={c.inputs}>
          <label>{t("시험 조건","Trial condition")} <select value={trial.id} onChange={e=>select(e.target.value)}>
            {data.rows.map(row=><option key={row.id} value={row.id}>{label(row.id)}</option>)}
          </select></label>
        </div>
        <div className={c.info}><HistoricalStatus compact group="v1216-fixture" id={trial.id} en={en}/><strong>{t("당시","Original")}: {label(trial.status)}</strong><span>{trial.passed?t("예상 결과 재현","Expected result reproduced"):t("예상 결과와 다름","Result differs from expectation")}</span></div>
        {trial.id==="f003_crossing_r05"&&<p>{t("장애물의 최대 외곽 크기를 상자로 표현하고, 원본 이동을 시험대 좌표에 배치했습니다.","A box represents the obstacle's maximum dimensions and follows the source motion in the fixture's coordinate system.")} <a href={data.obstacle.drive_url}>{data.obstacle.dataset} {data.obstacle.version} · {data.obstacle.clip}</a></p>}
        <StudyView key={trial.asset} asset={trial.asset} en={en} label={t("H1과 침대의 승강기 통과 시험","H1 and bed lift crossing trial")}
          duration={trial.duration} compact phaseLabel={label}
          checkpoints={trial.checkpoints.map(event=>({time:event.time,label:label(event.phase)}))}
          readout={(_,sample)=>{
            if(!sample?.transport||!sample.hardware)return null;
            const measurements=sample.transport;
            const [leftNut,rightNut,leftTongue,rightTongue,leftPin,rightPin]=sample.hardware;
            const fastenerMeasurements=[
              [t("끝단 삽입량","Terminal insertion"),mm(leftTongue),mm(rightTongue)],
              [t("핀 이동량","Locking pin travel"),mm(leftPin),mm(rightPin)],
              [t("조임 너트 이동량","Take-up nut travel"),mm(leftNut),mm(rightNut)],
              [t("웨빙 장력","Webbing tension"),`${sample.leftTension.toFixed(1)} N`,`${sample.rightTension.toFixed(1)} N`],
            ];
            return <div className={c.crossingRecords}>
              <table>
                <caption>{t("승강기 통과 기록","Crossing record")}</caption>
                <tbody>
                  <tr><th scope="row">{t("주행 허가","Travel permit")}</th><td>{measurements.permit===1?t("허가","Permitted"):t("대기","Held")}</td></tr>
                  {channels.map(([key,ko,eng,scale,unit])=>{
                    const value=measurements[key];
                    const available=Number.isFinite(value)&&!(key.startsWith("obstacle_")&&measurements.obstacle_t_s<0);
                    return <tr key={key}><th scope="row">{t(ko,eng)}</th><td>{available?`${(value*scale).toFixed(1)} ${unit}`:"—"}</td></tr>;
                  })}
                </tbody>
              </table>
              {trial.fastener&&<table>
                <caption>{t("체결 상태 기록","Fastener record")}</caption>
                <thead><tr><th scope="col">{t("측정 항목","Reading")}</th><th scope="col">{t("왼쪽","Left")}</th><th scope="col">{t("오른쪽","Right")}</th></tr></thead>
                <tbody>{fastenerMeasurements.map(([field,left,right])=><tr key={field}><th scope="row">{field}</th><td>{left}</td><td>{right}</td></tr>)}</tbody>
              </table>}
            </div>;
          }}/>
        <details><summary>{t("환경 모델 치수와 출처","Geometry dimensions and source")}</summary>
          <p>{t("문 폭 × 높이","Door width × height")} {mm(data.site.width_m)} × {mm(data.site.lintel_m)} · {t("승강기 내부 길이","Cabin depth")} {mm(data.site.depth_m)} · {t("H1 시험 문턱","H1 test sill")} {data.site.test_sill_mm} mm</p>
          <p>{data.site.source}</p>
        </details>
      </>}
    </details>
  </section>;
}
