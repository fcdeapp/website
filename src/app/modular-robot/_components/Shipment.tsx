"use client";

import {sceneModule} from "./sceneModule";
import routeLimits from "../_data/routes060.json";
import siteDisplay from "../_data/sites-display.json";
import desk from "../_data/desk1225.json";
import {createElement, useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from "react";
import MoveControls from "./MoveControls";
import {createPortal} from "react-dom";
import Image from "next/image";
import {ArrowLeft,ArrowRight,ScanSearch,ChevronDown,Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import {profiles} from "../../../../public/modular-robot/manual-profiles.js";
import items from "../../../../public/modular-robot/journey/v1225/items.json";
import {packageSize,liftFit,truckIDs,roof,STAGE_GAP,bedSet,truckFits} from "../../../../public/modular-robot/fit-r2.js";
import {englishNames,koreanNames} from "./Truck122";
import {names} from "../_data/siteNames";
import s from "../robot.module.css";
import m from "./move.module.css";
import v from "./shipment.module.css";

export type Product=(typeof items.products)[number];
type Trial=(typeof items.trials)[keyof typeof items.trials];
type Pair={from:string;to:string};
const exteriorVersion=(site:string)=>siteDisplay.sites[site as keyof typeof siteDisplay.sites].version;
type Chapter={action:string;time:number;seconds:number;side:0|1};
type Reading={stage:string;
  ground:number;deck:number;stroke:number;padMin:number|null;left:number;right:number;active:boolean};
type Info={handoff:"manual_both_ends";statusAt:(time:number)=>Reading;chapters:Chapter[];product:Product;duration:number;autonomousClaim:false};
const products=[{id:0,en:"Bed",ko:"침대"},...items.products];
const path="/modular-robot/journey/v1225/";
const clock=(v:number)=>Math.floor(v/60)+":"+String(Math.floor(v%60)).padStart(2,"0");
const labels:Record<string,[string,string]>={
  inspect:["작업자 고정 완료 · 운반 시작","Secured by crew · Ready to move"],
  door:["방문 통과","Room doorway"],
  turn:["통로에 맞춰 회전","Turn for the passage"],
  hall:["층 복도","Upper corridor"],
  window:["창 앞에서 정지","Stop at the window"],
  ladder:["사다리차 빈 적재판","Empty ladder tray"],
  gap:["미연결 구간","Missing handoff"],
  request:["승강기 대기와 문 열림","Wait for the car to open"],
  board:["승강기 탑승","Board the lift"],
  close:["승강기 문 닫힘","Car doors close"],
  lift:["지상층으로 하강","Descend to the lobby"],
  open:["도착층 문 열림","Doors open at the landing"],
  leave:["승강기 하차","Leave the lift"],
  turnLobby:["승강장 회전","Turn on the landing"],
  lobby:["로비 이동","Cross the lobby"],
  turnDock:["통로 정렬","Line up with the exit"],
  dock:["공동현관 통과","Building entrance"],
  openTruck:["트럭 뒷문 열기","Open the rear doors"],
  deploy:["빈 모듈 전개","Deploy empty loader"],
  couple:["운반틀과 결합","Engage four sockets"],
  raiseRig:["기둥 네 개로 인양","Raise on four columns"],
  nose:["앞 롤러 진입","Position front rollers"],
  load:["상차 · 앞다리 회수","Transfer onto front rollers"],
  advance:["적재함 안으로 이동","Advance into truck"],
  rearSupport:["뒷다리 회수","Retract rear legs"],
  park:["적재함 안에 정차","Park on the truck floor"],
  secure:["정지 하중 확인","Verify resting load"],
  closeTruck:["트럭 뒷문 닫기","Close the rear doors"],
  depart:["출발지에서 출차","Depart the loading bay"],
  originStreet:["출발지 입구와 조경","Pickup approach"],
  originSite:["출발 단지 전경","Pickup estate"],
  road:["서울 도로 이동","Across Seoul"],
  destinationSite:["도착 단지 전경","Delivery estate"],
  destinationStreet:["도착지 입구와 조경","Delivery approach"],
  arrive:["도착지 하역장 진입","Approach the unloading bay"],
  reopenTruck:["하차 준비","Open for unloading"],
  unload:["트럭 하차","Back out of truck"],
  legsBack:["뒷다리 접지 확인","Rear ground contact"],
  rollBack:["앞 롤러로 후진","Roll back"],
  legsFront:["앞다리 접지 확인","Front ground contact"],
  retreat:["트럭에서 분리","Clear the truck"],
  setDown:["지상으로 하강","Lower to the ground"],
  uncouple:["체결턱 해제","Withdraw the keys"],
  retrieve:["빈 모듈 자체 회수","Retrieve empty loader"],
  shutTruck:["회수 후 뒷문 닫기","Close after retrieval"],
  in_ladder:["사다리차 빈 적재판","Empty ladder tray"],
  in_lift:["목표층으로 상승","Ascend to the delivery floor"],
  finish:["도착 정차 · 작업자 인계","Stopped · Handover to crew"]
};
const caption=(a:string,en:boolean)=>{
  const pair=labels[a]??labels[a.replace(/^(in|out)_/,"")];
  return pair?.[en?1:0]??a;
};
function MechanismReadout({en,r}:{en:boolean;r:Reading}){
  const t=(ko:string,english:string)=>en?english:ko;
  if(r.stage==="handling"||r.stage==="standby"){
    const portion=(r.ground+r.deck)>1?100*r.deck/(r.ground+r.deck):0;
    return <div className={v.meter} data-r2-transfer="">
      <div><b>{t("지면","Ground")} {Math.round(r.ground)} N</b><span>{t("적재함","Truck floor")} {Math.round(r.deck)} N</span></div>
      <div className={v.rail}><i style={{width:portion+"%"}}/></div>
      <div><b>{r.stage==="standby"?t("빈 모듈 · 4배속","Empty · 4×"):t("적재함 지지 비율","Truck share")+" "+portion.toFixed(0)+"%"}</b>
      <span>{t("기둥","Stroke")} {Math.max(0,Math.round(1000*r.stroke))} mm</span></div>
      {r.stage==="handling"&&r.padMin!==null&&<div className={v.pressure} data-r2-pad="">
        <b>{t("받침 4곳 중 최소","Lightest of 4 pads")}</b><span>{r.padMin.toFixed(1)} N</span>
      </div>}
    </div>;
  }
  return null;
}

const getEnd=(item:Product,key:string)=>liftFit(packageSize(item),items.lifts[key as keyof typeof items.lifts]);
export const minimumTruck=(product?:Product)=>product?packageSize(product).minimumTruck:0;
export const canLoad=(product:Product|undefined,index:number)=>!product||truckFits(packageSize(product),index);
export const getProduct=(value:number):Product|undefined=>value===0||value===3?bedSet:items.products.find(i=>i.id===value);
const label=(key:string,en:boolean)=>names[key]?.[en?1:0]??"";

export function FurniturePicker({en,selected,change,truck,from,to,current}:Pair&{current:()=>void;en:boolean;selected?:Product;change:(id:number)=>void;truck:number}){
  const strip=useRef<HTMLDivElement>(null);
  const [reload,retry]=useState(false);
  const t=(ko:string,english:string)=>en?english:ko;
  const [more,setMore]=useState([false,false]);
  const measure=useCallback(()=>{
    const el=strip.current;
    if(el)setMore([el.scrollLeft>3,el.scrollLeft+el.clientWidth<el.scrollWidth-3]);
  },[]);
  useEffect(()=>{
    const el=strip.current;
    if(!el)return;
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    const btn=el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if(btn)el.scrollLeft=btn.offsetLeft+(btn.offsetWidth-el.clientWidth)/2;
    return ()=>observer.disconnect();
  },[measure]);
  const cargo=selected?packageSize(selected):null;
  const step=(key:string)=>!key?t("단지 선택","Select site"):selected&&getEnd(selected,key).method==="window"?t("창 앞 인계 필요","Window handoff needed"):t("승강기","Lift");
  return <div className={v.inventory} data-product-picker>
    <div className={v.pickerTitle}>
      <div><strong>{t("옮길 가구","Choose a load")}</strong><span>{t("침대 외 10종","Bed + 10 items")}</span></div>
      {(more[0]||more[1])&&<div>
        {[0,1].map(i=><button key={i} type="button" disabled={!more[i]} aria-label={i?t("다음 가구","Next items"):t("이전 가구","Previous items")} onClick={()=>{
          const el=strip.current;if(el)el.scrollBy({left:(i?1:-1)*el.clientWidth*.82,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
        }}>{i?<ArrowRight size={16}/>:<ArrowLeft size={16}/>}</button>)}
      </div>}
    </div>
    <div ref={strip} className={v.items} role="group" aria-label={t("가구 종류","Furniture type")} onScroll={measure}>
      {products.map((i,n)=><button type="button" key={i.id} data-item-choice={i.id} aria-pressed={(selected?.id===3?0:selected?.id)===i.id} onClick={ev=>{
        change(i.id);
        const el=strip.current,b=ev.currentTarget;
        if(el&&(b.offsetLeft<el.scrollLeft||b.offsetLeft+b.offsetWidth>el.scrollLeft+el.clientWidth))
          el.scrollLeft=b.offsetLeft+(b.offsetWidth-el.clientWidth)/2;
      }}>
        <Image unoptimized alt="" loading="eager" src={path+"selector.webp"+(reload?"?retry=1":"")}
          width={104} height={80} onError={()=>retry(true)} style={{objectPosition:(100*n/(products.length-1))+"% 50%"}}/>
        <span>{en?i.en:i.ko}</span>
      </button>)}
    </div>
    {selected&&<p className={v.handoff} data-handoff="manual">
      <b>{selected.id===3?t("침대는 사람이 세워 묶습니다.","The crew secures the bed on its side."):t("사람이 운반 자세로 고정합니다.","The crew secures the load for transport.")}</b>{" "}
      {t("들소는 네 모듈로 운반하고 트럭에 싣고 내립니다. 도착 후 고정은 사람이 풉니다.","Four pods carry the load. R2 loads and unloads the truck. The crew releases the load at delivery.")}
    </p>}
    <div className={v.model} aria-live="polite">
      <span>{selected?<><b>{en?selected.en:selected.ko}</b> · {selected.kg} kg · {cargo&&<>{t("운반 자세","In transit")} {[cargo.length,cargo.width,cargo.height].map(m=>Math.round(m*1000)).join(" × ")} mm</>}</>:<><b>{t("침대와 매트리스","Bed and mattress")}</b> · 68.96 kg</>}</span>
      <span>{selected?<>{step(from)} → {step(to)} · {(en?englishNames:koreanNames)[truck]}</>:t("이전 침대 실험 · 미리 끼운 끈","Earlier bed trial · pre-threaded straps")}</span>
      <button type="button" data-bed-history className={v.compare} onClick={()=>change(selected?-1:0)}>
        {selected?t("과거 자동 기립 시험","Past tilt trial"):t("1.2.25 방식 보기","1.2.25 method")}</button>
      <button type="button" data-current-method className={v.compare} onClick={current}>{t("현재 파워게이트 방식 보기","Current power gate method")}</button>
    </div>
  </div>;
}

export function CargoNotes({from,to,en,product,truck,ladder}:Pair&{en:boolean;product:Product;truck:number;ladder:string}){
  const t=(ko:string,english:string)=>en?english:ko;
  const dims=packageSize(product);
  const bands=profiles[String(product.id) as keyof typeof profiles].bands;
  const span=Math.max(...bands.map(({path})=>path.slice(1).reduce((s,[y,z],i)=>
    s+Math.hypot(y-path[i][0],z-path[i][1]),0)));
  const pilot=product.code==="F076"?desk.rows.find(v=>v.src===from&&v.dst===to):undefined;
  const previous:Trial|undefined=items.trials[(from+"__"+to+"__"+product.code) as keyof typeof items.trials];
  const oldStop:Record<string,string>={origin:t("출발 세대","pickup"),bring_in:t("장비 반입","bringing in the equipment"),truck:t("트럭","truck")};
  return <details className={m.disclosure}>
    <summary><span>{t("경로와 시험 조건","Route and trial notes")}</span><Plus size={18} aria-hidden="true"/></summary>
    <div className={m.notes}>
    <p><b>{t("사람이 고정하고 들소가 운반합니다","Crew-secured transport")}</b> · {product.code} · {product.kg} kg</p>
    <p data-handoff-notes>{t("네 포드가 받치는 운반틀에 작업자가 가구를 고정한 뒤 인계합니다. 도착하면 고정한 채로 정차해 작업자에게 넘깁니다. 포드는 방향을 바꿀 수 있고, 가구를 세우거나 눕히는 회전 기구는 없습니다.","The crew secures the load to a frame supported by four pods before handoff. It stays strapped until the crew takes over at the destination. The pods steer without tipping the furniture.")}</p>
    <p>{t("운반 중 가구 크기","Oriented furniture")} · {[dims.length,dims.width,dims.height].map(m=>Math.round(m*1000)).join(" × ")} mm. {t("고정끈과 받침 위치는 형상에 맞춘 예시입니다. 수동 체결 강도와 제품별 허용 압력은 확인 전입니다.","Belt and seat placement illustrate geometric fit. Manual restraint strength and product pressure limits are unverified.")}</p>
    <p data-belt-span={span.toFixed(3)}>{t(`고정끈은 폭 25 mm 두 줄입니다. 그림에서 양 고정점 사이를 가구 위로 잇는 긴 쪽 경로는 약 ${span.toFixed(2)} m입니다. 후크와 버클, 모서리 보호재, 여유 길이까지 반영한 실물 재단 치수는 아닙니다.`,
      `The longer of the two 25 mm strap paths over the model measures about ${span.toFixed(2)} m between anchors. Actual fit depends on hooks, the buckle, edge protection and take-up.`)}{" "}<a href={"/modular-robot/detail/?lang="+(en?"en":"ko")+"#price-rows"}>{t("부품표 F01","Parts list F01")}</a></p>
    <p>{t("화면 하중은 미리 고정한 대체 하중을 사용한 기존 R2 상하차 시험값입니다. 사람이 묶은 실물의 측정값은 없습니다.","Load readings come from a previous R2 simulation with a preloaded proxy. No hand-secured hardware measurements are available.")} <a href={`/modular-robot/detail/${en?"?lang=en":""}#handling`}>{t("R2 구조와 고장 시험","R2 design and fault tests")} ↗</a></p>
    <p>{t("U자 모듈은 차체를 감싸 네 곳에 결합합니다. 적재함에 닿은 좌우 롤러에 하중이 실리면 앞다리부터 차례로 회수합니다. 빈 모듈과 적재 시험은 각각 평탄한 지면과 정차한 차량에서 수행했습니다. 빈 모듈은 4배속입니다.","The U-shaped loader engages four sockets. It lifts each wheel pair only after the cargo-floor rollers take load. Empty and loaded runs use separate flat-ground tests and a stationary vehicle. Empty motion plays at 4×.")}</p>
    <p>{t("받침 힘은 옆 가이드를 뺀 네 곳의 접촉력 중 최솟값입니다. 트럭 문을 미리 열고 작업 공간을 비워 둔다고 가정합니다. 문 개폐와 실내 이동은 설명용이며 운송 중 화물 고정과 도로 주행은 이 시험에 포함하지 않았습니다. 전 구간 자율주행 성공 수에는 포함되지 않습니다.","The minimum is taken across the four bottom pads, excluding side guides. The doors are opened and the work zone is cleared in advance. Door motion and indoor movement are illustrations. Road restraint and driving were not tested. No complete autonomous trip is claimed.")}</p>
    <p>{t("운반 외곽","Carrier envelope")} · {[dims.x,dims.y,dims.z].map(f=>Math.ceil(f*1000)).join(" × ")} mm. {t("자동 기립 장치는 제외했고, 상하차 기록과 비교할 때는 기존 외곽 한도를 유지합니다. 문과 승강기에 면당 25 mm의 여유를 둡니다. 창 인계가 필요한 곳은 검증 구간을 나눠 보여줍니다.","The earlier clearance envelope is retained for comparison with the loading tests, although the tilt drive is excluded. We allow 25 mm on each side of the door and car. A window handoff separates the upper and ground segments.")}</p>
    {[from,to].map((site,i)=>{
      if(!site)return null;
      const end=getEnd(product,site);
      return <p key={site}>{i?t("도착","Arrival"):t("출발","Departure")} · {label(site,en)} · {t("외관","Exterior")} {exteriorVersion(site)} · <b>{end.method==="lift"?t("승강기","Lift"):t("창 인계 미검증","Window transfer unverified")}</b><br/>
        {t("승강기 문","Lift opening")} {end.lift.door.map((x:number)=>Math.round(x*1000)).join(" × ")} mm · {t("카 내부","Cabin")} {end.lift.car.map((x:number)=>Math.round(x*1000)).join(" × ")} mm<br/>
        {t("승강기 최소 여유","Minimum lift margin")} {Math.round(end.margin*1000)} mm<br/>
        <span data-move-evidence-site={site}>{routeLimits[site as keyof typeof routeLimits][Number(en)]}</span></p>;
    })}
    <p>{(en?englishNames:koreanNames)[truck]} · {t("문턱 위 75 mm를 띄운 후 남는 높이","Headroom after 75 mm sill clearance")} {Math.round((roof[truck]-STAGE_GAP)*1000)} mm. {t("봉고는 순정 리프트와 다리 경로가 겹쳐 제외했습니다.","The Bongo's OEM lift obstructs the legs.")}</p>
    {[from,to].some(k=>k&&getEnd(product,k).method==="window")&&<p>{ladder==="06"?"HR250N-P25P0":"PE-450"} · {t("사다리차 적재판에서 지면으로 넘기는 경로가 없습니다. 가구는 창 안쪽에 멈추고 빈 적재판만 움직입니다. 별도 장면에서 다시 시작합니다.","No route connects the ladder tray to grade. The load remains indoors and the empty tray moves alone. Playback resumes in a separate scene.")}</p>}
    <p>{t("접근 경로의 주의점은 0.6.0 자료 기준입니다. 승강기 치수는 1.2.20의 기존 모형, 도로 지도는 서울 0.1.0 자료입니다. 실측 경로와 차량 접근, 사다리차 설치, 하중 안전성은 별도 확인이 필요합니다.","Access notes use 0.6.0 data. Car dimensions come from the 1.2.20 model and the road map from Seoul 0.1.0. Routes, vehicle access, ladder placement and load capacity require separate verification.")}</p>
    {product.id===42&&<p>{t("LG W17KTA는 스페이스 블랙 모델입니다. 0.20.0의 매끄러운 도장 재질을 적용했습니다. 빛 반사와 색은 화면용 추정값입니다.","LG W17KTA is a Space Black model. Version 0.20.0 uses smooth coated panels. Colour and reflections are visual estimates.")}</p>}
    {product.id===38&&<p>{t("삼성 WF21T6001KP의 외장은 이녹스입니다. 조명과 시점에 따라 금속의 반사가 달라집니다.","The Samsung WF21T6001KP has an Inox finish. Reflections vary with lighting and viewpoint.")}</p>}
    <p>{previous?t("이전 1.2.22 시험","Earlier 1.2.22 test")+" · "+(previous.partial?t("일부 구간 통과, 작업자 개입","Partial pass with operator steps"):t("중단 구간","Stopped during")+" · "+oldStop[previous.failure??""]):t("이 방향과 제품에 일치하는 1.2.22 구간 시험은 없습니다.","No matching 1.2.22 trial exists for this item and direction.")}</p>
    {product.code==="F076"&&<p data-desk-route={pilot?pilot.ok?"pass":"fail":"untested"}>
      <b>{t("같은 책상을 사용한 별도 시험","Separate desk pilot")}</b> · {pilot?
        <>{!pilot.originOk&&t("초기 수평 거리 "+pilot.startXY.toFixed(2)+" mm입니다. 기준은 750 mm 초과입니다. ","Starting separation was "+pilot.startXY.toFixed(2)+" mm. The rule requires more than 750 mm. ")}
        {pilot.ok?t("완주했습니다. ","Passed. "):pilot.finished?t("하역했으나 완주 기준을 충족하지 못했습니다. ","Reached release but failed the checks. "):t("운반을 마치지 못했습니다. ","The trip stopped before release. ")}
        {t(pilot.time.toFixed(1)+"초, 금지 접촉 "+pilot.contacts+"건입니다.",pilot.time.toFixed(1)+" s with "+pilot.contacts+" prohibited contacts.")}</>:
        t("이 방향의 책상 시험 기록은 없습니다.","This direction was not tested with the desk.")}{" "}
      {t("시험에는 U2 운반틀과 시험용 승강기, 하역장을 사용했습니다.","The trial used the U2 fixture, test lifts and bays.")}{" "}
      <a href="#v1225-desk" onClick={()=>window.setTimeout(()=>window.dispatchEvent(new Event("robot-reveal")),0)}>
        {t("압구정 → 방배 센서 기록","Apgujeong to Bangbae sensor record")}</a>
    </p>}
    <p><a href="#v1225" onClick={()=>window.dispatchEvent(new Event("deulso-show-order"))}>{t("이 방향의 TV 자율 운반 시험 보기","View the separate TV autonomy trial for this direction")}</a></p>
    <p><a href="/modular-robot/journey/sites0711/credits.txt">{t("단지 자료 출처","Exterior credits")}</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></p>
    </div>
  </details>;
}


type Props=Pair&{en:boolean;truck:number;ladder:string;product:Product;slot:HTMLElement;metres:number;
  active:boolean;back:()=>void;notes:ReactNode;route:(fraction:number)=>ReactNode;
  onState:(s:"ready"|"failed"|"waiting")=>void};

export function MoveRecovery({en,time,reload}:{en:boolean;time:number;reload:()=>void}){
  const message=time>0
    ?en?"The 3D view stopped at "+clock(time)+".":clock(time)+"에 3D 재생이 멈췄습니다."
    :en?"Unable to load the move.":"이사 장면을 불러오지 못했습니다.";
  return <div role="alert" className={v.recovery} data-move-recovery>
    <span>{message}</span>
    <button type="button" onClick={reload}><RotateCcw size={15} aria-hidden="true"/>{en?"Reload scene":"다시 불러오기"}</button>
  </div>;
}

export function ShipmentPlayer({en,from,to,truck,ladder,product,slot,metres,active,back,notes,route,onState}:Props){
  const t=(ko:string,english:string)=>en?english:ko;
  const host=useRef<HTMLDivElement>(null);
  const [plan,setPlan]=useState<Info>();
  const [playing,setPlaying]=useState(true);
  const [speed,setSpeed]=useState(1);
  const [zoom,setZoom]=useState(1);
  const [near,setNear]=useState(false);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const [time,setTime]=useState(0);
  const current=useRef(0);
  const duration=plan?.duration??0;
  const seek=useCallback((t:number)=>{current.current=t;setTime(t)},[]);
  useEffect(()=>{
    const el=host.current;
    if(!el)return;
    const controller=new AbortController();
    const options={signal:controller.signal};
    // The failed scene cannot advance. Keep the play intent and the last
    // frame so a paused audit or a running transfer can resume in place.
    const error=()=>{setFailed(true);setPlan(undefined);onState("failed")};
    el.addEventListener("journey-ready",event=>{
      const detail=(event as CustomEvent<Info>).detail;
      if(detail.handoff!=="manual_both_ends"||detail.product?.id!==product.id||!detail.duration||detail.autonomousClaim!==false)return error();
      setPlan(detail);onState("ready");
    },options);
    el.addEventListener("journey-error",error,options);
    sceneModule("journey",controller.signal).catch(()=>{if(!controller.signal.aborted)error()});
    return ()=>controller.abort();
  },[attempt,product.id,onState]);
  useEffect(()=>{
    if(!active||!playing||failed||!duration)return;
    let frame:number,last=performance.now();
    const tick=(now:number)=>{
      const next=Math.min(duration,current.current+speed*Math.max(0,Math.min(.1,(now-last)/1000)));
      last=now;seek(next);
      if(next>=duration)setPlaying(false);
      else frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[seek,duration,active,playing,speed,failed]);
  const stage=plan?.chapters.findLast(c=>c.time<=time+.00001);
  const id=stage?.action??"";
  const isMap=id==="road";
  const isSite=/(Site|Street)$/.test(id);
  const strip=useRef<HTMLDivElement>(null);
  const highlights=useMemo(()=>plan?.chapters.filter(c=>
    /^(?:out_(inspect|door|ladder|lift)|deploy|couple|raiseRig|load|rearSupport|originStreet|originSite|road|destinationSite|destinationStreet|unload|legsBack|legsFront|setDown|retrieve|in_(lift|ladder|finish))$/.test(c.action)
  ),[plan]);
  const milestone=highlights?.findLast(c=>c.time<=time+.00001)?.action;
  useEffect(()=>{
    const list=strip.current;
    if(!active||!list||!milestone)return;
    const step=list.querySelector<HTMLElement>('[aria-current="step"]');
    // Keep the playback chapter in view without scrolling the page or
    // moving a keyboard user away from a different scene they are choosing.
    if(!step||(list.contains(document.activeElement)&&document.activeElement!==step))return;
    const bounds=list.getBoundingClientRect(),button=step.getBoundingClientRect();
    if(button.left<bounds.left||button.right>bounds.right){
      list.scrollLeft+=button.left-bounds.left-(bounds.width-button.width)/2;
    }
  },[active,milestone,en]);
  const shown=stage?.side?to:from;
  const currentLabel=caption(id,en);
  const [controls,setControls]=useState(false);
  const reading=plan?.statusAt(time);
  const physical=["handling","standby"].includes(reading?.stage||"");
  const inspection=near?t("전체 보기","Wide view"):physical?t("장치 확대","Inspect loader"):t("받침 확대","Inspect support");
  const interrupted=reading?.stage==="break";
  const ladderShot=reading?.stage==="ladder";
  const fraction=stage?Math.max(0,Math.min(1,(time-stage.time)/stage.seconds)):0;
  const seekChapter=(key:string)=>{
    const c=plan?.chapters.find(i=>i.action===key);
    if(c){setNear(false);setZoom(1);seek(c.time)}
  };
  const recovery=failed&&<MoveRecovery en={en} time={time} reload={()=>{
    onState("waiting");setFailed(false);retry(v=>v+1);
  }}/>;
  return <div className={v.playback}>
    <div className={v.bar}>
      <button type="button" onClick={back} data-change-move><ArrowLeft size={16}/>{t("가구·경로 변경","Edit move")}</button>
      {stage&&<label className={v.chapter}>
        <span>{currentLabel}</span><ChevronDown size={15}/>
        <select aria-label={t("장면 이동","Jump to scene")} value={id} onChange={e=>seekChapter(e.target.value)}>
          {plan?.chapters.map((a,i)=><option key={a.action} value={a.action}>{String(i+1).padStart(2,"0")} · {clock(a.time)} · {a.action==="road"?t("운송","Transit"):a.side?t("도착","Delivery"):t("출발","Pickup")} · {caption(a.action,en)}</option>)}
        </select>
      </label>}
      <div className={v.tools} inert={!stage}>
        <button className={v.inspect} data-r2-close onClick={()=>setNear(!near)} disabled={isMap||isSite} aria-label={inspection} title={inspection} aria-pressed={near}><ScanSearch size={16}/><span>{inspection}</span></button>
        <button onClick={()=>setZoom(z=>Math.max(.6,z-.2))} aria-label={t("축소","Zoom out")} disabled={zoom<=.61||isMap}><Minus size={15}/></button>
        <button onClick={()=>{setNear(false);setZoom(1)}} aria-label={t("배율 초기화","Reset zoom")}>{Math.round(zoom*100)}%</button>
        <button onClick={()=>setZoom(z=>Math.min(2.2,z+.2))} aria-label={t("확대","Zoom in")} disabled={zoom>=2.19||isMap}><Plus size={15}/></button>
      </div>
    </div>
    {!active&&recovery}
    {stage&&<div ref={strip} className={v.strip} role="group" aria-label={t("주요 장면","Key scenes")}>
      {highlights?.map(c=>
        <button key={c.action} onClick={()=>seekChapter(c.action)} data-seek={c.action} aria-current={milestone===c.action?"step":undefined}>{caption(c.action,en)}</button>)}
    </div>}
    {notes}
    {active&&stage&&!failed&&<MoveControls en={en} slot={slot} open={controls} change={setControls}>
      <div className={m.controlReadouts}>
        <strong>{currentLabel} · {clock(time)}</strong>
        <p>{t("이전 방식의 장면별 재생입니다. 이 재생기에는 동기화된 카메라와 LiDAR 기록이 없습니다.",
          "This older sequence combines separate scenes. Synchronized camera and LiDAR records are unavailable.")}</p>
        <div className={m.controlChapters}>
          {plan?.chapters.map(c=><button type="button" key={c.action} aria-current={id===c.action?"step":undefined} onClick={()=>seekChapter(c.action)}>{caption(c.action,en)}</button>)}
        </div>
      </div>
      {notes}
    </MoveControls>}
    {createPortal(<div ref={host} className={s.journeyStage+" "+m.stage+" "+v.scene} data-full-move-frame data-move-evidence={isSite||isMap?"map":physical?"component-trial":interrupted?"handoff-gap":"illustration"} data-move-chapter={id}>
      <div className={m.replayScene} data-active="true">
        {!failed&&createElement("journey-viewer",{key:attempt,"aria-hidden":true,"data-mode":"shipment","data-truck":truckIDs[truck],
          "data-site":from,"data-destination":to,"data-ladder":ladder,"data-metres":metres,
          "data-item":product.id,"data-time":time,"data-zoom":zoom,"data-view":near?"detail":undefined})}
      </div>
      {active&&recovery}
      {active&&!failed&&!stage&&<p role="status">{t("이사 장면을 다시 불러오는 중","Reloading the move")}</p>}
      {stage&&<>
        {isMap&&<div className={m.road+" "+v.road} style={{opacity:1}}>{route(fraction*fraction*(3-2*fraction))}</div>}
        <div className={v.tag}>
          <div>{en?product.en:product.ko} <i/> {product.kg} kg</div>
          <b>{isMap?label(from,en)+" → "+label(to,en):label(shown,en)} · {currentLabel}</b>
        </div>
        <div className={v.badge}>{isSite?t("외관","Exterior")+" "+exteriorVersion(shown):isMap?t("서울 경로","Seoul route"):physical?t("R2 상하차 기록","R2 loader trace"):ladderShot?t("빈 적재판","Empty tray"):t("동작 예시","Illustration")}</div>
        {reading&&<MechanismReadout en={en} r={reading}/>}
        {interrupted&&<div className={v.breakCard} role="status">
          <b>{t("창과 지상 사이 인계 미검증","No verified window transfer")}</b>
          <span>{stage.side?t("이후는 실내 반입 예시입니다.","Next is a separate indoor illustration."):t("이후는 별도 지상 상하차 시험입니다.","Next is a separate ground-level test.")}</span>
        </div>}
        {ladderShot&&<div className={v.note}>{t("가구는 실내에 정지 · 사다리차만 작동","Load indoors · empty tray motion only")}</div>}
        <div className={v.controller} data-move-playback-controls>
          <button aria-label={playing?t("일시 정지","Pause"):t("재생","Play")} onClick={()=>{if(time>=duration)seek(0);setPlaying(!playing)}}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
          <button aria-label={t("처음부터","Restart")} onClick={()=>{seek(0);setPlaying(true)}}><RotateCcw size={16}/></button>
          <time>{clock(time)} <span>/ {clock(duration)}</span></time>
          <input type="range" aria-label={t("이사 재생 위치","Move position")} aria-valuetext={clock(time)+" / "+clock(duration)} min={0} max={duration} step="any" value={time}
            style={{background:"linear-gradient(to right,#fff "+time/duration*100+"%,#fff5 0)"}} onChange={e=>{setPlaying(false);seek(+e.target.value)}}/>
          <label>{speed}×<ChevronDown size={14}/>
            <select aria-label={t("재생 속도","Playback speed")} value={speed} onChange={e=>setSpeed(+e.target.value)}>
              {[.5,1,2,4].map(o=><option key={o} value={o}>{o}×</option>)}
            </select>
          </label>
        </div>
      </>}
    </div>,slot)}
  </div>;
}
