"use client";

import {useEffect, useState} from "react";
import {ArrowLeftRight, ChevronDown, CircleCheck, CircleDashed, CircleX} from "lucide-react";
import info from "../_data/v1225.json";
import desk from "../_data/desk1225.json";
import {DeskScope,OtherOrders} from "./Desk1225";
import {names} from "../_data/siteNames";
import s from "./study1225.module.css";
import Observation1225 from "./Observation1225";
import {Comparisons,EvidenceTitle,LoadResults,SignalResults} from "./Audit1225";

type Pair={from:string;to:string};
type Props={initial?:Pair;archive?:boolean;en:boolean};
const {encounter:ev,routes,sites,batches,doors,sample,totals}=info;
const phases=[
  ["트럭 하차","Exit truck"],["승강장 탐색","Find lift"],["빈 차체 상승","Ascend empty"],["가구 찾기","Find item"],
  ["인수","Pickup"],["세대 반출","Leave unit"],["적재 하강","Descend loaded"],["상차 접근","Approach truck"],
  ["상차·운송·하차","Truck transfer"],["하차 이동","Unload"],["적재 상승","Ascend loaded"],
  ["세대 반입","Enter unit"],["배치·분리","Place and release"]
];
const groups:Record<string,string[]>={
  autonomous:["초기 제어","Initial controller"],survey_repeat:["승강장 접근 개선","Revised approach"],
  survey_unseen:["접근 개선 후 새 배치","New layout after revision"],
  contour_preserve:["윤곽 기억 · 첫 배치","Contour memory · first layout"],
  contour_recheck:["윤곽 기억 · 문제 배치","Contour memory · problem layout"],
  contour_fresh:["윤곽 기억 · 새 시드","Contour memory · new seeds"]
};
const detailRoute=routes.find(r=>r.origin===ev.src&&r.destination===ev.dest[0])!;
const frameCount=detailRoute.results[batches.findIndex(b=>b.id==="contour_recheck")].frames;
const labels:Record<string,string[]>={
  pass:["배치·분리 완료","Placed and released"],dock_timeout:["승강기 정렬 시간 초과","Lift alignment timeout"],
  "actor_clearance_1ms+separation":["이동체 이격 부족","Clearance below threshold"]
};
const routeIndex=(pair?:Pair)=>routes.findIndex(r=>r.origin===pair?.from&&r.destination===pair?.to);
const secs=(frames:number)=>(frames/10).toFixed(1);
const number=(v:number)=>v.toLocaleString("en-US");
const mm=(x:number|null,cap=650)=>x==null?"—":x>=cap?"≥ "+cap:x.toFixed(2);

