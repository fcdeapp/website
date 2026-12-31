"use client";

import {useEffect,useMemo,useState} from "react";
import {Pause,Play} from "lucide-react";
import {names} from "../_data/siteNames";
import data from "../_data/trials1233.json";
import css from "./study1233.module.css";

export const folder="/modular-robot/trials-1233/";
export const loads:Record<string,[string,string]> = {
  "42":["워시타워","Laundry tower"],"38":["세탁기","Washer"],"50":["43형 TV","43″ TV"],
  "57":["3도어 옷장","Wardrobe"],"76":["책상","Desk"],
  BOX_M:["중형 상자 6개","6 medium boxes"],BOX_L:["대형 상자 2개","2 large boxes"]
};
const labels:Record<string,string[]> = {
  ready:["준비","Preparation"],origin:["출발층 이동","Origin floor"],descent:["승강기 하강","Lift down"],
  staging:["차량 접근","Approach"],waiting:["대기","Waiting"],apron_out:["상차 지점 이동","To loading point"],
  boarding:["상차","Loading"],travel:["차량 이송","Truck transfer"],alighting:["하차","Unloading"],
  apron_in:["도착지 진입","Site entry"],ascent:["승강기 상승","Lift up"],destination:["도착층 이동","Destination floor"],release:["인계 준비","Handover"]
};
export const phase=(id:string,en:boolean)=>labels[id][+en];
export const route=(r:{origin:string;destination:string;load:string},en:boolean)=>
  names[r.origin][en?3:2]+" → "+names[r.destination][en?3:2]+" · "+loads[r.load][+en];
type Stage={name:string;start:number;end:number;path_m:number;peak_jack_N:number;min_base_mm:number;over100:number;points:number[][]};
type Trace={key:string;maps:number[][][];steps:Stage[];frame:number[];cargo:number[]};

function Plan({record,stage,index,en}:{record:Trace;stage:Stage;index:number;en:boolean}){
  const {points,name}=stage;
  const geometry=useMemo(()=>{
    const xs=points.map(p=>p[1]),ys=points.map(p=>p[2]);
    const x=Math.min(...xs),y=Math.min(...ys);
    const width=Math.max(...xs)-x,height=Math.max(...ys)-y;
    const rotate=height>width;
    const pad=name==="travel"?4300:1900;
    const size=Math.max(Math.max(width,height)+2*pad,(Math.min(width,height)+2*pad)*1.6);
    const level=["ready","origin","descent"].includes(name)?0:["ascent","destination","release"].includes(name)?1:2;
    const path=record.maps[level].map(poly=>"M"+poly.join(" ")+"Z").join("");
    return {size,path,transform:"translate("+size/2+" "+size/3.2+") scale(1 -1) rotate("+(rotate?-90:0)+") translate("+(-x-width/2)+" "+(-y-height/2)+")",
      line:points.map(p=>p[1]+","+p[2]).join(" ")};
  },[record,points,name]);
  const p=points[index],w=geometry.size;
  function shape(k:number,dimensions:number[],fill:string){
    return <rect x={-dimensions[0]/2} y={-dimensions[1]/2} width={dimensions[0]} height={dimensions[1]}
      transform={`translate(${p[k]} ${p[k+1]}) rotate(${p[k+2]*.18/Math.PI})`} fill={fill} stroke="#152627" strokeWidth={w/570}/>;
  }
  return <svg className={css.map} viewBox={`0 0 ${w} ${w/1.6}`} role="img" aria-label={phase(name,en)+" · "+(p[0]/10).toFixed(1)+" s"}>
    <g transform={geometry.transform}>
      <path fill="#d2d8d7" d={geometry.path}/>
      <polyline fill="none" stroke="#80918e" strokeDasharray={w/95} strokeWidth={w/370} points={geometry.line}/>
      <polyline fill="none" stroke="#007469" strokeWidth={w/220} strokeLinejoin="round" points={points.slice(0,index+1).map(q=>q[1]+","+q[2]).join(" ")}/>
      <circle cx={p[1]} cy={p[2]} r={w/55} fill="none" stroke="#007469" strokeWidth={w/360}/>
      {shape(1,record.frame,"#152627")}{shape(4,record.cargo,"#7dd3be")}
    </g>
    <path d={`M${w*.045} ${w*.56} v${w*.01} h${w>20000?5000:1000} v${-w*.01}`} stroke="#2b3837" strokeWidth={w/400} fill="none"/>
    <text x={w*.045} y={w*.548} fontSize={w*.029} fill="#263433">{w>20000?5:1} m</text>
  </svg>;
}

