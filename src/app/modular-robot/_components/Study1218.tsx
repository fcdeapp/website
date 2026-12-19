"use client";

import {HistoricalStatus,historicalLabel,historicalRow} from "./HistoricalReview";
import {useEffect,useMemo,useRef,useState} from "react";
import data from "../_data/v1218.json";
import {crossingPhase} from "./Study1216";
import StudyView from "./StudyView";
import c from "./study.module.css";
import f from "./study1218.module.css";

type Name=[string,string];
type Verdict="passed"|"held"|"failed";
type Hold={request_s?:number;stopped_s?:number;cleared_s?:number;resume_s?:number;detected_s?:number;stopped_front_m?:number;before_door_m?:number;opening_min_m?:number;resume_opening_m?:number};
type Condition={
  suite:string;id:string;name:Name;runs:number;seeds:[number,number];expected:string|null;passed:number;passed_30:number;reasons:Record<string,number>;
  door_min_mm:number|null;cabin_min_mm:number|null;wheel_lost:number;shift_max_mm:number;tension_min_N:number|null;replays:string[];
};
type Replay={
  key:string;suite:string;id:string;seed:number;status:string;expected:string|null;passed:boolean;passed30:boolean;missed:string[];telemetry:boolean;
  asset:string;duration:number;frames:number;checkpoints:{time:number;phase:string}[];
  metrics:{
    door_mm:number|null;cabin_mm:[number,number]|null;closed_mm:number|null;length_mm:number|null;depth_mm:number;shift_mm:number;tension_N:number|null;wheel_lost:number;
    start:[number,number,number];aligned:{y_mm:number;yaw_deg:number}|null;first_contact:{time:number;phase:string;geoms:string[]}|null;
    failure:{reason:string;time:number;phase:string;pose:[number,number,number]|null}|null;holds:Hold[];
  };
};
type Release={
  version:string;frozen:string;runs:number;poses:number;deepestOverlapMm:number;surveyFound:boolean;
  gates:{max_shift_transport_mm:number;second_shift_limit_mm:number;min_door_margin_mm:number;min_cabin_margin_mm:number;max_closed_opening_mm:number;min_tension_N:number};
  start:{x_mm:number;y_mm:number;yaw_deg:number};
  first:{frozen:string;runs:number};
  site:{label:string;source:string;measured:boolean;dimensions:{item:string;value:number|null;kind:string;note:string}[]};
  suites:{id:string;name:Name;conditions:Condition[]}[];reasons:Record<string,Name>;replays:Replay[];
};
const release=data as unknown as Release;

