"use client";

import {useEffect,useState} from "react";
import {ArrowRight,ArrowRightLeft,Check,Pause,ChevronDown} from "lucide-react";
import Image from "next/image";
import {names} from "../_data/siteNames";
import {getSeries,latest,routeData,runOf,trialUrl} from "../_data/moveSeries";
import progress from "../_data/progress1233.json";
import review from "../_data/review1232.json";
import CrossingTrace from "./CrossingTrace";
import {RecordPlayer,type Run} from "./Move1230";
import orders from "../_data/orders1232a.json";
import {inDollars,useRate} from "./exchange";
import m from "./move.module.css";
import s from "./study1232.module.css";

type Pair={from:string; to:string};
const series=getSeries(latest);
const sites=Object.keys(names).filter(id=>series.lifts[id]);
const local=(en:boolean)=>(ko:string,eng:string)=>en?eng:ko;
const site=(id:string,en:boolean)=>names[id][en?1:0];
const item=(id:string,en:boolean)=>{
  const found=series.loads.find(x=>x.id===id);
  return (en?found?.en:found?.ko)??id;
};
const groups=review.groups;
const trials=Object.values(groups).reduce((v,g)=>v+g.recorded,0);
const planned=Object.values(groups).reduce((v,g)=>v+g.planned,0);
const language=(en:boolean)=>en?"?lang=en":"";

export function LatestLink({en}:{en:boolean}){
  const t=local(en);
  return <div className={s.summary}>
    <a href="#latest">
      <span>v1.2.33 A–D</span>
      <strong>{t("운반과 고장 대응","Transport and fault response")}</strong>
      <small>{t("운반 인계 · 결속 · 조향 오류 · 제동","Handover, restraints, steering and braking")}</small>
      <ArrowRight aria-hidden size={19}/>
    </a>
    <a href={"/modular-robot/detail/"+language(en)}>
      <span>v1.2.31</span>
      <strong>{t("구동 기판과 외피","Drive boards and enclosure")}</strong>
      <small>{t("설계 렌더 6장 · 부품 원가 추정","Six design renders · parts estimate")}</small>
      <ArrowRight aria-hidden size={19}/>
    </a>
  </div>;
}

export function HardwareLink({en,anchor=false}:{en:boolean;anchor?:boolean}){
  const t=local(en);
  return <a className={s.hardware} id={anchor?"v1231":undefined} href={"/modular-robot/detail/"+language(en)+"#design"}>
    <Image unoptimized src="/modular-robot/hardware-v1231/robot.webp" alt="" width={252} height={162}/>
    <div><small>v1.2.31 · {t("전장 설계","Electronics")}</small>
      <strong>{t("구동 기판 4장과 중앙 허브 1장","Four drive boards and a central hub")}</strong>
      <p>{t("외피, 센서 배치, 전원 배선과 추정 원가를 확인하세요. 실물 주행은 검증 전입니다.",
        "See the enclosure, sensor placement, power connections and estimated cost. Field tests are pending.")}</p>
    </div><ArrowRight size={20} aria-hidden/>
  </a>;
}

