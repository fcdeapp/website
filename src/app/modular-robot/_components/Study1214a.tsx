"use client";

import {HistoricalStatus} from "./HistoricalReview";
import {useEffect,useState} from "react";
import data from "../_data/v1214a.json";
import {names} from "../_data/siteNames";
import StudyView from "./StudyView";
import c from "./study.module.css";

const phases:Record<string,[string,string]>={
  f003_full_fixture:["F003 전 순서 시험대","F003 full-sequence fixture"],
  f003_route_rejected:["스트랩이 침대를 가로지름","Strap crosses bed"],
  f003_buckle_unlatched:["버클 핀 잠금 실패","Buckle pin fails to lock"],
  f003_low_header:["낮은 문 상부에 의한 차단","Low-header clearance block"],
  f003_closed_aperture:["문 개구 부족","Insufficient door opening"],
  FLOOR_REST:["바닥 지지","Floor support"],
  TOUCH_PADS:["받침 접촉 확인","Check pad contact"],
  PULL_TEST:["연결부 인장 시험","Connector pull test"],
  CHECK_STRAP_PATH:["스트랩 경로 확인","Check strap path"],
  CLEAR_ARM:["H1 팔 이격","Retract H1 arm"],
  FLOOR_LIFT:["바닥에서 인양","Hoist from floor"],
  BED_UPRIGHT:["침대 기립","Raise bed upright"],
  SET_TRANSPORT_HEIGHT:["운반 높이 확인","Set transport height"],
  OPEN_LIFT_DOORS:["문 개방","Open lift doors"],
  WAIT_APERTURE:["문 개구 실측 대기","Wait for measured opening"],
  BOARD_LIFT:["승강기 문 통과","Cross lift doorway"],
  CLOSE_LIFT_DOORS:["문 닫기","Close lift doors"],
  WAIT_CLOSED:["문 닫힘 확인","Confirm doors closed"],
  LOWER_LIFT_DECK:["시험대 수직 이동","Lower test platform"],
  TRANSFER_TO_DOCK:["인계 위치로 이동","Travel to transfer dock"],
  TRUCK_ACCELERATION_SURROGATE:["차량 가감속 모의 시험","Surrogate vehicle acceleration"],
  ARRIVAL_DOCK:["도착 인계 위치","Receiving dock"],
  RAISE_RECEIVING_DECK:["도착 시험대 상승","Raise receiving platform"],
  RAISE_TO_LOWER_BED:["침대 수평 복귀 준비","Prepare to level bed"],
  LEVEL_BED:["침대 수평 복귀","Level bed"],
  SET_DOWN:["바닥 안착","Set down"],
  RELEASE_STRAPS_ON_SUPPORT:["지지 확인 후 스트랩 해제","Release straps on confirmed support"],
  DELIVERED_FIXTURE:["안착과 해제 완료","Set-down and release complete"],
  STRAP_PATH:["스트랩 경로 간섭으로 정지","Held at strap path check"],
  LOCK_SLIP:["잠금 확인 단계에서 정지","Held at latch check"],
  DOOR_INTERLOCK:["문 개구 부족으로 정지","Held at doorway clearance check"],
  modeled_block:["모델에서 차단","Blocked in model"],
  evidence_gap:["연결 검증 필요","Handoff evidence needed"],
  independent_model:["독립 구간 모델","Independent segment model"],
  route_candidate:["후보 도로 경로","Candidate road route"],
};

const boundaries:Record<string,[string,string]>={
  source_room_exit:["출발 세대 반출","Origin room exit"],
  source_vertical_to_loading_point:["출발층에서 상차점까지","Origin floor to loading point"],
  carrier_to_truck:["캐리어에서 트럭으로 인계","Carrier-to-truck transfer"],
  source_gate:["출발 단지 게이트","Origin gate"],
  source_gate_to_road:["출발 게이트와 공도 연결","Origin gate to public road"],
  seoul_road:["서울 도로","Seoul road route"],
  road_to_destination_gate:["공도와 도착 게이트 연결","Public road to destination gate"],
  destination_gate:["도착 단지 게이트","Destination gate"],
  truck_to_destination_floor:["트럭 하차 및 도착층 이동","Unload truck and reach destination floor"],
  destination_room_entry:["도착 세대 반입","Destination room entry"],
  unfasten_and_set_down:["도착 세대 안착과 결속 해제","Set down and unfasten in destination room"],
};

const details:Record<string,[string,string]>={
  source_vertical_to_loading_point:["아래층 인계 지점에서의 가구·기구 상태가 필요합니다.","The downstairs transfer needs a recorded load and rig state."],
  carrier_to_truck:["차량 적재면 좌표, 지지점과 결속 인계가 필요합니다.","The vehicle deck requires registered geometry, support and restraint handoff."],
  truck_to_destination_floor:["하차와 층간 이동에서 하중과 결속 상태를 이어 검증해야 합니다.","Unloading and vertical travel need continuous load and restraint evidence."],
  unfasten_and_set_down:["도착지 안착 이후의 지지력과 스트랩 해제 기록이 필요합니다.","The final placement needs support and release records."],
  clear:["기존 구간 시험에서 통과","Clear in the prior segment trial"],
  turn:["회차 구간에서 차단","Blocked at the turning segment"],
};

type Boundary={boundary:string;status:string;evidence:string|number|null};
type Coverage={continuous_named_site_trips_verified:number;directional_road_candidates:number;routes:{origin:string;destination:string;vehicle:string;full_trip_closed:boolean;boundaries:Boundary[]}[]};

