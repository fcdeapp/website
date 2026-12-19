"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import data from "../_data/v1219.json";
import sites059 from "../_data/sites059.json";
import {names as siteNames} from "../_data/siteNames";
import {crossingPhase} from "./Study1216";
import StudyView from "./StudyView";
import {HistoricalStatus,historicalLabel,historicalReason,historicalRow,statusCounts} from "./HistoricalReview";
import c from "./study.module.css";
import f from "./study1218.module.css";
import g from "./study1219.module.css";

type Name=[string,string];
type Verdict="passed"|"held"|"failed";
type Condition={suite:string;id:string;name:Name;runs:number;expected:string|null;passed:number;passed_30:number;reasons:Record<string,number>;
  door_min_mm:number|null;cabin_min_mm:number|null;wheel_lost:number;shift_max_mm:number;tension_min_N:number|null;socket_max_mm:number;h1_moved_max_m:number;contact_max_mm:number;contact_runs:number;latch_beyond_max_mm:number|null;replays:string[]};
type Replay={key:string;suite:string;id:string;seed:number;status:string;expected:string|null;passed:boolean;passed30:boolean;missed:string[];asset:string;duration:number;
  checkpoints:{time:number;phase:string}[];
  metrics:{failure:{reason:string;time:number;phase:string;pose:[number,number,number]|null}|null;first_contact:{time:number;phase:string;geoms:string[]}|null;shift_mm:number};
  fixes:{keep_out:{phase:string;moved_m:number|null;gap_m:number}[]|null;pull:{force_N:number;tip_out_peak_mm:number;latch_peak_N:number;latched:boolean}|null;socket_mm:number|null}};
type LiftRow={site:string;model:{door_width_m:number;door_height_m:number;car_width_m:number;car_depth_m:number;car_height_m:number};
  registry:{lifts:number;with_load:number;loads:{rated_load_kg:number;lifts:number;max_car_area_m2:number;depth_bound_at_model_width_m:number;model_area_within_bound:boolean}[]};
  products:number;productCars:{grade:string;car:[number,number];door:[number,number]}[];fit:{model:number;bound:number|null;productMin:number|null;productMax:number|null};byCarrier:Record<string,number>;bed:Record<string,boolean>};
type MoveRow={key:string;suite:string;site:string;item:number;name:string;mass:number;tyre:string;passed:boolean;phase:string;failure:string|null;failed:string[];
  dropM:number|null;carMm:number|null;travelMm:number|null;putMm:number|null;placeMm:number|null;tilt:number|null;slip:number|null;
  stop:{error_mm?:number;t:number}|null};
type SourceVersions={checkedAt:string;driveFolder:string;ingest:{records:number;matchedDriveIdsAndNames:number;matchedDriveByteLengths:number;matchedLocalSha256:number};
  move:{routeVersion:string;furnitureVersion:string};rig:{furnitureVersion:string;liftModel:string;liftModelVersion:string};
  sites:Record<string,{moveInput:{interiorVersion:string;siteModelVersion:string};web:{overviewVersion:string;releaseVersion:string};driveLatest:{version:string}}>;
  seoul:{webOverviewVersion:string;driveLatest:{version:string}}};
type Release={version:string;
  data:{files:number;bytes:number;zips:number;zipTests:number;published:number;publishedRows:number;internal:number;internalRows:number;provenance:SourceVersions};
  lifts:{sites:LiftRow[];bedRigs:Record<string,{length:number;width:number;height:number}>};
  rig:{version:string;frozen:string;runs:number;poses:number;disagreements:number;gates:Record<string,number>;suites:{id:string;name:Name;conditions:Condition[]}[];reasons:Record<string,Name>;replays:Replay[]};
  moves:{pairs:number;runs:number;passed:number;poses:number;statuses:Record<string,number>;
    sites:Record<string,{pairs:number;planned:number;notRun:Record<string,number>;census:[number,number];repeat:[number,number]}>;rows:MoveRow[];
    failures:{phase:string;cause:string;keys:string[]}[];verification:{controls:number;disagreements:number;largestPassedJumpMm:number;flaggedFailedRuns:string[]};
    traces:{key:string;site:string;item:number;name:string;passed:boolean}[]};
  sheet:{file:string;rows:number}};
type Trace={key:string;t:number[];x:number[];y:number[];car:number[];tilt:number[];slip:number[];err:number[];phase:string[];put:number[];start:number[];route:number[][];exit:number[][];name:string;passed:boolean};

