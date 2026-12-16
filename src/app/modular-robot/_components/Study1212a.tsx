"use client";

import {useState} from "react";
import data from "../_data/v1212a.json";
import StudyView from "./StudyView";
import c from "./study.module.css";

const caseNames:Record<string,[string,string]>={
  closed:["닫힌 문 앞 대기","Wait at closed doors"],
  ajar:["부분 개방 앞 대기","Wait at partially open doors"],
  opens_after_wait:["개방 확인 후 통과","Cross after opening"],
  closing_request:["문 닫힘 요청과 통과","Door-close request during crossing"],
  jamb_offset:["문틀 쪽으로 치우친 접근","Off-center approach to the jamb"],
  bed_blocks_lane:["침대가 진로를 막는 경우","Bed blocks the lane"],
  bed_beside_lane:["침대 옆 통과","Cross beside the bed"],
  moving_bed_blocks:["이동하는 침대 앞 대기","Wait for a moving bed"],
  moving_bed_clears:["침대가 비킨 뒤 통과","Cross after the bed clears"],
  eunma_profile:["은마 승강기 치수","Eunma lift dimensions"],
  towerpalace_profile:["타워팰리스 승강기 치수","Tower Palace lift dimensions"],
  egress:["승강기에서 나오기","Exit the lift"],
  door_contact_probe:["닫힌 문 물리 접촉 시험","Forced contact with closed doors"],
  bed_contact_probe:["침대 물리 접촉 시험","Forced contact with the bed"],
  assembled_lift:["조립·결속 후 인양","Lift after assembly and lashing"],
  key_misaligned:["연결부 정렬 불량","Crossmember misalignment"],
  pin_missing:["고정핀 미삽입","Missing locking pin"],
  buckle_misaligned:["버클 정렬 불량","Buckle misalignment"],
  buckle_unlatched:["버클 잠금 누락","Unlatched buckle"],
  belt_slack:["한쪽 스트랩 장력 부족","One untensioned strap"],
  belt_through_mattress:["스트랩이 매트리스를 가로지르는 경로","Invalid strap path through mattress"],
  belt_lost_during_lift:["인양 중 장력 상실","Loss of tension during lifting"],
};
const outcomes:Record<string,[string,string]>={
  crossed:["무접촉 통과","Crossed without contact"],
  blocked_door:["문 앞 대기","Held before the door"],
  blocked_obstacle:["간섭 앞 대기","Held before the obstruction"],
  contact_retained:["접촉으로 이동 차단","Contact prevented passage"],
  lifted:["인양 완료","Lifted"],
  blocked_key:["연결부에서 중단","Stopped at the crossmember"],
  blocked_pin:["고정핀 확인에서 중단","Stopped at the pin check"],
  blocked_buckle:["버클 삽입에서 중단","Stopped at buckle insertion"],
  blocked_latch:["버클 잠금에서 중단","Stopped at the latch check"],
  blocked_tension:["장력 확인에서 중단","Stopped at the tension check"],
  blocked_route:["스트랩 경로 검사에서 중단","Stopped at the strap path check"],
  lift_aborted:["인양 중단 후 바닥 복귀","Lift aborted and returned to floor"],
};

export default function Study1212a({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [id,select]=useState("assembled_lift");
  const row=data.rows.find(r=>r.id===id)??data.rows[0];
  const label=caseNames[row.id][+en];
  return <div className={c.study}>
    <h2>v{data.version} · {t("H1 간섭과 침대 인양 전 결속","H1 clearance and pre-lift bed rigging")}</h2>
    <p>{t(
      "문짝과 침대의 접촉, 연결부 삽입과 핀 고정, 버클 잠금과 스트랩 장력을 계산한 MuJoCo 기록입니다. 버클과 핀은 시험대 구동기가 작동시키고, 스트랩은 가이드를 통과시킨 상태에서 시작합니다.",
      "MuJoCo records door and bed contact, crossmember insertion, locking pins, buckles and strap tension. Fixture actuators operate the buckles and pins. The straps start threaded through their guides."
    )}</p>
    <label>{t("시험","Trial")} <select value={id} onChange={e=>select(e.target.value)}>
      <optgroup label={t("승강기 문·침대 간섭","Lift door and bed clearance")}>
        {data.rows.filter(r=>r.suite==="doors").map(r=><option key={r.id} value={r.id}>{caseNames[r.id][+en]}</option>)}
      </optgroup>
      <optgroup label={t("인양 전 조립·결속","Pre-lift assembly and lashing")}>
        {data.rows.filter(r=>r.suite==="rigging").map(r=><option key={r.id} value={r.id}>{caseNames[r.id][+en]}</option>)}
      </optgroup>
    </select></label>
    <div className={c.info} aria-live="polite">
      <strong>{outcomes[row.outcome][+en]}</strong>
      {"actual_lift_mm" in row&&typeof row.actual_lift_mm==="number"&&<span>{t("최대 상승","Peak lift")} {row.actual_lift_mm.toFixed(1)} mm</span>}
      {"preload_n" in row&&row.preload_n?.some(v=>v>0)&&<span>{t("인양 전 스트랩 장력","Pre-lift strap tension")} {row.preload_n.map(v=>v.toFixed(0)).join(" / ")} N</span>}
      {"lift_cut_delay_ms" in row&&typeof row.lift_cut_delay_ms==="number"&&<span>{t("장력 상실 후 상승 차단","Time to inhibit lifting")} {row.lift_cut_delay_ms} ms</span>}
      {"peak_contact_n" in row&&row.outcome==="contact_retained"&&<span>{t("접촉력","Contact force")} {row.peak_contact_n?.toFixed(0)} N</span>}
      {"close_deferred" in row&&row.close_deferred&&<span>{t("H1 통과 후 문 닫힘","Doors closed after H1 cleared")}</span>}
    </div>
    <StudyView key={row.asset} asset={row.asset} en={en} label={label} duration={row.duration_s}/>
  </div>;
}