function Routes({en,initial}:{en:boolean;initial:Pair}){
  const t=local(en);
  const [pair,setPair]=useState(initial);
  const {from,to}=pair;
  const run=runOf(from,to)!;
  const [selected,select]=useState("");
  const load=selected||run.load;
  const tested=load===run.load;
  const eligible:Record<string,string[]>=progress.eligible;
  const screened=eligible[from+"/"+to]?.includes(load);
  const {limit,actual,status}=routeData(from,to,load);
  const counts=review.preflight.counts;
  const title=(a:string,b:string)=>{
    const r=runOf(a,b)!;
    return site(a,en)+" → "+site(b,en)+" · "+item(r.load,en)+" · "+
      (r.verdict==="delivered"?t("배치 완료","Delivered"):t("계단 앞 정지","Stopped at steps"));
  };
  function change(a:string,b:string){
    setPair({from:a,to:b});
    select("");
  }
  const labels:Record<string,string>={
    home_passage:t("세대 내 통로","Home passage"),lift_door:t("승강기 문 폭","Lift door width"),
    lift_head:t("승강기 문 높이","Lift door height"),lift_width:t("승강기 폭","Cabin width"),
    lift_depth:t("승강기 깊이","Cabin depth"),weight:t("중량","Weight"),
  };
  const entry=series.loads.find(l=>l.id===load)!;
  const blockers=[from,to].flatMap(id=>{
    const reasons=(entry.refused[id]??[]).map(code=>labels[code]);
    if(status==="x"&&series.estates[id]?.stepped)reasons.push(t("출입구 계단","Entrance steps"));
    return reasons.length?[site(id,en)+" · "+reasons.join(", ")]:[];
  });
  const preflight=status==="x"?t("모형 조건에서 보류","Blocked in the model"):
    status==="s"?t("출입구 현장 조사 필요","Entrance survey needed"):t("현장 실측 필요","Measurements needed");
  return <>
    <div className={s.splitNote}>
      <span><b>20</b> {t("양쪽 단지 출입구 모형에서 완료","Finished with both entrances modelled")}</span>
      <span><b>30</b> {t("대표 출입구로 대체해 완료","Finished using representative entrances")}</span>
      <span><b>22</b> {t("계단 앞 정지","Stops at steps")}</span>
    </div>
    <p className={s.splitHint}>{t("대표 출입구를 쓴 완료 30건 중 8건은 단지의 계단 정보를 적용하면 사전 점검에서 보류됩니다.",
      "Eight of the 30 deliveries using representative entrances are blocked in preflight when the known entrance steps are included.")}</p>
    <div className={s.pairPanel}>
      <div className={s.map}>
        <div className={s.legend}>
          <span><i data-pass="yes"><Check size={13}/></i>{t("배치 완료","Delivered")} {groups.whole.delivered}</span>
          <span><i data-pass="no"><Pause size={11}/></i>{t("계단 앞 정지","Stopped at steps")} {groups.whole.stopped}</span>
        </div>
        <div className={s.matrix} data-direction-grid role="group" aria-label={t("행은 출발, 열은 도착 단지","Rows are origins. Columns are destinations.")}>
          <span aria-hidden>{t("출발 ↓","From ↓")}</span>
          {sites.map((id,i)=><span key={id} data-selected={id===to} title={site(id,en)}>{i+1}</span>)}
          {sites.map((a,i)=><div key={a} className={s.row}>
            <span data-selected={from===a}>{i+1} {names[a][en?3:2]}</span>
            {sites.map(b=>a===b?<span key={b} className={s.skip} aria-hidden>·</span>:
              <button key={b} type="button" aria-label={title(a,b)} title={title(a,b)}
                data-pass={runOf(a,b)?.verdict==="delivered"?"yes":"no"}
                aria-pressed={from===a&&to===b} onClick={()=>change(a,b)}>
                {runOf(a,b)?.verdict==="delivered"?<Check aria-hidden size={14}/>:<Pause aria-hidden size={11}/>}
              </button>)}
          </div>)}
        </div>
        <p className={s.hint}>{t("왼쪽 번호가 출발지, 위쪽 번호가 도착지입니다. 칸을 선택하면 그 방향에서 시험한 짐과 결과를 표시합니다.",
          "Read from the row on the left to the numbered column above. Select a cell for its tested load and outcome.")}</p>
      </div>
      <div className={s.readout}>
        <div className={s.pair}>
          {(["from","to"] as const).map((role,i)=><label key={role}>{i?t("도착지","Destination"):t("출발지","Origin")}
            <select value={pair[role]} onChange={e=>i?change(from,e.target.value):change(e.target.value,to)}>
              {sites.map((id,k)=><option key={id} disabled={id===(i?from:to)} value={id}>{k+1} {site(id,en)}</option>)}
            </select>
          </label>)}
          <button type="button" onClick={()=>change(to,from)} aria-label={t("반대 방향 보기","Reverse route")}><ArrowRightLeft size={16}/></button>
        </div>
        <div aria-live="polite" data-direction-record={run.record}>
          <div className={s.ticket}>
            <Image unoptimized src={"/modular-robot/journey/v1230/loads/"+run.load+".webp"} width={88} height={68} alt=""/>
            <div><small>{item(run.load,en)} · {actual.kg} kg {t("장비 포함","with carrier")}</small>
            <strong data-stop={run.expected==="stop"}>{run.verdict==="delivered"?
              t("목적지에 내려놓음","Placed at destination"):t("계단 앞에서 정지","Stopped before steps")}</strong></div>
          </div>
          <p>{run.expected==="stop"?t("계단을 만나면 멈추도록 정한 시험입니다. 목적지까지 운반하지 않았습니다.",
            "This trial required a stop at steps. The load did not reach its destination."):
            !run.place&&routeData(from,to,run.load).status==="x"?t("대표 출입구로 대체한 시험입니다. 이 단지의 계단을 반영하면 사전 점검에서 보류됩니다.","A representative entrance was used. Preflight blocks this route when the known steps are included."):
            run.place?t("양쪽 단지의 지상층 모형을 사용했습니다.","Both endpoints use modelled estate entrances."):
            t("대표 출입구를 쓴 시험입니다. 현장 통과 여부는 미확인입니다.","The route uses a representative entrance. On-site access is unknown.")}</p>
          <dl className={s.metrics}>
            <div><dt>{t("모의 시간","Simulation")}</dt><dd>{run.seconds.toFixed(1)} s</dd></div>
            <div><dt>{t("짐 미끄러짐","Load slip")}</dt><dd>{run.slip_mm?.toFixed(2)??"—"} mm</dd></div>
            <div><dt>{t("배치 오차","Placement")}</dt><dd>{run.verdict==="delivered"&&run.placement_mm!=null?run.placement_mm.toFixed(1)+" mm":"—"}</dd></div>
          </dl>
        </div>
        <a className={s.action} href={trialUrl(en,from,to)}>{t("이 경로의 3D 기록 보기","Open this 3D replay")}<ArrowRight aria-hidden size={17}/></a>
      </div>
    </div>
    <div className={s.preflight}>
      <div><h4>{t("이 경로에서 다른 짐을 옮긴다면","What about other loads on this route?")}</h4>
        <p>{t("13종 × 72방향의 사전 점검표입니다. 운반 시험은 방향별로 한 종류씩 총 7종의 짐을 사용했습니다.",
          "The preflight table covers 13 loads × 72 directions. Each replay tests one load, with seven distinct loads across the routes.")}</p>
      </div>
      <label>{t("사전 점검할 짐","Load to screen")}
        <select value={load} data-preflight-load onChange={e=>select(e.target.value)}>
          {series.loads.map(l=><option key={l.id} value={l.id}>{en?l.en:l.ko}{l.id===run.load?t(" · 재생 기록 있음"," · replay"):""}</option>)}
        </select>
      </label>
      <div className={s.screening} aria-live="polite" data-preflight-state={status}>
        <strong>{preflight}</strong> · {tested?t("위 시험과 같은 짐","Load in the replay"):t("이 조합의 운반 기록 없음","No replay for this combination")}
        <p data-d-screen={screened?"candidate":"hold"}>{screened?t("전장 D의 추가 형상 검사도 통과한 모의시험 후보입니다. 실제 배차에는 현장 확인이 필요합니다.","Also passed the D geometry screen for simulation. A site check is still required."):t("전장 D의 추가 조건까지 적용하면 모의 운반 대상에서 제외됩니다.","Outside the transport cohort after the additional D screening.")}</p>
        {blockers.length>0&&<p>{blockers.join(" / ")}</p>}
      </div>
      <dl className={s.metrics}>
        <div><dt>{t("세대 문 폭","Home door width")}</dt><dd>{limit.homeDoorWidthMm} mm</dd></div>
        <div><dt>{t("승강기 문 폭 × 높이","Lift door W × H")}</dt><dd>{limit.liftDoorWidthMm} × {limit.liftDoorHeightMm} mm</dd></div>
        <div><dt>{t("승강기 내부 폭 × 깊이","Cabin W × D")}</dt><dd>{limit.liftWidthMm} × {limit.liftDepthMm} mm</dd></div>
        <div><dt>{t("승강기 가용 하중","Available capacity")}</dt><dd>{limit.liftCapacityAvailableKg} kg</dd></div>
      </dl>
      <p className={s.hint}>{t("표시한 하한은 모형의 여유를 더한 사전 점검값입니다. 936개 조합 중 "+counts.blocked+"개가 보류, "+counts.survey_entrance+"개가 출입구 조사 대상, "+counts.measure_first+"개가 실측 대상입니다. 최종판은 출발·도착 지점 28곳의 승강기 치수를 바로잡았습니다.",
        "Screening minima include model allowances. Of 936 combinations, "+counts.blocked+" were blocked, "+counts.survey_entrance+" need entrance surveys and "+counts.measure_first+" need measurements. The final replays include corrected lift dimensions at 28 route endpoints.")}</p>
    </div>
  </>;
}

