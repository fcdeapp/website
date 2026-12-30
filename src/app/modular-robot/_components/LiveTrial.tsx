"use client";

import {useEffect,useRef,useState} from "react";
import {Minus,Plus,RotateCcw} from "lucide-react";
import {initial,placeObstacle,sense,step,type Obstacle,type EventCode,type Observe} from "../_data/live128";
import data from "../_data/live.json";
import v1210 from "../_data/v1210.json";
import {names} from "../_data/siteNames";
import TrialAdvice from "./TrialAdvice";
import {Cameras,type Capture} from "./SensorViews";
import RecordedSensors from "./RecordedSensors";
import SensorTrial from "./SensorTrial";
import P0Trial from "./P0Trial";
import Study129 from "./Study129";
import Telemetry from "./Telemetry";
import s from "./live.module.css";
import c from "./study.module.css";

type View={capture:Capture;test:(time:number,kind:Obstacle,y:number,clock:number)=>number;observe:Observe;scale:(value:number)=>number;wide:(value:boolean)=>void};
type Props={en:boolean;run:{asset:string;seconds:number};context:string};
const choices:Record<Obstacle,string[]>={
  sequence:["돌발 상황 연속 시험","Incident sequence"],clear:["빈 통로","Clear"],cross:["보행자 횡단","Crossing pedestrian"],person:["보행자 위치 지정","Position a pedestrian"],box:["상자","Box"],dog:["반려견 횡단","Crossing dog"],cart:["대차 횡단","Crossing cart"],
};
const events:Record<EventCode,string[]>={
  PERSON:["보행자 감지 · 양보","Person detected · yielding"],UNKNOWN_OBJECT:["물체 감지 · 정지","Object detected · stopped"],
  HOLD:["통로 비움 · 확인 중","Clear · checking"],RESUME:["주행 재개","Resuming"],CLEAR:["통로 비움","Clear"],END:["진입 완료","Arrived"],
};

export default function LivePanel({en,initialSite}:{en:boolean;initialSite:string}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [mode,select]=useState<"v1210"|"current"|"previous"|"scout"|"p0"|"sense">("sense");
  const [site,pick]=useState(initialSite);
  const v1210Highlights=v1210.dynamic.highlights as Record<string,{clear?:{asset:string;seconds:number}}>;
  const source:Record<string,Props["run"]>=mode==="previous"?data.previous:data.current;
  const run=mode==="v1210"?(v1210Highlights[site]?.clear??v1210Highlights.towerpalace.clear!):(source[site]??source.onebailey);
  return <div id="live-trial" className={c.study+" "+s.panel} data-study="live">
    <div className={s.toolbar}>
      <h3>{t("자율주행 오차와 돌발 상황","Drive errors and incidents")}</h3>
      <div className={c.switcher}>
        <button aria-pressed={mode==="sense"} onClick={()=>select("sense")}>{t("센서 자율주행","Sensor drive")}</button>
        <button aria-pressed={mode==="v1210"||mode==="current"||mode==="previous"} onClick={()=>select("v1210")}>{t("승강기 진입 기록","Lift entry replay")}</button>
        <button aria-pressed={mode==="p0"} onClick={()=>select("p0")}>{t("장애물 데이터셋 P0–P4","Obstacle datasets P0–P4")}</button>
        <button aria-pressed={mode==="scout"} onClick={()=>select("scout")}>{t("H1 자율주행 기록","H1 driving replays")}</button>
      </div>
    </div>
    {mode==="sense"?<SensorTrial key={site} en={en} site={site} select={pick}/>:mode==="p0"?<P0Trial en={en}/>:mode==="scout"?<Study129 en={en} initialSite={site} scoutOnly/>:<>
      <div className={s.filters}>
        <select aria-label={t("단지","Site")} value={site} onChange={e=>pick(e.target.value)}>
          {Object.entries(names).map(([k,n])=><option key={k} value={k}>{n[+en]}</option>)}
        </select>
        <select aria-label={t("주행 기록","Drive recording")} value={mode} onChange={e=>select(e.target.value as "v1210"|"current"|"previous")}>
          <option value="v1210">{t("1.2.10 · 보조 감지 실물리","1.2.10 · guard-aware physics")}</option>
          <option value="current">{t("1.2.9 · 1.8 m 정면","1.2.9 · 1.8 m aligned")}</option>
          <option value="previous">{t("1.2.8 · 보정 후","1.2.8 · corrected")}</option>
        </select>
        <span>{t("모의 주행 기록에 장애물을 추가합니다. 실제 로봇과 연결되지 않습니다.","Obstacles added to recorded simulations. No physical robot connection.")}</span>
      </div>
      <LiveTrial key={run.asset} en={en} run={run} context={names[site][+en]}/>
    </>}
  </div>;
}