export default function Study1214a({en,compact=false}:{en:boolean;compact?:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [open,setOpen]=useState(!compact);
  const [id,select]=useState(data.rows[0].id);
  const row=data.rows.find(r=>r.id===id)??data.rows[0];
  const coverage=(data as {coverage?:Coverage}).coverage;
  const [routeIndex,selectRoute]=useState(0);
  const route=coverage?.routes[routeIndex];
  useEffect(()=>{
    if(!compact)return;
    const reveal=()=>{if(location.hash==="#mission-1214a")setOpen(true)};
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[compact]);
  const label=(phase:string)=>{
    const direct=phases[phase]?.[+en];
    if(direct)return direct;
    const fastener=/^(APPROACH|PRESS|LOCK|RETRACT|FEED)_(BAR|STRAP_LEFT|STRAP_RIGHT)$/.exec(phase);
    if(!fastener)return phase.replaceAll("_"," ");
    const action:Record<string,[string,string]>={APPROACH:["접근","Approach"],PRESS:["삽입","Insert"],LOCK:["핀 고정","Lock pin"],RETRACT:["이격","Retract"],FEED:["스트랩 여유 길이 회수","Take up slack"]};
    const part=fastener[2]==="BAR"?t("연결 바","Tie bar"):fastener[2]==="STRAP_LEFT"?t("왼쪽 스트랩","Left strap"):t("오른쪽 스트랩","Right strap");
    return `${part} · ${action[fastener[1]][+en]}`;
  };
  return <section id="mission-1214a" className={c.study} style={{scrollMarginTop:100}}>
    <h2>v{data.version} · {t("침대 결속부터 운반까지","Bed rigging and transport")}</h2>
    <p>{t(
      "이전 시험대의 전체 운반 기록입니다. 이 모델은 스트랩의 유효 길이를 시뮬레이션 값으로 조정했습니다. 실제 체결 장치의 움직임은 v1.2.15에서 확인할 수 있습니다. 단지와 서울 도로의 연결 근거는 아래에서 구간별로 볼 수 있습니다.",
      "This is the earlier transport fixture, which changes a simulated effective strap length. See v1.2.15 for the fastener's hardware motion. The route evidence below shows individual apartment and road stages."
    )}</p>
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t("3D 시험과 구간별 검증 상태","3D trials and stage evidence")}</summary>
      {open&&<>
        <label>{t("물리 시험","Physics trial")} <select value={row.id} onChange={e=>select(e.target.value)}>
          {data.rows.map(trial=><option key={trial.id} value={trial.id}>{label(trial.id)}</option>)}
        </select></label>
        <div className={c.info}>
          <HistoricalStatus compact group="v1214a-fixture" id={row.id} en={en}/><strong>{t("당시","Original")}: {label(row.status)}</strong>
          <span>{row.passed?t("예상 결과 일치","Matched expected outcome"):t("예상 결과 미달","Missed expected outcome")}</span>
          <span>{row.frames.toLocaleString("en-US")} {t("기록 자세","recorded poses")}</span>
          {row.metrics.deck_x_m!=null&&<span>{t("시험대 이동","Platform travel")} {row.metrics.deck_x_m.toFixed(2)} m</span>}
          {row.metrics.min_transport_tension_N!=null&&<span>{t("운반 중 최저 장력","Minimum strap tension during transport")} {row.metrics.min_transport_tension_N.toFixed(1)} N</span>}
        </div>
        <StudyView key={row.asset} asset={row.asset} en={en} label={t("침대 결속과 운반 물리 기록","Bed rigging and transport physics record")}
          duration={row.duration} compact={compact} phaseLabel={label}
          checkpoints={row.events.map(event=>({time:event.time,label:label(event.phase)}))}
          readout={(_,sample)=>sample&&<div className={c.info}>
            <span>{t("왼쪽 장력","Left strap")} {sample.leftTension.toFixed(1)} N</span>
            <span>{t("오른쪽 장력","Right strap")} {sample.rightTension.toFixed(1)} N</span>
            <span>{t("시험대 높이","Platform height")} {sample.deckHeight.toFixed(3)} m</span>
          </div>}/>
        {coverage&&route&&<>
          <label>{t("검증할 이사 경로","Named route evidence")} <select value={routeIndex} onChange={e=>selectRoute(Number(e.target.value))}>
            {coverage.routes.map((item,i)=><option key={`${item.origin}-${item.destination}`} value={i}>
              {names[item.origin]?.[+en]??item.origin} → {names[item.destination]?.[+en]??item.destination}
            </option>)}
          </select></label>
          <p>{t(`서울 후보 경로 ${coverage.directional_road_candidates}개 중 전 구간의 연결을 확인한 실제 단지 간 경로는 ${coverage.continuous_named_site_trips_verified}건입니다.`,
            `${coverage.directional_road_candidates} Seoul candidate routes and ${coverage.continuous_named_site_trips_verified} verified continuous journeys between named complexes.`)}</p>
          <div className={c.scroll}>
          <table>
            <caption>{t("실제 이사 경로의 단계별 근거","Evidence by stage on the actual move route")}</caption>
            <thead><tr><th>{t("구간","Stage")}</th><th>{t("확인 범위","Evidence status")}</th><th>{t("근거","Evidence")}</th></tr></thead>
            <tbody>{route.boundaries.map(stage=><tr key={stage.boundary}>
              <th scope="row">{boundaries[stage.boundary]?.[+en]??stage.boundary}</th><td>{label(stage.status)}</td>
              <td>{typeof stage.evidence==="number"?`${stage.evidence.toLocaleString(en?"en-US":"ko-KR")} m`:
                details[stage.boundary]?.[+en]??details[String(stage.evidence)]?.[+en]??stage.evidence??"—"}</td>
            </tr>)}</tbody>
          </table>
          </div>
        </>}
      </>}
    </details>
  </section>;
}
