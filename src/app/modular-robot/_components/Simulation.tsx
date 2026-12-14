"use client";

import {useEffect,useRef,useState} from "react";
import {BookOpen, ChartNoAxesColumn, List, Truck} from "lucide-react";
import Help from "./Help";
import facts from "../_data/v125.json";
import release from "../_data/current";
import trials from "../../../../public/modular-robot/journey/v125/replay.json";
import IslandDock from "./IslandDock";
import {ReplayPanel} from "./Journey";
import s from "../robot.module.css";

type Site=keyof typeof trials.cases;
export default function Simulation({lang}:{lang:"ko"|"en"}) {
  const en=lang==="en";
  const t=(ko:string,english:string)=>en?english:ko;
  const [site,select]=useState<Site>("jamsil");
  const [ready,setReady]=useState(false);
  const root=useRef<HTMLElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const record=trials.cases[site];
  const stats=release.totals;
  const name=(id:string)=>en?id.replaceAll("_"," "):release.sites.find(r=>r.site===id)?.name;
  useEffect(()=>{
    const watch=new IntersectionObserver(entries=>{
      if (entries.some(e=>e.isIntersecting)) {setReady(true);watch.disconnect();}
    },{rootMargin:"400px"});
    watch.observe(root.current!);
    return ()=>watch.disconnect();
  },[]);
  const metrics=<dl className={s.scenarioMetrics}>
    <dt>{t("시험 시간","Trial duration")}</dt><dd>{record.physics_s.toFixed(2)} s</dd>
    <dt>{t("침대 후단과 문 중심면 거리","Trailing edge past door")}</dt><dd>{Math.round(record.trailing_edge_past_door_m*1000)} mm</dd>
    <dt>{t("휠 하나의 최대 수직력","Peak single wheel force")}</dt><dd>{record.peakWheel.toFixed(2)} N</dd>
    <dt>{t("최대 인양력","Peak lift force")}</dt><dd>{record.peak_lift_N.toFixed(1)} N</dd>
    <dt>{t("최대 회전 토크","Peak roll torque")}</dt><dd>{record.peak_roll_Nm.toFixed(2)} N·m</dd>
    <dt>{t("최대 기울기","Peak tilt")}</dt><dd>{record.max_roll_deg.toFixed(2)}°</dd>
    <dt>{t("바닥에 닿은 최소 모듈 수","Minimum modules touching floor")}</dt><dd>{record.minSupport} / 4</dd>
  </dl>;
  const table=<div className={s.tableScroll}><table className={s.latestTable}>
    <caption>{t("단지를 선택하면 해당 시험을 3D로 엽니다. 후단 위치가 음수면 침대가 문을 다 빠져나오지 못했습니다.","Select a site to open its replay. Negative distances indicate the bed did not fully clear the doorway.")}</caption>
    <thead><tr>{[t("단지","Site"),"v1.2.4","v1.2.5",t("이격 하한","Clearance"),t("후단 위치","Trailing edge"),t("진입·전개","Truck access")].map(c=><th key={c}>{c}</th>)}</tr></thead>
    <tbody>{release.sites.map(row=>{
      const result=trials.cases[row.site as Site];
      const label=(status:string)=>status==="BEDROOM_EXIT"?t("통과","Passed"):t("정지","Stopped");
      return <tr key={row.site}>
        <th scope="row"><button aria-pressed={site===row.site} onClick={()=>{select(row.site as Site);stage.current?.scrollIntoView({block:"start"});}}>{name(row.site)}</button></th>
        <td>{label(row.prior_indoor)}</td><td>{label(row.indoor)}</td><td>{row.clearance_mm} mm</td>
        <td>{Math.round(result.trailing_edge_past_door_m*1000)} mm</td><td>{row.inbound_trucks.length} / 5</td>
      </tr>;
    })}</tbody></table></div>;
  const {bridge}=facts;
  const loading=<>
    <h3>{t("적재함 진입 시험","Cargo ramp trials")}</h3>
    <div className={s.truckStats}>
      <span>{t("경사판","Ramp")} <strong>{bridge.bridge}/16</strong></span>
      <span>{t("노출 문턱","Exposed sill")} <strong>{bridge.sill}/16</strong></span>
      <span>{t("가상 평면","Flat control")} <strong>{bridge.flat}/16</strong></span>
    </div>
    <p>{t("저중심 시험물의 앞다리가 바퀴보다 먼저 경사판에 닿았습니다. 봉고Ⅲ의 12건은 시작 지지 길이가 부족해 계산에서 제외했습니다. 가상 평면은 경사판과 문턱을 제거한 비교 조건입니다.","The low-centre load contacted the ramp before the wheels reached it. Twelve Bongo III cases lacked starting support. The flat control excludes both ramp and sill.")}</p>
  </>;
  const scope=<>
    <h3>{t("반출 판정과 지지 상태","Exit criterion and support")}</h3>
    <p>{t("후단이 문 중심면을 120 mm 넘으면 통과입니다. 초기 99 ms를 제외하고 건조 조건에서 네 모듈이 모두 바닥을 떠난 시간은 총 14 ms, 마모 보정 시 25 ms였습니다.","The trailing edge must pass the doorway plane by 120 mm. After the initial 99 ms, all four pods lost support for 14 ms in dry trials and 25 ms with wear compensation.")}</p>
    <p className={s.latestNote}>{t("문 통과, 차량 진입, 적재는 독립 시험입니다. 200 kg은 목표 하중이며 저중심 200 kg 벤치 시험은 16건 중 9건이 통과했습니다.","Doorway, access and loading trials are independent. The 200 kg target passed nine of sixteen low-centre bench trials.")}</p>
  </>;
  return <section id="bed-trials-125" className={s.section} ref={root}>
    <div className={s.sectionHeading} data-reveal>
      <h2>{t("침대를 세우면 좁은 방문을 지날 수 있을까요?","Can a bed fit through a narrow doorway upright?")}</h2>
      <span>{t("침실 반출 시뮬레이션","Bedroom exit simulation")}</span>
    </div>
    <p className={s.latestNote}>{t(`68.96 kg 침대와 매트리스를 세워 기본형으로 ${stats.indoors}곳 중 ${stats.bedroom_exit}곳에서 방문을 통과했습니다. 승강기 탑승은 이사 경로에 넣은 예시로, 실제 현장의 문 폭과 내부 깊이는 별도로 확인해야 합니다.`,
      `With the 68.96 kg bed and mattress upright, the standard rig cleared ${stats.bedroom_exit} of ${stats.indoors} doorways. Lift boarding is illustrative. The lift doorway and cabin depth need separate checks on site.`)}</p>
    <Help label={t("버전별 차이와 시험 조건","What changed and trial conditions")}>
      <p>{t("시뮬레이션 연구 버전","Simulation revision")} {release.version}</p>
      <p>{t("구동 휠 폭을 40 mm로 바꾸면서 차체 전체 폭이 614 mm에서 658 mm로 늘어 잠실과 원베일리에서 멈췄습니다. 두 단지 모두 338 mm 열 간격의 좁은 차체로는 통과했습니다.","40 mm wheels increased overall width from 614 to 658 mm. The standard rig stopped at Jamsil and One Bailey. Both passed with the 338 mm compact configuration.")}</p>
      <p>{t("젖음 3/9, 마모 0/9, 마모 보정 3/9입니다. 트럭 진입과 하역장 경로는 v1.2.4의 독립 시험입니다.","Wet 3/9, worn 0/9, compensated 3/9. Truck access and loading area paths are independent v1.2.4 tests.")}</p>
      <p>{t("사다리차는 48건 중 44건에서 창 높이에 도달했지만 수평 오차 20 mm 이내에 든 사례는 없었습니다.","Ladders reached window height in 44 of 48 tests. None met the 20 mm alignment tolerance.")}</p>
    </Help>
    <div className={s.truckStats}>
      <span>{t("침실 반출 · 건조","Bedroom exit · dry")} <strong>{stats.bedroom_exit}/{stats.indoors}</strong></span>
      <span>{t("트럭 진입·전개","Access and deployment")} <strong>{stats.inbound_clear}/{stats.inbound}</strong></span>
      <span>{t("하역장 접근·전개","Local approach")} <strong>{stats.local_dock}/{stats.local}</strong></span>
      <span>{t("사다리차 창 정렬","Window alignment")} <strong>{facts.reach.aligned}/{facts.reach.placements}</strong></span>
      <span>{t("기본 시험","Bench tests")} <strong>{release.bench.passed}/{release.bench.count}</strong></span>
    </div>
    <IslandDock label={t("연구 도구","Research tools")} items={[
      {id:"sites",label:t("단지 비교","Site comparison"),icon:<List size={19}/>,content:table},
      {id:"metrics",label:name(site)+" "+t("기본형 측정값","standard readings"),icon:<ChartNoAxesColumn size={19}/>,content:metrics},
      {id:"loading",label:t("경사판 시험","Ramp trials"),icon:<Truck size={19}/>,content:loading},
      {id:"scope",label:t("판정 기준","Criteria"),icon:<BookOpen size={19}/>,content:scope},
    ]}/>
    <div ref={stage} id="motion-125" style={{scrollMarginTop:100,minHeight:380}}>
      {ready&&<ReplayPanel key={site} lang={lang} showcase="replay" recordSite={site} setRecordSite={id=>select(id as Site)} hardware={false} initialFrame={557} study/>}
    </div>
  </section>;
}
