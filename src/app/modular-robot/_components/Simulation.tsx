"use client";

import {useEffect,useRef,useState} from "react";
import {BookOpen, ChartNoAxesColumn, List, Truck} from "lucide-react";
import release from "../_data/v124.json";
import trials from "../../../../public/modular-robot/journey/v124/replay.json";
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
  const previous=release.prior_totals;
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
    <dt>{t("최대 인양력","Peak lift force")}</dt><dd>{record.peak_lift_N.toFixed(1)} N</dd>
    <dt>{t("최대 회전 토크","Peak roll torque")}</dt><dd>{record.peak_roll_Nm.toFixed(2)} N·m</dd>
    <dt>{t("최대 기울기","Peak tilt")}</dt><dd>{record.max_roll_deg.toFixed(2)}°</dd>
    <dt>{t("바닥에 닿은 최소 모듈 수","Minimum modules touching floor")}</dt><dd>{record.minSupport} / 4</dd>
  </dl>;
  const table=<div className={s.tableScroll}><table className={s.latestTable}>
    <caption>{t("단지를 선택하면 해당 시험을 3D로 엽니다. 후단 위치가 음수면 침대가 문을 다 빠져나오지 못했습니다.","Select a site to open its replay. Negative distances indicate the bed did not fully clear the doorway.")}</caption>
    <thead><tr>{[t("단지","Site"),"v1.2.3","v1.2.4",t("이격 하한","Clearance"),t("후단 위치","Trailing edge"),t("진입·전개","Truck access")].map(c=><th key={c}>{c}</th>)}</tr></thead>
    <tbody>{release.sites.map(row=>{
      const result=trials.cases[row.site as Site];
      const label=(status:string)=>status==="BEDROOM_EXIT"?t("통과","Passed"):t("정지","Stopped");
      return <tr key={row.site}>
        <th scope="row"><button aria-pressed={site===row.site} onClick={()=>{select(row.site as Site);stage.current?.scrollIntoView({block:"start"});}}>{name(row.site)} ↓</button></th>
        <td>{label(row.prior_indoor)}</td><td>{label(row.indoor)}</td><td>{row.clearance_mm} mm</td>
        <td>{Math.round(result.trailing_edge_past_door_m*1000)} mm</td><td>{row.inbound_trucks.length} / 5</td>
      </tr>;
    })}</tbody></table></div>;
  const {stats:bridge}=release.bridge;
  const loading=<>
    <h3>{t("적재함 진입 시험","Cargo ramp trials")}</h3>
    <div className={s.truckStats}>
      <span>{t("경사판","Ramp")} <strong>{bridge.bridge.passes}/16</strong></span>
      <span>{t("노출 문턱","Exposed sill")} <strong>{bridge.sill.passes}/16</strong></span>
      <span>{t("가상 평면","Flat control")} <strong>{bridge.flat.passes}/16</strong></span>
    </div>
    <p>{t("저중심 시험물의 앞다리가 바퀴보다 먼저 경사판에 닿았습니다. 봉고Ⅲ의 12건은 시작 지지 길이가 부족해 계산에서 제외했습니다. 가상 평면은 경사판과 문턱을 제거한 비교 조건입니다.","The low-centre load contacted the ramp before the wheels reached it. Twelve Bongo III cases lacked starting support. The flat control excludes both ramp and sill.")}</p>
  </>;
  const scope=<>
    <h3>{t("반출 판정과 지지 상태","Exit criterion and support")}</h3>
    <p>{t("침대와 운반 장치의 후단이 문 중심면을 120 mm 넘으면 통과입니다. 압구정에서는 1 ms 동안 모든 모듈이 바닥과 떨어졌습니다. 방배와 잠실은 한 모듈만 닿은 순간이 있어 지지 안정성은 확인되지 않았습니다.","The trailing edge must pass the door plane by 120 mm. All modules lost floor contact for 1 ms at Apgujeong. Single-module contact occurred at Bangbae and Jamsil. Stability remains unresolved.")}</p>
    <p className={s.latestNote}>{t("문 통과, 차량 진입, 적재는 독립 시험입니다. 200 kg은 목표 하중이며 저중심 200 kg 벤치 시험은 16건 중 9건이 통과했습니다.","Doorway, access and loading trials are independent. The 200 kg target passed nine of sixteen low-centre bench trials.")}</p>
  </>;
  return <section id="latest" className={s.section} ref={root}>
    <div className={s.sectionHeading} data-reveal>
      <span>v{release.version} · {t("시뮬레이션","Simulation")}</span><h2>{t("최신 시험 결과","Latest trial results")}</h2>
    </div>
    <p className={s.sectionLede}>{t("잠실에서는 시작 자세와 방문 정렬을 조정해 침대 후단이 문을 184 mm 지났습니다. 원베일리의 5톤 트럭은 나뭇가지와 간섭이 예상돼 기준 경로에서 멈췄습니다.","At Jamsil, alignment changes let the trailing edge clear the doorway by 184 mm. At One Bailey, the five-tonne truck stopped before a tree crown on the reference route.")}</p>
    <div className={s.truckStats}>
      <span>{t("침실 반출","Bedroom exit")} <strong>{previous.bedroom_exit} → {stats.bedroom_exit}/{stats.indoors}</strong></span>
      <span>{t("트럭 진입·전개","Access and deployment")} <strong>{previous.inbound_clear} → {stats.inbound_clear}/{stats.inbound}</strong></span>
      <span>{t("하역장 접근·전개","Local approach")} <strong>{stats.local_dock}/{stats.local}</strong></span>
      <span>{t("기본 시험","Bench tests")} <strong>{release.bench.passed}/{release.bench.count}</strong></span>
    </div>
    <IslandDock label={t("연구 도구","Research tools")} items={[
      {id:"sites",label:t("단지 비교","Site comparison"),icon:<List size={19}/>,content:table},
      {id:"metrics",label:name(site)+" "+t("측정값","measurements"),icon:<ChartNoAxesColumn size={19}/>,content:metrics},
      {id:"loading",label:t("경사판 시험","Ramp trials"),icon:<Truck size={19}/>,content:loading},
      {id:"scope",label:t("판정 기준","Criteria"),icon:<BookOpen size={19}/>,content:scope},
    ]}/>
    <div ref={stage} id="motion" style={{scrollMarginTop:100,minHeight:380}}>
      {ready&&<ReplayPanel key={site} lang={lang} showcase="replay" recordSite={site} setRecordSite={id=>select(id as Site)} hardware={false} initialFrame={557} study/>}
    </div>
  </section>;
}