function Coverage({en}:{en:boolean}){
  const t=local(en);
  const labels:Record<keyof typeof groups,string>={
    whole:t("단지 간 운반","Estate routes"),people:t("보행자 등장","Pedestrians"),rough:t("센서·환경 변화","Sensor and scene changes"),
    link:t("통신 중단·일시정지","Link loss and pauses"),stops:t("이상 감지 후 정지","Fault stops"),gate_faults:t("게이트 이상·진입","Gate interruptions")};
  return <details className={s.methods}>
    <summary>{t("최종판 시험 내역","Final trial coverage")} · {trials}/{planned}<ChevronDown size={16}/></summary>
    <p>{t("6개 그룹에서 계획·점수·종료 기록이 일치하는 자료를 집계했습니다. 목표는 장면별로 운반 또는 정지입니다. 확인되지 않은 기록은 미집계로 남겼습니다.",
      "Counts include matching plans, scores and end records across six groups. A scenario can require delivery or a stop. Missing records stay uncounted.")}</p>
    <div className={s.tableWrap}><table>
      <thead><tr><th>{t("구분","Group")}</th><th>{t("집계 / 계획","Count / plan")}</th><th>{t("운반","Delivered")}</th><th>{t("정지","Stopped")}</th><th>{t("실패","Failed")}</th><th>{t("목표 충족","Met goal")}</th></tr></thead>
      <tbody>{(Object.keys(groups) as (keyof typeof groups)[]).map(k=>{
        const g=groups[k];
        return <tr key={k}><th scope="row">{labels[k]}</th><td>{g.recorded} / {g.planned}</td><td>{g.delivered}</td><td>{g.stopped}</td><td>{g.failed}</td><td>{g.matched}</td></tr>;
      })}</tbody>
    </table></div>
    <p>{t("원베일리 출구 차단 시험 한 건은 접촉 없이 멈췄지만 탐색 시간이 만료돼 요구한 정지 사유와 달랐습니다. 배치 107건 중 3건은 상차 지점에서 시작했습니다.",
      "One blocked exit at One Bailey ended without contact, but a search timeout did not meet the required stop reason. Three of the 107 placements started at loading.")}</p>
  </details>;
}

function BrakeWindow({en,scene}:{en:boolean;scene:number}){
  const t=local(en);
  const data=review.braking;
  const [choice,select]=useState(scene===0?0:2);
  const selected=data.groups[choice];
  const cell=(v:typeof selected.b13[number])=>
    <td data-diff={!v.ok} data-brake-outcome={v.contact?"contact":v.ok?"clear":"short"}>
      {v.contact?t("접촉","Contact"):v.capped?"≥650":v.gap.toFixed(1)}{!v.ok&&!v.contact?" ×":""}
    </td>;
  return <details className={s.methods} data-brake-window>
    <summary>{t("보행자 등장 전 제동 시점별 최소 간격","Minimum gap by braking time")} · {data.total}{t("건"," tests")}<ChevronDown size={16}/></summary>
    <p>{t("모의시험에서 평가자는 보행자의 출발 시각을 미리 알고 주차 제동을 요청했습니다. 로봇이 사람을 스스로 감지하거나 멈출 시점을 판단하는 능력은 이 시험에서 평가하지 않았습니다.",
      "The evaluator knew when the pedestrian would move and requested the parking brake. The test did not assess the robot’s ability to detect a person or decide when to stop.")}</p>
    <p>{t("주행 기록 "+data.sources+"개에 각각 일곱 가지 제동 시점을 적용했습니다. "+data.total+"건 중 "+data.passed+"건이 관찰 기준을 충족했고 "+data.contacts+"건에서 접촉했습니다. 나머지 "+(data.total-data.passed-data.contacts)+"건은 접촉 없이 250 mm 미만으로 가까워졌습니다.",
      "Seven timings were tested on each of "+data.sources+" recordings. Of "+data.total+" variations, "+data.passed+" passed, "+data.contacts+" ended in contact and "+(data.total-data.passed-data.contacts)+" came within 250 mm without contact.")}</p>
    <div className={s.toggle} role="group" aria-label={t("제동 시험 장면","Braking scenario")}>
      {data.groups.map((g,i)=><button type="button" key={i} onClick={()=>select(i)} aria-pressed={choice===i}>
        {g.scene?t("원베일리","One Bailey"):t("압구정","Apgujeong")} #{g.profile}
      </button>)}
    </div>
    <div className={s.tableWrap} aria-live="polite">
      <table aria-label={t("제동 요청 시점과 요청 후 최소 간격","Brake request time and subsequent minimum gap")}>
        <thead><tr>
          <th scope="col">{t("등장 전","Lead time")}</th><th scope="col">B13 (mm)</th><th scope="col">B15 (mm)</th>
        </tr></thead>
        <tbody>{data.seconds.map((lead,i)=><tr key={lead} data-brake-lead={lead}>
          <th scope="row">{lead} s</th>{cell(selected.b13[i])}{cell(selected.b15[i])}
        </tr>)}</tbody>
      </table>
    </div>
    <p>{t("표는 제동 요청 뒤 1 ms마다 계산한 최소 간격입니다. ×는 기준 미달, ≥650은 측정 상한입니다. 0 s는 보행자가 움직이기 시작한 시점입니다.",
      "The table shows the minimum gap measured every millisecond after the request. × indicates a missed limit. Readings are capped at 650 mm. At 0 s the pedestrian starts moving.")}</p>
    <p>{t("등장 15초 전부터 사람과 개가 모두 움직임을 마친 뒤 2초까지 검사했습니다. 1 ms와 100 ms 간격 모두 250 mm 이상을 유지하고 접촉, 바퀴 지지 이탈, 기울기 초과가 없어야 합니다. 같은 기록을 반복한 결과로, 실물의 제동 설정이나 이사 성공률로 사용할 수 없습니다.",
      "Checks ran from 15 s before pedestrian motion until 2 s after both the person and dog stopped. Passing required a complete run with at least 250 mm at both 1 ms and 100 ms intervals, no contact, wheel lift or excess tilt. Repeated recordings cannot establish field brake settings or delivery rates.")}</p>
  </details>;
}

