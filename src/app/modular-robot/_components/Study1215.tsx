"use client";

import {HistoricalStatus} from "./HistoricalReview";
import {useEffect,useState} from "react";
import data from "../_data/v1215.json";
import StudyView from "./StudyView";
import c from "./study.module.css";

const labels:Record<string,[string,string]>={
  f003_pinned_fixture:["정상 체결·운반·해제","Fasten, transport and release"],
  f003_unseated_pin:["잠금핀 미체결","Locking pin disengaged"],
  f003_wrong_route:["웨빙 경로 간섭","Webbing path obstruction"],
  f003_stalled_screw:["조임 나사 정지","Take-up screw stalled"],
  DELIVERED_FIXTURE:["안착 및 체결 해제 완료","Set-down and release complete"],
  LOCK_SLIP:["잠금핀 확인에서 차단","Held at locking pin check"],
  STRAP_PATH:["웨빙 경로 검사에서 차단","Held at webbing path check"],
  STALLED_TAKEUP:["조임 장치 정지로 차단","Held after take-up stall"],
  FLOOR_REST:["출발 바닥 지지","Initial floor support"],
  TOUCH_PADS:["받침 접촉 확인","Check support pads"],
  PULL_TEST:["연결 바 인출 저항 확인","Check tie-bar retention"],
  CHECK_STRAP_PATH:["웨빙 경로 확인","Check webbing route"],
  CLEAR_ARM:["H1 팔 이격","Retract H1 arm"],
  TENSION_BOTH_STRAPS:["양쪽 모터가 웨빙을 함께 당김","Both motors pull the webbing together"],
  FLOOR_LIFT:["바닥에서 인양","Hoist from floor"],
  BED_UPRIGHT:["침대 기립","Raise bed upright"],
  SET_TRANSPORT_HEIGHT:["운반 높이 조정","Set transport height"],
  OPEN_LIFT_DOORS:["문 개방","Open lift doors"],
  WAIT_APERTURE:["문폭 확인","Check opening width"],
  BOARD_LIFT:["문 통과","Cross the doorway"],
  CLOSE_LIFT_DOORS:["문 닫기","Close lift doors"],
  WAIT_CLOSED:["문 닫힘 확인","Confirm doors closed"],
  LOWER_LIFT_DECK:["시험대 하강","Lower test platform"],
  TRANSFER_TO_DOCK:["인계 지점까지 이동","Move to transfer point"],
  TRUCK_ACCELERATION_SURROGATE:["차량 가감속 대체 시험","Surrogate vehicle acceleration"],
  ARRIVAL_DOCK:["도착 지점까지 이동","Move to receiving point"],
  RAISE_RECEIVING_DECK:["도착 시험대 상승","Raise receiving platform"],
  RAISE_TO_LOWER_BED:["침대 수평 복귀 준비","Prepare to level bed"],
  LEVEL_BED:["침대 수평 복귀","Level bed"],
  SET_DOWN:["바닥 안착","Set down on floor"],
  SLACKEN_STRAPS_ON_SUPPORT:["바닥 지지 확인 후 나사 역구동","Back-drive the nut after floor support"],
  RELEASE_STRAPS_ON_SUPPORT:["장력 해제 후 잠금핀 빼기","Retract pins after slackening"],
};

const actions:Record<string,[string,string]>={
  APPROACH:["H1 접근","H1 approaches"],
  PRESS:["H1이 끝단을 밀어 삽입","H1 pushes the terminal into its receiver"],
  LOCK:["구동기가 핀을 삽입","Actuator inserts the locking pin"],
  RETRACT:["H1 손 이격","H1 retracts its hand"],
  TENSION:["모터가 조임 너트를 이동","Motor moves the take-up nut"],
};

export function fasteningPhase(phase:string,en:boolean){
  if(labels[phase])return labels[phase][+en];
  const m=/^(APPROACH|PRESS|LOCK|RETRACT|TENSION)_(BAR|STRAP_LEFT|STRAP_RIGHT)$/.exec(phase);
  if(!m)return undefined;
  const side=m[2]==="BAR"?(en?"Tie bar":"연결 바"):m[2]==="STRAP_LEFT"?(en?"Left webbing":"왼쪽 웨빙"):(en?"Right webbing":"오른쪽 웨빙");
  return `${side} · ${actions[m[1]][+en]}`;
}