const release=data as unknown as Release;
const rig=release.rig,moves=release.moves;
const provenance=release.data.provenance;
const moveByKey=new Map(moves.rows.map(row=>[row.key,row]));
const order=["towerpalace","hannam","bangbae_grand_xi","onebailey","apgujeong","mokdong","eunma","olympic","jamsil"];
const phaseNames:Record<string,Name>={
  ROUND_TRIP_COMPLETE:["같은 층 왕복과 안착·해제 완료","Round trip, set-down and release complete"],
  OTHER_FLOOR_COMPLETE:["아래층 하차와 안착·해제 완료","Exit on the lower floor, set-down and release complete"],
  APPROACH_CLOSING_BLOCKED:["닫히는 문 앞에서 정지","Stopped before the closing doors"],
  CABIN_FIT_BLOCKED:["객실이 짧아 바닥에 내려놓음","Cabin too short, load set down outside"],
  PIN_PARTIAL:["잠금핀이 덜 들어가 인양 거부","Lift refused, locking pin not fully in"],
  TAKEUP_POWER_LOSS:["조임 전원이 끊겨 인양 거부","Lift refused, take-up power lost"],
  SOCKET_SLIP:["연결 바가 소켓에서 빠짐","Tie bar out of its socket"],
  STUCK_AT_SILL:["문턱에 걸려 멈춤","Stuck at the sill"],
  CONTACT:["의도하지 않은 접촉","Unintended contact"],
  H1_CLEAR_BEFORE_ALIGN:["정렬 전 H1이 비켜섬","H1 clears before the alignment"],
  H1_CLEAR_BEFORE_LOWER:["침대를 내리기 전 H1이 비켜섬","H1 clears before the bed is lowered"],
  PULL_DISTURBANCE:["연결 바를 빼는 방향으로 힘을 가함","Cradles sheared along the tie bar"],
  H1_TAKES_RAMP:["H1이 경사판을 치움","H1 takes the plate away"],
  RAMP_LAID_FOR_EXIT:["하차용 경사판을 놓음","Plate laid for the exit"],
};
const notRun:Record<string,Name>={
  PICKUP_FAILED_V126:["v1.2.6에서 바닥 인양이 실패한 가구","Floor pickup failed in v1.2.6"],
  PICKUP_SPACE:["출발지에 DF-1을 세우고 뺄 공간 없음","No room for DF-1 at the pickup"],
  PUTDOWN_SPACE:["승강장에 내려놓을 자리 없음","No put-down spot on the landing"],
  CAR_TOO_SHORT:["승강기 객실이 짧음","Car too short"],CAR_STOP:["승강기 안 정차점을 바꿀 수 없음","Car stop cannot be moved"],EXIT_PATH:["하차 경로 없음","No exit path"],
};
const carriers:Record<string,Name>={mode_S:["레일(S)","Rails (S)"],mode_L:["발끝 리프트(L)","Toe lift (L)"],mode_U:["세움(U)","Upright (U)"],cradle_1218:["v1.2.18 크래들","v1.2.18 cradle"],carrier_1213a:["v1.2.13-a 운반대","v1.2.13-a carrier"]};
const verdictOf=(x:Condition):Verdict=>x.passed<x.runs?"failed":x.expected&&!completed.includes(x.expected)?"held":"passed";
const of=(v:number|null|undefined,unit:string,digits=1)=>v===null||v===undefined?"–":`${v.toFixed(digits)} ${unit}`;
const conditions=rig.suites.flatMap(x=>x.conditions);
// Conditions that failed in the final v1.2.18 run, as retested here (v1.2.18 name in the comment).
const retested:[string,string][]=[["h1","side_500"],["h1","turn_45"],["accel","step_032"],["sill","ramp_sill_25"],["sill","ramp_sill_30"],["sill","ramp_sill_35"],["level","ramp_car_high_30"],["level","ramp_car_low_30"]]; // side_500, turn_45, acc_step_032, sill_25/30/35, car_high_30, car_low_30
const completed=["ROUND_TRIP_COMPLETE","OTHER_FLOOR_COMPLETE"];
const groups:[string,string[]][]=[["pickup",["settle","lift","enter","lower","away"]],["route",["route","park"]],["car",["car"]],["exit",["exit","arrive","insert"]],["put",["handover","leave","setdown","clear","done"]]];
const indoorGroup="v1219-moves";
const moveOutcome=(x:{key:string},en:boolean)=>historicalLabel(indoorGroup,x.key,en);
const moveStatus=(x:{key:string})=>historicalRow(indoorGroup,x.key);
const moveCount=(rows:{key:string}[])=>statusCounts(rows.map(moveStatus));

const tone:Record<string,string>={pickup:"#9a6b2f",route:"#2f6b8e",car:"#7a4ea0",exit:"#2f8e6b",put:"#b0542a"};
const groupOf=(p:string)=>groups.find(([,ps])=>ps.includes(p))?.[0]??"route";
const lifts0=()=>[...release.lifts.sites].sort((a,b)=>order.indexOf(a.site)-order.indexOf(b.site));

