"use client";

import {sceneModule} from "./sceneModule";
import {CargoNotes,FurniturePicker,getProduct,minimumTruck,canLoad,ShipmentPlayer,MoveRecovery,type Product} from "./Shipment";
import {LoadPicker,RecordNotes,RecordPlayer} from "./Move1230";
import {latest,runOf} from "../_data/moveSeries";
import {defaultChoice,type Choice} from "../_data/furniture";
import {historicalRecords} from "./HistoricalReview";

import {createElement, Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode} from "react";
import {createPortal} from "react-dom";
import {useReducedMotion} from "framer-motion";
import {englishNames,koreanNames} from "./Truck122";
import {profile,approach} from "../_data/study127";
import {type Capture} from "./SensorViews";
import FullMoveAutonomy,{type SenseReading} from "./FullMoveAutonomy";
import {driveStatus,type Drive} from "./DriveReport";
import {fasteningPhase} from "./Study1215";
import {chapterAt,evidenceOf,isLiftChapter,unverifiedJoints,type Evidence} from "./fullMoveTimeline";
import {roadMarker,routeFrame} from "./roadMarker";
import {createSeoulLaunch,LAUNCH_SOURCE} from "./seoulLaunch";
import Image from "next/image";
import {ArrowLeftRight, Check, ChevronUp, Maximize2, Minus, PanelRightOpen, Pause, Play, Plus, RotateCcw, Truck, X} from "lucide-react";
import compact from "../../../../public/modular-robot/journey/v125/compact/replay.json";
import data from "../_data/current";
import ladderStudy from "../_data/v125.json";
import {entrances,names} from "../_data/siteNames";
import s from "../robot.module.css";
import m from "./move.module.css";

type Point = [number,number];
type Route = {points:Point[];m:number;gaps:[number,number];heightLimit:number|null;heightCoverage:number;heights:number[]};
type Seoul = {points:Record<string,Point>;routes:Record<string,Route>};
type Chapter = {action:string;time:number};
type Rigging = {stage:"connect"|"release"|null;phase:string|null;row:Record<string,number>;source:string};
type Lift = {car:[number,number,number];door:[number,number];cradleFits:boolean;grade:string;cradle:{length:number;width:number;height:number}};
type ArrivalRoute = {kind:"stored"|"grid";length:number;clearance:number|null;item:number|null;blocked:boolean;helperReached:boolean};
type Plan = {archivedGap?:(clock:number)=>boolean;capture:Capture;sense?:(clock:number)=>SenseReading;rigging:(clock:number)=>Rigging;duration:number;source:Chapter[];drive:Drive;chapters:Chapter[];entryBlocked:boolean;contours:number[];lift?:Lift|null;route?:ArrivalRoute|null};
type Vehicles = {truck:number;ladder:string};
type Pair = {from:string;to:string};
const text=(en:boolean)=>(ko:string,english:string)=>en?english:ko;
const label=(id:string,en:boolean,short=false)=>names[id]?.[(en?1:0)+(short?2:0)];
const km=(route:Route)=>(route.m/1000).toFixed(1)+" km";
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(v:number)=>v*v*(3-2*v);
const timeLabel=(v:number)=>Math.floor(v/60)+":"+String(Math.floor(v%60)).padStart(2,"0");

function Line({route,a,b,progress}:{route:Route;a:Point;b:Point;progress?:number}) {
  const ref=useRef<SVGPathElement>(null);
  const marker=useRef<HTMLSpanElement>(null);
  const d=useMemo(()=>"M"+route.points.join(" "),[route]);
  const vehicle=useRef<SVGGElement>(null);
  const sample=useMemo(()=>roadMarker(route.points),[route]);
  const moving=progress!==undefined;
  useEffect(()=>{
    const draw=(fraction:number)=>{
      const {x,y,hi,angle}=sample(fraction);
      vehicle.current?.setAttribute("transform","rotate("+angle+" 12 12)");
      if (marker.current) {
        marker.current.style.left=x/14+"%";
        marker.current.style.top=y/7+"%";
      }
      ref.current?.setAttribute("d",fraction===1?d:"M"+route.points.slice(0,hi).join(" ")+" "+x+","+y);
    };
    // Player time (including manual seeking) is independent of page motion.
    if (progress!==undefined) {
      draw(progress);
      return;
    }
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
    const map=ref.current?.ownerSVGElement;
    if (!map || reduce.matches || !("IntersectionObserver" in window) || map.getBoundingClientRect().top<=0) {
      draw(1);
      return;
    }
    let start=0,frame=0,furthest=window.scrollY;
    const stop=()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change",finish);
      window.removeEventListener("scroll",onScroll);
    };
    const finish=()=>{stop();draw(1)};
    const onScroll=()=>{
      furthest=Math.max(furthest,window.scrollY);
      if (window.scrollY<furthest-8 && (frame || map.getBoundingClientRect().top<innerHeight)) finish();
    };
    const tick=(now:number)=>{
      const f=clamp((now-start)/1600);
      if(f===1){finish();return}
      draw(ease(f));
      frame=requestAnimationFrame(tick);
    };
    // A partial line has no meaning on return. Keep the entire route visible
    // when scrolling back or following a deep link past the planner.
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.boundingClientRect.top<=0){finish();return}
      if(!entry.isIntersecting||entry.intersectionRatio<.35)return;
      observer.disconnect();
      start=performance.now();
      frame=requestAnimationFrame(tick);
    },{threshold:[0,.35]});
    draw(0);
    observer.observe(map);
    window.addEventListener("scroll",onScroll,{passive:true});
    reduce.addEventListener("change",finish);
    return stop;
  },[d,progress,route,sample]);
  return <><svg className={m.line} viewBox="0 0 1400 700" aria-hidden="true">
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke="#fff" strokeWidth="8" vectorEffect="non-scaling-stroke"/>
      <path d={d} stroke="#97b0bb" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
      <path d={"M"+a+"L"+route.points[0]+"M"+route.points[route.points.length-1]+"L"+b}
        stroke="#444" strokeWidth="2" strokeDasharray="2 4" vectorEffect="non-scaling-stroke"/>
      <path ref={ref} stroke="#285971"
        strokeWidth="3.5" vectorEffect="non-scaling-stroke"/>
    </g>
  </svg>
    <span className={m.marker} ref={marker} aria-hidden="true">
      {moving&&<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        {/* Top view. The cab and arrow face +x in unrotated map space. */}
        <g ref={vehicle}>
          <rect x="1" y="6.5" width="11" height="11" rx="1.5"/>
          <path fillRule="evenodd" d="M13.5 7H17L19 9V15L17 17H13.5Z M15.5 9H16.5L17.5 10V14L16.5 15H15.5Z"/>
          <path d="m20.5 9 2.5 3-2.5 3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
        </g>
      </svg>}
    </span>
  </>;
}

function MapCredits({className}:{className:string}) {
  return <div className={className}><a href="https://openfreemap.org/quick_start/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="/modular-robot/journey/v126/attribution.txt">Mapzen · USGS</a></div>;
}

function MapView({map,from,to,en,pick,progress,attribution=true}:{map:Seoul;en:boolean;pick?:(id:string)=>void;progress?:number;attribution?:boolean}&Pair) {
  const t=text(en),route=map.routes[from+"__"+to];
  const viewport=useRef<HTMLDivElement>(null);
  const [ratio,setRatio]=useState(.5);
  const road=!pick;
  useEffect(()=>{
    const node=viewport.current;
    if(!node||!road)return;
    const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
      if(width&&height)setRatio(height/width);
    });
    observer.observe(node);
    return ()=>observer.disconnect();
  },[road]);
  const zoom=useMemo(()=>{
    if(!route||!road)return {};
    const {scale,shiftX,shiftY}=routeFrame([map.points[from],...route.points,map.points[to]],ratio);
    return {"--inverse":1/scale,transform:`translate(${shiftX/14}%,${shiftY/7}%) scale(${scale})`};
  },[road,ratio,route,map.points,from,to]);
  return <div ref={viewport} className={m.map} data-road={road} role="group" aria-label={t("서울 이사 경로","Moving route in Seoul")}>
    <div className={m.tiles} style={zoom} data-move-map-tiles>
      {road&&<div className={m.relief} aria-hidden="true"/>}
      {route&&<Line key={from+to} route={route} a={map.points[from]} b={map.points[to]} progress={progress}/>}
      {Object.entries(map.points).map(([id,[x,y]])=>{
        const side=id===from?"from":id===to?"to":"";
        const style={left:x/14+"%",top:y/7+"%"};
        if(!pick) return side?<i key={id} className={m.endpoint} data-side={side} style={style}/>:null;
        return <button type="button" key={id} className={m.pin} style={style} data-site={id} data-side={side}
          aria-pressed={!!side} aria-label={label(id,en)} onClick={()=>pick(id)}>
          <span><b>{label(id,en)}</b><small>{label(id,en,true)}</small></span>
        </button>;
      })}
    </div>
    {attribution&&<MapCredits className={m.credits}/>}
  </div>;
}

