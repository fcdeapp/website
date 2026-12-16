"use client";

import {createElement, useEffect, useMemo, useRef, useState} from "react";
import {englishNames,koreanNames} from "./Truck122";
import {profile,approach} from "../_data/study127";
import Help from "./Help";
import {type Capture} from "./SensorViews";
import FullMoveAutonomy,{type SenseReading} from "./FullMoveAutonomy";
import DriveReport,{driveStatus,type Drive} from "./DriveReport";
import {fasteningPhase} from "./Study1215";
import {fullMoveTimeline,moveFixture,moveFixturePhase} from "./fullMoveTimeline";
import {roadMarker,routeFrame} from "./roadMarker";
import Image from "next/image";
import {Maximize2, Minus, Pause, Play, Plus, RotateCcw, Truck, X} from "lucide-react";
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
type Plan = {capture:Capture;sense?:(clock:number)=>SenseReading;duration:number;source:Chapter[];drive:Drive;chapters:Chapter[];entryBlocked:boolean;contours:number[]};
type FixtureViewer = {seek:(time:number)=>void;scale:(factor:number)=>number;wide:(wide:boolean)=>void;mission?:(time:number)=>{leftTension:number;rightTension:number}};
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

function MapView({map,from,to,en,pick,progress}:{map:Seoul;en:boolean;pick?:(id:string)=>void;progress?:number}&Pair) {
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
    <div className={m.tiles} style={zoom}>
      <div className={m.relief} aria-hidden="true"/>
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
    <div className={m.credits}><a href="https://openfreemap.org/quick_start/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="/modular-robot/journey/v126/attribution.txt">Mapzen · USGS</a></div>
  </div>;
}

const actions:Record<string,string[]> = {
  rigConnect:["연결 바 체결","Connect tie bar"],rigLeft:["왼쪽 웨빙 체결","Fasten left webbing"],
  rigRight:["오른쪽 웨빙 체결","Fasten right webbing"],rigRelease:["안착 후 웨빙 해제","Release webbing after set-down"],
  pickupApproach:["로봇 진입·장착","Robot approach & dock"],
  helperRigging:["결속 상태에서 대기","Hold with prepared restraints"],
  floorLift:["가구 들어올리기","Initial floor lift"],
  bedroom:["침실 반출","Bedroom exit"],handoff:["장비 인계","Handoff"],align:["위치 정렬","Aligning"],
  level:["수평 복원","Levelling"],sill:["창턱 높이 맞춤","Raising the platform"],window:["창호 통과","Window transfer"],
  ladder:["사다리차 하강","Ladder descent"],stand:["침대 세우기","Tilting upright"],turn:["방향 전환","Turning"],
  load:["트럭 적재","Loading"],secure:["후문 닫기","Closing the truck"],road:["서울 도로 이동","In transit"],
  originTerrain:["출발지 지형","Origin terrain"],destinationTerrain:["도착지 지형","Destination terrain"],
  sideLift:["승강대로 이동","Transfer to lift"],lower:["승강대 하강","Lift descent"],
  separate:["별도 인계","Separate handoff"],
  dispatch:["출차 준비","Departure"],departure:["단지 출차","Leaving the complex"],approach:["도착 단지 진입","Entering the complex"],arrive:["하역 위치 인계","Transfer to unloading area"],
  open:["후문 열기","Opening the truck"],unload:["트럭 하차","Unloading"],platform:["승강대 하강","Lowering the platform"],
  walkway:["하차 후 이동","From the truck"],entrance:["공동현관 통과","Building entrance"],
  lobbyTurn:["통로 회전","Turning in the passage"],entryGap:["공동현관 앞 정지","Closed entry"],levelGap:["단차 앞 정지","Stop at level change"],
  lobby:["승강기 홀","Lift lobby"],waitLift:["탑승 대기","Waiting for the lift"],
  board:["승강기 탑승","Boarding"],doors:["승강기 문","Lift doors"],elevator:["승강기 상승","Lift ascent"],
  exit:["승강기 하차","Leaving the lift"],corridor:["복도 이동","Hallway"],receive:["침실 인계","Handoff"],
  arrival:["침실 반입","Bedroom entry"],roomAlign:["실내 위치 정렬","Positioning in the room"],roomTurn:["침대 방향 맞춤","Turning the bed"],
  roomLevel:["침대 수평 복원","Levelling the bed"],roomSettle:["침대 내려놓기","Setting down the bed"],
  helperUnrig:["안착 자세 확인","Check set-down pose"],
  roomRelease:["안착 상태 유지","Hold set-down pose"],end:["배치 예시 완료","Placement example complete"],
};
const stops=["rigConnect","rigLeft","rigRight","floorLift","bedroom","window","ladder","load","separate","departure","originTerrain","road","destinationTerrain","approach","unload","walkway","levelGap","entryGap","entrance","lobby","board","elevator","arrival","roomSettle","helperUnrig","roomRelease","rigRelease"];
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
      <h3>{t("침대가 일어서는 순간","Raising the bed")}</h3>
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

