"use client";

import {useEffect, useRef, useState} from "react";
import {ChevronDown, ChevronLeft, ChevronRight} from "lucide-react";
import tvMap from "../_data/localMap1225.json";
import deskMap from "../_data/localMapDesk1225.json";
import s from "./study1225.module.css";

type Tile = {
  at: number[]; heading: number; grid: string; ref: number; sweep: number;
  plan: number[]; kept: number[]; mode: string; request:number[];
};
type Maps = {
  count: number; stepMs: number; credited: number; cellMM: number; side: number;
  sensorSeries: string; frames: (Tile|null)[]; events: number[];
};

async function replay(signal:AbortSignal, series:string,desk:boolean){
  const meta=desk?deskMap:tvMap;
  if(series!==meta.series||!globalThis.crypto?.subtle)throw Error("No verified series");
  const response=await fetch("/modular-robot/journey/v1225/"+(desk?"desk/":"")+"atlas.bin",{signal});
  if(!response.ok)throw Error("Missing atlas");
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==meta.bytes)throw Error("Partial atlas");
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),
    b=>b.toString(16).padStart(2,"0")).join("");
  if(sha!==meta.sha)throw Error("Atlas revision");
  const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json() as Maps;
  if(raw.credited!==0||raw.frames.length!==meta.count||raw.count!==meta.count||raw.stepMs!==100||
    raw.sensorSeries!==series||raw.cellMM!==40||raw.side!==(desk?150:100)||raw.events.length!==meta.searches||
    raw.frames.filter(Boolean).length!==meta.mapped)throw Error("Atlas clock");
  return raw;
}

function TileView({tile,tick,label,side}:{tile:Tile;side:number;tick:number;label:string}){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const el=canvas.current;
    const c=el?.getContext("2d");
    if(!c||!el)return;
    // One cell is 40 mm. The file is a bottom-up array of four 2-bit cells per byte.
    const d=el.width;
    const b=atob(tile.grid);
    const cell=d/side, extent=side*40, halfMetres=extent/500;
    c.save();
    c.fillStyle="#e1e3e6";c.fillRect(0,0,d,d);
    for(let y=0;y<side;y++){
      let start=0,last=0;
      for(let x=0;x<=side;x++){
        const i=side*y+x;
        const k=x===side?0:(b.charCodeAt(i>>2)>>(6-2*(i%4)))&3;
        if(last===k)continue;
        if(last){
          c.fillStyle=last===1?"#ffffff":"#272a31";
          c.fillRect(start*cell,(side-1-y)*cell,(x-start)*cell,cell);
        }
        start=x;last=k;
      }
    }
    c.beginPath();c.lineWidth=1.2;c.strokeStyle="rgba(40,45,60,.13)";
    for(let i=1;i<halfMetres;i++){
      const v=i*d/halfMetres;
      c.moveTo(v,0);c.lineTo(v,d);c.moveTo(0,v);c.lineTo(d,v);
    }
    c.stroke();
    c.scale(d/extent,-d/extent);c.translate(0,-extent);
    c.lineCap="round";c.lineJoin="round";
    if(tile.plan.length>2){
      c.beginPath();
      for(let i=0;i<tile.plan.length;i+=2)c.lineTo(tile.plan[i],tile.plan[i+1]);
      c.lineWidth=58;c.strokeStyle="#ffffff";c.stroke();
      c.lineWidth=29;c.strokeStyle="#2053ad";c.stroke();
      // The chassis can translate in reverse or sideways. A single chevron
      // on the plan distinguishes its order from the body heading.
      const a=tile.plan;
      let near=0;
      const gap=(i:number)=>Math.hypot(a[i]-tile.at[0],a[i+1]-tile.at[1]);
      for(let i=2;i<a.length;i+=2)if(gap(i)<gap(near))near=i;
      for(let i=near+2;i<a.length;i+=2){
        if(gap(i)<510)continue;
        const k=Math.max(near,i-12);
        if(Math.hypot(a[i]-a[k],a[i+1]-a[k+1])<45)continue;
        c.save();c.translate(a[i],a[i+1]);c.rotate(Math.atan2(a[i+1]-a[k+1],a[i]-a[k]));
        c.beginPath();c.moveTo(-78,66);c.lineTo(16,0);c.lineTo(-78,-66);c.stroke();c.restore();
        break;
      }
    }
    for(let i=0;i<tile.kept.length;i+=2){
      c.beginPath();c.arc(tile.kept[i],tile.kept[i+1],35,0,2*Math.PI);
      c.fillStyle="#bf440a";c.fill();
      c.strokeStyle="#fff";c.lineWidth=6;c.stroke();
    }
    c.translate(tile.at[0],tile.at[1]);c.rotate(tile.heading);
    c.beginPath();c.moveTo(148,0);c.lineTo(-85,94);c.lineTo(-48,0);c.lineTo(-85,-94);
    c.closePath();c.strokeStyle="#fff";c.lineWidth=45;c.stroke();
    c.fillStyle="#131720";c.fill();
    c.restore();
    el.dataset.mapTick=String(tick);
  },[tile,tick,side]);
  return <canvas ref={canvas} width={700} height={700} aria-label={label} role="img"/>;
}