const actions:Record<string,string[]> = {
  rigConnect:["연결 바 체결","Connect tie bar"],rigLeft:["왼쪽 웨빙 체결","Fasten left webbing"],
  rigRight:["오른쪽 웨빙 체결","Fasten right webbing"],
  pickupApproach:["로봇 진입·장착","Robot approach & dock"],
  helperRigging:["체결 확인 · H1 물러남","Fastening checked · H1 steps back"],
  floorLift:["가구 들어올리기","Initial floor lift"],
  bedroom:["침실 반출","Bedroom exit"],handoff:["장비 인계","Handoff"],align:["위치 정렬","Aligning"],
  level:["수평 복원","Levelling"],sill:["창턱 인계 미검증","Sill transfer gap"],window:["창 인계 미검증","Window gap"],
  ladder:["빈 사다리차 동작","Unloaded ladder"],stand:["침대 세우기","Tilting upright"],turn:["방향 전환","Turning"],
  load:["상차 미검증","Missing loading step"],secure:["후문 닫기","Closing the truck"],road:["서울 도로 이동","In transit"],
  originTerrain:["출발지 지형","Origin terrain"],destinationTerrain:["도착지 지형","Destination terrain"],
  sideLift:["창과 지상 사이","Missing transfer"],lower:["지상 연결 미검증","No proven connection"],
  separate:["별도 인계","Separate handoff"],
  dispatch:["출차 준비","Departure"],departure:["단지 출차","Leaving the complex"],approach:["도착 단지 진입","Entering the complex"],arrive:["하역 위치 인계","Transfer to unloading area"],
  open:["후문 열기","Opening the truck"],unload:["하차 미검증","Unloading gap"],platform:["지상 인계 미검증","Ground gap"],
  walkway:["하차 후 이동","From the truck"],entrance:["공동현관 통과","Building entrance"],
  lobbyTurn:["통로 회전","Turning in the passage"],entryGap:["공동현관 앞 정지","Closed entry"],levelGap:["단차 앞 정지","Stop at level change"],
  lobby:["승강기 홀","Lift lobby"],waitLift:["탑승 대기","Waiting for the lift"],
  board:["승강기 탑승","Boarding"],doors:["승강기 문","Lift doors"],elevator:["승강기 상승","Lift ascent"],
  exit:["승강기 하차","Leaving the lift"],corridor:["복도 이동","Hallway"],receive:["침실 인계","Handoff"],
  guideWalk:["H1이 승강기 홀로 먼저 이동","H1 goes ahead to the lift"],guideHall:["H1이 도착 층으로 먼저 이동","H1 goes ahead on the arrival floor"],
  elevatorReturn:["빈 승강기 복귀","Empty car returns"],floorTransfer:["도착 층 별도 인계","Separate transfer to the arrival floor"],
  corridorStop:["복도 간섭 앞 정지","Stop before the corridor obstruction"],corridorHandoff:["복도 별도 인계","Separate corridor handoff"],
  arrival:["침실 반입","Bedroom entry"],roomAlign:["실내 위치 정렬","Positioning in the room"],roomTurn:["침대 방향 맞춤","Turning the bed"],
  roomLevel:["침대 수평 복원","Levelling the bed"],roomSettle:["침대 내려놓기","Setting down the bed"],
  helperUnrig:["안착 후 웨빙 풀기","Releasing the webbing"],
  roomRelease:["배치 완료","Placed"],end:["배치 예시 완료","Placement example complete"],
};
const stops=["pickupApproach","rigConnect","rigLeft","rigRight","floorLift","bedroom","window","ladder","load","separate","departure","originTerrain","road","destinationTerrain","approach","unload","walkway","levelGap","entryGap","entrance","lobby","board","elevator","guideHall","corridor","arrival","roomSettle","helperUnrig"];
// Where a stretch of the move comes from, in the words shown on the stage.
const sources:Record<Evidence,[string,string]>={
  fastening:["v1.2.18 체결 기록 · 이 침대에 맞춘 배치","v1.2.18 fastening record · fitted to this bed"],
  trial:["침실 반출 시험 기록","Bedroom pickup trial"],illustration:["이동 예시","Illustrated transfer"],map:["경로 자료","Route data"],
};
const site=(id:string)=>data.sites.find(row=>row.site===id)!;

const renderPath="/modular-robot/journey/v125/renders/";

export function RenderPreview({en,id,thumbnail=false,pause,seek}:{
  en:boolean;id:string;thumbnail?:boolean;pause?:()=>void;seek?:()=>void;
}) {
  const t=text(en);
  const dialog=useRef<HTMLDialogElement>(null);
  const [opened,setOpened]=useState(false);
  const name=label(id,en);
  const photo=<Image unoptimized src={renderPath+id+".webp"} width={1320} height={742}
    alt={name+t(" 침실에서 들소가 침대를 기울이는 모습"," bedroom with the robot tilting the bed")}/>;
  const title=name+t(" 침실 렌더"," bedroom render");
  return <>
    <button type="button" className={thumbnail?m.thumb:m.previewButton} aria-haspopup="dialog"
      aria-label={title+t(" 크게 보기"," preview")} onClick={()=>{
        pause?.();setOpened(true);dialog.current?.showModal();
      }}>
      {thumbnail?photo:t("Blender 렌더 보기","View Blender render")}<Maximize2 size={16}/>
    </button>
    <dialog ref={dialog} className={m.lightbox} aria-label={title} onClose={()=>setOpened(false)}>
      <div><strong>{title}</strong>
        <button type="button" aria-label={t("닫기","Close")} onClick={()=>dialog.current?.close()}><X size={21}/></button>
      </div>
      {opened&&photo}
      <div><span>Blender Cycles · 27.81 s · 50.82°</span>
        {seek&&<button type="button" onClick={()=>{dialog.current?.close();seek();}}>
          {t("같은 자세로 3D 보기","Match pose in 3D")}
        </button>}
      </div>
    </dialog>
  </>;
}

export function BedroomRenders({en,from,to}:{en:boolean}&Pair) {
  const t=text(en);
  const [video,showVideo]=useState(false);
  return <div className={m.move+" "+m.renders}>
    <div className={m.heading}>
      <h3>{t("이전 시험 · 침대 기립","Earlier trial · Raising the bed")}</h3>
      <span>Blender Cycles · 27.81 s · 50.82°</span>
    </div>
    <div className={m.pair}>
      {[from,to].map((id,i)=>{
        const name=label(id,en);
        const movie=id==="onebailey";
        return <figure key={id}>
          <div className={m.frame}>
            {movie&&video?
              <video src={renderPath+id+".mp4"} controls autoPlay muted playsInline
                aria-label={name+t(" 침대 인양·기립 영상, 5배속"," bed lift and tilt, 5× speed")}/>:
              <RenderPreview {...{en,id}} thumbnail/>}
            {movie&&!video&&<button className={m.movie} type="button" onClick={()=>showVideo(true)}>
              <Play size={14} fill="currentColor"/>{t("인양·기립 재생","Play lift and tilt")} · 5×
            </button>}
          </div>
          <figcaption data-side={i?"to":"from"}>
            <span>{i?t("도착지","To"):t("출발지","From")}</span>{name}
            {movie&&video&&<button type="button" onClick={()=>showVideo(false)}>{t("정지 이미지 보기","Show still")}</button>}
          </figcaption>
        </figure>;
      })}
    </div>
    <p>{t("단지별 모델의 마감표에 맞춰 같은 시점의 침실을 렌더링했습니다. 표면 무늬와 광택은 시각화를 위한 표현이며 실제 세대의 시공 제품과 다를 수 있습니다.","The renders use each model’s finish schedule at the same instant in the trial. Grain and gloss are illustrative and may differ from installed products.")}</p>
  </div>;
}

function VehiclePicker({en,vehicles,change,inspect,product,recorded}:{recorded:boolean;product?:Product;inspect:(id:number)=>void;en:boolean;vehicles:Vehicles;change:(value:Vehicles)=>void}) {
  const t=text(en);
  const [open,setOpen]=useState(false);
  const island=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const title=t("차량 선택","Choose vehicles");
  const {truck,ladder}=vehicles;
  useEffect(()=>{
    if(!open)return;
    const outside=(e:Event)=>{if(!island.current?.contains(e.target as Node))setOpen(false)};
    const escape=(e:KeyboardEvent)=>{
      if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}
    };
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open]);
  return <div className={m.vehicles} data-open={open} ref={island}>
    <button type="button" ref={trigger} aria-label={title} title={title} aria-expanded={open}
      aria-controls="move-vehicles" onClick={()=>setOpen(!open)}>
      {open?<X size={19}/>:<Truck size={21} strokeWidth={1.65}/>}
    </button>
    <div role="group" id="move-vehicles" aria-label={title} inert={!open}>
      {!recorded&&<fieldset><legend>{t("사다리차","Ladder truck")}</legend>
        {["06","07"].map((id,i)=><button type="button" key={id} aria-pressed={id===ladder}
          onClick={()=>change({...vehicles,ladder:id})}>{i?"PE-450":"HR250N-P25P0"}</button>)}
      </fieldset>}
      <fieldset><legend>{t("이삿짐 트럭","Moving truck")}</legend>
        {recorded?<button type="button" aria-pressed>{t("1톤 파워게이트","1-ton power gate")}</button>:data.fleet.map(({id},i)=><button type="button" key={id} aria-pressed={i===truck} disabled={!canLoad(product,i)}
          onClick={()=>change({...vehicles,truck:i})}>{(en?englishNames:koreanNames)[i]}</button>)}
      </fieldset>
      <fieldset><legend>{t("최신 차량 형상","Current models")}</legend>
        <button type="button" onClick={()=>inspect(truck+1)}>{t("트럭 3D","Truck 3D")}</button>
        <button type="button" onClick={()=>inspect(+ladder)}>{t("사다리차 3D","Ladder 3D")}</button>
      </fieldset>
      <p aria-live="polite">
        {recorded?t("시험은 1톤 파워게이트 트럭 한 종류로 했습니다. 사다리차는 쓰지 않습니다.","All tests use one 1-ton truck with a power gate. No ladder truck is used."):product?t("높이 여유가 부족하거나 순정 리프트가 다리와 겹치는 차량은 제외합니다. 창과 지상 사이의 인계는 검증 전입니다.","Insufficient headroom or an obstructing factory lift excludes the vehicle. Window transfer remains unverified."):t("이전 시험입니다. 트럭 상하차는 별도 R2 화면에서 확인하세요.","Earlier trial. Use R2 for self-loading and unloading.")}
      </p>
    </div>
  </div>;
}

