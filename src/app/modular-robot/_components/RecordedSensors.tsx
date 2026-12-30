"use client";

import {useEffect,useState} from "react";
import {Fan,heights,range,type Return} from "./SensorViews";
import s from "./sensing.module.css";

const guardAngles=Array.from({length:181},(_,i)=>Math.PI*(2*i/180-1)/2);
const frontAngles=Array.from({length:609},(_,i)=>76*Math.PI/180*(2*i/608-1));

function findNear(front:Int16Array,guard:Int16Array[]):Return|null{
  let best:Return|null=null;
  const check=(arr:Int16Array,angles:number[],level:number)=>{
    for(let i=0;i<arr.length;i++){
      if(arr[i]<=0)continue;
      const d=arr[i]*.001,x=d*Math.cos(angles[i]),off=d*Math.sin(angles[i]);
      if(x>.85||Math.abs(off)>.42)continue;
      if(!best||x<best.x)best={level,index:i,x,offset:off};
    }
  };
  check(front,frontAngles,-1);
  guard.forEach((arr,j)=>check(arr,guardAngles,j));
  return best;
}

function decode(buffer:ArrayBuffer,asset:string){
  const dv=new DataView(buffer),n=dv.getUint32(0,true);
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
  if(h.asset!==asset)throw Error("Observation mismatch");
  const isV1210=h.version==="1.2.10";
  const cols=isV1210?7:5;
  const commands=new Float32Array(buffer,4+n,h.n*cols),base=4+n+commands.byteLength;
  const step=h.scout?10:100;
  const stride=isV1210?(h.hasGuard?3398:1226):(h.scout?2524:1226);
  return {isV1210,hasGuard:!!h.hasGuard,sample(time:number){
    const i=Math.min(h.n-1,Math.floor(time*step+1e-5));
    let a=0,b=Math.max(1,(buffer.byteLength-base)/stride);
    while(b-a>1){const mid=(a+b)>>1;if(dv.getUint32(base+mid*stride,true)<=i)a=mid;else b=mid}
    const hasSamples=buffer.byteLength>base;
    const pos=base+a*stride,at=hasSamples?dv.getUint32(pos,true)/step:i/step;
    const front=hasSamples?new Int16Array(buffer,pos+4,h.scout?360:609):new Int16Array(h.scout?360:609).fill(-1);
    const sides=hasSamples&&!h.scout?Array.from(new Int16Array(buffer,pos+1222,2)):[];
    const guard:Int16Array[]=[];
    if(hasSamples&&isV1210&&h.hasGuard){
      for(let g=0;g<6;g++)guard.push(new Int16Array(buffer,pos+1226+g*362,181));
    }
    const depth=!isV1210&&h.scout&&hasSamples?new Uint16Array(buffer,pos+724,360):undefined;
    const rgb=!isV1210&&h.scout&&hasSamples?new Uint8Array(buffer,pos+1444,1080):undefined;
    if(isV1210){
      const o=7*i,flags=Math.round(commands[o+4]);
      const mode=h.labels[commands[o+2]] as string;
      const veto=(h.vetoes[commands[o+3]] as string)||"";
      const scan={front,sides,guard};
      return {
        scan,at,rgb:undefined,depth:undefined,mode,veto,
        near:veto==="NEAR"?findNear(front,guard):null,
        speed:commands[o],ageMs:commands[o+1],ask:!!(flags&1),permit:!!(flags&2),
        turn:0,width:commands[o+5],goal:commands[o+6],
      };
    }
    return {
      scan:{front,sides,guard:[]},at,rgb,depth,mode:h.labels[commands[5*i+2]] as string,
      veto:"",near:null,speed:commands[5*i],ageMs:0,ask:false,permit:true,
      turn:commands[5*i+1],width:commands[5*i+3],goal:-1,
    };
  }};
}