function Crossings({en}:{en:boolean}){
  const t=local(en);
  const [scene,setScene]=useState(0);
  const [pick,choose]=useState(29);
  const selected=review.crossings[scene];
  const [version,pickVersion]=useState<"all"|"revised"|"clock">("all");
  const {first,later}=selected;
  const all=selected[version];
  const worst=Math.min(...all.cases.map(c=>c.gap));
  const trial=all.cases.find(v=>v.id===pick)??all.cases[0];
  const conditions=review.coupled.conditions;
  const sum=(k:"received"|"planned")=>conditions.reduce((n,r)=>n+r[k],0);
  const result=(v:typeof trial)=>v.contact?t("접촉","Contact"):v.ok?t("기준 충족","Passed"):t("기준 미달","Missed limit");
  return <div data-crossings={scene}>
    <div className={s.heading}>
      <h4>{t("보행자가 가로지를 때","When a pedestrian crosses")}</h4>
      <div className={s.toggle} role="group" aria-label={t("장면","Scene")}>
        {[t("압구정 · TV","Apgujeong · TV"),t("원베일리 · 워시타워","One Bailey · Washer tower")].map((name,i)=>
          <button key={i} type="button" onClick={()=>setScene(i)} aria-pressed={i===scene}>{name}</button>)}
      </div>
    </div>
    <p>{t("운전자의 관측을 생략한 단축 재생입니다. 횡단 방향 2개, 위치 5개, 지연 시간 6개를 조합했습니다. 1 ms와 100 ms 간격의 기록에서 이격 250 mm 이상, 접촉과 바퀴 지지 이탈 없음, 관측 완료가 필요합니다.",
      "Short replays omit driver observations. They vary two crossing directions, five positions and six delays. The test requires 250 mm clearance at both 1 ms and 100 ms sampling, no contact or loss of wheel support, and complete observations.")}</p>
    <div className={s.comparison}>
      <div className={s.toggle} role="group" aria-label={t("제어기와 등장 조건","Controller and crossing trigger")}>
        {(["all","revised","clock"] as const).map(key=>
          <button type="button" key={key} data-walk-mode={key} aria-pressed={version===key} onClick={()=>pickVersion(key)}>
            {key==="all"?"B13":"B15"} · {key==="clock"?t("시각 고정","Clock"):t("감지선","Beam")} · {selected[key].passed}/{selected[key].cases.length}
          </button>)}
      </div>
      <p className={s.hint}>{t("감지선은 로봇이 기준선을 지날 때부터 지연 시간을 셉니다. 시각 고정은 B13에서의 등장 시각을 그대로 씁니다. 칸을 선택한 뒤 제어기를 바꾸면 같은 조건을 비교할 수 있습니다.",
        "Beam starts the delay when the carrier crosses a line. Clock uses the original B13 start time. Pick a cell and switch controllers to compare the same condition.")}</p>
    </div>
    <div className={s.walkPanel} data-walk-series={version}>
      <div>
        <div className={s.walkGrid} role="group" aria-label={t("횡단 조건별 결과","Crossing results by condition")}>
          <span>{t("방향 · 위치","Dir · line")}</span>
          {all.cases.slice(0,6).map(c=><span key={c.delay}>{c.delay.toFixed(1)} s</span>)}
          {all.cases.filter((_,i)=>i%6===0).map((row,i)=><div key={row.id} className={s.walkRow}>
            <span data-selected={Math.floor(pick/6)===i}>{row.direction>0?"↑":"↓"} {row.line.toFixed(2)} m</span>
            {all.cases.slice(i*6,i*6+6).map(v=>{
              const label="#"+v.id+" · "+t("방향","Direction")+" "+v.direction+" · "+v.line+" m · "+v.delay+" s · "+result(v);
              return <button type="button" key={v.id} aria-pressed={v.id===pick} onClick={()=>choose(v.id)}
                aria-label={label} title={label} data-outcome={v.contact?"contact":v.ok?"ok":"short"}>
                {v.contact?"×":v.ok?<Check aria-hidden size={13}/>:"–"}</button>;
            })}
          </div>)}
        </div>
        <div aria-live="polite" className={s.condition}>
          <b>#{trial.id} · {result(trial)}</b>
          <span>{t("방향","Direction")} {trial.direction>0?"+1":"−1"} · {t("위치","Line")} {trial.line} m · {t("지연","Delay")} {trial.delay} s</span>
          <span>{t("최소 이격","Minimum gap")} {trial.clipped?"≥ ":""}{trial.gap} mm</span>
        </div>
      </div>
      <div className={s.walkStats}>
        <div><b>{all.passed} / {all.cases.length}</b><span>{t("기준 충족","Met criteria")}</span></div>
        <div><b>{all.cases.length-all.passed-all.contact}</b><span>{t("접촉 없이 기준 미달","Misses without contact")}</span></div>
        <div><b>{all.contact}</b><span>{t("접촉한 시험","Trials with contact")}</span></div>
        <div><b>{worst} mm</b><span>{t("60건 중 최소 이격","Smallest gap in 60 trials")}</span></div>
      </div>
    </div>
    <p className={s.hint}>{t("행은 횡단 방향과 위치, 열은 지연 시간입니다. 650 mm부터는 기록 상한이며 음수는 모형의 겹침입니다. 같은 장면의 반복 시험으로, 건물별 통과 확률을 뜻하지 않습니다.",
      "Rows show direction and position. Columns show delay. The record caps distances at 650 mm. Negative gaps indicate model overlap. Repeated trials in one scene cannot estimate a building’s pass rate.")}</p>
    <CrossingTrace key={scene} en={en} scene={scene} id={trial.id} clock={version==="clock"}/>
    <div className={s.callout}>
      <strong>{t("감속 보완 전후 · 같은 60조건","Before and after slowing earlier · same 60 conditions")}</strong>
      <p>{t("감지선 조건에서 B13은 "+selected.all.passed+"건, B15는 "+selected.revised.passed+"건이 기준을 충족했습니다. B15의 등장 시각을 고정한 경우에도 "+selected.clock.passed+"건이 충족했습니다.",
        "With beam timing, "+selected.all.passed+" B13 trials and "+selected.revised.passed+" B15 trials passed. With fixed timing, "+selected.clock.passed+" B15 trials passed.")}</p>
      <small>{t("이 중 예비 비교한 7조건","Pilot subset of seven")}</small>
      <p>B13 {first.passed}/{first.cases.length} → B15 {later.passed}/{later.cases.length}. {t("감지선을 통과할 때 보행자를 움직인 예비 비교입니다. 운전자의 관측을 생략한 재생이어서 전체 운반 성적으로 합산하지 않습니다.",
        "A beam triggered pedestrian motion in this pilot. Short replays omit driver observations and are excluded from full-move totals.")}</p>
    </div>
    <div className={s.warning} data-coupled-limit>
      <strong>{t("운전자를 포함한 재검사에서 250 mm 미달","Below 250 mm with the driver active")}</strong>
      <p>{t("압구정 시각 고정 50번에서 B13은 접촉했고 바퀴 지지가 54 ms 끊겼습니다. B15에서도 최소 이격이 약 183 mm로 기준에 못 미쳤습니다. 운전자까지 함께 계산한 결과는 위의 단축 재생과 다릅니다.",
        "In Apgujeong fixed-time case 50, B13 made contact and lost wheel support for 54 ms. B15 still fell short at about 183 mm. These runs also simulated the driver’s actions.")}</p>
    </div>
    <p className={s.hint} data-screening-b16>
      <b>{t("후속 감속 후보 B16 · 선별 시험","B16 slowdown candidate · screening")}</b>{" "}
      {t("두 제어기를 모두 시험한 "+review.screening.compared+"조건 중 B15는 "+review.screening.before+"건, B16은 "+review.screening.after+"건이 기준을 충족했습니다. 압구정 횡단 시험에서는 두 버전 모두 운반 종료 신호가 나왔지만 과제를 통과하지 못했습니다. B16에서 지정 대상 "+review.screening.required+"개 중 "+review.screening.seen+"개만 등장했습니다.",
        "Of "+review.screening.compared+" matched cases, B15 passed "+review.screening.before+" and B16 passed "+review.screening.after+". Both signalled the end of the move in the Apgujeong crossing test but missed the objective. Only "+review.screening.seen+" of "+review.screening.required+" required actors appeared in B16.")}
      {review.screening.onHold&&t(" 후속 시험은 보류 중입니다."," Further tests are on hold.")}
    </p>
    <BrakeWindow en={en} scene={scene} key={scene}/>
    <details className={s.methods} data-coupled>
      <summary>{t("운전자와 로봇을 함께 작동한 재검사","Recheck with driver and robot active")} · {sum("received")}/{sum("planned")}<ChevronDown size={16}/></summary>
      <p>{review.coupled.asOf} KST · {t("두 장면을 처음부터 다시 작동했습니다. 이 표는 집계 시각까지 수신한 결과만 담고 있어 후속 개별 기록과 차이가 있을 수 있습니다. 등장 시각을 고정한 경우와 감지선에서 시작한 경우를 나눴습니다.",
        "Both scenes were restarted from the beginning. This table separates clock and beam starts. It includes only results received by the timestamp and may predate individual follow-ups.")}</p>
      <div className={s.tableWrap}><table><thead><tr>
        {[t("장면","Scene"),t("등장","Trigger"),t("제어기","Controller"),t("수신 / 계획","Received / plan"),t("관찰 구간 충족","Window pass"),t("접촉","Contact")].map(label=><th key={label}>{label}</th>)}
      </tr></thead><tbody>{conditions.map(c=><tr key={c.scene+c.mode+c.arm}>
        <th scope="row">{site(c.scene?"onebailey":"apgujeong",en)}</th>
        <td>{c.mode==="beam"?t("감지선","Beam"):t("고정 시각","Clock")}</td>
        <td>{c.arm}</td><td>{c.received} / {c.planned}</td><td>{c.received?c.passed:"—"}</td><td>{c.received?c.contact:"—"}</td>
      </tr>)}</tbody></table></div>
    </details>
  </div>;
}

