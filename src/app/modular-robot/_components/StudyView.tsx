"use client";

import {useEffect,useRef,useState} from "react";
import {Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import c from "./study.module.css";

type Viewer={seek:(time:number)=>string;scale:(factor:number)=>number;wide:(on:boolean)=>void;walls:(on:boolean)=>void};
const stages:Record<string,string>={
  load:"하중 안정화",steer:"바퀴 정렬",drive:"주행",turn:"수평 회전",settle:"자세 안정화",park:"정차",brake:"제동",
};
const phases:Record<string,string>={
  "하중 안정화":"Load settling","바퀴 정렬":"Wheel alignment","수평 회전":"Turning","자세 안정화":"Settling","주행":"Travel",
  "정차":"Stopped","시작 자세":"Starting pose","발끝 인양":"Lifting","받침 레일 진입":"Rail insertion",
  "받침으로 하강":"Lowering onto rails","발끝 회수":"Toe withdrawal","이송 확인":"Transfer check","제동":"Braking",
};
const format=(s:number)=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");

export default function StudyView({asset,en,label,category="",duration=0}:{asset:string;en:boolean;label:string;category?:string;duration?:number}){
  const host=useRef<HTMLDivElement>(null),clock=useRef(0);
  const [view,setView]=useState<Viewer>();
  const [attempt,retry]=useState(0),[error,fail]=useState(false);
  const [time,setTime]=useState(0),[phase,setPhase]=useState(""),[zoom,setZoom]=useState(1);
  const [speed,setSpeed]=useState(1),[playing,play]=useState(false),[wide,setWide]=useState(false),[walls,setWalls]=useState(false);
  const t=(ko:string,eng:string)=>en?eng:ko;
  useEffect(()=>{
    const ctrl=new AbortController(),el=host.current!;
    const path="/modular-robot/study-v126.js?v=127";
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
    <div className={c.stage}>
      <div ref={host} role="img" aria-label={label} className={c.canvas}/>
      {!view&&(error?<button className={c.retry} onClick={()=>{fail(false);retry(i=>i+1)}}>{t("다시 불러오기","Retry")}</button>:<span role="status">{t("3D 모델 불러오는 중","Loading 3D model")}</span>)}
      {view&&<>
        {duration>0&&<div className={c.camera}>
          <button aria-pressed={wide} onClick={()=>{view.wide(!wide);setWide(!wide)}}>{t("전체 경로","Overview")}</button>
          <button aria-pressed={walls} onClick={()=>{view.walls(!walls);setWalls(!walls)}}>{t("벽 전체","Full walls")}</button>
        </div>}
        <div className={c.zoom}>
          <button aria-label={t("축소","Zoom out")} onClick={()=>setZoom(view.scale(1/1.25))}><Minus size={16}/></button>
          <button aria-label={t("배율 초기화","Reset zoom")} onClick={()=>setZoom(view.scale(0))}>{Math.round(zoom*100)}%</button>
          <button aria-label={t("확대","Zoom in")} onClick={()=>setZoom(view.scale(1.25))}><Plus size={16}/></button>
        </div>
        {phase&&<span className={c.phase}>{en?phases[stages[phase]??phase]??phase:stages[phase]??phase}</span>}
      </>}
    </div>
    {duration>0&&<div className={c.play}>
      <button disabled={!view} aria-label={playing?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{if(time>=duration)seek(0);play(!playing)}}>{playing?<Pause size={19}/>:<Play size={19}/>}</button>
      <button disabled={!view} aria-label={t("처음부터","Restart")} onClick={()=>seek(0)}><RotateCcw size={17}/></button>
      <input type="range" aria-label={t("시험 재생 위치","Trial position")} max={duration} step="any" value={time} disabled={!view} onChange={e=>seek(+e.target.value)}/>
      <span>{format(time)} / {format(duration)}</span>
      <select aria-label={t("재생 속도","Speed")} value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}</select>
    </div>}
  </>;
}