export default function RecordedSensors({asset,time,en}:{asset:string;time:number;en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [data,set]=useState<ReturnType<typeof decode>>(),[error,fail]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    const path="/modular-robot/study-v126.js?v=1230final";
    const [study,name,slot]=asset.split("/");
    const url=study==="study1210"
      ?`/modular-robot/journey/v1210/obs-${name}.bin`
      :`/modular-robot/journey/observations/${name}.bin`;
    Promise.all([import(/* webpackIgnore: true */ path),fetch(url,{signal:ctrl.signal}).then(r=>{
      if(!r.ok||!r.body)throw Error("Observation load");
      return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    })]).then(([m,bytes])=>{
      if(!ctrl.signal.aborted)set(decode(m.unpackStudy(bytes,+slot),asset));
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[asset]);
  if(!data)return <p>{error?t("센서 기록을 읽을 수 없습니다.","Sensor record unavailable."):t("센서 기록 로딩 중","Loading sensor record")}</p>;
  const v=data.sample(time);
  const actions:Record<string,string[]>={
    YIELD:["보행자·장애물 양보","Yielding"],WAIT_HELP:["도움 요청","Waiting for help"],EXPLORE:["미확인 공간 탐색","Exploring"],
    APPROACH:["목표 접근","Approaching"],FOUND:["목표 확인","Target found"],NO_FRONTIER:["탐색 후보 소진","No frontier"],
    ACQUIRE:["문틀 탐색","Finding jambs"],ENTER:["진입","Entering"],SETTLE:["정차 확인","Settling"],ARRIVED:["진입 완료","Arrived"],
    BLOCKED:["진입 보류","Blocked"],HANDOFF:["정렬 완료 · 인계","Aligned · handoff"],
    REAR_CLEARANCE:["후방 확인","Rear clearance"],REVERSE:["후진 이탈","Reversing"],YIELD_REAR:["후방 보행자 대기","Yielding rear"],
    EXIT_HOLD:["하차 후 대기","Exit hold"],EXITED:["이탈 완료","Exited"],
  };
  const vetoes:Record<string,string[]>={
    NEAR:["보조 감지면 근접 제동","Near-field guard brake"],
    STALE:["센서 지연(>120 ms) 제동","Stale scan brake (>120 ms)"],
    NO_CALL:["승강기 호출 허가 대기","Waiting for call permit"],
    WIDTH:["유효 문폭 부족 제동","Insufficient door width brake"],
    CARRIER_WIDTH:["캐리어 측정 폭 미달","Carrier aperture interlock"],
    RX_STALE:["수신 명령 지연(>120 ms) 제동","Command link stale brake"],
    REAR_BLOCK:["후방 장애물 정지","Rear obstacle hold"],
  };
  return <section className={s.recorded}>
    <Fan en={en} panorama={!!v.rgb} scan={v.scan} near={v.near} rgb={v.rgb} depth={v.depth}/>
    <div>
      <strong>{data.isV1210?t("1.2.10 원본 센서 · 6단 감지면 기록","1.2.10 recorded sensors & 6-layer guard"):t("1.2.9 원본 센서 관측","1.2.9 recorded sensor data")} · {v.at.toFixed(2)} s</strong>
      {v.rgb&&<svg viewBox="0 0 360 24" className={s.panorama} aria-label={t("방향별 색 신호","Directional RGB")}>
        {Array.from({length:360},(_,x)=>{const i=(540-x)%360*3;return <rect key={x} x={x} width="1.1" height="24" fill={"rgb("+v.rgb!.slice(i,i+3).join(",")+")"}/>})}
      </svg>}
      {data.isV1210?<p>
        {data.hasGuard
          ?t("전방 155 mm(609광선), 좌우 거리계와 6단 광학 감지면(35·85·186·440·1220·1760 mm, 각 181광선)의 원본 패킷입니다.","Recorded 155 mm front LiDAR (609 rays), side rangers, and 6 optical guard planes (35–1760 mm, 181 rays each).")
          :t("정렬/이탈 시험의 전방 155 mm(609광선) 및 좌우 거리계 원본 패킷입니다.","Recorded 155 mm front LiDAR (609 rays) and side range packets.")}
      </p>:<p>{v.rgb?t("H1의 방향별 색·깊이 신호입니다. 중앙이 정면이고 파란색은 승강기 표지, 주황색은 보행자입니다. 기본 혼합 시험은 0.1초, 나머지는 1초 간격입니다.","Directional RGB and depth, front at centre. Blue marks the lift sign and orange marks a pedestrian. Baseline mixed scenes sample every 0.1 s, others every second."):
        t("원본 빈 통로 시험의 관측값입니다. 웹에서 추가한 장애물은 이 기록에 포함되지 않습니다.","Recorded clear corridor. Added obstacles are absent from this scan.")}</p>}
      <strong>{t("원본 판단·명령","Recorded decision")} · {actions[v.mode]?.[+en]??v.mode}{v.veto?` · ${vetoes[v.veto]?.[+en]??v.veto}`:""}</strong>
      <p>
        {v.speed.toFixed(2)} m/s · {v.rgb?(v.turn*180/Math.PI).toFixed(1)+" °/s":t("추정 문 폭 ","Door width ")+range(v.width>0?v.width*1000:null)}
        {data.isV1210&&<> · {t("지연 ","Age ")}{Math.round(v.ageMs)} ms · {t("호출 허가 ","Permit ")}{v.permit?t("유효","OK"):t("미허가","Held")}{v.ask?t(" · 지원 요청"," · Help requested"):""}</>}
      </p>
      {v.near&&<p>{t("보조 감지면 트리거","Guard triggered")}: {v.near.level<0?155:heights[v.near.level]} mm · {Math.round(v.near.x*1000)} mm</p>}
    </div>
  </section>;
}
