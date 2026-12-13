"use client";

import {useEffect,useRef,useState} from "react";
import {Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import data from "../_data/v125.json";
import release from "../_data/current";
import Help from "./Help";
import s from "../robot.module.css";
import c from "./experience.module.css";

type View={draw:(f:number,zoom:number,follow:boolean)=>void;wheels?:number[];force?:number[]};
export default function Mechanics({wheel,en}:{wheel:boolean;en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [vehicle,setVehicle]=useState("07");
  const [cargo,setCargo]=useState("bed");
  const [speed,slow]=useState(1);
  const [follow,track]=useState(true);
  const [zoom,setZoom]=useState(1);
  const [time,seek]=useState(0);
  const [playing,play]=useState(false);
  const [attempt,retry]=useState(0);
  const [error,fail]=useState(false);
  const [view,setView]=useState<View>();
  const host=useRef<HTMLDivElement>(null);
  const motion=wheel?"axle":cargo==="empty"?"ladder-"+vehicle:"ladder-"+vehicle+"-"+cargo+"-"+speed;
  const seconds=wheel?6:cargo==="empty"?25:speed*10.48;
  const [site,select]=useState("jamsil");
  const study=data.placements.filter(p=>p.site===site&&p.vehicle===vehicle);
  const elapsed=useRef(0);
  const jump=(v:number)=>{elapsed.current=v;seek(v)};
  useEffect(()=>{
    const ctrl=new AbortController(),element=host.current!;
    const entry="/modular-robot/mechanics-v125.js";
    setView(undefined);fail(false);play(false);jump(0);setZoom(1);
    import(/* webpackIgnore: true */ entry).then(m=>m.review(element,motion,ctrl.signal))
      .then(v=>{if(!ctrl.signal.aborted)setView(v)})
      .catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[motion,attempt]);
  useEffect(()=>{view?.draw(time/seconds,zoom,follow)},[view,time,seconds,zoom,follow]);
  useEffect(()=>{
    if(!playing)return;
    let frame=0,last=performance.now();
    function tick(now:number){
      const next=Math.min(seconds,elapsed.current+Math.min(.1,(now-last)/1000));
      last=now;jump(next);
      if(next<seconds)frame=requestAnimationFrame(tick);else play(false);
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[playing,seconds]);
  const index=Math.min(262,Math.round(time/seconds*262));
  return <>
    <div className={s.journeySelectors}>
      {wheel?<h3>Blickle GTHN 100/20H7 · Ø100 × 40 mm</h3>:<>
        <label>{t("사다리차","Ladder truck")}
          <select value={vehicle} onChange={e=>{setVehicle(e.target.value);if(cargo==="bed")setCargo("wardrobe")}}>
            <option value="06">06 · HR250N-P25P0</option><option value="07">07 · PE-450</option>
          </select>
        </label>
        <label>{t("운동","Motion")}<select value={cargo} onChange={e=>{setCargo(e.target.value);track(true)}}>
          <option value="empty">{t("차량 전개","Deployment")}</option>
          <option value="wardrobe">{t("장롱 하강","Wardrobe descent")}</option>
          {vehicle==="07"&&<option value="bed">{t("침대 하강 · 가상 수평판","Bed descent · virtual platform")}</option>}
        </select></label>
        {cargo!=="empty"&&<label>{t("하강 시험 시간","Descent trial duration")}
          <select value={speed} onChange={e=>slow(+e.target.value)}><option value={1}>10.48 s</option><option value={4}>41.92 s</option></select>
        </label>}
      </>}
    </div>
    <div className={s.journeyStage}>
      <div className={c.viewer} ref={host}/>
      {error?<p role="alert"><button onClick={()=>retry(n=>n+1)}>{t("3D 다시 불러오기","Retry 3D")}</button></p>:!view?<p role="status">{t("3D를 불러오는 중","Loading 3D")}</p>:<>
        <div className={s.journeyStageLabel}>{wheel?t("지지축 조립 검토 · 24부품","Axle review · 24 parts"):view.wheels?
          t("접지 ","Contact ")+view.wheels[index]+"/8 · "+view.force?.[index].toFixed(0)+" N":t("차량 전개 · 25 Hz","Deployment · 25 Hz")}</div>
        <div className={s.journeyCamera}>
          {!wheel&&cargo!=="empty"&&<button onClick={()=>{track(!follow);setZoom(1)}}>{follow?t("차량 전체","Overview"):t("적재판 추적","Follow platform")}</button>}
          <button aria-label={t("축소","Zoom out")} disabled={zoom<=.6} onClick={()=>setZoom(zoom-.2)}><Minus size={16}/></button>
          <button aria-label={t("확대","Zoom in")} disabled={zoom>=2} onClick={()=>setZoom(zoom+.2)}><Plus size={16}/></button>
        </div>
      </>}
    </div>
    <div className={s.replayControls}>
      <button disabled={!view} aria-label={playing?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{if(time>=seconds)jump(0);play(!playing)}}>{playing?<Pause size={18}/>:<Play size={18}/>}</button>
      <input type="range" min="0" max={seconds} step="any" value={time} disabled={!view} aria-label={wheel?t("분해 위치","Exploded view"):t("사다리차 재생 위치","Ladder timeline")} onChange={e=>{play(false);jump(+e.target.value)}}/>
      <span>{time.toFixed(2)} / {seconds} s</span>
      <button disabled={!view} aria-label={t("처음으로","Reset")} onClick={()=>{play(false);jump(0)}}><RotateCcw size={16}/></button>
    </div>
    <Help label={wheel?t("구동 휠 시험과 설계 근거","Drive wheel test notes"):t("단지별 창 정렬과 하강 조건","Window alignment and descent conditions")}>
      {wheel?<>
        <p>{t("품번 459784 · 우레탄 트레드와 회주철 중심체, 무게 981 g입니다. 제조사 STEP을 확보하지 못해 공개 사양을 토대로 재구성했습니다. 재생하면 축과 베어링의 배치를 분해해 볼 수 있습니다.","Article 459784, 981 g with polyurethane tread and cast iron hub. Reconstructed from public specifications. Play to inspect the axle and bearing assembly.")}</p>
        <p>{t("건조 조건에서 한 휠의 최대 수직력은 893.52 N이었습니다. 제작 공차와 축 피로는 검토 중입니다. 200 kg은 목표 하중입니다.","Peak dry wheel force was 893.52 N. Manufacturing tolerances and axle fatigue remain under review. The 200 kg load is a design goal.")}</p>
      </>:<>
        <p>{t("두 차종 모두 기본 배치에서 창 정렬에 실패했습니다. 06은 침대 폭이 적재판을 넘고 07은 힌지에 걸립니다. 침대 하강 기록은 07에 가상 수평판을 추가한 조건입니다.","Neither vehicle aligned with the windows. The bed exceeds the width of 06 and meets a hinge on 07. The descent trial uses a virtual level platform on 07.")}</p>
        <div className={s.journeySelectors}><label>{t("단지별 창 위치","Windows by site")}
          <select value={site} onChange={e=>select(e.target.value)}>{release.sites.map(row=><option key={row.site} value={row.site}>{en?row.site:row.name}</option>)}</select></label></div>
        <div className={c.stats}>{study.map((row,i)=><span key={i}>{row.height.toFixed(2)} m · {row.reached&&row.gap!==null?
          t("수평 오차 ","Horizontal gap ")+Math.round(row.gap*1000)+" mm":t("높이 미달","Out of reach")}</span>)}</div>
        <p>{t("07의 장롱 하강은 10.48초 시험에서 최소 4륜, 41.92초 시험에서 8륜이 접지했습니다. 시간은 비교용이며 실제 운행 속도는 검증 전입니다.","07 retained at least four wheels in contact during the 10.48 s wardrobe descent, and all eight over 41.92 s. Durations are for comparison only.")}</p>
      </>}
    </Help>
  </>;
}