type Props={en:boolean; tick:number; name:string; go:(i:number)=>void; series:string; contour:number; desk:boolean};
export default function LocalMap1225({en,tick,name,go,series,contour,desk}:Props){
  const meta=desk?deskMap:tvMap;
  const t=(ko:string,us:string)=>en?us:ko;
  const [active,show]=useState(false);
  const [out,ready]=useState<Maps>();
  const [error,fail]=useState(false);
  const [retry,again]=useState(0);
  useEffect(()=>{
    if(!active||out)return;
    const control=new AbortController();
    replay(control.signal,series,desk).then(x=>{if(!control.signal.aborted)ready(x)})
      .catch(()=>{if(!control.signal.aborted)fail(true)});
    return ()=>control.abort();
  },[active,out,series,retry,desk]);
  if(!series||!globalThis.crypto?.subtle)return null;
  const tile=out?.frames[tick];
  const prev=out?.events.findLast(i=>i<tick),next=out?.events.find(i=>i>tick);
  const stamp=(tick/10).toFixed(1)+" s";
  const scale=desk?6:4;
  const desc=t(`로봇이 관측한 ${scale} m 정사각 격자와 추정 방향`,`Onboard grid and estimated heading in a ${scale} m square`);
  return <details className={s.onboard} data-atlas onToggle={e=>show(e.currentTarget.open)}>
    <summary><span>{t("로봇이 만든 지도와 이동 계획","Onboard map and local plan")}</span><ChevronDown size={16}/></summary>
    {active&&(!out?error?
      <p role="status">{t("지도를 열지 못했습니다. 다른 기록은 계속 볼 수 있습니다.","Map unavailable. Other records remain available.")}{" "}
        <button type="button" onClick={()=>{fail(false);again(v=>v+1)}}>{t("다시 열기","Try again")}</button></p>:
      <p role="status">{t("관측으로 재구성한 지도를 여는 중입니다.","Loading maps reconstructed from sensor inputs…")}</p>:
      <div data-map-frame={tick} className={s.mapDeck}>
        {tile?<TileView side={out.side} tick={tick} tile={tile} label={desc+" · "+stamp}/>:
          <div className={s.mapMissing}><span>{t("이 시점에는 이동 지도를 갱신하지 않았습니다.","No navigation map estimate at this time.")}</span>
            <button type="button" onClick={()=>go(contour)}>{t("회피 장면 보기","View detour")}</button>
          </div>}
        <div>
          <h4>{name} · {stamp}</h4>
          <p>{t("검은 화살표는 기체의 앞쪽, 파란 선은 이동 계획입니다. 기체는 뒤나 옆으로도 움직일 수 있습니다. 격자 간격은 0.5 m입니다.",
            "The black arrow points to the front of the carrier. The blue line is its plan. It can move backward or sideways. Grid spacing is 0.5 m.")}</p>
          <div className={s.mapKey}>
            {(en?["Unknown","Observed clear","Occupied","Plan","Remembered outline"]:["미확인","빈 공간","점유","이동 계획","기억한 윤곽"]).map((v,i)=>
              <span key={i}><i aria-hidden />{v}</span>)}
          </div>
          <dl className={s.measures}>
            {[[t("전진","Forward"),t("후진","Reverse")],[t("좌측","Left"),t("우측","Right")]].map(([positive,negative],i)=>{
              const u=tile?.request[i];
              return <div key={i}><dt>{u?u>0?positive:negative:positive+" / "+negative} {t("명령","request")}</dt><dd>{u==null?"—":Math.abs(u).toFixed(1)+" mm/s"}</dd></div>;
            })}
            <div><dt>{t("구간 내 누적 탐색","Plan searches on this leg")}</dt><dd>{tile?.ref??"—"}</dd></div>
            <div><dt>{t("지도 반영 횟수","Updates to this map")}</dt><dd>{tile?.sweep??"—"}</dd></div>
          </dl>
          <div className={s.mapButtons}>
            <button type="button" data-map-prev disabled={prev==null} onClick={()=>prev!=null&&go(prev)}><ChevronLeft size={15}/>{t("이전 계획","Previous plan")}</button>
            <button type="button" data-map-next disabled={next==null} onClick={()=>next!=null&&go(next)}>{t("다음 계획","Next plan")}<ChevronRight size={15}/></button>
          </div>
          <div className={s.seek}>
            <input type="range" min={0} max={meta.count-1} value={tick} onChange={e=>go(+e.target.value)}
              aria-label={t("지도 관측 시각","Map observation time")} aria-valuetext={stamp}/>
          </div>
          <p className={s.legends}>{t(
            "주행 6구간의 센서 기록으로 판단을 다시 계산해 원래 명령과 대조했습니다. 화면은 기체 주변 "+scale+" m 정사각형입니다. 파란 선은 당시 계획이며 실제로 지난 궤적과 다를 수 있습니다.",
            "We replayed the sensor inputs and checked the decisions against the original commands. Each "+scale+" m square shows a local map on one of six navigation legs. The blue plan can differ from the path traveled."
          )}</p>
        </div>
      </div>)}
  </details>;
}