function Clearance({en}:{en:boolean}){
  const t=(ko:string,us:string)=>en?us:ko;
  const [tick,setTick]=useState(ev.traces[0].bin);
  const marks=[ev.tick,...ev.traces.map(t=>t.bin)];
  const names=[t("개선 전","Earlier"),t("윤곽 기억","Memory")];
  const first=Math.min(...ev.traces.map(q=>q.first));
  const last=Math.max(...ev.traces.map(q=>q.first+q.mm.length-1));
  const x=(k:number)=>42+546*(k-first)/(last-first);
  const y=(v:number)=>201-179*v/ev.cap;
  return <div className={s.encounter}>
    <div>
      <h4>{t("횡단하던 개가 멈추면","When a crossing dog stops")}</h4>
      <p>{t("원베일리에서 출발한 두 주문이 같은 개 모형에 너무 가까이 다가갔습니다. 개가 멈춘 뒤에도 관측한 윤곽을 기억하도록 바꿔 같은 출발 상황을 다시 시험했습니다.","Two orders from One Bailey passed too close to the same simulated dog. The revised controller retained its observed outline after it stopped. We repeated the shared departure.")}</p>
      <div className={s.minima}>{ev.traces.map((q,i)=><div key={i}>
        <span>{names[i]}</span>
        <strong>{q.low.toFixed(2)} <small>mm</small></strong>
        <span>{t("250 mm 미만","Below 250 mm")} · {q.under} ms</span>
      </div>)}</div>
      <p>{t("두 제어기는 "+number(ev.common)+"주기 동안 같은 관측을 받았습니다. 이동 명령은 "+secs(ev.tick)+"초에 처음 달라졌습니다. 두 주문이 공유한 출발 상황 한 건의 비교입니다.",
        "The controllers received identical observations for "+number(ev.common)+" cycles. Motion commands first differed at "+secs(ev.tick)+" s. Both orders share one departure.")}</p>
    </div>
    <figure className={s.plot}>
      <figcaption>{t("짐·기체와 이동체 사이의 최소 이격","Nearest moving obstacle")} · mm</figcaption>
      <svg viewBox="0 0 602 237" aria-label={t("같은 출발 상황의 거리 비교","Distance for the same departure")} role="img">
        <g fill="#646464" fontSize="14">
          {[0,ev.limit,500,ev.cap].map(v=><g key={v}>
            <text textAnchor="end" x="35" y={y(v)+5}>{v===ev.cap?"≥":""}{v}</text>
            <path d={"M42 "+y(v)+" H588"} stroke={v===ev.limit?"#555":"#dedede"} strokeDasharray={v===ev.limit?"6 4":undefined}/>
          </g>)}
          {[0,.25,.5,.75,1].map((v,i)=>{
            const k=first+v*(last-first);
            return <text textAnchor={v===0?"start":v===1?"end":"middle"} key={i} x={x(k)} y="224">{secs(k)} s</text>;
          })}
        </g>
        {ev.traces.map((q,i)=><polyline key={i} fill="none" stroke={i?"#191919":"#898989"} strokeWidth={i?3:2.5} strokeDasharray={i?undefined:"4 3"}
          points={q.mm.map((v,j)=>x(q.first+j).toFixed(1)+","+y(v).toFixed(1)).join(" ")}/>)}
        <path d={"M"+x(tick)+" 17 V202"} stroke="#595959" strokeWidth="1.25"/>
        {ev.traces.map((q,i)=>q.mm[tick-q.first]!==undefined&&<circle key={i} cx={x(tick)} cy={y(q.mm[tick-q.first])} r="5" stroke="#fff" fill={i?"#151515":"#888"}/>)}
      </svg>
      <input aria-label={t("기록 시각","Recorded time")} type="range" min={first} max={last} value={tick} step={1}
        aria-valuetext={secs(tick)+" s"} onChange={e=>setTick(Number(e.currentTarget.value))}/>
      <div className={s.reading}>
        <strong>{secs(tick)} s</strong>
        {ev.traces.map((q,i)=><span key={i}>{names[i]} {mm(q.mm[tick-q.first],ev.cap)} mm</span>)}
      </div>
      <div className={s.events}>{[t("첫 명령 차이","First divergence"),t("개선 전 최솟값","Earlier minimum"),t("개선 후 최솟값","Revised minimum")].map((q,i)=>
        <button type="button" aria-pressed={tick===marks[i]} onClick={()=>setTick(marks[i])} key={i}>{q}</button>)}</div>
      <p>{t("1 ms마다 수치 적분한 값을 0.1초 구간별 최솟값으로 표시합니다. 별도 재계측의 상한은 900 mm입니다. 기록을 다시 계산한 횟수는 완주에 더하지 않습니다.","Each point is the minimum of 100 one-millisecond samples. This separate check caps distances at 900 mm. Recalculation adds no completed moves.")}</p>
    </figure>
  </div>;
}

