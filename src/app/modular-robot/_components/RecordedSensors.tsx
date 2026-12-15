"use client";

import {useEffect,useState} from "react";
import {Fan,range} from "./SensorViews";
import s from "./sensing.module.css";

function decode(buffer:ArrayBuffer,asset:string){
  const dv=new DataView(buffer),n=dv.getUint32(0,true);
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
  if(h.asset!==asset)throw Error("Observation mismatch");
  const commands=new Float32Array(buffer,4+n,h.n*5),base=4+n+commands.byteLength;
  const step=h.scout?10:100,stride=h.scout?2524:1226;
  return {sample(time:number){
    const i=Math.min(h.n-1,Math.floor(time*step+1e-5));
    let a=0,b=(buffer.byteLength-base)/stride;
    while(b-a>1){const mid=(a+b)>>1;if(dv.getUint32(base+mid*stride,true)<=i)a=mid;else b=mid}
    const pos=base+a*stride,at=dv.getUint32(pos,true)/step;
    const front=new Int16Array(buffer,pos+4,h.scout?360:609);
    const sides=h.scout?[]:Array.from(new Int16Array(buffer,pos+1222,2));
    const depth=h.scout?new Uint16Array(buffer,pos+724,360):undefined;
    const rgb=h.scout?new Uint8Array(buffer,pos+1444,1080):undefined;
    return {scan:{front,sides,guard:[]},at,rgb,depth,mode:h.labels[commands[5*i+2]] as string,
      speed:commands[5*i],turn:commands[5*i+1],width:commands[5*i+3]};
  }};
}

export default function RecordedSensors({asset,time,en}:{asset:string;time:number;en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [data,set]=useState<ReturnType<typeof decode>>(),[error,fail]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    const path="/modular-robot/study-v126.js?v=129-sight";
    const [,name,slot]=asset.split("/");
    Promise.all([import(/* webpackIgnore: true */ path),fetch("/modular-robot/journey/observations/"+name+".bin",{signal:ctrl.signal}).then(r=>{
      if(!r.ok||!r.body)throw Error("Observation load");
      return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    })]).then(([m,bytes])=>{
      if(!ctrl.signal.aborted)set(decode(m.unpackStudy(bytes,+slot),asset));
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[asset]);
  if(!data)return <p>{error?t("센서 기록을 읽을 수 없습니다.","Sensor record unavailable."):t("센서 기록 로딩 중","Loading sensor record")}</p>;
  const v=data.sample(time);
  const actions:Record<string,string>={
    YIELD:"보행자에게 양보",WAIT_HELP:"도움 요청",EXPLORE:"미확인 공간 탐색",APPROACH:"목표 접근",FOUND:"목표 확인",
    NO_FRONTIER:"탐색 후보 소진",ACQUIRE:"문틀 탐색",ENTER:"진입",SETTLE:"정차 확인",ARRIVED:"진입 완료",BLOCKED:"진입 보류",
  };
  return <section className={s.recorded}>
    <Fan en={en} panorama={!!v.rgb} scan={v.scan} rgb={v.rgb} depth={v.depth}/>
    <div>
      <strong>{t("1.2.9 원본 센서 관측","1.2.9 recorded sensor data")} · {v.at.toFixed(2)} s</strong>
      {v.rgb&&<svg viewBox="0 0 360 24" className={s.panorama} aria-label={t("방향별 색 신호","Directional RGB")}>
        {Array.from({length:360},(_,x)=>{const i=(540-x)%360*3;return <rect key={x} x={x} width="1.1" height="24" fill={"rgb("+v.rgb!.slice(i,i+3).join(",")+")"}/>})}
      </svg>}
      <p>{v.rgb?t("H1의 방향별 색·깊이 신호입니다. 중앙이 정면이고 파란색은 승강기 표지, 주황색은 보행자입니다. 기본 혼합 시험은 0.1초, 나머지는 1초 간격입니다.","Directional RGB and depth, front at centre. Blue marks the lift sign and orange marks a pedestrian. Baseline mixed scenes sample every 0.1 s, others every second."):
        t("원본 빈 통로 시험의 관측값입니다. 웹에서 추가한 장애물은 이 기록에 포함되지 않습니다.","Recorded clear corridor. Added obstacles are absent from this scan.")}</p>
      <strong>{t("원본 명령","Recorded command")} · {en?v.mode:actions[v.mode]??v.mode}</strong>
      <p>{v.speed.toFixed(2)} m/s · {v.rgb?(v.turn*180/Math.PI).toFixed(1)+" °/s":t("추정 문 폭 ","Door width ")+range(v.width*1000)}</p>
    </div>
  </section>;
}
