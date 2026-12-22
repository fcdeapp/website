"use client";

import LocalMap1225 from "./LocalMap1225";
import {DeskFocus} from "./Desk1225";
import {sceneModule} from "./sceneModule";
import {useEffect,useState,useRef} from "react";
import {ChevronLeft,ChevronRight,Pause,Play,RotateCcw} from "lucide-react";
import s from "./study1225.module.css";

type Frame={t:number;phase:number;truck:boolean;kind:string;light:number[];cm:number[];ray:number[];stale:boolean;errorMM:number|null;speed:number;jack:number;angle:number};
type Scan={digest:string;period:number;odometry:{phase:number;peakAt:number;peakMM:number}[];count:number;frames:Frame[];starts:number[];events:Record<string,number>;bins:number;stepMs:number;credited:0;src:string;dst:string;set:string};
const captions:Record<string,string[]>={
  order:["주문 표지","Read order","트럭 카메라가 두 번째 하역장 표지를 읽었습니다.","The truck camera reads the sign for the second bay."],
  hold:["문 앞 대기","Wait","문 폭과 승강장 바닥을 확인하며 이동 명령을 보류합니다.","The controller holds while checking the opening and landing floor."],
  open:["통과 결정","Cross","여섯 차례 연속으로 진입 조건을 확인했습니다.","Entry checks passed for six consecutive observations."],
  stale:["관측 반복","Stale input","같은 센서 패킷이 반복돼 제동을 요청했습니다.","An identical sensor packet triggered a stop request."],
  contour:["멈춘 윤곽","Still outline","움직였던 물체의 윤곽을 지도에 남기고 회피 경로를 다시 계산합니다.","The planner keeps the outline of a previously moving object and plans around it."],
  truck:["트럭 주행","Drive","트럭의 전방·측면 센서로 운송 구간을 확인합니다.","The truck monitors the transfer using front and side sensors."],
  arrive:["도착지 식별","Identify bay","카메라가 주문과 일치하는 하역장을 식별했습니다.","The camera identifies the bay that matches the order."],
  complete:["내려놓기","Release","받침을 내리고 짐에서 분리했습니다.","The carrier has lowered the support and separated from the load."]
};
const fmt=(n:number)=>(n/10).toFixed(1);
const limit=(x:number,max:number)=>Math.min(Math.max(x,0),max);