function LiveTrial({en,run,context}:Props){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const host=useRef<HTMLDivElement>(null);
  const [view,setView]=useState<View>(),[error,fail]=useState(false),[retry,reload]=useState(0);
  const [kind,choose]=useState<Obstacle>("sequence"),[position,place]=useState(0);
  const [state,set]=useState(initial),[playing,play]=useState(false),[wide,overview]=useState(false);
  const [epoch,resetAdvice]=useState(0);
  const {scene,y,actor,clock,gap}=sense(state,kind,position,view?.observe);
  const done=state.time>=run.seconds,blocked=scene!=="CLEAR"||state.hold>0;
  const x=useRef(-2);
  useEffect(()=>{
    const ctrl=new AbortController(),el=host.current!;
    const path="/modular-robot/study-v126.js?v=1230final";
    import(/* webpackIgnore: true */ path).then(m=>m.openView(el,"live/"+run.asset,"",ctrl.signal)).then((v:View)=>{
      if(!ctrl.signal.aborted)setView(v);
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[run.asset,retry]);
  useEffect(()=>{if(view)x.current=view.test(state.time,actor,y,clock)},[view,state.time,actor,y,clock]);
  useEffect(()=>{
    if(!playing||done||!view)return;
    let last=performance.now(),frame=0;
    const tick=(now:number)=>{
      const delta=Math.max(0,Math.min(.1,(now-last)/1000));
      last=now;
      if(!document.hidden)set(prev=>step(prev,kind,position,delta,run.seconds,view.observe));
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[playing,done,view,kind,position,run.seconds]);
  function reset(){
    play(false);set(initial());resetAdvice(i=>i+1);
  }
  function change(next:Obstacle,offset=0){
    // Never spawn a new crossing through a load that has already reached it.
    if(next!=="clear"&&(x.current> -1.62||done))reset();
    choose(next);place(offset);
    set(prev=>placeObstacle(prev,next,offset,view?.observe));
    resetAdvice(i=>i+1);
  }
  const status=done?t("진입 완료","Arrived"):blocked?(scene==="CLEAR"?t("통로 확인","Checking clearance"):t("장애물 대기","Waiting for clearance")):
    playing?t("진입 중","Entering"):state.time?t("일시정지","Paused"):t("출발 준비","Ready");
  return <>
    <div className={c.switcher}>{(Object.keys(choices) as Obstacle[]).map(k=>
      <button key={k} aria-pressed={kind===k} onClick={()=>change(k)}>{choices[k][+en]}</button>)}</div>
    {kind==="person"&&<label className={c.play}>{t("통로 중심에서","Offset from centre")} {position.toFixed(2)} m
      <input type="range" min="-1.24" max="1.24" step=".02" value={position} onChange={e=>change("person",Number(e.target.value))}/></label>}
    <div className={s.board}>
      <div className={s.viewer}>
      <div className={c.stage+" "+s.stage}>
      <div ref={host} className={c.canvas} role="img" aria-label={context+t(" 옷장 진입 시험"," wardrobe trial")}/>
      {!view?(error?<button className={c.retry} onClick={()=>{fail(false);reload(i=>i+1)}}>{t("다시 불러오기","Retry")}</button>:<span role="status">{t("3D 모델 불러오는 중","Loading 3D model")}</span>):<>
        <span className={c.phase} role="status">{status}</span>
        <div className={c.camera}><button aria-pressed={wide} onClick={()=>{overview(!wide);view.wide(!wide)}}>{t("위에서 보기","Top view")}</button></div>
        <div className={c.zoom}>
          <button aria-label={t("축소","Zoom out")} onClick={()=>view.scale(.8)}><Minus size={16}/></button>
          <button aria-label={t("확대","Zoom in")} onClick={()=>view.scale(1.25)}><Plus size={16}/></button>
        </div>
      </>}
    </div>
    <div className={c.links+" "+s.buttons}>
      <button disabled={!view} onClick={()=>{
        if(done){reset();play(true)}
        else{if(!playing)resetAdvice(i=>i+1);play(!playing)}
      }}>{done?t("다시 시험","Run again"):playing?t("일시정지","Pause"):state.time+state.wait?t("계속하기","Resume"):t("시험 시작","Start trial")}</button>
      <button aria-label={t("처음으로","Reset")} onClick={reset}><RotateCcw size={16}/></button>
      {kind!=="clear"&&blocked&&scene!=="CLEAR"&&<button onClick={()=>change("clear")}>{scene==="PERSON"?t("보행자 이동 완료","Clear pedestrian"):actor==="box"?t("상자 치우기","Remove box"):t("통로 비우기","Clear path")}</button>}
      <span>{t("진행","Travel")} {state.time.toFixed(1)} s · {t("대기","Wait")} {state.wait.toFixed(1)} s</span>
    </div>
      {gap&&<div className={s.log}>P0 {gap.id} · {t("통과 영역까지 거리","Distance to swept path")} · {t("운반대","Rig")} {Math.round(gap.lower*1000)} mm · {t("가구","Load")} {Math.round(gap.load*1000)} mm</div>}
      <div className={s.history} aria-label={t("상황 기록","Incident log")}>
        <strong>{t("상황 기록","Incident log")}</strong>
        {!state.events.length?<span>{kind==="sequence"?t("시작하면 보행자가 횡단하고 이어서 상자가 통로를 막습니다.","Start to see a person cross, then a box block the path."):t("선택한 상황으로 시험합니다.","Ready for this scenario.")}</span>:
          <ol>{state.events.slice().reverse().map(({code,at},i)=><li key={i}><time>{at.toFixed(2)} s</time>{events[code][+en]}</li>)}</ol>}
      </div>
      </div>
      <div className={s.side}>
        <Telemetry en={en} asset={run.asset} time={state.time} paused={blocked||done}/>
        <TrialAdvice epoch={epoch} en={en} scene={scene} pause={()=>play(false)} active={!!view&&!done}/>
      </div>
    </div>
    {view&&<Cameras capture={view.capture} time={state.time+state.wait+position} en={en}/>}
    {(run.asset.startsWith("study129/")||run.asset.startsWith("study1210/"))&&<RecordedSensors asset={run.asset} time={state.time} en={en}/>}
    <p>{t("옷장 74.81 kg을 실은 진입 시험입니다. P0 부위별 경계가 운반대 또는 가구 통과 영역 350 mm 안에 들어오면 기록 재생을 멈추고, 통로가 빈 뒤 0.6초 후 재개합니다. 오차는 해당 시점의 원본 기록이며 장애물을 넣어 물리 연산을 다시 하지는 않습니다. 이미 통로에 들어갔을 때 새 장애물을 놓으면 출발점으로 돌아갑니다.","A 74.81 kg wardrobe enters the lift. P0 link bounds within 350 mm of either swept volume pause the recording until the path is clear for 0.6 s. Errors come from the original trial, without a new dynamics solve. New obstacles after approach reset the trial.")}</p>
  </>;
}