const labels:Record<string,Name>={
  ROUND_TRIP_COMPLETE:["같은 층 왕복과 안착·해제 완료","Round trip, set-down and release complete"],
  OTHER_FLOOR_COMPLETE:["아래층 하차와 안착·해제 완료","Exit on the lower floor, set-down and release complete"],
  APPROACH_CLOSING_BLOCKED:["닫히는 문 앞에서 정지","Stopped before the closing doors"],
  CABIN_FIT_BLOCKED:["객실이 짧아 들어가지 않고 바닥에 내려놓음","Cabin too short, load set down outside"],
  PIN_PARTIAL:["잠금핀이 덜 들어가 들어 올리지 않음","Lift refused, locking pin not fully in"],
  TAKEUP_POWER_LOSS:["조임 전원이 끊겨 들어 올리지 않음","Lift refused, take-up power lost"],
  TRANSPORT_REFERENCE:["매트리스 기준 자세 기록","Mattress reference pose"],
  ALIGN_WITH_LIFT:["바퀴로 승강기에 맞춰 정렬","Wheels align the cradles with the lift"],
  OPEN_LIFT_DOORS:["승강기 문 열림","Lift doors open"],
  BOARD_LIFT:["승강기 탑승","Boarding the lift"],
  BOARD_LIFT_RESUMED:["문이 열린 것을 확인하고 탑승 재개","Boarding resumes with the doors open"],
  HOLD_OCCUPIED_THRESHOLD:["문턱 점유 중 닫힘 요청 · 정지","Close request while in the doorway · stopped"],
  HOLD_DOOR_CLOSING:["닫히는 문을 보고 정지","Stopped for the closing doors"],
  CLOSE_LIFT_DOORS:["객실 안에서 문 닫힘","Doors close behind the load"],
  CABIN_DOORS_CLOSED:["객실 안 정차 · 문 닫힘","Parked inside, doors closed"],
  LIFT_RIDE:["객실이 한 층 내려감","The car goes down one floor"],
  LIFT_ARRIVED:["아래층 도착","Arrived at the lower floor"],
  REOPEN_LIFT_DOORS:["문 다시 열림","Doors open again"],
  EXIT_LIFT:["승강기 하차","Leaving the lift"],
  TRANSPORT_END:["하차 완료 · 측정 종료","Outside again, measurement ends"],
  OPEN_LIFT_DOORS_HELD:["문 열림 확인","Doors confirmed open"],
  CLOSE_LIFT_DOORS_HELD:["문 닫힘 확인","Doors confirmed closed"],
  REOPEN_LIFT_DOORS_HELD:["문 열림 확인","Doors confirmed open"],
  SETTLE:["바닥에서 안정","Settling on the floor"],
};
const items:Record<string,Name>={
  door_clear_width_m:["문 유효폭","Door clear width"],door_clear_height_m:["문 유효 높이","Door clear height"],
  cabin_depth_inner_edge_m:["객실 깊이 · 객실 문턱선부터","Cabin depth · from the car sill"],cabin_depth_landing_face_m:["객실 깊이 · 승강장 벽면부터","Cabin depth · from the landing face"],
  cabin_width_m:["객실 폭","Cabin width"],landing_depth_m:["승강장 깊이","Landing depth"],landing_width_m:["승강장 폭","Landing width"],
  sill_height_mm:["문턱 단차","Sill height"],sill_gap_mm:["문턱 간격","Sill gap"],storey_height_m:["층고","Storey height"],
  door_speed:["문 속도","Door speed"],floor_grip:["바닥 마찰 계수","Floor friction"],wheel_grip:["바퀴 마찰 계수","Wheel friction"],
};
const verdictOf=(x:Condition):Verdict=>x.passed<x.runs?"failed":x.expected&&x.expected!=="ROUND_TRIP_COMPLETE"?"held":"passed";
const of=(value:number|null|undefined,unit:string,digits=1)=>value===null||value===undefined?"–":`${value.toFixed(digits)} ${unit}`;
const conditions=release.suites.flatMap(x=>x.conditions);