export default function Observation1225({en,phases,count,repeat,desk}:{desk:boolean;en:boolean;phases:string[][];count:number;repeat:{orders:number;frames:number}}){
  const t=(ko:string,other:string)=>en?other:ko;
  const [scan,open]=useState<Scan>();
  const [playing,play]=useState(false);
  const [index,seek]=useState(0);
  const [sector,point]=useState(7);
  const [retry,tryAgain]=useState(0);
  const [err,fail]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    records(controller.signal,desk).then(r=>{
      if(r.credited!==0||r.count!==count||r.set!==(desk?"joint_desk":"contour_recheck")
        ||r.src!==(desk?"apgujeong":"onebailey")||r.dst!==(desk?"bangbae_grand_xi":"towerpalace")
        ||r.stepMs!==100||r.bins!==16||r.starts.length!==13||r.frames.at(-1)?.t!==count-1
        ||!r.frames.every(v=>v.light.length===(v.truck?2:4)*r.bins&&v.cm.length===v.light.length&&v.ray.length===v.cm.length)
        ||!Object.keys(captions).every(tag=>r.frames[r.events[tag]]?.kind===tag))throw Error("Mismatched observation series");
      if(!controller.signal.aborted){seek(desk?r.starts[4]:r.events.contour);open(r)}
    }).catch(()=>{if(!controller.signal.aborted)fail(true)});
    return ()=>controller.abort();
  },[count,retry,desk]);
  if(err)return <p role="alert">{t("관측 기록을 불러오지 못했습니다.","Could not load the observations.")} <button type="button" onClick={()=>{fail(false);tryAgain(retry+1)}}>{t("다시 시도","Retry")}</button></p>;
  if(!scan)return <p role="status">{t("관측 기록을 여는 중입니다.","Loading the sensor record…")}</p>;
  const {frames,bins}=scan;
  const f=frames[index];
  const sensors=f.truck?[t("전방","Front"),t("측면","Side")]:[t("전방","Front"),t("좌측","Left"),t("후방","Rear"),t("우측","Right")];
  const current=sector%f.cm.length;
  const distance=(n:number)=>n?(n/100).toFixed(2)+" m":t("반사 없음","No return");
  const max=f.truck?16:8.5;
  const body=f.truck?t("트럭","Truck"):t("운반 장치","Carrier");
  const view=(i:number)=>{play(false);seek(limit(i,frames.length-1))};
  return <div className={s.sensor} data-scan-tick={f.t} data-scan-code={desk?"F076":"F050"}>
    <div className={s.obsHead}>
      <div>
        <h4>{desk?t("압구정 현대 → 방배그랑자이","Apgujeong Hyundai → Bangbae Grand Xi"):t("원베일리 → 타워팰리스","One Bailey → Tower Palace")}</h4>
        <p>{desk?t("책상 예비 시험 첫 주문 · 13단계 관측과 명령","First desk order · recorded inputs and commands across 13 stages"):t("윤곽 기억 재시험 한 건 · 13단계의 실제 모의 관측과 명령","One contour-memory retest · recorded simulator inputs and commands across 13 stages")}</p>
      </div>
      <label>{t("단계 이동","Jump to stage")}
        <select value={f.phase} onChange={e=>view(scan.starts[+e.target.value])}>{phases.map((q,i)=>
          <option key={i} value={i}>{String(i+1).padStart(2,"0")} · {q[+en]}</option>)}</select></label>
    </div>
    <div className={s.events}>{Object.keys(captions).map(k=><button key={k} type="button" data-scan-event={k}
      onClick={()=>view(scan.events[k])} aria-pressed={k===f.kind}>{captions[k][+en]}</button>)}</div>
    <RecordView scan={scan} index={index} en={en} go={seek} sector={current} playing={playing} play={play}/>
    {scan.period===1&&<LocalMap1225 desk={desk} en={en} tick={f.t} name={phases[f.phase][+en]} go={view} series={scan.digest} contour={scan.events.contour}/>}
    {desk&&<DeskFocus en={en} go={()=>view(scan.frames.findIndex(q=>q.t>=11))}/>}
    <div className={s.sensorContent}>
      <div>
        <div className={s.scanTitle}><strong>{body}</strong><span>{t("거리","Range")} 0–{max} m</span></div>
        {sensors.map((name,i)=><div className={s.beams} key={name}>
          <span>{name}</span><div>
            {f.cm.slice(bins*i,bins*(i+1)).map((v,j)=>{
              const k=bins*i+j,l=f.light[k],color="rgb("+[l,l,l].join(",")+")";
              const title=name+" "+(j+1)+" · "+distance(v)+" · "+l+"/255";
              return <button key={j} type="button" aria-pressed={k===current} aria-label={title} title={title}
                tabIndex={k===current?0:-1} onClick={()=>point(k)} onPointerEnter={e=>{if(e.pointerType==="mouse")point(k)}}
                onKeyDown={e=>{
                  if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
                  e.preventDefault();
                  const jump=([1,-1,bins,-bins])[["ArrowRight","ArrowLeft","ArrowDown","ArrowUp"].indexOf(e.key)];
                  const next=limit(k+jump,f.cm.length-1);
                  point(next);
                  e.currentTarget.closest("[data-scan-tick]")?.querySelectorAll<HTMLButtonElement>("[data-beam]")[next]?.focus();
                }} data-beam={k}>
                <span style={{backgroundColor:color}}/>
                <span>{v>0&&<em style={{height:Math.max(4,100*v/(100*max))+"%"}}/>}</span>
              </button>;
            })}
          </div>
        </div>)}
        <div className={s.reading}>
          <b>{sensors[Math.floor(current/bins)]} · {current%bins+1}/{bins}</b>
          <span>LiDAR {distance(f.cm[current])}</span>
          <span>{t("밝기","Brightness")} {f.light[current]}/255</span>
        </div>
      </div>
      <div>
        <h4>{fmt(f.t)} s · {phases[f.phase][+en]}</h4>
        <p>{captions[f.kind]?.[2+Number(en)]??t("이 시점에 정책이 요청한 값을 표시합니다.","Values show the command requested at this instant.")}</p>
        <dl className={s.measures}>
          <div><dt>{t("이동 속력 명령","Speed request")}</dt><dd>{f.speed.toFixed(1)} mm/s</dd></div>
          <div><dt>{f.truck?t("조향각","Steering"):t("회전 속도","Yaw rate")}</dt><dd>{f.angle.toFixed(2)}{f.truck?"°":"°/s"}</dd></div>
          <div><dt>{t("잭 목표 높이","Jack setpoint")}</dt><dd>{f.jack.toFixed(1)} mm</dd></div>
        </dl>
        <div className={s.seek}>
          <button type="button" aria-label={t("이전 관측","Previous sample")} disabled={index===0} onClick={()=>view(index-1)}><ChevronLeft size={17}/></button>
          <input aria-label={t("관측 시각","Observation time")} type="range" min={0} max={frames.length-1} value={index}
            aria-valuetext={fmt(f.t)+" s"} onChange={e=>view(+e.currentTarget.value)}/>
          <button type="button" aria-label={t("다음 관측","Next sample")} disabled={index===frames.length-1} onClick={()=>view(index+1)}><ChevronRight size={17}/></button>
        </div>
      </div>
    </div>
    <p>{t("각 센서의 180° 시야를 16개 구간으로 나눴습니다. 위쪽 띠는 모의 한 줄 카메라의 평균 밝기, 아래 막대는 가장 가까운 LiDAR 반사 거리입니다. 반사가 없으면 막대를 비웁니다. 이격 판정은 물리 형상 사이에서 따로 계산합니다.",
      "Each sensor spans 180° in 16 bins. Upper strips show mean simulated line-camera brightness. Bars show the nearest LiDAR return per bin. Empty means no return. Scoring measures physical surfaces separately.")}</p>
    <p>{scan.period===1?t("10 Hz로 남긴 전체 "+scan.count.toLocaleString("ko-KR")+"회 관측과 그 시점의 물리 상태입니다. 배속에서는 중간 프레임을 건너뛸 수 있습니다.","All "+scan.count.toLocaleString("en-US")+" observations are paired with their recorded 10 Hz poses. Faster playback can skip display frames."):t("총 "+count.toLocaleString("ko-KR")+"주기에서 1초마다 고른 기록에 상태 변화 시점을 더해 "+frames.length.toLocaleString("ko-KR")+"개를 표시합니다. 관측 사이 시간 간격은 일정하지 않습니다.",
      "Showing "+frames.length.toLocaleString("en-US")+" of "+count.toLocaleString("en-US")+" cycles sampled once a second and at state changes. Time intervals vary.")}</p>
    {desk?<p data-desk-scope>{t(
      "F076의 69개 부품을 하나의 강체로 포장한 가상 운반틀입니다. 실제 책상 조립과 고정 끈의 변형은 검증하지 않았습니다.",
      "The simulated fixture carries the desk’s 69 parts as a rigid load. Assembly and strap deformation remain untested."
    )}</p>:<p data-move-repeat={repeat.frames}>{t(
      "이 장면을 포함한 원베일리 출발 "+repeat.orders+"건을 같은 컴퓨터에서 새로 실행했습니다. "+repeat.frames.toLocaleString("ko-KR")+"주기 모두 센서 관측과 명령, 위치와 속도가 원본과 일치했습니다. 완주 수는 그대로입니다.",
      "The "+repeat.orders+" orders from One Bailey, including this trip, were simulated again on the same computer. Sensor readings, commands, positions and velocities matched over all "+repeat.frames.toLocaleString("en-US")+" cycles. Neither rerun adds a delivery."
    )}</p>}
  </div>;
}
type Viewer=HTMLElement&{renderFrame?:(f:Frame,beam:number,camera:string,rays:boolean)=>void};
function RecordView({scan,index,sector,en,go,playing,play}:{
  scan:Scan;index:number;sector:number;en:boolean;go:(index:number)=>void;playing:boolean;play:(v:boolean)=>void;
}){
  const t=(ko:string,enUS:string)=>en?enUS:ko;
  const sensor=scan.frames[index];
  const holder=useRef<HTMLDivElement>(null);
  const [status,notify]=useState<"waiting"|"success"|"unavailable">("waiting");
  const [camera,setCamera]=useState("follow");
  const [rays,toggle]=useState(true);
  const [rate,speed]=useState(8);
  const [attempt,retry]=useState(0);
  const timer=useRef({index:0,stamp:0});
  const viewer=useRef<Viewer|null>(null);
  useEffect(()=>{
    const parent=holder.current;
    if(!parent)return;
    const el:Viewer=document.createElement("deulso-trace");
    el.dataset.digest=scan.digest;
    el.dataset.source=scan.set;
    const loaded=()=>notify("success");
    const fail=()=>{notify("unavailable");play(false)};
    const control=new AbortController();
    const opts={signal:control.signal};
    el.addEventListener("trace-ready",loaded,opts);
    el.addEventListener("trace-error",fail,opts);
    sceneModule("trace",control.signal).catch(()=>{if(!control.signal.aborted)fail()});
    viewer.current=el;
    parent.append(el);
    const timeout=window.setTimeout(()=>{if(!el.querySelector("canvas[data-state-tick]"))fail()},45000);
    return ()=>{clearTimeout(timeout);control.abort();el.remove();viewer.current=null};
  },[scan,attempt,play]);
  useEffect(()=>{
    viewer.current?.renderFrame?.(sensor,sector,camera,rays);
  },[sensor,sector,camera,rays,status,attempt]);
  const last=scan.frames.length-1;
  useEffect(()=>{
    if(!playing||status!=="success")return;
    let frame=0;
    const run=(now:number)=>{
      const elapsed=now-timer.current.stamp;
      const step=Math.floor(elapsed*rate/scan.stepMs);
      if(step){
        const k=Math.min(timer.current.index+step,last);
        go(k);timer.current.index=k;timer.current.stamp+=step*scan.stepMs/rate;
        if(k>=last){play(false);return}
      }
      frame=requestAnimationFrame(run);
    };
    const stop=()=>play(false);
    const o=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)stop()});
    if(holder.current)o.observe(holder.current);
    frame=requestAnimationFrame(run);
    document.addEventListener("visibilitychange",stop);
    return ()=>{o.disconnect();document.removeEventListener("visibilitychange",stop);cancelAnimationFrame(frame)};
  },[go,play,playing,rate,scan.stepMs,last,status]);
  const start=(n:number)=>{timer.current={index:n,stamp:performance.now()};go(n);play(true)};
  const ready=status==="success",full=scan.period===1;
  const trace=scan.odometry.find(v=>v.phase===sensor.phase);
  return <>
    <div className={s.traceBox} data-log-player data-state={status}>
      <div className={s.drawing} ref={holder} role="img" aria-label={t("무조코 기록의 운반 장치와 적재물","Carrier and load from recorded MuJoCo states")}/>
      {status==="waiting"&&<div role="status">{t("물리 기록 불러오는 중","Loading recorded poses")}</div>}
      {status==="unavailable"&&<div role="status"><span>{t("3D 기록을 열지 못했습니다. 센서 표는 계속 볼 수 있습니다.","3D unavailable. Sensor readings remain accessible.")}</span>
        <button type="button" onClick={()=>{notify("waiting");retry(n=>n+1)}}>{t("다시 열기","Try again")}</button>
      </div>}
      <div className={s.traceMark}><b>MuJoCo &nbsp; / &nbsp; {scan.set==="joint_desk"?"F076":"F050"}</b><time>{fmt(sensor.t)} s</time></div>
      <div className={s.traceSwitch}>
        {(["follow","plan","detail"] as const).map((k,i)=><button type="button" key={k} aria-pressed={k===camera}
          onClick={()=>setCamera(k)}>{(en?["Follow","Top","Close"]:["추적","위","근접"])[i]}</button>)}
        <button type="button" aria-pressed={rays} onClick={()=>toggle(!rays)}>LiDAR</button>
      </div>
      {sensor.stale&&<div className={s.stale}>{t("센서 입력 반복 · 정지 명령","Repeated data · stop command")}</div>}
      <div className={s.traceControl}>
        {full&&<>
          <button type="button" data-trace-play disabled={!ready} onClick={()=>playing?play(false):start(index===last?0:index)}
            aria-label={playing?t("기록 일시 정지","Pause record"):t("기록 재생","Play record")}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>
          <button type="button" disabled={!ready} onClick={()=>start(0)} aria-label={t("처음부터 기록 재생","Play from start")}><RotateCcw size={16}/></button>
        </>}
        <input type="range" aria-label={t("물리 기록 시각","Recording time")} min={0} max={last} value={index}
          aria-valuetext={fmt(sensor.t)+" s"} onChange={e=>{play(false);go(+e.target.value)}}/>
        {full&&<select value={rate} aria-label={t("기록 배속","Record speed")} onChange={e=>{speed(+e.target.value);if(playing)start(index)}}>
          {[1,4,8,16,32].map(n=><option key={n} value={n}>{n}×</option>)}</select>}
      </div>
    </div>
    <p className={s.legends}>
      <span>{t("파란 점과 선은 관측한 거리, 주황 선은 선택한 구간입니다. 붉은 상자는 사람과 개의 외곽입니다. 표시는 0.5 m 격자이며 실내 벽은 생략했습니다.",
        "Blue rays show measured ranges, orange highlights the selected sector and red bounds mark people and dogs. Grid spacing is 0.5 m. Interior walls are omitted.")}</span>
    </p>
    <div className={s.residual}>
      <b>{t("기체의 상대 위치 추정 오차","Relative position error")}</b>
      <strong>{sensor.errorMM==null?"—":sensor.errorMM.toFixed(2)+" mm"}</strong>
      {trace&&<button type="button" onClick={()=>{
        play(false);
        go(scan.frames.findIndex(v=>v.t>=trace.peakAt));
      }}>{t("이 구간 최대 ","Stage peak ")}{trace.peakMM.toFixed(2)} mm <ChevronRight size={13}/></button>}
    </div>
    <p className={s.legends}>{t("독립 이동 6구간마다 첫 위치와 방향을 맞춘 뒤 위치 추정과 시뮬레이터 상태의 평면 거리를 비교했습니다. 추정값이 없거나 승강기·트럭을 이용하는 구간은 빈칸입니다.",
      "Each of six navigation legs starts with one pose alignment. We report the planar gap between localization and simulation state. Dashes mark unavailable estimates or other phases.")}</p>
  </>;
}
async function records(signal:AbortSignal,desk:boolean):Promise<Scan>{
  const full=typeof DecompressionStream!=="undefined";
  const r=await fetch("/modular-robot/journey/v1225/"+(desk?"desk/":"")+"observations."+(full?"bin":"json"),{signal});
  if(!r.ok)throw Error("Missing sensor series");
  const stream=await r.arrayBuffer();
  const text=full?await new Response(new Blob([stream]).stream().pipeThrough(new DecompressionStream("gzip"))).text():new TextDecoder().decode(stream);
  const a=JSON.parse(text) as Scan;
  if(full&&(a.period!==1||a.frames.length!==a.count||!a.frames.every((f,i)=>i===f.t)))throw Error("Time index");
  a.digest=globalThis.crypto?.subtle?Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",stream)),
    b=>b.toString(16).padStart(2,"0")).join(""):"";
  return a;
}
