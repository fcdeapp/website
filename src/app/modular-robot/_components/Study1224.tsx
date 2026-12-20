"use client";

import { useState } from "react";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import results from "../_data/v1224.json";
import s from "./study1224.module.css";

const names: Record<string, [string, string]> = {
  apgujeong: ["압구정 현대", "Apgujeong Hyundai"],
  bangbae_grand_xi: ["방배그랑자이", "Bangbae Grand Xi"],
  eunma: ["은마아파트", "Eunma"],
  hannam: ["한남더힐", "Hannam The Hill"],
  jamsil: ["잠실주공 5단지", "Jamsil Jugong 5"],
  mokdong: ["목동 7단지", "Mokdong 7"],
  olympic: ["올림픽선수촌", "Olympic Village"],
  onebailey: ["래미안 원베일리", "Raemian One Bailey"],
  towerpalace: ["타워팰리스", "Tower Palace"],
};
type Pair = {from: string; to: string};
const {scout, entry, relay, gpu, safety, sites, directions} = results;
const lookup = (p: Pair) => directions.find(d => p.from === d.from && p.to === d.to);
const scenes = ["empty", "box", "mixed"] as const;
const each = scout.total / scenes.length;

export default function Study1224({en, initial, archive=false}: {en:boolean; initial?:Pair; archive?:boolean}) {
  const t = (ko:string, english:string) => en ? english : ko;
  const site = (id:string) => names[id][+en];
  const [panel, setPanel] = useState(0);
  const [route, setRoute] = useState<Pair | null>(null);
  const d = (route && lookup(route)) || (initial && lookup(initial)) || directions[0];
  const swap = () => setRoute({from:d.to,to:d.from});
  const select = (side:keyof Pair) => {
    const other = side === "from" ? "to" : "from";
    return <label>{side === "from" ? t("출발 단지","Origin") : t("도착 단지","Destination")}
      <span><select data-site={side} value={d[side]} onChange={e => {
        const value = e.currentTarget.value;
        if (value === d[other]) swap();
        else setRoute({from:d.from,to:d.to,[side]:value});
      }}>{sites.map(r => <option key={r.id} value={r.id}>{site(r.id)}</option>)}</select>
      <ChevronDown size={15} aria-hidden="true"/></span>
    </label>;
  };
  const titles = [t("빈 실내","Empty"), t("상자","Boxes"), t("상자와 보행자","Boxes and pedestrian")];
  const title = t("카메라와 LiDAR로 길을 찾는 들소","Navigating with cameras and LiDAR");
  const views = [t("H1 탐색","H1 scout"),t("72방향 운반","72 directions"),t("정지와 하차","Stop and exit")];

  return <section className={s.study} id={archive ? "simulation-1224" : "v1224"} data-trial-version={results.version} data-route={d.from+"-"+d.to} aria-label={title}>
    <header className={s.heading}>
      <div>v{results.version} &nbsp; / &nbsp; 2026.12.20 &nbsp; / &nbsp; {t("자율주행 모의시험","Autonomous navigation trials")}</div>
      <h3>{title}</h3>
      <p>{t("로봇은 미리 정한 경로나 현재 좌표를 받지 않습니다. 모의 카메라 영상과 LiDAR 거리로 주변을 파악하고 다음 동작을 정합니다.",
        "The robot chooses its next action from simulated images and LiDAR ranges. It receives no preset path or ground-truth position.")}</p>
      <p>{t("실내 탐색과 적재 운반을 따로 시험했습니다. 세대에서 다른 단지의 세대까지 전 구간 자율 이사는 아직 실행하지 않았습니다.",
        "Indoor exploration and loaded transport were tested separately. An end-to-end autonomous move between homes remains untested.")}</p>
    </header>
    <div className={s.views} role="group" aria-label={t("시험 선택","Select trial")}>
      {views.map((v,i)=><button type="button" key={i} aria-pressed={panel===i} onClick={()=>setPanel(i)}>{v}</button>)}
    </div>

    {panel===0 && <div className={s.explore}>
      <div className={s.story}>
        <h4>{t("승강기 표지를 찾아 멈춘 횟수","Stops at the lift sign")}</h4>
        <div className={s.score}>{scout.arrived}<span> / {scout.total}</span></div>
        <p>{t("H1이 침실을 출발해 300초 안에 표지를 확인하고 목표에서 45cm 이내에 접촉 없이 멈추면 도착으로 셌습니다.",
          "H1 started in a bedroom. Arrival required identifying the sign and stopping within 45 cm of the target in 300 seconds without contact.")}</p>
        <dl className={s.bars}>{scenes.map((key,i)=><div key={key}>
          <dt>{titles[i]}</dt><dd>{scout[key]} / {each}</dd>
          <dd aria-hidden="true"><i style={{width:100*scout[key]/each+"%"}}/></dd>
        </div>)}</dl>
        <p><strong>{t("미도착 ","Unfinished ")}{scout.total-scout.arrived}{t("건","")}</strong> · {t(
          "탐색할 곳을 더 찾지 못한 경우가 "+scout.noFrontier+"건, 시간 초과 "+scout.timeout+"건, 지원 요청 "+scout.help+"건입니다.",
          scout.noFrontier+" exhausted the search, "+scout.timeout+" timed out and "+scout.help+" requested help.")}</p>
      </div>
      <table className={s.table}>
        <caption>{t("단지별 도착 횟수 · 각 조건 3회","Arrivals by site · 3 runs per condition")}</caption>
        <thead><tr><th scope="col">{t("단지","Site")}</th>{titles.map((x,i)=><th scope="col" key={x} title={x}>{i===2?t("혼합","Mixed"):x}</th>)}<th scope="col">{t("전체","Total")}</th></tr></thead>
        <tbody>{sites.map(r=><tr key={r.id}><th scope="row">{site(r.id)}</th>
          {scenes.map(key=><td key={key} className={r[key]===0?s.warn:undefined}>{r[key]}</td>)}
          <td>{r.arrived}/{r.total}</td></tr>)}</tbody>
      </table>
      <p className={s.note}>{t("혼합은 상자와 보행자가 함께 있는 조건입니다. 9개 실내 모형에서 제어기를 고정한 뒤 새 시드로 진행한 2D 운동학 시험입니다. 도착한 경우 목표 오차는 평균 "+scout.errorMm+"mm였습니다.",
        "Mixed includes boxes and a pedestrian. These 2D kinematic trials used new seeds with a frozen policy in nine previously seen interiors. Mean error on arrival was "+scout.errorMm+" mm.")}</p>
    </div>}

    {panel===1 && <div className={s.pane}>
      <h4>{t("TV를 미리 실은 4모듈의 상차와 하차","Loading and unloading four modules carrying a TV")}</h4>
      <p>{t("9개 단지의 승강기 모형을 출발·도착 순서에 따라 조합했습니다. 로봇이 색 표식을 보고 포터 적재함에 오르면 시험대가 옆으로 4m 이동합니다. 도로 주행은 포함하지 않았습니다.",
        "We paired lift models from nine sites in both directions. The carrier follows a colour marker onto a Porter bed. A test rig shifts it sideways by 4 m. This excludes road travel.")}</p>
      <div className={s.selectors}>{select("from")}
        <button type="button" onClick={swap} aria-label={t("출발·도착 바꾸기","Swap origin and destination")}><ArrowLeftRight size={17}/></button>
        {select("to")}</div>
      <div className={s.route} role="status">
        <strong>{site(d.from)} → {site(d.to)} · {d.relay?t("하차 완료","Unloaded"):t("미완료","Incomplete")}</strong>
        <dl className={s.metrics}>
          <div><dt>{t("모의 시간","Simulated time")}</dt><dd>{d.seconds.toFixed(2)} s</dd></div>
          <div><dt>{t("최대 기울기","Peak tilt")}</dt><dd>{d.tiltDeg.toFixed(3)}°</dd></div>
          <div><dt>{t("최대 상대 변위","Peak displacement")}</dt><dd>{d.slipMm.toFixed(2)} mm</dd></div>
        </dl>
        <p>{t("별도 승강기 진입 시험의 최종 횡오차","Final lateral error in a separate lift entry trial")} &nbsp; <b>{d.crossMm.toFixed(2)} mm</b></p>
        <p>{t("하차 직전 재시험","Exit decision retest")} · {t("정렬 시","Aligned")} {d.release?t("출발","Go"):t("대기","Wait")} · {d.offsetMm>0?"+":""}{d.offsetMm} mm {d.held?t("대기","Wait"):t("출발","Go")}</p>
      </div>
      <p>{t("정상 정렬된 시험대에서 "+relay.arrived+"/"+relay.total+"건이 완료됐습니다. 상대 변위는 두 받침의 중점을 기준으로 계산했습니다. 물건을 집어 올리고 내려놓는 동작은 제외했습니다.",
        relay.arrived+" of "+relay.total+" runs finished on the aligned rig. Displacement is relative to the midpoint of the supports. Pickup and set-down were excluded.")}</p>
      <h4>{t("승강기 진입 정밀도","Lift entry accuracy")}</h4>
      <p>{t("두 승강기를 짧은 통로로 연결한 별도 시험에서 벽 방향을 LiDAR로 추정하자 평균 횡오차가 "+entry.beforeMm.toFixed(2)+"mm에서 "+entry.afterMm.toFixed(2)+"mm로 줄었습니다. 20mm 이내는 "+entry.total+"건 중 "+entry.before20+"건에서 "+entry.after20+"건으로 늘었습니다.",
        "In a separate short passage between lift models, estimating wall orientation from LiDAR reduced mean absolute lateral error from "+entry.beforeMm.toFixed(2)+" to "+entry.afterMm.toFixed(2)+" mm. Runs within 20 mm rose from "+entry.before20+" to "+entry.after20+" of "+entry.total+".")}</p>
    </div>}

    {panel===2 && <div className={s.pane}>
      <h4>{t("시험대가 덜 왔을 때 출발을 막을 수 있을까?","Will the carrier wait if the rig stops short?")}</h4>
      <p>{t("먼 벽의 표지만 보던 로봇은 시험대가 3·10·50mm 덜 왔을 때 두 방향 모두 잘못 출발했습니다. 적재함과 승강장에 각각 표식을 두고 근접 카메라로 정렬을 40회 연속 확인하도록 바꿨습니다.",
        "The distant sign alone led to premature exits in both directions at 3, 10 and 50 mm short. A simulated close-up camera now checks alignment between two marks on the bed and landing for 40 consecutive frames.")}</p>
      <dl className={s.comparison}>
        <div><dt>{t("잘못된 출발 · 같은 6건","Premature exits · same six trials")}</dt><dd>{relay.earlyBefore} → {relay.earlyAfter}</dd></div>
        <div><dt>{t("정상 정렬 시 출발","Go when aligned")}</dt><dd>{relay.release} / {relay.total}</dd></div>
        <div><dt>{t("±3mm 어긋날 때 대기","Hold at ±3 mm")}</dt><dd>{relay.held} / {relay.total}</dd></div>
      </dl>
      <p>{t("72방향에서는 하차 직전부터 첫 명령까지만 다시 계산했습니다. 두 방향을 처음부터 재시험한 결과 정상 "+relay.normalCount+"건은 하차했고, 200mm 미달까지 포함한 "+relay.offsetCount+"건은 대기했습니다. 대기는 운반 완료에서 제외합니다.",
        "The 72 pairs were retested only from a checkpoint to the exit decision. In two directions tested from the start, "+relay.normalCount+" aligned runs finished and "+relay.offsetCount+" short stops, including 200 mm, waited. Holds do not count as completed trips.")}</p>
      <h4>{t("장애물과 센서 유실","Obstacles and signal loss")}</h4>
      <p>{t("MuJoCo에서 정지 장애물·가림·센서 유실 "+safety.staticStops+"건은 모두 멈췄습니다. 주행 중 횡단 장애물이 지나간 "+safety.resumed+"건은 다시 출발해 진입했고, 계속 막히거나 신호가 끊긴 "+safety.movingStops+"건은 멈췄습니다.",
        "In MuJoCo, the carrier stopped in "+safety.staticStops+" stationary obstacle, occlusion and sensor-loss trials. It resumed and entered after "+safety.resumed+" crossings and stopped in "+safety.movingStops+" persistent blockages or signal losses.")}</p>
      <h4>{t("L40S에서 같은 제어기 검증","Same controller on the L40S")}</h4>
      <p>{t("PhysX에서는 열린 승강기 "+gpu.arrived+"건에 진입하고 장애물 앞 "+gpu.held+"건에서 대기했습니다. 네 모듈과 TV를 한 강체로 계산했으므로 짐의 밀림은 분리된 MuJoCo 모형에서 확인했습니다.",
        "PhysX recorded "+gpu.arrived+" entries into open lifts and "+gpu.held+" obstacle stops. PhysX treated the TV and modules as one body. Load movement was evaluated separately with the multi-body MuJoCo model.")}</p>
    </div>}
    <footer>{t("모형 기반 연구 · 실물 안전성 미검증","Simulation research · Field safety unverified")}</footer>
  </section>;
}