export default function Study1218({en}:{en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const pick=(name?:Name)=>name?.[+en];
  const [open,setOpen]=useState(false);
  const [shown,show]=useState<Verdict|"all">("all");
  const [selected,select]=useState(release.replays[0].key);
  const stage=useRef<HTMLDivElement>(null);
  const trial=release.replays.find(x=>x.key===selected)??release.replays[0];
  const condition=conditions.find(x=>x.suite===trial.suite&&x.id===trial.id)!;
  const label=(phase:string)=>pick(labels[phase])??pick(release.reasons[phase])??crossingPhase(phase,en)??phase.replaceAll("_"," ").toLowerCase();
  const suite=(id:string)=>release.suites.find(x=>x.id===id)?.conditions??[];
  const [main]=suite("main"),[floor]=suite("floor"),[again]=suite("again"),before=suite("first").find(x=>x.id==="round_trip");
  const counts=useMemo(()=>conditions.reduce((sum,x)=>({...sum,[verdictOf(x)]:sum[verdictOf(x)]+1}),{passed:0,held:0,failed:0}),[]);
  const changed=conditions.filter(x=>x.passed!==x.passed_30);
  const verdicts:Record<Verdict|"all",string>={all:t("전체","All"),passed:t("통과","Passed"),held:t("안전 정지","Safe stop"),failed:t("실패 포함","With failures")};
  useEffect(()=>{
    const reveal=()=>{if(location.hash==="#free-1218")setOpen(true)};
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  const {metrics}=trial;
  const causes=(x:Condition)=>Object.entries(x.reasons).map(([key,n])=>`${pick(release.reasons[key])??label(key)} ${n}${t("회","×")}`).join(", ");
  return <section id="free-1218" className={`${c.study} ${f.free}`} style={{scrollMarginTop:100}}>
    <h2>v{release.version} · {t("가이드 없이 스스로 맞춰 타는 승강기","Boarding the lift without guides")}</h2>
    <p>{t(
      "v1.2.17에서는 가이드가 크래들의 옆 이동과 회전을 막았습니다. 이번에는 가이드를 없애고 비뚤게 선 자세에서 출발합니다. 크래들은 조향 바퀴로 승강기에 맞춰 선 뒤 타고, 문을 닫고, 다시 나와 침대를 내려놓습니다. 체결부터 해제까지 한 번의 MuJoCo 계산입니다.",
      "In v1.2.17 guides kept the cradles from moving sideways or turning. Here the guides are gone and the cradles start askew. Their steered wheels line them up with the lift. They board, the doors close, and they come out again and set the bed down. One MuJoCo run covers everything from fastening to release."
    )}</p>
    <p className={f.notice}>{t("타워팰리스 B66",release.site.label)} {t("모형 치수를 썼습니다. 실제 승강기는 아직 재지 않았고, 문턱 단차·층고·마찰은 시험용 가정값입니다.","model dimensions. No real lift has been measured yet. Sill height, storey height and friction are assumed for the trial.")}</p>
    <dl className={c.metrics}>
      <div><dt>{t("같은 층 왕복 본시험","Same-floor main trials")}</dt><dd>{main.passed}/{main.runs}</dd></div>
      <div><dt>{t("다른 층으로 이동","Ride to another floor")}</dt><dd>{floor.passed}/{floor.runs}</dd></div>
      <div><dt>{t("본시험 매트리스 최대 이동","Largest mattress shift, main trials")}</dt><dd>{of(main.shift_max_mm,"mm")}</dd></div>
      <div><dt>{t("본시험 최소 여유 · 문 / 객실","Least clearance, main trials · door / cabin")}</dt><dd>{main.door_min_mm?.toFixed(0)} / {of(main.cabin_min_mm,"mm",0)}</dd></div>
    </dl>
    {before&&<p>{t(
      `처음 고정한 설계는 ${before.runs}회 중 ${before.passed}회만 통과했습니다. 실패는 모두 주행 전 체결 단계에서 나왔습니다. H1이 부품을 끼우는 동안 바퀴가 위치 센서의 오차를 따라 움직였고, 웨빙을 한쪽씩 조일 때 크래들이 옆으로 끌려 연결 바가 소켓에서 빠져나왔습니다. 체결 중에는 바퀴를 고정하고 양쪽 웨빙을 함께 조이도록 바꾼 뒤 새 시드로 다시 시험했습니다.`,
      `The design frozen first passed only ${before.passed} of ${before.runs}. Every miss came while fastening, before any driving. The wheels followed the error of the pose sensor while H1 fitted the parts, and tightening one strap at a time dragged a cradle sideways until the tie bar slid out of its socket. The wheels now hold still while H1 works, both straps tighten together, and the trials were repeated with new seeds.`
    )}{again&&<> {t(`같은 시드로 다시 돌리면 ${again.passed}/${again.runs}입니다.`,`With the same seeds it is now ${again.passed} of ${again.runs}.`)}</>}</p>}
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t(`조건 ${conditions.length}가지의 결과와 재생`,`Results and replays of ${conditions.length} conditions`)}</summary>
      {open&&<>
        <div className={c.switcher} role="group" aria-label={t("결과별로 보기","Filter by result")}>
          {(["all","passed","held","failed"] as const).map(key=><button type="button" key={key} aria-pressed={shown===key} onClick={()=>show(key)}>
            {verdicts[key]} {key==="all"?conditions.length:counts[key]}
          </button>)}
        </div>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("조건별 결과","Results by condition")}><table>
          <thead><tr>
            <th scope="col">{t("조건","Condition")}</th>
            <th scope="col">{t("10 mm 기준","10 mm rule")}</th><th scope="col">{t("30 mm 기준","30 mm rule")}</th>
            <th scope="col">{t("문 여유","Door")}</th><th scope="col">{t("객실 여유","Cabin")}</th>
            <th scope="col">{t("바퀴 들림","Wheel lift-offs")}</th><th scope="col">{t("매트리스 이동","Mattress shift")}</th><th scope="col">{t("최저 장력","Least tension")}</th>
            <th scope="col">{t("실패 원인","Cause")}</th>
          </tr></thead>
          {release.suites.map(suite=>{
            const rows=suite.conditions.filter(x=>shown==="all"||verdictOf(x)===shown);
            return rows.length>0&&<tbody key={suite.id}>
              <tr className={f.group}><th scope="rowgroup" colSpan={9}>{pick(suite.name)}</th></tr>
              {rows.map(x=><tr key={x.id} data-verdict={verdictOf(x)} aria-current={x===condition||undefined}>
                <th scope="row">{x.replays.length?<button type="button" onClick={()=>{select(x.replays[0]);stage.current?.scrollIntoView({block:"nearest",behavior:"smooth"})}}>{pick(x.name)}</button>:pick(x.name)}</th>
                <td>{x.passed}/{x.runs}</td><td>{x.passed_30}/{x.runs}</td><td>{of(x.door_min_mm,"mm",0)}</td><td>{of(x.cabin_min_mm,"mm",0)}</td>
                <td>{x.wheel_lost||"–"}</td><td>{of(x.shift_max_mm,"mm")}</td><td>{of(x.tension_min_N,"N",0)}</td>
                <td>{causes(x)||"–"}</td>
              </tr>)}
            </tbody>;
          })}
        </table></div>
        <p>{t("안전 정지는 멈춰야 하는 조건에서 예정대로 멈춘 시험입니다. 여유와 장력은 최솟값, 매트리스 이동은 최댓값입니다. 문 여유는 좌우와 위쪽 중 가장 작은 값입니다.","Safe stop marks trials that stopped as they should. Clearances and tension are minima, mattress shift is the maximum. Door clearance is the smallest of left, right and top.")}{" "}
          {changed.length?t(`30 mm 기준으로 바꾸면 ${changed.map(x=>x.name[0]).join(", ")}의 판정이 달라집니다.`,`Under the 30 mm rule the verdict changes for: ${changed.map(x=>x.name[1]).join(", ")}.`)
            :t("30 mm 기준으로 바꿔도 달라지는 판정은 없습니다.","No verdict changes under the 30 mm rule.")}</p>
        <div ref={stage} className={f.stage}>
          <div className={c.info}><strong>{pick(condition.name)}</strong><span data-verdict={historicalRow((trial.key.startsWith("first__")?"v1218-display":"v1218-fixture"),trial.key)?.[2]==="fail"?"failed":historicalRow((trial.key.startsWith("first__")?"v1218-display":"v1218-fixture"),trial.key)?.[2]==="safe"?"held":historicalRow((trial.key.startsWith("first__")?"v1218-display":"v1218-fixture"),trial.key)?.[2]==="pass"?"passed":"unknown"} className={f.verdict}><HistoricalStatus compact group={trial.key.startsWith("first__")?"v1218-display":"v1218-fixture"} id={trial.key} en={en}/></span>
            {condition.replays.length>1&&condition.replays.map(key=>{
              const row=release.replays.find(x=>x.key===key)!;
              return <button type="button" key={key} className={f.seed} aria-pressed={key===trial.key} onClick={()=>select(key)}>{t("시드","Seed")} {row.seed} · {historicalLabel("v1218-fixture",key,en)}</button>;
            })}
          </div>
          {metrics.failure&&<p className={f.failure}>{t("최초 실패","First failure")} · {metrics.failure.time.toFixed(1)}{t("초","s")} · {label(metrics.failure.phase)} · {pick(release.reasons[metrics.failure.reason])??label(metrics.failure.reason)}
            {metrics.failure.pose&&<> · {t("중심 위치","centre")} {metrics.failure.pose[0].toFixed(2)} m, {t("옆으로","sideways")} {(metrics.failure.pose[1]*1000).toFixed(0)} mm, {metrics.failure.pose[2].toFixed(1)}°</>}
            {metrics.first_contact&&<> · {t("닿은 부품","touching parts")} <code>{metrics.first_contact.geoms.join(" / ")}</code></>}. {t("이 자세에서 시험을 끝냈습니다.","The run ends in this pose.")}</p>}
          {!trial.passed&&!metrics.failure&&<p className={f.failure}>{trial.missed.map(key=>pick(release.reasons[key])??label(key)).join(", ")}</p>}
          <StudyView key={trial.asset} asset={trial.asset} en={en} label={t("크래들의 승강기 탑승 시험","Cradles boarding the lift")} duration={trial.duration} compact phaseLabel={label}
            ending={metrics.failure&&trial.duration>6?t("실패 4초 전부터 재생","Play the last 4 seconds"):undefined}
            checkpoints={trial.checkpoints.map(event=>({time:event.time,label:label(event.phase)}))}
            readout={(_,sample)=>{
              const v=sample?.transport;
              if(!v||!sample||!trial.telemetry)return <p>{t("이 장비는 요약값만 비교합니다.","Only summary figures are compared for this rig.")}</p>;
              const rows:[string,string][][]=[[
                [t("문턱 점유","Doorway"),v.threshold_occupied===1?t("점유 중","Occupied"):t("비어 있음","Clear")],
                [t("닫힘 요청","Close request"),v.close_request===1?t("있음","Yes"):t("없음","No")],
                [t("주행 허가","Drive permit"),v.permit===1?t("허가","Given"):t("대기","Waiting")],
                [t("문 개방폭","Door opening"),of(v.door_clear_m*1000,"mm",0)],
                [t("승강기 기준 옆 위치","Offset from the lift axis"),of(v.pose_y_m*1000,"mm",0)],
                [t("승강기 기준 각도","Angle to the lift"),`${v.pose_yaw_deg.toFixed(2)}°`],
              ],[
                [t("속도","Speed"),of(v.carrier_speed_mps*1000,"mm/s",0)],
                [t("구동 바퀴 하중","Drive wheel loads"),[v.wheel_left_0_N,v.wheel_left_1_N,v.wheel_right_0_N,v.wheel_right_1_N].map(x=>x.toFixed(0)).join(" · ")+" N"],
                [t("보조 바퀴 하중 합","Castor load, total"),of(v.castor_N,"N",0)],
                [t("매트리스 이동","Mattress shift"),of(v.mattress_shift_mm,"mm")],
                [t("좌우 웨빙 장력","Webbing tension, left and right"),`${sample.leftTension.toFixed(0)} / ${sample.rightTension.toFixed(0)} N`],
                trial.suite==="floor"?[t("객실 높이","Car height"),`${v.car_z_m.toFixed(2)} m`]:[t("바닥이 받는 침대 하중","Bed load on the floor"),of(v.bed_floor_N,"N",0)],
              ]];
              return <div className={c.crossingRecords}>{rows.map((table,i)=><table key={i}>
                <caption>{i?t("주행과 하중","Motion and load"):t("문과 자세","Doors and pose")}</caption>
                <tbody>{table.map(([name,value])=><tr key={name}><th scope="row">{name}</th><td>{value}</td></tr>)}</tbody>
              </table>)}</div>;
            }}/>
          {metrics.holds.map((h,i)=><p key={i}>{h.cleared_s!==undefined?
            t(`${h.request_s?.toFixed(1)}초 닫힘 요청, ${h.stopped_s?.toFixed(1)}초 정지, ${h.cleared_s.toFixed(1)}초 요청 해제, ${h.resume_s?.toFixed(1)}초 재개. 그동안 문은 ${((h.opening_min_m??0)*1000).toFixed(0)} mm 이상 열려 있었습니다.`,
              `Close request at ${h.request_s?.toFixed(1)} s, stopped at ${h.stopped_s?.toFixed(1)} s, request cleared at ${h.cleared_s.toFixed(1)} s, resumed at ${h.resume_s?.toFixed(1)} s. The doors stayed at least ${((h.opening_min_m??0)*1000).toFixed(0)} mm open.`):
            t(`${h.detected_s?.toFixed(1)}초에 닫히는 문을 감지해 문 앞 ${((h.before_door_m??0)*1000).toFixed(0)} mm에서 멈췄습니다.`,
              `Closing doors detected at ${h.detected_s?.toFixed(1)} s, stopped ${((h.before_door_m??0)*1000).toFixed(0)} mm before the doors.`)}</p>)}
        </div>
        <details><summary>{t("치수와 출처","Dimensions and sources")}</summary>
          <div className={c.scroll}><table><tbody>{release.site.dimensions.map(x=><tr key={x.item}>
            <th scope="row">{pick(items[x.item])??x.item}</th><td>{x.value===null?"–":`${x.value}${x.item.endsWith("_mm")?" mm":x.item.endsWith("_m")?" m":""}`}</td>
            <td>{x.kind==="model"?t("모형 치수","Model"):t("시험용 가정","Assumed")}</td>
          </tr>)}</tbody></table></div>
          <p>{t("세운 장비는 높이 2.14 m, 길이 2.26 m입니다. 여유 25 mm와 정차 오차를 더하면 문 높이 2.17 m, 객실 깊이 2.35 m가 필요합니다.","Raised, the rig is 2.14 m high and 2.26 m long. With 25 mm of clearance and the parking error it needs a door 2.17 m high and a cabin 2.35 m deep.")}</p>
          <p>{t("두 객실 깊이는 재는 시작점이 다릅니다. 이 시험은 객실 문턱선부터 잰 2.365 m만 씁니다.","The two cabin depths start from different lines. This trial only uses 2.365 m, measured from the car sill.")} {release.site.source}</p>
        </details>
        <details><summary>{t("판정 기준과 검산","Limits and checks")}</summary>
          <p>{t(
            `본시험 전에 시드와 코드, 입력, 기준을 고정했습니다 (${release.frozen.slice(0,16).replace("T"," ")}). 출발 자세는 앞뒤 ±${release.start.x_mm} mm, 옆 ±${release.start.y_mm} mm, ±${release.start.yaw_deg}° 안에서 무작위입니다. 문과 객실 여유 ${release.gates.min_door_margin_mm} mm 이상, 매트리스 이동 ${release.gates.max_shift_transport_mm} mm 이하, 장력 ${release.gates.min_tension_N} N 이상, 문 닫힘 ${release.gates.max_closed_opening_mm} mm 이하를 모두 지켜야 통과입니다.`,
            `Seeds, code, inputs and limits were fixed before the main trials (${release.frozen.slice(0,16).replace("T"," ")}). Start poses are random within ±${release.start.x_mm} mm along, ±${release.start.y_mm} mm across and ±${release.start.yaw_deg}°. A pass needs at least ${release.gates.min_door_margin_mm} mm to door and cabin, at most ${release.gates.max_shift_transport_mm} mm of mattress shift, at least ${release.gates.min_tension_N} N of tension and doors closed to ${release.gates.max_closed_opening_mm} mm.`
          )}</p>
          <p>{t(`별도 프로그램이 ${release.runs}회 시험의 자세 ${release.poses.toLocaleString()}개에서 여유와 장력, 겹침을 다시 계산해 같은 판정을 얻었습니다.`,`A separate program recomputed clearance, tension and overlap from ${release.poses.toLocaleString()} poses of ${release.runs} runs and reached the same verdicts.`)}</p>
        </details>
      </>}
    </details>
  </section>;
}
