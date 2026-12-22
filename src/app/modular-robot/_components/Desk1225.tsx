"use client";

import {useState} from "react";
import {ArrowRight,ArrowLeftRight,ChevronDown} from "lucide-react";
import {names} from "../_data/siteNames";
import other from "../_data/otherOrders1225.json";
import desk from "../_data/desk1225.json";
import s from "./study1225.module.css";

type Props={en:boolean};
const solver:{gpu:number}|null=desk.solver as {gpu:number}|null;
type Trip=typeof desk.rows[number];
const route=(q:Trip,en:boolean)=>names[q.src][+en]+" → "+names[q.dst][+en];
const path=(key:string)=>desk.rows.findIndex(v=>v.src+"-"+v.dst===key);

export function DeskScope({en}:Props){
  const t=(ko:string,us:string)=>en?us:ko;
  return <div className={s.head}>
    <div>
      <div className={s.kicker}>DEULSO 1.2.25 <span>/</span> MuJoCo · F076</div>
      <h3>{t("빈 로봇이 책상을 찾으러 가는 길","Finding and carrying a desk")}</h3>
      <p>{t("네 잭의 위쪽 센서가 모두 비었다고 확인할 때만 빈 차체 크기로 출발합니다. 책상을 찾은 뒤에는 더 큰 운반틀까지 포함해 통과할 공간을 확인합니다.",
        "Before pickup, the carrier can use its empty footprint only after checking the sensors above all four jacks. After pickup it reserves space for the entire desk fixture.")}</p>
    </div>
    <div className={s.lead}>
      <span>{t("책상 예비 시험 · 완주","Desk pilot · completed")}</span>
      <strong>{desk.passed}<small> / {desk.total}</small></strong>
      <span>{desk.pairs}/{desk.sets} {t("주문 쌍의 판단 확인","order pairs verified")}</span>
    </div>
  </div>;
}

