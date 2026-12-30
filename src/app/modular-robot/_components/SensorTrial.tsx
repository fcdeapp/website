"use client";

import {useEffect,useRef,useState} from "react";
import {Pause,Play,RotateCcw} from "lucide-react";
import {names} from "../_data/siteNames";
import TrialAdvice from "./TrialAdvice";
import {Cameras,Fan,heights,range,type Capture,type Scan,type Return} from "./SensorViews";
import c from "./study.module.css";
import s from "./sensing.module.css";

type Event={at:number;mode:string;range?:number};
type Frame={clock:number;x:number;speed:number;request:number;sideRequest:number;travel:number;mode:string;done:boolean;kind:string;
  width:number|null;goal:number|null;near:Return|null;packet:Scan|null;miss:number;events:Event[];available:boolean};
type Viewer={control:(action:string,...args:(string|number|boolean)[])=>Frame;capture:Capture;wide:(on:boolean)=>void;scale:(n:number)=>void};
const scenarios:Record<string,string[]>={
  H01:["보행자 횡단","Pedestrian crossing"],D02:["반려견 횡단","Dog crossing"],W06:["대차 횡단","Cart crossing"],
  H18:["서 있는 사람","Standing person"],O01:["택배 상자","Parcel"],clear:["빈 통로","Clear"],
};
const states:Record<string,string[]>={
  ACQUIRE:["문틀 확인","Finding jambs"],ENTER:["전진","Advancing"],THRESHOLD:["문턱 통과","Crossing sill"],
  CENTER:["승강기 안쪽 정렬","Centring"],YIELD:["장애물 정지","Obstacle stop"],VERIFY:["통로 재확인","Rechecking"],
  STALE:["수신 중단 · 정지","Signal loss · stop"],SETTLE:["정차 확인","Settling"],ARRIVED:["진입 완료","Arrived"],
  CONTACT:["접촉으로 시험 중단","Contact · trial stopped"],UNRESOLVED:["위치 미확인 · 정지","Unresolved · stop"],
};
function explain(f:Frame,en:boolean){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const hit=f.near;
  if(hit){
    const z=hit.level<0?155:heights[hit.level];
    return t("높이 "+z+" mm에서 통과 영역 안쪽 "+Math.round(hit.x*1000)+" mm 앞에 물체가 감지돼 정지합니다.",
      "A return "+Math.round(hit.x*1000)+" mm ahead at "+z+" mm height enters the travel envelope. Braking.");
  }
  const reasons:Record<string,string[]>={
    STALE:["거리값이 끊겨 속도 명령을 0으로 낮춥니다.","No range data. Commanding zero speed."],
    VERIFY:["통과 영역이 0.6초 동안 비어 있어야 재출발합니다.","The travel envelope must stay clear for 0.6 s."],
    ACQUIRE:["전방에서 양쪽 문틀과 안쪽 벽을 찾고 있습니다.","Scanning for the two jambs and the back wall."],
    ENTER:["문 폭과 안쪽 벽을 확인했고 통과 영역이 비어 있습니다.","The doorway and back wall are resolved and the path is clear."],
    THRESHOLD:["좌우 거리 합이 문 폭과 일치해 진입을 유지합니다.","Side ranges match the measured doorway. Continuing."],
    CENTER:["좌우 간격이 넓어져 문턱과 안쪽 벽의 중간을 정차점으로 정했습니다.","Side ranges opened up. Targeting midway between the sill and back wall."],
    SETTLE:["목표 지점에 도달해 속도가 충분히 낮은지 확인합니다.","At the target. Checking for residual speed."],
    ARRIVED:["추정한 정차점에서 1초간 정지했습니다.","Stopped at the estimated target for one second."],
    UNRESOLVED:["승강기 안쪽 폭을 확인하지 못해 정지합니다.","Cabin width unresolved. Stopping."],
    CONTACT:["운반체의 외곽이 물체에 닿았습니다.","The carrier envelope touched an object."],
  };
  return reasons[f.mode]?.[+en];
}

