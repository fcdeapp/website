"use client";

import {useId,useMemo,useState,type ComponentProps,type ReactNode} from "react";
import DriveReport from "./DriveReport";
import {Cameras,Fan,range,type Capture,type Return,type Scan} from "./SensorViews";
import s from "./sensing.module.css";
import m from "./move.module.css";

export type SenseReading={
  scan:Scan|null;
  near:(Return&{heightMm?:number;actor?:string|null})|null;
  timeline:{at:number;action:string}[];
  decision:{
    mode:string;
    action:string;
    stageKey:string;
    activeSource:"recorded"|"web-closed-loop"|"handoff-assumed"|"map-route"|"illustration";
    speedMps:number;
    errorMm:number|null;
    angleDeg:number|null;
    frontMm:number|null;
    leftMm:number|null;
    rightMm:number|null;
    nearestMm:number|null;
    nearestHeightMm:number|null;
    nearestActor:string|null;
    interlocks:{guard:"clear"|"trigger"|"na";freshness:"ok";permit:"ok"|"hold";width:"ok"|"narrow"|"blocked"};
    summaryKo:string;
    summaryEn:string;
  };
};

const modeNames:Record<string,string[]>={
  YIELD_PERSON:["보행자 감지 · 제동 정지","Person detected · braking"],
  YIELD_ANIMAL:["반려견 감지 · 저단 제동","Animal detected · low-guard stop"],
  VERIFY_CLEAR:["통로 0.6초 재확인","Rechecking 0.6 s clearance"],
  HANDOFF_HOLD:["간섭·단절 · 별도 인계 정지","Blocked/gap · separate handoff"],
  GATE_APPROACH:["단지 진입 · 문주 감시 주행","Gate approach · monitoring clearance"],
  GATE_DEPARTURE:["단지 출차 · 문주 감시 주행","Gate departure · monitoring clearance"],
  ROAD_CRUISE:["서울 광역 도로 주행","Seoul road transit"],
  TERRAIN_TRANSIT:["단지 지형 통과","Site terrain transit"],
  LIFT_BOARD:["승강기 문폭 확인 · 진입","Lift door width check · boarding"],
  LIFT_RIDE:["승강기 수직 이동","Lift vertical ascent"],
  CORRIDOR_DRIVE:["상층 복도 자율주행","Upper corridor autonomous drive"],
  BEDROOM_EXIT:["출발 침실 반출","Origin bedroom exit"],
  ROOM_PLACE:["도착 침실 반입·배치","Destination room placement"],
  FLOOR_PICKUP:["바닥 상차 · 마이크로 웨지 진입","Floor pickup · micro-wedge approach"],
  HELPER_RIGGING:["H1 체결 중 · 인양 대기","H1 fastening · lift on hold"],
  FLOOR_LIFT:["초기 바닥 인양 · 적재 안착","Initial floor lift · carrier seat"],
  FLOOR_DROP:["바닥 연착지 · 하중 인계","Soft floor touchdown · takeover"],
  HELPER_UNRIG:["안착 후 웨빙 풀기","Releasing the webbing"],
  UNDOCK_RELEASE:["안착 상태 유지","Hold set-down pose"],
  WINDOW_TRANSFER:["창호·사다리차 이송","Window & ladder transfer"],
  TRUCK_OP:["트럭 적재·하역 운용","Truck loading / unloading"],
  LOBBY_NAV:["공동현관·홀 경로 추종","Lobby & vestibule navigation"],
};

const sourceNames:Record<string,string[]>={
  recorded:["1.2.5 실물리 기록","1.2.5 physics record"],
  illustration:["동작 순서 예시","Motion sequence illustration"],
  "web-closed-loop":["웹 폐루프 자율주행","Web closed-loop drive"],
  "handoff-assumed":["별도 인계 가정","Separate handoff assumed"],
  "map-route":["1.2.7 서울 도로망","1.2.7 Seoul road network"],
};

const lockText:Record<string,string[]>={
  clear:["통과","Clear"],
  trigger:["감지·제동","Triggered"],
  na:["광역 구간","Macro"],
  ok:["정상","OK"],
  hold:["대기","Hold"],
  narrow:["협소","Narrow"],
  blocked:["차단","Blocked"],
};

const panels=["cameras","lidar","drive"] as const;