function VehiclePicker({en,vehicles,change,inspect}:{inspect:(id:number)=>void;en:boolean;vehicles:Vehicles;change:(value:Vehicles)=>void}) {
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
      <fieldset><legend>{t("사다리차","Ladder truck")}</legend>
        {["06","07"].map((id,i)=><button type="button" key={id} aria-pressed={id===ladder}
          onClick={()=>change({...vehicles,ladder:id})}>{i?"PE-450":"HR250N-P25P0"}</button>)}
      </fieldset>
      <fieldset><legend>{t("이삿짐 트럭","Moving truck")}</legend>
        {data.fleet.map(({id},i)=><button type="button" key={id} aria-pressed={i===truck}
          onClick={()=>change({...vehicles,truck:i})}>{(en?englishNames:koreanNames)[i]}</button>)}
      </fieldset>
      <fieldset><legend>{t("최신 차량 형상","Current models")}</legend>
        <button type="button" onClick={()=>inspect(truck+1)}>{t("트럭 3D","Truck 3D")}</button>
        <button type="button" onClick={()=>inspect(+ladder)}>{t("사다리차 3D","Ladder 3D")}</button>
      </fieldset>
      <p aria-live="polite">
        {ladder==="06"?t("침대가 적재판보다 넓어 가상 확장판을 씁니다.","The bed exceeds the tray width. A virtual extension is shown."):
          t("힌지 간섭을 피하려고 가상 수평판을 씁니다.","A virtual level deck clears the hinge.")}
        {truck<2&&t(" 이 트럭은 세운 침대가 후문에 걸려 별도 인계로 표시합니다."," An upright bed cannot clear this truck’s rear door. A separate handoff is shown.")}
      </p>
    </div>
  </div>;
}

