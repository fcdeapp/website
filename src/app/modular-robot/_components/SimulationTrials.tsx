"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { popPanel } from "./Motion";
import s from "./SimulationTrials.module.css";
import TrialVersion,{latestTrial,type TrialKey} from "./TrialVersion";
import Study1230 from "./Study1230";
import Study1233 from "./Study1233";
import FollowUp from "./FollowUp";
import Study1232C from "./Study1232C";
import Study1232,{HardwareLink} from "./Study1232";
import Study1225 from "./Study1225";
import Study1224 from "./Study1224";
import Study1223 from "./Study1223";
import HistoricalReview, {HistoricalStatus} from "./HistoricalReview";

function Record({ id, engine, title, status, children, active, onToggle }: {
  id: string; engine: string; title: string; status: string; children: ReactNode; active: boolean; onToggle: () => void;
}) {
  const reduce = useReducedMotion();
  return <section className={s.record}>
    <button type="button" id={id+"-toggle"} className={s.toggle} onClick={onToggle}
      aria-expanded={active} aria-controls={id+"-content"}>
      <span className={s.engine}>{engine}</span>
      <span className={s.name}>{title}</span>
      <span className={s.status}>{status}</span>
      <ChevronDown size={17} aria-hidden="true" className={s.arrow} />
    </button>
    <AnimatePresence initial={false}>
      {active && <motion.div className={s.expand} {...popPanel(reduce)}>
        <div id={id+"-content"} role="region" aria-labelledby={id+"-toggle"} className={s.details}>{children}</div>
      </motion.div>}
    </AnimatePresence>
  </section>;
}

function ArchiveEntry(props:Parameters<typeof Record>[0]){
  return <Record {...props} id={"archive-"+props.id}/>;
}

export function TrialArchive1230({en}:{en:boolean}){
  return <div id="v1230" className={s.trials}><Study1230 en={en} record={Record}/></div>;
}

export default function SimulationTrials({ lang }: { lang: "ko" | "en" }) {
  const en=lang==="en";
  const [version,select]=useState<TrialKey>(latestTrial);
  return <article className={s.trials}>
    <TrialVersion en={en} value={version} onChange={select} archive/>
    <div key={version} data-active-trial={version}>
      {version==="v1233-a"&&<Study1233 en={en} edition="a"/>}
      {version==="v1233-b"&&<Study1233 en={en} edition="b"/>}
      {version==="v1233-c"&&<Study1233 en={en} edition="c"/>}
      {version==="v1233-d"&&<Study1233 en={en} edition="d"/>}
      {version==="v1232"&&<Study1232 en={en} anchor={false} edition="a"/>}
      {version==="v1232-c"&&<Study1232C en={en} anchor={false}/>}
      {version==="v1232-b"&&<Study1232 en={en} anchor={false} edition="b"/>}
      {(version==="v1232-d"||version==="v1233")&&<FollowUp en={en} version={version} anchor={false}/>}
      {version==="v1231"&&<HardwareLink en={en}/>}
      {version==="v1230"&&<Study1230 en={en} record={ArchiveEntry}/>}
      {version==="v1225"&&<Study1225 en={en} archive/>}
      {version==="v1224"&&<Study1224 en={en} archive/>}
      {version==="v1223"&&<Study1223 en={en} archive/>}
      {version==="v1222"&&<WasherTrial lang={lang} archive/>}
    </div>
  </article>;
}