function Controllers({en}:{en:boolean}){
  const t=local(en);
  const {rows,asOf,paired}=review.controllers;
  const sections={all:t("전체","All"),full:t("인수부터 배치","Pickup to placement"),
    partial:t("게이트 단독","Gate only"),stop:t("정지 요구","Required stops")};
  return <details className={s.methods} data-controller-progress>
    <summary>{t("v1.2.32-b 초기 제어기 대조","Early v1.2.32-b comparisons")}<ChevronDown size={16}/></summary>
    <strong>{t("같은 조건을 비교한 최초 배정분","Matched trials in the original assignment")}</strong>
    <p>{paired.asOf} KST · {t("최초 배정된 168조건 중 두 제어기 모두 확인한 "+paired.done+"조건입니다. 엄격 기준을 충족한 건수는 B2 "+paired.b2.ok+"건에서 B8 "+paired.b8.ok+"건으로 변했습니다. 금지 접촉이 발생한 시험은 각각 "+paired.b2.contact+"건과 "+paired.b8.contact+"건이었습니다.",
      "Both controllers have results for "+paired.done+" of 168 assigned cases. B2 met strict criteria in "+paired.b2.ok+" and B8 in "+paired.b8.ok+". Prohibited contact occurred in "+paired.b2.contact+" B2 trials and "+paired.b8.contact+" B8 trials.")}</p>
    <p>{t("B8에서 "+paired.improved+"건이 새로 기준을 충족했고 "+paired.regression+"건은 미달로 바뀌었습니다. 잠실에서 원베일리로 가는 51번은 B2가 배치한 반면 B8은 경로 탐색 시간이 초과돼 멈췄습니다.",
      "B8 gained "+paired.improved+" passes and lost "+paired.regression+". On route 51 from Jamsil to One Bailey, B2 delivered the load and B8 stopped after a search timeout.")}</p>
    <strong>{t("Linux에서 다시 대조한 조건","Linux cross-check")}</strong>
    <p>{t("아래 표는 최초 배정분과 겹치는 조건이 있어 두 집계를 더하지 않습니다.",
      "The following table overlaps the original assignment. Its counts are reported separately.")}</p>
    <p>{asOf} KST · {t("각 칸은 엄격한 기준 충족 건수 / 확인한 기록 수입니다. 시험을 마친 조건이 판본마다 달라 단순히 비율로 비교할 수 없습니다. 미확인 항목은 대시로 표시했습니다.",
      "Each cell shows strict passes / verified records. The tested subsets differ, so rates are not comparable. A dash marks untested groups.")}</p>
    <div className={s.tableWrap}><table><thead><tr>
      {[t("범위","Scope"),t("계획","Plan"),t("기준판","Baseline"),"B2","B8","B13"].map(th=><th key={th}>{th}</th>)}
    </tr></thead><tbody>{(Object.keys(sections) as (keyof typeof sections)[]).map(key=>
      <tr key={key}><th scope="row">{sections[key]}</th><td>{rows.parent[key][2]}</td>
        {([rows.parent,rows.b2,rows.b8,rows.b13]).map((arm,i)=><td key={i}>{arm[key][1]?arm[key][0]+" / "+arm[key][1]:"—"}</td>)}
      </tr>)}</tbody></table></div>
  </details>;
}