export default function SensorTrial({en,site,select}:{en:boolean;site:string;select:(id:string)=>void}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const host=useRef<HTMLDivElement>(null);
  const [view,setView]=useState<Viewer>(),[frame,setFrame]=useState<Frame>();
  const [error,fail]=useState(false),[retry,again]=useState(0),[epoch,next]=useState(0);
  const [playing,play]=useState(false),[wide,top]=useState(false),[rate,speed]=useState(1);
  const [offset,initial]=useState(15),[y,place]=useState(0);
  useEffect(()=>{
    const ctrl=new AbortController(),el=host.current!;
    const path="/modular-robot/study-v126.js?v=1230final";
    import(/* webpackIgnore: true */ path).then(m=>m.openView(el,"sense/"+site,"",ctrl.signal)).then((v:Viewer)=>{
      if(!ctrl.signal.aborted){
        setFrame(v.control("reset","H01",0,.015));setView(v);
      }
    }).catch(e=>{if(!ctrl.signal.aborted){console.error(e);fail(true)}});
    return ()=>ctrl.abort();
  },[site,retry]);
  useEffect(()=>{
    if(!view||!playing)return;
    let id=0,last=performance.now(),acc=0;
    const run=(now:number)=>{
      if(!document.hidden)acc+=Math.max(0,Math.min(.2,(now-last)/1000))*rate;
      last=now;
      if(acc>=.05){
        const state=view.control("tick",acc);
        acc=0;setFrame(state);
        if(state.done){play(false);return}
      }
      id=requestAnimationFrame(run);
    };
    id=requestAnimationFrame(run);
    return ()=>cancelAnimationFrame(id);
  },[playing,view,rate]);
  const f=frame;
  function reset(kind=f?.kind??"H01",offsetMm=offset){
    if(!view)return;
    play(false);place(0);initial(offsetMm);next(k=>k+1);
    setFrame(view.control("reset",kind,0,offsetMm*.001));
  }
  const status=(k:string)=>states[k]?.[+en]??k;
  const scene=f?.near?(f.kind.startsWith("H")?"PERSON":"UNKNOWN_OBJECT"):"CLEAR";
  return <>
    <div className={s.options}>
      <select aria-label={t("단지","Site")} value={site} onChange={e=>select(e.target.value)}>
        {Object.entries(names).map(([id,name])=><option key={id} value={id}>{name[+en]}</option>)}
      </select>
      <select aria-label={t("돌발 상황","Scenario")} disabled={!view} value={f?.kind??"H01"} onChange={e=>reset(e.target.value)}>
        {Object.entries(scenarios).map(([id,name])=><option key={id} value={id}>{id!=="clear"?"P0 "+id+" · ":""}{name[+en]}</option>)}
      </select>
      <label>{t("출발 편차","Initial offset")}
        <select disabled={!view} value={offset} onChange={e=>reset(f?.kind,+e.target.value)}>{[-25,-15,0,15,25].map(v=><option key={v} value={v}>{v} mm</option>)}</select>
      </label>
      <span>{t("거리 센서로 주행을 계산합니다. 저장 경로를 사용하지 않습니다.","Closed-loop range control without a stored path.")}</span>
    </div>
    <div className={s.grid}>
      <div className={s.main}>
        <div className={c.stage+" "+s.stage}>
          <div ref={host} className={c.canvas} role="img" aria-label={t("센서 주행 승강기 진입","Sensor-driven lift approach")}/>
          {!view||!f?(error?<button className={c.retry} onClick={()=>{fail(false);again(n=>n+1)}}>{t("다시 불러오기","Retry")}</button>:<span role="status">{t("시험 공간 불러오는 중","Loading test scene")}</span>):<>
            <span className={c.phase} role="status">{status(f.mode)}</span>
            <div className={c.camera}><button aria-pressed={wide} onClick={()=>{view.wide(!wide);top(!wide)}}>{t("위에서 보기","Top view")}</button></div>
            <div className={c.zoom}>
              <button aria-label={t("축소","Zoom out")} onClick={()=>view.scale(.8)}>−</button>
              <button aria-label={t("확대","Zoom in")} onClick={()=>view.scale(1.25)}>+</button>
            </div>
          </>}
        </div>
        <div className={s.controls}>
          <button disabled={!view} onClick={()=>{if(f?.done)reset();play(!playing)}}>
            {playing?<Pause size={15}/>:<Play size={15}/>}
            {playing?t("일시정지","Pause"):f?.done?t("다시 시험","Run again"):f?.clock?t("계속하기","Resume"):t("시험 시작","Start trial")}
          </button>
          <button disabled={!view} aria-label={t("처음으로","Reset")} onClick={()=>reset()}><RotateCcw size={16}/></button>
          <button disabled={!view||playing||f?.done} onClick={()=>view&&setFrame(view.control("tick",.05))}>{t("한 단계","Step")}</button>
          <select aria-label={t("시험 속도","Simulation speed")} value={rate} onChange={e=>speed(+e.target.value)}>
            {[.5,1,2,4].map(v=><option key={v} value={v}>{v}×</option>)}
          </select>
          <time>{(f?.clock??0).toFixed(2)} s</time>
        </div>
        {view&&f&&<>
          <div className={s.controls}>
            <button aria-pressed={!f.available} disabled={f.done} onClick={()=>setFrame(view.control("signal",!f.available))}>
              {f.available?t("센서 끊기","Disconnect sensors"):t("센서 복구","Reconnect sensors")}</button>
            {f.kind!=="clear"&&<button disabled={f.done} onClick={()=>setFrame(view.control("change","clear"))}>{t("장애물 치우기","Clear obstacle")}</button>}
            {["O01","H18"].includes(f.kind)&&<label>{t("좌우 위치","Obstacle offset")} {y.toFixed(2)} m
              <input type="range" min="-1.2" max="1.2" step=".02" disabled={f.done||f.x> -1.62} value={y} onChange={e=>{
                place(+e.target.value);setFrame(view.control("change",f.kind,+e.target.value));
              }}/></label>}
          </div>
          <Cameras capture={view.capture} time={f.clock+y+(f.kind==='clear'?1000:0)} en={en}/>
        </>}
      </div>
      {view&&f&&<div className={s.side}>
        <Fan scan={f.packet} near={f.near} en={en}/>
        <div className={s.reading}>
          <strong>{status(f.mode)}</strong>
          <p>{explain(f,en)}</p>
          <dl>
            <div><dt>{t("전진 명령 / 현재","Command / speed")}</dt><dd>{f.request.toFixed(2)} / {f.speed.toFixed(2)} m/s</dd></div>
            <div><dt>{t("좌우 보정 명령","Side command")}</dt><dd>{(f.sideRequest*1000).toFixed(1)} mm/s</dd></div>
            <div><dt>{t("추정 문 폭","Door width")}</dt><dd>{range(f.width&&1000*f.width)}</dd></div>
            <div><dt>{t("중심선 이탈","Lateral error")}</dt><dd>{f.miss.toFixed(2)} mm</dd></div>
            <div><dt>{t("이동 거리","Distance")}</dt><dd>{f.travel.toFixed(3)} m</dd></div>
            <div><dt>{t("정차점까지","Remaining")}</dt><dd>{f.goal===null?"—":Math.round(1000*(f.goal-f.travel))+" mm"}</dd></div>
          </dl>
        </div>
        <ol className={s.events} aria-label={t("주행 판단 기록","Decision history")}>
          {f.events.slice().reverse().map((e,i)=><li key={i}><time>{e.at.toFixed(2)} s</time>{status(e.mode)}{e.range!==undefined?" · "+Math.round(1000*e.range)+" mm":""}</li>)}
        </ol>
        <details><summary>{t("AI API 요청","AI API request")}</summary>
          <p>{t("거리 센서가 물체를 감지하면 시험에 지정된 종류로 상황 코드를 만듭니다. 영상 인식은 사용하지 않습니다. API 응답은 주행을 제어하지 않습니다.","Detections use the selected scenario type, without image classification. API advice does not drive the robot.")}</p>
          <TrialAdvice en={en} epoch={epoch} scene={scene} pause={()=>play(false)} active={!f.done&&f.available}/>
        </details>
      </div>}
    </div>
    <details className={s.method}><summary>{t("센서 배치와 시험 조건","Sensors and test conditions")}</summary>
      <p>{t("1.2.9의 F057 옷장, 운반대 초기 자세와 열린 승강기 형상을 사용합니다. 전방 152°에 609개 광선과 좌우 거리계가 있고, 1.2.10에서 검증한 보조 감지면 6개(35·85·186·440·1220·1760 mm)는 각각 180°에 181개 광선을 씁니다. 표시한 점은 각 방향에서 가장 먼저 닿은 면입니다. 측면 수치는 차체 양옆 센서 기준입니다.","Uses the initial F057 wardrobe fixture and open lift from 1.2.9. The main scanner has 609 beams across 152°, plus two side sensors. Six 1.2.10 guard layers (35–1760 mm) use 181 beams each over 180°. Dots show first returns.")}</p>
      <p>{t("브라우저가 50 ms마다 거리와 바퀴 이동량을 바탕으로 문틀, 뒤벽, 정차점을 추정합니다. 전방 1.05 m, 좌우 390 mm 범위의 물체를 확인하고 재출발 전 0.6초간 기다립니다. 장애물은 P0 부위별 경계 상자로 근사했습니다. 중심선 이탈은 사후 비교값입니다. 바퀴 마찰이나 하중 변화를 푸는 물리 실험, 실물 센서 검증은 별도로 필요합니다.","Every 50 ms the browser estimates the doorway, back wall and stop from range and odometry. It checks 1.05 m ahead and 390 mm to either side, then requires 0.6 s clear. P0 links use bounding boxes. Lateral error is for evaluation. The model omits tyre and load dynamics. Hardware validation is pending.")}</p>
    </details>
  </>;
}