function PlanTrace({trace,row,en}:{trace:Trace;row:MoveRow;en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const [frame,setFrame]=useState(0);
  const [play,setPlay]=useState(false);
  const lastFrame=trace.t.length-1;
  const playing=play&&frame<lastFrame;
  useEffect(()=>{
    if(!playing)return;
    const timer=window.setTimeout(()=>setFrame(frame+1),Math.max(16,(trace.t[frame+1]-trace.t[frame])*250));
    return ()=>window.clearTimeout(timer);
  },[playing,frame,trace]);
  const pts=[...trace.route,...trace.exit,trace.put,trace.start].map(p=>[p[0],p[1]]).concat(trace.x.map((x,i)=>[x,trace.y[i]]));
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const pad=.8,x0=Math.min(...xs)-pad,x1=Math.max(...xs)+pad,y0=Math.min(...ys)-pad,y1=Math.max(...ys)+pad;
  const W=Math.max(x1-x0,1),H=Math.max(y1-y0,1),sw=Math.max(W,H)/260;
  const P=(x:number,y:number)=>`${(x-x0).toFixed(3)},${(y1-y).toFixed(3)}`;
  const segs:{group:string;d:string}[]=[];
  trace.x.forEach((x,i)=>{const gp=groupOf(trace.phase[i]);const last=segs.at(-1);const pt=P(x,trace.y[i]);
    if(!last||last.group!==gp)segs.push({group:gp,d:(last?last.d.split(" ").at(-1)+" ":"")+pt});else last.d+=" "+pt;});
  return <figure className={g.trace} data-move-replay={trace.key}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("짐 중심의 평면 궤적","Plan trace of the item centre")}>
      <polyline points={trace.route.map(p=>P(p[0],p[1])).join(" ")} className={g.plan} strokeWidth={sw*3}/>
      <polyline points={trace.exit.map(p=>P(p[0],p[1])).join(" ")} className={g.plan} strokeWidth={sw*3} strokeDasharray={`${sw*5} ${sw*4}`}/>
      {segs.map((s,i)=><polyline key={i} points={s.d} stroke={tone[s.group]} strokeWidth={sw*1.6} className={g.path}/>)}
      <circle cx={trace.start[0]-x0} cy={y1-trace.start[1]} r={sw*4} fill={tone.pickup}/>
      <rect x={trace.put[0]-x0-sw*4} y={y1-trace.put[1]-sw*4} width={sw*8} height={sw*8} fill={tone.put}/>
      <circle cx={trace.x[frame]-x0} cy={y1-trace.y[frame]} r={sw*5} fill={tone[groupOf(trace.phase[frame])]} stroke="#fff" strokeWidth={sw}/>
    </svg>
    <figcaption>{groups.map(([k])=><span key={k}><i style={{background:tone[k]}}/>{({pickup:t("바닥에서 들기","Pickup"),route:t("세대 → 승강기","Unit to lift"),car:t("승강기 하강","Car ride"),exit:t("하차·진입","Exit and approach"),put:t("내려놓기","Put-down")} as Record<string,string>)[k]}</span>)}
      <span>{t("회색 실선 · 저장 경로, 회색 점선 · 계획한 하차 경로, 색 선 · 실제 짐 중심. 동그라미는 출발, 네모는 내려놓을 자리입니다. 두 층은 같은 평면에 겹쳐 그렸습니다.","Grey solid · stored route, grey dashed · planned exit, coloured · the item centre as simulated. Circle · pickup, square · put-down. Both floors are drawn on one plan.")}</span>
      <span><HistoricalStatus compact group="v1219-moves" id={row.key} en={en}/></span>
      <span>{t(
        `${moveOutcome(row,en)} · 승강기 하강 ${of(row.dropM,"m",1)} · 운반 중 최대 기울기 ${of(row.tilt,"°",2)} · 최대 밀림 ${of(row.slip,"mm")}`,
        `${moveOutcome(row,en)} · car ride ${of(row.dropM,"m",1)} · max carried tilt ${of(row.tilt,"°",2)} · max slip ${of(row.slip,"mm")}`
      )}</span>
      {row.stop?.error_mm!==undefined&&<span>{t(`기록 종료 시 경로 편차 ${row.stop.error_mm.toFixed(2)} mm`,`Path deviation at record end ${row.stop.error_mm.toFixed(2)} mm`)}</span>}
    </figcaption>
    <div className={c.switcher}>
      <button type="button" onClick={()=>{if(frame===lastFrame)setFrame(0);setPlay(!playing);}}>{playing?t("일시 정지","Pause"):t("재생 ×4","Play ×4")}</button>
      <input type="range" aria-label={t("연속 이사 재생 위치","Move playback position")} min={0} max={lastFrame} value={frame}
        onChange={event=>{setPlay(false);setFrame(Number(event.currentTarget.value));}}/>
      <output>{trace.t[frame].toFixed(2)} s · {trace.phase[frame]} · {t("추종 오차","Tracking error")} {trace.err[frame].toFixed(1)} mm</output>
    </div>
  </figure>;
}

