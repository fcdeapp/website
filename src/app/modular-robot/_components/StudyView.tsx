"use client";

import {useEffect,useRef,useState} from "react";
import {Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import RecordedSensors from "./RecordedSensors";
import {Cameras,type Capture} from "./SensorViews";
import Telemetry from "./Telemetry";
import c from "./study.module.css";

type MissionSample={deckHeight:number;leftTension:number;rightTension:number;hardware?:number[];transport?:Record<string,number>};
type Viewer={seek:(time:number)=>string;scale:(factor:number)=>number;wide:(on:boolean)=>void;walls:(on:boolean)=>void;capture?:Capture;mission?:(time:number)=>MissionSample};
const stages:Record<string,string>={
  wait_door:"문 개방 대기",wait_obstacle:"간섭 앞 대기",crossing:"문 통과",clear:"이격 확인",
  contact_probe:"의도적 접촉 시험",settling:"바닥 하중 안정화",approach_handle:"H1 손잡이 접근",insert_key:"연결부 삽입",
  backoff_key:"삽입 저항 감지 · 팔 후퇴",insert_pins:"고정핀 삽입",proof:"연결부 인출 저항 확인",seat_buckles:"버클 삽입",
  lock_buckles:"버클 잠금",seat_pads:"지지 패드 접근",tension_belts:"스트랩 장력 확인",lift:"인양",hold_load:"하중 유지",
  lower_after_loss:"장력 상실 · 하강",blocked_key:"연결부 정렬 대기",blocked_pin:"고정핀 확인 실패",
  blocked_buckle:"버클 삽입 미완료",blocked_latch:"버클 잠금 미완료",blocked_route:"스트랩과 매트리스 간섭",
  blocked_tension:"장력 부족",lift_aborted:"바닥 복귀",lifted:"인양 완료",crossed:"무접촉 통과",
  blocked_door:"문 앞 정지",blocked_obstacle:"간섭 앞 정지",contact_retained:"접촉으로 이동 차단",
  TRACKING_STOP:"경로 편차에서 기록 종료",ACQUIRE:"초기 위치 확인",ENTER:"승강기 진입",SETTLE:"정차 확인",ARRIVED:"진입 완료",REAR_CLEARANCE:"후방 확인",
  REVERSE:"후진",YIELD_REAR:"후방 보행자 대기",EXIT_HOLD:"하차 후 대기",EXITED:"후진 완료",BLOCKED:"통로 막힘",
  YIELD:"통로 확보 대기",EXPLORE:"탐색",WAIT_HELP:"도움 대기",APPROACH:"접근",FOUND:"목표 확인",OBSERVE:"관찰",
  NO_FRONTIER:"탐색 경계 없음",REPLAN:"경로 재계산",HALT:"정지",RESCAN:"재탐색",TRACK:"경로 추종",
  AT_STANDOFF:"이격 정차",AMBIGUOUS:"판별 보류",NO_VIEW:"시야 미확보",NEAR_FIELD:"근거리 확인",
  NEAR:"보조 감지면 제동",STALE:"센서 지연 제동",NO_CALL:"호출 미허가",WIDTH:"문폭 부족 제동",
  CARRIER_WIDTH:"캐리어 폭 부족",RX_STALE:"명령 수신 지연 제동",SUPPORT_REQUEST:"지원 요청 정지",
  INITIAL_OVERLAP:"초기 기구 관입",CONTACT:"물체 접촉 중단",HANDOFF:"정렬 완료 · 인계",
  LOAD:"하중 안정화",TURN_0:"선회 조향 준비",TURN_1:"편심 회전",ROTATE:"정면 각도 정렬",
  SIDE_0:"횡이동 조향",SIDE_1:"횡편차 보정",SLIDE:"정렬 수평 이동",HOME_0:"주행 복귀 조향",HOME_1:"주행 위치 복귀",
  LOWER:"잭 하강",
  load:"하중 안정화",steer:"바퀴 정렬",drive:"주행",turn:"수평 회전",settle:"자세 안정화",park:"정차",brake:"제동",
  PIVOT_PULLOUT:"구석 인출",WEDGE_MICRO_LIFT:"마이크로 웨지 부양",DF1_COMPLIANT_INSERT:"DF-1 발끝 순응 삽입",
  COG_LIFT:"무게중심 상승 인양",CARRIER_UNDERRIDE_SEAT:"4포드 언더라이드 안착",
  ALIGN_DROP:"하차 지점 정렬",DF1_TAKEOVER_UNDOCK:"DF-1 인계 · 포드 분리",SOFT_TOUCHDOWN:"바닥 연착지",
  DF1_EXTRACT:"DF-1 발끝 인출",WALL_TUCKIN:"벽 밀착 최종 배치",
  CROSS:"문 통과",WAIT_CAR:"카 대기",RIDE:"승강기 탑승",EXIT:"승강기 하차",
  WAIT_HALL:"문선 밖 대기",WAIT_DOORWAY:"문턱 대기",BACK_OUT:"후진 이탈",
  FLOOR_REST:"바닥 안정화",APPROACH_BAR:"타이바 접근",PRESS_BAR:"타이바 삽입 압착",LOCK_BAR:"타이바 핀 잠금",RETRACT_BAR:"팔 후퇴",
  PULL_TEST:"인출 저항 시험",TOUCH_PADS:"지지 패드 밀착",
  APPROACH_STRAP_LEFT:"좌측 버클 접근",PRESS_STRAP_LEFT:"좌측 버클 체결",LOCK_STRAP_LEFT:"좌측 핀 잠금",RETRACT_STRAP_LEFT:"팔 후퇴",
  APPROACH_STRAP_RIGHT:"우측 버클 접근",PRESS_STRAP_RIGHT:"우측 버클 체결",LOCK_STRAP_RIGHT:"우측 핀 잠금",RETRACT_STRAP_RIGHT:"팔 후퇴",
  CLEAR_ARM:"H1 팔 접기",HOIST_UP:"0.98 m 수직 인양",TILT_UPRIGHT:"91.6° 직립 회전",UPRIGHT_PULL:"직립 인장 확인",UPRIGHT_CONFIRMED:"기립·체결 확인",
  ABORT_RETURN_LEVEL:"수평 안전 복귀",ABORT_LOWER_FLOOR:"바닥 안전 하강",ABORTED_SAFE_FLOOR:"안전 하강 완료",
  CARRIAGE_SPLAYED:"크래들 벌어짐",MATTRESS_DROPPED:"매트리스 추락",
  DRIVE_IN:"승강기 진입",DOOR_CLOSE:"승강기 문 닫힘",DOOR_OPEN:"승강기 문 열림",DRIVE_OUT:"후진 하차",
  SILL_AND_DOOR:"문턱·문틈 통과",FAST:"가속 주행",FRONT_STOPS:"전방 모듈 급정지",BOTH_STOPPED:"양측 정지 안정화",SIDE_PUSH:"횡방향 충격 부하",
  DELIVERED:"목적지 통과 완료",PAIR_SPLAYED:"캐리어 쌍 벌어짐",LOAD_UNSTABLE:"적재 하중 불안정",
};
const phases:Record<string,string>={
  "문 개방 대기":"Waiting for doors", "간섭 앞 대기":"Waiting before obstruction", "문 통과":"Crossing the doorway",
  "이격 확인":"Clearance confirmed", "의도적 접촉 시험":"Deliberate contact test", "바닥 하중 안정화":"Settling on floor",
  "H1 손잡이 접근":"H1 approaches the handle", "연결부 삽입":"Crossmember insertion", "삽입 저항 감지 · 팔 후퇴":"Insertion resistance · arm retracts",
  "고정핀 삽입":"Inserting locking pins", "연결부 인출 저항 확인":"Checking retention", "버클 삽입":"Inserting buckles",
  "버클 잠금":"Locking buckles", "지지 패드 접근":"Bringing support pads into position", "스트랩 장력 확인":"Checking strap tension",
  "인양":"Lifting", "하중 유지":"Holding the load", "장력 상실 · 하강":"Loss of tension · lowering", "연결부 정렬 대기":"Crossmember alignment required",
  "고정핀 확인 실패":"Locking pin check failed", "버클 삽입 미완료":"Buckle not seated", "버클 잠금 미완료":"Buckle not latched",
  "스트랩과 매트리스 간섭":"Strap intersects mattress", "장력 부족":"Insufficient tension", "바닥 복귀":"Returned to the floor",
  "인양 완료":"Lift complete", "무접촉 통과":"Crossed without contact", "문 앞 정지":"Held at the door",
  "간섭 앞 정지":"Held before the obstruction", "접촉으로 이동 차단":"Contact prevented motion",
  "하중 안정화":"Load settling","바퀴 정렬":"Wheel alignment","수평 회전":"Turning","자세 안정화":"Settling","주행":"Travel",
  "정차":"Stopped","시작 자세":"Starting pose","발끝 인양":"Lifting","받침 레일 진입":"Rail insertion",
  "받침으로 하강":"Lowering onto rails","발끝 회수":"Toe withdrawal","이송 확인":"Transfer check","제동":"Braking",
  "보조 감지면 제동":"Guard brake","센서 지연 제동":"Stale scan brake","호출 미허가":"No call permit",
  "문폭 부족 제동":"Width brake","캐리어 폭 부족":"Carrier aperture brake","명령 수신 지연 제동":"Link stale brake",
  "지원 요청 정지":"Support requested","초기 기구 관입":"Initial overlap","물체 접촉 중단":"Contact stop",
  "정렬 완료 · 인계":"Aligned · handoff","선회 조향 준비":"Pre-turn steer","편심 회전":"Eccentric turn",
  "정면 각도 정렬":"Heading align","횡이동 조향":"Crab steer","횡편차 보정":"Lateral shift","정렬 수평 이동":"Align slide",
  "주행 복귀 조향":"Home steer","주행 위치 복귀":"Return to drive","잭 하강":"Lowering jacks",
  "구석 인출":"Alcove pullout","마이크로 웨지 부양":"Micro-wedge lift","DF-1 발끝 순응 삽입":"DF-1 compliant insert",
  "무게중심 상승 인양":"CoG hoist lift","4포드 언더라이드 안착":"4-pod underride seat",
  "하차 지점 정렬":"Drop alignment","DF-1 인계 · 포드 분리":"DF-1 takeover & undock","바닥 연착지":"Soft floor touchdown",
  "DF-1 발끝 인출":"DF-1 toe extract","벽 밀착 최종 배치":"Rear-wall tuck-in",
  "카 대기":"Wait for car","승강기 탑승":"Ride lift","승강기 하차":"Exit lift",
  "문선 밖 대기":"Held outside hall","문턱 대기":"Held at doorway","후진 이탈":"Back out clear",
  "바닥 안정화":"Floor rest","타이바 접근":"Approach tie-bar","타이바 삽입 압착":"Insert tie-bar","타이바 핀 잠금":"Lock tie-bar pin","팔 후퇴":"Retract arm",
  "인출 저항 시험":"Retention pull test","지지 패드 밀착":"Seat support pads",
  "좌측 버클 접근":"Approach left buckle","좌측 버클 체결":"Seat left buckle","좌측 핀 잠금":"Lock left pin",
  "우측 버클 접근":"Approach right buckle","우측 버클 체결":"Seat right buckle","우측 핀 잠금":"Lock right pin",
  "H1 팔 접기":"Stow H1 arm","0.98 m 수직 인양":"0.98 m vertical hoist","91.6° 직립 회전":"91.6° upright tilt","직립 인장 확인":"Upright pull check","기립·체결 확인":"Upright & rigged confirmed",
  "수평 안전 복귀":"Level safety return","바닥 안전 하강":"Lower to floor","안전 하강 완료":"Safe floor abort",
  "크래들 벌어짐":"Cradles splayed","매트리스 추락":"Mattress dropped",
  "승강기 진입":"Drive into lift","승강기 문 닫힘":"Lift door closing","승강기 문 열림":"Lift door opening","후진 하차":"Reverse egress",
  "문턱·문틈 통과":"Cross sill & doorway","가속 주행":"Cruise speed","전방 모듈 급정지":"Front pair emergency stop","양측 정지 안정화":"All pods stopped","횡방향 충격 부하":"Lateral impulse load",
  "목적지 통과 완료":"Delivered cleanly","캐리어 쌍 벌어짐":"Carrier pair splayed","적재 하중 불안정":"Load unstable",
};
const format=(s:number)=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");

export default function StudyView({asset,en,label,category="",duration=0,contact=false,ending,readout,compact=false,checkpoints,phaseLabel}:{ending?:string;readout?:(time:number,sample?:MissionSample)=>React.ReactNode;contact?:boolean;asset:string;en:boolean;label:string;category?:string;duration?:number;compact?:boolean;checkpoints?:{time:number;label:string}[];phaseLabel?:(phase:string)=>string}){
  const host=useRef<HTMLDivElement>(null),clock=useRef(0);
  const [view,setView]=useState<Viewer>();
  const [attempt,retry]=useState(0),[error,fail]=useState(false);
  const [time,setTime]=useState(0),[phase,setPhase]=useState(""),[zoom,setZoom]=useState(1);
  const [speed,setSpeed]=useState(1),[playing,play]=useState(false),[wide,setWide]=useState(false),[walls,setWalls]=useState(false);
  const t=(ko:string,eng:string)=>en?eng:ko;
  useEffect(()=>{
    const ctrl=new AbortController(),el=host.current!;
    const path="/modular-robot/study-v126.js?v=1220";
    import(/* webpackIgnore: true */ path).then(m=>m.openView(el,asset,category,ctrl.signal)).then((v:Viewer)=>{
      if(ctrl.signal.aborted)return;
      setView(v);
      if(duration)setPhase(v.seek(0));
    }).catch(e=>{if(!ctrl.signal.aborted){console.error(e);fail(true)}});
    return ()=>ctrl.abort();
  },[asset,attempt,category,duration]);
  useEffect(()=>{
    if(!view||!playing)return;
    let last=performance.now(),frame=0;
    const draw=(now:number)=>{
      if(!document.hidden)clock.current=Math.min(duration,clock.current+Math.min(250,now-last)*speed/1000);
      last=now;
      setPhase(view.seek(clock.current));setTime(clock.current);
      if(clock.current>=duration)play(false);
      else frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  },[view,playing,speed,duration]);
  function seek(value:number){
    clock.current=value;setTime(value);
    if(view)setPhase(view.seek(value));
  }
  return <>
    <div className={compact?`${c.stage} ${c.compactStage}`:c.stage}>
      <div ref={host} role="img" aria-label={label} className={c.canvas}/>
      {!view&&(error?<button className={c.retry} onClick={()=>{fail(false);retry(i=>i+1)}}>{t("다시 불러오기","Retry")}</button>:<span role="status">{t("3D 모델 불러오는 중","Loading 3D model")}</span>)}
      {view&&<>
        {duration>0&&!asset.startsWith("p0/")&&!asset.startsWith("obstacles/")&&<div className={c.camera}>
          <button aria-pressed={wide} onClick={()=>{view.wide(!wide);setWide(!wide)}}>{t("전체 경로","Overview")}</button>
          <button aria-pressed={walls} onClick={()=>{view.walls(!walls);setWalls(!walls)}}>{t("벽 전체","Full walls")}</button>
        </div>}
        <div className={c.zoom}>
          <button aria-label={t("축소","Zoom out")} onClick={()=>setZoom(view.scale(1/1.25))}><Minus size={16}/></button>
          <button aria-label={t("배율 초기화","Reset zoom")} onClick={()=>setZoom(view.scale(0))}>{Math.round(zoom*100)}%</button>
          <button aria-label={t("확대","Zoom in")} onClick={()=>setZoom(view.scale(1.25))}><Plus size={16}/></button>
        </div>
        {phase&&<span className={c.phase}>{phaseLabel?.(phase)??(en?phases[stages[phase]??phase]??phase.replaceAll('_',' ').toLowerCase():stages[phase]??phase)}</span>}
      </>}
    </div>
    {(contact||ending)&&<button className={c.retry} disabled={!view} onClick={()=>{seek(Math.max(0,duration-4));setSpeed(1);play(true)}}>
      {ending??t("접촉 4초 전부터 재생","Play last 4 seconds")}
    </button>}
    {duration>0&&<div className={c.play}>
      <button disabled={!view} aria-label={playing?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{if(time>=duration)seek(0);play(!playing)}}>{playing?<Pause size={19}/>:<Play size={19}/>}</button>
      <button disabled={!view} aria-label={t("처음부터","Restart")} onClick={()=>seek(0)}><RotateCcw size={17}/></button>
      <input type="range" aria-label={t("시험 재생 위치","Trial position")} max={duration} step="any" value={time} disabled={!view} onChange={e=>seek(+e.target.value)}/>
      <span>{format(time)} / {format(duration)}</span>
      <select aria-label={t("재생 속도","Speed")} value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}</select>
    </div>}
    {checkpoints&&checkpoints.length>0&&<label>{t("시험 단계","Trial phase")} <select aria-label={t("시험 단계","Trial phase")} disabled={!view} value="" onChange={e=>{play(false);seek(Number(e.target.value))}}>
      <option value="" disabled>{t("재생 위치로 이동","Jump to phase")}</option>
      {checkpoints.map(({time,label},i)=><option key={`${i}-${time}`} value={time}>{format(time)} · {label}</option>)}
    </select></label>}
    {readout?.(time,view?.mission?.(time))}
    {asset.startsWith("study1210/")&&view?.capture&&<Cameras capture={view.capture} time={time} en={en}/>}
    {(asset.startsWith("study129/scout-")||asset.startsWith("study1210/"))&&<RecordedSensors key={asset} asset={asset} time={time} en={en}/>}
    {(asset.startsWith("study129/")||asset.startsWith("study1210/"))&&<Telemetry key={asset+"-tel"} en={en} time={time} asset={asset} scout={asset.includes("/scout-")} compact/>}
  </>;
}
