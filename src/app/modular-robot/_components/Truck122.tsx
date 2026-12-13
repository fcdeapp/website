"use client";

import {useEffect, useRef, useState} from "react";
import {Minus, Pause, Play, Plus, RotateCcw} from "lucide-react";
import Help from "./Help";
import data from "../_data/current";
import s from "../robot.module.css";

type Site = typeof data.sites[number];
type Truck = typeof data.fleet[number];
type Trial = {
  truck:string; approach:string; yaw:number|null; count:number; samples:number;
  travel:number; total:number; status:string; obstacle:string|null; part:string|null;
};
type Routes = {gate:number[]; worldCount:number; trials:Trial[]};
type Viewer = {
  render:(fraction:number,mode:string)=>void;
  gateFraction:number;
  portal?:{width:number;height:number};
  gate:()=>void;
  view:(overview:boolean)=>void;
  zoom:(factor:number)=>void;
};
const {sites,fleet,totals}=data;
export const englishNames=["Porter II 1 t","Bongo III 1 t","Mighty 2.5 t","Mighty 3.5 t","Mega Truck 5 t"];
export const koreanNames=["포터Ⅱ 1톤","봉고Ⅲ 1톤","마이티 2.5톤","마이티 3.5톤","메가트럭 5톤"];
const numberOf=(id:string)=>id.slice(0,2);
const siteName=(site:Site,en:boolean)=>en ? site.site.replaceAll("_"," ") : site.name;
const label=(en:boolean)=>(ko:string,english:string)=>en ? english : ko;
function statusText(key:string,en:boolean) {
  const t=label(en);
  const options:Record<string,string>={
    clear:t("통과","Clear"),dock:t("전개 제한","Opening"),gate:t("문주","Gate"),
    reserve:t("여유 부족","Margin"),curb:t("연석","Curb"),canopy:t("캐노피","Canopy"),
    tree:t("수관","Tree crown"),turn:t("회전반경","Turn"),road:t("노면 이탈","Off road"),solid:t("부재 간섭","Obstacle")
  };
  return options[key];
}
function approachName(trial:Trial,en:boolean) {
  const t=label(en);
  if (trial.approach==="inbound") return t("기준 진입 경로","Reference route");
  if (trial.approach==="apron") return t("지상 정차 위치 조정","Alternative stop on apron");
  if (trial.approach==="native") return t("차종별 전용 경로","Vehicle-specific route");
  if (trial.approach==="detour") return t("최단 우회 경로","Shortest detour");
  const names:Record<string,string>={reverse4m:t("4 m 후진","Reverse 4 m"),
    arc_left:t("좌측 곡선 후진","Reverse left"),arc_right:t("우측 곡선 후진","Reverse right")};
  return trial.yaw+"° · "+names[trial.approach]+" · "+statusText(trial.status,en);
}