function Player({en,from,to,map,back,truck,ladder}:{en:boolean;map:Seoul;back:()=>void}&Pair&Vehicles) {
  const t=text(en);
  const [plan,setPlan]=useState<Plan>();
  const [fixture,setFixture]=useState<FixtureViewer>();
  const [playing,setPlaying]=useState(true);
  const [failed,setFailed]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [zoom,setZoom]=useState(1);
  const [detail,setDetail]=useState(false);
  const [detailZoom,setDetailZoom]=useState(1);
  const [fixtureZoom,setFixtureZoom]=useState(1);
  const [fixtureWide,setFixtureWide]=useState(false);
  const [time,setTime]=useState(0);
  const [attempt,retry]=useState(0);
  const host=useRef<HTMLDivElement>(null);
  const fixtureHost=useRef<HTMLDivElement>(null);
  const current=useRef(0);
  const timeline=useMemo(()=>plan&&fullMoveTimeline(plan),[plan]);
  const ready=!!timeline&&!!fixture;
  const duration=timeline?.duration??0;
  const clocks=timeline?.clocks(time);
  const routeTime=clocks?.routeTime??0;
  const fixtureTime=clocks?.fixtureTime??(timeline?undefined:0);
  const segment=clocks?.segment??"fastening";
  const onRoute=segment==="route";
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
    const error=()=>{setFailed(true);setPlaying(false);};
    const fixtureNode=fixtureHost.current!;
    const modulePath="/modular-robot/study-v126.js?v=1217";
    import(/* webpackIgnore: true */ modulePath).then(api=>api.openView(fixtureNode,moveFixture.asset,"침대",controller.signal)).then((viewer:FixtureViewer)=>{
      if(!controller.signal.aborted)setFixture(viewer);
    }).catch(()=>{if(!controller.signal.aborted)error()});
    node.addEventListener("journey-ready",e=>setPlan((e as CustomEvent<Plan>).detail),options);
    node.addEventListener("journey-error",error,options);
    let script=document.querySelector<HTMLScriptElement>("script[data-journey-viewer]");
    if (!script) {
      script=document.createElement("script");
      script.type="module";
      script.dataset.journeyViewer="true";
      script.src="/modular-robot/journey-viewer.js?v=1215";
      script.onerror=()=>script?.remove();
      document.body.append(script);
    }
    script.addEventListener("error",error,options);
    return ()=>controller.abort();
  },[attempt]);
  function seek(next:number) {
    current.current=next;
    setTime(next);
  }
  useEffect(()=>{
    if(fixtureTime!==undefined)fixture?.seek(fixtureTime);
  },[fixture,fixtureTime]);
  useEffect(()=>{
    if (!ready || !duration || !playing || failed) return;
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
  },[ready,duration,playing,speed,failed]);
  const chapters=timeline?.chapters??[];
  const at=(action:string)=>chapters.find(c=>c.action===action)?.time??0;
  const reading=onRoute?plan?.drive.sample(routeTime):undefined;
  const motion=reading?.time??routeTime;
  const sourceAt=(action:string)=>plan?.source.find(c=>c.action===action)?.time??0;
  const chapter=chapters.reduce((v,c)=>c.time<=time?c.action:v,"rigConnect");
  const jumps=stops.filter(id=>chapters.some(c=>c.action===id)).sort((a,b)=>at(a)-at(b));
  const roadStart=sourceAt("road"),roadEnd=sourceAt("destinationTerrain");
  const road=onRoute&&chapter==="road";
  const f=plan?clamp((motion-roadStart-1.35)/(roadEnd-roadStart-2.7)):0;
  const opacity=road?ease(clamp(Math.min(motion-roadStart,roadEnd-motion)/1.35)):0;
  const end=ready&&time>=duration;
  const gateStop=chapter==="arrive"&&(to==="apgujeong"||site(to).inbound[truck]!=="clear");
  const entryStop=chapter==="arrival"&&plan?.entryBlocked;
  const stop=(chapter==="handoff"&&site(from).indoor==="STOPPED")||(chapter==="receive"&&plan?.entryBlocked);
  const placing=chapter==="arrival"||chapter.startsWith("room")||chapter==="helperUnrig";
  const inRoom=["pickupApproach","helperRigging","floorLift","bedroom"].includes(chapter)||placing;
  const closeUp=detail&&inRoom;
  const magnification=closeUp?detailZoom:zoom;
  const adjust=closeUp?setDetailZoom:setZoom;
  const terrain=chapter==="originTerrain"?0:chapter==="destinationTerrain"?1:null;
  const phase=fixtureTime===undefined?undefined:moveFixturePhase(fixtureTime);
  const fixtureAction=phase==="H1_WAIT_LANDING"?t("체결 완료 · H1 대기","Fastened · H1 holding"):
    phase==="COMPACT_CYCLE_COMPLETE"?t("웨빙 해제 완료","Webbing released"):phase?fasteningPhase(phase,en):undefined;
  const fixtureReadout=fixtureTime===undefined?undefined:fixture?.mission?.(fixtureTime);
  const jumpRoute=(clock:number,play=false)=>{
    if(!timeline)return;
    seek(timeline.toMove(clock));setPlaying(play);host.current?.scrollIntoView({block:"nearest",behavior:"smooth"});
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
    chapter==="separate"?t("후문 간섭","Doorway conflict"):chapter==="floorLift"?t("시험대에서 단지 반출 기록으로 인계","Handoff from fixture to site pickup recording"):chapter==="bedroom"?t("반출 시험 기록","Recorded trial"):entryStop?t("마지막 허용 자세","Last permitted pose"):
    chapter==="helperUnrig"?t("안착 자세 유지","Hold set-down pose"):
    (chapter==="roomSettle"||chapter==="roomRelease")?(plan?.entryBlocked?t("별도 인계 후 안착 예시","Post-handoff set-down"):t("바닥 안착","Floor set-down")):
    placing?t("반입 경로 예시","Planned placement"):
    chapter==="dispatch"?t("출구 방향 정차 가정","Staged facing exit"):
    chapter==="departure"||chapter==="approach"?entrances[chapter==="departure"?from:to][Number(en)]:
    ["walkway","lobbyTurn","entryGap","levelGap","entrance","lobby","waitLift"].includes(chapter)?landing:
    road?km(route)+" · "+t("도로 경로","Road trace"):t("인계 가정","Illustration");
  return <>
    <div className={m.playHeader}>
      <button onClick={back}>{t("경로 변경","Edit route")}</button>
      <strong>{label(from,en)} – {label(to,en)}</strong>
    </div>
    <div className={s.journeyStage+" "+m.stage} ref={host} data-move-segment={segment}>
      <div ref={fixtureHost} className={m.replayScene} data-move-scene="fixture" data-active={!onRoute} aria-hidden={onRoute}/>
      <div className={m.replayScene} data-move-scene="route" data-active={onRoute} aria-hidden={!onRoute}>
        {!failed&&createElement("journey-viewer",{
        key:attempt,"data-metres":route.m,"data-alignment":alignment,"data-height-conflict":route.heightLimit!==null&&route.heights[truck]>route.heightLimit?"true":"false",
        "data-truck":data.fleet[truck].id,"data-ladder":ladder,"data-mode":"move","data-site":from,"data-destination":to,"data-time":routeTime,"data-zoom":magnification,"data-view":closeUp?"module":undefined,"aria-hidden":true,
        })}
      </div>
      {failed?<p role="alert">{t("이사 장면을 불러오지 못했습니다.","Unable to load the move.")}
        <button onClick={()=>{setFailed(false);setPlan(undefined);setFixture(undefined);setFixtureWide(false);setFixtureZoom(1);seek(0);setPlaying(true);retry(n=>n+1);}}>{t("다시 시도","Retry")}</button></p>:
        <>
        <div className={m.poster} data-ready={ready} aria-hidden={ready}>
          <Image unoptimized src={renderPath+from+"-start.webp"} fill alt="" loading="eager" fetchPriority="high"/>
          {!ready&&<p role="status">{t("체결과 이사 경로를 불러오는 중","Loading fastening and moving route")}</p>}
        </div>
        {ready&&!onRoute&&<>
          <div className={s.journeyStageLabel} role="status">{fixtureAction??actions[chapter][+en]}</div>
          <div className={s.journeySource}>{segment==="release"?t("안착 후 해제 기록 · v1.2.17","Supported release recording · v1.2.17"):
            t("크래들 체결 기록 · v1.2.17","Cradle fastening recording · v1.2.17")}</div>
          <div className={s.journeyCamera}>
            <button aria-pressed={fixtureWide} onClick={()=>{fixture?.wide(!fixtureWide);setFixtureWide(!fixtureWide)}}>
              {fixtureWide?t("체결부 보기","Fastener view"):t("시험대 전체 보기","Fixture overview")}
            </button>
            <button aria-label={t("축소","Zoom out")} onClick={()=>fixture&&setFixtureZoom(fixture.scale(.8))}><Minus size={16}/></button>
            <button onClick={()=>fixture&&setFixtureZoom(fixture.scale(0))}>{Math.round(fixtureZoom*100)}%</button>
            <button aria-label={t("확대","Zoom in")} onClick={()=>fixture&&setFixtureZoom(fixture.scale(1.25))}><Plus size={16}/></button>
          </div>
        </>}
        {ready&&plan&&onRoute&&<>
          {road&&<div className={m.road} style={{opacity}}>
            <MapView {...{from,to,map,en}} progress={ease(f)}/>
            <div className={m.mileage}>{(route.m*ease(f)/1000).toFixed(1)} / {km(route)}</div>
          </div>}
          <div className={s.journeyStageLabel} data-stop={!!stop||gateStop||!!entryStop} role="status">
            {reading?.event?(reading.event.id==="H01"?t("보행자 횡단","Pedestrian crossing"):t("반려견 횡단","Dog crossing"))+
              (reading.waiting?(routeTime<reading.event.clear?t(" · 정지"," · stopped"):t(" · 통로 확인"," · clearance check")):routeTime>=reading.event.resume?t(" · 주행 재개"," · resuming"):""):
              end?driveStatus(plan.drive,en):entryStop?t("침실 반입 중단 · 별도 인계","Bedroom entry blocked · Separate handoff"):gateStop?t("진입 중단 · 외부 인계","Access blocked · External handoff"):stop?t("간섭 전 정지 · 별도 인계 가정","Blocked · Separate handoff"):actions[chapter][Number(en)]}
          </div>
          <div className={s.journeySource}>{reading?.event?"P0 "+reading.event.id:caption}
            {reading?.error!=null&&<span className={m.errorValue}>{t("추종 오차","Tracking error")} {reading.error.toFixed(1)} mm</span>}
          </div>
          {!road&&<div className={s.journeyCamera}>
            {inRoom&&<button onClick={()=>setDetail(!detail)} title={detail?t("이사 장면 전체 보기","Show the whole room"):t("구동 모듈 가까이 보기","Inspect the drive module")}>
              {detail?t("전체 보기","Wide view"):t("모듈 보기","Close-up")}
            </button>}
            <button aria-label={t("축소","Zoom out")} disabled={magnification<=.6} onClick={()=>adjust(z=>Math.max(.6,z-.2))}><Minus size={16}/></button>
            <button onClick={()=>adjust(1)}>{Math.round(magnification*100)}%</button>
            <button aria-label={t("확대","Zoom in")} disabled={magnification>=2} onClick={()=>adjust(z=>Math.min(2,z+.2))}><Plus size={16}/></button>
          </div>}
        </>}
        </>}
    </div>
    <div className={s.replayControls}>
      <button disabled={!ready||failed} aria-label={playing?t("일시 정지","Pause"):t("재생","Play")} onClick={()=>{if(end) seek(0);setPlaying(!playing);}}>
        {playing?<Pause size={17}/>:<Play size={17}/>}
      </button>
      <button disabled={!ready||failed} aria-label={t("처음부터","Restart")} onClick={()=>{seek(0);setPlaying(true);}}><RotateCcw size={16}/></button>
      <input type="range" aria-label={t("이사 재생 위치","Move position")} min={0} max={duration} step="any" value={time}
        disabled={!ready||failed} onChange={e=>{setPlaying(false);seek(Number(e.target.value));}}/>
      <span className={s.journeyTime}>{timeLabel(time)} / {timeLabel(duration)}</span>
      <select aria-label={t("재생 속도","Speed")} value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
        {[.5,1,2,4].map(v=><option value={v} key={v}>{v}×</option>)}
      </select>
    </div>
    {ready&&!onRoute&&<p className={m.fixtureNote}>
      {segment==="release"?t("도착지의 안착 예시 뒤 시험대의 해제 기록으로 이어집니다.","The illustrated destination set-down is followed by the fixture release recording."):
        t("H1이 연결 바와 웨빙 끝단을 밀어 넣습니다. 구동기가 핀을 꽂고, 전동 너트가 웨빙을 당깁니다. 체결 후 선택한 단지의 반출 장면으로 이어집니다.","H1 pushes in the tie bar and webbing terminals. An actuator inserts the pins and a motorized nut tensions the webbing. The selected site's pickup scene follows fastening.")}
      {fixtureReadout&&<span>{t("웨빙 장력 왼쪽","Webbing tension left")} {fixtureReadout.leftTension.toFixed(1)} N · {t("오른쪽","right")} {fixtureReadout.rightTension.toFixed(1)} N</span>}
    </p>}
    {ready&&plan&&onRoute&&<FullMoveAutonomy
      en={en}
      capture={plan.capture}
      sense={plan.sense}
      time={routeTime}
      road={road}
      terrain={terrain!==null}
      actionLabel={a=>actions[a]?.[Number(en)]??a}
      jump={jumpRoute}
      displayTime={timeline.toMove}
      fromTime={timeline.clocks(0).routeTime}
      onSensorTrial={()=>{setPlaying(false);location.hash="live-trial"}}
    />}
    {ready&&plan&&onRoute&&<DriveReport drive={plan.drive} clock={routeTime} displayTime={timeline.toMove} en={en} gaps={route.gaps} alignment={alignment} ladder={ladder} pause={()=>setPlaying(false)}
      jump={jumpRoute}/>}
    {ready&&<div className={s.journeyChapters}>
      {jumps.map((id,i)=><button key={id} aria-current={time>=at(id)&&(!jumps[i+1]||time<at(jumps[i+1]))?"step":undefined}
        onClick={()=>seek(at(id)+(id==='road'||id.endsWith("Terrain")?1.4:0))}>{actions[id][Number(en)]}</button>)}
    </div>}
  </>;
}

