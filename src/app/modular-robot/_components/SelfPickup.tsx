"use client";

import {useCallback,useEffect,useRef,useState,useSyncExternalStore} from "react";
import {ArrowUpRight,ChevronDown,Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import record from "../../../../public/modular-robot/journey/handling-r3/review.json";
import {sceneModule} from "./sceneModule";
import s from "./selfPickup.module.css";

type Run=(typeof record.runs)[number];
type View="follow"|"grip"|"carrier"|"area";
type Shot={at:number;until:number;name:string};
type Reading={time:number;phase:string;touch:number[];toes:number[];wheel:number;deck:number;lift:number;angle:number;cutaway:boolean};
type Player={shots:Shot[];update:(at:number,mode:View)=>Reading;rotate:(by:number)=>void;zoom:(scale:number)=>number;dispose:()=>void};
const captions:Record<string,[string,string]>={
  zero:["하중 센서 영점 확인","Tare load cells"],expand:["가구 폭에 맞춰 펼치기","Set frame width"],
  survey:["양쪽 면 확인","Scan both sides"],trim:["중심 맞추기","Center frame"],turn:["바퀴 방향 맞추기","Set wheel angle"],
  heading:["방향 보정","Adjust heading"],parallel:["정렬 확인","Check alignment"],swivel:["바퀴 돌리기","Turn wheels"],
  seek:["가구 양옆으로 진입","Approach both sides"],align:["거리 확인","Verify distance"],inspect:["바닥과 가구 간격 측정","Measure floor gap"],
  pad_ready:["받침과 패드 높이 맞추기","Set blade and pad height"],pregrip:["옆면 붙잡기","Close side pads"],
  prelift:["받침이 들어갈 틈 만들기","Lift just enough to insert"],fork_ready:["받침 높이 확인","Check blade height"],
  gap_test:["틈에 걸리는 곳 확인","Check insertion path"],insert:["밑면에 받침 넣기","Insert four blades"],
  seat:["받침에 무게 싣기","Seat on blades"],catch:["네 곳에서 고정","Secure all four contacts"],take:["바닥에서 인양","Lift clear of floor"],
  verify:["지지력 확인","Verify support"],vector:["이동 방향 설정","Set travel direction"],carry:["목적지로 이동","Carry to target"],
  restore:["바퀴 정렬","Align wheels"],still:["정지 확인","Verify stop"],down:["가구 내려놓기","Lower furniture"],
  uncatch:["고정 풀기","Release retainers"],handoff:["옆면으로 하중 인계","Transfer to pads"],unload:["받침 하중 해제","Unload blades"],
  extract:["받침 빼기","Withdraw blades"],return_floor:["바닥에 안착","Set down on floor"],open:["패드 회수","Retract pads"],
  stow:["공구 수납","Stow tools"],retreat:["가구와 분리","Back clear"],straighten:["바퀴 방향 전환","Turn wheels"],
  narrow:["본체 접기","Retract frame"],clear:["배치 후 정지 확인","Check final rest"],done:["회수 완료","Recovery complete"],
  bay_check:["적재함 높이 측정","Scan truck bed"],elevate:["들소의 네 다리로 상승","Extend lifting legs"],
  to_front:["뒷문으로 접근","Approach open truck"],front_down:["앞 롤러 지지 확인","Seat front rollers"],front_up:["앞다리 회수","Retract front legs"],
  to_rear:["적재함으로 전진","Advance onto deck"],rear_down:["뒤 롤러 지지 확인","Seat rear rollers"],rear_up:["뒷다리 회수","Retract rear legs"],
  park:["적재함 안으로 이동","Roll inside"],aboard:["적재함 위 정지","Hold on truck bed"],
  out_rear:["적재함 끝으로 후진","Reverse to door"],rear_extend:["뒷다리로 지면 지지","Land rear legs"],rear_recover:["뒤 롤러 회수","Retract rear rollers"],
  out_front:["차량에서 후진","Back off deck"],front_extend:["앞다리로 지면 지지","Land front legs"],front_recover:["앞 롤러 회수","Retract front rollers"],
  return_bay:["차량에서 벗어나기","Clear truck"],ground_again:["본체 낮추기","Lower frame"],dock_done:["지면 지지 확인","Check ground support"],stop:["시험 중단","Stopped"]
};
const mark=(n:number)=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
const pos=(n:number)=>Math.max(0,n);
const value=(n:number,d=1)=>Number(n.toFixed(d)).toLocaleString("en-US",{maximumFractionDigits:d});
const names=(en:boolean)=>({ko,en:alt}:{ko:string;en:string})=>en?alt:ko;
const initial=(id:number)=>record.runs.find(r=>r.id===id&&r.truck===0&&r.goal===1&&r.ok)??record.runs.find(r=>r.ok)!;

function subscribeUrl(refresh:()=>void){
  window.addEventListener("popstate",refresh);
  return ()=>window.removeEventListener("popstate",refresh);
}
const requestedCycle=()=>new URLSearchParams(location.search).get("cycle")??"";
const blankCycle=()=>"";

export function SelfPickup({en,onArchive}:{en:boolean;onArchive:()=>void}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const label=names(en);
  const url=useSyncExternalStore(subscribeUrl,requestedCycle,blankCycle);
  const active=record.runs.find(r=>r.key===url&&r.ok)??initial(42);
  const [selected,select]=useState<Run|null>(null);
  const {id:item,truck:slot,goal}=selected??active;
  const choose=(next:Run|undefined)=>{
    if(!next?.ok)return;
    select(next);
    const link=new URL(location.href);
    link.searchParams.set("cycle",next.key);link.hash="auto-pickup";
    history.replaceState(history.state,"",link);
  };
  const chosen=record.items.find(i=>i.id===item)!;
  const runs=record.runs.filter(r=>r.id===item&&r.ok);
  const run=runs.find(r=>r.truck===slot&&r.goal===goal)??initial(item);
  const vehicles=runs.filter(r=>r.truck>0);
  return <div className={s.root} data-r3="">
    <div className={s.selectors}>
      <label>{t("옮길 물건","Furniture")}<span>
        <select data-r3-item="" value={item} onChange={e=>{choose(initial(Number(e.target.value)))}}>
          {record.items.map(row=><option key={row.id} value={row.id}>{label(row)}</option>)}
        </select><ChevronDown size={16} aria-hidden/></span></label>
      <label>{t("시험 구간","Test")}<span>
        <select data-r3-route="" value={run.truck} onChange={e=>{choose(runs.find(x=>x.truck===Number(e.target.value)&&x.goal===1))}}>
          <option value={0}>{t("평지에서 옮기기","Floor transfer")}</option>
          {record.trucks.map(v=><option key={v.index} value={v.index} disabled={!vehicles.some(r=>r.truck===v.index)}>
            {label(v)} · {vehicles.some(r=>r.truck===v.index)?t("상하차 왕복","Round trip"):t("미지원","Unavailable")}</option>)}
        </select><ChevronDown size={16} aria-hidden/></span></label>
      <label>{t("놓을 곳 · 출발점 기준","Place from start")}<span>
        <select data-r3-goal="" value={run.goal} onChange={e=>choose(runs.find(x=>x.truck===slot&&x.goal===Number(e.target.value)))}>
          {[.6,1,1.4].map(m=><option key={m} value={m} disabled={!runs.some(r=>r.truck===slot&&r.goal===m)}>{t("뒤로 ","Back ")}{m.toFixed(1)} m</option>)}
        </select><ChevronDown size={16} aria-hidden/></span></label>
      <div className={s.proof}><b>{t("사람의 체결 작업","Manual fastenings")} 0{t("회","")}</b><span>MuJoCo · {t("물리 시험 기록","Simulation replay")}</span></div>
    </div>
    <Replay key={run.key} en={en} run={run} title={label(chosen)}/>
    <div className={s.note}>
      <div>
        <h3>{run.truck?t("주차한 트럭에 오르고 내리기","On and off a parked truck"):t("가구에 부품을 달지 않습니다","No parts fitted to the load")}</h3>
        <p>{run.truck?t("뒷문이 열린 트럭의 높이를 측정하고, 들소의 다리로 본체를 들어 올립니다. 로봇에 달린 롤러가 짐을 받으면 다리를 차례로 접습니다. 같은 자리에서 내려와 처음 위치에서 1 m 떨어진 곳에 놓습니다.","The robot measures the open truck bed and raises itself. It retracts the legs once its own rollers bear weight, reverses off the same parked truck and sets down 1 m from pickup."):
          item===47?t("네 집게가 스탠드를 위아래에서 잡습니다. 화면은 접촉 금지 영역입니다.","Four jaws sandwich the pedestal. Contact with the display would fail this trial."):
          [89,96,10].includes(item)?t("옆면을 잠깐 잡아 틈을 만들고 받침 네 개를 넣습니다. 내려놓을 때는 하중이 바닥으로 옮겨졌는지 확인한 뒤 패드를 회수합니다.","The pads lift briefly to create a gap. Four blades take the load. The pads retract once the floor takes the weight."):
          [76,3].includes(item)?t("기존 구조의 지지부 네 곳을 위아래로 잡고 들어 올립니다. 내려놓은 뒤 위 패드와 받침을 빼냅니다.","Four jaws close around the existing supports. The pads and blades withdraw after set-down."):
          t("밑면을 받침 네 개로 받치고 옆 패드로 가구를 고정합니다. 내려놓은 뒤 받침을 빼고 로봇이 물러납니다.","Four blades support the base while side pads retain the load. The blades withdraw after set-down and the robot backs away.")}</p>
        <p>{t("바닥의 주황색 표시는 놓을 곳을 보여 줍니다. 로봇은 이 표시를 보지 않고 바퀴 회전량으로 거리를 잽니다.","Orange marks show the target for viewers. The robot measures travel with wheel encoders and cannot see those marks.")}</p>
        {!vehicles.length&&<p>{t("이 구성은 트럭 왕복이 확인되지 않아 바닥 시험만 표시합니다.","This configuration has no verified truck run. Only floor handling is available.")}</p>}
      </div>
      <div>
        <h3>{t("시험 조건과 한계","Test conditions")}</h3>
        <p>{t("배관이나 벽에 연결되지 않은 가구와 로봇이 평지에서 떨어져 출발합니다. 모델별 잡을 위치를 미리 정해 두고 센서로 정렬합니다. 실물 안전성, 단지 간 연속 이사, 배관 분리와 운송 중 고박은 검증 전입니다.","The robot starts apart from the freestanding load on a clear floor. It aligns model-specific grasp presets with range sensors. No validation of hardware safety, end-to-end moves, disconnecting services or securing cargo for road travel.")}</p>
        {item===47&&<p data-r3-tv-warning="">{t("TV 스탠드 아래의 틈은 1.4 mm입니다. 이 장면은 평지 시험입니다. 별도 시험에서는 0.4 mm 높이의 돌기에 받침이 부딪혔습니다.","The stand has a 1.4 mm gap. This replay uses a flat floor. In a separate test the blade struck a 0.4 mm bump.")}</p>}
        {([3,10].includes(item))&&<p>{t("매트리스는 강체로 계산해 눌림과 손상을 평가하지 못했습니다.","The mattress is rigid in the simulation. Compression and damage are unknown.")}</p>}
        {run.truck>0&&<p>{t("정전 시 낙하 위험이 확인돼 실물 상하차에는 사용할 수 없습니다.","A power-cut test exposed a drop hazard. This is not cleared for physical loading.")}</p>}
        <a href={"/modular-robot/detail/"+(en?"?lang=en":"")+"#handling"}>{t("구조와 시험 결과","Design and test evidence")} <ArrowUpRight size={15}/></a>
      </div>
    </div>
    <button className={s.older} type="button" onClick={onArchive}>{t("이전 단지 간 이사 예시 보기 · 사전 장착 조건","Earlier site-to-site example · pre-fitted fixtures")} <ArrowUpRight size={16}/></button>
  </div>
}

function Replay({en,run,title}:{en:boolean;run:Run;title:string}) {
  const t=(x:string,y:string)=>en?y:x;
  const canvas=useRef<HTMLCanvasElement>(null),ctl=useRef<Player|null>(null);
  const frame=useRef<HTMLDivElement>(null),clock=useRef(0),cam=useRef<View>("follow");
  const [ready,setReady]=useState(false),[err,setErr]=useState(false);
  const [playing,setPlay]=useState(false),[rate,setRate]=useState(2);
  const [retry,setRetry]=useState(0),[zoom,setZoom]=useState(1);
  const [reading,read]=useState<Reading|null>(null),[mode,setMode]=useState<View>("follow");
  const [shots,setShots]=useState<Shot[]>([]);
  const at=reading?.time??0,stage=reading?.phase??"zero",dur=run.duration;
  const update=useCallback((sec:number,angle:View=cam.current)=>{
    const player=ctl.current;if(!player)return;
    clock.current=Math.max(0,Math.min(sec,dur));
    cam.current=angle;read(player.update(clock.current,angle));setMode(angle);
  },[dur]);
  useEffect(()=>{
    const el=canvas.current!;
    const host=frame.current!;
    const abort=new AbortController(),signal=abort.signal;
    let started=false;
    const launch=async()=>{
      try{
        const engine=await sceneModule("pickup",signal);
        const view:Player=await engine.mount(el,run,signal);
        if(signal.aborted){view.dispose();return}
        ctl.current=view;setShots(view.shots);update(0);setReady(true);
      }catch(e){
        if(!signal.aborted){console.warn("R3 replay unavailable",e);setErr(true)}
      }
    };
    const preload=new IntersectionObserver(([entry])=>{
      if(!started&&entry.isIntersecting){started=true;void launch()}
    },{rootMargin:"420px 0px"});
    preload.observe(host);
    const visible=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPlay(false)});
    visible.observe(host);
    function hidden(){if(document.hidden)setPlay(false)}
    function lost(e:Event){e.preventDefault();setPlay(false);setReady(false);setErr(true)}
    document.addEventListener("visibilitychange",hidden,{signal});
    el.addEventListener("webglcontextlost",lost,{signal});
    return ()=>{preload.disconnect();visible.disconnect();abort.abort();ctl.current=null};
  },[retry,run,update]);
  useEffect(()=>{
    if(!ready||!playing)return;
    let last=performance.now(),id=0;
    function tick(now:number){
      if(now-last<27){id=requestAnimationFrame(tick);return}
      const next=clock.current+Math.min(.16,(now-last)*.001)*rate;
      const exit=cam.current==="grip"&&shots.some(s=>["vector","bay_check","stow"].includes(s.name)&&clock.current<s.at&&next>=s.at);
      if(exit)setZoom(1);
      update(next,exit?"follow":cam.current);
      last=now;
      if(clock.current>=dur)setPlay(false);else id=requestAnimationFrame(tick);
    }
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[ready,playing,rate,dur,update,shots]);
  const toggle=()=>{if(!ready)return;if(at>=dur){setZoom(1);update(0,"follow");}setPlay(v=>!v)};
  const jump=(pos:number,angle=mode)=>{setPlay(false);if(angle!==mode)setZoom(1);update(pos,angle)};
  const changeView=(angle:View)=>{
    const top=shots.find(s=>s.name==="insert"),end=shots.find(s=>s.name==="open");
    if(angle==="grip"&&top&&end&&(at<top.at||at>end.until||shots.some(x=>x.name==="bay_check"&&at>=x.at&&at<(shots.find(y=>y.name==="dock_done")?.until??0))))jump(shots.find(x=>x.name==="verify")?.at??top.until,angle);
    else {update(clock.current,angle);if(mode!==angle)setZoom(1)}
  };
  const seek=(id:string)=>{
    if(id==="zero")return jump(0,"follow");
    const part=shots.find(q=>q.name===id);
    if(part)jump(part.at+.08*(part.until-part.at),["insert","catch","unload"].includes(id)?"grip":"follow");
  };
  const magnify=(next:number)=>{if(ctl.current)setZoom(ctl.current.zoom(next))};
  const steps=[
    ["zero",t("시작","Start")],["seek",t("접근","Approach")],
    ["pad_ready",t("인수","Pick up")],["insert",t("받침 삽입","Insert")],["catch",t("고정","Secure")],
    ["verify",t("하중 확인","Check")],["elevate",t("상차","Load")],["aboard",t("차량 위","On deck")],["out_rear",t("하차","Unload")],
    ["carry",t("운반","Move")],["down",t("배치","Place")],["unload",t("해제","Release")],["retreat",t("회수","Clear")]
  ].flatMap(([name,label])=>{const shot=shots.find(q=>q.name===name);return shot?[{...shot,label}]:[]});
  const cameras:[View,string][]=[["follow",t("따라가기","Follow")],["grip",t("집게 단면","Grip section")],
      ...(run.truck?[["carrier",t("다리 보기","Legs")] as [View,string]]:[]),["area",t("전체","Wide")]];
  const text=captions[stage]?.[+en]??"–";
  const grip=(reading?.touch??[]).reduce((sum,x)=>sum+pos(x),0);
  const load=reading?.toes??[0,0,0,0];
  const force=(x:number)=>value(pos(x),0)+" N";
  return <div data-r3-cycle={run.key}>
    <div className={s.viewer} ref={frame} aria-label={title+" · "+t("무설치 운반 시험","Pickup test")}>
      <canvas data-r3-view="" ref={canvas} key={retry} tabIndex={0} aria-label={t("3D 시험 기록. 방향키로 시간과 시점 조절, 스페이스로 재생","Simulation. Arrow keys seek or rotate. Space toggles playback.")}
        onKeyDown={e=>{
          if(!ready)return;
          if(e.key===" "){e.preventDefault();toggle()}
          if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();jump(at+(e.key==="ArrowRight"?2:-2))}
          if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();ctl.current?.rotate(e.key==="ArrowUp"?.12:-.12)}
        }}/>
      {!ready&&<div className={s.loading} role="status">
        {err?<><p>{t("이 환경에서 3D 기록을 열지 못했습니다.","This device could not load the 3D record.")}</p>
          <button type="button" onClick={()=>{setErr(false);setRetry(n=>n+1)}}>{t("다시 열기","Retry")}</button></>:
          <><span/>{t("가구와 물리 기록을 불러오는 중","Loading the model and recorded motion")}</>}
      </div>}
      {ready&&<>
        <div className={s.label} data-r3-phase={stage}>
          <span>{title} · {run.kg} kg</span>
          <strong>{text}</strong>
        </div>
        <div className={s.tag}>{mode==="grip"?t("집게 단면","Grip section"):reading?.cutaway?t("차체 단면","Truck cutaway"):t("시뮬레이션","Simulation")}</div>
        <div className={s.bar}>
          <button type="button" aria-label={playing?t("일시 정지","Pause"):t("재생","Play")} onClick={toggle}>
            {playing?<Pause size={18}/>:<Play size={18}/>}</button>
          <button type="button" aria-label={t("처음으로","Restart")} onClick={()=>jump(0,"follow")}><RotateCcw size={17}/></button>
          <span>{mark(at)} / {mark(dur)}</span>
          <input aria-label={t("시뮬레이션 시간","Playback time")} type="range" min={0} max={dur} step=".001" value={at} onChange={e=>jump(dur-Number(e.target.value)<.001?dur:Number(e.target.value))}/>
          <select aria-label={t("재생 속도","Playback rate")} value={rate} onChange={e=>setRate(+e.target.value)}>
            {[.25,.5,1,2,4,8].map(v=><option key={v} value={v}>{v}×</option>)}
          </select>
        </div>
      </>}
    </div>
    <div className={s.camera}>
      <div role="group" aria-label={t("시점","Camera")}>{cameras.map(([key,name])=>
        <button type="button" data-r3-camera={key} disabled={!ready} key={key} aria-pressed={mode===key}
          onClick={()=>changeView(key)}>{name}</button>)}</div>
      <div className={s.zoom}>
        <button type="button" disabled={!ready} aria-label={t("축소","Zoom out")} onClick={()=>magnify(zoom/1.18)}><Minus size={15}/></button>
        <button type="button" disabled={!ready} aria-label={t("시점 초기화","Reset view")} onClick={()=>magnify(0)}>{Math.round(zoom*100)}%</button>
        <button type="button" disabled={!ready} aria-label={t("확대","Zoom in")} onClick={()=>magnify(zoom*1.18)}><Plus size={15}/></button>
      </div>
    </div>
    <div className={s.chapters} role="group" aria-label={t("작업 구간","Chapters")}>
      {steps.map((x,k)=><button type="button" key={x.name} data-r3-seek={x.name} onClick={()=>seek(x.name)}
        aria-pressed={at>=x.at&&at<(steps[k+1]?.at??dur+1)}>{x.label}</button>)}
    </div>
    <div className={s.metrics} data-r3-forces="">
      <div><span>{t("받침 하중","Blade loads")}</span>
        <div className={s.bars}>{load.map((v,i)=><div key={i} title={t("받침 ","Blade ")+(i+1)}>
          <b>{value(pos(v),0)}</b><span><i style={{width:clamp(pos(v)/Math.max(1,run.peak)*100)+"%"}}/></span></div>)}
          <em>N</em>
        </div>
      </div>
      <div><span>{t("패드 누름힘 합계","Pad force sum")}</span><strong>{force(grip)}</strong></div>
      <div><span>{t("지면 반력","Wheel load")}</span><strong>{force(reading?.wheel??0)}</strong></div>
      {run.truck>0&&<div><span>{t("적재함 반력","Truck bed load")}</span><strong>{force(reading?.deck??0)}</strong></div>}
      <div><span>{t("가구 하단 높이","Base height")}</span><strong>{value(pos(reading?.lift??0))} mm</strong></div>
    </div>
    <p className={s.measures}>{t("종료 시 배치 오차","Final placement error")} <b>{value(run.error??0)} mm</b>
      <span> · </span>{t("회수 중 최소 이격","Minimum separation while folding")} <b>{value((run.margin??0)*1000,0)} mm</b>
      <span> · </span>{t("최대 기울기","Peak tilt")} <b>{value(run.tilt,3)}°</b>
    </p>
  </div>
}
function clamp(v:number){return Math.min(100,Math.max(0,v))}