function Bench({en}:{en:boolean}){
  const t=local(en);
  const b=review.bench;
  const parts:Partial<Record<keyof typeof b.groups,string>>={
    items:t("기본 짐 13종","Standard loads"),slope:t("경사","Slope"),eccentric:t("편심 하중","Off-centre load"),
    no_plates:t("보조판 없음","Plates absent"),power_loss:t("전원 차단","Power loss"),power_brake:t("전원 차단과 제동","Power loss and braking"),
    level:t("높이 차","Level difference"),gap:t("틈","Gap"),hinge:t("힌지","Hinges"),lifters:t("리프터","Lifters"),
    brake_lashed:t("고박 후 제동","Braking with straps"),brake_upper:t("상부 고정 후 제동","Braking with upper restraint"),
    brake_loose:t("고정 없이 제동","Braking without restraint"),stiffness:t("접촉 강성","Contact stiffness"),
    overload:t("과하중","Overload"),creep:t("저속 주행","Creep"),items_deep:t("깊은 발판","Deep platform"),
    friction:t("마찰","Friction"),approach:t("진입","Approach"),strap:t("고정끈","Straps"),sill:t("문턱","Sill"),
    guard63:t("서랍장 보호대","Dresser guard"),limit:t("한계 조건","Limit cases")};
  return <>
    <h4>{t("트럭 상하차와 리프터 시험대","Truck gate and lifter benches")}</h4>
    <p>{t("기본 짐 13종은 모두 통과했습니다. 경사 조건에서는 27건 중 12건이 통과했고, 보조판이 없는 13건은 모두 기준에 미달했습니다.",
      "All 13 standard loads passed. Only 12 of 27 slope cases passed, and all 13 trials without plates missed the criteria.")}</p>
    <dl className={s.metrics}>
      <div><dt>MuJoCo</dt><dd>{b.mj_pass} / {b.mj}</dd></div>
      <div><dt>PhysX · {t("일부 재검사","subset")}</dt><dd>{b.px_pass} / {b.px}</dd></div>
      <div><dt>{t("두 엔진 판정 일치","Matching verdicts")}</dt><dd>{b.same} / {b.px}</dd></div>
    </dl>
    <div className={s.tableWrap}><table data-bench-groups><thead><tr>
      <th>{t("시험 조건","Condition")}</th><th>MuJoCo</th><th>PhysX</th><th>{t("판정 차이","Differences")}</th>
    </tr></thead><tbody>{(Object.keys(parts) as (keyof typeof b.groups)[]).map(k=>{
      const [pass,total,px,n,diff]=b.groups[k];
      return <tr key={k}><th scope="row">{parts[k]}</th><td>{pass} / {total}</td><td>{n?px+" / "+n:"—"}</td><td data-diff={diff>0}>{n?diff:"—"}</td></tr>;
    })}</tbody></table></div>
    <p className={s.hint}>{t("표는 충족 건수 / 시험 건수입니다. PhysX는 같은 조건 일부를 비교했으며 편심에서 두 건의 판정이 엇갈렸습니다. 시간 기록이 역행한 MuJoCo 한 건은 실패로 유지하고 물리량 집계에서 제외했습니다.",
      "Entries show passes / trials. PhysX checked a subset. Both disagreements were off-centre loads. A MuJoCo clock reset counts as a failure and is excluded from physical measurements.")}</p>
  </>;
}