function RouteBrief({from,to,en,vehicles}:Pair&{en:boolean;vehicles:Vehicles}) {
  const t=text(en),origin=site(from);
  const seconds=origin.crossingSeconds;
  const alternative=compact.cases[from as keyof typeof compact.cases];
  const access=to?profile(to).vehicles[vehicles.truck]:null;
  return <div className={m.brief} aria-live="polite" aria-atomic="true">
    <p>{t("다음 작업 단지를 골라보세요.","Choose your next job site.")}</p>
    <dl>
      <div>
        <dt>{t("침대 반출 예시","Bed example")} · {origin.doorWidthMm} mm</dt>
        <dd>{seconds!==null?seconds.toFixed(2)+t("초"," s"):t("기본형 정지","Standard rig stopped")}
          {seconds===null&&alternative?.passed&&<small>{t("좁은 차체 ","Compact ")}{alternative.rear.toFixed(2)}{t("초"," s")}</small>}
        </dd>
      </div>
      <div><dt>{t("출발지 승강기 모의시험","Pickup lift model")}</dt>
        <dd>{profile(from).passed[4]}/93<small>{t("B5 통과 품목","B5 items passed")}</small></dd></div>
      <div><dt>{t("도착지 트럭 접근","Delivery access")}</dt>
        <dd>{access?approach(access,en):t("도착지 선택","Choose destination")}</dd></div>
      <div><dt>{t("사다리차","Ladder truck")}</dt><dd>{t("사용 가정","Assumed")}<small>{t("필요 여부는 현장 확인","Verify on site")}</small></dd></div>
    </dl>
  </div>;
}

