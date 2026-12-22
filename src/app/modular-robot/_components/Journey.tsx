"use client";

import {createElement, useCallback, useEffect, useRef, useState} from "react";
import {AnimatePresence, motion, useReducedMotion} from "framer-motion";
import {ChevronDown, Minus, Pause, Play, Plus, RotateCcw} from "lucide-react";
import bench from "../../../../public/modular-robot/journey/bench-summary.json";
import sites from "../../../../public/modular-robot/apartments/index.json";
import s from "../robot.module.css";
import Truck122 from "./Truck122";
import {SelfPickup} from "./SelfPickup";
import FullMove, {RenderPreview} from "./FullMove";
import release from "../_data/current";
import Hardware128 from "./Hardware128";
import LivePanel from "./LiveTrial";
import Study1211 from "./Study1211";
import Study1210 from "./Study1210";
import Study129 from "./Study129";
import Study128 from "./Study128";
import Study127 from "./Study127";
import Study126, {type Topic} from "./Study126";
import z from "./study.module.css";
import c from "./experience.module.css";
import Help from "./Help";
import Mechanics from "./Mechanics";
import Products from "./Products";
import Apartment3D from "./Apartment3D";

type Item = {id:number; name:string; sku:string; category:string; mesh_size_m:[number,number,number]; mass_kg:number|null};
type Trial = {yaw_deg:number; samples:number; first_block:{segment:number;geom:string;position_m:number[]}|null};
type Mode = "room" | "elevator" | "reference";
type Showcase = "through" | "replay" | "catalog";
type Pair = {from:string;to:string};
type Leg = "origin" | "road" | "destination";
type IndoorRecord = {
  passed:boolean; frames:number; shift:number[]; unsupportedMs:number; width:number|null; gap:number;
  rear:number|null; obstruction:string|null;
};
type Plan = {
  duration:number; times?:number[]; status?:"clear"|"blocked"|"start"|"road"; obstruction?:string; trials?:Trial[];
  chapters?:{action:string;time:number}[]; record?:IndoorRecord; frames:number;
  exits:number; total:number; bench:{passed:number;count:number};
};
type Pose = {action:string; tilt:number; width?:number; height?:string; source?:"record"|"model"|"reverse"};
const base = "/modular-robot/journey/";