function AppOrders({en}:{en:boolean}){
  const t=local(en);
  const rate=useRate(en);
  const price=(ko:string,us:string)=>en?inDollars(us,rate):ko;
  const [current,change]=useState<"complete"|"moving">("complete");
  const [open,setOpen]=useState(false);
  const [state,setState]=useState<"waiting"|"ready"|"failed">("waiting");
  const [slot,setSlot]=useState<HTMLDivElement|null>(null);
  const order=orders[current];
  const run=order.run as unknown as Run;
  const load={...series.loads.find(l=>l.id==="BOX_M")!,id:run.load,total:order.total,kg:order.kg};
  const complete=current==="complete";
  return <div className={s.orders} data-order={current}>
    <h4>{t("앱과 운전자를 연결한 모의 주문","Simulated orders with the app and driver connected")}</h4>
    <p>{t("압구정 현대에서 방배그랑자이로 상자 6개를 보내는 별도 시험 두 건입니다. 같은 짐으로 작업자의 정지 요청과 목적지 배치를 각각 확인했습니다. 위 72방향 시험에는 포함하지 않았습니다.",
      "Two separate trials used six boxes from Apgujeong to Bangbae Grand Xi. One tested an operator stop and the other a delivery. These runs are separate from the 72 routes.")}</p>
    <p data-order-quote>{price("압구정 현대 10동 → 방배그랑자이 101동 · 48 × 40 × 34 cm 상자 6개, 개당 9 kg입니다. 앱의 개발 서버에 같은 짐과 예시 거리 8 km를 입력한 연습 견적은 192,000~257,000원입니다. 견적 거리는 모의 주행 거리와 별개입니다. 웹 재생은 주문·결제·배차를 실행하지 않습니다.",
      "Apgujeong Hyundai 10 → Bangbae Grand Xi 101. Six boxes measure 48 × 40 × 34 cm each and weigh 9 kg each. The app’s development server estimated ₩192,000–₩257,000 for this inventory and an example distance of 8 km. The simulation uses a separate test road. Playback sends no order, payment or dispatch.")}</p>
    <div className={s.toggle} role="group" aria-label={t("모의 주문","Simulated order")}>
      {(["complete","moving"] as const).map(key=><button type="button" data-choose-order={key} key={key} aria-pressed={current===key}
        onClick={()=>{if(current!==key){change(key);setState("waiting")}}}>
        {key==="complete"?t("목적지 배치","Delivery"):t("작업자 정지 요청","Operator stop")}</button>)}
    </div>
    <div aria-live="polite">
      <p>{complete?t("15.3초에 일시정지하고 20.4초에 재개했습니다. 운전자의 트럭 운행을 거쳐 1,490.2초에 마쳤습니다.",
        "The order paused at 15.3 s, resumed at 20.4 s and finished at 1,490.2 s after the driver operated the truck."):
        t("일시정지와 재개 후 276.7초에 앱에서 정지를 요청했습니다. 282.1초에 기록이 끝났습니다. 두 시각의 차이는 제동 시간이 아닙니다.",
        "After a pause and restart, the operator requested a stop at 276.7 s. Recording ended at 282.1 s. The interval does not measure braking time.")}</p>
      <dl className={s.metrics}>
        <div><dt>{t("짐 무게","Load")}</dt><dd>{order.kg} kg</dd></div>
        <div><dt>{t("처리한 요청","Requests handled")}</dt><dd>{order.requests.toLocaleString(en?"en-US":"ko-KR")}</dd></div>
        <div><dt>{t("요청 누락","Missed requests")}</dt><dd>{order.missed}</dd></div>
        <div><dt>{t("배치 오차","Placement error")}</dt><dd>{run.placement_mm==null?"—":run.placement_mm+" mm"}</dd></div>
      </dl>
    </div>
    {!open?<button type="button" className={s.action} data-open-order onClick={()=>{setOpen(true);setState("waiting")}}>
      {t("주문 3D 기록 보기","Play order in 3D")}<ArrowRight size={17} aria-hidden/></button>:
      <div className={m.move} data-app-playback={state}>
        <div className={m.orderViewport} ref={setSlot}/>
        {slot&&<RecordPlayer key={run.record} en={en} from={run.src} to={run.dst} run={run} load={load}
          edition={latest} slot={slot} active back={()=>setOpen(false)} onState={setState} notes={null}/>}
      </div>}
  </div>;
}

function Response({en}:{en:boolean}){
  const t=local(en);
  return <>
    <AppOrders en={en}/>
    <h4>{t("앱 응답이 6초 동안 끊겼을 때","Six seconds without an app response")}</h4>
    <p>{t("압구정 현대에서 방배그랑자이로 중형 상자 6개를 옮기는 모의 주문입니다. 30초부터 36초까지 앱 응답을 끊고 운반틀 중심이 움직인 평면 거리를 비교했습니다.",
      "A simulated order moved six medium boxes from Apgujeong to Bangbae. The app stopped responding from 30 to 36 seconds. We compared horizontal travel at the carrier centre.")}</p>
    <div className={s.bars}>
      {[[259.59,30.9],[76.44,30.1]].map(([mm,sec],i)=><div key={i}>
        <span>{i?t("응답 확인 시점 조정","Earlier response check"):t("첫 통합본","Initial controller")}</span>
        <strong>{mm} mm</strong>
        <div><i style={{width:(mm/259.59*100)+"%"}}/></div>
        <small>{t("이동 명령이 0이 된 시점","Zero motion command")} · {sec} s</small>
      </div>)}
    </div>
    <p>{t("0 명령 전 이동이 206.22 mm에서 22.93 mm로 줄었습니다. 명령을 보낸 뒤 정지 지시가 풀리기 전까지도 각각 53.37 mm와 53.51 mm를 이동했습니다. 해제 시점은 서로 달라 위의 고정 6초 구간과 측정 범위가 다릅니다.",
      "Travel before the zero command fell from 206.22 to 22.93 mm. From that command until hold release, travel was 53.37 and 53.51 mm respectively. Release times differed from the fixed six-second window above.")}</p>
    <div className={s.callout}><strong>{t("무엇이 달라졌나","What changed")}</strong>
      <p>{t("주요 차이는 응답을 기다리는 시간이 짧아진 데 있습니다. 한 주문의 모의 비교이며 실물 제동 거리나 현장 허용 기준은 확인되지 않았습니다.",
        "Most of the difference came from checking for lost replies sooner. This single simulated comparison does not establish braking distances or field limits.")}</p>
    </div>
  </>;
}