function Stage({site,spec,routes,trial,en,retry}:{
  site:Site;spec:Truck;routes:Routes;trial:Trial;en:boolean;retry:()=>void;
}) {
  const t=label(en);
  const host=useRef<HTMLDivElement>(null);
  const [viewer,setViewer]=useState<Viewer>();
  const [error,setError]=useState(false);
  const [progress,setProgress]=useState(0);
  const [gateView,setGateView]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [mode,setMode]=useState("closed");
  const ready=!!viewer && trial.count>1;
  const complete=progress===1 || trial.count<=1;
  const allowed=trial.status==="clear";
  const inbound=trial.approach==="inbound";
  const modes:Record<string,string>={
    closed:t("주행 자세","Closed"),rear_only:t("후면 개방","Rear open"),side_only:t("측면 개방","Side open"),
    dock:t("하역 자세","Unloading"),ground:t("리프트 하강","Lift lowered")
  };

  useEffect(()=>{
    const ctrl=new AbortController();
    const entry="/modular-robot/truck-v122.js";
    const element=host.current;
    import(/* webpackIgnore: true */ entry)
      .then(module=>module.mountTruck(element,site.site,spec,routes,trial,ctrl.signal,'v124'))
      .then(view=>{if (!ctrl.signal.aborted) setViewer(view);})
      .catch(()=>{if (!ctrl.signal.aborted) setError(true);});
    return ()=>ctrl.abort();
  },[site,spec,routes,trial]);
  useEffect(()=>{ viewer?.render(progress,mode); },[viewer,progress,mode]);

  // Playback speed is illustrative. The trials contain positions, not driving times.
  const seconds=Math.max(2,trial.travel/(trial.yaw===null ? 4 : 1));
  useEffect(()=>{
    if (!playing) return;
    let id:number,previous:number|undefined;
    let value=progress;
    function tick(now:number) {
      if (previous!==undefined) value=Math.min(1,value+Math.min(100,now-previous)*speed/(1000*seconds));
      previous=now;
      setProgress(value);
      if (value<1) id=requestAnimationFrame(tick);
      else setPlaying(false);
    }
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
    // Start each play or speed change from the currently displayed position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing,seconds,speed]);

  function drivingView(overview=false) {
    viewer?.view(overview);
    setGateView(false);
  }
  function seek(value:number,follow=false) {
    if(gateView||follow)drivingView();
    setMode("closed");
    setPlaying(false);
    setProgress(value);
  }
  const stage=!trial.count ? t("출발 불가 · 차량 숨김","Start blocked · Vehicle hidden")
    : !complete ? (inbound ? t("단지 진입","Site access") : t("하역장 접근","Loading area"))
    : allowed ? t("목표 도착","Target reached") : trial.status==="dock" ? t("도착 · 전개 제한","Opening blocked")
    : t("제한 직전 정지","Last allowed pose");
  const title=gateView
    ? siteName(site,en)+" · "+(site.crosses_portal?t("문주 · 가정 모델","Gate · Assumed model"):t("지하 문주 · 가정 모델","Underground gate · Assumed model"))
    : stage+" · "+(progress*trial.travel).toFixed(1)+" m";
  return <>
    <div className={s.journeyStage}>
      <div ref={host} className={s.truckHost} role="img" aria-label={gateView?title:siteName(site,en)+" · "+spec.id+" · "+stage}/>
      {error ? <p role="alert">{t("3D 자료를 열 수 없습니다.","Unable to open 3D data.")} <button onClick={retry}>{t("다시 시도","Retry")}</button></p>
        : !viewer ? <p role="status">{t("단지와 차량을 불러오고 있습니다.","Loading site and vehicle…")}</p>
        : <>
          <span className={s.journeyStageLabel} data-stop={!gateView&&complete&&!allowed}>{title}</span>
          {gateView&&viewer.portal&&<span className={s.journeySource}>
            {t("안폭","Width")} {viewer.portal.width.toFixed(2)} m · {t("유효 높이","Height")} {viewer.portal.height.toFixed(2)} m
          </span>}
          <div className={s.journeyCamera}>
            <button disabled={!trial.count&&!gateView} onClick={()=>drivingView()}>{t("차량 시점","Follow")}</button>
            <button disabled={!trial.count} onClick={()=>drivingView(true)}>{t("경로 전체","Overview")}</button>
            <button aria-label={t("축소","Zoom out")} onClick={()=>viewer.zoom(.8)}><Minus size={16}/></button>
            <button aria-label={t("확대","Zoom in")} onClick={()=>viewer.zoom(1.25)}><Plus size={16}/></button>
          </div>
        </>}
    </div>
    <div className={s.replayControls}>
      <button disabled={!ready} aria-label={playing?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{
        if (complete) seek(0);
        else if(gateView)drivingView();
        setPlaying(!playing);
      }}>{playing?<Pause size={18}/>:<Play size={18}/>}</button>
      <input type="range" min={0} max={1} step="any" value={progress} disabled={!ready}
        aria-label={t("트럭 이동 위치","Truck position")} onChange={event=>seek(Number(event.target.value))}/>
      <span className={s.journeyTime}>{(trial.travel*progress).toFixed(1)} / {trial.total.toFixed(1)} m</span>
      <select aria-label={t("재생 속도","Speed")} value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
        {[.5,1,2,4].map(k=><option key={k} value={k}>{k}×</option>)}
      </select>
      <button disabled={!ready} aria-label={t("처음으로","Reset")} onClick={()=>seek(0)}><RotateCcw size={16}/></button>
    </div>
    <div className={s.journeyChapters}>
      {inbound&&<button disabled={!viewer?.portal} aria-pressed={gateView} onClick={()=>{
        if(gateView){drivingView();return;}
        setPlaying(false);viewer?.gate();setGateView(true);
      }}>{site.crosses_portal?t("문주 보기","Gate view"):t("지하 문주 보기","Underground gate view")}</button>}
      {inbound&&site.crosses_portal&&<button disabled={!ready} onClick={()=>{if(viewer)seek(viewer.gateFraction,true)}}>{t("문주 근접 지점","Nearest to gate")}</button>}
      <button disabled={!ready} onClick={()=>{seek(1,true)}}>{t("판정 지점","Last allowed pose")}</button>
      <select aria-label={t("도착 후 전개","Vehicle configuration")} disabled={!viewer||gateView||!complete||!allowed}
        value={mode} onChange={e=>setMode(e.target.value)}>
        {spec.modes.map(key=><option value={key} key={key}>{modes[key]}</option>)}
      </select>
    </div>
    <div className={s.journeyResults} aria-live="polite">
      <div><h3>{inbound ? t("기준 진입·전개","Reference approach") : ["native","detour","apron"].includes(trial.approach) ? approachName(trial,en) : t("하역장 별도 시험","Local trial")} · {statusText(trial.status,en)}</h3>
        <p>{t("허용 거리","Clear distance")} {trial.travel.toFixed(2)} / {trial.total.toFixed(2)} m</p>
        {allowed&&<p>{t("도착 후 후면·측면 개방과 하역 자세를 볼 수 있습니다.","At the end, inspect the rear, side and unloading configurations.")}</p>}
        {trial.status==="turn"&&<p>{t("최대 조향각 35° 가정 · 후륜축 최소 회전반경","At 35° steering · Minimum rear axle radius")} {spec.radius} m</p>}
        {trial.status==="reserve"&&<p>{t("차체와 문주 사이가 여유 기준 20 mm의 경계에 있어 정지했습니다. 형상끼리 겹치지는 않았습니다.","Stopped at the 20 mm margin without geometric overlap.")}</p>}
        {trial.obstacle&&<p>{t("제한 부재","Obstacle")} · {trial.obstacle}</p>}
        {trial.part&&<p>{t("차량 부품","Vehicle part")} · {trial.part}</p>}
      </div>
      <div><h3>{numberOf(spec.id)} · {en ? englishNames[fleet.indexOf(spec)] : spec.name}</h3>
        <p>{t("차량 길이","Length")} {spec.length} m · {t("적재함 바닥","Deck")} {spec.deck} m</p>
        {inbound&&viewer?.portal&&<p>
          {site.crosses_portal?t("가정 문주","Assumed gate"):t("가정 지하 문주","Assumed underground gate")}
          {" · "}{t("안폭","Clear width")} {viewer.portal.width.toFixed(2)} m
          {" · "}{t("유효 높이","Clear height")} {viewer.portal.height.toFixed(2)} m
          <br/>{t("진입 시험에 사용한 치수입니다. 현장 실측은 확인되지 않았습니다.","These dimensions come from the access model. Site measurements are unverified.")}
        </p>}
        {inbound&&<p>{site.crosses_portal ? t("모델 기준 문주 수직 여유","Modeled gate clearance")+" "+site.overhead[fleet.indexOf(spec)]+" mm"
          : t("지상 사다리차 작업 구역 · 지하 게이트 미경유","Ground-level ladder truck area · Skips underground gate")}</p>}
        <p>{en ? site.trees+" trees · "+site.landscape+" landscape parts" : "수목 "+site.trees+"그루 · 조경 부재 "+site.landscape+"개"}</p>
      </div>
    </div>
  </>;
}

function Access({site,en,vehicle,onVehicle}:{site:Site;en:boolean;vehicle:number;onVehicle:(index:number)=>void}) {
  const t=label(en);
  const [routes,setRoutes]=useState<Routes>();
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  const [path,setPath]=useState(0);
  const spec=fleet[vehicle];
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/modular-robot/journey/v124/"+site.site+"-routes.json",{signal:ctrl.signal})
      .then(response=>{if (!response.ok) throw new Error();return response.json();})
      .then(data=>{if (!ctrl.signal.aborted) setRoutes(data);})
      .catch(()=>{if (!ctrl.signal.aborted) setFailed(true);});
    return ()=>ctrl.abort();
  },[site,retry]);
  const trials=routes?.trials.filter(row=>row.truck===spec.id);
  const trial=trials?.[path];
  function reload() {setFailed(false);setRetry(n=>n+1);}
  return <>
    <label>{t("트럭","Truck")}
      <select value={vehicle} onChange={e=>{setPath(0);onVehicle(Number(e.target.value));}}>
        {fleet.map((truck,i)=><option value={i} key={truck.id}>{numberOf(truck.id)} · {(en ? englishNames : koreanNames)[i]}</option>)}
      </select>
    </label>
    <label>{t("시험 경로","Trial route")}
      <select disabled={!routes} value={path} onChange={e=>setPath(Number(e.target.value))}>
        {trials?.map((row,i)=><option value={i} key={i}>{approachName(row,en)}</option>)}
      </select>
    </label>
    <div className={s.truckTrial}>
      {failed ? <p role="alert">{t("경로를 불러올 수 없습니다.","Unable to load trial.")} <button onClick={reload}>{t("다시 시도","Retry")}</button></p>
        : !routes||!trial ? <div className={s.journeyStage} role="status">{t("경로를 불러오고 있습니다.","Loading trial…")}</div>
        : <>
          {["arc_left","arc_right","reverse4m"].includes(trial.approach)&&<p>{t("하역장 근처에서 출발한 별도 시험입니다. 기준 진입 경로와 이어지지 않습니다.","This independent trial starts near the loading area. It has no connection to the gate route.")}</p>}
          <Stage key={[vehicle,path,retry].join("-")} {...{site,spec,routes,trial,en}} retry={reload}/>
        </>}
    </div>
  </>;
}

