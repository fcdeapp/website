"use client";

import {createElement, useEffect, useRef, useState} from "react";
import {Pause, Play, RotateCcw} from "lucide-react";
import bench from "../../../../public/modular-robot/journey/bench-summary.json";
import sites from "../../../../public/modular-robot/apartments/index.json";
import s from "../robot.module.css";
import Apartment3D from "./Apartment3D";

type Item = {id:number; name:string; sku:string; category:string; mesh_size_m:[number,number,number]; mass_kg:number|null};
type Trial = {yaw_deg:number; samples:number; first_block:{segment:number;geom:string;position_m:number[]}|null};
type SiteResult = {trials: Record<number, Trial[]>[]};
type Mode = "journey" | "origin" | "destination";
const base = "/modular-robot/journey/";
const stops = [0, 6, 12, 18];

async function read<T>(file:string, signal:AbortSignal):Promise<T> {
  const response = await fetch(base + file, {signal});
  if (!response.ok) throw new Error("Journey data unavailable");
  return response.json();
}

export default function Journey({lang}:{lang:"ko"|"en"}) {
  const en = lang === "en";
  const t = (ko:string, english:string) => en ? english : ko;
  const [benchOpen,setBenchOpen] = useState(false);
  const [benchTime,setBenchTime] = useState(0);
  const [items,setItems] = useState<Item[]>([]);
  const [item,setItem] = useState<Item>();
  const [origin,setOrigin] = useState("eunma");
  const [destination,setDestination] = useState("onebailey");
  const [door,setDoor] = useState(0);
  const [direction,setDirection] = useState(0);
  const [mode,setMode] = useState<Mode>("journey");
  const [elapsed,setElapsed] = useState(0);
  const [playing,setPlaying] = useState(false);
  const [ready,setReady] = useState(false);
  const [error,setError] = useState(false);
  const [resultError,setResultError] = useState(false);
  const [retry,setRetry] = useState(0);
  const [records,setRecords] = useState<[SiteResult,SiteResult]>();
  const host = useRef<HTMLDivElement>(null);
  const journey = mode === "journey";
  const duration = journey ? 18 : 6;
  const phase = Math.min(2, Math.floor(elapsed / 6));
  const stage = journey ? phase : mode === "origin" ? 3 : 4;
  const time = journey ? (elapsed-stops[phase])/6 : elapsed/6;
  const name = (id:string) => en ? id.replaceAll("_"," ") : sites.sites.find(site=>site.id===id)?.name ?? id;
  const labels = [t("출발지 인양","Pickup"),t("차량 이동","Road transport"),t("도착지 배치","Placement")];

  useEffect(() => {
    const controller = new AbortController();
    read<Item[]>("catalog.json",controller.signal).then(setItems).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  },[retry]);

  useEffect(() => {
    if (!item) return;
    const controller = new AbortController();
    Promise.all([read<SiteResult>(origin+".json",controller.signal),read<SiteResult>(destination+".json",controller.signal)])
      .then(setRecords).catch(() => {
        if (!controller.signal.aborted) setResultError(true);
      });
    return () => controller.abort();
  },[item,origin,destination,retry]);

  useEffect(() => {
    const el = host.current;
    const loaded = () => setReady(true);
    const failed = () => {setPlaying(false);setError(true);};
    el?.addEventListener("journey-ready",loaded);
    el?.addEventListener("journey-error",failed);
    let script = document.querySelector<HTMLScriptElement>("script[data-journey-viewer]");
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.src = "/modular-robot/journey-viewer.js";
      script.dataset.journeyViewer = "true";
      document.body.append(script);
    }
    script.addEventListener("error",failed);
    return () => {
      el?.removeEventListener("journey-ready",loaded);
      el?.removeEventListener("journey-error",failed);
      script?.removeEventListener("error",failed);
    };
  },[retry]);

  useEffect(() => {
    if (!ready || !playing) return;
    let frame:number;
    let prev:number|undefined;
    let last = elapsed;
    const tick = (now:number) => {
      if (prev !== undefined) last = Math.min(duration,last+Math.min(.05,(now-prev)/1000));
      prev = now;
      setElapsed(last);
      if (last < duration) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Elapsed is the starting position captured on play, not a clock dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ready,playing,duration]);

  function reset(autoplay = false) {
    setElapsed(0);
    setPlaying(autoplay && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  const selectedTrial = records?.[mode === "destination" ? 1 : 0].trials[door][item?.id ?? 0]?.[direction];
  const dimension = item ? item.mesh_size_m.map(value=>Math.round(value*1000)).join(" × ") : "";
  const fade = journey ? Math.min(1,time*9,(1-time)*9 + (phase===2 ? 1 : 0)) : 1;
  return <section id="moving-journey" className={s.section}>
    <div className={s.sectionHeading}>
      <h2>{t("가구 운반 시나리오","Furniture transport")}</h2>
      <p>v1.2.0 · {t("아파트 9곳 · 가구 100종","9 sites · 100 items")}</p>
    </div>
    <div className={s.journeySelectors}>
      {([["출발지","Origin",origin,setOrigin],["도착지","Destination",destination,setDestination]] as const).map(([ko,enLabel,value,set]) =>
        <label key={ko}>{t(ko,enLabel)}
          <select value={value} onChange={e=>{set(e.target.value);setRecords(undefined);setReady(false);reset();}}>
            {sites.sites.map(site=><option key={site.id} value={site.id}>{name(site.id)}</option>)}
          </select>
        </label>)}
    </div>
    <div className={s.journeyShelf} aria-label={t("가구 선택","Choose furniture")}>
      {items.map(entry=><button key={entry.id} aria-pressed={entry.id===item?.id} onClick={()=>{
        if (entry.id!==item?.id) setReady(false);
        setItem(entry);setMode("journey");reset(true);
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={base+`furniture-${entry.id}.webp`} alt="" width="180" height="180" loading="lazy" />
        <span>{entry.name}</span>
        <small>{entry.category}</small>
      </button>)}
    </div>
    <div className={s.filter} aria-label={t("보기 선택","Choose view")}>
      {(["journey","origin","destination"] as const).map((value,i)=>
        <button key={value} aria-pressed={mode===value} onClick={()=>{setMode(value);reset();}}>
          {[t("운반 연출","Transport animation"),t("출발지 경로 검사","Origin route test"),t("도착지 경로 검사","Destination route test")][i]}
        </button>)}
    </div>
    <div className={s.journeySelectors}>
      <label>{t("문 배치","Door position")}
        <select value={door} onChange={e=>{setDoor(Number(e.target.value));setReady(false);reset();}}>
          <option value="0">{t("원본 배치","As shipped")}</option>
          <option value="1">{t("90° 열림","Open 90°")}</option>
          <option value="2">{t("0° 닫힘","Closed 0°")}</option>
        </select>
      </label>
      {!journey&&<label>{t("가구 방향","Furniture orientation")}
        <select value={direction} onChange={e=>{setDirection(Number(e.target.value));reset();}}>
          <option value="0">{t("기준 방향","Original orientation")}</option>
          <option value="1">{t("직각 방향","+90° orientation")}</option>
        </select>
      </label>}
    </div>
    <div ref={host} className={s.journeyStage}>
      {item&&!error&&createElement("journey-viewer", {
        key:`${item.id}-${origin}-${destination}-${door}-${retry}`,
        "data-item":item.id,"data-origin":origin,"data-destination":destination,"data-door":door,
        "data-stage":stage,"data-time":time,"data-trial":journey?undefined:direction,
        "data-width":item.mesh_size_m[0],"data-depth":item.mesh_size_m[1],"data-height":item.mesh_size_m[2],
        style:{opacity:playing&&journey?fade:1},
        "aria-hidden":true,
      })}
      {!ready&&!error&&<p role="status">{item?t("3D 장면을 불러오는 중","Loading 3D scene"):t("가구를 선택하면 3D 운반을 볼 수 있습니다.","Choose furniture to view the 3D journey.")}</p>}
      {(error||resultError)&&<p role="alert">{t("자료를 불러오지 못했습니다.","Unable to load the data.")} <button onClick={()=>{setReady(false);setError(false);setResultError(false);setRetry(n=>n+1);}}>{t("다시 시도","Retry")}</button></p>}
      {ready&&!error&&<div className={s.journeyStageLabel}>{journey?labels[phase]:name(mode==="origin"?origin:destination)}</div>}
    </div>
    <div className={s.replayControls}>
      <button disabled={!ready} aria-label={playing?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{if(elapsed===duration)setElapsed(0);setPlaying(!playing);}}>{playing?<Pause size={18}/>:<Play size={18}/>}</button>
      <input type="range" min="0" max={duration} step=".05" value={elapsed} disabled={!ready} onChange={e=>{setPlaying(false);setElapsed(Number(e.target.value));}} aria-label={t("재생 위치","Playback position")} />
      <button disabled={!ready} aria-label={t("처음으로","Reset")} onClick={()=>reset()}><RotateCcw size={16}/></button>
    </div>
    <p className={s.latestNote}>{journey
      ?t("인양부터 배치까지 운반 과정을 보여주는 3D 연출입니다. 차량 경로는 개략도입니다.","This animation illustrates the moving process. The vehicle route is schematic.")
      :selectedTrial?.first_block
        ?t(`기록된 첫 충돌 · ${selectedTrial.first_block.segment+1}구간 · ${selectedTrial.first_block.geom}`,`First recorded collision · leg ${selectedTrial.first_block.segment+1} · ${selectedTrial.first_block.geom}`)
        :t("가구 외곽의 수평 경로를 검사합니다.","The test checks a horizontal sweep of the furniture envelope.")}</p>
    {item&&<div className={s.journeyResults}>
      <div><h3>{item.name}</h3><p>{dimension} mm{item.mass_kg!=null?` · ${item.mass_kg} kg`:""}</p></div>
      {records&&[origin,destination].map((id,i)=>{
        const trials=records[i].trials[door][item.id];
        return <div key={i}><h3>{i===0?t("출발지","Origin"):t("도착지","Destination")} · {name(id)}</h3>
          {trials?.map(trial=><p key={trial.yaw_deg}>{trial.yaw_deg}° · {trial.first_block?t(`충돌 · ${trial.first_block.segment+1}구간`,`Collision · leg ${trial.first_block.segment+1}`):t("지정 경로 통과","Preset route clear")}</p>)}
        </div>;
      })}
    </div>}
    <details className={s.journeyBench} onToggle={e=>setBenchOpen(e.currentTarget.open)}>
      <summary>{t("독립 모듈 인양 시험","Independent-module lift trial")}</summary>
      <p>{t("독립 모듈 4대가 35 mm 받침을 사용해 52.54 kg 소파를 인양하고 평지에서 운반했습니다. 단지별 경로 검사는 위에서 확인할 수 있습니다.","Four independent modules lifted and moved a 52.54 kg sofa on level ground using 35 mm risers. Site route tests are shown above.")}</p>
      {benchOpen&&<>
        <div className={s.tableScroll}>
          <table className={s.latestTable}>
            <caption>{t("독립 모듈 · 평지 시험","Independent modules · Level-ground trials")}</caption>
            <thead><tr><th>{t("하중","Load")}</th><th>{t("전진 거리","Travel")}</th><th>{t("판정","Result")}</th></tr></thead>
            <tbody>{bench.nominal.map(row=><tr key={row.mass_kg}>
              <td>{row.mass_kg} kg</td><td>{Math.max(0,row.travel_m).toFixed(3)} m</td>
              <td>{row.status==="PASS"?t("통과","Pass"):row.lift_off?t("거리 미달","Distance shortfall"):t("인양 실패","Lift failed")}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <Apartment3D site="" furniture="" src={base+"sofa-bench.json"} zoom={1.8} time={benchTime} en={en} />
        <label className={s.journeyBenchScrubber}>{t("인양 시험 시점","Trial time")} · {benchTime.toFixed(1)} s
          <input type="range" min="0" max={bench.duration} step=".1" value={benchTime} onChange={e=>setBenchTime(Number(e.target.value))} />
        </label>
        <video controls playsInline preload="none" src={base+"sofa-35mm.mp4"} />
      </>}
    </details>
  </section>;
}
