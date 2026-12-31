"use client";

import {useEffect,useState} from "react";
import {Cameras,type Capture} from "./SensorViews";
import s from "./recordSensors.module.css";

type Scan={time:number;count:number;points:[number,number][]};
export type ReplaySensors={
  capture:Capture;rangeSamples:number;scanAt:(time:number,virtual:boolean)=>Scan|null;
};
type Status={speed:number;travel:number;turn:number;load:number;wheel:number;hoist:number;force:number;torque:number};
function clock(t:number){
  const tenths=Math.round(t*10);
  return Math.floor(tenths/600)+":"+((tenths%600)/10).toFixed(1).padStart(4,"0");
}
const local=(en:boolean)=>(ko:string,eng:string)=>en?eng:ko;

function Distances({en,plan,time}:{en:boolean;plan:ReplaySensors;time:number}){
  const t=local(en),virtual=plan.rangeSamples===0;
  const [scan,set]=useState<Scan|null>(null);
  const tick=Math.floor(time*10+1e-8);
  useEffect(()=>{set(plan.scanAt(tick/10,virtual))},[plan,tick,virtual]);
  const labels=en?["Front","Left","Rear","Right"]:["전방","좌측","후방","우측"];
  const nearest=[Infinity,Infinity,Infinity,Infinity];
  const lines=scan?.points.map(([a,d],i)=>{
    const quarter=Math.floor(a*2/Math.PI+.5)%4;
    nearest[quarter]=Math.min(nearest[quarter],d);
    const x=120-Math.sin(a)*d*16,y=120-Math.cos(a)*d*16;
    return <g key={i}><line x1={120} y1={120} x2={x} y2={y} stroke="#057569" strokeOpacity={virtual ? .18 : .42}/><circle cx={x} cy={y} r={virtual?1.6:2.5} fill="#03685c"/></g>;
  });
  return <>
    <h4>{virtual?t("가상 거리 스캔","Virtual range scan"):t("기록된 거리 관측","Recorded ranges")}</h4>
    <p>{virtual?t("원본 거리 기록이 없습니다. 장면의 상자형 구조물만 계산한 가상 시야입니다. 보행자와 동물은 포함하지 않습니다.",
      "No recorded ranges. This diagnostic view uses only box geometry from the scene and excludes pedestrians and animals."):
      t("시뮬레이션의 거리 관측에서 방향별로 가장 가까운 반사점을 표시합니다.","Nearest returns per angular sector from the recorded simulation.")}</p>
    {scan&&<>
      <svg viewBox="0 0 240 240" className={s.radar} role="img" aria-label={t("운반틀 중심 거리 관측","Ranges from carrier centre")}>
        {[32,64,96].map(r=><circle key={r} cx={120} cy={120} r={r} fill="none" stroke="#d1dcd9"/>)}
        <path d="M24 120H216M120 24V216" stroke="#c6d0ce" strokeDasharray="3 4"/>
        {lines}
        <path d="M120 112l5 14-5-3-5 3z" fill="#1a2826"/>
        <g fontSize="11" textAnchor="middle" fill="#465957">
          <text x={120} y={15}>{labels[0]}</text><text x={120} y={235}>{labels[2]}</text>
          <text x={8} y={124}>{en?"L":"좌"}</text><text x={232} y={124}>{en?"R":"우"}</text>
          <text x={190} y={53}>6 m</text>
        </g>
      </svg>
      <div className={s.source}>{clock(scan.time)} · {scan.points.length} / {scan.count} {t("방향 감지","directions")}</div>
      <dl>{[0,1,3,2].map(i=><div key={i}><dt>{labels[i]}</dt><dd>{Number.isFinite(nearest[i])?nearest[i].toFixed(2)+" m":"—"}</dd></div>)}</dl>
      <p>{t("운반틀 중심에서 각 90° 구역의 가장 가까운 거리입니다. —는 해당 구역에 반사점이 없다는 뜻입니다.",
      "Nearest distance from the frame centre in each 90° sector. A dash means no return.")}</p>
    </>}
  </>;
}

export default function RecordSensors({plan,time,open,en,phase,warning,status}:{
  plan:ReplaySensors;time:number;open:boolean;en:boolean;phase:string;warning?:string;status:Status;
}){
  const t=local(en);
  const [mode,select]=useState(0);
  const labels=[t("카메라","Cameras"),"LiDAR",t("주행 기록","Drive log")];
  const rows=[
    [t("속도 명령","Speed command"),status.speed.toFixed(3)+" m/s"],
    [t("운반틀 이동 속도","Frame speed"),status.travel.toFixed(3)+" m/s"],
    [t("회전 명령","Turn command"),status.turn.toFixed(3)+" rad/s"],
    [t("하중 추정","Load estimate"),status.load.toFixed(1)+" kg"],
    [t("최소 바퀴 하중","Min. wheel load"),Math.round(status.wheel)+" N"],
    [t("바퀴 토크","Wheel torque"),status.torque.toFixed(2)+" N·m"],
    [t("플랫폼 높이","Platform height"),Math.round(status.hoist*1000)+" mm"],
    [t("승강력","Lift force"),Math.round(Math.abs(status.force))+" N"]
  ];
  return <div className={s.sensors}>
    <div role="group" aria-label={t("센서와 주행 기록","Sensors and driving records")} className={s.switch}>
      {labels.map((v,i)=><button type="button" key={i} aria-pressed={i===mode} onClick={()=>select(i)}>{v}</button>)}
    </div>
    <div className={s.stamp}><time>{clock(time)}</time><span>{phase}</span></div>
    {mode===0&&<Cameras capture={plan.capture} time={time} en={en} hidden={!open}/>}
    {mode===1&&open&&<Distances {...{plan,en,time}}/>}
    {mode===2&&<>
      {warning&&<strong>{warning}</strong>}
      <dl>{rows.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      <p>{t("기록된 이동 명령과 재생 위치로 계산한 이동 속도를 따로 표시합니다. 트럭 이송 중에는 차량 이동도 포함됩니다.",
      "Commands and speed derived from recorded poses are shown separately. Frame speed includes truck motion in transit.")}</p>
    </>}
  </div>;
}