export default function FullMoveAutonomy({
  en,capture,sense,time,cameraUnavailable,jump,onSensorTrial,actionLabel,records,children,
}:{
  en:boolean;
  capture:Capture;
  sense?:(clock:number)=>SenseReading;
  time:number;
  cameraUnavailable:boolean;
  jump:(t:number,play?:boolean)=>void;
  onSensorTrial:()=>void;
  actionLabel?:(action:string)=>string;
  records:Omit<ComponentProps<typeof DriveReport>,"en"|"clock"|"jump">;
  children:ReactNode;
}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const id=useId();
  const [active,select]=useState<(typeof panels)[number]>("cameras");
  const labels=[t("카메라","Cameras"),"LiDAR",t("주행 기록","Driving records")];
  const reading=useMemo(()=>active==="cameras"?undefined:sense?.(time),[active,sense,time]);
  const cameraHidden=active!=="cameras"||cameraUnavailable;
  return <>
    <div className={m.recordTabs} role="tablist" aria-label={t("센서와 주행 기록","Sensors and driving records")}
      onKeyDown={event=>{
        const index=panels.indexOf(active);
        const last=panels.length-1;
        let next:number;
        switch(event.key){
          case "ArrowLeft":next=index===0?last:index-1;break;
          case "ArrowRight":next=index===last?0:index+1;break;
          case "Home":next=0;break;
          case "End":next=last;break;
          default:return;
        }
        event.preventDefault();
        select(panels[next]);
        event.currentTarget.querySelectorAll("button")[next]?.focus({preventScroll:true});
      }}>
      {panels.map((panel,i)=><button key={panel} id={`${id}-${panel}-tab`} type="button" role="tab"
        aria-controls={`${id}-${panel}`} aria-selected={active===panel} tabIndex={active===panel?0:-1}
        onClick={()=>select(panel)}>{labels[i]}</button>)}
    </div>
    <div className={m.recordPanel} role="tabpanel" id={`${id}-cameras`} aria-labelledby={`${id}-cameras-tab`} hidden={active!=="cameras"} tabIndex={0}>
      <Cameras capture={capture} time={cameraHidden?0:time} en={en} hidden={cameraHidden}/>
    </div>
    <div className={m.recordPanel} role="tabpanel" id={`${id}-lidar`} aria-labelledby={`${id}-lidar-tab`} hidden={active!=="lidar"} tabIndex={0}>
      <Fan scan={active==="lidar"?reading?.scan??null:null} near={active==="lidar"?reading?.near:null} en={en} multipleLayers/>
    </div>
    <div className={m.recordPanel} role="tabpanel" id={`${id}-drive`} aria-labelledby={`${id}-drive-tab`} hidden={active!=="drive"} tabIndex={0}>
      {children}
      {active==="drive"&&reading&&<DrivingDecisions {...{en,reading,jump,onSensorTrial,actionLabel}}/>}
      <DriveReport {...records} clock={time} en={en} jump={jump}/>
    </div>
  </>;
}

function DrivingDecisions({en,reading,jump,onSensorTrial,actionLabel}:{
  en:boolean;
  reading:SenseReading;
  jump:(t:number,play?:boolean)=>void;
  onSensorTrial:()=>void;
  actionLabel?:(action:string)=>string;
}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const {decision:d,timeline}=reading;
  const modeLabel=modeNames[d.mode]?.[+en]??d.mode;
  const sourceLabel=sourceNames[d.activeSource]?.[+en]??d.activeSource;
  const mm=(v:number|null)=>v==null?"—":v.toFixed(1)+" mm";
  return <section className={m.drivingDecision} aria-label={t("자율주행 판단","Autonomous driving decisions")}>
    <div className={s.reading}>
      <strong>{modeLabel}</strong>
      <p>{en?d.summaryEn:d.summaryKo}</p>
      <div className={s.interlocks} aria-label={t("자율주행 안전 인터록","Autonomous safety interlocks")}>
        <span data-state={d.interlocks.guard}>
          {t("6단 보조 감지","6-layer guard")}
          <b>{lockText[d.interlocks.guard]?.[+en]??d.interlocks.guard}</b>
        </span>
        <span data-state={d.interlocks.freshness}>
          {t("신호 신선도","Freshness ≤120 ms")}
          <b>{lockText[d.interlocks.freshness]?.[+en]??d.interlocks.freshness}</b>
        </span>
        <span data-state={d.interlocks.permit}>
          {t("통행·호출 허가","Call / gate permit")}
          <b>{lockText[d.interlocks.permit]?.[+en]??d.interlocks.permit}</b>
        </span>
        <span data-state={d.interlocks.width}>
          {t("문폭·여유 검사","Width & clearance")}
          <b>{lockText[d.interlocks.width]?.[+en]??d.interlocks.width}</b>
        </span>
      </div>
      <dl>
        <div><dt>{t("제어 속도 / 출처","Speed / basis")}</dt><dd>{d.speedMps.toFixed(2)} m/s · <small>{sourceLabel}</small></dd></div>
        <div><dt>{t("경로 추종 오차","Tracking error")}</dt><dd>{mm(d.errorMm)}</dd></div>
        <div><dt>{t("전방 155 mm / 좌·우","Ahead / L · R")}</dt><dd>{range(d.frontMm)} · {range(d.leftMm)} / {range(d.rightMm)}</dd></div>
        <div><dt>{t("최단 보조 감지","Nearest guard")}</dt><dd>{d.nearestMm!=null?`${range(d.nearestMm)} (${d.nearestHeightMm??155} mm)`:t("감지 없음","Clear")}</dd></div>
      </dl>
    </div>
    <div className={s.route}>
      <strong>{t("구간별 자율주행 상태 전이","Stage decision transitions")}</strong>
      <span>{t("센서로 1.2.10 정밀 진입을 직접 시험할 수도 있습니다.","Or test closed-loop 1.2.10 sensor entry directly.")}</span>
      <button type="button" onClick={onSensorTrial}>{t("센서 자율주행 시험","Run sensor drive")}</button>
    </div>
    <div className={s.timeline} aria-label={t("판단 타임라인","Decision timeline")}>
      {timeline.filter(item=>item.at>=0).slice(0,18).map((item,i)=><button
        key={item.action+i}
        type="button"
        aria-current={d.action===item.action?"step":undefined}
        onClick={()=>jump(item.at+(item.action==="road"||item.action.endsWith("Terrain")?1.4:0),false)}
      >{item.at.toFixed(1)}s · {actionLabel?.(item.action)??item.action}</button>)}
    </div>
  </section>;
}