export default function Study1219({en}:{en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const pick=(name?:Name)=>name?.[+en];
  const site=(s:string)=>siteNames[s]?.[en?1:0]??s;
  const [open,setOpen]=useState(false);
  const [shown,show]=useState<Verdict|"all">("all");
  const [selected,select]=useState(rig.replays[0]?.key);
  const [traceKey,setTraceKey]=useState(moves.traces.find(x=>x.passed)?.key??moves.traces[0]?.key);
  const [trace,setTrace]=useState<Trace|null>(null);
  const [traceError,setTraceError]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const reveal=()=>{if(location.hash==="#v1219")setOpen(true)};
    reveal();window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  useEffect(()=>{
    if(!open||!traceKey)return;
    const ctl=new AbortController();
    fetch(`/modular-robot/journey/v1219/moves/${traceKey}.json`,{signal:ctl.signal}).then(async response=>{
      if(!response.ok)throw new Error(String(response.status));
      const recording:Trace=await response.json();
      if(recording.key!==traceKey||!recording.t.length)throw new Error("Invalid move trace");
      if(!ctl.signal.aborted)setTrace(recording);
    }).catch(()=>{if(!ctl.signal.aborted)setTraceError(true);});
    return ()=>ctl.abort();
  },[open,traceKey]);
  const trial=rig.replays.find(x=>x.key===selected)??rig.replays[0];
  const condition=conditions.find(x=>x.suite===trial.suite&&x.id===trial.id)!;
  const label=(phase:string)=>pick(phaseNames[phase])??pick(rig.reasons[phase])??crossingPhase(phase,en)??phase.replaceAll("_"," ").toLowerCase();
  const suite=(id:string)=>rig.suites.find(x=>x.id===id)?.conditions??[];
  const [main]=suite("main"),[floor]=suite("floor");
  const fixed=retested.map(([s,id])=>conditions.find(x=>x.suite===s&&x.id===id)).filter((x):x is Condition=>!!x);
  const ablation=suite("ablation");
  const h1off=ablation.find(x=>x.id==="side_500_no_keep_out"),h1on=suite("h1");
  const latched=suite("latch"),unlatched=ablation.find(x=>x.id==="pull_40_no_latch");
  const city=sites059.seoul.against;
  const oversized=lifts0().filter(r=>r.registry.loads.some(l=>!l.model_area_within_bound)).map(r=>{const over=r.registry.loads.filter(l=>!l.model_area_within_bound);
    return site(r.site)+(over.length<r.registry.loads.length?` (${over.map(l=>`${l.rated_load_kg} kg`).join(", ")})`:"")});
  const counts=useMemo(()=>conditions.reduce((sum,x)=>({...sum,[verdictOf(x)]:sum[verdictOf(x)]+1}),{passed:0,held:0,failed:0}),[]);
  const verdicts:Record<Verdict|"all",string>={all:t("전체","All"),passed:t("통과","Passed"),held:t("예정대로 멈춤","Stopped as planned"),failed:t("실패 포함","With failures")};
  const census=moves.rows.filter(x=>x.suite==="census"),repeat=moves.rows.filter(x=>x.suite==="repeat"),recheck=moves.rows.filter(x=>x.suite==="recheck_1210a");
  const censusCount=moveCount(census),repeatCount=moveCount(repeat);
  const activeTrace=trace?.key===traceKey?trace:null;
  const move=traceKey?moveByKey.get(traceKey):undefined;
  const causes=(x:Condition)=>Object.entries(x.reasons).map(([k,n])=>`${completed.includes(k)&&x.expected&&!completed.includes(x.expected)?t("예상한 실패 없이 완료","Completed, expected failure absent"):pick(rig.reasons[k])??label(k)} ${n}${t("회","×")}`).join(", ");
  const lifts=lifts0();
  const bb=lifts.find(r=>r.site==="bangbae_grand_xi"),bp=bb?.productCars[0];
  return <section id="v1219" className={`${c.study} ${f.free}`} style={{scrollMarginTop:100}}>
    <h2>v1.2.19 · {t("승강기 크기로 고른 운반 방식과 연속 이사","Carriers chosen by lift size and continuous moves")}</h2>
    <p>{t(
      `9개 단지 승강기에 운반 방식별로 가구 100종 중 몇 종이 들어가는지 계산했습니다. 가장 많은 가구가 들어가는 레일 방식으로 연속 이사 후보를 계획했고, 경로와 작업 공간이 확보된 ${Object.values(moves.sites).filter(x=>x.planned>0).length}곳에서 바닥 인양부터 30 m 하강과 하역까지 시험했습니다. 세운 침대 크래들은 v1.2.18에서 나온 문제 네 가지를 고쳐 다시 시험했습니다.`,
      `We checked which of the 100 items fit the nine lifts on each carrier. Rails fit the most items. We tested pickup, a 30 m lift ride and set-down at the ${Object.values(moves.sites).filter(x=>x.planned>0).length} sites with a usable route and working space. The upright bed cradle was retested after four fixes to v1.2.18.`
    )}</p>
    <p className={f.notice}>{t("모든 결과는 MuJoCo 시뮬레이션입니다. 9개 단지 어느 승강기도 실측 자료가 없어, 단지 모형과 승강기 등록 정보로 판단했습니다. 목적지 승강장은 출발 층 승강장을 30 m 아래에 복사한 것입니다.","All results are MuJoCo simulations. No lift at the nine sites has been measured. The judgement rests on the site models and the lift registers. The destination landing is the origin landing copied 30 m down.")}</p>
    <dl className={c.metrics}>
      <div><dt>{t("실내 모형 운반 · 건조 본시험","Indoor model moves · dry trial set")}</dt><dd>{censusCount.pass} {t("안착 확인","setdowns")}</dd></div>
      <div><dt>{t("같은 가구 다시 · 마모 바퀴","Same pairs again · worn tyres")}</dt><dd>{repeatCount.pass} {t("안착 확인","setdowns")}</dd></div>
      <div><dt>{t("크래들 정상 왕복 · 새 시드","Cradle round trips · new seeds")}</dt><dd>{main?.passed}/{main?.runs}</dd></div>
      <div><dt>{t("v1.2.18에서 실패한 조건 · 수정 후","Conditions that failed in v1.2.18 · after the fixes")}</dt><dd>{fixed.reduce((s,x)=>s+x.passed,0)}/{fixed.reduce((s,x)=>s+x.runs,0)}</dd></div>
    </dl>
    <details className={c.archive} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t("결과 자세히 보기","Show the results")}</summary>
      {open&&<>
        <h3>{t("1 · 운반 방식과 승강기 크기","1 · Carriers and lift size")}</h3>
        <p>{t(
          "문을 곧게 지나 객실 안에서 사방과 위로 25 mm씩 남으면 들어간다고 봤습니다. 모형 치수 외에, 등록된 정격하중이 허용하는 최대 카 면적(EN 81-20 표 6)으로 깊이를 줄인 경우와 제조사 카탈로그의 카도 함께 계산했습니다.",
          "A carrier fits when it passes the door straight and keeps 25 mm on every side and above in the car. Besides the model car, the depth is also cut to the largest car area the registered rated load allows (EN 81-20 Table 6), and manufacturer catalogue cars are checked."
        )}</p>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("단지별 승강기 적합성","Lift fit by site")}><table>
          <thead><tr><th scope="col">{t("단지","Site")}</th><th scope="col">{t("모형 카 폭×깊이","Model car W×D")}</th><th scope="col">{t("문 폭×높이","Door W×H")}</th>
            <th scope="col">{t("등록 정격하중","Rated load")}</th><th scope="col">{t("가장 큰 등록 하중이 허용하는 깊이","Depth the largest registered load allows")}</th>
            <th scope="col">{t("들어가는 가구 · 모형","Items that fit · model")}</th><th scope="col">{t("· 하중 상한","· load bound")}</th><th scope="col">{t("· 제조사 카탈로그 카","· catalogue cars")}</th>
            <th scope="col">{t("레일 / 발끝 / 세움","Rails / toe / upright")}</th><th scope="col">{t("세운 침대 크래들","Bed cradle")}</th></tr></thead>
          <tbody>{lifts.map(r=>{const m=r.model,top=r.registry.loads.at(-1);return <tr key={r.site}>
            <th scope="row">{site(r.site)}</th><td>{m.car_width_m.toFixed(2)}×{m.car_depth_m.toFixed(2)} m</td><td>{m.door_width_m.toFixed(2)}×{m.door_height_m.toFixed(2)} m</td>
            <td>{r.registry.loads.length?r.registry.loads.map(l=>`${l.rated_load_kg} kg ×${l.lifts}`).join(", "):"–"}</td>
            <td>{top?`${top.depth_bound_at_model_width_m.toFixed(2)} m`:"–"}</td>
            <td>{r.fit.model}/100</td><td>{r.fit.bound??"–"}</td><td>{r.fit.productMin===null?"–":r.fit.productMin===r.fit.productMax?r.fit.productMin:`${r.fit.productMin}–${r.fit.productMax}`}</td>
            <td>{r.byCarrier.mode_S} / {r.byCarrier.mode_L} / {r.byCarrier.mode_U}</td><td>{r.bed.cradle_1218?t("모형에서만 들어감","Model car only"):t("안 들어감","Does not fit")}</td>
          </tr>})}</tbody>
        </table></div>
        <p>{t(
          `${oversized.join(", ")}은 지금까지 쓴 모형 카가 등록 정격하중으로 가능한 최대 면적보다 큽니다. 실제 카가 더 작다면 들어가는 가구도 줄어듭니다.${bb&&bp?` 방배의 제조사 카탈로그 카(${bp.car[0].toFixed(2)}×${bp.car[1].toFixed(2)} m)는 모형(${bb.model.car_width_m.toFixed(2)}×${bb.model.car_depth_m.toFixed(2)} m)보다 ${(bb.model.car_depth_m-bp.car[1]).toFixed(1)} m 얕습니다.`:""} 세운 침대 크래들은 타워팰리스 B66 모형에만 들어가, 기본 방식은 레일로 정했습니다.`,
          `At ${oversized.join(", ")} the model car used so far is larger than the registered rated load allows. A smaller real car takes fewer items.${bb&&bp?` Bangbae's manufacturer catalogue car (${bp.car[0].toFixed(2)}×${bp.car[1].toFixed(2)} m) is ${(bb.model.car_depth_m-bp.car[1]).toFixed(1)} m shallower than the model (${bb.model.car_width_m.toFixed(2)}×${bb.model.car_depth_m.toFixed(2)} m).`:""} The upright bed cradle fits only the Tower Palace B66 model, so rails are the default.`
        )}</p>

        <h3>{t("2 · 단지별 연속 이사","2 · Continuous moves by site")}</h3>
        <p>{t(
          `v1.2.6의 저장 경로가 승강기 안까지 이어지는 레일 방식 조합 ${moves.pairs}개를 모두 계획했습니다. 출발지와 목적지의 공간, 승강기 안 정차점, 하차 경로와 내려놓을 자리는 시뮬레이션 전에 자동으로 정했습니다. 계획이 안 된 조합은 실행하지 않고 이유와 함께 남겼습니다.`,
          `All ${moves.pairs} rail pairs whose stored v1.2.6 route reaches into the car were planned. Pickup and put-down room, the stop in the car, the exit and the put-down spot are set before any simulation. Pairs that could not be planned were not run and are listed with the reason.`
        )}</p>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("단지별 연속 이사","Continuous moves by site")}><table>
          <thead><tr><th scope="col">{t("단지","Site")}</th><th scope="col">{t("조합","Pairs")}</th><th scope="col">{t("실행","Run")}</th><th scope="col">{t("본시험 · 안착 / 물리 미충족 / 미확인","Census · setdown / physical condition unmet / unconfirmed")}</th><th scope="col">{t("마모 바퀴 · 안착 / 물리 미충족 / 미확인","Worn tyres · setdown / physical condition unmet / unconfirmed")}</th><th scope="col">{t("실행하지 않은 이유","Not run because")}</th></tr></thead>
          <tbody>{order.map(s=>{const x=moves.sites[s];if(!x)return null;return <tr key={s}>
            <th scope="row">{site(s)}</th><td>{x.pairs}</td><td>{x.planned}</td>{[census,repeat].map((runs,i)=>{
              const local=runs.filter(r=>r.site===s), totals=moveCount(local);
              return <td key={i}>{local.length?`${totals.pass} / ${totals.fail} / ${totals.unknown+totals.undecided+totals.safe}`:"—"}</td>;
            })}
            <td>{Object.entries(x.notRun).map(([k,n])=>`${pick(notRun[k])??k} ${n}`).join(", ")||"–"}</td></tr>})}</tbody>
        </table></div>
        <p>{t(`실내 모형 기록 ${moves.rows.length}건입니다. 바닥 지지와 받침 해제가 기록되면 안착으로 집계합니다. 경로 편차에서 끝난 기록은 그 뒤 도착이 확인되지 않습니다.`,
          `${moves.rows.length} indoor-model records. A setdown requires recorded floor support and carrier release. A record ending at the path cutoff does not establish arrival.`)}</p>
        <label className={c.switcher}>{t("연속 이사 리플레이","Continuous move replay")}
          <select value={traceKey} onChange={event=>{setTrace(null);setTraceError(false);setTraceKey(event.currentTarget.value);}}>
            {moves.traces.map(x=><option key={x.key} value={x.key}>{site(x.site)} · F{String(x.item).padStart(3,"0")} · {moveOutcome(x,en)}{moveByKey.get(x.key)?.suite==="repeat"?t(" · 마모 바퀴"," · worn tyres"):""}</option>)}
          </select>
        </label>
        {traceError?<p role="alert">{t("리플레이를 불러오지 못했습니다.","The replay could not be loaded.")}</p>
          :activeTrace&&move?<PlanTrace key={activeTrace.key} trace={activeTrace} row={move} en={en}/>
          :<p role="status">{t("리플레이를 불러오는 중입니다.","Loading replay.")}</p>}
        <details><summary>{t(`실행한 ${census.length+repeat.length+recheck.length}회 전체`,`All ${census.length+repeat.length+recheck.length} runs`)}</summary>
          <div className={f.table} tabIndex={0}><table>
            <thead><tr><th scope="col">{t("단지 · 가구","Site · item")}</th><th scope="col">{t("시험","Suite")}</th><th scope="col">{t("결과","Result")}</th><th scope="col">{t("승강기 안 최소 여유","Least room in the car")}</th>
              <th scope="col">{t("배치 오차","Placement error")}</th><th scope="col">{t("최대 기울기","Max tilt")}</th><th scope="col">{t("최대 밀림","Max slip")}</th></tr></thead>
            <tbody>{moves.rows.map(r=><tr key={r.key} data-verdict={moveStatus(r)?.[2]==="pass"?"passed":moveStatus(r)?.[2]==="fail"?"failed":moveStatus(r)?.[2]==="undecided"?"ended":"unknown"}>
              <th scope="row">{site(r.site)} · F{String(r.item).padStart(3,"0")} {r.name}</th><td>{r.suite==="census"?t("본시험","Census"):r.suite==="repeat"?t("마모 바퀴","Worn tyres"):t("v1.2.10-a 재확인","v1.2.10-a recheck")}</td>
              <td title={historicalReason(indoorGroup,r.key,en)}>{moveOutcome(r,en)}</td><td>{of(r.travelMm,"mm",0)}</td><td>{of(r.placeMm,"mm")}</td><td>{of(r.tilt,"°",2)}</td><td>{of(r.slip,"mm")}</td>
            </tr>)}</tbody>
          </table></div>
        </details>
        <p>{t(
          `v1.2.10-a의 승강기 하강 모델에서 오류를 찾아 고쳤습니다. 10 ms 제어 주기 안의 1 ms 계산마다 카 높이를 주기 시작 값으로 되돌려, 바닥이 10 ms 동안 멈춰 있다가 한 번에 떨어졌습니다. 고친 모델로 v1.2.10-a의 시험 ${recheck.length}회를 다시 돌렸고, ${moveCount(recheck).pass}건에서 바닥 안착과 받침 해제를 확인했습니다.`,
          `A fault in the car model of v1.2.10-a was found and fixed. Within each 10 ms control tick the car height was put back to the tick's start at every 1 ms step, so the floor held still for 10 ms and then dropped at once. The ${recheck.length} runs of v1.2.10-a were repeated with the fixed model, and ${moveCount(recheck).pass} records confirm floor setdown and carrier release.`
        )}</p>

        <h3>{t("3 · 크래들 · v1.2.18에서 나온 문제 네 가지","3 · Cradle · four problems found in v1.2.18")}</h3>
        <ul className={g.list}>
          <li>{t("H1 회피: 정렬 전과 침대를 내리기 전에, 크래들과 누운 침대가 차지할 자리를 미리 계산해 H1이 그 밖으로 비켜섭니다.","H1 keep-out: before aligning and before lowering the bed, H1 moves out of the area the rig and the lying bed will take.")}</li>
          <li>{t("가감속 상한: 어떤 주행 명령이 와도 가속도를 0.5 m/s² 이하로 바꿉니다.","Acceleration cap: every drive command is limited to 0.5 m/s².")}</li>
          <li>{t("연결 바 걸쇠: 바를 잠근 순간의 위치에서 바 끝이 1.5 mm 넘게 더 빠지지 않게 붙잡습니다.","Tie-bar latch: once the bar is pinned, its tip cannot back out more than 1.5 mm past where it was.")}</li>
          <li>{t("문턱 경사판: 승강장 쪽 경사판은 H1이 깔았다가 문이 닫히기 전에 치웁니다. 객실 단차에는 객실 안 쐐기판을 씁니다.","Sill plates: H1 lays the landing plate and takes it away before the doors close. A wedge in the car covers a level step.")}</li>
        </ul>
        <div className={c.switcher} role="group" aria-label={t("결과별로 보기","Filter by result")}>
          {(["all","passed","held","failed"] as const).map(k=><button type="button" key={k} aria-pressed={shown===k} onClick={()=>show(k)}>{verdicts[k]} {k==="all"?conditions.length:counts[k]}</button>)}
        </div>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("조건별 결과","Results by condition")}><table>
          <thead><tr><th scope="col">{t("조건","Condition")}</th><th scope="col">{t("통과","Passed")}</th><th scope="col">{t("문 여유","Door")}</th><th scope="col">{t("객실 여유","Cabin")}</th>
            <th scope="col">{t("매트리스 이동","Mattress shift")}</th><th scope="col">{t("바 끝 빠짐","Tie-bar tip out")}</th><th scope="col">{t("H1 이동","H1 moved")}</th><th scope="col">{t("실패 원인","Cause")}</th></tr></thead>
          {rig.suites.map(s=>{const rows=s.conditions.filter(x=>shown==="all"||verdictOf(x)===shown);return rows.length>0&&<tbody key={s.id}>
            <tr className={f.group}><th scope="rowgroup" colSpan={8}>{pick(s.name)}</th></tr>
            {rows.map(x=><tr key={x.id} data-verdict={verdictOf(x)} aria-current={x===condition||undefined}>
              <th scope="row">{x.replays.length?<button type="button" onClick={()=>{select(x.replays[0]);stage.current?.scrollIntoView({block:"nearest",behavior:"smooth"})}}>{pick(x.name)}</button>:pick(x.name)}</th>
              <td>{x.passed}/{x.runs}</td><td>{of(x.door_min_mm,"mm",0)}</td><td>{of(x.cabin_min_mm,"mm",0)}</td><td>{of(x.shift_max_mm,"mm")}</td><td>{of(x.socket_max_mm,"mm")}</td>
              <td>{x.h1_moved_max_m?`${x.h1_moved_max_m.toFixed(2)} m`:"–"}</td><td>{causes(x)||"–"}</td></tr>)}
          </tbody>})}
        </table></div>
        <p>{t(
          "수정을 하나씩 끄고 같은 조건을 다시 돌려, v1.2.18의 실패가 다시 나는지 봤습니다.",
          "Each fix was switched off in turn and the same condition rerun, to see whether the v1.2.18 failure comes back."
        )}</p>
        <ul className={g.list}>{ablation.map(x=><li key={x.id}>{pick(x.name)} · {t(`실패 재현 ${x.passed}/${x.runs}`,`failure back in ${x.passed} of ${x.runs}`)}</li>)}</ul>
        {latched.length>0&&<p>{t(
          `연결 바를 40·80 N으로 당겼을 때, 바 끝은 걸쇠를 건 위치에서 최대 ${Math.max(...latched.map(x=>x.latch_beyond_max_mm??0)).toFixed(1)} mm 더 나왔고 소켓에서는 최대 ${Math.max(...latched.map(x=>x.socket_max_mm)).toFixed(1)} mm 나와 있었습니다(한계 10 mm). 나머지는 걸쇠를 걸기 전, 바를 끼울 때 이미 나와 있던 거리입니다.${unlatched?` 걸쇠가 없으면 40 N에서 ${unlatched.runs}회 중 ${unlatched.passed}회 10 mm를 넘어 빠졌습니다.`:""}`,
          `Sheared at 40 and 80 N, the tie-bar tip came out at most ${Math.max(...latched.map(x=>x.latch_beyond_max_mm??0)).toFixed(1)} mm past where the latch was set, and stood at most ${Math.max(...latched.map(x=>x.socket_max_mm)).toFixed(1)} mm out of the socket (limit 10 mm). The rest was already out when the bar was pinned, before the latch was set.${unlatched?` Without the latch, ${unlatched.passed} of ${unlatched.runs} runs passed 10 mm at 40 N.`:""}`
        )}</p>}
        {h1off&&h1off.passed<h1off.runs&&<p>{t(
          `H1 회피를 끄면 v1.2.18에서는 2회 모두 접촉했지만, 이번에는 ${h1off.runs}회 중 ${h1off.contact_runs}회만 접촉했고 가장 깊은 접촉은 ${h1off.contact_max_mm.toFixed(1)} mm였습니다. 그래서 접촉을 막은 것이 H1 회피 덕분이라고까지는 말할 수 없습니다. 확인한 것은 H1이 침대가 놓일 자리와 겹치는지 미리 계산해 비켜선다는 것입니다. 회피를 켠 H1 시험 ${h1on.reduce((n,x)=>n+x.runs,0)}회에서는 접촉이 없었습니다.`,
          `With H1 keep-out off, v1.2.18 touched in both runs. Here ${h1off.contact_runs} of ${h1off.runs} runs touched, at most ${h1off.contact_max_mm.toFixed(1)} mm deep. So the absence of contact cannot be credited to the keep-out alone. What it shows is that H1 predicts the overlap with the bed's final place and steps aside. With keep-out on, none of the ${h1on.reduce((n,x)=>n+x.runs,0)} H1 runs touched.`
        )}</p>}
        <p>{t(
          "경사판으로 문턱 30 mm까지 넘었습니다. 35 mm부터는 경사판 위에서 장비가 올라가 높이 2.20 m 문의 위 여유가 25 mm 아래로 떨어졌고, 장비는 문 앞에서 안전 정지했습니다. 문 높이 2.25 m에서는 40 mm도 통과했습니다. 객실 쐐기판으로는 객실이 40 mm 낮을 때와 30 mm 높을 때 통과했고, 40 mm 높으면 같은 이유로 멈췄습니다(문 2.25 m에서는 통과).",
          "With plates the rig crossed 30 mm sills. From 35 mm the plate lifts it to within 25 mm of a 2.20 m door head, and it stopped safely before the door. With a 2.25 m door 40 mm also passed. The car wedge covered a car 40 mm low and 30 mm high. At 40 mm high it stopped for the same reason (it passed with a 2.25 m door)."
        )}</p>
        <div ref={stage} className={f.stage}>
          <div className={c.info}><strong>{pick(condition.name)}</strong><span data-verdict={historicalRow("v1219-fixture",trial.key)?.[2]==="fail"?"failed":historicalRow("v1219-fixture",trial.key)?.[2]==="safe"?"held":historicalRow("v1219-fixture",trial.key)?.[2]==="pass"?"passed":"unknown"} className={f.verdict}><HistoricalStatus compact group="v1219-fixture" id={trial.key} en={en}/></span>
            {condition.replays.length>1&&condition.replays.map(k=>{const row=rig.replays.find(x=>x.key===k)!;
              return <button type="button" key={k} className={f.seed} aria-pressed={k===trial.key} onClick={()=>select(k)}>{t("시드","Seed")} {row.seed} · {historicalLabel("v1219-fixture",k,en)}</button>})}
          </div>
          {trial.metrics.failure&&<p className={f.failure}>{t("최초 실패","First failure")} · {trial.metrics.failure.time.toFixed(1)}{t("초","s")} · {label(trial.metrics.failure.phase)} · {pick(rig.reasons[trial.metrics.failure.reason])??label(trial.metrics.failure.reason)}
            {trial.metrics.first_contact&&<> · <code>{trial.metrics.first_contact.geoms.join(" / ")}</code></>}</p>}
          {trial.fixes.pull&&<p>{t(`연결 바를 ${trial.fixes.pull.force_N} N으로 밀었을 때 바 끝이 최대 ${trial.fixes.pull.tip_out_peak_mm.toFixed(1)} mm 빠졌습니다.`,`Sheared at ${trial.fixes.pull.force_N} N, the tie-bar tip came out ${trial.fixes.pull.tip_out_peak_mm.toFixed(1)} mm at most.`)}{trial.fixes.pull.latched?t(` 걸쇠가 받은 힘 최대 ${trial.fixes.pull.latch_peak_N.toFixed(0)} N.`,` Peak latch force ${trial.fixes.pull.latch_peak_N.toFixed(0)} N.`):t(" 걸쇠 없음.", " No latch.")}</p>}
          <StudyView key={trial.asset} asset={trial.asset} en={en} label={t("크래들 승강기 탑승 시험","Cradle lift trial")} duration={trial.duration} compact phaseLabel={label}
            ending={trial.metrics.failure&&trial.duration>6?t("실패 4초 전부터 재생","Play the last 4 seconds"):undefined}
            checkpoints={trial.checkpoints.map(e=>({time:e.time,label:label(e.phase)}))}/>
        </div>

        <h3>{t("4 · 데이터셋 갱신","4 · Data update")}</h3>
        <p>{t(
          `연속 이사에는 v${provenance.move.routeVersion}의 경로와 가구 v${provenance.move.furnitureVersion}를 썼습니다. 크래들은 타워팰리스 ${provenance.rig.liftModel} 승강기 모형 v${provenance.rig.liftModelVersion}와 침대 자료 v${provenance.rig.furnitureVersion}를 사용했습니다. Drive 최신판 열은 ${provenance.checkedAt.slice(0,10)}의 배포 목록입니다. 시험 결과는 아래 실내 입력에 해당합니다.`,
          `The move tests used v${provenance.move.routeVersion} routes and v${provenance.move.furnitureVersion} furniture. The cradle used the Tower Palace ${provenance.rig.liftModel} lift model v${provenance.rig.liftModelVersion} and v${provenance.rig.furnitureVersion} bed data. The Drive column lists releases as of ${provenance.checkedAt.slice(0,10)}. Test results apply to the indoor inputs shown below.`
        )} <a href={provenance.driveFolder}>{t("Drive 배포 폴더","Drive release folder")}</a></p>
        <div className={f.table} tabIndex={0} role="region" aria-label={t("시험·웹·Drive 버전","Test, web and Drive versions")}><table>
          <thead><tr><th scope="col">{t("대상","Area")}</th><th scope="col">{t("연속 이사 실내 입력","Move test interior input")}</th><th scope="col">{t("웹 개요 모델","Web overview model")}</th><th scope="col">{t("Drive 최신판","Latest Drive release")}</th></tr></thead>
          <tbody>{order.map(s=>{const row=provenance.sites[s];return <tr key={s}><th scope="row">{site(s)}</th><td>v{row.moveInput.interiorVersion}</td><td>v{row.web.overviewVersion}</td><td>v{row.driveLatest.version}</td></tr>;})}
            <tr><th scope="row">{t("서울 전역","Seoul")}</th><td>–</td><td>v{provenance.seoul.webOverviewVersion}</td><td>v{provenance.seoul.driveLatest.version}</td></tr>
          </tbody>
        </table></div>
        <p>{t(
          `단지 웹 개요 9곳은 v0.5.7입니다. 준비한 자료에서 다시 내보낸 ${sites059.sameAs057}곳은 기존 파일과 바이트가 같았고, 은마는 기존 파일을 사용합니다. 서울 v${provenance.seoul.webOverviewVersion}은 전역 지도에 표시합니다. v0.1.0과 비교해 42 m 칸 ${(city.roofChangedShare*100).toFixed(0)}%에서 지붕 높이가 0.5 m 넘게 달라졌습니다.`,
          `All nine web site overviews use v0.5.7. ${sites059.sameAs057} re-exported overviews matched the existing files byte for byte. Eunma uses its existing file. The city map uses Seoul v${provenance.seoul.webOverviewVersion}. Roof heights differ from v0.1.0 by more than 0.5 m in ${(city.roofChangedShare*100).toFixed(0)}% of the 42 m cells.`
        )}</p>

        <h3>{t("5 · 승강기 실측 양식","5 · Lift measurement sheet")}</h3>
        <p>{t(
          `등록된 승강기 ${release.sheet.rows}행에 문 폭·높이, 카 폭·깊이·높이, 문턱 높이와 틈, 정지 단차를 적을 칸을 만들었습니다. 다섯 치수를 채운 행은 다음 계산에서 실측 프로필로 들어가 위 표를 다시 계산합니다.`,
          `${release.sheet.rows} rows, one per registered lift, with columns for door width and height, car width, depth and height, sill height and gap, and the level step at a stop. Rows with all five dimensions enter the next run as measured profiles and the table above is recomputed.`
        )} <a href={release.sheet.file} download>{t("양식 내려받기 (CSV)","Download the sheet (CSV)")}</a></p>
        <p>{t(
          `크래들 ${rig.runs}건의 자세 ${rig.poses.toLocaleString()}개와 연속 이사 ${moves.runs}건의 자세 ${moves.poses.toLocaleString()}개를 독립 검산했습니다. 판정 불일치는 각각 ${rig.disagreements}건, ${moves.verification.disagreements}건이었습니다.`,
          `Independent checks covered ${rig.poses.toLocaleString()} poses from ${rig.runs} cradle runs and ${moves.poses.toLocaleString()} poses from ${moves.runs} moves. The checks found ${rig.disagreements} cradle and ${moves.verification.disagreements} move verdict disagreements.`
        )}</p>
      </>}
    </details>
  </section>;
}
