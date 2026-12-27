"use client";

import {useEffect,useState} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import s from "./study1232.module.css";

type Trace={gap:number[];flags:string};
type Pair={all:Trace;revised:Trace;clock:Trace};
type Packet={scene:number;start:number;step_ms:number;curves:Pair[]};
type Props={en:boolean;scene:number;id:number;clock:boolean};
const x=(i:number)=>3+i*94/119;
const y=(d:number)=>6+(6500-d)*88/7500;
const gap=(d:number)=>(d===6500?"≥ ":"")+(d/10).toFixed(1)+" mm";

// The samples are minima for 100 ms intervals. Use steps, not interpolation.
function path(samples:number[]){
  return samples.map((v,i)=>(i?"H"+x(i).toFixed(3)+"V":"M3 ")+y(v).toFixed(3)).join("");
}

export default function CrossingTrace({en,scene,id,clock}:Props){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [packet,save]=useState<Packet>();
  const [failed,fail]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    fetch("/modular-robot/journey/v1232b/crossings-"+scene+".json",{signal:abort.signal})
      .then(async r=>{
        if(!r.ok)throw Error("Missing observations");
        const result:Packet=await r.json();
        if(result.scene!==scene||result.step_ms!==100||result.start!==-50||result.curves.length!==60||
          !result.curves.every(c=>[c.all,c.clock,c.revised].every(d=>
            d.gap.length===120&&d.gap.every(v=>Number.isInteger(v)&&v>=-1000&&v<=6500)&&/^[0-7]{120}$/.test(d.flags))))throw Error("Unexpected observations");
        if(!abort.signal.aborted)save(result);
      })
      .catch(()=>{if(!abort.signal.aborted)fail(true)});
    return ()=>abort.abort();
  },[attempt,scene]);
  if(failed)return <button className={s.action} type="button" onClick={()=>{fail(false);retry(v=>v+1)}}>
    {t("이격 기록 다시 불러오기","Retry clearance data")}</button>;
  if(!packet||scene!==packet.scene)return <p role="status">{t("이격 기록 불러오는 중","Loading clearance data")}</p>;
  return <Graph key={id} en={en} id={id} traces={packet.curves[id]} fixed={clock}/>;
}

function Graph({en,id,traces,fixed}:{en:boolean;id:number;traces:Pair;fixed:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const before=traces.all,after=fixed?traces.clock:traces.revised;
  const min=before.gap.indexOf(Math.min(...before.gap));
  const initial=before.gap[min]===6500?50:min;
  const [at,set]=useState(initial);
  const time=((at-50)/10).toFixed(1)+" s";
  const name=t("보행자가 움직이기 시작한 시점과의 차이","Time relative to the crossing start");
  const state=(v:Trace)=>{
    const flags=Number(v.flags[at]);
    return [flags&1?t("제동 요청","Brake requested"):t("제동 요청 없음","No brake request"),
      flags&2?t("접촉","Contact"):"",flags&4?t("바퀴 지지 이탈","Wheel support lost"):""].filter(Boolean).join(" · ");
  };
  return <div className={s.trace} data-gap-trace={id}>
    <div className={s.traceTop}>
      <div><strong>#{id} · {t("횡단 전후 최소 이격","Minimum clearance around the crossing")}</strong>
        <p>{t("보행자가 움직이기 시작한 순간이 0초입니다.","Zero marks the start of pedestrian motion.")}</p></div>
      <button type="button" onClick={()=>set(initial)}>{before.gap[min]===6500?
        t("횡단 시작으로","Crossing start"):t("B13 최저점으로","B13 minimum")}</button>
    </div>
    <div className={s.traceGraph} role="img" aria-label={t("B13과 B15의 0.1초 구간별 이격 비교","B13 and B15 clearance over 0.1 s intervals")}>
      <div className={s.traceArea}>
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
          <rect x="3" y={y(2500)} width="94" height={94-y(2500)} fill="#fcf3ee"/>
          {[6500,2500,0].map(d=><line key={d} x1="3" x2="97" y1={y(d)} y2={y(d)}
            stroke={d===2500?"#ae5228":"#d1d9d9"} strokeDasharray={d===2500?"4 4":undefined}/>)}
          <line x1={x(50)} x2={x(50)} y1="6" y2="94" stroke="#9eaead"/>
          <path d={path(before.gap)} fill="none" stroke="#334761" strokeWidth={2.5}/>
          <path d={path(after.gap)} fill="none" stroke="#068175" strokeWidth={2.5} strokeDasharray="6 3"/>
          <line x1={x(at)} x2={x(at)} y1="1" y2="95" stroke="#101b25" strokeWidth={1.5}/>
        </svg>
        {[before,after].map((v,k)=><i key={k} aria-hidden data-curve={k} style={{left:x(at)+"%",top:y(v.gap[at])+"%"}}/>)}
        {[6500,2500,0].map(d=><span key={d} style={{top:y(d)+"%"}}>{d/10}{d===6500?" mm":""}</span>)}
        {[0,30,50,70,100,119].map(n=><b key={n} style={{left:x(n)+"%"}}>{(n-50)/10}{n===119?" s":""}</b>)}
      </div>
    </div>
    <div className={s.scrub}>
      <button type="button" aria-label={t("0.1초 이전","Previous 0.1 s")} onClick={()=>set(at-1)} disabled={!at}><ChevronLeft size={17}/></button>
      <input type="range" min="0" max="119" value={at} onChange={e=>set(Number(e.target.value))}
        aria-label={name} aria-valuetext={time+" · B13 "+gap(before.gap[at])+" · B15 "+gap(after.gap[at])}/>
      <button type="button" aria-label={t("0.1초 이후","Next 0.1 s")} onClick={()=>set(at+1)} disabled={at===119}><ChevronRight size={17}/></button>
      <output>{time}</output>
    </div>
    <div className={s.traceValues}>
      {[before,after].map((v,k)=><div key={k} data-curve={k} data-trace-gap={v.gap[at]}>
        <span>{k?"B15":"B13"} · {k&&fixed?t("시각 고정","Clock"):t("감지선","Beam")}</span>
        <strong>{gap(v.gap[at])}</strong><small>{state(v)}</small>
      </div>)}
    </div>
    <p className={s.hint}>{t("점선 기준은 250 mm입니다. 1 ms마다 기록한 이격 중 0.1초 구간별 최솟값을 표시합니다. 제동 요청은 바퀴가 멈춘 시각을 뜻하지 않습니다. 횡단 시작 시점에 맞춰 비교하므로 두 시험의 경과 시간은 다를 수 있습니다.",
      "The reference is 250 mm. Each point is the lowest 1 ms reading within 0.1 s. A brake request does not indicate when the wheels stopped. Aligning the crossings may shift the original run times.")}</p>
  </div>;
}
