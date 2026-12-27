"use client";

import {sceneModule} from "./sceneModule";
import routeLimits from "../_data/routes060.json";
import {getSeries,latest,routeData,runOf,type Edition,type Place} from "../_data/moveSeries";
import {createElement,useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import Image from "next/image";
import {ArrowLeft,ArrowRight,ScanSearch,ChevronDown,Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import {names} from "../_data/siteNames";
import {MoveRecovery} from "./Shipment";
import s from "../robot.module.css";
import m from "./move.module.css";
import v from "./shipment.module.css";

type Pair={from:string;to:string};
type Shift={seconds:number;sill_margin_mm:number;end_margin_mm:number;side_margin_mm:number;drift_mm:number;hoist_n:number;min_wheel_n:number;travel_m:number};
export type Load={id:string;ko:string;en:string;kg:number;total:number;assumed:boolean;size:number[];frame:number[];refused:Record<string,string[]>};
export type Run={expected?:"stop"|"deliver"|"operator";matched?:boolean;src:string;dst:string;load:string;place?:[string,string];record:string;digest:string;bytes:number;seconds:number;verdict:"delivered"|"stopped"|"failed";reason:string;stage:string;
  bad_contacts:number|null;wheel_loss_ms:number|null;slip_mm:number|null;tilt_relative_deg:number|null;drive_peak_nm:number|null;placement_mm:number|null;placement_deg:number|null;
  actor_gap_mm:number|null;replans:number|null;lift_margins_mm:Record<string,number[]>|null;gate:{raise:Shift|null;lower:Shift|null};holds:Record<string,number>};
type Chapter={action:string;time:number;seconds:number};
type Status={speed:number;travel:number;turn:number;load:number;wheel:number;hoist:number;force:number;torque:number};
type Info={duration:number;chapters:Chapter[];cautions:[number,string][];statusAt:(time:number)=>Status;
  record:{name:string;success:boolean;halted:boolean;termination:string;road:number;engine:string;frames:number}};
// These labels belong to the archived Study1230 results.
export const loads=getSeries("1.2.30").loads;
const thumbs="/modular-robot/journey/v1230/loads/";
const label=(key:string,en:boolean)=>names[key]?.[en?1:0]??"";
const clock=(n:number)=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
const span=(n:number,en:boolean)=>en?Math.floor(n/60)+" min "+Math.round(n%60)+" s":Math.floor(n/60)+"분 "+Math.round(n%60)+"초";


const labels:Record<string,[string,string]>={
  prepare:["운반틀 상승 · 하중 확인","Raise frame · check load"],
  home_out:["세대 안 주행","Through the home"],
  lift_down:["승강기 탑승","Board the lift"],
  ride_down:["1층으로 하강","Ride down"],
  leave_down:["승강기 하차","Leave the lift"],
  to_staging:["집결 장소로 이동","To the staging spot"],
  wait_truck:["차량 대기","Wait for the truck"],
  to_gate:["파워게이트로 이동","To the power gate"],
  gate_up:["플랫폼 앞 정렬","Line up with the platform"],
  climb:["플랫폼 진입","Climb the platform"],
  raise:["플랫폼 상승","Platform rises"],
  cross:["적재함 진입","Onto the truck bed"],
  strap:["운전자 고정끈 체결","Driver straps the load"],
  fold:["파워게이트 접기","Fold the gate"],
  road:["시험 도로 주행","Test road drive"],
  unfold:["파워게이트 펴기","Unfold the gate"],
  unstrap:["운전자 고정끈 해제","Driver frees the load"],
  gate_down:["하차 준비","Ready to unload"],
  leave_bed:["적재함에서 플랫폼으로","Bed to platform"],
  lower:["플랫폼 하강","Platform lowers"],
  descend:["지면으로 내려오기","Down to the ground"],
  to_entrance:["공동현관으로 이동","To the entrance"],
  lift_up:["승강기 탑승","Board the lift"],
  ride_up:["목적층으로 상승","Ride up"],
  leave_up:["승강기 하차","Leave the lift"],
  home_in:["도착 세대 안 주행","Into the new home"],
  place:["내려놓기","Set down"],
};
const caption=(a:string,en:boolean)=>labels[a]?.[en?1:0]??a;
const arrival=new Set(["unfold","unstrap","gate_down","leave_bed","lower","descend","to_entrance","lift_up","ride_up","leave_up","home_in","place"]);
const gateSteps=new Set(["gate_up","climb","raise","cross","gate_down","leave_bed","lower","descend"]);
const cautionText:Record<string,[string,string]>={
  vulnerable_user:["사람 감지 · 정지","Person detected · stopped"],
  moving_return:["움직이는 물체 · 정지","Moving object · stopped"],
  reacquire:["주변 다시 확인 중","Checking again"],
  operator_pause:["앱 정지 요청 · 대기","Paused from the app"],
  link_lost:["앱 연결 끊김 · 대기","App link lost · waiting"],
  sensor_stop:["센서 신호 없음 · 정지","No sensor data · stopped"],
  guard:["가까운 물체 · 감속·정지","Close object · held"],
};
const refusal:Record<string,[string,string]>={
  weight:["총중량 초과","total weight"],home_passage:["세대·층 통로 폭 부족","the route from room to lift is too narrow"],
  lift_door:["승강기 문 폭 부족","the lift door is too narrow"],lift_head:["승강기 문 높이 부족","the lift door is too low"],
  lift_depth:["승강기 깊이 부족","the lift car is too short"],lift_width:["승강기 폭 부족","the lift car is too narrow"],
};
const ending:Record<string,[string,string]>={
  stopped_from_app:["앱에서 작업자가 정지를 요청했습니다","Stop requested by the operator in the app"],
  finish_signal:["목적지에 내려놓았습니다","Set down at the destination"],
  path_obstructed:["통과할 길을 찾지 못해 멈췄습니다","Stopped: no passable way"],
  frontier_empty:["살펴볼 곳이 남지 않아 멈췄습니다","Stopped: nothing left to explore"],
  footprint_blocked:["현재 자리에서 움직일 공간이 없어 멈췄습니다","Stopped: no room to move"],
  search_timeout:["갈 곳을 제한 시간 안에 찾지 못했습니다","Stopped: destination not found in time"],
  dock_timeout:["승강기에 맞춰 서지 못했습니다","Stopped: could not line up with the lift"],
  portal_blocked:["승강기 문 앞이 막혀 멈췄습니다","Stopped: lift doorway blocked"],
  gate_blocked:["파워게이트 앞이 막혀 멈췄습니다","Stopped: gate blocked"],
  cabin_too_short:["승강기 깊이가 부족해 타지 않았습니다","Stopped: lift car too short"],
  contact:["의도하지 않은 접촉이 생겼습니다","Unintended contact"],
  time_limit:["제한 시간이 지났습니다","Time limit reached"],
};
const missed=(r:Run,en:boolean)=>(en?"Test failed":"시험 불합격")+(r.wheel_loss_ms?en?`: wheel load lost for ${r.wheel_loss_ms} ms`:`: 바퀴 하중 ${r.wheel_loss_ms} ms 끊김`:"")+(r.bad_contacts?en?": contact":": 접촉":"");
const said=(table:Record<string,[string,string]>,key:string,en:boolean)=>table[key]?.[en?1:0]??(en?"Stop":"정지")+" · "+key;

/** What keeps the frame out of, or is not known about, the entrance of an estate on this route. */
const entrances=(estates:Record<string,Place>,from:string,to:string,en:boolean)=>[from,to].filter(q=>estates[q]&&!estates[q].open).map(q=>
  names[q][en?1:0]+" "+(en?"Bldg "+estates[q].building.replace("동",""):estates[q].building)+": "+(en?estates[q].detail_en:estates[q].detail));

/** Why a load cannot use a route, taken from the same limits as the app. */
export function refusalsOf(load:Load,from:string,to:string){
  return [from,to].filter(Boolean).flatMap(site=>(load.refused[site]??[]).map(code=>({site,code})));
}

export function LoadPicker({en,selected,change,from,to,choose,previous,edition,onEdition}:Pair&{edition:Edition;onEdition:(e:Edition)=>void;en:boolean;selected:Load;change:(id:string)=>void;choose:(pair:Pair)=>void;previous:()=>void}){
  const strip=useRef<HTMLDivElement>(null);
  const t=(ko:string,english:string)=>en?english:ko;
  const [more,setMore]=useState([false,false]);
  const measure=useCallback(()=>{
    const el=strip.current;
    if(el)setMore([el.scrollLeft>3,el.scrollLeft+el.clientWidth<el.scrollWidth-3]);
  },[]);
  useEffect(()=>{
    const el=strip.current;
    if(!el)return;
    const observer=new ResizeObserver(measure);observer.observe(el);
    return ()=>observer.disconnect();
  },[measure]);
  useEffect(()=>{
    const el=strip.current,b=el?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if(el&&b&&(b.offsetLeft<el.scrollLeft||b.offsetLeft+b.offsetWidth>el.scrollLeft+el.clientWidth))el.scrollLeft=b.offsetLeft+(b.offsetWidth-el.clientWidth)/2;
  },[selected.id]);
  const {loads,runs,estates}=getSeries(edition);
  const run=runOf(from,to,selected.id,edition),refused=refusalsOf(selected,from,to);
  const check=edition===latest&&to?routeData(from,to,selected.id):undefined;
  const stepped=check?.status==="x"&&!refused.length;
  const others=runs.filter(r=>r.load===selected.id);
  const state=!to?"open":run?run.verdict:(refused.length||stepped)?"refused":"untested";
  return <div className={v.inventory} data-product-picker data-load-state={state} data-move-edition={edition}>
    <div className={v.editions}>
      <div role="group" aria-label={t("재생 기록 버전","Replay edition")}>
        {([latest,"1.2.30"] as Edition[]).map(e=>
          <button type="button" key={e} data-choose-edition={e} aria-pressed={edition===e} onClick={()=>onEdition(e)}>v{e}</button>)}
      </div>
      <span>{edition===latest?t("72방향 · 방향마다 한 가지 짐을 시험했습니다.","72 routes · one load tested per route."):t("이전 시험 기록","Earlier trials")}</span>
    </div>
    <div className={v.pickerTitle}>
      <div><strong>{t("옮길 짐","Choose a load")}</strong><span>{t("가구·가전 11종, 상자 2종","11 items and 2 box sets")}</span></div>
      {(more[0]||more[1])&&<div>
        {[0,1].map(i=><button key={i} type="button" disabled={!more[i]} aria-label={i?t("다음 짐","Next items"):t("이전 짐","Previous items")} onClick={()=>{
          const el=strip.current;if(el)el.scrollBy({left:(i?1:-1)*el.clientWidth*.82,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
        }}>{i?<ArrowRight size={16}/>:<ArrowLeft size={16}/>}</button>)}
      </div>}
    </div>
    <div ref={strip} className={v.items} role="group" aria-label={t("짐 종류","Load")} onScroll={measure}>
      {loads.map(i=><button type="button" key={i.id} data-item-choice={i.id} aria-pressed={i.id===selected.id} data-refused={edition===latest&&to?routeData(from,to,i.id).status==="x":refusalsOf(i,from,to).length>0} onClick={()=>change(i.id)}>
        <Image unoptimized alt="" loading="eager" src={thumbs+i.id+".webp"} width={104} height={80}/>
        <span>{en?i.en:i.ko}</span>
      </button>)}
    </div>
    <p className={v.handoff} data-handoff="self">
      <b>{t("사람이 짐을 운반 자세로 준비하고 고정합니다.","A person positions and secures the load.")}</b>{" "}
      {t("시뮬레이션에서 들소는 세대와 트럭 사이를 이동하고 파워게이트로 상하차합니다. 트럭은 별도 운전자가 운전합니다.","In simulation Deulso moves between the home and truck via the power gate. A separate driver operates the truck.")}
    </p>
    <div className={v.model} aria-live="polite">
      <span><b>{en?selected.en:selected.ko}</b> · {selected.kg} kg{selected.assumed&&t(" (가정)"," (assumed)")} · {edition===latest?t("사전 점검 총중량","Preflight mass"):t("운반틀 포함","With frame")} {selected.total} kg · {selected.frame.join(" × ")} mm</span>
      <button type="button" data-previous-method className={v.compare} onClick={previous}>{t("이전 방식 보기","Earlier methods")}</button>
    </div>
    <div className={v.model} data-load-status>
      {state==="open"?<span>{t("도착지를 고르면 시험 결과가 나옵니다.","Choose a destination to see the test result.")}</span>:
      run?<span><b>{run.verdict==="delivered"?t("시뮬레이션 완주","Completed in simulation"):run.expected==="stop"&&run.matched?t("계단 앞 정지 · 목표 충족","Stopped at steps as planned"):t("시뮬레이션 중단","Stopped in simulation")}</b> · {span(run.seconds,en)}{run.verdict!=="delivered"&&" · "+said(ending,run.reason,en)}{run.verdict==="failed"&&" · "+missed(run,en)}{!run.place&&" · "+t("대표 건물 모형","representative building model")}{run.verdict==="delivered"&&check?.status==="x"&&<strong className={v.conflict}>{t("계단이 있는 실제 출입구를 반영한 사전 점검에서는 보류됩니다.","Preflight blocks this route because of steps at the estate entrance.")}</strong>}{entrances(estates,from,to,en).length>0&&<span data-entrance-note> · {entrances(estates,from,to,en).join(" · ")}</span>}</span>:
      stepped?<span><b>{t("출입구 계단으로 운반 보류","Blocked by entrance steps")}</b></span>:
      refused.length?<span><b>{t("모형 치수 기준 미충족","Outside model limits")}</b> · {[...new Set(refused.map(r=>label(r.site,en)+" "+said(refusal,r.code,en)))].join(" · ")}</span>:
      <span><b>{t("이 경로는 시험하지 않았습니다","Not tested on this route")}</b></span>}
      {!run&&to&&edition===latest&&<button className={v.compare} type="button" data-reset-tested onClick={()=>{const tested=runOf(from,to);if(tested)change(tested.load)}}>{t("이 방향에서 시험한 짐 선택","Select the tested load")}</button>}
      {!run&&to&&others.length>0&&<span className={v.tried}>{t("시험한 경로","Tested routes")}{others.slice(0,3).map(r=>
        <button type="button" key={r.record} className={v.compare} data-tested-route onClick={()=>choose({from:r.src,to:r.dst})}>{label(r.src,en)} → {label(r.dst,en)}</button>)}</span>}
    </div>
  </div>;
}

export function RecordNotes({en,from,to,load,edition}:Pair&{en:boolean;load:Load;edition:Edition}){
  const t=(ko:string,english:string)=>en?english:ko;
  const {lifts,estates}=getSeries(edition);
  const run=runOf(from,to,load.id,edition);
  const trial=run&&edition===latest?routeData(from,to,load.id).actual:undefined;
  const value=(n:number|null|undefined,unit:string,digits=1)=>n===null||n===undefined?"—":n.toFixed(digits)+" "+unit;
  return <details className={m.disclosure}>
    <summary><span>{t("경로와 시험 조건","Route and trial notes")}</span><Plus size={18} aria-hidden="true"/></summary>
    <div className={m.notes}>
      <p><b>{t("MuJoCo 물리 시뮬레이션 기록입니다","MuJoCo physics simulation record")}</b> · v{edition}. {t("모의 센서 입력과 출발 전 설정을 바탕으로 경로를 정했습니다. 실물 로봇으로 운반한 기록은 아직 없습니다.","Navigation used simulated sensor observations and pre-trip settings. No physical robot has carried a load yet.")}</p>
      <p>{t("출발은 이용자가 짐을 운반틀에 싣고 묶은 상태입니다. 무거운 가구를 운반틀에 올리고 내리는 작업은 시험에 포함하지 않았습니다. 적재함 고정끈과 차량 운전은 사람이 맡습니다.","Each run starts with the load already strapped to the frame. Lifting heavy furniture onto or off the frame was not tested. A person drives and straps the load in the truck.")}</p>
      <p>{t("파워게이트는 1톤 트럭용 수직형(허용 600 kg, 발판 810 + 730 mm)을 기준으로 했습니다. 로봇이 알맞게 타도록 진입 발판과 적재함 끝 경사판을 더했습니다. 두 부품은 실물 제작 전입니다.","The gate follows a vertical 1-ton truck gate rated 600 kg with an 810 + 730 mm platform. An entry plate and a bevelled sill plate were added. Neither part has been built.")}</p>
      {run&&<p data-run-metrics>{t("총 시간","Total")} {span(run.seconds,en)} · {t("의도하지 않은 접촉","Unintended contacts")} {run.bad_contacts??"—"} · {t("짐 미끄러짐","Load slip")} {value(run.slip_mm,"mm",2)} · {t("최대 바퀴 토크","Peak wheel torque")} {value(run.drive_peak_nm,"N·m",2)} · {t("경로 재계산","Replans")} {run.replans??"—"}
        {run.gate.raise&&<><br/>{t("파워게이트 상승","Gate up")} {run.gate.raise.seconds} s, {run.gate.raise.hoist_n.toFixed(0)} N{run.gate.lower&&<> · {t("하강","down")} {run.gate.lower.seconds} s, {run.gate.lower.hoist_n.toFixed(0)} N</>}</>}
        {run.placement_mm!==null&&<><br/>{t("내려놓은 위치 오차","Placement error")} {value(run.placement_mm,"mm")}</>}
      </p>}
      {trial&&run&&!run.place&&routeData(from,to,load.id).status==="x"&&<p className={v.conflict}>{t("대표 출입구가 적용돼 계단이 생략된 방향입니다. 이 기록으로 현장 통과를 판단할 수 없습니다.","The representative entrance omits the steps. This run cannot establish on-site clearance.")}</p>}
      {trial&&<p>{t("이 기록의 운반틀과 짐","Simulated carrier and load")} {trial.kg} kg. {t("아래 치수는 사전 점검표 기준입니다. 대표 출입구를 쓴 구간은 실제 시험 모형의 승강기와 다를 수 있습니다.","The dimensions below are for preflight. Lifts on routes with representative entrances may differ in the recorded scene.")}</p>}
      {[from,to].map((site,i)=>site&&lifts[site]?<p key={site}>{i?t("도착","Arrival"):t("출발","Departure")} · {label(site,en)} · {t("승강기 문","Lift door")} {lifts[site].door} × {lifts[site].head} mm · {t("카 내부","Cabin")} {lifts[site].width} × {lifts[site].depth} mm<br/>
        {trial&&<>{t("재생 모형의 문 폭 · 내부 폭 × 깊이","Replay door width · cab width × depth")} {trial.lifts[i][0]} · {trial.lifts[i][2]} × {trial.lifts[i][1]} mm<br/></>}
        <span data-move-evidence-site={site}>{routeLimits[site as keyof typeof routeLimits][Number(en)]}</span></p>:null)}
      {run?.place?<>
        <p>{t("건물 위치, 현관 앞 지면과 장애물은 단지 3D 모델에서, 승강기 문과 카 크기는 한국승강기안전공단 등록 자료에서, 세대 안은 평면도에서 가져왔습니다. 두 단지 사이의 도로는 100 m 안팎의 시험 도로입니다. 현장에서 잰 값은 없습니다.","Building position, the ground and obstacles in front of the entrance come from the estate’s 3D model, lift door and car sizes from the Korea Elevator Safety Agency register, and the home from its floor plan. The road between the two estates is a test road of about 100 m. Nothing was measured on site.")}</p>
        {!en&&run.place.map((building,i)=>{const site=i?run.dst:run.src;return <p key={site} data-estate-notes={site}>{label(site,en)} {building} · {(estates[site]?.notes??[]).join(". ")}</p>})}
      </>:<p>{t("실내와 공용부는 단지 자료로 만든 대표 모형입니다. 건물 밖 보행로는 평평한 시험 구간이고, 차량이 달리는 도로는 100 m 안팎의 시험 도로입니다. 실제 단지의 경사와 단차, 차량 진입, 승강기 치수는 확인하지 않았습니다.","Homes and shared areas are representative models built from site data. The outdoor path is a level test section, and the truck drives a test road of about 100 m. Slopes and steps at the real estates, vehicle access and lift dimensions are unconfirmed.")}{run&&entrances(estates,from,to,en).map(q=><span key={q}><br/>{q}</span>)}</p>}
      {load.assumed&&<p>{t("상자 무게는 가정한 값입니다.","Box weights are assumed.")}</p>}
      <p><a href="#simulation-trials" onClick={()=>window.setTimeout(()=>window.dispatchEvent(new Event("robot-reveal")),0)}>{t("전체 시험 결과와 이전 방식 비교","All results and comparison with the earlier method")}</a></p>
    </div>
  </details>;
}

function Readout({en,status,action,caution}:{en:boolean;status:Status;action:string;caution:string}){
  const t=(ko:string,english:string)=>en?english:ko;
  const gate=gateSteps.has(action),truck=["strap","fold","road","unfold","unstrap"].includes(action);
  return <div className={v.meter} data-record-readout="">
    {gate&&<div><b>{t("플랫폼 높이","Platform height")} {Math.round(1000*Math.max(0,status.hoist))} mm</b><span>{t("승강력","Lift force")} {Math.round(Math.abs(status.force))} N</span></div>}
    {truck?<div><b>{t("트럭 속도","Truck speed")} {(3.6*status.travel).toFixed(1)} km/h</b><span>{t("포드 바퀴 정지","Pod wheels at rest")}</span></div>:
      <div><b>{t("속도","Speed")} {status.speed.toFixed(2)} m/s</b><span>{t("바퀴 토크","Wheel torque")} {status.torque.toFixed(2)} N·m</span></div>}
    <div><b>{t("가장 가벼운 바퀴","Lightest wheel")}</b><span>{Math.round(status.wheel)} N</span></div>
    {caution&&cautionText[caution]&&!truck&&<div className={v.pressure} data-record-caution={caution}><b>{cautionText[caution][en?1:0]}</b><span/></div>}
  </div>;
}

type Props=Pair&{en:boolean;edition:Edition;run:Run;load:Load;slot:HTMLElement;active:boolean;back:()=>void;notes:ReactNode;onState:(s:"ready"|"failed"|"waiting")=>void};
export function RecordPlayer({en,from,to,run,edition,load,slot,active,back,notes,onState}:Props){
  const t=(ko:string,english:string)=>en?english:ko;
  const host=useRef<HTMLDivElement>(null);
  const [plan,setPlan]=useState<Info>();
  const [playing,setPlaying]=useState(true);
  const [speed,setSpeed]=useState(8);
  const [zoom,setZoom]=useState(1);
  const [near,setNear]=useState(false);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const [time,setTime]=useState(0);
  const current=useRef(0);
  const duration=plan?.duration??0;
  const seek=useCallback((n:number)=>{current.current=n;setTime(n)},[]);
  useEffect(()=>{
    const el=host.current;
    if(!el)return;
    const controller=new AbortController(),options={signal:controller.signal};
    const error=()=>{setFailed(true);setPlan(undefined);onState("failed")};
    el.addEventListener("journey-ready",event=>{
      const detail=(event as CustomEvent<Info>).detail;
      if(detail.record?.name!==run.record||!detail.duration||!detail.chapters.length)return error();
      setPlan(detail);onState("ready");
    },options);
    el.addEventListener("journey-error",error,options);
    sceneModule("journey",controller.signal).catch(()=>{if(!controller.signal.aborted)error()});
    return ()=>controller.abort();
  },[attempt,run.record,onState]);
  useEffect(()=>{
    if(!active||!playing||failed||!duration)return;
    let frame:number,last=performance.now();
    const tick=(now:number)=>{
      const next=Math.min(duration,current.current+speed*Math.max(0,Math.min(.1,(now-last)/1000)));
      last=now;seek(next);
      if(next>=duration)setPlaying(false);
      else frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[seek,duration,active,playing,speed,failed]);
  const stage=plan?.chapters.findLast(c=>c.time<=time+1e-5);
  const id=stage?.action??"";
  const strip=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const list=strip.current,step=list?.querySelector<HTMLElement>('[aria-current="step"]');
    if(!active||!list||!step||(list.contains(document.activeElement)&&document.activeElement!==step))return;
    const bounds=list.getBoundingClientRect(),button=step.getBoundingClientRect();
    if(button.left<bounds.left||button.right>bounds.right)list.scrollLeft+=button.left-bounds.left-(bounds.width-button.width)/2;
  },[active,id,en]);
  const caution=useMemo(()=>plan?.cautions.findLast(c=>c[0]*.1<=time+1e-5)?.[1]??"",[plan,time]);
  const status=plan?.statusAt(time);
  const over=!!plan&&time>=duration-.05;
  const site=arrival.has(id)?to:from,building=run.place?.[arrival.has(id)?1:0];
  const where=label(site,en)+(building?" "+(en?"Bldg "+building.replace("동",""):building):"");
  const inspection=near?t("전체 보기","Wide view"):t("바퀴·받침 확대","Inspect wheels");
  const jump=(action:string)=>{const c=plan?.chapters.find(i=>i.action===action);if(c){setNear(false);setZoom(1);seek(c.time)}};
  const recovery=failed&&<MoveRecovery en={en} time={time} reload={()=>{onState("waiting");setFailed(false);retry(n=>n+1)}}/>;
  return <div className={v.playback}>
    <div className={v.bar}>
      <button type="button" onClick={back} data-change-move><ArrowLeft size={16}/>{run.record.startsWith("order-")?t("기록 닫기","Close replay"):t("짐·경로 변경","Edit move")}</button>
      {stage&&<label className={v.chapter}>
        <span>{caption(id,en)}</span><ChevronDown size={15}/>
        <select aria-label={t("장면 이동","Jump to scene")} value={id} onChange={e=>jump(e.target.value)}>
          {plan?.chapters.map((c,i)=><option key={c.action} value={c.action}>{String(i+1).padStart(2,"0")} · {clock(c.time)} · {c.action==="road"?t("운송","Transit"):arrival.has(c.action)?t("도착","Delivery"):t("출발","Pickup")} · {caption(c.action,en)}</option>)}
        </select>
      </label>}
      <div className={v.tools} inert={!stage}>
        <button className={v.inspect} data-record-close onClick={()=>setNear(!near)} aria-label={inspection} title={inspection} aria-pressed={near}><ScanSearch size={16}/><span>{inspection}</span></button>
        <button onClick={()=>setZoom(z=>Math.max(.6,z-.2))} aria-label={t("축소","Zoom out")} disabled={zoom<=.61}><Minus size={15}/></button>
        <button onClick={()=>{setNear(false);setZoom(1)}} aria-label={t("배율 초기화","Reset zoom")}>{Math.round(zoom*100)}%</button>
        <button onClick={()=>setZoom(z=>Math.min(2.2,z+.2))} aria-label={t("확대","Zoom in")} disabled={zoom>=2.19}><Plus size={15}/></button>
      </div>
    </div>
    {!active&&recovery}
    {stage&&<div ref={strip} className={v.strip} role="group" aria-label={t("주요 장면","Key scenes")}>
      {plan?.chapters.map(c=><button key={c.action} onClick={()=>jump(c.action)} data-seek={c.action} aria-current={id===c.action?"step":undefined}>{caption(c.action,en)}</button>)}
    </div>}
    {notes}
    {createPortal(<div ref={host} className={s.journeyStage+" "+m.stage+" "+v.scene} data-full-move-frame data-move-evidence="physics-record" data-move-chapter={id} data-record={run.record}>
      <div className={m.replayScene} data-active="true">
        {!failed&&createElement("journey-viewer",{key:attempt,"aria-hidden":true,"data-mode":"record","data-edition":edition,"data-record":run.record,"data-digest":run.digest,
          "data-item":load.id,"data-time":time,"data-zoom":zoom,"data-view":near?"detail":undefined})}
      </div>
      {active&&recovery}
      {active&&!failed&&!stage&&<p role="status">{t("이사 기록을 다시 불러오는 중","Reloading the record")}</p>}
      {stage&&<>
        <div className={v.tag}>
          <div>{en?load.en:load.ko} <i/> {load.kg} kg</div>
          <b>{id==="road"?label(from,en)+" → "+label(to,en):where} · {caption(id,en)}</b>
        </div>
        <div className={v.badge}><span className={v.fullBadge}>{t("MuJoCo 시뮬레이션 기록","MuJoCo simulation record")}</span><span className={v.shortBadge}>{t("모의","Sim")}</span> · v{edition}</div>
        {status&&!over&&<Readout en={en} status={status} action={id} caution={caution}/>}
        {over&&<div className={v.note} role="status" data-record-verdict={run.verdict}><b>{said(ending,plan!.record.termination,en)}</b><br/>
          {run.verdict==="delivered"?t("시뮬레이션 완주","Completed in simulation"):run.expected==="stop"&&run.matched?t("계단 앞 정지 · 목표 충족","Stopped at steps as planned"):run.expected==="operator"&&run.matched?t("정지 요청에 따라 운반 종료","Move stopped on request"):t("시뮬레이션 중단 · 이후 구간은 기록이 없습니다","Stopped in simulation · nothing was recorded after this")} · {span(run.seconds,en)}{run.verdict==="failed"&&" · "+missed(run,en)}</div>}
        <div className={v.controller} data-move-playback-controls>
          <button aria-label={playing?t("일시 정지","Pause"):t("재생","Play")} onClick={()=>{if(time>=duration)seek(0);setPlaying(!playing)}}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
          <button aria-label={t("처음부터","Restart")} onClick={()=>{seek(0);setPlaying(true)}}><RotateCcw size={16}/></button>
          <time>{clock(time)} <span>/ {clock(duration)}</span></time>
          <input type="range" aria-label={t("이사 재생 위치","Move position")} aria-valuetext={clock(time)+" / "+clock(duration)} min={0} max={duration} step="any" value={time}
            style={{background:"linear-gradient(to right,#fff "+time/duration*100+"%,#fff5 0)"}} onChange={e=>{setPlaying(false);seek(+e.target.value)}}/>
          <label>{speed}×<ChevronDown size={14}/>
            <select aria-label={t("재생 속도","Playback speed")} value={speed} onChange={e=>setSpeed(+e.target.value)}>
              {[1,4,8,16].map(o=><option key={o} value={o}>{o}×</option>)}
            </select>
          </label>
        </div>
      </>}
    </div>,slot)}
  </div>;
}