export default function FullMove({en,onRoute,initial,vehicles,setVehicles,inspect}:{vehicles:Vehicles;setVehicles:(v:Vehicles)=>void;inspect:(id:number)=>void;en:boolean;initial:Pair;onRoute:(pair:Pair)=>void}) {
  const t=text(en);
  const [map,setMap]=useState<Seoul>();
  const [attempt,retry]=useState(0);
  const [error,setError]=useState(false);
  const [from,setFrom]=useState(initial.from);
  const [to,setTo]=useState(initial.to);
  const [next,setNext]=useState<keyof Pair>("from");
  const [started,setStarted]=useState(false);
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
  function pick(id:string) {
    if (next==="from") {setFrom(id);setTo("");setNext("to");}
    else if (id!==from) {setTo(id);setNext("from");}
  }
  function change(on:boolean) {
    setStarted(on);
    panel.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  const blocked=[from,to].filter(id=>id&&site(id).indoor==="STOPPED");
  const condition=[from,to].filter(id=>id&&site(id).repositioned);
  const outside=[from,to].filter(id=>id&&(id==="apgujeong"||site(id).inbound[vehicles.truck]!=="clear"));
  return <div className={m.move} ref={panel}>
    {started&&map?<Player {...{en,map,from,to}} {...vehicles} back={()=>change(false)}/>:<>
      <RouteBrief {...{from,to,en,vehicles}}/>
      <div className={m.planner}>
        {map?<MapView {...{en,map,from,to,pick}}/>:<div className={m.loading} role="status">
          {error?<button onClick={()=>{setError(false);retry(i=>i+1);}}>{t("지도를 다시 불러오기","Retry map")}</button>:t("서울 지도 불러오는 중","Loading Seoul map")}
        </div>}
        {map&&<VehiclePicker inspect={inspect} en={en} vehicles={vehicles} change={setVehicles}/>}
        {map&&next==="to"&&<div className={m.tip} role="status">{t("도착지를 선택하세요","Choose your destination")}</div>}
      </div>
      <div className={m.form}>
        {(["from","to"] as const).map((field,i)=><div key={field} className={m.field} data-side={field}>
          {i===1&&<button className={m.swap} disabled={!to} aria-label={t("출발지와 도착지 바꾸기","Swap sites")} onClick={()=>{setFrom(to);setTo(from);setNext("from");}}>{t("바꾸기","Swap")}</button>}
          <label><span>{i?t("도착지","To"):t("출발지","From")}</span>
            <select value={i?to:from} onChange={e=>{
              if(i) setTo(e.target.value);else setFrom(e.target.value);
              setNext(!i&&!to?"to":"from");
            }}>
              {i===1&&!to&&<option disabled value="">{t("단지 선택","Select site")}</option>}
              {Object.keys(names).map(id=><option key={id} value={id} disabled={id===(i?from:to)}>{label(id,en)}</option>)}
            </select>
          </label>
        </div>)}
        <div className={m.depart}>
          <strong aria-live="polite">{route?km(route):"—"}</strong>
          <button disabled={!route} onClick={()=>change(true)}>{t("출발하기","Start move")}</button>
        </div>
      </div>
    </>}
    {route&&<div className={m.explainer}>
      {(blocked.length>0||outside.length>0||vehicles.truck<2)&&<span>{t("일부 구간 별도 인계","Separate handoff required")}</span>}
      <span>{t("침대 이사 예시 · v1.2.17 체결·해제 기록","Bed move example · v1.2.17 fastening and release replay")}</span>
      <Help floating label={t("이사 경로와 인계 조건","Route and transfer notes")}>
        <div className={m.notes}>
          <p>{t("v1.2.17 크래들 체결·해제 기록과 선택한 단지의 반출·운반·반입 예시를 같은 재생 시간축에 연결했습니다. 그 사이의 장비 인계와 선택한 단지의 연속 운반은 현장 검증 전입니다.","The v1.2.17 cradle fastening and release recordings share a playback timeline with the selected site's pickup, transport, and placement. The equipment handoffs and continuous operation at the site still await field verification.")}</p>
          <p>{t("1.2.7에서 가구 93종을 출발지 승강기 모델로 시험했습니다. B5는 회전 경로와 하중 배분을 함께 정합니다. 도착지에서 차량 높이가 기준을 넘는 경우의 수를 표시합니다. 방배는 주차장 자료, 타워팰리스는 가정한 높이입니다. 실제 진입 여부는 미확인입니다.","Revision 1.2.7 tests 93 items in the pickup lift model. B5 jointly plans turning and load distribution. Delivery checks count height conflicts with parking references at Bangbae or assumed heights at Tower Palace. Access is unverified.")}</p>
          <strong>{t("침대와 매트리스","Bed and mattress")} · 68.96 kg</strong>
          <p>{t("반출 시간은 건조 조건에서 시험 시작부터 운반 장치 후단이 방문 중심선을 넘을 때까지입니다. 본편은 기본형으로 재생합니다. 좁은 차체는 별도 시험이며 전체 이사 시간과 인원 절감은 현장에서 확인해야 합니다.","Pickup time runs from the start of the dry-floor trial until the rear crosses the bedroom doorway centreline. Playback uses the standard rig. The compact rig was tested separately. Total job time and staffing changes require field data.")}</p>
          <p>{t("실내 마감은 단지별 모델의 재질표를 따릅니다. 은마의 마루는 구정 텍스처 125 스테디 오크를 사용한 리모델링 사례를 참고했습니다. 무늬와 광택은 예시이며 개별 세대의 실제 마감은 확인되지 않았습니다.","Interior finishes follow the individual model schedules. Eunma references a renovation using Gujung Texture 125 Steady Oak. Grain and gloss are illustrative. Actual finishes in individual homes are unverified.")}</p>

      {blocked.length>0&&<p className={m.warning}>{blocked.map(id=>label(id,en)).join(" · ")} {t("침실 시험은 간섭 전에 멈췄습니다. 해당 구간은 마지막 허용 자세에서 별도 인계를 가정합니다.","The bedroom trial stopped before contact. A separate handoff at the last permitted pose is assumed.")}</p>}
      {outside.length>0&&<p className={m.warning}>{outside.map(id=>label(id,en)).join(" · ")} {t("기준 진입 시험에서 막혔거나 차단기가 닫힌 곳은 외부 인계를 가정합니다.","External handoff is assumed for a blocked trial or a closed barrier.")}</p>}
      <p>{vehicles.ladder==="06"?"HR250N-P25P0":"PE-450"} · {(en?englishNames:koreanNames)[vehicles.truck]}{vehicles.truck<2&&t(" · 세운 침대는 후문에 걸려 적재와 하차를 별도 인계로 처리합니다."," · Separate handoffs replace loading and unloading because the bed cannot clear the rear door.")}</p>
      <p>{t("서울 지도는 0.1.0, 단지 지형과 출입구는 0.5.6 자료를 사용합니다. 출입구 주변 주행은 예시이며 실제 통과 여부는 현장 확인이 필요합니다.","The map uses Seoul 0.1.0 and the sites and entrances use 0.5.6. The drives illustrate the approaches. Actual clearance requires site verification.")}</p>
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

          <p>{t("사다리차 하강은 원본 관절 기록에 가상 받침판과 승강대를 더한 예시입니다. 06·07의 창 정렬 시험은 48건 모두 기준을 충족하지 못했습니다. 별도 하강 기록은 사다리차 탭에서 볼 수 있습니다.","The ladder uses recorded joints with an illustrative deck and lift. None of the 48 window alignment trials met the target. See Ladder trucks for recorded descents.")}</p>
        </div>
      </Help>
    </div>}
  </div>;
}
