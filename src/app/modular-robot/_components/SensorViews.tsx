"use client";

import {useEffect,useRef,useState} from "react";
import s from "./sensing.module.css";

export type Capture=(canvases:HTMLCanvasElement[],index:number)=>{centre:number|null}|null;
export type Scan={front:Int16Array;sides:number[];guard:Int16Array[]};
export type Return={level:number;index:number;x:number;offset:number};
export const heights=[35,85,186,440,1220,1760];
export const range=(mm:number|null|undefined)=>mm!=null&&mm>0?(mm/1000).toFixed(2)+" m":"—";

export function Cameras({capture,time,en,hidden=false}:{capture:Capture;time:number;en:boolean;hidden?:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const host=useRef<HTMLDivElement>(null);
  const [active,pick]=useState(0),[centre,measure]=useState<number|null>(),[failed,fail]=useState(false);
  const last=useRef(-Infinity);
  const labels=en?["Front","Left","Right","Rear"]:["전방","좌측","우측","후방"];
  useEffect(()=>{
    if(hidden||failed)return;
    const draw=()=>{
      const group=host.current;
      if(!group)return;
      try{
        const v=capture(Array.from(group.querySelectorAll("canvas")),active);
        last.current=performance.now();
        measure(v?.centre);
      }catch{fail(true)}
    };
    // Always flush a trailing frame when playback pauses or seeks.
    if(performance.now()-last.current>=160){draw();return}
    const timer=window.setTimeout(draw,Math.max(0,160-performance.now()+last.current));
    return ()=>clearTimeout(timer);
  },[capture,active,hidden,time,failed]);
  const missing=hidden||centre===undefined||failed;
  return <div ref={host} className={s.cameras}>
    <div className={s.title}><strong>{t("가상 카메라","Virtual cameras")}</strong>
      <span>{t("화면을 고르면 해당 방향의 깊이가 표시됩니다","Select a view to inspect depth")}</span></div>
    {missing&&<p>{failed?t("카메라를 렌더링할 수 없습니다.","Camera render unavailable."):t("이 장면에는 운반대 시점이 없습니다.","No carrier view for this scene.")}</p>}
    <div className={s.feeds} hidden={missing}>
      {labels.map((label,i)=><button aria-pressed={active===i} key={i} onClick={()=>{last.current=-Infinity;pick(i)}}>
        <canvas width="320" height="180" aria-label={label+t(" 가상 시점"," virtual view")}/><span>{label}</span></button>)}
      <figure><canvas width="320" height="180" aria-label={t("시야 깊이","Depth view")}/>
        <figcaption>{labels[active]} {t("깊이","depth")} · {range(centre)}</figcaption></figure>
    </div>
    {!missing&&<small>{t("가까울수록 밝게 보입니다. 수치는 중앙의 앞뒤 거리이며 6 m 밖은 표시하지 않습니다. 가상 영상은 주행 입력에 쓰지 않습니다.","Nearer surfaces appear brighter. Centre depth is limited to 6 m. Diagnostic views are not control inputs.")}</small>}
  </div>;
}

// Sensor-frame plot. Positive Y is left. Missing returns never form a wall.
export function Fan({scan,near,en,panorama=false,rgb,depth}:{scan:Scan|null;near?:Return|null;en:boolean;panorama?:boolean;rgb?:Uint8Array;depth?:Uint16Array}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [chosen,select]=useState(-2),ref=useRef<HTMLCanvasElement>(null);
  const level=chosen===-2?near?.level??-1:chosen;
  const data=level<0?scan?.front:scan?.guard[level];
  const label=level<0?t("전방 155 mm","Front 155 mm"):t("보조 ","Guard ")+heights[level]+" mm";
  useEffect(()=>{
    const canvas=ref.current!;
    const g=canvas.getContext("2d")!;
    const w=canvas.width,h=canvas.height;
    g.fillStyle="#f4f6f5";g.fillRect(0,0,w,h);
    if(!data)return;
    const x=w/2,y=panorama?h/2:h-65,scale=panorama?50:119;
    const a=panorama?Math.PI:level<0?76*Math.PI/180:Math.PI/2;
    const angle=(i:number)=>panorama?i*2*Math.PI/data.length:a*(2*i/(data.length-1)-1);
    const xy=(r:number,u:number)=>[x-Math.sin(u)*r*scale,y-Math.cos(u)*r*scale] as const;
    g.save();
    g.strokeStyle="#ced4d3";g.lineWidth=1.5;
    g.fillStyle="#67716f";g.font="19px sans-serif";
    for(let m=1;m<=(panorama?5:3);m++){
      g.beginPath();g.arc(x,y,m*scale,0,Math.PI*2);g.stroke();
      g.fillText(m+" m",x+9,y-m*scale-6);
    }
    for(const u of [-a,0,a]){
      g.beginPath();g.moveTo(x,y);g.lineTo(...xy(7,u));g.stroke();
    }
    if(!panorama){
      g.fillStyle="#ebe1d3";g.fillRect(x-.39*scale,y-1.05*scale,.78*scale,1.05*scale);
    }
    g.beginPath();g.moveTo(x,y);
    for(let i=0;i<data.length;i++)g.lineTo(...xy(Math.max(0,data[i])/1000,angle(i)));
    g.closePath();g.fillStyle="#487c8417";g.fill();
    for(let i=0;i<data.length;i++){
      if(data[i]<=0)continue;
      const [u,v]=xy(data[i]/1000,angle(i));
      g.fillStyle="#315e64";
      if(rgb&&rgb[3*i]>190&&rgb[3*i+1]<170&&rgb[3*i+2]<90)g.fillStyle="#ac591f";
      g.fillRect(u-2,v-2,4,4);
      if(rgb&&depth&&rgb[3*i+2]>190&&rgb[3*i]<65&&rgb[3*i+1]<150&&depth[i]){
        const [cx,cy]=xy(depth[i]/1000,angle(i));g.fillStyle="#2659bc";g.fillRect(cx-3,cy-3,6,6);
      }
    }
    if(!panorama){
      scan?.sides.forEach((mm,i)=>{
        if(mm<=0)return;
        const dir=i===0?-1:1;
        g.beginPath();g.moveTo(x+dir*.312*scale,y+20);
        g.lineTo(x+dir*(.312+mm*.001)*scale,y+20);
        g.lineWidth=4;g.strokeStyle="#5f8589";g.stroke();
      });
      if(near&&near.level===level){
        const u=x-near.offset*scale,v=y-near.x*scale;
        g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle="#a34c22";g.lineWidth=3;g.stroke();
        g.beginPath();g.arc(u,v,8,0,Math.PI*2);g.fillStyle="#a34c22";g.fill();
      }
    }
    g.fillStyle="#202628";g.beginPath();g.arc(x,y,8,0,Math.PI*2);g.fill();
    g.fillStyle="#556360";g.fillText(t("좌","L"),16,h-20);g.fillText(t("우","R"),w-39,h-20);
    g.restore();
  },[data,level,near,panorama,scan,en,rgb,depth]);
  const front=data?.[panorama?0:Math.floor(data.length/2)];
  return <div className={s.fan}>
    <div className={s.title}>
      <strong>{panorama?t("360° 거리 관측","360° scan"):t("센서 시야","Sensor coverage")}</strong>
      {!!scan?.guard.length&&<select aria-label={t("감지 높이","Scan layer")} value={chosen} onChange={e=>select(+e.target.value)}>
        <option value={-2}>{t("자동","Auto")} · {chosen===-2?label:t("감지면","Detection")}</option>
        <option value={-1}>{t("전방 155 mm","Front 155 mm")}</option>
        {heights.map((v,i)=><option key={v} value={i}>{t("보조 ","Guard ")}{v} mm</option>)}
      </select>}
    </div>
    <div className={s.plot}>
      <canvas width="740" height={panorama?600:468} ref={ref} aria-label={t("로봇 기준 거리 관측도","Robot-relative range map")}/>
      {!data&&<span>{t("수신 중단","No signal")}</span>}
    </div>
    <div className={s.distances}>
      <span>{t("좌","Left")} {range(panorama?data?.[90]:scan?.sides[0])}</span>
      <span>{t("정면","Ahead")} {range(front)}</span>
      <span>{t("우","Right")} {range(panorama?data?.[270]:scan?.sides[1])}</span>
    </div>
  </div>;
}
