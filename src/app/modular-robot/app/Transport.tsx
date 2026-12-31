import {useRef,useEffect} from "react";
import {ArrowRight,Check,Download,Pause,Play,RotateCcw,Smartphone,Square,StepForward,Hand,Shuffle} from "lucide-react";
import {orderText} from "./Phone";
import {changeText,sites,label,clock,describe,phaseLabel,stages,zoneLabel,type Frame,type Translate,type Plan} from "./contract";
import type {useTrial} from "./useTrial";
import {names} from "../_data/siteNames";
import s from "./studio.module.css";
type Trial=ReturnType<typeof useTrial>;
type Common={trial:Trial;f:Frame;t:Translate;plan:Plan};
const complete=(f:Frame)=>["done","arrivalDone","originDone"].includes(f.result||"");
const issue=(f:Frame)=>f.result||(!f.network?"connection":f.operator?"operator":!["moving","arrived","working","scan"].includes(f.reason)?f.reason:"");
export function LiftCheck({plan,site,t,en}:{plan:Plan;site:string;t:Translate;en:boolean}){
  const car=sites[site].lift,[length,width,height]=plan.load.frame;
  // Match the axial boarding envelope in geom.fitsLift. These clearances
  // represent the simulator's margins, not building standards.
  const checks=[
    [t("문 너비","Opening"),width,car.door,.030],
    [t("내부 깊이","Depth"),length,car.depth,.035],
    [t("유효 높이","Headroom"),height,car.head,.014],
  ] as const;
  const mm=(m:number)=>Math.round(m*10000)/10;
  return <div className={s.measure} data-fit={site}>
    <b>{names[site][2+Number(en)]} · {t("승강기 탑승 조건","Lift boarding")}</b>
    <small>{t("운반틀 치수 + 모의 여유 / 사용 가능 치수 (mm)","Frame + test margin / available (mm)")}</small>
    {checks.map(([name,actual,limit,pad])=><div key={name} data-short={actual+pad>limit}>
      <span>{name}{actual+pad>limit?t(" 부족"," short"):""}</span>
      <span>{mm(actual)} + {mm(pad)} / {mm(limit)}</span>
    </div>)}
  </div>;
}
function Hold({trial,t}:{trial:Trial;t:Translate}){
  const {post}=trial;
  const timer=useRef<ReturnType<typeof setInterval>|null>(null);
  useEffect(()=>{
    const cancel=()=>{if(timer.current){clearInterval(timer.current);timer.current=null;post({type:"hold",value:false})}};
    window.addEventListener("blur",cancel);
    document.addEventListener("visibilitychange",cancel);
    return ()=>{window.removeEventListener("blur",cancel);document.removeEventListener("visibilitychange",cancel);cancel()};
  },[post]);
  function press(){
    if(timer.current)return;
    const send=()=>post({type:"hold",value:true});
    send();timer.current=setInterval(send,90);
  }
  function release(){
    if(timer.current)clearInterval(timer.current);
    timer.current=null;post({type:"hold",value:false});
  }
  return <button className={s.hold} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);press()}}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onBlur={release}
    onKeyDown={e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();press()}}} onKeyUp={release}
    onContextMenu={e=>e.preventDefault()}><Hand size={15}/>{t("리프트 길게 누르기","Hold for tail lift")}</button>;
}
export function Controls({trial,f,t,plan}:Common){
  const paused=f.paused,manual=plan.hold&&["raise","lower"].includes(f.stage);
  const status=issue(f);
  return <div className={s.controls}>
    <div className={s.playline}>
      {!f.result&&<button data-toggle className={s.play} onClick={()=>trial.post({type:"pause",value:!paused})} aria-label={paused?t("시뮬레이션 계속","Continue simulation"):t("시간 멈추기","Freeze simulation")}>
        {paused?<Play size={16} fill="currentColor"/>:<Pause size={16} fill="currentColor"/>}</button>}
      <div className={s.marker} data-stage={f.stage} data-result={f.result||""} data-reason={f.reason}>
        <b>{f.result?describe(f.result,t):phaseLabel(f.stage,t)}</b>
        <span>{clock(f.time)} · {f.zone==="road"?t("트럭","Truck"):t("운반틀","Frame")} {Math.hypot(f.velocity[0],f.velocity[1]).toFixed(2)} m/s</span>
      </div>
      {!f.result&&<>
        {paused&&<button className={s.text} disabled={!!f.checkpoint} data-step onClick={()=>trial.post({type:"step"})}><StepForward size={16}/> 0.1 s</button>}
        <select aria-label={t("시험 배속 상한","Maximum playback rate")} value={trial.speed} onChange={e=>trial.setSpeed(+e.target.value)}>
          {[.5,1,2,4,8,12].map(v=><option key={v} value={v}>{v}×</option>)}
        </select>
        <button className={s.text} data-stop disabled={f.stopping} onClick={()=>{
          if(confirm(t("시험을 끝낼까요? 중단한 시점까지의 주행 기록은 저장할 수 있습니다.","Stop this trial? You can still export the trace.")))void trial.control("stop");
        }}><Square size={13} fill="currentColor"/> {t("종료","Stop")}</button>
      </>}
    </div>
    {!f.result&&<div className={s.notice} data-warn={!!status&&status!=="manual"}>
      <span role="status">{paused?t("모의시간을 멈췄습니다. 환경을 수정할 수 있습니다.","Time frozen. Edit the scene."):
        status?describe(status,t):f.checkpoint?t("서버 응답 대기","Waiting for server"):f.rescan?describe("rescan",t):f.dwell?
        phaseLabel(f.stage,t)+" · "+Math.min(100,Math.floor(100*f.elapsed/f.dwell))+"%":
        t("관측 지도에서 경로 탐색 중","Planning from observations")+" · "+t("재탐색 ","Replans ")+f.stats.replans}</span>
      {manual&&!paused&&<Hold trial={trial} t={t}/>}
    </div>}
  </div>;
}
export function Progress({trial,f,t,plan,en,again,tab}:{en:boolean;again:(different:boolean)=>void;tab:(k:string)=>void}&Common){
  const {order,problem}=trial;
  const current=stages.indexOf(f.stage),status=issue(f);
  const next=plan.repeat?plan.schedule?.[f.scheduled??0]:undefined;
  const groups=[[0,2],[2,6],[6,8],[8,12],[12,13],[13,17],[17,21],[21,25]];
  const steps=t("지지 확인·세대 반출/승강기 하강/집결·인계/상차·결속/트럭 운송/하차/승강기 상승/세대 반입·배치",
    "Pickup/Descend/Staging/Loading/Transit/Unloading/Ascend/Delivery").split("/");
  const index=+en+2;
  return <>
    <div className={s.line}><b>{names[plan.from][index]} <ArrowRight size={14}/> {names[plan.to][index]}</b><small>{label(plan.load,en)}</small></div>
    {f.result?<div className={s.stack}>
      <div className={s.finish} data-done={complete(f)}><strong>{describe(f.result,t)}</strong>
        <span>{clock(f.time)} · {f.stats.distance.toFixed(1)} m · {t("접촉 ","Contacts ")}{f.stats.collisions}</span>
        {f.stats.maxSlip!=null&&<span>{t("최대 밀림 ","Peak slip ")}{(f.stats.maxSlip*1000).toFixed(2)} mm</span>}
        {f.stats.stableTime!=null&&<span>{t("하강 후 연속 안정 ","Settled for ")}{f.stats.stableTime.toFixed(2)} s</span>}
        {f.stats.placement!=null&&<span>{t("배치 오차 ","Placement error ")}{(f.stats.placement*1000).toFixed(1)} mm</span>}
      </div>
      <button className={s.primary} onClick={()=>again(false)} data-reset><RotateCcw size={16}/>{t("같은 조건으로 돌아가기","Return to setup")}</button>
      <button className={s.secondary} onClick={()=>again(true)}><Shuffle size={16}/>{t("새 조건으로 준비","New conditions")}</button>
      <button className={s.text} onClick={trial.save}><Download size={16}/>{t("이 시험의 기록 저장","Save trial trace")}</button>
    </div>:<>
      {status&&(!f.goal||!f.readings||f.wait)&&<p className={s.alert}>{describe(status,t)}{f.wait&&" "+zoneLabel(f.wait,t)}</p>}
      <div className={s.switch}><button onClick={()=>tab("objects")}>{t("장애물 놓기","Add obstacle")}</button><button onClick={()=>tab("sensors")}>{t("센서 확인","View sensors")}</button></div>
    </>}
    {!f.result&&["boardDown","boardUp","up","down"].includes(f.stage)&&
      <LiftCheck plan={plan} site={f.zone.startsWith("from")?plan.from:plan.to} t={t} en={en}/>}
    {order&&<div className={s.stack}>
      <div className={s.line}><b>{t("모의 주문","Test order")}</b><span>{orderText(order,t)}</span></div>
      {!!problem&&<p className={s.alert}>{describe(problem,t)} <button className={s.text} onClick={trial.retry}>{t("다시 연결","Retry")}</button></p>}
      {!f.result&&order.control!=="stopped"&&<div className={s.switch}>
        <button onClick={()=>trial.pair(true)} data-pair><Smartphone size={15}/>{t("휴대폰 연결","Pair phone")}</button>
        <button disabled={trial.working} onClick={()=>trial.control(order.control==="paused"?"resume":"pause")}>{order.control==="paused"?t("확인 후 재개","Confirm resume"):t("운반 일시정지","Pause order")}</button>
      </div>}
    </div>}
    {f.goal&&f.readings&&!f.result&&<div className={s.sense}>
      <div className={s.line}><b>{t("현재 판단","Current decision")}</b><span>{f.packet?.clock.toFixed(1)} s</span></div>
      <p>{status?describe(status,t):f.rescan?describe("rescan",t):f.path.length?
        t("현재 목표까지 ","Target distance ")+Math.hypot(f.goal[0]-f.estimate[0],f.goal[1]-f.estimate[1]).toFixed(2)+" m · "+f.path.length+t("개 경로 구간"," path spans"):
        t("관측 지도 갱신 중","Updating local map")}</p>
      <small>LiDAR {f.flags.lidarOff?"—":f.readings.ranges} {t("점","returns")} · RGB-D {f.flags.cameraOff?"—":f.readings.pixels} px</small>
      {!!f.readings.people&&!f.flags.cameraOff&&<small>{t("보행자 색상 단서 감지","Pedestrian colour cues")}</small>}
    </div>}
    {!!plan.repeat&&!!plan.schedule?.length&&<small>{t("환경·센서 이벤트","Environment / sensor events")} {f.scheduled} / {plan.schedule.length}</small>}
    {next&&!f.result&&<small>{t("다음 변화 ","Next edit ")}{(next.tick/10).toFixed(1)} s · {changeText(next,t)}</small>}
    <ol className={s.timeline}>{groups.map(([a,b],i)=>{
      if(plan.mode==="arrival"&&i<5||plan.mode==="origin"&&i>3)return null;
      const done=current>=b||complete(f),active=!done&&current>=a;
      return <li key={a} data-current={active} data-done={done}>
        <i>{done&&<Check size={12}/>}</i><span>{steps[i]}</span>{active&&<small>{phaseLabel(f.stage,t)}</small>}
      </li>;
    })}</ol>
    <button className={s.text} onClick={()=>tab("log")}>{t("판단 이력과 수치","Decisions and metrics")}<ArrowRight size={14}/></button>
  </>;
}