export function DeskResults({en,initial,play,why}:Props&{
  initial:string;play:()=>void;why:Record<string,[string,string]>;
}){
  const t=(ko:string,us:string)=>en?us:ko;
  const [i,choose]=useState(()=>Math.max(0,path(initial)));
  const row=desk.rows[i];
  const ineligible=desk.rows.filter(v=>!v.originOk);
  const nextFailed=desk.rows.findIndex((v,n)=>n>i&&!v.ok);
  const firstFailed=desk.rows.findIndex(v=>!v.ok);
  const missed=desk.rows.filter(v=>!v.ok&&v.finished).length;
  const mm=(v:number|null,limit=false)=>v==null?"—":(limit&&v>=650?"≥ ":"")+v.toFixed(2)+" mm";
  return <details data-desk-pilot className={s.contrast}>
    <summary>
      <span>{t("ALEX 책상 · 별도 운반틀 시험","ALEX desk · separate fixture pilot")} &nbsp; {desk.passed}/{desk.total}</span>
      <ChevronDown size={16} aria-hidden="true"/>
    </summary>
    <div className={s.outcome}>
      <p>{t("F076은 기본 운반틀에 맞지 않아 1,040 × 520 mm 가상 운반틀을 사용했습니다. 한 출발 조건에서 목적지가 다른 주문 두 건을 넣었습니다. 위 표와 별도 집계입니다.",
        "F076 exceeds the usual fixture limits. We simulated a 1,040 × 520 mm carrier fitting. Each start had two destination orders. This pilot is separate from the grid.")}</p>
      {!desk.preview&&<p>{t("처음 고정한 18건 중 "+desk.pilot.passed+"건, 이후 추가한 54건 중 "+desk.extended.passed+"건이 완주했습니다. 72건에 앞선 18건이 포함됩니다.",
        "The 72 trials include "+desk.pilot.passed+" completions from the original 18 and "+desk.extended.passed+" from the 54 added directions.")}</p>}
      {firstFailed>=0&&<div>
        <p>{t("완주로 인정하지 않은 "+(desk.total-desk.passed)+"건 중 "+missed+"건은 하역 단계까지 끝났습니다. 시작 조건을 충족하지 못한 시험은 전체 "+desk.total+"건 중 "+ineligible.length+"건입니다.",
          "Of "+(desk.total-desk.passed)+" trials that failed the checks, "+missed+" reached the end of unloading. Across all "+desk.total+" trials, "+ineligible.length+" failed an initial condition.")}</p>
        <button data-desk-failure className={s.counterpart} type="button" onClick={()=>choose(nextFailed>=0?nextFailed:firstFailed)}>
          {t("다음 미충족 방향 보기","Next failed check")} <ArrowRight size={15}/>
        </button>
      </div>}
      <label className={s.loadChoice}>{t("책상 시험 방향","Desk trial direction")}<span>
        <select data-desk-order value={i} onChange={e=>choose(+e.target.value)}>
          {desk.rows.map((r,j)=><option key={r.src+"-"+r.dst} value={j}>{route(r,en)} · {r.ok?t("완주","Pass"):!r.originOk?t("시작 조건 미달","Initial check failed"):t("미충족","Not passed")}</option>)}
        </select><ChevronDown size={16}/>
      </span></label>
      <div className={s.testList} aria-live="polite" data-desk-result={row.src+"-"+row.dst}>
        <div><span>{t("운반 판정","Trip verdict")}</span><strong>{why[row.result]?.[+en]??row.result}</strong></div>
        <div><span>{t("초기 중심 수평 거리","Initial horizontal distance")}</span><strong>{mm(row.startXY)}</strong></div>
        <div><span>{t("시뮬레이션 시간","Simulation time")}</span><strong>{row.time.toFixed(1)} s</strong></div>
        <div><span>{t("사람·개 최소 이격","Closest person or dog")}</span><strong>{mm(row.gap,true)}</strong></div>
        <div><span>{t("하역 중심 오차","Placement error")}</span><strong>{mm(row.error)}</strong></div>
        <div><span>{t("최대 미끄럼","Peak slip")}</span><strong>{mm(row.slip)}</strong></div>
        <div><span>{t("금지 접촉","Prohibited contacts")}</span><strong>{row.contacts}</strong></div>
        <div><span>{t("짝 주문의 선택 검증","Paired decision")}</span><strong>{row.proof?t("통과","Pass"):t("미충족","Unmet")}</strong></div>
      </div>
      {!row.originOk&&<p data-desk-initial>
        {row.finished?t("하역까지 진행됐지만 시작 조건이 맞지 않아 완주에서 제외했습니다. ","This trial reached release but failed its initial check. "):t("시작 조건이 맞지 않았습니다. ","The initial conditions failed. ")}
        {t("기체와 짐의 기준점 높이 차이는 "+mm(row.startZ)+"입니다. 층이 달라도 두 점의 수평 거리가 750 mm를 넘어야 합니다.",
          "The body origins differed in height by "+mm(row.startZ)+". The horizontal distance must exceed 750 mm even across floors.")}
        {row.startClean&&t(" 시작할 때 접촉은 없었습니다."," There was no initial contact.")}
        {row.lower3D>0&&t(" 첫 장면에서 충돌 형상을 감싼 상자 사이의 공간 거리는 최소 "+mm(row.lower3D)+"였습니다.",
          " At the first instant the 3D bounding boxes of the collision shapes were at least "+mm(row.lower3D)+" apart.")}
      </p>}
      <button data-desk-twin type="button" className={s.counterpart} onClick={()=>choose(path(row.src+"-"+row.other))}>
        {t("짝 주문","Other order")} · {names[row.other][+en]} <ArrowLeftRight size={15}/>
      </button>
      <p>{t("첫 시험에서는 압구정 출발 "+desk.before+"건 전부가 트럭 안에서 멈췄습니다. 수정 후 같은 조건에서 "+desk.restored+"건이 완주했습니다. 전체 "+desk.total+"건 중 "+desk.replayed+"건에서 센서 기록으로 명령 전체가 재현됐습니다.",
        "Both initial departures from Apgujeong stopped inside the truck. After the correction, "+desk.restored+" completed under the same conditions. Sensor replay reproduced every command for "+desk.replayed+" of "+desk.total+" orders.")}</p>
      <p data-desk-repeat>{t("압구정 출발 두 주문은 같은 컴퓨터에서 물리 시뮬레이션을 다시 실행했습니다. "+desk.repeatFrames.toLocaleString("ko-KR")+"주기 모두 센서 입력과 명령, 기체와 짐의 상태가 일치했습니다. 완주 건수에는 한 번만 포함했습니다.",
        "We ran both Apgujeong orders again on the same computer. Sensors, commands, robot and load states matched across all "+desk.repeatFrames.toLocaleString("en-US")+" control cycles. Each order counts once.")}</p>
      {solver&&<p data-desk-engines>{t(
        "처음 두 주문은 L40S에서도 5 ms 간격으로 따로 적분했습니다. PhysX의 점검 항목을 충족한 주문은 "+solver.gpu+"/2건입니다. MuJoCo의 1 ms 시험과는 판정 항목이 달라 추가 완주로 세지 않습니다.",
        "We ran the same first two orders separately on an L40S. "+solver.gpu+" of 2 met the PhysX checks at a 5 ms step. The 1 ms MuJoCo checks differ. No extra completions are counted.")}</p>}
      <button type="button" data-open-desk className={s.counterpart} onClick={play}>
        {t("압구정 → 방배의 센서 기록 보기","View the Apgujeong to Bangbae recording")} <ArrowRight size={15}/>
      </button>
    </div>
  </details>;
}