function MoveControls({en,open,change,children}:{en:boolean;open:boolean;change:(open:boolean)=>void;children:ReactNode}) {
  const t=text(en),id=useId();
  const trigger=useRef<HTMLButtonElement>(null);
  const closeButton=useRef<HTMLButtonElement>(null);
  const pane=useRef<HTMLElement>(null);
  const [portal,setPortal]=useState<HTMLElement|null>(null);
  useEffect(()=>{setPortal(trigger.current?.closest<HTMLElement>("."+s.site)??document.body);},[]);
  function close(restore=true) {
    change(false);
    if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  useEffect(()=>{
    if(!open||!portal)return;
    const frame=requestAnimationFrame(()=>closeButton.current?.focus({preventScroll:true}));
    return ()=>cancelAnimationFrame(frame);
  },[open,portal]);
  return <>
    <div className={m.controlRail}>
      <button ref={trigger} type="button" className={m.controlTrigger} data-move-control-trigger
        aria-expanded={open} aria-controls={id}
        onClick={()=>open?close():change(true)}>
        <PanelRightOpen size={16} strokeWidth={1.65} aria-hidden="true"/>{t("제어","Controls")}
      </button>
    </div>
    {portal&&createPortal(<>
      <div className={m.controlShade} data-open={open} aria-hidden="true" onClick={()=>close()}/>
      <aside ref={pane} id={id} role="dialog" aria-labelledby={id+"-title"} aria-hidden={!open} inert={!open}
        data-open={open} data-move-control-drawer className={m.move+" "+m.controlDrawer}
        onKeyDown={event=>{
          if(event.defaultPrevented)return;
          if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
          if(event.key!=="Tab"||!window.matchMedia("(max-width: 720px)").matches)return;
          const visible=Array.from(pane.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], summary, input:not(:disabled), select:not(:disabled), [tabindex='0']")??[])
            .filter(node=>node.tabIndex>=0&&node.getClientRects().length>0&&!node.closest("[hidden],[inert]"));
          const first=visible.at(0),last=visible.at(-1);
          if(event.shiftKey&&document.activeElement===first&&last){event.preventDefault();last.focus();}
          else if(!event.shiftKey&&document.activeElement===last&&first){event.preventDefault();first.focus();}
        }}
        onClickCapture={event=>{
          const link=(event.target as Element).closest?.("a[href]");
          if(link?.getAttribute("href")?.match(/^(#|\/modular-robot\/research)/))close(false);
        }}>
        <div className={m.controlHead}>
          <h3 id={id+"-title"}>{t("제어","Controls")}</h3>
          <button ref={closeButton} type="button" className={m.controlClose} data-move-control-close
            aria-label={t("제어 닫기","Close controls")} onClick={()=>close()}>
            <X size={18} strokeWidth={1.7} aria-hidden="true"/>
          </button>
        </div>
        <div className={m.controlBody}>{children}</div>
      </aside>
    </>,portal)}
  </>;
}

const speeds=[.5,1,2,4] as const;
function PlaybackSpeed({en,value,change}:{en:boolean;value:number;change:(value:number)=>void}) {
  const t=text(en),id=useId();
  const menuName=t("재생 속도","Playback speed");
  const host=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
  const items=useRef<Array<HTMLButtonElement|null>>([]);
  const [open,setOpen]=useState(false);
  const [focused,setFocused]=useState(1);
  function close(restore:boolean){
    setOpen(false);
    if(restore)button.current?.focus({preventScroll:true});
  }
  function commit(speed:number){
    change(speed);close(true);
  }
  function show(index=speeds.findIndex(speed=>speed===value)) {
    setFocused(Math.max(0,index));setOpen(true);
  }
  useEffect(()=>{
    if(!open)return;
    const next=requestAnimationFrame(()=>items.current[focused]?.focus({preventScroll:true}));
    return ()=>cancelAnimationFrame(next);
  },[open,focused]);
  useEffect(()=>{
    if(!open)return;
    const outside=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!host.current?.contains(event.target))setOpen(false);
    };
    document.addEventListener("pointerdown",outside,true);
    return ()=>document.removeEventListener("pointerdown",outside,true);
  },[open]);
  return <div ref={host} className={m.speedControl} data-speed-open={open}
    onBlur={event=>{
      if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);
    }}
    onKeyDown={event=>{
      if(!open)return;
      if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close(true);return;}
      if(event.key==="Enter"||event.key===" "||event.key==="Spacebar"){
        event.preventDefault();event.stopPropagation();commit(speeds[focused]);return;
      }
      let next=focused;
      if(event.key==="ArrowDown")next=(focused+1)%speeds.length;
      else if(event.key==="ArrowUp")next=(focused+speeds.length-1)%speeds.length;
      else if(event.key==="Home")next=0;
      else if(event.key==="End")next=speeds.length-1;
      else return;
      event.preventDefault();setFocused(next);
    }}>
    <button ref={button} type="button" className={m.speedTrigger} data-playback-speed
      aria-label={menuName+" "+value+"×"} aria-expanded={open} aria-haspopup="listbox" aria-controls={id}
      onClick={()=>open?close(false):show()}
      onKeyDown={event=>{
        if(open||!["ArrowUp","ArrowDown"].includes(event.key))return;
        event.preventDefault();event.stopPropagation();show();
      }}>
      <span>{value}×</span><ChevronUp size={13} strokeWidth={1.65} aria-hidden="true"/>
    </button>
    <div id={id} aria-label={menuName} role="listbox" className={m.speedChoices}
      data-speed-choices aria-hidden={!open} inert={!open}>
      {speeds.map((speed,index)=><button key={speed} ref={node=>{items.current[index]=node;}} type="button" role="option" tabIndex={-1}
        aria-selected={value===speed} onClick={()=>commit(speed)}>
        <span>{speed}×</span>{value===speed&&<Check size={13} strokeWidth={2.15} aria-hidden="true"/>}
      </button>)}
    </div>
  </div>;
}