export default function Study1215({en}:{en:boolean}){
  const [open,setOpen]=useState(false);
  const [selected,select]=useState(data.rows[0].id);
  const trial=data.rows.find(row=>row.id===selected)??data.rows[0];
  const t=(ko:string,eng:string)=>en?eng:ko;
  const label=(phase:string)=>fasteningPhase(phase,en)??phase.replaceAll("_"," ");
  useEffect(()=>{
    const reveal=()=>{if(location.hash==="#fastening-1215")setOpen(true)};
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  const mm=(metres:number)=>`${(Math.abs(metres)<.00005?0:metres*1000).toFixed(1)} mm`;
  return <section id="fastening-1215" className={c.study} style={{scrollMarginTop:100}}>
    <h2>v{data.version} · {t("웨빙 끝단 삽입·핀 고정·나사 조임","Webbing terminal, locking pin and screw take-up")}</h2>
    <p>{t(
      "웨빙은 체결 전에 침대 모서리 가이드에 통과시켜 둡니다. H1이 끝의 금속 탭을 슬롯에 밀어 넣으면 구동기가 가로 핀을 꽂습니다. 핀이 잠긴 뒤 모터가 나사에 물린 너트를 움직여 웨빙을 당깁니다. 주황색 띠는 장력이 걸린 웨빙의 경로입니다.",
      "The webbing starts in the bed's edge guides. H1 pushes the metal terminal into the receiver and an actuator inserts a transverse pin. After the pin is seated, a motor moves the take-up nut to pull the webbing. Orange bands show the webbing path under tension."
    )}</p>
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t("체결 시험 재생","Play the fastening trial")}</summary>
      {open&&<>
        <label>{t("시험 조건","Trial condition")} <select value={trial.id} onChange={e=>select(e.target.value)}>
          {data.rows.map(row=><option key={row.id} value={row.id}>{label(row.id)}</option>)}
        </select></label>
        <div className={c.info}><HistoricalStatus compact group="v1215-fixture" id={trial.id} en={en}/><strong>{t("당시","Original")}: {label(trial.status)}</strong><span>{trial.passed?t("시험 기준 충족","Expected result confirmed"):t("시험 기준 미달","Unmet trial criterion")}</span></div>
        <p>{t("시험대를 사용한 연속 MuJoCo 시험입니다. 체결 단계는 부품 근접 화면으로 재생하며, 전체 경로 버튼으로 시험대 전체를 볼 수 있습니다.","One continuous MuJoCo fixture trial. Fastening phases open in close-up. Select Overview to see the full fixture.")}</p>
        <StudyView key={trial.asset} asset={trial.asset} en={en} label={t("H1과 웨빙 체결 장치","H1 and webbing fasteners")}
          duration={trial.duration} compact phaseLabel={label}
          checkpoints={trial.checkpoints.map(event=>({time:event.time,label:label(event.phase)}))}
          readout={(_,sample)=>sample?.hardware&&<div className={c.scroll}>
            <table>
              <thead><tr><th>{t("현재 기록","Current recording")}</th><th>{t("왼쪽","Left")}</th><th>{t("오른쪽","Right")}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{t("끝단 삽입량","Terminal insertion")}</th><td>{mm(sample.hardware[2])}</td><td>{mm(sample.hardware[3])}</td></tr>
                <tr><th scope="row">{t("핀 이동량","Locking pin travel")}</th><td>{mm(sample.hardware[4])}</td><td>{mm(sample.hardware[5])}</td></tr>
                <tr><th scope="row">{t("조임 너트 이동량","Take-up nut travel")}</th><td>{mm(sample.hardware[0])}</td><td>{mm(sample.hardware[1])}</td></tr>
                <tr><th scope="row">{t("웨빙 장력","Webbing tension")}</th><td>{sample.leftTension.toFixed(1)} N</td><td>{sample.rightTension.toFixed(1)} N</td></tr>
              </tbody>
            </table>
          </div>}/>
      </>}
    </details>
  </section>;
}