export default function Study1225({en,initial,archive=false}:Props){
  const [view,setView]=useState(0);
  const [record,selectRecord]=useState<"F050"|"F076">("F050");
  const pilot=view===1&&record==="F076";
  const showView=(next:number,item=record)=>{
    selectRecord(item);
    setView(next);
    // A copied link should open the visible recording, including after a furniture switch.
    if(!archive){
      const anchor=next===1?(item==="F076"?"#v1225-desk":"#v1225-trace"):"#v1225";
      if(location.hash!==anchor)window.history.replaceState(history.state,"",anchor);
    }
  };
  const playDesk=()=>{
    showView(1,"F076");
    document.getElementById(archive?"simulation-1225":"v1225")?.scrollIntoView({block:"start"});
  };
  useEffect(()=>{
    if(archive)return;
    const reveal=()=>{
      if(location.hash==="#v1225-trace"||location.hash==="#v1225-desk"){
        selectRecord(location.hash==="#v1225-desk"?"F076":"F050");
        setView(1);
      }
      else if(location.hash==="#v1225")setView(0);
    };
    reveal();
    window.addEventListener("hashchange",reveal);
    window.addEventListener("robot-reveal",reveal);
    return ()=>{window.removeEventListener("hashchange",reveal);window.removeEventListener("robot-reveal",reveal)};
  },[archive]);
  const [selected,select]=useState<number|null>(null);
  const [setId,changeSet]=useState(batches.length-1);
  const [phase,selectPhase]=useState(8);
  useEffect(()=>{
    if(!initial||archive)return;
    const show=()=>{select(null);setView(0);changeSet(batches.length-1);selectPhase(8)};
    window.addEventListener("deulso-show-order",show);
    return ()=>window.removeEventListener("deulso-show-order",show);
  },[archive,initial]);
  const t=(ko:string,us:string)=>en?us:ko;
  const site=(id:string)=>names[id][+en];
  const entry=routes[selected??Math.max(0,routeIndex(initial))];
  const swap=()=>select(routeIndex({from:entry.destination,to:entry.origin}));
  const r=entry.results[setId],set=batches[setId];
  const headline=(view===1||view===2)?batches.find(b=>b.id==="contour_recheck")!:set;
  const title=groups[headline.id][+en];
  const name=(v:string)=>labels[v]?.[+en]??v;
  const loaded=sample.carried.toFixed(2);
  const step=Math.min(phase,r.stages.length-1);
  const scope=t("9개 단지의 실내 충돌 형상에 시험용 승강기, 하역장과 연결 도로를 붙인 MuJoCo 모형입니다. 실내와 실제 도로가 한 좌표계로 연결된 단지는 "+info.registered+"/9입니다.",
     "MuJoCo combines interior collision geometry from nine estates with test lifts, bays and a connecting road. Interiors are registered to real roads at "+info.registered+"/9 sites.");
  const controls=(origin:boolean)=>{
    const here=origin?entry.origin:entry.destination;
    const other=origin?entry.destination:entry.origin;
    return <label>{origin?t("출발 단지","Pickup site"):t("도착 단지","Delivery site")}
      <span><select data-autonomy-site={origin?"from":"to"} value={here} onChange={e=>{
        const v=e.currentTarget.value;
        if(v===other)swap();
        else select(routeIndex(origin?{from:v,to:other}:{from:other,to:v}));
      }}>{sites.map(q=><option key={q} value={q}>{site(q)}</option>)}</select><ChevronDown size={15}/></span>
    </label>;
  };
  const complete=!!r.completed;
  const pair=(r.proof&&r.camera&&r.exact);
  const status=complete?(pair?<CircleCheck size={18}/>:<CircleDashed size={18}/>):<CircleX size={18}/>;
  return <section id={archive?"simulation-1225":"v1225"} className={s.study} data-trial-version={info.version}
    data-set={set.id} data-route={entry.origin+"-"+entry.destination} aria-label={t("들소의 자율 운반 시험","Deulso autonomous transport tests")}>
    {info.preview&&<div role="status">{t("검수 중 · 완료한 시험만 표시","Review copy · audited batches only")}</div>}
    {pilot?<DeskScope en={en}/>:view>3?<EvidenceTitle en={en} load={view===4}/>:<div className={s.head}>
      <div>
        <div className={s.kicker}>DEULSO {info.version} <span>/</span> MuJoCo · PhysX</div>
        <h3>{t("주문을 읽고 하역장을 고르는 들소","Choosing a loading bay from a camera reading")}</h3>
        <p>{t("빈 운반차로 출발해 TV를 찾고, 승강기와 트럭을 거쳐 지정한 수령대에 놓습니다. 다음 이동 명령은 카메라와 LiDAR 관측으로 정합니다. 시뮬레이터의 위치 정답이나 정해진 경로는 주지 않습니다.",
          "An empty carrier searches for the TV, takes the lift and truck, then places it on the assigned stand. It uses camera and LiDAR observations. It receives no simulator pose or planned route.")}</p>
      </div>
      <div className={s.lead}>
        <span>{title} · {t("완주","completed")}</span>
        <strong>{headline.passed}<small> / {headline.count}</small></strong>
        <span>{headline.proved}/{headline.pairs} {t("주문 쌍의 판단 확인","order pairs verified")}</span>
      </div>
    </div>}
    <p className={s.scope}>{scope}</p>
    <div className={s.tabs}>{[t("방향별 기록","By direction"),t("센서 관측","Sensors"),t("회피 판단","Avoidance"),t("시험 비교","Trials"),t("가구별 결과","Loads"),t("센서 이상","Sensor faults")].map((title,i)=>
      <button key={i} type="button" aria-pressed={view===i} onClick={()=>showView(i)}>{title}</button>)}</div>
    {view===0&&<>
      <div className={s.selects}>
        {controls(true)}
        <button type="button" onClick={swap} aria-label={t("출발지와 도착지 바꾸기","Swap pickup and delivery")}><ArrowLeftRight size={18}/></button>
        {controls(false)}
        <label>{t("시험 조건","Test set")}<span>
          <select data-autonomy-batch value={setId} onChange={e=>changeSet(+e.currentTarget.value)}>{batches.map((b,i)=>
            <option key={b.id} value={i}>{groups[b.id][+en]} · {b.passed}/{b.count}</option>)}</select>
          <ChevronDown size={15}/>
        </span></label>
      </div>
      <div className={s.summary} aria-live="polite">
        <div>{status}<b>{!complete&&r.finished?t("하역 후 불합격 · ","Released, failed · "):""}{name(r.cause)}</b></div>
        <span>{t("모의 시간","Simulated time")} {r.seconds.toFixed(1)} s</span>
        <span>{t("금지 접촉","Banned contacts")} {r.contacts}</span>
        <span>{t("이동체 이격","Actor gap")} {mm(r.gap)} mm</span>
        <span>{t("배치 오차","Placement error")} {r.mm==null?"—":r.mm.toFixed(2)+" mm"}</span>
      </div>
      <div className={s.path}>
        <div>
          <h4>{r.stages.length} / {phases.length} {t("단계 진입","stages reached")}</h4>
          <p>{t("각 단계의 관측 횟수를 시간으로 환산했습니다. 한 번의 관측과 판단에 0.1초를 배정했습니다.","Each recorded observation and control decision represents 0.1 s of simulation time.")}</p>
          <div className={s.stages}>
            {r.stages.map((v,i)=><button key={i} type="button" aria-pressed={step===i} onClick={()=>selectPhase(i)}>
              <span>{phases[i][+en]}</span> <i><em style={{width:100*v/Math.max(...r.stages)+"%"}}/></i>
              <span>{secs(v)} s</span></button>)}
          </div>
        </div>
        <div className={s.observation}>
          <div className={s.focus}>
            <div>{String(step+1).padStart(2,"0")} · {phases[step][+en]}</div>
            <strong>{number(r.stages[step])} <small>{t("회 관측","observations")}</small></strong>
            <span>{secs(r.stages.slice(0,step).reduce((x,y)=>x+y,0))}–{secs(r.stages.slice(0,step+1).reduce((x,y)=>x+y,0))} s</span>
          </div>
          <h4>{t("표지만 달라지면 어디로 갈까","What changes with a different sign?")}</h4>
          <p>{t("같은 출발 조건에서 목적지를 "+site(r.other)+"로 바꾼 주문과 짝지었습니다. 트럭 카메라 한 대의 RGB만 상대 주문의 영상으로 바꿔 명령이 갈라지는 순간까지 비교했습니다.",
             "The paired order leaves from the same setup for "+site(r.other)+". We substituted only the truck camera RGB from that order until the commands diverged.")}</p>
          <dl className={s.measures}>
            <div><dt>{t("첫 명령 차이","First command difference")}</dt><dd>{r.motion==null?"—":secs(r.motion)+" s"}</dd></div>
            <div><dt>{t("카메라 교체에 반응","Response to substituted RGB")}</dt><dd>{r.camera?t("확인","Yes"):t("미확인","Unconfirmed")}</dd></div>
            <div><dt>{t("기록으로 명령 재계산","Reconstructed commands")}</dt><dd>{r.exact?number(r.frames)+"/"+number(r.frames):t("불일치","Mismatch")}</dd></div>
            <div><dt>{t("두 주문 완주와 판단 검증","Both orders verified")}</dt><dd>{pair?t("통과","Pass"):t("미충족","Unmet")}</dd></div>
          </dl>
          <button className={s.counterpart} type="button" onClick={()=>select(routeIndex({from:entry.origin,to:r.other}))}>
            {t("짝 주문 보기","View paired order")} · {site(r.other)} <ArrowLeftRight size={15}/>
          </button>
        </div>
      </div>
      <OtherOrders en={en} from={entry.origin} to={entry.destination}/>
    </>}
    {view===1&&<>
      <div className={s.recordButtons} role="group" aria-label={t("관측을 볼 가구","Recorded item")}>
        <button type="button" data-tape="F050" aria-pressed={!pilot} onClick={()=>showView(1,"F050")}>{t("43형 TV","43-inch TV")} · F050</button>
        <button type="button" data-tape="F076" aria-pressed={pilot} onClick={()=>showView(1,"F076")}>{t("책상","Desk")} · F076</button>
      </div>
      <Observation1225 desk={pilot} key={record} phases={phases} en={en} count={pilot?desk.rows[0].frames:frameCount} repeat={ev.rerun}/>
    </>}
    {view===2&&<Clearance en={en}/>}

    {view===3&&<div className={s.comparison}>
      <h4>{t("같은 조건에서 달라진 결과","What changed on the same layouts")}</h4>
      <p>{t("한 묶음은 9개 단지를 잇는 72방향입니다. 같은 출발 조건으로 목적지만 다른 주문 두 건을 짝지었습니다. 조건을 바꾼 여러 시험을 서로 다른 현장으로 계산하지 않습니다.",
        "Each set covers 72 directions between nine sites. Two destination orders share each starting condition. Repetitions use the same site models.")}</p>
      <div className={s.history}>
        {batches.map((b,i)=><button key={b.id} type="button" onClick={()=>{changeSet(i);setView(0)}}>
          <span>{groups[b.id][+en]}</span>
          <span><i><em style={{width:100*b.passed/b.count+"%"}}/></i><b>{b.passed}/{b.count}</b></span>
          <span>{b.proved}/{b.pairs} {t("쌍 검증","pairs verified")}</span>
        </button>)}
      </div>
      <p>{t("초기 실패는 승강기 정렬 시간 초과였습니다. 접근을 바꾸고 다른 배치를 시험하자 두 건이 250 mm 이격 기준을 지키지 못했습니다. 윤곽 기억을 적용한 첫 배치와 문제 배치는 같은 시드의 재시험입니다. 새 시드 묶음만 별도 검증으로 남겼습니다.",
        "Initial failures came from lift alignment timeouts. After the approach changed, two orders fell below 250 mm on a different layout. Memory trials reuse the first and problem layouts. Only the last set uses reserved seeds.")}</p>
      <div className={s.secondary}>
        <div>
          <h4>{t("문이 다시 닫혔을 때","When the door closed again")}</h4>
          <p>{t("새 관측으로 판단한 대조 시험은 "+doors.adaptive+"/"+doors.samples+"건 통과했습니다. 이전 주행의 명령을 그대로 재생하면 "+doors.openLoopContacts+"/"+doors.samples+"건에서 문에 닿았습니다.",
            "Adaptive control passed "+doors.adaptive+"/"+doors.samples+" checks. Replaying old commands caused door contact in "+doors.openLoopContacts+"/"+doors.samples+" cases.")}</p>
        </div>
        <div>
          <h4>{t("물리 엔진 교차 확인","Cross-engine checks")}</h4>
          <dl className={s.measures}>{info.solvers.map(q=><div key={q.key}>
            <dt>{({
              solvers_release:t("초기 제동","Initial brake"),
              solvers_shaft:t("정지 제동 변경","Revised holding brake"),
              gpu_order:t("두 하역장","Two bays"),
              gpu_recheck:t("회피 재시험","Avoidance retest"),
              gpu_fresh:t("새 시드","Reserved seeds")
            } as Record<string,string>)[q.key]}</dt><dd>{q.aligned}/{q.tested}</dd>
          </div>)}</dl>
          <p>{t("L40S PhysX 5 ms와 MuJoCo 1 ms가 공통 조건을 모두 만족한 건수입니다. 바퀴 모델과 접촉 판정 범위가 달라 별도 비교합니다.",
            "Both L40S PhysX (5 ms) and MuJoCo (1 ms) had to pass shared checks. Tire and contact models differ. These counts are separate.")}</p>
        </div>
      </div>
      <div className={s.secondary}>
        <div>
          <h4>{t("윤곽 기억 제어기","Contour memory controller")}</h4>
          <p>{t("총 "+totals.n+"건, 출발 조건 "+totals.seeds+"개에서 완주 "+totals.passed+"건, 짝 검증 "+totals.pairs+"쌍, 금지 접촉 "+totals.contacts+"건을 기록했습니다.",
            "Across "+totals.n+" runs and "+totals.seeds+" starts we recorded "+totals.passed+" completions, "+totals.pairs+" verified pairs and "+totals.contacts+" banned contacts.")}</p>
        </div>
        <div>
          <h4>{t("하역장 한 곳만 둔 별도 시험","Single-bay study")}</h4>
          <p>{t("같은 72방향에서 세 번씩 시험해 "+info.single.passed+"/"+info.single.n+"건이 완주했습니다. 세 번 모두 통과한 방향은 "+info.single.always+"/72개입니다. 하역장을 선택하는 시험과 합치지 않았습니다.",
            "Across three repetitions of 72 directions, "+info.single.passed+"/"+info.single.n+" runs completed. "+info.single.always+"/72 directions passed each time. These results are separate from bay selection.")}</p>
        </div>
      </div>
    </div>}
    {view===3&&<Comparisons en={en} phases={phases}/>}
    {view===4&&<LoadResults en={en} play={playDesk} initial={entry.origin+"-"+entry.destination}/>}
    {view===5&&<SignalResults en={en}/>}
    <div className={s.notes}>
      {!info.preview&&<p className={s.receipts}>
        <a href="/modular-robot/journey/v1225/orders.csv" download="deulso-v1.2.25-orders.csv">{t("두 목적지 중 선택 · 4종 주문별 결과","Two candidate bays · 4 loads")} · CSV</a>
        <a href="/modular-robot/journey/v1225/coverage.csv" download="deulso-v1.2.25-coverage.csv">{t("단일 하역장 · 100종 시험 범위","Single bay · coverage of 100 items")} · CSV</a>
        <a href="/modular-robot/journey/v1225/release.json" download="deulso-v1.2.25-release.json">{t("시험 조건과 파일 해시","Study scope and file hashes")} · JSON</a>
      </p>}
      {pilot&&<p>{t("책상 순중량 "+desk.net+" kg, 별도 운반틀 U2를 사용한 예비 시험입니다. TV 시험과 분리합니다. 같은 출발 조건의 두 주문은 독립적인 두 장소가 아닙니다.",
        "The "+desk.net+" kg desk used a separate U2 fixture. The pilot is reported separately from the TV. Two orders share each initial condition.")}</p>}
      {view!==4&&!pilot&&<p>{t("시험 대상은 순중량 "+sample.net+" kg의 43인치 TV F050입니다. 운반 장구를 합친 하중은 "+loaded+" kg입니다. 준비한 받침과 시각 표지, 승강기 호출 장치를 사용했습니다. 사람과 개는 합성 동작입니다.",
        "Tests use the "+sample.net+" kg F050 TV, "+loaded+" kg with fixtures, prepared stands, visual signs and a lift call interface. People and dogs are simulated.")}</p>}
      <p>{t("단지별 0.6.0·0.7.0 외관과 가구별 이사 재생은 시각 자료입니다. 실제 도로나 가정에서의 안전성은 검증하지 않았습니다.",
        "The 0.6.0 and 0.7.0 exteriors and furniture animations are visual references. Operation on actual roads and in homes remains unverified.")}</p>
    </div>
  </section>;
}