function Player({en,from,to,map,back,truck,ladder,routeNotes,slot,active,onState}:{en:boolean;map:Seoul;back:()=>void;routeNotes:ReactNode;
  slot:HTMLElement;active:boolean;onState:(state:"ready"|"waiting"|"failed")=>void}&Pair&Vehicles) {
  const t=text(en);
  const [plan,setPlan]=useState<Plan>();
  const [playing,setPlaying]=useState(true);
  const [failed,setFailed]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [readingsSnapshot,setReadingsSnapshot]=useState<{time:number;cameraUnavailable:boolean}|null>();
  const [controlOpen,setControlOpen]=useState(false);
  const [touchControls,setTouchControls]=useState(0);
  const [scrubbing,setScrubbing]=useState(false);
  const sensors=useRef<HTMLDetailsElement>(null);
  const [zoom,setZoom]=useState(1);
  const [detail,setDetail]=useState(false);
  const [detailZoom,setDetailZoom]=useState(1);
  const [time,setTime]=useState(0);
  const [attempt,retry]=useState(0);
  const host=useRef<HTMLDivElement>(null);
  const current=useRef(0);
  const ready=!!plan;
  const duration=plan?.duration??0;
  useEffect(()=>onState(failed?"failed":ready?"ready":"waiting"),[ready,failed,onState]);
  const joints=useMemo(()=>plan?unverifiedJoints(plan):[],[plan]);
  const route=map.routes[from+"__"+to];
  const alignment=useMemo(()=>{
    const records=ladderStudy.placements.filter(v=>v.site===from&&v.vehicle===ladder);
    const gaps=records.flatMap(v=>v.reached&&v.gap!==null?[v.gap*1000]:[]);
    return gaps.length?Math.min(...gaps):records.length?-1:null;
  },[from,ladder]);
  useEffect(()=>{
    const node=host.current!;
    const controller=new AbortController();
    const options={signal:controller.signal};
    const error=()=>{setFailed(true);setPlan(undefined);setControlOpen(false);setScrubbing(false);};
    node.addEventListener("journey-ready",e=>setPlan((e as CustomEvent<Plan>).detail),options);
    node.addEventListener("journey-error",error,options);
    sceneModule("journey",controller.signal).catch(()=>{if(!controller.signal.aborted)error()});
    return ()=>controller.abort();
  },[attempt]);
  useEffect(()=>{
    if(!touchControls)return;
    const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!host.current?.contains(e.target))setTouchControls(0);};
    const fade=window.setTimeout(()=>setTouchControls(0),6200);
    document.addEventListener("pointerdown",outside,true);
    return ()=>{clearTimeout(fade);document.removeEventListener("pointerdown",outside,true);};
  },[touchControls]);
  useEffect(()=>{
    if(!scrubbing)return;
    const stop=()=>setScrubbing(false);
    window.addEventListener("pointerup",stop,true);window.addEventListener("pointercancel",stop,true);
    return ()=>{window.removeEventListener("pointerup",stop,true);window.removeEventListener("pointercancel",stop,true);};
  },[scrubbing]);
  function seek(next:number) {
    current.current=next;
    setTime(next);
  }
  useEffect(()=>{
    if (!active || !ready || !duration || !playing || failed) return;
    let frame:number,prev=performance.now();
    const tick=(now:number)=>{
      const next=Math.min(duration,current.current+speed*Math.max(0,Math.min(.1,(now-prev)/1000)));
      prev=now;
      seek(next);
      if (next<duration) frame=requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[active,ready,duration,playing,speed,failed]);
  const chapters=plan?.chapters??[];
  const at=(action:string)=>chapters.find(c=>c.action===action)?.time??0;
  const reading=plan?.drive.sample(time);
  const motion=reading?.time??time;
  const sourceAt=(action:string)=>plan?.source.find(c=>c.action===action)?.time??0;
  const chapter=chapters.length?chapterAt(chapters,time).action:"pickupApproach";
  const jumps=stops.filter(id=>chapters.some(c=>c.action===id)).sort((a,b)=>at(a)-at(b));
  const roadStart=sourceAt("road"),roadEnd=sourceAt("destinationTerrain");
  const road=chapter==="road";
  const f=plan?clamp((motion-roadStart-1.35)/(roadEnd-roadStart-2.7)):0;
  const opacity=road?ease(clamp(Math.min(motion-roadStart,roadEnd-motion)/1.35)):0;
  const end=ready&&time>=duration;
  const gateStop=chapter==="arrive"&&(to==="apgujeong"||site(to).inbound[truck]!=="clear");
  const entryStop=chapter==="arrival"&&plan?.entryBlocked;
  // v1.2.20: the destination's own lift (model measurements). Where the cradle does not fit, the scene hands off instead of riding.
  const lift=plan?.lift,liftHandoff=!!lift&&!lift.cradleFits&&isLiftChapter(chapter);
  const carSize=lift?`${lift.car[0].toFixed(2)}×${lift.car[1].toFixed(2)} m`:"";
  // After the ride the load follows the destination's own floor (journey/v1220/routes).
  const arrivalRoute=plan?.route,liftAt=plan?.source.find(c=>c.action==="elevator")?.time;
  const upstairs=liftAt!==undefined&&motion>liftAt&&["exit","turn","corridor","align","guideHall","corridorStop","corridorHandoff"].includes(chapter);
  const routeCaption=arrivalRoute?(arrivalRoute.kind==="stored"?
    t(`도착 층 · 단지 모형 저장 경로 ${arrivalRoute.length.toFixed(1)} m · 현장 미검증`,`Arrival floor · stored model route ${arrivalRoute.length.toFixed(1)} m · field unverified`):
    t(`도착 층 · 단지 모형 격자 탐색 경로 ${arrivalRoute.length.toFixed(1)} m · 탐색 여유 ${arrivalRoute.clearance?.toFixed(2)} m · 운반 미검증`,`Arrival floor · model grid route ${arrivalRoute.length.toFixed(1)} m · search clearance ${arrivalRoute.clearance?.toFixed(2)} m · transport unverified`)):
    t("도착 층 · 단지 경로 자료 없음 · 가상 복도 · 이동 미검증","Arrival floor · no site route available · virtual corridor · movement unverified");
  const corridorStop=arrivalRoute?.blocked&&["corridorStop","corridorHandoff"].includes(chapter);
  const stop=(chapter==="handoff"&&site(from).indoor==="STOPPED")||(chapter==="receive"&&plan?.entryBlocked);
  const placing=chapter==="arrival"||chapter.startsWith("room")||chapter==="helperUnrig";
  const rigged=["rigConnect","rigLeft","rigRight","helperRigging"].includes(chapter);
  const inRoom=["pickupApproach","floorLift","bedroom"].includes(chapter)||rigged||placing;
  const closeUp=detail&&inRoom;
  const magnification=closeUp?detailZoom:zoom;
  const adjust=closeUp?setDetailZoom:setZoom;
  const terrain=chapter==="originTerrain"?0:chapter==="destinationTerrain"?1:null;
  const cameraUnavailable=road||terrain!==null;
  const rigging=plan?.rigging(time);
  const rigStep=rigging?.stage&&rigging.phase&&rigging.phase!=="FLOOR_REST"?rigging.phase==="H1_WAIT_LANDING"?t("체결 완료 · H1 물러남","Fastened · H1 stepping back"):
    rigging.stage==="release"&&rigging.phase.endsWith("_COMPLETE")?t("웨빙 해제 완료","Webbing released"):fasteningPhase(rigging.phase,en):undefined;
  const evidence=evidenceOf(chapter);
  // Say so on the stage for a moment after every joint the physics did not cross.
  const joint=joints.findLast(item=>item.time<=time&&time<item.time+3.2);
  const jointText=joint&&(joint.action==="floorLift"?t("장면 전환 · 체결 장비와 반출 장비가 다른 시험입니다","Scene joint · fastening and pickup come from different test rigs"):
    joint.action==="handoff"?t("장면 전환 · 침실 밖 인계는 가정입니다","Scene joint · the handoff outside the bedroom is assumed"):
    joint.action==="arrival"?t("장면 전환 · 침실 앞 인계는 가정입니다","Scene joint · the handoff at the bedroom is assumed"):
    joint.action==="helperUnrig"?t("장면 전환 · 해제 순서는 v1.2.18 기록입니다","Scene joint · release order from the v1.2.18 record"):
    t("장면 전환 · 이어진 운반은 검증 전입니다","Scene joint · continuous transport not verified"));
  const jumpRoute=(clock:number,play=false)=>{
    seek(clock);setPlaying(play);host.current?.scrollIntoView({block:"nearest",behavior:"smooth"});
  };
  const landing=chapter==="entryGap"?t("현관 통과 불가 · 별도 인계","Closed facade · separate handoff"):
    chapter==="levelGap"?t("단차 0.75 m · 별도 인계 가정","0.75 m step · separate handoff"):
    to==="onebailey"?t("107동 지하 2층 · 경로 자료 기반","B2, building 107 · model path"):
    to==="towerpalace"?t("A동 지하 5층 · 회전 여유 보정","B5, building A · turn adjusted"):
    to==="eunma"?t("1동 모의 경로 · 실측 전","Building 1 · model path"):
    to==="apgujeong"&&chapter!=="walkway"&&chapter!=="lobbyTurn"?
      t("현관 안쪽 · 경로 자료 기반","Interior · model path"):t("공동현관 동선 예시","Illustrative approach");
  const caption=terrain!==null?label(terrain?to:from,en,true)+" · "+t("등고선 ","Contours ")+plan?.contours[terrain]+" m":
    chapter==="window"&&alignment!==null&&alignment<0?t("창 높이 미달 · 가상 인계","Out of reach · assumed handoff"):
    chapter==="window"&&alignment!==null&&alignment>20?t("창 정렬 미달 · 가상 인계","Window misaligned · assumed handoff"):
    chapter==="ladder"?(ladder==="06"?"HR250N-P25P0":"PE-450")+t(" · 가상 받침판"," · virtual deck"):
    chapter==="separate"?t("후문 간섭","Doorway conflict"):chapter==="pickupApproach"?t("접근 예시","Illustrated approach"):chapter==="floorLift"||chapter==="bedroom"?t("반출 시험 기록","Recorded trial"):entryStop?t("마지막 허용 자세","Last permitted pose"):
    upstairs?routeCaption+(corridorStop?t(" · 간섭으로 짐 별도 인계"," · separate cargo handoff at obstruction"):""):
    isLiftChapter(chapter)?(lift?(lift.cradleFits?t(`단지 모형 카 ${carSize} · H1과 크래들 순차 탑승 · 현장 미검증`,`Site model car ${carSize} · separate trips for H1 and the cradle · field unverified`):
      t(`단지 모형 카 ${carSize} · H1 탑승 · 크래들 ${lift.cradle.length.toFixed(2)} m 별도 인계`,`Site model car ${carSize} · H1 rides · separate handoff for the ${lift.cradle.length.toFixed(2)} m cradle`)):
      to==="towerpalace"?t("승강기 예시 · B66 시험과 같은 승강기라는 근거 없음","Illustrated lift · not shown to be the tested B66 car"):t("승강기 예시 · 이 단지에서는 시험 전","Illustrated lift · not tested at this site")):
    chapter==="floorTransfer"?t("승강기 밖 별도 인계 예시 · 연속 운반 미검증","Illustrated handoff outside the lift · continuous transport unverified"):
    (chapter==="roomSettle"||chapter==="roomRelease")?(plan?.entryBlocked?t("별도 인계 후 안착 예시","Post-handoff set-down"):t("바닥 안착","Floor set-down")):
    placing?t("반입 경로 예시","Planned placement"):
    chapter==="dispatch"?t("출구 방향 정차 가정","Staged facing exit"):
    chapter==="departure"||chapter==="approach"?entrances[chapter==="departure"?from:to][Number(en)]:
    ["walkway","lobbyTurn","entryGap","levelGap","entrance","lobby","waitLift"].includes(chapter)?landing:
    road?km(route)+" · "+t("도로 경로","Road trace"):t("인계 가정","Illustration");
  function changeControls(next:boolean) {
    setControlOpen(next);
    if(sensors.current?.open)setReadingsSnapshot(next?null:{time:current.current,cameraUnavailable});
  }
  const recovery=failed&&<MoveRecovery en={en} time={time} reload={()=>{setFailed(false);retry(n=>n+1);}}/>;
  return <>
    {!active&&recovery}
    <MoveControls en={en} open={controlOpen} change={changeControls}>
    <div className={m.playHeader}>
      <button onClick={()=>{changeControls(false);back()}}>{t("경로 변경","Edit route")}</button>
      <strong>{label(from,en)} – {label(to,en)}</strong>
    </div>
      {plan&&<div className={m.controlReadouts}>
          <div className={m.controlStageLabel} data-control-stage data-stop={!!stop||gateStop||!!entryStop||liftHandoff||!!corridorStop} role="status">
            {rigStep??(reading?.event?(reading.event.id==="H01"?t("보행자 횡단","Pedestrian crossing"):t("반려견 횡단","Dog crossing"))+
              (reading.waiting?(time<reading.event.clear?t(" · 정지"," · stopped"):t(" · 통로 확인"," · clearance check")):time>=reading.event.resume?t(" · 주행 재개"," · resuming"):""):
              end?driveStatus(plan.drive,en):liftHandoff?t("H1 승강기 이동 · 크래들 별도 인계","H1 lift trip · separate cradle handoff"):entryStop?t("침실 반입 중단 · 별도 인계","Bedroom entry blocked · Separate handoff"):gateStop?t("진입 중단 · 외부 인계","Access blocked · External handoff"):stop?t("간섭 전 정지 · 별도 인계 가정","Blocked · Separate handoff"):actions[chapter][Number(en)])}
          </div>
          <div className={m.controlSource} data-control-source>{reading?.event?"P0 "+reading.event.id:evidence==="fastening"?sources.fastening[Number(en)]:caption}
            {reading?.error!=null&&<span className={m.errorValue}>{t("추종 오차","Tracking error")} {reading.error.toFixed(1)} mm</span>}
          </div>
          {jointText&&!road&&<div className={m.controlJoint} data-control-joint role="note">{jointText}</div>}
          {!road&&<div className={m.controlCamera} data-control-camera>
            {inRoom&&!rigged&&<button onClick={()=>setDetail(!detail)} title={detail?t("이사 장면 전체 보기","Show the whole room"):t("구동 모듈 가까이 보기","Inspect the drive module")}>
              {detail?t("전체 보기","Wide view"):t("모듈 보기","Close-up")}
            </button>}
            <button aria-label={t("축소","Zoom out")} disabled={magnification<=.6} onClick={()=>adjust(z=>Math.max(.6,z-.2))}><Minus size={16}/></button>
            <button onClick={()=>adjust(1)}>{Math.round(magnification*100)}%</button>
            <button aria-label={t("확대","Zoom in")} disabled={magnification>=2} onClick={()=>adjust(z=>Math.min(2,z+.2))}><Plus size={16}/></button>
          </div>}
        {road&&<div className={m.controlMileage} data-control-mileage>{(route.m*ease(f)/1000).toFixed(1)} / {km(route)}</div>}
      </div>}
    {ready&&<div className={m.replayDetails}>
      <p className={m.replayBasis}>{t("시험 기록과 경로 예시를 연결한 모의 재생","Playback combines trial records and illustrated routes")}</p>
      <details className={m.disclosure}>
        <summary>{t("작업 단계 선택","Jump to a stage")}<Plus size={16} aria-hidden="true"/></summary>
        <div className={s.journeyChapters+" "+m.controlChapters}>
          {jumps.map((id,i)=><button key={id} aria-current={time>=at(id)&&(!jumps[i+1]||time<at(jumps[i+1]))?"step":undefined}
            onClick={()=>seek(at(id)+(id==='road'||id.endsWith("Terrain")?1.4:0))}>{actions[id][Number(en)]}</button>)}
        </div>
      </details>
    </div>}
    {plan&&<details className={m.disclosure} ref={sensors} onToggle={event=>{
      if(event.currentTarget.open&&controlOpen)setReadingsSnapshot(null);
      else if(readingsSnapshot!==undefined)setReadingsSnapshot({time:current.current,cameraUnavailable});
    }}>
      <summary>{t("센서와 주행 기록","Sensors and driving records")}<Plus size={16} aria-hidden="true"/></summary>
      {readingsSnapshot!==undefined&&<div className={m.readings}>
        <FullMoveAutonomy
          en={en}
          capture={plan.capture}
          sense={plan.sense}
          time={readingsSnapshot?.time??time}
          cameraUnavailable={readingsSnapshot?.cameraUnavailable??cameraUnavailable}
          actionLabel={a=>actions[a]?.[Number(en)]??a}
          jump={jumpRoute}
          onSensorTrial={()=>{setPlaying(false);location.hash="live-trial"}}
          records={{drive:plan.drive,gaps:route.gaps,alignment,ladder,pause:()=>setPlaying(false)}}
        >
          <p className={m.fixtureNote}>
          {rigging?.stage==="connect"?t("H1이 연결 바와 웨빙 끝단을 밀어 넣으면 핀이 잠기고 전동 너트가 웨빙을 당깁니다. 순서·시간·삽입량·장력은 v1.2.18 기록이고, 부품 위치와 웨빙의 늘어진 모양은 이 침대에 맞춘 그림입니다.","H1 pushes in the tie bar and the webbing ends, the pins lock and the motorized nuts pull the webbing. Order, timing, insertion depth and tension are the v1.2.18 record. Part positions and the slack shape are fitted to this bed."):
            rigging?.stage==="release"?t("바닥이 침대를 받친 뒤 너트가 웨빙을 풀고 핀이 빠집니다. 순서와 시간은 v1.2.18 기록입니다.","Once the floor carries the bed, the nuts pay out the webbing and the pins withdraw. Order and timing are the v1.2.18 record."):
            t("재생 막대의 눈금은 서로 다른 시험과 예시가 만나는 곳입니다. 그 사이의 연속 운반은 아직 검증되지 않았습니다.","Marks on the bar show where separate trials and illustrations meet. Continuous transport across them is not verified yet.")}
          {rigging?.stage&&<span>{t("웨빙 장력 왼쪽","Webbing tension left")} {rigging.row.T_left.toFixed(1)} N · {t("오른쪽","right")} {rigging.row.T_right.toFixed(1)} N</span>}
          </p>
        </FullMoveAutonomy>
      </div>}
    </details>}
      {routeNotes}
    </MoveControls>
    {createPortal(<div className={s.journeyStage+" "+m.stage} ref={host} data-full-move-frame data-move-evidence={evidence} data-move-chapter={chapter}
      data-touch-controls={touchControls>0} data-scrubbing={scrubbing} onPointerDown={e=>{
        if(active&&(e.pointerType==="touch"||e.pointerType==="pen"))setTouchControls(v=>v+1);
      }}>
      <div className={m.replayScene} data-active="true">
        {!failed&&createElement("journey-viewer",{
        key:attempt,"data-metres":route.m,"data-alignment":alignment,"data-height-conflict":route.heightLimit!==null&&route.heights[truck]>route.heightLimit?"true":"false",
        "data-truck":data.fleet[truck].id,"data-ladder":ladder,"data-mode":"move","data-site":from,"data-destination":to,"data-time":time,"data-zoom":magnification,"data-view":closeUp?"module":undefined,"aria-hidden":true,
        })}
      </div>
      {failed?active&&recovery:
        <>
        <div className={m.poster} data-ready={ready} aria-hidden={ready}>
          <Image unoptimized src={renderPath+from+"-start.webp"} fill alt="" loading="eager" fetchPriority="high"/>
          {!ready&&<p role="status">{t("침실과 이사 경로를 불러오는 중","Loading the bedroom and the route")}</p>}
        </div>
        {plan&&<>
          {!road&&plan.archivedGap?.(time)&&<div className={m.archivedGap}>
            <b>{t("이전 침대 시험 · 이 구간의 운반은 미검증","Earlier bed trial · no supported transfer")}</b>
            {t("창·트럭 인계는 생략했습니다. 자체 상하차는 R2에서 볼 수 있습니다.","Window and truck handoffs omitted. Select R2 for the self-loading test.")}
          </div>}
          {road&&<div className={m.road} style={{opacity}}>
            <MapView {...{from,to,map,en}} progress={ease(f)} attribution={false}/>
          </div>}

        </>}
        </>}
      {ready&&!failed&&active&&
        <div className={m.transportOverlay} data-move-playback-controls>
          <span className={m.transportTrack} style={{"--position":(duration?time*100/duration:0)+"%"} as CSSProperties}>
            <input type="range" aria-label={t("이사 재생 위치","Move position")} aria-valuetext={timeLabel(time)+" / "+timeLabel(duration)}
              min={0} max={duration} step="any" value={time} onPointerDown={()=>setScrubbing(true)} onPointerUp={()=>setScrubbing(false)} onPointerCancel={()=>setScrubbing(false)}
              onChange={e=>{setPlaying(false);seek(Number(e.target.value));}}/>
            {duration>0&&joints.map(item=><i key={item.action+item.time} aria-hidden="true" style={{left:100*item.time/duration+"%"}}/>)}
          </span>
          <div className={m.transportActions} data-move-playback-actions>
            <button aria-label={playing?t("일시 정지","Pause"):t("재생","Play")} onClick={()=>{if(end)seek(0);setPlaying(!playing);}}>
              {playing?<Pause size={17}/>:<Play size={17}/>}
            </button>
            <button aria-label={t("처음부터","Restart")} onClick={()=>{seek(0);setPlaying(true);}}><RotateCcw size={16}/></button>
            <span className={m.transportTime}>{timeLabel(time)} / {timeLabel(duration)}</span>
            <PlaybackSpeed en={en} value={speed} change={setSpeed}/>
          </div>
        </div>}
    </div>,slot)}
    {road&&plan&&!failed&&<MapCredits className={m.controlMapCredits}/>}
  </>;
}

function RouteBrief({from,to,en,vehicles}:Pair&{en:boolean;vehicles:Vehicles}) {
  const t=text(en),origin=site(from);
  const seconds=origin.crossingSeconds;
  const alternative=compact.cases[from as keyof typeof compact.cases];
  const access=to?profile(to).vehicles[vehicles.truck]:null;
  const b5=historicalRecords("v127-"+from).filter(row=>row[0].endsWith("/B5"));
  const recorded=b5.filter(row=>row[3]!=="not_run").length;
  return <div className={m.brief} data-route-brief aria-live="polite" aria-atomic="true">
    <dl>
      <div>
        <dt>{t("침대 반출 예시","Bed example")} · {origin.doorWidthMm} mm</dt>
        <dd>{seconds!==null?seconds.toFixed(2)+t("초"," s"):t("기본형 정지","Standard rig stopped")}
          {seconds===null&&alternative?.passed&&<small>{t("좁은 차체 ","Compact ")}{alternative.rear.toFixed(2)}{t("초"," s")}</small>}
        </dd>
      </div>
      <div><dt>{t("출발지 승강기 모의시험","Pickup lift model")}</dt>
        <dd>{recorded?t(`주행 기록 ${recorded}건`,`${recorded} drive records`):t("주행 기록 없음","No drive records")}
          <small>{b5.length?t(`v1.2.7 B5 · ${b5.length}종 검토 · 인양·하역 제외`,`v1.2.7 B5 · ${b5.length} items checked · no pickup or unloading`):
            t("승강기 모의시험 범위","Lift simulation coverage")}</small></dd></div>
      <div><dt>{t("도착지 트럭 접근","Delivery access")}</dt>
        <dd>{access?approach(access,en):t("도착지 선택","Choose destination")}</dd></div>
      <div><dt>{t("사다리차","Ladder truck")}</dt><dd>{t("사용 가정","Assumed")}<small>{t("필요 여부는 현장 확인","Verify on site")}</small></dd></div>
    </dl>
  </div>;
}

type LaunchPhase="idle"|"waiting"|"intro"|"revealing"|"playing"|"returning";
function SeoulLaunch({site,center,reduced,ready,canFly,settled,unavailable}:{site:string;center:Point;reduced:boolean;ready:()=>void;canFly:()=>boolean;settled:()=>void;unavailable:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{if(canvas.current)return createSeoulLaunch(canvas.current,site,center,reduced,ready,canFly,settled,unavailable);},
    [site,center,reduced,ready,canFly,settled,unavailable]);
  return <canvas className={m.launchCanvas} ref={canvas} aria-hidden="true" data-seoul-launch/>;
}

export default function FullMove({en,onRoute,onReplayVisible,initial,vehicles:selection,setVehicles,inspect}:{vehicles:Vehicles;setVehicles:(v:Vehicles)=>void;inspect:(id:number)=>void;en:boolean;initial:Pair;onRoute:(pair:Pair)=>void;onReplayVisible:(visible:boolean)=>void}) {
  const t=text(en);
  const reduce=useReducedMotion();
  const [map,setMap]=useState<Seoul>();
  const [attempt,retry]=useState(0);
  const [error,setError]=useState(false);
  const [from,setFrom]=useState(initial.from);
  const [cargoId,setCargoId]=useState(0);
  const edition=latest;
  const [earlier,setEarlier]=useState(false);
  // A manual choice stays selected while the user changes sites. Reset restores the route's actual load.
  const [manual,setManual]=useState<Choice>();
  const product=getProduct(cargoId);
  const vehicles=canLoad(product,selection.truck)?selection:{...selection,truck:minimumTruck(product)};
  const selectCargo=(id:number)=>{
    const minimum=minimumTruck(getProduct(id));
    if(!canLoad(getProduct(id),selection.truck))setVehicles({...selection,truck:minimum});
    setCargoId(id);
  };
  const [to,setTo]=useState(initial.to);
  const [next,setNext]=useState<keyof Pair>("from");
  const selected=manual??defaultChoice(from,to);
  const {load}=selected;
  const run=!earlier&&load?runOf(from,to,load.id,edition):undefined;
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    // Older loading methods remain available from the development log.
    if(params.get("replay")==="archive"&&location.hash==="#moving-journey")setEarlier(true);
    const src=params.get("from"),dst=params.get("to");
    if(src&&dst&&runOf(src,dst)){setFrom(src);setTo(dst)}
  },[]);
  const [phase,setPhase]=useState<LaunchPhase>("idle");
  const [touchedRole,setTouchedRole]=useState<keyof Pair>();
  const [hoveredRole,setHoveredRole]=useState<keyof Pair>();
  const routeForm=useRef<HTMLDivElement>(null);
  const swapTouch=useRef<{id:number;x:number;y:number}|null>(null);
  const skipTouchClickUntil=useRef(0);
  useEffect(()=>{
    // Neither the map/3D handoff nor the replay-to-map blend should move the
    // introductory copy. Playback has already drawn its first actual frame.
    if(phase==="playing")onReplayVisible(true);
    else if(phase==="idle")onReplayVisible(false);
  },[phase,onReplayVisible]);
  useEffect(()=>{
    if(!touchedRole)return;
    const off=(e:PointerEvent)=>{
      if(e.target instanceof Node&&!routeForm.current?.contains(e.target))setTouchedRole(undefined);
    };
    document.addEventListener("pointerdown",off,true);
    return ()=>document.removeEventListener("pointerdown",off,true);
  },[touchedRole]);
  const [slot,setSlot]=useState<HTMLDivElement|null>(null);
  const [playerState,setPlayerState]=useState<"ready"|"waiting"|"failed">("waiting");
  const [preparePlayer,setPreparePlayer]=useState(false);
  const [cityReady,setCityReady]=useState(false);
  const mapLayer=useRef<HTMLDivElement>(null);
  const [cityUnavailable,setCityUnavailable]=useState(false);
  const [cityFinished,setCityFinished]=useState(false);
  const [retainReturningCity,setRetainReturningCity]=useState(false);
  const starting=phase==="waiting"||phase==="intro";
  const launching=starting||phase==="revealing";
  const readyCity=useCallback(()=>{
    setCityReady(true);
    setPhase(v=>v==="waiting"?"intro":v);
  },[]);
  const canFly=useCallback(()=>!!mapLayer.current&&Number(getComputedStyle(mapLayer.current).opacity)<=.001,[]);
  const missCity=useCallback(()=>{setCityUnavailable(true);},[]);
  const settleCity=useCallback(()=>setCityFinished(true),[]);
  // Keep the original room renderer from blocking the Map/WebGL intro on the main thread.
  // Its network/geometry initialization starts only after the last intro view can be held.
  useEffect(()=>{
    if((phase==="waiting"||phase==="intro")&&(cityFinished||cityUnavailable))setPreparePlayer(true);
  },[phase,cityFinished,cityUnavailable]);
  useEffect(()=>{
    if((phase==="waiting"||phase==="intro")&&playerState==="ready"&&(cityFinished||cityUnavailable)){
      setPhase("revealing");
    }
  },[phase,playerState,cityFinished,cityUnavailable]);
  useEffect(()=>{
    if(phase!=="revealing"&&phase!=="returning")return;
    const nextPhase=phase==="revealing"?"playing":"idle";
    const timer=window.setTimeout(()=>setPhase(nextPhase),reduce?0:560);
    return ()=>clearTimeout(timer);
  },[phase,reduce]);
  const [plannerControls,setPlannerControls]=useState(false);
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(to)onRoute({from,to})},[from,to,onRoute]);
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/modular-robot/journey/v127/seoul.json",{signal:ctrl.signal})
      .then(response=>{if(!response.ok) throw new Error();return response.json();})
      .then(value=>{if (!ctrl.signal.aborted) setMap(value);})
      .catch(()=>{if (!ctrl.signal.aborted) setError(true);});
    return ()=>ctrl.abort();
  },[attempt]);
  const route=map?.routes[from+"__"+to];
  function choosePair(pair:Pair) {setFrom(pair.from);setTo(pair.to);setNext("from");}
  function pick(id:string) {
    if (next==="from") {setFrom(id);setTo("");setNext("to");}
    else if (id!==from) {setTo(id);setNext("from");}
  }
  function swapSites() {
    if(!to)return;
    setFrom(to);setTo(from);setNext("from");setTouchedRole(undefined);
  }
  function change(on:boolean) {
    setPlannerControls(false);
    if(on){
      if(phase!=="idle"||!route||(!earlier&&!run))return;
      setTouchedRole(undefined);setHoveredRole(undefined);setCityReady(false);setCityUnavailable(false);setCityFinished(false);setPlayerState("waiting");setRetainReturningCity(false);setPreparePlayer(false);
      setPhase("waiting");
    }else{
      setRetainReturningCity((phase==="intro"||phase==="revealing")&&cityReady&&!cityUnavailable);
      setPhase(phase==="waiting"?"idle":"returning");
    }
    panel.current?.focus({preventScroll:true});
    panel.current?.scrollIntoView({block:"start",behavior:reduce?"instant":"smooth"});
  }
  const blocked=[from,to].filter(id=>id&&site(id).indoor==="STOPPED");
  const condition=[from,to].filter(id=>id&&site(id).repositioned);
  const outside=[from,to].filter(id=>id&&(id==="apgujeong"||site(id).inbound[vehicles.truck]!=="clear"));
  const transfer=blocked.length>0||outside.length>0||vehicles.truck<2;
  const routeNotes=!earlier?(load?<RecordNotes {...{from,to,en,load,edition}}/>:
    <div className={m.notes}>
      <b>{en?selected.en:selected.ko} · {selected.code}</b>
      <p>{t("이 제품 상태의 사전 점검 자료와 경로별 운반 기록은 없습니다. 제품 치수만으로 운반 가능 여부를 판단할 수 없습니다.","No preflight or route replay is available for this configuration. Product dimensions alone cannot establish clearance.")}</p>
    </div>):product?<CargoNotes {...{from,to,en,product}} {...vehicles}/>:<details className={m.disclosure}>
      <summary>
        <span>{t("경로와 시험 조건","Route and trial notes")}</span>
        {route&&transfer&&<span className={m.transfer}>{t("일부 구간 별도 인계","Separate handoff required")}</span>}
        <Plus size={16} aria-hidden="true"/>
      </summary>
      <RouteBrief {...{from,to,en,vehicles}}/>
      {route&&<div className={m.notes}>
        <p>{t("체결과 해제는 v1.2.18 기록의 순서·시간·삽입량·장력으로 이 방의 침대 위에서 재생합니다. 시험 장비는 소형 크래들이고 반출 기록은 네 모듈 운반 장치라, 부품 위치는 이 장면에 맞춰 옮긴 예시입니다. 재생 막대의 눈금에서 자료가 바뀌며, 그 사이의 연속 운반은 검증 전입니다.","Fastening and release replay the order, timing, insertion depth and tension of the v1.2.18 record on the bed of this room. The trial used compact cradles and the pickup record used the four-module rig, so part positions are fitted to this scene. Marks on the bar show where the source changes. Continuous transport across them is not verified.")}</p>
        <p>{t("v1.2.18 승강기 시험은 타워팰리스 B66 모형에서 한 별도 기록입니다. 이 경로의 승강기와 같은 장비라는 근거가 없어 연결하지 않았습니다. 나머지 8개 단지 모형의 승강기는 길이 2.25 m인 크래들보다 짧습니다.","The v1.2.18 lift trial ran separately in the Tower Palace B66 model. Nothing shows that it is the lift on this route, so it is not joined. The lift models of the other eight sites are shorter than the 2.25 m cradle.")} <a href="/modular-robot/research#free-1218">{t("승강기 시험 보기","Open the lift trial")}</a></p>
        <p>{t("v1.2.7은 승강기 모형마다 가구 93종을 검토했습니다. B5 주행 기록은 이미 적재한 상태에서 열린 카에 진입하고 정차하는 구간만 다룹니다. 도착지에서 차량 높이가 기준을 넘는 경우의 수를 표시합니다. 방배는 주차장 자료, 타워팰리스는 가정한 높이입니다. 실제 진입 여부는 미확인입니다.","v1.2.7 screened 93 items per lift model. B5 driving records only cover preloaded entry and stopping in an open car. Delivery checks count height conflicts with parking references at Bangbae or assumed heights at Tower Palace. Access is unverified.")}</p>
        <strong>{t("침대와 매트리스","Bed and mattress")} · 68.96 kg</strong>
        <p>{t("반출 시간은 건조 조건에서 시험 시작부터 운반 장치 후단이 방문 중심선을 넘을 때까지입니다. 본편은 기본형으로 재생합니다. 좁은 차체는 별도 시험이며 전체 이사 시간과 인원 절감은 현장에서 확인해야 합니다.","Pickup time runs from the start of the dry-floor trial until the rear crosses the bedroom doorway centreline. Playback uses the standard rig. The compact rig was tested separately. Total job time and staffing changes require field data.")}</p>
        <p>{t("실내 마감은 단지별 모델의 재질표를 따릅니다. 은마의 마루는 구정 텍스처 125 스테디 오크를 사용한 리모델링 사례를 참고했습니다. 무늬와 광택은 예시이며 개별 세대의 실제 마감은 확인되지 않았습니다.","Interior finishes follow the individual model schedules. Eunma references a renovation using Gujung Texture 125 Steady Oak. Grain and gloss are illustrative. Actual finishes in individual homes are unverified.")}</p>
        {blocked.length>0&&<p className={m.warning}>{blocked.map(id=>label(id,en)).join(" · ")} {t("침실 시험은 간섭 전에 멈췄습니다. 해당 구간은 마지막 허용 자세에서 별도 인계를 가정합니다.","The bedroom trial stopped before contact. A separate handoff at the last permitted pose is assumed.")}</p>}
        {outside.length>0&&<p className={m.warning}>{outside.map(id=>label(id,en)).join(" · ")} {t("기준 진입 시험에서 막혔거나 차단기가 닫힌 곳은 외부 인계를 가정합니다.","External handoff is assumed for a blocked trial or a closed barrier.")}</p>}
        <p>{vehicles.ladder==="06"?"HR250N-P25P0":"PE-450"} · {(en?englishNames:koreanNames)[vehicles.truck]}{vehicles.truck<2&&t(" · 세운 침대는 후문에 걸려 적재와 하차를 별도 인계로 처리합니다."," · Separate handoffs replace loading and unloading because the bed cannot clear the rear door.")}</p>
        <p>{t("서울 도로 지도는 0.1.0, 단지 전경과 입구는 방배그랑자이 0.7.14, 그 외 8곳 0.7.11입니다. 침대 편의 차량 출입구 근접 주행은 0.5.6 자료입니다. 출입구 주변 주행은 예시이며 실제 통과 여부는 현장 확인이 필요합니다.","The map uses Seoul 0.1.0. Exterior views use 0.7.14 at Bangbae Grand Xi and 0.7.11 at the other eight estates. Close-up truck movements in the bed sequence use the earlier 0.5.6 approach geometry. Actual clearance requires site verification.")}</p>
        <p>{t("주행 높이","Travel height")} · {t("트럭","Truck")} {route.heights[vehicles.truck]} m · {t("사다리차","Ladder")} {route.heights[Number(vehicles.ladder)-1]} m</p>
        <p>{route.heightLimit===null?t("이 경로에는 도로 높이 제한 자료가 없습니다.","No tagged height limits along this route."):
        t("도로 높이 제한이 기록된 구간","Tagged height limits")+" "+route.heightCoverage+"% · "+t("최저 제한 높이","Lowest recorded limit")+" "+route.heightLimit+" m"} {t("도로 폭과 전 구간 차량 통행은 미확인입니다.","Road width and end-to-end passage are unverified.")}</p>
        {[from,to].includes("onebailey")&&<p>{t("원베일리는 107동과 110동 사이 문주 앞을 지납니다. 지하주차장 진입로는 문주와 위치가 다릅니다.","At One Bailey the truck passes the arch between buildings 107 and 110. The garage has a separate approach.")}</p>}
        {condition.length>0&&<p>{condition.map(id=>label(id,en)).join(" · ")} {t("침실은 시작 위치를 조정한 기록입니다.","Bedroom trials use adjusted starting positions.")}</p>}
        <p>{t("원베일리는 107동 지하 2층 하역장에서 통로를 따라 공동현관을 지난 뒤 승강기 쪽으로 90도 회전합니다. 타워팰리스는 A동 지하 5층 대표 경로를 따릅니다. 타워팰리스는 침대가 돌 수 있도록 승강기 앞 공간을 넓혔습니다. 압구정 10동은 모델의 현관이 닫혀 있고, 은마 1동은 모의 경로에 약 75 cm 높이 차가 있습니다. 두 곳 모두 장애물 앞에 멈춘 후 별도 인계로 장면을 잇습니다.","At One Bailey 107 B2 the load follows the aisle from the bay, crosses the entrance and turns 90° toward the lift. Tower Palace A B5 uses a representative path with extra turning room. Apgujeong 10 has a closed facade in the model. Eunma 1 has an unresolved 75 cm level change. Both stop for a separate handoff.")}</p>
        <p>{t("나머지 5곳의 공동현관 동선과 차량 정차 지점에서 끊기는 구간은 예시입니다. 현관 형상과 승강기, 재생 시간은 현장 실측값이 아닙니다.","The other five lobbies and missing links from the vehicle stop are illustrated. Entrance geometry, lift dimensions and playback time are illustrative.")}</p>
        <p>{t("출차는 출구 쪽을 향해 정차한 트럭이 전진하는 경로입니다. 회차와 공도 연결은 검증 전입니다. 출발지 침실 반출은 시험 기록입니다. 침실 반입은 문 통과를 확인한 곳에서만 배치 예시를 보여 줍니다. 창호·사다리차·상하차·승강기 인계를 포함한 전 구간 연속 운반은 검증 전입니다.","The truck starts facing the exit and drives forward. Turning around and joining the public road are unverified. Bedroom pickup uses a recorded trial. Placement is illustrated only where the doorway trial passed. Equipment transfers and continuous transport remain unverified.")}</p>
        <p><a href="#v1213a">{t("v1.2.13-a H1 자율 체결 · 91.6° 침대 기립 · 기립 4모듈 운반 시험","H1 autonomous rigging, 91.6° upright lift & carry trials")} · v1.2.13-a</a></p>
        <p>{t("서울 도로망에서 계산한 1.2.7 후보 경로입니다. 점선은 출발지와 도착지에서 도로까지 연결이 확인되지 않은 거리입니다.","The 1.2.7 road candidate uses Seoul’s street network. Dotted links at pickup and delivery are unverified.")} {route.gaps.map(gap=>gap.toFixed(1)+" m").join(" · ")}</p>
        <p>{t("이전 침대 시험은 보호 끈을 가이드에 미리 끼운 상태로 시작합니다. 창 정렬 48건은 모두 기준을 충족하지 못했습니다. 기존의 가상 승강대와 연결판을 제거해 창과 트럭 사이의 운반 장면은 비워 두었습니다.","This earlier bed test starts with pre-threaded restraints. None of the 48 window alignment checks passed. The unsupported window and truck transfers are omitted.")}</p>
      </div>}
    </details>;
  return <div className={m.move} ref={panel} role="region" aria-label={t("이사 전 과정","Full move")} tabIndex={-1}>
    {phase==="idle"&&(earlier?<FurniturePicker {...{from,to,en}} selected={product} truck={vehicles.truck} change={selectCargo} current={()=>{
        const url=new URL(location.href);
        url.searchParams.delete("replay");
        history.replaceState(history.state,"",url);
        setEarlier(false);
      }}/>:
      <LoadPicker {...{from,to,en,selected}} change={setManual} reset={()=>setManual(undefined)} choose={choosePair}/>)}
    <div className={m.moveSurface} data-move-phase={phase} data-player-state={playerState}
      data-city-present={cityReady&&!cityUnavailable} data-city-unavailable={cityUnavailable}>
      <div className={m.launchPlayerLayer} ref={setSlot} aria-hidden={phase!=="playing"} inert={phase!=="playing"}/>
      {(launching||phase==="returning"&&retainReturningCity)&&map&&!cityUnavailable&&<div className={m.launchCityLayer} aria-hidden="true">
        <SeoulLaunch site={from} center={map.points[from]} reduced={!!reduce} ready={readyCity} canFly={canFly} settled={settleCity} unavailable={missCity}/>
      </div>}
      <div className={m.planner+" "+m.launchMapLayer} ref={mapLayer} data-launch-map-layer inert={phase!=="idle"} aria-hidden={phase!=="idle"}>
        {map?<MapView {...{en,map,from,to,pick}}/>:<div className={m.loading} role="status">
          {error?<button onClick={()=>{setError(false);retry(i=>i+1);}}>{t("지도를 다시 불러오기","Retry map")}</button>:t("서울 지도 불러오는 중","Loading Seoul map")}
        </div>}
        {map&&<VehiclePicker recorded={!earlier} product={product} inspect={inspect} en={en} vehicles={vehicles} change={setVehicles}/>}
        {map&&next==="to"&&<div className={m.tip} role="status">{t("도착지를 선택하세요","Choose your destination")}</div>}
      </div>
    </div>
    <div className={m.launchMeta}>
      {!run&&product&&phase==="playing"&&<div className={m.routeSource} data-move-credits><MapCredits className={m.controlMapCredits}/></div>}
      {launching&&cityReady&&!cityUnavailable&&<p data-launch-credit>{t("출발지 입체 지도","3D map at pickup")} · {t("서울","Seoul")} {LAUNCH_SOURCE} · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="/modular-robot/journey/launch-seoul-v090/source.html">{t("지도 출처·다운로드","Map credits and downloads")}</a></p>}
      {starting&&<span role="status">{playerState==="failed"?t("이사 장면을 불러오지 못했습니다.","Unable to load the move."):
        cityUnavailable?t("이사 장면을 불러오는 중","Loading the move"):
        phase==="waiting"?t("출발지 입체 지도를 불러오는 중","Loading the 3D map"):t("이사 시작","Starting the move")}</span>}
      {starting&&playerState!=="failed"&&<button type="button" className={m.launchCancel} onClick={()=>change(false)}>{t("경로 변경","Edit route")}</button>}
    </div>
    {phase!=="idle"&&preparePlayer&&map&&slot&&(earlier||run)&&
      <div className={m.launchControlHost} data-controls-active={phase==="playing"||playerState==="failed"} inert={phase!=="playing"&&playerState!=="failed"}>
        {run&&load?<RecordPlayer key={edition+run.record} {...{en,from,to,slot,run,load,edition}} notes={routeNotes} active={phase==="playing"} onState={setPlayerState} back={()=>change(false)}/>:product?<ShipmentPlayer key={product.code+from+to} {...{en,from,to,slot,product}} {...vehicles} notes={routeNotes} metres={map.routes[from+"__"+to].m}
          active={phase==="playing"} onState={setPlayerState} back={()=>change(false)} route={progress=><MapView {...{from,to,map,en,progress}} attribution={false}/>}/>:
          <Player {...{en,map,from,to,routeNotes,slot}} {...vehicles} active={phase==="playing"} onState={setPlayerState} back={()=>change(false)}/>}

      </div>}
    {phase==="idle"&&<>
      <div className={m.form} ref={routeForm} data-move-route-form>
        <div className={m.routeMeta} data-move-route-meta>
          <span className={m.routeDistance} data-move-route-distance aria-live="polite">{route?km(route):"—"}</span>
          <MoveControls en={en} open={plannerControls} change={setPlannerControls}>{routeNotes}</MoveControls>
        </div>
        {(["from","to"] as const).map((field,i)=><Fragment key={field}>
          {i===1&&<div className={m.swapWrap}>
            <button type="button" className={m.swap} data-route-swap disabled={!to}
              aria-label={t("출발지와 도착지 바꾸기","Swap pickup and destination")}
              onPointerDown={e=>{
                swapTouch.current=e.pointerType==="touch"?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
              }}
              onPointerCancel={()=>{swapTouch.current=null;}}
              onPointerUp={e=>{
                const tap=swapTouch.current;swapTouch.current=null;
                if(!tap||tap.id!==e.pointerId||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>13)return;
                // A touch can end on this button but the delayed native click
                // can be retargeted if the browser scrolls the planner.
                e.preventDefault();skipTouchClickUntil.current=performance.now()+550;swapSites();
              }}
              onClick={e=>{
                const pointer=e.nativeEvent as MouseEvent&{pointerType?:string};
                if(e.detail>0&&performance.now()<skipTouchClickUntil.current&&(!pointer.pointerType||pointer.pointerType==="touch")){
                  skipTouchClickUntil.current=0;return;
                }
                swapSites();
              }}>
              <ArrowLeftRight size={18} strokeWidth={1.65} aria-hidden="true"/>
            </button>
            <span className={m.swapHint} data-route-swap-tip aria-hidden="true">{t("출발지·도착지 바꾸기","Swap pickup and destination")}</span>
          </div>}
          <div className={m.field} data-side={field}>
          <label className={m.routeField} data-role-touched={touchedRole===field} data-role-hovered={hoveredRole===field}
            onPointerEnter={e=>{if(e.pointerType==="mouse")setHoveredRole(field);}}
            onPointerLeave={()=>setHoveredRole(v=>v===field?undefined:v)}
            onPointerDown={e=>{
            if(e.pointerType==="touch"||e.pointerType==="pen")setTouchedRole(field);
          }}><span className={m.roleCaption} data-route-label>{i?t("도착지","To"):t("출발지","From")}</span>
            <select aria-label={i?t("도착지","Destination"):t("출발지","Pickup")} value={i?to:from} onChange={e=>{
              if(i) setTo(e.target.value);else setFrom(e.target.value);
              setNext(!i&&!to?"to":"from");
            }}>
              {i===1&&!to&&<option disabled value="">{t("단지 선택","Select site")}</option>}
              {Object.keys(names).map(id=><option key={id} value={id} disabled={id===(i?from:to)}>{label(id,en)}</option>)}
            </select>
          </label>
          </div>
        </Fragment>)}
        <div className={m.depart}>
          <button disabled={!route||phase!=="idle"||!earlier&&!run} onClick={()=>change(true)}>{t("출발하기","Start move")}</button>
        </div>
      </div>
      {(earlier||load)&&<a className={m.recordLink} data-show-trace href={product?.code==="F076"?"#v1225-desk":"#v1225-trace"}
        onClick={()=>window.setTimeout(()=>window.dispatchEvent(new Event("robot-reveal")),0)}>
        <span>MuJoCo · v1.2.25</span>
        <b>{product?.code==="F076"?t("책상 자율 운반 시험을 3D로 보기","View the autonomous desk trial in 3D"):t("43형 TV 자율운반 기록을 3D로 보기","Replay the 43-inch TV autonomy trial in 3D")}</b>
        <span>{product?.code==="F076"?t("압구정 현대 → 방배그랑자이","Apgujeong Hyundai → Bangbae Grand Xi"):t("원베일리 → 타워팰리스","One Bailey → Tower Palace")}</span>
      </a>}
    </>}

  </div>;
}
