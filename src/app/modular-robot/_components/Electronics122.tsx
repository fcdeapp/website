"use client";

import Help from "./Help";
import {createElement, useEffect, useRef, useState, type ReactNode} from "react";
import {ArrowUpRight, Box, Cable, ChevronLeft, ChevronRight, CircuitBoard, Layers3, Minus, Plus, Search} from "lucide-react";
import data from "../_data/electronics-v122.json";
import s from "./electronics.module.css";

const base = "/modular-robot/electronics/v122/";
type OpenScene = (site:string,frame:number)=>void;
type Board = keyof typeof data.boards;
type Text = (ko:string, en:string)=>string;
const boards:Board[] = ["pod","encoder","carrier"];
const names = (t:Text) => ({pod:t("모듈 I/O","Pod I/O"),encoder:t("엔코더 변환","Encoder buffer"),carrier:t("기둥 I/O","Column I/O")});
const netCount = boards.reduce((sum,k)=>sum+data.boards[k].nets,0);
const podCount = data.boards.pod.boards+data.boards.encoder.boards;
const groupCount = podCount+data.boards.carrier.boards;
const format = (n:number)=>n.toLocaleString("en-US");

function Facts({rows}:{rows:[string,ReactNode][]}) {
  return <dl className={s.facts}>{rows.map(([label,value])=>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function ImageView({file,label,t}:{file:string;label:string;t:Text}) {
  const svg = file.endsWith(".svg");
  const [scale,setScale]=useState(1);
  return <div className={s.image} data-schematic={svg}>
    <div className={s.artwork} tabIndex={svg?0:undefined} aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Static export with KiCad SVG or pre-encoded artwork. */}
      <img src={base+file} alt={label} loading="lazy" style={{width:(svg?scale*100:100)+"%"}} />
    </div>
    <div className={s.tools}>
      {svg&&<>
        <button aria-label={t("회로도 축소","Zoom out schematic")} disabled={scale<=1} onClick={()=>setScale(scale/2)}><Minus size={15}/></button>
        <button aria-label={t("회로도 원래 크기","Reset schematic zoom")} onClick={()=>setScale(1)}>{scale}×</button>
        <button aria-label={t("회로도 확대","Zoom in schematic")} disabled={scale>=8} onClick={()=>setScale(scale*2)}><Plus size={15}/></button>
      </>}
      <a href={base+file} target="_blank" rel="noopener noreferrer">{t("새 창에서 보기","Open full size")} <ArrowUpRight size={15} /></a>
    </div>
  </div>;
}

type Kind = "pod"|"column"|"assembly"|"fleet";
type Exit = typeof data.exits[number];

function Gallery({t,onScene,inspect}:{t:Text;onScene:OpenScene;inspect:(kind:Kind)=>void}) {
  const [view,setView]=useState(1);
  const views = [
    ["pod",t("모듈 조립","Pod"),t("A · 독립 모듈","A · Independent pod"),t("장면 01의 1–41프레임에서 받침면이 바닥 기준 114 mm에서 134 mm까지 올라갑니다.","In scene 01 the pad rises from 114 to 134 mm above the floor over frames 1–41.")],
    ["service",t("기판 점검","Service"),t("A · 덮개 아래의 기판과 배선","A · Boards and cable exits"),t("받침과 점검 덮개를 제거한 장면입니다. 모듈 I/O 기판과 엔코더 변환 기판에 플러그와 전선의 첫 굽힘 공간을 표시했습니다.","With the pad and covers removed, the proposed plugs and initial cable bends are visible on both boards.")],
    ["fleet",t("네 모듈","Four pods"),t("A · P0–P3 센서 배치","A · P0–P3 sensor layout"),t("모듈마다 전방·좌·우·상 방향의 거리 센서 기준축을 4개씩 배치했습니다. 3D에서 16개 기준축을 확인할 수 있습니다.","Each pod has four range reference axes pointing forward, left, right and up. Inspect all 16 in 3D.")],
    ["horizontal",t("수평","Level"),t("C · 방배 침대 결속","C · Secured bed at Bangbae"),t("방배 반출 기록의 첫 자세입니다. E0·E1 양쪽 기둥에 승강과 회전 신호를 위한 I/O 기판이 한 장씩 들어갑니다.","The first Bangbae frame shows the two end columns E0 and E1, each with an I/O board for lift and rotation signals.")],
    ["upright",t("직립","Upright"),t("C · 방배 90° 기울임","C · Bangbae 90° tilt"),t("739프레임에서 침대를 세운 모습입니다. 방배의 수평·직립 두 자세를 기계 STEP 모델의 부재 123개와 대조했습니다.","Frame 739 shows the upright bed. Both Bangbae poses were compared with 123 solids from the mechanical STEP models.")],
    ["mokdong_stop",t("목동 정지","Mokdong stop"),t("C · 목동 회전 제한","C · Turning limit at Mokdong"),t("시작점을 X축으로 −240 mm 옮긴 기록입니다. 다음 회전에서 간섭할 것으로 예측한 부재 M2000639를 빨간색으로 표시했습니다.","The starting point shifted −240 mm on X. The red part M2000639 would obstruct the next turn.")],
  ];
  const [file,label,title,description] = views[view];
  const scene=view<2?1:view===2?2:view===5?11:3;
  const trial=data.scenes.find(row=>row.scene===scene);
  const frame=view===4?739:view===5?trial?.frames??1:1;
  const b=data.blender;
  const two=(n:number)=>String(n).padStart(2,"0");
  return <>
    <div className={s.split}>
      <div>
        <ImageView file={"view-"+file+".webp"} label={title+" · "+label} t={t}/>
        <div className={s.choices} role="group" aria-label={t("Blender 장면","Blender scenes")}>
          {views.map(([id,name],i)=><button key={id} aria-pressed={view===i} onClick={()=>setView(i)}>{name}</button>)}
        </div>
      </div>
      <div className={s.copy}>
        <small>Blender {b.blender} · {t("장면","Scene")} {two(scene)} / {b.scenes}</small>
        <h3>{title}</h3><p>{description}</p>
        <Facts rows={[
          [t("기판 구성","Boards"),trial?t("공통 8장 + 기둥 2장","8 shared + 2 column boards"):t("모듈당 2장 · 총 8장","2 per pod · 8 total")],
          [t("외피 부품","Enclosure parts"),t("모듈당 23개","23 per pod")+(trial?t(" · 기둥당 7개"," · 7 per column"):"")],
          [t("출구 위 여유","Above cable exits"),t("모듈 ","Pod ")+data.pod.leads.deck_gap_mm+" mm"+(trial?t(" · 기둥 "," · Column ")+data.column.leads.deck_gap_mm+" mm":"")],
          trial?[t("장면 내 위치","Scene frame"),format(frame)+" / "+format(trial.frames)]:[t("받침 승강 거리","Lift stroke"),data.stroke+" mm"],
        ]}/>
        <p className={s.note}>{t("형상 검사에서 외피·기판·배선 출구의 부피 겹침은 0건입니다. 실제 커넥터와 전체 가동 범위는 검증 전입니다.","No volume overlaps were detected between shells, boards and proposed exits. Physical connectors and the full range of motion remain unverified.")}</p>
        {trial?<button className={s.link} onClick={()=>onScene(trial.site,frame)}>{t("건물에서 이 자세 보기","View this pose in the building")} ↑</button>:
          <button className={s.link} onClick={()=>inspect(view===0?"assembly":view===1?"pod":"fleet")}>{t("이 장면을 3D로 보기","Inspect this scene in 3D")} →</button>}
      </div>
    </div>
    <details className={s.index}>
      <summary>{t("장면 03–11 · 단지별 운반 기록","Scenes 03–11 · Site replays")} · {format(b.C_frames)} {t("프레임","frames")}</summary>
      <p className={s.note}>{t("Blender의 20 Hz 자세 21개 채널을 대조했습니다. 단지를 누르면 같은 기록에 건물을 더해 재생합니다. 원베일리의 1 ms 접지 이탈은 가장 가까운 프레임으로 연결됩니다.","The Blender review checked 21 channels at 20 Hz. Open a site to see the same recording in its building. The 1 ms loss of contact at One Bailey links to the nearest frame.")}</p>
      <div className={s.scroll}><table>
        <thead><tr>{[t("장면","Scene"),t("단지","Site"),t("결과","Outcome"),t("프레임","Frames"),t("제어 기록","Control rows"),t("최대 조향각","Peak steering"),t("바퀴당 추정 최대","Peak per wheel"),t("주요 자세","Key pose")].map(v=><th key={v}>{v}</th>)}</tr></thead>
        <tbody>{data.scenes.map(row=><tr key={row.site}>
          <td>{two(row.scene)}</td><td><button className={s.link} onClick={()=>onScene(row.site,1)}>{t(row.name,row.site.replaceAll("_"," "))} ↑</button></td>
          <td>{row.passed?t("통과","Clear"):t("정지","Stopped")}</td><td>{format(row.frames)}</td>
          <td>{format(row.samples)}</td><td>{row.steering.toFixed(2)}°</td><td>{format(row.peak)} / s</td>
          <td><button className={s.link} onClick={()=>onScene(row.site,row.events[0]?.nearest_frame??row.frames)}>
            {row.events.length?t("접지 이탈","Loss of contact")+" · "+row.events[0].t+" s":row.block??t("통과 완료","Final pose")} ↑
          </button></td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </>;
}

function Inspection({t,initial,initialRoute,wire}:{t:Text;initial:Kind;initialRoute:string;wire:(exit:Exit)=>void}) {
  const host=useRef<HTMLDivElement>(null);
  const [kind,setKind]=useState<Kind>(initial);
  const [open,setOpen]=useState(true);
  const [zoom,setZoom]=useState(1);
  const [failed,setFailed]=useState(false);
  const [route,setRoute]=useState(initialRoute);
  const [frame,setFrame]=useState(1);
  const [axes,setAxes]=useState(true);
  const assembly=kind==="assembly"||kind==="fleet";
  const fit=kind==="column"?data.column:data.pod;
  const exits=data.exits.filter(e=>e.kind===kind);
  const exit=exits[Number(route)];
  const labels={pod:t("모듈","Pod"),column:t("기둥","Column"),assembly:t("받침 승강","Pad lift"),fleet:t("센서 배치","Sensor layout")};
  useEffect(()=>{
    const el=host.current;
    const error=()=>setFailed(true);
    el?.addEventListener("housing-error",error);
    if (!document.querySelector("script[data-housing]") && !customElements.get("housing-viewer")) {
      const script=document.createElement("script");
      script.type="module";
      script.dataset.housing="1";
      script.src="/modular-robot/enclosure-v122.js";
      script.onerror=()=>{script.remove();error();};
      document.body.append(script);
    }
    return ()=>el?.removeEventListener("housing-error",error);
  },[]);
  return <div className={s.split}>
    <div>
      <div className={s.viewer} ref={host}>
        {failed?<ImageView t={t} file={kind==="fleet"?"view-fleet.webp":assembly?"view-pod.webp":"view-service.webp"} label={t("모듈 렌더","Pod render")}/>:
          createElement("housing-viewer",{key:kind,"data-kind":kind,"data-open":String(open),"data-zoom":zoom,
            "data-route":route,"data-axes":String(axes),"data-frame":frame,"aria-hidden":true})}
        {!failed&&<div className={s.tools}>
          {assembly?<button aria-pressed={axes} onClick={()=>setAxes(!axes)}>{axes?t("광축 숨기기","Hide axes"):t("광축 보기","Show axes")}</button>:
            <button aria-pressed={open} onClick={()=>{setOpen(!open);setZoom(1);}}>{open?t("덮개 닫기","Close covers"):t("덮개 열기","Open covers")}</button>}
          <button aria-label={t("축소","Zoom out")} disabled={zoom<=.6} onClick={()=>setZoom(Math.max(.6,zoom-.2))}><Minus size={16}/></button>
          <button aria-label={t("확대","Zoom in")} disabled={zoom>=2} onClick={()=>setZoom(Math.min(2,zoom+.2))}><Plus size={16}/></button>
        </div>}
      </div>
      <div className={s.choices}>{(Object.keys(labels) as Kind[]).map(key=>
        <button key={key} aria-pressed={key===kind} onClick={()=>{setKind(key);setRoute("all");setOpen(true);setZoom(1);}}>{labels[key]}</button>)}
      </div>
    </div>
    <div className={s.copy}>
      <small>3D · {t("설계 검토","Design review")}</small>
      <h3>{assembly?labels[kind]:kind==="pod"?t("모듈 내부","Inside the pod"):t("기둥 내부","Inside the column")}</h3>
      {failed&&<p role="alert">{t("3D를 열지 못해 모듈 렌더를 표시합니다.","3D unavailable. Showing a pod render.")}</p>}
      {assembly?<><p>{t("받침을 움직이거나 화면을 돌려 네 방향의 기준축을 살펴보세요. 전방은 청록색, 좌우는 주황색, 상향은 파란색입니다.","Raise the pad or rotate the scene. Teal shows forward, orange shows left and right, and blue points upwards.")}</p>
        <label className={s.route}>{t("받침 높이","Pad height")} · {(data.pad[0]+data.stroke*(frame-1)/40).toFixed(1)} mm
          <input type="range" min={1} max={41} value={frame} disabled={failed} onChange={e=>setFrame(Number(e.target.value))}/>
        </label>
        <Facts rows={[[t("장면","Scene"),kind==="fleet"?"02 · P0–P3":"01 · P2"],[t("프레임","Frame"),frame+" / 41"],
          [t("광축","Optical axes"),kind==="fleet"?data.optics:4]]}/>
        <p className={s.note}>{t("표시한 축은 Blender의 가상 배치입니다. 실제 렌즈 위치와 시야는 실측 전입니다.","These Blender axes are references. Lens positions and fields of view remain unmeasured.")}</p>
      </>:<>
        <p>{t("드래그해서 회전하고, 커넥터를 골라 해당 플러그와 첫 굽힘만 표시할 수 있습니다.","Drag to rotate. Select a connector to isolate its proposed plug and first bend.")}</p>
        <label className={s.route}>{t("배선 출구","Lead exit")}
          <select value={route} onChange={e=>{setRoute(e.target.value);setOpen(true);setZoom(1);}}>
            <option value="all">{t("전체 출구","All exits")} · {exits.length}</option>
            <option value="none">{t("기판만 보기","Boards only")}</option>
            {exits.map((r,i)=><option value={i} key={r.id}>{names(t)[r.board as Board]} · {r.connector}</option>)}
          </select>
        </label>
        {exit?<><Facts rows={[
          [t("접점","Contacts"),exit.contacts],[t("출발 좌표","Start"),exit.start.join(", ")+" mm"],
          [t("종료 좌표","End"),exit.end.join(", ")+" mm"],
          [t("묶음 외경","Bundle diameter"),exit.diameter+" mm"],[t("굽힘 반경","Bend radius"),exit.radius+" mm"],
          [t("모델 경로","Model path"),exit.path+" mm"],
        ]}/><button className={s.link} onClick={()=>wire(exit)}>{t("이 출구의 배선 보기","See wiring for this exit")} →</button></>:
        <Facts rows={[
          [t("외곽 크기","Envelope"),fit.envelope_mm.join(" × ")+" mm"],
          [t("장착 기판","Boards"),kind==="pod"?t("모듈 I/O · 엔코더 변환","Pod I/O · Encoder buffer"):t("기둥 I/O","Column I/O")],
          [t("분리형 덮개","Removable covers"),fit.lids.length],
          [t("기판 위 여유","Above board"),fit.upper_clearance_mm+" mm"],
          [t("출구 위 여유","Above exits"),fit.leads.deck_gap_mm+" mm"],
          [t("겹침 부피 발생","Overlap count"),fit.positive_volume_cover_intersections],
        ]}/>}
        <p className={s.note}>{t("출구는 각 외피의 로컬 좌표에서 첫 90° 굽힘까지만 모델링했습니다. 실제 배선 절단 길이는 미정입니다.","Coordinates are local to each enclosure. Only the first 90° bend is modeled. Cut lengths remain undetermined.")}</p>
      </>}
    </div>
  </div>;
}

function Circuit({t,inspect}:{t:Text;inspect:(board:Board)=>void}) {
  const [id,select]=useState<Board>("pod");
  const [schematic,show]=useState(false);
  const b=data.boards[id];
  const title=names(t)[id];
  const description={
    pod:t("받침 높이와 하중, 두 승강기 위치, 걸쇠와 핀 상태, IMU, 거리 센서 허브, 조향각 신호를 연결합니다.","Routes load pad height and load, dual lift positions, latch and pin states, IMU, range hub and steering signals."),
    encoder:t("좌우 바퀴의 A/B 신호 네 개를 5 V에서 3.3 V로 변환합니다. J3의 오른쪽 A는 8번, B는 7번입니다.","Converts four wheel A/B signals from 5 V to 3.3 V. On J3, right A is pin 8 and right B is pin 7."),
    carrier:t("기둥 양쪽의 승강·회전 절대 위치와 클램프, 결속대, 잠금, 상하한 및 하중 유지 상태를 감시합니다.","Monitors absolute lift and rotation positions, clamps, straps, locks, travel limits and load retention at both columns."),
  };
  return <>
    <div className={s.choices} role="group" aria-label={t("기판 종류","Board type")}>
      {boards.map(k=><button key={k} aria-pressed={id===k} onClick={()=>select(k)}>{names(t)[k]}</button>)}
    </div>
    <div className={s.split}>
      <div>
        <ImageView key={id+String(schematic)} file={id+(schematic?".svg":".webp")} t={t} label={title+" · "+(schematic?t("회로도","Schematic"):"PCB")}/>
        <div className={s.choices}>
          <button aria-pressed={!schematic} onClick={()=>show(false)}>{t("기판 상면","Board top")}</button>
          <button aria-pressed={schematic} onClick={()=>show(true)}>{t("회로도","Schematic")}</button>
          <button onClick={()=>inspect(id)}>{t("이 기판의 배선","Board wiring")} →</button>
        </div>
      </div>
      <div className={s.copy}>
        <small>KiCad {b.kicad} · {id==="carrier"?"C / E0–E1":"A + C / P0–P3"}</small>
        <h3>{title}</h3><p>{description[id]}</p>
        <Facts rows={[
          [t("기판 규격","Dimensions"),b.size.join(" × ")+" × "+b.thickness+" mm · "+b.layers+t("층"," layers")],
          [t("수량과 회로망","Quantity and nets"),t(`${b.boards}장 · 기판당 ${b.nets}개 넷`,`${b.boards} boards · ${b.nets} nets each`)],
          [t("회로·배치 검사","Circuit and layout"),`ERC ${b.erc} · DRC ${b.drc}`],
          [t("연결 검사","Connectivity"),t(`미연결 ${b.unconnected} · 회로도 불일치 ${b.parity}`,`${b.unconnected} unconnected · ${b.parity} mismatches`)],
        ]}/>
        <p className={s.note}>{id==="encoder"?t(`입출력 논리 조합 ${data.vectors}개를 검사했습니다. 기록에서 추정한 바퀴당 최대치는 초당 약 ${format(data.peakCounts)}카운트입니다. 전기 파형은 아직 측정하지 않았습니다.`,`Checked ${data.vectors} logic vectors. Estimated peak per wheel is ${format(data.peakCounts)} counts/s. Electrical waveforms have yet to be measured.`):t("두 층을 사용한 수동 신호판입니다. 벤치 설계 한도는 0–3.6 V, 경로당 20 mA이며 전력 변환과 접점 절연 기능은 없습니다.","Passive signal routing with a bench design limit of 0–3.6 V and 20 mA per path. No power conversion or contact isolation.")}</p>
        <details className={s.components}><summary>{t("기판 한 장의 부품","Components per board")}</summary>
          {b.components.map(row=><div key={row.ref}><code>{row.ref}<br/>{row.footprint}</code><span>{row.value} × {row.count}<br/>{t("전체","Total")} {row.total}</span></div>)}
        </details>
        <details className={s.components}>
          <summary>{t("커넥터와 회로 구성","Connector and circuit notes")}</summary>
          <p className={s.note}>{id==="pod"?t("J1–J6은 각각 J7–J12에 직결됩니다. 받침 높이·하중, 주·보조 승강, 걸쇠·핀, IMU, 거리 허브, 조향각 순입니다. 제어 기록의 최대 조향 절대각은 92.44°입니다.","J1–J6 connect directly to J7–J12 in order for pad height and load, dual lift, latches and pin, IMU, range hub and steering. Peak recorded steering magnitude was 92.44°.")
          :id==="carrier"?t("J1–J4는 J5–J8과 연결됩니다. 승강·회전 위치, 클램프·결속·잠금, 상하한·하중 유지 신호를 구분합니다. 한 축으로 기록된 시험에서는 두 기둥의 동기 오차를 확인할 수 없습니다.","J1–J4 connect to J5–J8 for lift, rotation, clamping and lock states, limits and load retention. Equivalent-axis records cannot establish synchronization between the columns.")
          :t("SN74LVC125AD의 출력 허용 신호는 J3.4에 연결됩니다. 10 kΩ 풀업과 입력별 47 kΩ 풀다운을 사용하며 비활성 출력은 고임피던스입니다. 회전당 6,533카운트 가정으로 추정했습니다.","The SN74LVC125AD output enable at J3.4 uses a 10 kΩ pull-up. Each input has a 47 kΩ pull-down. Disabled outputs are high impedance. Rate estimates assume 6,533 counts per revolution.")}</p>
        </details>
      </div>
    </div>
  </>;
}

type Table = "contacts"|"system"|"simulation"|"plugs"|"continuity"|"logic"|"bench"|"optics"|"exits";
const pageSize=10;
function Wiring({t,initial,connector,inspect}:{t:Text;initial:Board|"";connector:string;inspect:(exit:Exit)=>void}) {
  const [rows,setRows]=useState<Record<Table,string[][]>>();
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const [table,setTable]=useState<Table>("contacts");
  const [board,setBoard]=useState<Board|"">(initial);
  const [mode,setMode]=useState("");
  const [query,setQuery]=useState(connector?"/"+connector+".":"");
  const [page,setPage]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(base+"wiring.json",{signal:controller.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json();})
      .then(value=>{if(!controller.signal.aborted)setRows({...value,exits:data.exits.map(r=>[
        r.board,r.connector,String(r.contacts),r.start.join(", "),r.end.join(", "),String(r.diameter),String(r.radius),String(r.path),
      ])});})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[attempt]);
  if(failed)return <button onClick={()=>{setFailed(false);retry(n=>n+1);}}>{t("배선표 다시 불러오기","Retry wiring data")}</button>;
  if(!rows)return <p role="status">{t("배선표를 불러오는 중","Loading connections")}</p>;
  const config=t("구성","Mode");
  const titles={
    contacts:[t("기판 접점","Board contacts"),config,t("커넥터·핀","Connector and pin"),t("넷 이름","Net"),t("연결 대상","Endpoint")],
    plugs:[t("플러그","Plugs"),config,t("위치","Location"),t("후보 하우징","Proposed mate"),t("사용 접점","Populated"),...Array.from({length:8},(_,i)=>t("핀 ","Pin ")+(i+1))],
    exits:[t("배선 출구","Lead exits"),t("기판","Board"),t("커넥터","Connector"),t("접점","Contacts"),t("출발 XYZ","Start XYZ"),t("종료 XYZ","End XYZ"),t("외경","Diameter"),t("굽힘 반경","Bend radius"),t("경로 길이","Path length")],
    system:[t("전원·구동 계통","System wiring"),config,t("장치","Unit"),t("출발","From"),t("도착","To"),t("설계 메모","Design note")],
    continuity:[t("기판 도통표","Continuity"),t("기판","Board"),t("회로망","Net"),t("동일 넷 패드","Pads on net"),t("실물 검사","Physical test")],
    logic:[t("엔코더 논리","Encoder logic"),"OE_N","J1.2","J1.3","J2.2","J2.3","J3.1","J3.2","J3.8","J3.7"],
    optics:[t("광축","Optical axes"),t("모듈","Pod"),t("슬롯","Slot"),t("센서","Sensor"),"X mm","Y mm","Z mm","dX","dY","dZ"],
    simulation:[t("시뮬레이션 대응","Simulation I/O"),config,t("종류","Type"),t("신호","Signal"),t("연결 대상","Endpoint")],
    bench:[t("벤치 모델","Bench models"),t("모델","Model"),t("모듈","Pods"),t("센서","Sensors"),t("구동","Actuators"),t("기존 결과","Source result"),t("기존 사유","Source reasons")],
  };
  const hasMode=["contacts","plugs","system","simulation"].includes(table);
  const hasBoard=["contacts","plugs","continuity","exits"].includes(table);
  const filtered=rows[table].filter(row=>
    (!hasMode||!mode||row[0].includes(mode))&&
    (!hasBoard||!board||(table==="continuity"||table==="exits"?row[0]===board:row[1].includes("/"+board+"/")))&&
    row.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const pages=Math.ceil(filtered.length/pageSize);
  const start=page*pageSize;
  const notes={
    exits:t("커넥터 번호를 누르면 3D에서 해당 출구를 확인할 수 있습니다. 모든 치수는 mm 단위입니다. 길이는 첫 굽힘까지의 경로이며 절단 길이는 미정입니다.","Select a connector to inspect its exit in 3D. Dimensions are in mm. Lengths cover the initial bend only. Cut lengths remain undetermined."),
    contacts:t("A+C는 두 구성에 공통입니다. 기판별로 J 번호가 독립입니다. 5 V와 3.3 V 단자의 모양이 같아 오접속 위험이 있습니다. 실제 외부 단자와 절단 길이는 미정입니다.","A+C is shared. J numbers are board-specific. The 5 V and 3.3 V connectors share a form factor and could be confused. External pin assignments and cut lengths remain open."),
    plugs:t("NC는 비워 둔 접점이고 빈 칸은 해당 핀이 없다는 뜻입니다. 침대용 C의 모듈 I/O J3·J9에서는 2·3번을 비웁니다.","NC is unpopulated. A blank indicates no pin. In C, pod I/O J3 and J9 leave pins 2 and 3 unpopulated."),
    system:t("구동 전력과 모터·브레이크 계통은 센서 기판과 분리했습니다. 외부 장치와 미정 항목을 함께 표시합니다.","Power, motor and brake circuits are separate from the sensor boards. The table includes external and unresolved items."),
    continuity:t("실장 전 기판의 넷별 패드 목록입니다. 52개 넷 모두 실물 도통 검사는 진행 전입니다.","Groups list pads on bare boards. Physical continuity testing is pending on all 52 nets."),
    logic:t("입력 4개와 출력 허용 신호의 이상 논리 조합입니다. Z는 고임피던스입니다. 실측 파형과 전기 부하는 포함하지 않습니다.","Ideal combinations of four inputs and output enable. Z indicates high impedance. Waveforms and electrical loading remain unmeasured."),
    optics:t("모듈 로컬 좌표와 방향 단위벡터입니다. A는 모듈당 4개, C의 시험 기록은 모듈당 전방 0번만 사용합니다.","Pod-local coordinates and direction unit vectors. A uses four axes per pod. The C trial only uses forward slot 0."),
    simulation:t("C의 구동 14개와 센서 18개를 시험 신호에 대응시켰습니다. 승강·회전은 각각 하나의 등가 축입니다.","C maps 14 actuators and 18 sensors. Lift and roll each use a single equivalent axis."),
    bench:t("단일 모듈과 4모듈 모델 94개의 입출력 이름 대조 결과입니다. 기존 인양·운반 시험은 85건 중 52건이 통과했고 마찰 변화, 충격, 패드 미끄러짐 3건은 감지하지 못했습니다.","I/O names were checked across 94 single- and four-pod models. In the original bench tests 52 of 85 passed. Changes in friction, impact and pad slip went undetected."),
  };
  return <>
    <div className={s.choices}>
      {(Object.keys(titles) as Table[]).map(type=><button key={type} aria-pressed={type===table} onClick={()=>{
        setTable(type);setQuery("");setPage(0);setBoard("");setMode("");
      }}>{titles[type][0]} · {rows[type].length}</button>)}
    </div>
    <div className={s.filters}>
      {hasMode&&<select aria-label={t("운반 구성","Configuration")} value={mode} onChange={e=>{setMode(e.target.value);setPage(0);}}>
        <option value="">{t("모든 구성","All configurations")}</option>
        <option value="A">A · {t("독립 모듈","Pods")}</option><option value="C">C · {t("침대 운반","Carrier")}</option>
      </select>}
      {hasBoard&&<select aria-label={t("기판 종류","Board type")} value={board} onChange={e=>{setBoard(e.target.value as Board|"");setPage(0);}}>
        <option value="">{t("모든 기판","All boards")}</option>
        {boards.map(k=><option key={k} value={k}>{names(t)[k]}</option>)}
      </select>}
      <label><Search size={16}/><input type="search" value={query} aria-label={t("배선 검색","Search wiring")} placeholder={table==="contacts"?"P2/encoder · J3.8 · ANGLE":t("현재 표 검색","Search this table")} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
    </div>
    <div className={s.scroll} key={table}>
      <table aria-label={titles[table][0]}>
        <thead><tr>{titles[table].slice(1).map(title=><th key={title}>{title}</th>)}</tr></thead>
        <tbody>{filtered.slice(start,start+pageSize).map((row,i)=>
          <tr key={start+i}>{row.map((cell,j)=><td key={j}>{table==="exits"&&j===1?
            <button className={s.link} onClick={()=>inspect(data.exits.find(r=>r.board===row[0]&&r.connector===cell)!)}>{cell} ↗</button>
            :cell==="UNTESTED"?t("미실시","Untested"):cell}</td>)}</tr>)}</tbody>
      </table>
      {!filtered.length&&<p>{t("조건에 맞는 항목이 없습니다.","No matching entries.")}</p>}
    </div>
    <div className={s.pager}>
      <span role="status">{filtered.length?start+1:0}–{Math.min(filtered.length,start+pageSize)} / {filtered.length}</span>
      <button aria-label={t("이전 페이지","Previous page")} disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft size={18}/></button>
      <button aria-label={t("다음 페이지","Next page")} disabled={page+1>=pages} onClick={()=>setPage(page+1)}><ChevronRight size={18}/></button>
    </div>
    <p className={s.note}>{notes[table]}</p>
  </>;
}

export default function Electronics122({en,onScene}:{en:boolean;onScene:OpenScene}) {
  const t:Text=(ko,english)=>en?english:ko;
  const [tab,setTab]=useState("gallery");
  const [board,setBoard]=useState<Board|"">("");
  const [connector,setConnector]=useState("");
  const [kind,setKind]=useState<Kind>("pod");
  const [route,setRoute]=useState("all");
  const menu=useRef<HTMLDivElement>(null);
  function openTab(id:string) {
    setTab(id);
    if ((menu.current?.getBoundingClientRect().top??100)<80) menu.current?.scrollIntoView();
  }
  const tabs=[
    {id:"gallery",icon:Layers3,label:t("Blender 외피","Blender views")},
    {id:"inspect",icon:Box,label:t("3D 내부 보기","3D inspection")},
    {id:"circuit",icon:CircuitBoard,label:t("기판과 회로","Boards and circuits")},
    {id:"wiring",icon:Cable,label:t("배선표","Wiring")},
  ];
  return <div className={s.design}>
    <Help label={t("모듈 구성과 기판 수","Modules and board counts")}>
    <p className={s.lead}>{t(
      "v1.2.5에서 유지한 v1.2.2 저전압 벤치 설계입니다. 새 휠·축의 조립과 좁은 차체의 전장 재배치는 검증 전입니다. 네 모듈이 독립적으로 움직이는 A와 침대 양끝에 기둥을 더한 C의 배선과 장착 공간을 비교할 수 있습니다.",
      "Wheel and axle installation and compact wiring remain unverified. The v1.2.2 low-voltage bench designs retained for v1.2.5 cover the independent pods in A and the two additional bed columns in C.")}</p>
    <div className={s.configs}>{(["A","C"] as const).map(mode=>{
      const p=data.plugs[mode], count=mode==="A"?podCount:groupCount;
      return <div key={mode}><strong>{mode} · {mode==="A"?t("독립 모듈","Independent pods"):t("침대 운반","Bed carrier")}</strong>
        <span>{t(`기판 ${count}장 · 플러그 ${p.plugs}개 · ${p.populated_contacts}접점`,`${count} boards · ${p.plugs} plugs · ${p.populated_contacts} contacts`)}</span></div>;
    })}</div>
    </Help>
    <div className={s.tabs} ref={menu} role="group" aria-label={t("설계 자료","Design views")}>
      {tabs.map(({id,label,icon:Icon})=><button key={id} aria-pressed={tab===id} onClick={()=>{if(tab!==id){setBoard("");setConnector("");setKind("pod");setRoute("all");setTab(id);}}}><Icon size={17} strokeWidth={1.65}/>{label}</button>)}
    </div>
    <div className={s.panel}>
      {tab==="gallery"&&<Gallery t={t} onScene={onScene} inspect={key=>{setKind(key);openTab("inspect");}}/>}
      {tab==="inspect"&&<Inspection t={t} initial={kind} initialRoute={route} wire={exit=>{
        setBoard(exit.board as Board);setConnector(exit.connector);openTab("wiring");
      }}/>}
      {tab==="circuit"&&<Circuit t={t} inspect={key=>{setBoard(key);setConnector("");openTab("wiring");}}/>}
      {tab==="wiring"&&<Wiring t={t} initial={board} connector={connector} inspect={exit=>{
        setKind(exit.kind as Kind);
        setRoute(String(data.exits.filter(e=>e.kind===exit.kind).indexOf(exit)));
        openTab("inspect");
      }}/>}
    </div>
    <Help label={t("검사 범위","Review scope")}><div className={s.summary}>
      <strong>{t("검사 범위","Review scope")}</strong>
      <p>{t(
        `기판 3종의 넷 ${netCount}개를 핀맵과 대조했습니다. 배선표의 ${data.contacts}개 접점은 모든 선택 사양을 합한 수입니다. ${data.sites}개 단지의 기존 100 Hz 기록 ${format(data.samples)}행으로 신호 대응을 확인했습니다. 새 기판의 실물 통전과 주행 시험은 아직 진행하지 않았습니다.`,
        `The ${netCount} nets across three board designs were checked against pin maps. The ${data.contacts} contacts include all options. Signal mappings were checked against ${format(data.samples)} existing 100 Hz samples from ${data.sites} sites. Power-on and driving tests with the new hardware are pending.`)}</p>
    </div></Help>
  </div>;
}