export function WasherTrial({lang,archive=false}:{lang:"ko"|"en";archive?:boolean}){
  const Entry=archive?ArchiveEntry:Record;
  const t = (ko: string, en: string) => lang === "ko" ? ko : en;
  const [active, setActive] = useState<string | null>("mujoco");
  const [frame, setFrame] = useState(0);
  const choice = (id: string) => ({active:active===id,onToggle:()=>setActive(active===id?null:id)});
  const captures = [
    ["descent", t("출발지 승강기", "Origin elevator"), 16],
    ["loading", t("트럭 상차", "Truck loading"), 12],
    ["unloading", t("트럭 하차", "Truck unloading"), 9],
    ["arrival", t("도착층 반입", "Delivery floor"), 31],
  ] as const;
  const rows = [
    ["drive-original",t("기존 모델", "Original port"), "1.18 s", "60.1 mm"],
    ["drive-contact-fixed",t("고정띠 접촉 복구", "Strap contact restored"), "1.33 s", "61.6 mm"],
    ["solver-friction",t("솔버 반복 255/32 · 마찰 2배", "Solver iterations 255/32 · 2× friction"), "0.69 s", "60 mm"],
    ["stiffness-1e5",t("접촉 강성 10⁵ N/m", "Contact stiffness 10⁵ N/m"), "0.12 s", t("바퀴 접촉으로 중단", "Wheel contact stop")],
    ["stiffness-1e6",t("접촉 강성 10⁶ N/m", "Contact stiffness 10⁶ N/m"), "1.15 s", "61 mm"],
    ["stiffness-1e7",t("접촉 강성 10⁷ N/m", "Contact stiffness 10⁷ N/m"), "1.16 s", "61 mm"],
  ];
  return <div className={archive?undefined:s.trials} id={archive?undefined:"v1222"}>
    <header className={s.header}>
      <h4>{t("F038 세탁기 운반", "F038 washer transport")}</h4>
      <p>{t("방배그랑자이 → 한남더힐 · v1.2.22 · 2026.12.19", "Bangbae Grand Xi → Hannam The Hill · v1.2.22 · 19 Dec 2026")}</p>
    </header>
    <HistoricalReview en={lang==="en"} defaultGroup="f038" groupPrefix="f038"/>
    <Entry id="trial-mujoco" engine="MuJoCo" title={t("한남 승강기 반입", "Hannam elevator entry")}
      status={t("물리 시험 · 작업자 보조 조건 통과", "Physics run · passed with operator assistance")} {...choice("mujoco")}>
      <p><HistoricalStatus group="f038" id="hannam-original" en={lang==="en"}/></p>
      <dl className={s.facts}><div><dt>{t("출입문 부재 최소 여유", "Minimum door clearance")}</dt><dd>51.2 mm</dd></div>
      <div><dt>{t("승강기 내부 바닥 지지", "Cabin floor support")}</dt><dd>{t("672 제어 주기", "672 control ticks")}</dd></div></dl>
      <p>{t("같은 경로에서 카문 쪽 벽을 60mm 안으로 옮기자 세탁기가 벽과 접촉했습니다. 제어기는 약 813N에서 정지했습니다.", "Moving the wall beside the cab door 60 mm inward led to a washer–wall contact. The controller stopped at about 813 N.")}</p>
      <p>{t("별도 상·하차 시험: 정차한 5톤 트럭에서 상차, 5초 정차, 하차를 이어서 계산했습니다.", "Separate loading test: a stationary 5-ton truck, followed through loading, a five-second stop, and unloading.")}</p>
      <p>{t("벽 대조","Wall comparison")}: <HistoricalStatus compact group="f038" id="hannam-wall-minus60" en={lang==="en"}/> · {t("정차 트럭","Stationary truck")}: <HistoricalStatus compact group="f038" id="stationary-truck" en={lang==="en"}/></p>
    </Entry>
    <Entry id="trial-usd" engine="Isaac Sim · USD" title={t("방배→한남 자세 재생", "Bangbae–Hannam pose replay")}
      status={t("원본 6,591개 중 165개 자세 렌더링", "165 of 6,591 poses rendered")} {...choice("usd")}>
      <p>{t("MuJoCo 자세 기록을 USD로 옮긴 뒤 위치와 방향을 다시 읽었습니다. 위치 차이는 0mm, 각도 차이는 최대 0.004°였습니다.", "After transferring the MuJoCo poses to USD, readback showed 0 mm position error and at most 0.004° of angular error.")}</p>
      <p><HistoricalStatus group="f038" id="usd-replay" en={lang==="en"}/></p>
      <div className={s.shots} aria-label={t("재생 장면 선택", "Replay frame selection")}>
        {captures.map(([key,label])=><button type="button" key={key} aria-pressed={key===captures[frame][0]} onClick={()=>setFrame(captures.findIndex(c=>c[0]===key))}>{label}</button>)}
      </div>
      <figure className={s.capture}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={"/modular-robot/simulation-trials/f038/"+captures[frame][0]+".jpg"} alt={captures[frame][1]} width={640} height={480} loading="lazy" />
        <figcaption>{captures[frame][1]} · {t("표본 "+captures[frame][2]+"장 중 마지막 프레임", "Last of "+captures[frame][2]+" sampled frames")}</figcaption>
      </figure>
    </Entry>
    <Entry id="trial-physx" engine="Isaac Sim · PhysX" title={t("한남 반입 주행: 고정띠 접촉 전후", "Hannam entry: strap contact A/B")}
      status={t("물리 시험 · 두 주행 모두 기록 종료", "Physics run · both records end before arrival")} {...choice("physx")}>
      <p>{t("고정띠로 묶인 부품 사이의 접촉을 복구하자 0.6초 정지 시험의 최대 추종 오차가 21.5→9.2mm로 줄었습니다. 두 주행 기록은 경로 편차가 약 60mm에 이른 지점에서 끝납니다. 그 뒤 도착이나 하중 인계는 확인할 수 없습니다.", "Restoring contact between strap-connected bodies reduced peak tracking error in the 0.6-second hold from 21.5 to 9.2 mm. Both driving records end at about 60 mm of path deviation. Later arrival and load transfer are not documented.")}</p>
      <table className={s.table}><thead><tr><th scope="col">{t("시험 조건", "Trial condition")}</th><th scope="col">{t("중단 시점", "Time to stop")}</th><th scope="col">{t("경로 편차·종료 사유", "Path deviation or termination cause")}</th></tr></thead>
        <tbody>{rows.map(([id,condition,time,result])=><tr key={id}><th scope="row">{condition}</th><td>{time}</td><td>{result} · <HistoricalStatus compact group="f038" id={id} en={lang==="en"}/></td></tr>)}</tbody>
      </table>
    </Entry>
  </div>;
}