// Fold the copy without moving a frame the visitor is already looking at.
// During the CSS layout transition ResizeObserver compensates before paint;
// any intentional scrolling immediately hands the viewport back to the visitor.
function pinDisplayedFrame(section:HTMLElement, intro:HTMLElement, frame:HTMLElement) {
  const rect=frame.getBoundingClientRect();
  if(rect.top<-20||rect.top>innerHeight*.75||rect.bottom<=0)return ()=>{};
  const top=rect.top,oldAnchor=section.style.getPropertyValue("overflow-anchor"),oldPriority=section.style.getPropertyPriority("overflow-anchor");
  let stopped=false, raf=0, timer=0;
  section.style.setProperty("overflow-anchor","none");
  const align=()=>{
    if(stopped||!frame.isConnected)return;
    const delta=frame.getBoundingClientRect().top-top;
    if(Math.abs(delta)>.45)window.scrollBy({top:delta,behavior:"instant"});
  };
  const observer=new ResizeObserver(align);
  const stop=()=>{
    if(stopped)return;
    stopped=true;observer.disconnect();cancelAnimationFrame(raf);clearTimeout(timer);
    window.removeEventListener("wheel",stop,true);window.removeEventListener("touchmove",stop,true);
    window.removeEventListener("keydown",key,true);intro.removeEventListener("transitionend",end);
    if(oldAnchor)section.style.setProperty("overflow-anchor",oldAnchor,oldPriority);
    else section.style.removeProperty("overflow-anchor");
  };
  const key=(event:KeyboardEvent)=>{
    const onControl=event.target instanceof Element&&!!event.target.closest("button, input, select, textarea, summary, a[href], [contenteditable]");
    if(!onControl&&["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(event.key))stop();
  };
  const end=(event:TransitionEvent)=>{
    if(event.target===intro&&event.propertyName==="margin-bottom"){align();stop();}
  };
  window.addEventListener("wheel",stop,{capture:true,passive:true});
  window.addEventListener("touchmove",stop,{capture:true,passive:true});
  window.addEventListener("keydown",key,true);
  intro.addEventListener("transitionend",end);
  observer.observe(intro);
  raf=requestAnimationFrame(align);
  timer=window.setTimeout(()=>{align();stop();},window.matchMedia("(prefers-reduced-motion: reduce)").matches?180:2200);
  return stop;
}


export default function Journey({lang,scene,pair,onRoute}:{lang:"ko"|"en";scene?:{site:string;frame:number};pair:Pair;onRoute:(pair:Pair)=>void}) {
  const en = lang === "en";
  const t = (ko:string, english:string) => en ? english : ko;
  const reduce = useReducedMotion();
  const [showcase,setShowcase] = useState<Topic|Showcase|"hands"|"pickupDrop"|"live"|"legacy129"|"legacy128"|"legacy127"|"legacy"|"legacyProducts"|"truck"|"move"|"previous"|"ladder"|"wheel">(scene?"replay":"hands");
  const [replayVisible,setReplayVisible]=useState(false);
  const introHidden=showcase==="move"&&replayVisible;
  const [hardware,setHardware] = useState(!!scene);
  const [recordSite,setRecordSite] = useState(scene?.site??"apgujeong");
  const [initialFrame,setInitialFrame] = useState(scene?.frame??1);
  const [vehicles,setVehicles]=useState({truck:2,ladder:"07"});
  const [preview,setPreview]=useState(3);
  const menu = useRef<HTMLDivElement>(null);
  const journey=useRef<HTMLElement>(null);
  const replayFlag=useRef(false),unpin=useRef<()=>void>(null);
  const showReplay=useCallback((visible:boolean)=>{
    if(replayFlag.current===visible)return;
    replayFlag.current=visible;unpin.current?.();
    const section=journey.current,intro=menu.current,frame=section?.querySelector<HTMLElement>("[data-move-phase]");
    if(section&&intro&&frame)unpin.current=pinDisplayedFrame(section,intro,frame);
    setReplayVisible(visible);
  },[]);
  useEffect(()=>()=>unpin.current?.(),[]);

  const modeMenu = useRef<HTMLDetailsElement>(null);
  const modeToggle = useRef<HTMLElement>(null);
  const modes = [
    ["hands",t("자동 인수와 배치","Automatic pickup")],
    ["move",t("단지 간 이사 예시 · 이전 설계","Site-to-site example · earlier design")],
    ["pickupDrop",t("상·하차 3D","Pickup & Drop 3D")],
    ["live",t("실시간 시험","Live trial")],
    ["runs",t("구간별 시험","Trial replays")],
    ["products",t("가구 100종","100 items")],
    ["fleet",t("트럭·사다리차","Vehicles")],
    ["sites",t("단지·서울","Sites and Seoul")],
    ["hardware",t("기구·배선","Hardware")],
  ] as const;
  useEffect(()=>{
    const reveal=()=>{
      if(scene)return;
      if(location.hash==="#auto-pickup"){
        setShowcase("hands");
        requestAnimationFrame(()=>journey.current?.scrollIntoView({block:"start"}));
        return;
      }
      if(location.hash==="#moving-journey"){
        setShowcase("move");
        return;
      }
      if(location.hash!=="#live-trial")return;
      setShowcase("live");
      requestAnimationFrame(()=>menu.current?.scrollIntoView({block:"start"}));
    };
    reveal();
    window.addEventListener("hashchange",reveal);
    window.addEventListener("robot-reveal",reveal);
    return ()=>{window.removeEventListener("hashchange",reveal);window.removeEventListener("robot-reveal",reveal)};
  },[scene]);
  useEffect(()=>{if (scene) menu.current?.scrollIntoView();},[scene]);
  useEffect(()=>{if(showcase!=="move"){unpin.current?.();replayFlag.current=false;setReplayVisible(false);}},[showcase]);
  return <section id="moving-journey" ref={journey} className={c.journey} tabIndex={-1}
    aria-labelledby={introHidden?undefined:"journey-title"} aria-label={introHidden?t("이사 전 과정","Full move"):undefined}>
    <span id="auto-pickup" className={c.pickupAnchor} aria-hidden="true"/>
    <div className={c.stageTitle} ref={menu} data-move-intro-hidden={introHidden}>
      <div className={c.stageHeading} data-move-intro-title aria-hidden={introHidden}>
        <div className={c.stageCopyInner}>
          <h2 id="journey-title">{showcase==="hands"?<>{t("가구를 잡고","From first grip")}<br/>{t("내려놓기까지","to final release")}</>:<>{t("이사 전 과정을","Follow the move")}<br/>{t("미리 살펴보세요","from door to door")}</>}</h2>
        </div>
      </div>
      <div className={c.stageTools}>
        <div className={c.stageDescription} data-move-intro-copy aria-hidden={introHidden}>
          <div className={c.stageCopyInner}>
            <p>{showcase==="hands"?t("사람은 물건과 놓을 곳만 지정합니다. 들소가 직접 가구를 잡아 옮기고 받침까지 회수하는 시뮬레이션입니다.","Choose the item and its destination. In the simulation Deulso grips, carries, releases and retrieves its own tools."):t("가구와 두 단지를 고르세요. 인양부터 차량 이동과 도착지 배치까지 장면별로 살펴볼 수 있습니다.","Pick a load and two sites to follow each step from lifting to placement.")}</p>
          </div>
        </div>
        <div className={c.stageControls}>
          <details className={c.modeMenu} ref={modeMenu}>
            <summary ref={modeToggle}>{t("시뮬레이션 선택","Choose a simulation")}<ChevronDown size={16} aria-hidden="true"/></summary>
            <div className={c.tabs} role="group" aria-label={t("시뮬레이션 선택","Simulation")}>
              {modes.map(([value,label])=>
                <button key={value} type="button" aria-pressed={showcase===value} onClick={()=>{
                  if(value==="live"||value==="move"||value==="hands"||["#auto-pickup","#live-trial","#moving-journey"].includes(location.hash))
                    history.replaceState(null,"",value==="live"?"#live-trial":value==="move"?"#moving-journey":value==="hands"?"#auto-pickup":location.pathname+location.search);
                  setHardware(false);setInitialFrame(1);setPreview(vehicles.truck+1);setShowcase(value);
                  if(modeMenu.current)modeMenu.current.open=false;
                  modeToggle.current?.focus({preventScroll:true});
                }}>{label}</button>)}
            </div>
          </details>
          <Help floating label={t("시뮬레이션 이용 안내","Simulation guide")}>
            {showcase==="hands"?<p>{t("물건과 놓을 곳을 선택하세요. 평지 운반은 세 거리 중 하나를, 트럭 왕복은 1 m를 시험했습니다. 시간 막대와 구간 이름으로 시점을 고르고 집게 단면에서 받침과 패드가 닿는 부분을 살펴보세요. 재생 속도를 바꿔도 물리 기록은 같습니다.","Choose an item and placement distance. The floor tests cover three distances, truck trials use 1 m. Seek by time or chapter, then use Grip section to see the support surfaces. Playback speed does not affect the physics record.")}</p>:<>
            <p>{t("서울 지도에서 출발지와 도착지를 차례로 누른 뒤 출발하세요. 3D 화면은 드래그해 돌려 볼 수 있습니다.","Choose two sites in Seoul, then start the move. Drag to rotate a 3D view.")}</p>
            <p>{t("침대는 체결과 인양 기록을 사용합니다. 다른 10종은 가구 치수에 따라 승강기와 창을 선택하는 동작 예시입니다. 기록과 예시의 적용 범위는 ‘경로와 시험 조건’에 나옵니다. 상·하차 3D와 실시간 시험에서는 개별 작업을 더 자세히 살펴볼 수 있습니다.","Bed playback includes fastening and lifting records. The other ten items illustrate lift or window transfers based on dimensions. Route and trial notes describe which records and illustrations the replay uses. Pickup & Drop 3D and Live trial give a closer look at individual tasks.")}</p></>}
            <p>{t("형상 자료","Model sources")} · {t("가구","Furniture")} 0.19 · {t("워시타워 외장","WashTower finish")} 0.20.0 · {t("단지 외관과 조경","Site exteriors and landscaping")} 0.6.0 / 0.7.0 · {t("이전 진입로","Legacy driveways")} 0.5.6 · {t("차량","Fleet")} 0.9.0 · {t("서울","Seoul")} 0.1.0</p>
          </Help>
        </div>
      </div>
    </div>
    <AnimatePresence initial={false} mode="wait">
    <motion.div key={showcase} initial={{opacity:0,y:reduce?0:5}} animate={{opacity:1,y:0}} exit={{opacity:0}}
      transition={{duration:reduce?0:.25,ease:[.25,.1,.25,1]}}>
    {showcase==="hands"?<SelfPickup en={en} onArchive={()=>{
        history.replaceState(null,"","#moving-journey");setShowcase("move");journey.current?.scrollIntoView({block:"start"});
    }}/>:showcase==="move" ? <FullMove en={en} onRoute={onRoute} onReplayVisible={showReplay} initial={pair} vehicles={vehicles} setVehicles={setVehicles}
      inspect={id=>{setPreview(id);setShowcase("fleet");menu.current?.scrollIntoView({block:"start"})}}/> :
      showcase==="pickupDrop"?<Study1211 en={en} initialTab="pickup" /> :
      showcase==="runs"?<Study1210 en={en} initialSite={pair.from}/> :
      showcase==="live"?<LivePanel en={en} initialSite={pair.from}/> :
      showcase==="legacy129"?<Study129 en={en} initialSite={pair.from}/> :
      showcase==="legacy128"?<Study128 en={en} initialSite={pair.from}/> :
      showcase==="legacy127"||showcase==="products"?<Study127 key={showcase} product={showcase==="products"} en={en} initialSite={pair.from}/> :
      showcase==="legacy"||showcase==="legacyProducts"?<Study126 key={showcase} topic={showcase==="legacy"?"runs":"products"} en={en} initialSite={pair.from} initialVehicle={vehicles.truck+1}/> :
      showcase==="hardware"?<Hardware128 en={en} initial="mount"/> :
      showcase==="fleet"||showcase==="sites"?
        <Study126 key={showcase} topic={showcase} en={en} initialSite={pair.from} initialVehicle={showcase==="fleet"?preview:vehicles.truck+1}/> :
      showcase==="ladder"||showcase==="wheel"?<Mechanics key={showcase} en={en} wheel={showcase==="wheel"}/> : showcase==="previous" ? <Products en={en}/> : showcase==="truck" ? <Truck122 en={en} selected={recordSite} setSelected={setRecordSite} onIndoor={()=>{
      setShowcase("replay");menu.current?.scrollIntoView();
    }}/> : <ReplayPanel key={showcase+String(hardware)} {...{lang,showcase,recordSite,setRecordSite,initialFrame,hardware}}/>}
    {showcase!=="move"&&<details className={z.archive}>
      <summary>{t("이전 버전 비교","Previous versions")}</summary>
      <div className={z.links}>
        <button onClick={()=>{setShowcase("legacy129");menu.current?.scrollIntoView()}}>1.2.9 · {t("승강기 진입·H1 탐색","Lift entry and H1 search")}</button>
        <button onClick={()=>{setShowcase("legacy128");menu.current?.scrollIntoView()}}>1.2.8 · {t("옷장 후진·탐색·트럭 접근","Reversing, search and truck approach")}</button>
        <button onClick={()=>{setShowcase("legacy127");menu.current?.scrollIntoView()}}>1.2.7 · {t("승강기 진입 비교","Lift comparisons")}</button>
        <button onClick={()=>{setShowcase("legacy");menu.current?.scrollIntoView()}}>1.2.6 · {t("구간별 시험","Trial replays")}</button>
        <button onClick={()=>{setShowcase("legacyProducts");menu.current?.scrollIntoView()}}>1.2.6 · {t("제품별 시험","Item trials")}</button>
        {(["truck","ladder","replay","wheel","previous"] as const).map((value,i)=>
          <button key={value} onClick={()=>{setShowcase(value);setHardware(false);menu.current?.scrollIntoView()}}>
            {["1.2.4","1.2.5","1.2.5","1.2.5","1.2.4"][i]} · {[t("트럭 진입·하역","Truck access"),t("사다리차","Ladder trucks"),
              t("침실 반출 9곳","Nine bedroom trials"),t("구동 휠","Drive wheel"),t("가구 100종 경로 검사","100-item route test")][i]}
          </button>)}
        <button onClick={()=>{setShowcase("catalog");menu.current?.scrollIntoView();}}>v1.2.0 · {t("가구별 경로","Furniture routes")}</button>
        <button onClick={()=>{setShowcase("through");menu.current?.scrollIntoView();}}>v1.2.1 · {t("방배에서 한남까지","Bangbae to Hannam")}</button>
      </div>
    </details>}
    </motion.div>
    </AnimatePresence>
  </section>;
}

export function ReplayPanel({lang,showcase,recordSite,setRecordSite,initialFrame,hardware,study=false}:{
  lang:"ko"|"en";showcase:Showcase;recordSite:string;setRecordSite:(id:string)=>void;initialFrame:number;hardware:boolean;study?:boolean;
}) {
  const en = lang==="en";
  const t = (ko:string, english:string) => en ? english : ko;
  const [benchOpen,setBenchOpen] = useState(false);
  const [benchTime,setBenchTime] = useState(0);
  const [items,setItems] = useState<Item[]>([]);
  const [itemId,setItemId] = useState(3);
  const item = items.find(entry=>entry.id===itemId);
  const [origin,setOrigin] = useState("bangbae_grand_xi");
  const [destination,setDestination] = useState("onebailey");
  const [door,setDoor] = useState(1);
  const [direction,setDirection] = useState(0);
  const [mode,setMode] = useState<Mode>("room");
  const [compact,setCompact]=useState(false);
  const narrow=compact&&!hardware&&["onebailey","jamsil"].includes(recordSite);
  const folder=hardware?"v122":narrow?"v125/compact":"v125";
  const [speed,setSpeed] = useState(1);
  const catalog = showcase==="catalog";
  const [leg,setLeg] = useState<Leg>("origin");
  const [elapsed,setElapsed] = useState(0);
  const [playing,setPlaying] = useState(false);
  const [plan,setPlan] = useState<Plan>();
  const [pose,setPose] = useState<Pose>();
  const [overhead,setOverhead] = useState(false);
  const [zoom,setZoom] = useState(1);
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const startFrame=useRef(initialFrame);
  const site = catalog ? (leg==="destination" ? destination : origin) : recordSite;
  const road = catalog && leg==="road";
  const reference = !road && mode==="reference";
  const inbound = leg==="destination" && !reference;
  const duration = plan?.duration ?? 0;
  const name = (id:string) => en ? id.replaceAll("_"," ") : sites.sites.find(site=>site.id===id)?.name ?? id;
  const actions:Record<string,string> = {
    window:t("창호 통과","Window transfer"),table:t("창턱 높이 맞춤","Sill lift"),ladder:t("사다리차 하강","Ladder descent"),
    loading:t("트럭 적재","Truck loading"),gate:t("리프트 게이트","Tail lift"),unload:t("하차","Unloading"),
    lobby:t("1층 로비","Ground lobby"),boarding:t("승강기 탑승","Boarding"),doors:t("승강기 문","Elevator doors"),
    elevator:t("승강기 상승","Elevator ascent"),exit:t("승강기 하차","Leaving elevator"),entrance:t("현관 통과","Apartment entry"),
    align:t("위치 정렬","Alignment"),arrival:t("침실 반입","Bedroom entry"),placed:t("배치 완료","Placed"),
    steer:t("조향","Steering"),park:t("정렬","Settling"),align_door:t("방문 정렬","Door alignment"),
    align_depth:t("회전 공간 확보","Positioning"),through_door:t("방문 통과","Bedroom doorway"),
    lift:t("인양","Lift"), tilt:t("기울이기","Tilting"), move:t("이동","Moving"), turn:t("방향 전환","Turning"),
    passage:t("문 통과 중","In doorway"),
    restore:t("수평 복원","Returning to level"), lower:t("내리기","Lowering"),
    clear:t("경로 도달","Route complete"), blocked:t("간섭 전 정지","Stopped before contact"),
    start:t("출발 공간 부족","Insufficient starting space"), road:t("차량 이동","Road transport"),
  };

  useEffect(() => {
    if (!catalog) return;
    const controller = new AbortController();
    fetch(base+"catalog.json",{signal:controller.signal})
      .then(response=>{
        if (!response.ok) throw new Error("Catalog unavailable");
        return response.json();
      })
      .then(data=>{if (!controller.signal.aborted) setItems(data);})
      .catch(()=>{if (!controller.signal.aborted) setError(true);});
    return () => controller.abort();
  },[retry,catalog]);

  useEffect(() => {
    const el = host.current;
    const loaded = (e:Event) => {
      const next=(e as CustomEvent<Plan>).detail;
      setPlan(next);
      if (startFrame.current>1) setElapsed(next.times?.[startFrame.current-1]??0);
      startFrame.current=1;
    };
    const moved = (e:Event) => setPose((e as CustomEvent<Pose>).detail);
    const failed = () => {setPlaying(false);setPlan(undefined);setError(true);};
    el?.addEventListener("journey-ready",loaded);
    el?.addEventListener("journey-pose",moved);
    el?.addEventListener("journey-error",failed);
    let script = document.querySelector<HTMLScriptElement>("script[data-journey-viewer]");
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.src = "/modular-robot/journey-viewer.js?v=1226&fix=arrival";
      script.dataset.journeyViewer = "true";
      script.onerror = () => {script?.remove();failed();};
      document.body.append(script);
    }
    return () => {
      el?.removeEventListener("journey-ready",loaded);
      el?.removeEventListener("journey-pose",moved);
      el?.removeEventListener("journey-error",failed);
    };
  },[retry]);

  useEffect(() => {
    if (!playing || !duration) return;
    let frame:number;
    let prev:number|undefined;
    let last = elapsed;
    const tick = (now:number) => {
      if (prev !== undefined) last = Math.min(duration,last+speed*Math.min(.1,(now-prev)/1000));
      prev = now;
      setElapsed(last);
      if (last < duration) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Capture the position at play/resume, without restarting the clock on each frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing,duration,speed]);

  function reset(autoplay = false) {
    setElapsed(0);
    setPlaying(autoplay && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function reload(autoplay = false) {
    setPlan(undefined);
    setPose(undefined);
    setError(false);
    reset(autoplay);
  }
  const trial = plan?.trials?.[direction];
  const record = plan?.record;
  const dimension = item?.mesh_size_m.map(value=>Math.round(value*1000)).join(" × ");
  const bedroom = t("침실","Bedroom");
  const outside = mode==="room" ? t("거실","Living room") : t("승강기","Elevator");
  const route = inbound ? outside+" → "+bedroom : bedroom+" → "+outside;
  const times=plan?.times;
  const frame=times ? Math.max(0,times.findIndex((time,i)=>i===times.length-1 || (time+times[i+1])/2>elapsed)) : 0;
  return <>
    {showcase==="through"&&<div className={s.journeySummary}>
      <h3>v1.2.1 · {t("방배그랑자이 → 한남더힐","Bangbae Grand Xi → Hannam The Hill")}</h3>
      <p>{t("침대와 매트리스 68.96 kg · 12 m 높이에서 사다리차로 내려와 승강기로 3.2 m 올라갑니다.","Bed and mattress, 68.96 kg · Descend from 12 m by ladder truck and rise 3.2 m by elevator.")}</p>
    </div>}
    {showcase==="through"&&<p className={s.latestNote}>{t("기존 연결 예시입니다. v1.2.2에서는 방배 기준 경로의 트럭 5종이 모두 정지했고, 침실부터 트럭까지 연속 운반은 시험하지 않았습니다.","Earlier illustration. All five reference approaches stopped at Bangbae in v1.2.2. Bedroom-to-truck transport was not tested end to end.")}</p>}
    {catalog&&<p className={s.latestNote}>{t("v1.2.0 비교 자료 · 단지 0.4.2","v1.2.0 comparison · Sites 0.4.2")}</p>}
    {showcase==="replay"&&hardware&&<p className={s.latestNote}>{t("외피 설계와 연결된 v1.2.2 기록입니다. 위의 침실 반출 탭에서 최신 기록을 엽니다.","Hardware-linked v1.2.2 recording. Choose the bedroom tab above for the latest trials.")}</p>}
    {showcase==="replay"&&<div className={s.journeySelectors}>
      <label>{t("침실 반출 시험","Bedroom exit trial")}
        <select value={recordSite} onChange={e=>{startFrame.current=1;setCompact(false);setRecordSite(e.target.value);reload();}}>
          {release.sites.map(entry=><option key={entry.site} value={entry.site}>{name(entry.site)}</option>)}
        </select>
      </label>
      {!hardware&&["onebailey","jamsil"].includes(site)&&<label>{t("차체","Chassis")}
        <select value={narrow?"compact":"dry"} onChange={e=>{startFrame.current=frame+1;setCompact(e.target.value==="compact");reload()}}>
          <option value="dry">{t("기본형 · 380 mm 열 간격","Standard · 380 mm spacing")}</option>
          <option value="compact">{t("좁은 차체 · 338 mm 열 간격","Compact · 338 mm spacing")}</option>
        </select>
      </label>}
      {!hardware&&!narrow&&<RenderPreview en={en} id={site} pause={()=>setPlaying(false)}
        seek={times?.[556]!=null?()=>setElapsed(times[556]):undefined}/>}
    </div>}
    {catalog&&<><div className={s.journeyShelf} aria-label={t("가구 선택","Choose furniture")}>
      {items.map(entry=><button key={entry.id} aria-pressed={entry.id===item?.id} onClick={()=>{
        if (entry.id===itemId) reset(true);
        else {setItemId(entry.id);reload(true);}
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={base+`furniture-${entry.id}.webp`} alt="" width="180" height="180" loading="lazy" />
        <span>{entry.name}</span>
        <small>{entry.category}</small>
      </button>)}
    </div>
    <div className={s.filter} aria-label={t("구간 선택","Choose leg")}>
      {(["origin","road","destination"] as const).map((value,i)=>
        <button key={value} aria-pressed={leg===value} onClick={()=>{
          if (leg!==value) {setLeg(value);reload();}
        }}>
          {[t("출발지","Origin"),t("차량 이동 예시","Road illustration"),t("도착지","Destination")][i]}
        </button>)}
    </div>
    {!road&&<div className={s.journeySelectors}>
      <label>{t("단지","Site")}
        <select value={site} onChange={e=>{(leg==="origin"?setOrigin:setDestination)(e.target.value);reload();}}>
          {sites.sites.map(site=><option key={site.id} value={site.id}>{name(site.id)}</option>)}
        </select>
      </label>
      <label>{t("경로","Route")}
        <select value={mode} onChange={e=>{setMode(e.target.value as Mode);reload();}}>
          <option value="room">{leg==="origin"?t("침실 → 거실","Bedroom → Living room"):t("거실 → 침실","Living room → Bedroom")}</option>
          <option value="elevator">{leg==="origin"?t("침실 → 승강기","Bedroom → Elevator"):t("승강기 → 침실","Elevator → Bedroom")}</option>
          <option value="reference">{t("수평 운반 시험 기록","Recorded level trial")}</option>
        </select>
      </label>
      <label>{t("문 배치","Door position")}
        <select value={door} onChange={e=>{setDoor(Number(e.target.value));reload();}}>
          <option value="0">{t("원본 배치","As shipped")}</option>
          <option value="1">{t("90° 열림","Open 90°")}</option>
          <option value="2">{t("0° 닫힘","Closed 0°")}</option>
        </select>
      </label>
      {reference&&<label>{t("가구 방향","Furniture orientation")}
        <select value={direction} onChange={e=>{setDirection(Number(e.target.value));reload();}}>
          <option value="0">{t("기준 방향","Original orientation")}</option>
          <option value="1">{t("직각 방향","+90° orientation")}</option>
        </select>
      </label>}
    </div>}</>}
    <div ref={host} className={s.journeyStage}>
      {(!catalog||item)&&!error&&createElement("journey-viewer", {
        key:[folder,showcase,itemId,site,leg,door,mode,direction,retry].join("-"),
        "data-release":folder,"data-item":itemId,"data-site":site,"data-door":door,"data-mode":catalog?(road?"road":mode):showcase,
        "data-time":elapsed,"data-direction":direction,"data-inbound":String(inbound),
        "data-dimensions":JSON.stringify(item?.mesh_size_m),"data-view":overhead?"plan":"follow","data-zoom":zoom,
        "aria-hidden":true,
      })}
      {!plan&&!error&&<p role="status">{t("3D 장면을 불러오는 중","Loading 3D scene")}</p>}
      {error&&<p role="alert">{t("3D 장면을 열지 못했습니다.","Unable to open the 3D scene.")} <button onClick={()=>{reload();setRetry(n=>n+1);}}>{t("다시 시도","Retry")}</button></p>}
      {plan&&pose&&<>
        <div className={s.journeyStageLabel} data-stop={pose.action==="blocked"||pose.action==="start"}>
          {actions[pose.action]}{!catalog ? ` · ${pose.tilt}°` : !road&&!reference&&pose.width ? ` · ${pose.tilt}° · ${pose.width} mm` : ""}
          {pose.height && ` · ${pose.height} m`}
        </div>
        {pose.source&&<div className={s.journeySource}>{pose.source==="record"?t("시험 기록","Recorded trial"):pose.source==="reverse"?t("시험 기록 역재생","Reversed trial"):t("가정 경로","Illustrative path")}</div>}
        <div className={s.journeyCamera}>
          {!road&&<button onClick={()=>{setOverhead(!overhead);setZoom(1);}}>{overhead?t("가구 추적","Follow"):t("위에서 보기","Top view")}</button>}
          <button aria-label={t("축소","Zoom out")} disabled={zoom<=.65} onClick={()=>setZoom(v=>Math.max(.65,v-.15))}><Minus size={16}/></button>
          <button aria-label={t("확대","Zoom in")} disabled={zoom>=1.8} onClick={()=>setZoom(v=>Math.min(1.8,v+.15))}><Plus size={16}/></button>
        </div>
      </>}
    </div>
    <div className={s.replayControls}>
      <button disabled={!duration} aria-label={playing&&duration?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{
        if (elapsed>=duration) setElapsed(0);
        setPlaying(!playing);
      }}>{playing&&duration?<Pause size={18}/>:<Play size={18}/>}</button>
      <input type="range" min="0" max={duration||1} step="any" value={elapsed} disabled={!duration} onChange={e=>{setPlaying(false);setElapsed(Number(e.target.value));}} aria-label={t("재생 위치","Playback position")} />
      <span className={s.journeyTime}>{elapsed.toFixed(1)} / {duration.toFixed(1)} s</span>
      <select aria-label={t("재생 속도","Speed")} value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
        {[.5,1,2,4].map(v=><option value={v} key={v}>{v}×</option>)}
      </select>
      <button disabled={!duration} aria-label={t("처음으로","Reset")} onClick={()=>reset()}><RotateCcw size={16}/></button>
    </div>
    {times&&<div className={s.journeyChapters}>
      <button disabled={frame===0} onClick={()=>{setPlaying(false);setElapsed(times[frame-1]);}}>{t("이전 프레임","Previous frame")}</button>
      <span>{frame+1} / {times.length} · {(times[frame]*5).toFixed(2)} s</span>
      <button disabled={frame===times.length-1} onClick={()=>{setPlaying(false);setElapsed(times[frame+1]);}}>{t("다음 프레임","Next frame")}</button>
    </div>}
    {plan?.chapters&&plan.chapters.length>0&&<div className={s.journeyChapters}>
      {plan.chapters.map(c=><button key={c.action} onClick={()=>{setPlaying(false);setElapsed(c.time);}}>{actions[c.action]}</button>)}
    </div>}
    {showcase==="through"&&<p className={s.latestNote}>
      {t("방배 침실 반출은 v1.2.1 시뮬레이션 기록입니다. 한남 침실 반입은 해당 단지의 반출 기록을 거꾸로 재생합니다. 사이 구간은 창짝을 빼고 승강대와 문턱 경사판을 설치한 것으로 가정했습니다. 차량과 도로, 하층 외관은 개략 모델입니다.","Bangbae bedroom exit uses the recorded v1.2.1 simulation. Hannam entry reverses its exit run. The connecting route assumes a removed sash, lifting table and threshold ramps. Vehicles, road and lower façade are schematic.")}
    </p>}
    {showcase==="replay"&&plan&&record&&<>
      <h3>{name(site)} · {narrow?t("좁은 차체 대조 · ","Compact control · "):""}{record.passed?t("방문 통과","Door cleared"):t("간섭 전 정지","Stopped before contact")}</h3>
      <Help label={t("침실 반출 측정값과 시험 조건","Bedroom readings and conditions")}>
      {!hardware&&<WheelLoads key={folder+site} en={en} frame={frame} path={folder+"/"+site}/>}
      <div className={s.journeyResults}>
      <div><h3>{name(site)} · {record.passed?t("방문 통과","Door cleared"):t("간섭 전 정지","Stopped before contact")}</h3>
        <p>{record.width!=null&&t(`공칭 문 폭 ${Math.round(record.width*1000)} mm · `,`Nominal opening ${Math.round(record.width*1000)} mm · `)}
          {t("이격 하한","Clearance bound")} {(record.gap*1000).toFixed(1)} mm</p>
        {record.rear!=null&&<p>{t("후단 통과 시각","Rear cleared at")} {record.rear.toFixed(2)} s</p>}
        {record.obstruction&&<p>{t("예상 간섭","Predicted obstruction")} · {record.obstruction}</p>}
        {record.shift.some(Boolean)&&<p>{t("시작 위치 조정","Start offset")} · X {record.shift[0]} mm · Y {record.shift[1]} mm</p>}
        {record.unsupportedMs>0&&<p>{t("바닥 접촉 일시 중단","Loss of floor contact")} · {record.unsupportedMs} ms</p>}
      </div>
      <div><h3>v{hardware?"1.2.2":release.version} · {t("침실 반출","Bedroom exits")} {plan.exits}/{plan.total}</h3>
        <p>{t("시험 기록","Trial replay")} {record.frames.toLocaleString()} / {plan.frames.toLocaleString()} {t("프레임 · 기본 5배속","frames · 5× base speed")}</p>
        <p>{t("별도 벤치 시험 통과","Separate bench trials passed")} {plan.bench.passed}/{plan.bench.count}</p>
        <p>{t("저중심 200 kg 하중 통과","Low-centre 200 kg trials passed")} {release.bench_200kg.passed}/{release.bench_200kg.count}</p>
      </div>
    </div>
    {!hardware&&<p>{narrow?t("좁은 차체의 건조 조건 대조 시험입니다. 전장 재배치는 확인 전입니다.","Dry compact control. Electrical packaging remains unverified."):t("건조 조건 9곳, 736,440스텝을 재현했습니다. 바닥 접촉 중단 시간은 초기 99 ms 이후의 누계입니다.","Nine dry trials cover 736,440 steps. Support loss is cumulative after the first 99 ms.")}</p>}
    <p className={s.latestNote}>{t("68.96 kg 침대와 매트리스 양끝에 고정구를 체결한 상태에서 인양과 기울임, 회전, 방문 통과를 시험했습니다. 물리 스텝을 재실행한 결과 저장 자세의 재현 오차와 바닥 외 접촉은 모두 0이었습니다.","The 68.96 kg bed and mattress started secured at both ends. The trial covered lifting, tilting, turning and passing through the door. Replaying the physics steps yielded zero saved-pose error and no contact with non-floor surfaces.")}</p></Help></>}
    {catalog&&item&&<div className={s.journeyResults}>
      <div><h3>{item.name}</h3><p>{dimension} mm{item.mass_kg!=null?` · ${item.mass_kg} kg`:""}</p></div>
      {plan&&!road&&<div role="status">
        <h3>{name(site)} · {reference?t("수평 반출 기록","Level outbound trial"):route}</h3>
        {reference&&trial?.first_block&&<p>{t(`기록상 첫 간섭 · ${trial.first_block.segment+1}구간`,`First recorded obstruction · Leg ${trial.first_block.segment+1}`)} · {trial.first_block.geom}</p>}
        {plan.status==="clear"&&<p>{t("가구와 받침이 통과할 경로를 찾았습니다.","Found a clear path for the load and carrier.")}</p>}
        {plan.status==="start"&&<p>{t("출발 자세를 확보할 공간이 부족합니다.","No clear starting pose found.")}</p>}
        {plan.status==="blocked"&&<p>{t("통과 경로를 찾지 못해 간섭 전에 멈춥니다.","No clear path found. Playback stops before contact.")}</p>}
        {plan.obstruction&&plan.obstruction!==trial?.first_block?.geom&&reference&&<p>{t("모델 간섭 부재","Model obstruction")} · {plan.obstruction}</p>}
        {plan.obstruction&&!reference&&<p>{t("간섭 부재","Obstruction")} · {plan.obstruction}</p>}
      </div>}
    </div>}
    {catalog&&<p className={s.latestNote}>{road
      ?t("차량 구간은 별도의 이동 예시입니다. 건물에서 차량까지의 상하차는 연구 중입니다.","The drive is a separate illustration. Building-to-truck transfers remain under study.")
      :reference
        ?t("선택한 단지의 침실에서 승강기로 향하는 기존 시험입니다. 가구 외곽만 수평으로 이동하며, 저장된 첫 간섭 지점 이전까지 표시합니다.","The original trial moves the level furniture envelope from bedroom to elevator. Playback stops before the first obstruction.")
        :t("기울임 받침과 제자리 회전을 가정해 가구와 모듈이 지나갈 공간을 계산합니다. 왼쪽 위에는 기울기와 받침을 포함한 운반 폭이 표시됩니다. 화면을 드래그해 문틀과의 간격을 살펴보세요.","The clearance model assumes a tilting cradle and in-place turns. The readout shows tilt and overall width. Drag to inspect the gap at the doorway.")}</p>}
    {!study&&<details className={s.journeyBench} onToggle={e=>setBenchOpen(e.currentTarget.open)}>
      <summary>v1.2.0 · {t("독립 모듈 인양 시험","Independent-module lift trial")}</summary>
      <p>{t("v1.2.0 동역학 시험에서 독립 모듈 4대가 35 mm 받침을 사용해 52.54 kg 소파를 인양하고 평지에서 운반했습니다.","In the v1.2.0 dynamics trial, four independent modules lifted and moved a 52.54 kg sofa on level ground using 35 mm risers.")}</p>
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
    </details>}
  </>;
}

function WheelLoads({path,frame,en}:{path:string;frame:number;en:boolean}){
  const [data,setData]=useState<Float32Array>();
  const [failed,fail]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch(base+path+"-wheels.bin",{signal:ctrl.signal}).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
      .then(raw=>setData(new Float32Array(raw))).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[path]);
  if(!data)return <p>{failed?(en?"Load trace unavailable":"휠 하중을 불러오지 못했습니다"):"…"}</p>;
  return <div className={c.loads}>
    <strong>{en?"Wheel force · 50 ms mean":"구동 휠 수직력 · 50 ms 평균"}</strong>
    {Array.from(data.subarray(8*frame,8*frame+8),(value,i)=>
      <span key={i}>{Math.floor(i/2)}{i%2?"R":"L"}<meter min={0} max={900} value={value}/>{value.toFixed(1)} N</span>)}
  </div>;
}
