"use client";

import { useState } from "react";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import run from "../_data/v1223.json";
import s from "./study1223.module.css";

const labels: Record<string, [string, string]> = {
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
const totals = run.summary;
const count = (n: number) => n.toLocaleString("en-US");
const mm = (value: number | null) => value === null ? "—" : value.toFixed(2);
type Pair = { from: string; to: string };
const stages = run.directions.filter(d => d.staged !== "UNTESTED");
const aligned = stages.filter(d => d.staged === "PARTIAL_STAGES_ONLY");
const example = {from:"bangbae_grand_xi",to:"hannam"};

export default function Study1223({en, initial, archive=false}: {en:boolean; initial?:Pair; archive?:boolean}) {
  const t = (ko:string, english:string) => en ? english : ko;
  const [view,setView] = useState(archive ? 2 : 0);
  const [pair,setPair] = useState<Pair>(() => initial && run.directions.some(d=>d.from===initial.from && d.to===initial.to) ? initial : example);
  const row = run.directions.find(d=>d.from===pair.from && d.to===pair.to)!;
  const swap = () => setPair({from:pair.to,to:pair.from});
  const site = (key:string) => labels[key][+en];
  const select = (side:keyof Pair) => (
    <label className={s.selector}>{side==="from" ? t("출발 단지","Origin") : t("도착 단지","Destination")}
      <span>
        <select data-site={side} value={pair[side]} onChange={e=>{
          const next=e.currentTarget.value;
          if(next===pair[side==="from"?"to":"from"]) swap();
          else setPair({...pair,[side]:next});
        }}>
          {run.sites.map(id=><option key={id} value={id}>{site(id)}</option>)}
        </select>
        <ChevronDown size={15} aria-hidden="true"/>
      </span>
    </label>
  );
  const outcome = row.staged==="UNTESTED"
    ? t("이 방향에서는 세탁기 단계 시험을 실행하지 않았습니다.","The staged washer trial was not run in this direction.")
    : row.staged==="STAGE_FAILURE"
    ? t("원베일리에서 장비 반입 경로를 확보하지 못했습니다. 별도 반출 시험도 현관 단차에 닿아 73.87초에 중단했습니다.","No approach for the empty equipment was found. A separate pickup run stopped at the One Bailey threshold after 73.87 s.")
    : row.kit
    ? t("세탁기 받침 회수까지 구간별로 확인했습니다. 빈 장비 반입은 형상만 검사했고, 작업자가 고정 끈을 풀었습니다.","The staged washer test reached support withdrawal. Empty equipment access was checked geometrically. An operator released the straps.")
    : t("세탁기 받침 회수는 확인했습니다. 타워팰리스에서 빈 장비 두 대의 진입 경로를 찾지 못해 별도 시험으로 남겼습니다.","Washer supports were withdrawn in a separate trial. The search for two empty equipment paths at Tower Palace reached its limit.");
  const title=t("아홉 단지의 운반 시험","Transport tests across nine sites");
  const trials=[
    [t("TV 승강기 탑승·후진 하차","TV lift entry and reverse exit"),totals.shuttleBefore+" → "+totals.shuttleAfter+" / "+run.shuttle.length,
      t("조향을 초당 0.65에서 0.30라디안으로 늦췄습니다. TV를 미리 싣고 같은 층에서 문을 열어 둔 조건입니다.","Steering slowed from 0.65 to 0.30 rad/s. The TV was preloaded and the lift doors stayed open on one floor.")],
    [t("세탁기 받침 회수","Washer support withdrawal"),"1 → "+aligned.length+" / "+aligned.length,
      t("하역까지 도달한 세 경로에서 바퀴를 정렬하고 회전 방향을 보정했습니다. 원베일리 출발 시험은 현관에서 멈췄습니다.","Steering alignment and drive direction were corrected on the three paths that reached unloading. The fourth run stopped at the One Bailey entrance.")],
    [t("TV 트럭 도크 왕복","TV dock round trip"),totals.dockPass+" / "+totals.dockTrials,
      t("포터Ⅱ와 봉고Ⅲ에서 건조·젖음·마모 조건을 시험했습니다. 이상적인 센서에서도 최대 기울기 "+totals.peakTilt.toFixed(3)+"°는 한계 2°에 근접했습니다.","Porter II and Bongo III each ran on dry, wet and worn tyres. Even with ideal sensors, peak tilt reached "+totals.peakTilt.toFixed(3)+"° against a 2° limit.")],
    [t("센서 오차를 넣은 도크 왕복","Dock runs with sensor error"),(totals.biasPass+totals.fusedPass)+" / 8",
      t("자이로 편향 ±0.05°/s와 30 ms 지연을 넣자 4건 모두 기울기 한도를 넘었습니다. 가속도계 보정 후에도 4건 모두 초과했습니다.","All four trials with ±0.05°/s gyro bias and 30 ms delay exceeded the tilt limit. All four accelerometer-corrected trials also exceeded it.")],
  ];
  return <section id={archive?"simulation-1223":"v1223"} className={s.study} aria-label={title} data-trial-version={run.version}>
    <header className={s.head}>
      <div className={s.kicker}>v{run.version} &nbsp; / &nbsp; 2026.12.20 &nbsp; / &nbsp; {t("시뮬레이션","Simulation")}</div>
      <h3>{title}</h3>
      <p>{t("승강기 진입과 하역을 구간별로 시험했습니다. 두 단지의 지상층과 도로가 연속으로 연결되지 않아 전 구간 자율 이사는 아직 실행하지 못했습니다.","Lift entry and unloading were tested separately. The ground floors and road are not connected in one model, so no end-to-end autonomous move was run.")}</p>
    </header>
    <div className={s.views} role="group" aria-label={t("결과 보기","Results view")}>
      {[t("단지별 후보","Routes"),t("구간 시험","Stages"),t("엔진 비교","Engines")].map((text,i)=>
        <button type="button" key={i} aria-pressed={view===i} onClick={()=>setView(i)}>{text}</button>)}
    </div>
    {view===0 && <div className={s.pane}>
      <div className={s.overview}>
        <div><b>{count(totals.screens)}</b>{t("선별한 조합","Combinations screened")}</div>
        <div><b>{totals.netDirections} <small>/ {run.directions.length}</small></b>{t("후보가 있는 방향","Directions with candidates")}</div>
        <div><b>{totals.net}</b>{t("순중량·인양 기록 확인","With mass and lift evidence")}</div>
      </div>
      <div className={s.controls}>{select("from")}<button type="button" onClick={swap} aria-label={t("출발지와 도착지 바꾸기","Swap origin and destination")}><ArrowLeftRight size={17}/></button>{select("to")}</div>
      <div aria-live="polite" aria-atomic="true" className={s.readout} data-route={row.from+"-"+row.to}>
        <strong>{site(row.from)} → {site(row.to)}</strong>
        <p>{t("100품목 중 양쪽 통로와 차량 조건에 맞는 품목은 "+row.portal+"종입니다. 순중량과 보조 인양 성공 기록까지 확인한 후보는 "+row.net+"종입니다.",
          "Of 100 items, "+row.portal+" fit both sites and a common truck. "+row.net+" also have a recorded net mass and a successful assisted lift.")}</p>
        <p>{outcome}</p>
      </div>
      <p className={s.note}>{t("후보 수는 형태와 이전 시험 기록을 대조한 값입니다. 목적지의 반출 경로를 역방향으로 가정했습니다.","Counts come from geometry and prior records. Destination access assumes the outbound path can be reversed.")}</p>
    </div>}
    {view===1 && <div className={s.pane}>
      <p className={s.note}>{t("각 행은 조건별 통과 건수입니다. 화살표는 개선 전후를 나타냅니다.","Pass counts by test. Arrows show the change after the revision.")}</p>
      <dl className={s.rows}>{trials.map(([label,value,note],i)=><div key={label}><dt>{label}</dt><dd className={i===3?s.alert:undefined}>{value}</dd><dd>{note}</dd></div>)}</dl>
      <details><summary>{t("단지별 TV 승강기 시험","Lift results by site")}</summary>
        <table className={s.table}><thead><tr>{[t("단지","Site"),t("조향 개선 전","Before"),t("개선 후","After"),t("문 쪽 여유","Front gap")].map(n=><th scope="col" key={n}>{n}</th>)}</tr></thead>
          <tbody>{run.shuttle.map(d=><tr key={d.site}><th scope="row">{site(d.site)}</th>{[d.before,d.after].map((ok,i)=><td key={i} className={!ok?s.alert:undefined}>{ok?t("통과","Pass"):t("미달","Fail")}</td>)}<td>{d.frontMm.toFixed(1)} mm</td></tr>)}</tbody>
        </table>
      </details>
    </div>}
    {view===2 && <div className={s.pane}>
      <h4>{t("한남 승강기 하차 · F038 세탁기","Hannam lift exit · F038 washer")}</h4>
      <p className={s.note}>{t("같은 초기 상태와 경로로 계산했습니다. 위치 오차 한계는 프레임과 세탁기 각각 20 mm입니다.","Both engines used the same initial state and path. Frame and washer position errors must each stay within 20 mm.")}</p>
      <table className={s.table}><thead><tr>{[t("엔진·조건","Engine and test"),t("프레임","Frame"),t("세탁기","Washer"),t("위치 판정","Position")].map(n=><th key={n} scope="col">{n}</th>)}</tr></thead>
        <tbody>{run.exit.map((d,i)=><tr key={d.case}><th scope="row">{d.engine}<small>{[t("기본","Base"),t("정차 연장","Longer hold"),t("감속","Slower exit")][i%3]}</small></th><td>{mm(d.frameMm)}</td><td>{mm(d.itemMm)}</td><td className={!d.passed?s.alert:undefined}>{d.itemMm===null?t("중단","Stop"):d.passed?t("통과","Pass"):t("미달","Fail")}</td></tr>)}</tbody>
      </table>
      <p className={s.note}>{t("단위는 mm입니다. L40S의 PhysX 감속 시험은 12.45초에 타이어와 바닥의 접촉 깊이가 7.87 mm로 기록돼 중단됐습니다. 대시는 종료 위치가 없는 경우입니다.","Errors in mm. PhysX on the L40S reported 7.87 mm tyre penetration at the floor and stopped at 12.45 s in the slower trial. Dashes mark missing end positions.")}</p>
    </div>}
    <footer>{t("모형 기반 연구 · 실물 안전성 미검증","Simulation research · Field safety unverified")}</footer>
  </section>;
}