function Loading({en}:{en:boolean}) {
  const t=label(en);
  return <details className={s.journeyBench}>
    <summary>{t("트럭 적재함과 가구의 간섭 검사 20건","20 cargo clearance checks")}</summary>
    <div className={s.tableScroll}>
      <table className={s.latestTable}>
        <caption>{t("후면을 열고 바퀴 최저점을 적재함 바닥과 같은 높이 또는 20 mm 위에 두었습니다. 통과한 경우 17 mm 경사판 위에 남은 간격을 표시합니다.","Rear open, wheels level with the deck or raised 20 mm. Values show remaining clearance above the 17 mm ramp.")}</caption>
        <thead><tr><th>{t("트럭","Truck")}</th>
          {[t("세운 침대","Upright bed"),t("장롱 200 kg","Wardrobe 200 kg")].map(cargo=>
            [0,20].map(h=><th key={cargo+h}>{cargo} · +{h} mm</th>))}</tr></thead>
        <tbody>{fleet.map((spec,i)=><tr key={spec.id}>
          <th scope="row">{numberOf(spec.id)} · {(en?englishNames:koreanNames)[i]}</th>
          {data.loading.filter(row=>row.truck===spec.id).map(row=><td key={row.cargo+row.height}
            title={row.pair?.join(" / ")}>{row.clear ? row.gap+" mm" : t("간섭","Blocked")}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <p className={s.latestNote}>{t("200 kg 장롱은 하부 공간 121 mm를 가정한 벤치 시험 6건 중 4건을 통과했습니다. 단지별 실내 반출과 실제 상차는 시험하지 않았습니다.","The 200 kg wardrobe passed four of six bench trials assuming 121 mm underneath. Indoor wardrobe exits and actual loading remain untested.")}</p>
  </details>;
}

export default function Truck122({en,selected,setSelected,onIndoor}:{
  en:boolean;selected:string;setSelected:(id:string)=>void;onIndoor:()=>void;
}) {
  const t=label(en);
  const [vehicle,setVehicle]=useState(2);
  const [revision,setRevision]=useState(0);
  const controls=useRef<HTMLDivElement>(null);
  const site=sites.find(row=>row.site===selected) ?? sites[0];
  const candidates=(key:"bed_screen"|"wardrobe_truck_screen")=>sites.filter(row=>row[key].length)
    .map(row=>siteName(row,en)+(row.crosses_portal?"":t(" 지상"," ground"))+" "+row[key].map(numberOf).join("·")).join(", ");
  return <>
    <Help label={t("차량 시험 요약","Vehicle trial overview")}>
    <div className={s.truckStats}>
      <span>{t("침실 반출","Bedroom exits")} <strong>{totals.bedroom_exit}/{totals.indoors}</strong></span>
      <span>{t("기준 진입·전개","Reference access")} <strong>{totals.inbound_clear}/{totals.inbound}</strong></span>
      <span>{t("하역장 별도 시험","Local approaches")} <strong>{totals.local_dock}/{totals.local}</strong></span>
    </div>
    <p className={s.latestNote}>{t("방배와 한남의 차종별 경로는 10건 중 7건이 통과했습니다. 목동은 배수구 덮개가 타이어를 지지한다고 가정했습니다.","Seven of ten vehicle-specific routes passed in Bangbae and Hannam. Mokdong assumes load-bearing drain covers.")}</p>
    </Help>
    <div ref={controls} className={s.truckControls}>
      <label>{t("단지","Site")}
        <select value={site.site} onChange={e=>setSelected(e.target.value)}>
          {sites.map(row=><option key={row.site} value={row.site}>{siteName(row,en)}</option>)}
        </select>
      </label>
      <Access key={site.site+revision} {...{site,en,vehicle}} onVehicle={setVehicle}/>
    </div>
    <div className={s.tableScroll}>
      <table className={s.latestTable+" "+s.truckTable}>
        <caption>{t("침실 결과를 누르면 해당 단지의 반출 기록을 엽니다. 트럭별 판정을 누르면 기준 진입 경로를 재생할 수 있습니다.","Select a bedroom result to open the exit replay, or a truck result to inspect its reference route.")}</caption>
        <thead><tr><th>{t("단지","Site")}</th><th>{t("침실","Bedroom")}</th>
          {fleet.map((f,i)=><th key={f.id}>{numberOf(f.id)} · {(en?englishNames:koreanNames)[i].split(" ")[0]}</th>)}
          <th>{t("하역장","Local")}</th></tr></thead>
        <tbody>{sites.map(row=><tr key={row.site}>
          <th scope="row">{siteName(row,en)}</th>
          <td><button data-clear={row.indoor==="BEDROOM_EXIT"} onClick={()=>{setSelected(row.site);onIndoor();}}>
            {row.indoor==="BEDROOM_EXIT"?t("통과","Clear"):t("정지","Stopped")}</button></td>
          {row.inbound.map((status,i)=><td key={i}><button data-clear={status==="clear"}
            aria-label={[siteName(row,en),numberOf(fleet[i].id),statusText(status,en)].join(" ")}
            aria-pressed={row===site&&i===vehicle} onClick={()=>{
              setSelected(row.site);setVehicle(i);setRevision(r=>r+1);controls.current?.scrollIntoView();
            }}>{statusText(status,en)}</button></td>)}
          <td>{row.local_dock}/60</td>
        </tr>)}</tbody>
      </table>
    </div>
    <Help label={t("차량 진입 조건과 검토 후보","Access criteria and candidates")}>
    <p className={s.latestNote}>{t("진입 경로 49,630개 자세를 검사했습니다. 주황색은 예상 간섭 부재이며, ‘여유 부족’은 20 mm 기준에서 정지한 경우입니다. 하역장 시험은 단지별 4방향과 후진 경로 3종을 따로 검사해 540건 중 94건이 접근했고 87건이 전개까지 통과했습니다.","49,630 reference poses checked. Orange marks predicted obstructions. Margin stops use a 20 mm reserve. Local trials tested four headings and three reversing paths. Of 540 trials, 94 reached the target and 87 also cleared deployment.")}</p>
    <div className={s.journeySummary}>
      <h3>{t("후속 실측 후보","Candidates for field measurements")}</h3>
      <p>{t("침대 · 침실 반출, 기준 진입·전개, 적재함 높이","Bed · Bedroom exit, access and cargo clearance")} — {candidates("bed_screen")}</p>
      <p>{t("장롱 · 기준 진입·전개와 적재함 높이","Wardrobe · Access and cargo clearance")} — {candidates("wardrobe_truck_screen")}</p>
      <p>{t("각 구간을 독립적으로 검사했습니다. 침실에서 트럭까지의 연속 운반과 고정·출차는 검증 전입니다.","Each segment was checked independently. Continuous transfer, securing the load and departure remain unverified.")}</p>
    </div>
    <p className={s.latestNote}>{t("원베일리 05는 수관 앞에서 정지했습니다. 시험 경로에서 정차 위치를 앞당긴 대안을 볼 수 있습니다. 방배는 0.4.9 단지에 0.5.0 지형·경사로·승강기를 보완했습니다.","Truck 05 stopped at a tree crown in One Bailey. An earlier stop is available under trial routes. Bangbae combines the 0.4.9 model with 0.5.0 terrain, ramp and elevator data.")}</p>
    </Help>
    <Loading en={en}/>
    <details className={s.journeyBench}>
      <summary>{t("문주 통과와 방배 우회 시험","Gate and Bangbae detour checks")}</summary>
      <div className={s.journeyResults}>
        <div><h3>{t("문주 중앙 직진","Straight gate approach")} · {totals.clear_portals}/{totals.inbound}</h3>
          <p>{t("원베일리 지하 게이트를 포함해 문주만 따로 검사했습니다. 가상 차단봉을 내린 대조군은 45건 모두 정지했습니다.","Gate-only checks include the One Bailey underground gate. All 45 controls stopped with the simulated barrier lowered.")}</p></div>
        <div><h3>{t("방배그랑자이 우회","Bangbae detours")} · {data.detour_pass}/{data.detour_trials.toLocaleString("en-US")}</h3>
          <p>{t("우회 경로에서는 01~04가 진입과 전개를 통과했습니다. 이전 연석 4개를 복원하면 기준 경로 통과 차량이 3종에서 0종으로 줄었습니다.","Vehicles 01–04 cleared the detour and deployment. Restoring four earlier curbs reduced passes on the reference route from three to zero.")}</p></div>
      </div>
    </details>
  </>;
}