export function DeskFocus({en,go}:Props&{go:()=>void}){
  const t=(ko:string,us:string)=>en?us:ko;
  const [i,select]=useState(0);
  const sweep=desk.sweeps[i];
  return <details className={s.onboard} data-departure>
    <summary><span>{t("처음에는 왜 트럭에서 내리지 못했나","Why the original robot could not leave the truck")}</span><ChevronDown size={16}/></summary>
    <div className={s.departure}>
      <div>
        <svg viewBox="0 0 280 280" role="img" aria-label={t("좌측 아래 모서리 80 mm 확대, 예상 범위 안의 반사점 "+sweep.full+"개",
          "80 mm detail of the corner. "+sweep.full+" projected returns inside the larger footprint.")}>
          <rect width="280" height="280" fill="#f2f3f4"/>
          {Array.from({length:9},(_,i)=><path key={i} d={"M"+i*35+" 0v280M0 "+i*35+"h280"} stroke="#d9dbdd" strokeWidth=".7"/>)}
          <path d="M133 0 V164.5 H280 V0 Z" fill="#dbe1e9"/>
          <path d="M133 0 V164.5 H280" stroke="#485e80" strokeWidth="2" fill="none" strokeDasharray="5 3"/>
          {sweep.corner.map(([x,y,hit],j)=><circle key={j} cx={(x+575)*3.5} cy={(-230-y)*3.5} r={hit?3.3:1.75} fill={hit?"#b64421":"#282828"}/>)}
          <g fill="#24344a" fontSize="11.5"><text x="201" y="22" textAnchor="middle">{t("책상 외곽","Desk footprint")}</text>
            <text x="21" y="265">10 mm</text></g>
          <path d="M20 248v-5h35v5" fill="none" stroke="#24344a" strokeWidth="1.7"/>
        </svg>
        <div className={s.cornerButtons}>
          {desk.sweeps.map((r,j)=><button type="button" data-sweep={r.ms} key={r.ms} onClick={()=>select(j)}
             aria-pressed={i===j}>{r.ms} ms</button>)}
        </div>
      </div>
      <div>
        <h4>{t("출발 1.1초의 판단","Decision at 1.1 seconds")}</h4>
        <p>{t("책상을 싣기 전에도 적재한 크기로 판단해 멈췄습니다. 점은 그때 읽은 LiDAR 반사를 이동 명령에 따라 예상한 위치입니다. 점선은 책상 운반틀에 "+desk.margin+" mm 여유를 더한 경계입니다.",
          "The first version reserved space for the desk before pickup. Dots project the same LiDAR scan under the proposed motion. The dashed corner includes a "+desk.margin+" mm buffer around the desk fixture.")}</p>
        <div className={s.testList} aria-live="polite">
          <div><span>{t("책상 포함 범위 안","With desk")}</span><strong data-corner-hits>{sweep.full}{t("점"," points")}</strong></div>
          <div><span>{t("빈 차체와 중앙 받침 안","Empty frame and base")}</span><strong>{sweep.base+sweep.core}{t("점"," points")}</strong></div>
        </div>
        <p>{t("두 주문의 첫 판단이 달라진 시점에 상부 센서 한 곳씩을 바꾼 "+desk.probes+"가지 조건에서는 모두 정지 명령이 유지됐습니다. 출발 위치는 한 곳입니다.",
          "Each of "+desk.probes+" one-signal changes at this decision kept the robot stopped. Both orders share one starting position.")}</p>
        <button type="button" className={s.counterpart} data-guard-seek onClick={go}>
          {t("1.1초로 이동","Go to 1.1 s")} <ArrowRight size={15}/>
        </button>
      </div>
    </div>
  </details>;
}