const testKeys=["routes","walk","gate","app"];
const isStudyHash=()=>["#latest","#v1232","#v1232-b"].includes(location.hash);
const topics={a:[0,3],b:[1,2],both:[0,1,2,3]};
export default function Study1232({en,initial={from:"onebailey",to:"hannam"},anchor=true,edition="both"}:{
  en:boolean;initial?:Pair;anchor?:boolean;edition?:keyof typeof topics;
}){
  const t=local(en);
  const available=topics[edition];
  const [tab,setTab]=useState(available[0]);
  useEffect(()=>{
    if(!anchor)return;
    function restore(){
      if(!isStudyHash())return;
      const key=new URLSearchParams(location.search).get("trial");
      const requested=testKeys.indexOf(key??"routes");
      setTab(available.includes(requested)?requested:available[0]);
    }
    restore();
    window.addEventListener("popstate",restore);
    window.addEventListener("hashchange",restore);
    return ()=>{
      window.removeEventListener("popstate",restore);
      window.removeEventListener("hashchange",restore);
    };
  },[anchor,available]);
  function chooseTab(index:number){
    setTab(index);
    if(!anchor||!isStudyHash())return;
    const url=new URL(location.href);
    if(index===0||(index===1&&location.hash==="#v1232-b"))url.searchParams.delete("trial");
    else url.searchParams.set("trial",testKeys[index]);
    history.replaceState(history.state,"",url);
  }
  const labels=[t("운반 72방향","72 routes"),t("보행자","Pedestrians"),t("상하차","Truck gate"),t("앱·통신","App & link")];
  const pair=runOf(initial.from,initial.to)?initial:{from:"onebailey",to:"hannam"};
  return <section className={s.study} id={anchor?(edition==="b"?"v1232-b":"v1232"):undefined} data-study="1232" aria-label={t("최신 모의시험","Latest model tests")}>
    <header>
      {edition==="both"&&<span>{tab===1||tab===2?"v1.2.32-b":"v1.2.32-a"} · {t("모의시험","Simulation")} · 2026.12.30</span>}
      {tab===1?<><h3>{t("보행자가 지나갈 공간을 확보했나","Was there room for a pedestrian?")}</h3>
        <p>{t("압구정 단축 재생에서 기준을 충족한 조건은 B13의 49건에서 B15의 60건으로 늘었습니다. 운전자를 포함한 재검사에서는 B15도 250 mm보다 가까워진 사례가 있습니다.",
          "In the short Apgujeong replay, passes rose from 49 of 60 for B13 to 60 of 60 for B15. A separate run with the driver active still fell below 250 mm for B15.")}</p></>:
      tab===2?<><h3>{t("트럭에 올리고 내릴 때 무엇이 달라졌나","Which loading conditions mattered?")}</h3>
        <p>{t("MuJoCo 시험 "+review.bench.mj+"건 중 "+review.bench.mj_pass+"건이 기준을 충족했습니다. 그중 46건을 PhysX로도 시험해 두 엔진의 결과를 대조했습니다.",
          review.bench.mj_pass+" of "+review.bench.mj+" MuJoCo bench trials passed. We also ran a subset of 46 conditions in PhysX and compared the verdicts.")}</p></>:
      tab===3?<><h3>{t("앱으로 멈추고 다시 출발할 수 있나","How did the carrier respond to the app?")}</h3>
        <p>{t("작업자가 모의 주문을 일시정지한 뒤 다시 출발시키는 과정을 재생할 수 있습니다. 앱 응답이 끊긴 6초 동안 얼마나 더 움직였는지도 비교했습니다.",
          "Replay a pause and restart requested by the operator, then compare how far the carrier moved in a separate six-second link interruption.")}</p></>:
      <><h3>{t("어디까지 옮기고 어디서 멈췄나","Which routes finished and where did the carrier stop?")}</h3>
      <p>{t("9개 단지를 잇는 72방향 중 50방향에서 짐을 내려놓고, 22방향에서는 계단 앞에 멈췄습니다. 사람이 짐을 세우고 고정한 뒤부터 시험했고 트럭 운전은 별도 운전자가 맡았습니다.",
        "Across nine estates, the carrier placed its load on 50 routes and stopped before steps on 22. People positioned and secured the load before each run. A separate driver operated the truck.")}</p></>}
    </header>
    <div className={s.tabs} role="group" aria-label={t("시험 선택","Select test")}>
      {available.map(i=><button type="button" key={i} aria-pressed={tab===i} onClick={()=>chooseTab(i)}>{labels[i]}</button>)}
    </div>
    <div data-study-view={tab}>
      {(tab===1||tab===2)&&<div className={s.callout} data-b41>
        <strong>{t("B41의 엄격 기준 충족은 147건에서 156건으로 늘었습니다.","B41 met the strict criteria in 156 trials, up from 147.")}</strong>
        <p>{t("168건 중 배치 104건, 보호 정지 49건, 게이트 검사 3건입니다. 167건은 기존 기록의 명령을 대조했고 1건은 새로 주행했습니다. 배치 104건 모두 결속선이 적재함 앞벽을 관통했습니다. 이 문제는 당시 채점에 없었습니다.",
          "Of 168 trials, 104 placements, 49 protective stops and 3 gate checks met the criteria. Commands were compared on 167 archived runs and one route was rerun. Restraint lines crossed the truck front wall in all 104 placements, outside the original scoring checks.")}</p>
      </div>}
      {tab===0?<><p>{t("A 최종판은 회전 시 구동부가 차지하는 폭과 게이트 착지, 통신 중단 시 제동을 보완했습니다. 168건 중 배치 107건과 요구한 정지 60건이 목표를 충족했습니다. 나머지 1건은 정지 사유가 달랐습니다. 아래 72방향은 이 중 단지 간 운반 시험입니다.",
        "The final A controller accounts for wheel sweep in turns, checks gate landing and brakes on link loss. Of 168 trials, 107 placements and 60 required stops met their goals. One stop had the wrong reason. The 72 estate routes below form one subset.")}</p><Routes en={en} initial={pair}/><Coverage en={en}/></>:
        tab===1?<><Crossings en={en}/><Controllers en={en}/></>:tab===2?<Bench en={en}/>:<Response en={en}/>}
    </div>
    <p className={s.scope}>{edition==="a"?t("최종 운반 시험의 재생 기록입니다. 현장 통과와 실물 안전성은 확인 전입니다.",
      "These replays show the final route trials. Field clearance and physical safety are unverified."):
      edition==="b"?t("보행자 시험과 상하차 시험은 서로 다른 조건에서 진행했습니다. 실물 안전성은 확인 전입니다.",
      "Pedestrian and loading trials used different conditions. Physical safety is unverified."):
      t("운반 기록은 v1.2.32-a 최종 시험입니다. v1.2.32-b의 보행자·시험대 결과와 v1.2.31 전장 검사는 각각 별도 조건입니다. 현장 통과와 실물 안전성은 확인 전입니다.",
      "Route replays are from the final v1.2.32-a study. The v1.2.32-b pedestrian and bench tests and v1.2.31 electronics checks use separate conditions. Field clearance and physical safety are unverified.")}</p>
  </section>;
}