function Player({id,en}:{id:string;en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [data,set]=useState<Trace>();
  const [retry,attempt]=useState(0),[failed,fail]=useState(false);
  const [index,jump]=useState(1),[tick,seek]=useState(0),[playing,play]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(folder+id+".json",{signal:controller.signal}).then(r=>r.json()).then(trace=>{
      if(trace.key!==id)throw Error();
      if(!controller.signal.aborted)set(trace);
    }).catch(()=>{if(!controller.signal.aborted)fail(true)});
    return ()=>controller.abort();
  },[id,retry]);
  const step=data?.steps[index];
  const last=(step?.points.length??1)-1;
  useEffect(()=>{
    if(!playing)return;
    if(tick===last){play(false);return}
    const timer=setTimeout(()=>seek(tick+1),90);
    return ()=>clearTimeout(timer);
  },[playing,last,tick]);
  if(failed)return <button onClick={()=>{fail(false);attempt(retry+1)}}>{t("기록 다시 불러오기","Reload recording")}</button>;
  if(!data||!step)return <div className={css.loading}>{t("운행 기록을 읽고 있습니다.","Loading route…")}</div>;
  return <div className={css.split}>
    <div>
      <Plan record={data} stage={step} index={tick} en={en}/>
      <div className={css.play}>
        <button type="button" aria-label={playing?t("일시 정지","Pause"):t("구간 재생","Play phase")} onClick={()=>{if(tick===last)seek(0);play(!playing)}}>
          {playing?<Pause size={17}/>:<Play size={17}/>}
        </button>
        <input aria-label={t("구간 시각","Phase time")} type="range" min={0} max={last} value={tick} onChange={e=>{play(false);seek(+e.target.value)}}/>
        <output>{(step.points[tick][0]/10).toFixed(1)} s</output>
      </div>
    </div>
    <div>
      <label>{t("재생 구간","Phase")}
        <select value={index} onChange={e=>{play(false);jump(+e.target.value);seek(0)}}>
          {data.steps.map((s,i)=><option key={s.name} value={i}>{i+1}. {phase(s.name,en)} · {((s.end-s.start)/10).toFixed(1)} s</option>)}
        </select>
      </label>
      <dl className={css.facts}>
        <div><dt>{t("구간 이동 거리","Phase distance")}</dt><dd>{step.path_m.toFixed(2)} m</dd></div>
        <div><dt>{t("잭 최대 반력","Peak jack force")}</dt><dd>{step.peak_jack_N.toFixed(1)} N</dd></div>
        <div><dt>{t("최소 차체 간격","Minimum body gap")}</dt><dd>{step.min_base_mm>=250?"≥ 250":step.min_base_mm.toFixed(2)} mm</dd></div>
        <div><dt>{t("100 ms 초과 응답","Replies over 100 ms")}</dt><dd>{step.over100}</dd></div>
      </dl>
      <p className={css.note}>{t("모형 단면에 운반틀과 짐의 위치를 약 1초 간격으로 표시합니다. 실선은 지나온 길, 점선은 이후 기록입니다. 구간마다 방향과 축척이 바뀝니다. 차체 간격은 100 ms 표본입니다.",
        "Plan view sampled about once a second. The solid line shows travel to date, the dashed line the rest of the recording. Scale and orientation vary by phase. Body gaps were sampled every 100 ms.")}</p>
    </div>
  </div>;
}

export default function Route1233({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [load,filter]=useState(""),[id,pick]=useState("o09");
  const list=data.trips.filter(r=>!load||r.load===load);
  const run=list.find(r=>r.id===id)??list[0];
  return <>
    <div className={css.inputs}>
      <label>{t("화물","Cargo")}<select value={load} onChange={e=>filter(e.target.value)}>
        <option value="">{t("전체 62건","All 62")}</option>
        {Object.entries(loads).map(([k,v])=><option value={k} key={k}>{v[+en]} ({data.trips.filter(r=>r.load===k).length})</option>)}
      </select></label>
      <label>{t("운행 기록","Run")}<select value={run.id} onChange={e=>pick(e.target.value)}>
        {list.map(r=><option key={r.id} value={r.id}>{r.id}　{route(r,en)} {r.status==="fail"?t("· 중단","· Halt"):""}</option>)}
      </select></label>
    </div>
    <Player key={run.id} id={run.id} en={en}/>
    <p className={css.reading}>{run.id} · {run.status==="pass"?t("인계 완료","Handed over"):t("탐색 중단","Search stopped")} · {run.seconds.toFixed(1)} s
      {run.placement_mm!=null&&" · "+t("인계 오차 ","Handover error ")+run.placement_mm.toFixed(3)+" mm"} · {t("미끄럼 ","Slip ")}{run.slip_mm.toFixed(2)} mm · {t("시드 ","Seed ")}{run.seed}</p>
    <p className={css.note}>{t("o는 기존 주문 9건, x는 추가 조합 53건입니다.","o denotes nine assigned orders and x denotes 53 additional combinations.")} <button type="button" className={css.textButton} onClick={()=>{filter("");pick("o12")}}>{t("12번 TV 중단 기록 보기","View the TV halt on order 12")}</button></p>
  </>;
}