export function OtherOrders({en,from,to}:Props&{from:string;to:string}){
  const t=(ko:string,us:string)=>en?us:ko;
  const title:Record<string,string>={
    F072:t("접이식 식탁","Gateleg table"),
    F097:t("식기세척기","Dishwasher"),
    F076:t("책상","Desk")
  };
  return <details data-same-direction className={s.contrast+" "+s.sameDirection}>
    <summary><span>{t("이 방향에서 다른 가구는","More loads on this route")} · {names[from][+en+2]} → {names[to][+en+2]}</span>
      <ChevronDown size={16} aria-hidden="true"/></summary>
    <div className={s.outcome}>
      <p>{t("식탁과 식기세척기는 승강장 바닥 확인을 개선한 제어기를 썼습니다. 책상은 별도 운반틀로 시험했습니다. 출발 조건과 제어기가 달라 위의 TV 결과와는 별도로 표시합니다.",
         "The table and dishwasher used the lift-landing revision. The desk used a separate fixture. These results cover the same direction under their own starting conditions and controller versions.")}</p>
      <div className={s.testList}>
        <div><span>{t("가구","Item")}</span><span>{t("운반","Trip")}</span><span>{t("짝 판단","Paired test")}</span></div>
        {[...other,desk].map(item=>{
          const match=item.rows.find(v=>v.src===from&&v.dst===to);
          return <div key={item.code} data-direction-item={item.code} data-direction-pass={match?match.ok?"pass":"fail":"missing"}>
            <span>{title[item.code]} · {item.net} kg</span>
            <strong>{!match?"—":match.ok?t("완주","Pass"):match.result==="initial_separation"?t("초기 이격","Initial gap"):t("미충족","Not passed")}</strong>
            <strong>{!match?"—":match.proof?t("통과","Pass"):t("미충족","Unmet")}</strong>
          </div>;
        })}
      </div>
      <p>{t("무게는 순중량입니다. 짝 판단은 같은 곳에서 서로 다른 표식을 본 두 주문을 확인한 결과입니다. 아래 CSV에 소요 시간과 최소 이격을 함께 담았습니다.",
        "Mass excludes fixtures. The paired test uses two different signs at the same departure. The CSV below includes durations and minimum distances.")}</p>
    </div>
  </details>;
}
