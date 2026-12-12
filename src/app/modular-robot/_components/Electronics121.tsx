"use client";

import {createElement, useEffect, useRef, useState, type ReactNode} from "react";
import {ArrowUpRight, Box, Cable, ChevronLeft, ChevronRight, CircuitBoard, Layers3, Minus, Plus, Search} from "lucide-react";
import data from "../_data/electronics-v121.json";
import s from "./electronics.module.css";

const base = "/modular-robot/electronics/v121/";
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

function Gallery({t}:{t:Text}) {
  const [view,setView] = useState(1);
  const views = [
    ["pod",t("모듈 조립","Pod"),t("A · 독립 모듈","A · Independent pod"),t("받침면은 바닥에서 114 mm 높이에 있습니다. Blender의 1–41프레임에서 134 mm까지 올라갑니다.","The load pad starts 114 mm above the floor and rises to 134 mm over Blender frames 1–41.")],
    ["service",t("기판 점검","Service"),t("A · 덮개 아래의 두 기판","A · Two boards under the covers"),t("받침과 점검 덮개를 열어 모듈 I/O와 엔코더 변환 기판의 장착 위치를 보여줍니다. 두 기판은 네 모듈에 한 장씩 들어갑니다.","With the load pad and service covers removed, the pod I/O and encoder buffer boards are visible. Each of the four pods contains one of each.")],
    ["fleet",t("네 모듈","Four pods"),t("A · P0–P3 배치","A · P0–P3 layout"),t("네 모듈에 거리 센서 기준축을 18개 배치했습니다. 전방 P2·P3에는 안쪽 29°, 위쪽 9.3°로 향하는 대각선 축을 하나씩 추가했습니다.","The four pods have 18 range sensor axes. The front pods P2 and P3 each add a diagonal axis angled 29° inward and 9.3° upward.")],
    ["horizontal",t("수평","Level"),t("C · 침대 결속","C · Secured bed"),t("방배 침실 반출 기록의 첫 자세입니다. 네 모듈에 양단 기둥 E0·E1을 연결하고 각 기둥에 I/O 기판을 한 장씩 추가합니다.","In the first Bangbae frame, two end columns connect the four pods. Each column E0 and E1 has its own I/O board.")],
    ["upright",t("직립","Upright"),t("C · 90° 기울임","C · 90° tilt"),t("방배 기록 739프레임에서 침대를 세운 모습입니다. 기둥의 승강·회전 위치를 감시하도록 설계했으며 양단의 동기 오차는 아직 확인하지 못했습니다.","Frame 739 shows the upright bed. The column boards monitor lift and rotation. The recorded equivalent axes cannot establish the synchronization error between the two ends.")],
  ];
  const [file,label,title,description] = views[view];
  const c = view>=3;
  const b = data.blender;
  return <div className={s.split}>
    <div>
      <ImageView file={"view-"+file+".webp"} label={title+" · "+label} t={t}/>
      <div className={s.choices} role="group" aria-label={t("Blender 장면","Blender scenes")}>
        {views.map(([id,name],i)=><button key={id} aria-pressed={view===i} onClick={()=>setView(i)}>{name}</button>)}
      </div>
    </div>
    <div className={s.copy}>
      <small>Blender {b.blender} · {t("장면","Scene")} {c?"03":view===2?"02":"01"} / 03</small>
      <h3>{title}</h3><p>{description}</p>
      <Facts rows={[
        [t("기판 구성","Boards"),c?t(`공통 ${podCount}장 + 기둥 2장`,`${podCount} shared + 2 column boards`):t(`모듈당 2장 · 총 ${podCount}장`,`2 per pod · ${podCount} total`)],
        [t("외피 부품","Enclosure parts"),t(`모듈당 ${data.pod.cover_solids}개`,`${data.pod.cover_solids} per pod`)+(c?t(" · 기둥당 7개"," · 7 per column"):"")],
        [t("기판 위 여유","Above board"),t("모듈 ","Pod ")+data.pod.upper_clearance_mm.toFixed(1)+" mm"+(c?t(" · 기둥 "," · Column ")+data.column.upper_clearance_mm.toFixed(1)+" mm":"")],
        c?[t("방배 자세 기록","Bangbae replay"),t(`${format(b.C_frames)}프레임 · ${b.channels}개 채널`,`${format(b.C_frames)} frames · ${b.channels} channels`)]:[t("승강 거리","Lift stroke"),data.stroke+" mm"],
      ]}/>
      <p className={s.note}>{t("외피와 기판의 형상 검사에서 겹침은 0건입니다. 여유 치수는 짝 커넥터와 케이블 굴곡을 제외한 값입니다.","No overlapping volumes were found in the enclosure and PCB fit checks. Clearances exclude mating connectors and cable bends.")}</p>
      {c&&<a className={s.link} href="#moving-journey">{t("운반 시뮬레이션 보기","View transport simulation")} ↑</a>}
    </div>
  </div>;
}

function Inspection({t}:{t:Text}) {
  const host=useRef<HTMLDivElement>(null);
  const [kind,setKind]=useState<"pod"|"column">("pod");
  const [open,setOpen]=useState(true);
  const [zoom,setZoom]=useState(1);
  const [failed,setFailed]=useState(false);
  const fit=data[kind];
  const pod=kind==="pod";
  useEffect(()=>{
    const el=host.current;
    const error=()=>setFailed(true);
    el?.addEventListener("housing-error",error);
    if (!document.querySelector("script[data-housing]") && !customElements.get("housing-viewer")) {
      const script=document.createElement("script");
      script.type="module";
      script.dataset.housing="1";
      script.src="/modular-robot/enclosure-v121.js";
      script.onerror=()=>{script.remove();error();};
      document.body.append(script);
    }
    return ()=>el?.removeEventListener("housing-error",error);
  },[]);
  return <div className={s.split}>
    <div>
      <div className={s.viewer} ref={host}>
        {failed?<ImageView t={t} file="view-service.webp" label={t("모듈 점검","Pod service")}/>:
          createElement("housing-viewer",{key:kind,"data-kind":kind,"data-open":String(open),"data-zoom":zoom,"aria-hidden":true})}
        {!failed&&<div className={s.tools}>
          <button aria-pressed={open} onClick={()=>{setOpen(!open);setZoom(1);}}>{open?t("덮개 닫기","Close covers"):t("덮개 열기","Open covers")}</button>
          <button aria-label={t("축소","Zoom out")} disabled={zoom<=.6} onClick={()=>setZoom(Math.max(.6,zoom-.2))}><Minus size={16}/></button>
          <button aria-label={t("확대","Zoom in")} disabled={zoom>=2} onClick={()=>setZoom(Math.min(2,zoom+.2))}><Plus size={16}/></button>
        </div>}
      </div>
      <div className={s.choices}>{(["pod","column"] as const).map((key,i)=>
        <button key={key} aria-pressed={key===kind} onClick={()=>{setKind(key);setZoom(1);}}>{i?t("기둥","Column"):t("모듈","Pod")}</button>)}
      </div>
    </div>
    <div className={s.copy}>
      <small>3D · {t("장착 공간 검토","Packaging review")}</small>
      <h3>{pod?t("모듈 내부","Inside the pod"):t("기둥 내부","Inside the column")}</h3>
      <p>{failed?t("3D 화면을 불러오지 못해 모듈의 점검 렌더를 표시합니다.","3D unavailable. Showing the pod service render."):t("화면을 드래그해서 외피를 돌려 보세요. 덮개를 열면 기판과 커넥터가 있는 곳을 확대합니다.","Drag to rotate. Open the service covers to focus on the boards and connectors.")}</p>
      <Facts rows={[
        [t("외곽 크기","Envelope"),fit.envelope_mm.join(" × ")+" mm"],
        [t("장착 기판","Boards"),pod?t("모듈 I/O · 엔코더 변환","Pod I/O · Encoder buffer"):t("기둥 I/O","Column I/O")],
        [t("분리형 덮개","Removable covers"),String(fit.lids.length)],
        [t("겹침 부피 발생","Overlap count"),String(fit.positive_volume_cover_intersections)],
      ]}/>
      <p className={s.note}>{t("Blender에 사용한 외피와 기판의 배치 형상입니다. 하중 프레임과 내부 구동기, 배터리 공간, 체결 강도와 냉각은 추가 검토가 필요합니다.","These are the enclosure and board meshes used in Blender. The load frame, drive and battery packaging, fastening strength and cooling still need review.")}</p>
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
          {b.components.map(row=><div key={row.ref}><code>{row.ref}</code><span>{row.value} × {row.count}</span></div>)}
        </details>
      </div>
    </div>
  </>;
}

type Table = "contacts"|"system"|"simulation";
const pageSize=10;
function Wiring({t,initial}:{t:Text;initial:Board|""}) {
  const [rows,setRows]=useState<Record<Table,string[][]>>();
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const [table,setTable]=useState<Table>("contacts");
  const [board,setBoard]=useState<Board|"">(initial);
  const [mode,setMode]=useState("");
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(base+"wiring.json",{signal:controller.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json();})
      .then(value=>{if(!controller.signal.aborted)setRows(value);})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[attempt]);
  if(failed)return <button onClick={()=>{setFailed(false);retry(n=>n+1);}}>{t("배선표 다시 불러오기","Retry wiring data")}</button>;
  if(!rows)return <p role="status">{t("배선표를 불러오는 중","Loading connections")}</p>;
  const titles={
    contacts:[t("기판 접점","Board contacts"),t("커넥터·핀","Connector and pin"),t("넷 이름","Net"),t("연결 대상","Endpoint")],
    system:[t("전원·구동 계통","System wiring"),t("장치","Unit"),t("출발","From"),t("도착","To"),t("설계 메모","Design note")],
    simulation:[t("시뮬레이션 대응","Simulation I/O"),t("종류","Type"),t("신호","Signal"),t("연결 대상","Endpoint")],
  };
  const filtered=rows[table].filter(row=>(!mode||row[0].includes(mode))&&
    (table!=="contacts"||!board||row[1].includes("/"+board+"/"))&&row.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const pages=Math.ceil(filtered.length/pageSize);
  const start=page*pageSize;
  return <>
    <div className={s.choices}>
      {(["contacts","system","simulation"] as const).map(type=><button key={type} aria-pressed={type===table} onClick={()=>{
        setTable(type);setQuery("");setPage(0);setBoard("");
      }}>{titles[type][0]} · {rows[type].length}</button>)}
    </div>
    <div className={s.filters}>
      <select aria-label={t("운반 구성","Configuration")} value={mode} onChange={e=>{setMode(e.target.value);setPage(0);}}>
        <option value="">{t("모든 구성","All configurations")}</option>
        <option value="A">A · {t("독립 모듈","Pods")}</option><option value="C">C · {t("침대 운반","Carrier")}</option>
      </select>
      {table==="contacts"&&<select aria-label={t("기판 종류","Board type")} value={board} onChange={e=>{setBoard(e.target.value as Board|"");setPage(0);}}>
        <option value="">{t("모든 기판","All boards")}</option>
        {boards.map(k=><option key={k} value={k}>{names(t)[k]}</option>)}
      </select>}
      <label><Search size={16}/><input type="search" value={query} aria-label={t("배선 검색","Search wiring")} placeholder={table==="contacts"?"P2/encoder · J3.8 · ANGLE":t("장치 또는 신호 검색","Find unit or signal")} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
    </div>
    <div className={s.scroll}>
      <table>
        <thead><tr>{[t("구성","Mode"),...titles[table].slice(1)].map(title=><th key={title}>{title}</th>)}</tr></thead>
        <tbody>{filtered.slice(start,start+pageSize).map((row,i)=>
          <tr key={start+i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
      </table>
      {!filtered.length&&<p>{t("조건에 맞는 항목이 없습니다.","No matching entries.")}</p>}
    </div>
    <div className={s.pager}>
      <span role="status">{filtered.length?start+1:0}–{Math.min(filtered.length,start+pageSize)} / {filtered.length}</span>
      <button aria-label={t("이전 페이지","Previous page")} disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft size={18}/></button>
      <button aria-label={t("다음 페이지","Next page")} disabled={page+1>=pages} onClick={()=>setPage(page+1)}><ChevronRight size={18}/></button>
    </div>
    <p className={s.note}>{table==="simulation"?t("C 구성의 구동 14개와 센서 18개를 시험 신호에 대응시켰습니다. 승강·회전은 각각 하나의 등가 축입니다.","C maps 14 actuators and 18 sensors. Lift and roll each use a single equivalent axis."):t("A+C는 두 구성에서 함께 쓰는 항목입니다. 기판별로 J 번호가 다르며 5 V와 3.3 V 단자는 모양이 같습니다. 외부 종단과 절단 길이는 실측 전입니다.","A+C entries apply to both configurations. J numbers are local to each board. The 5 V and 3.3 V connectors share a form factor. External terminations and cut lengths remain unmeasured.")}</p>
  </>;
}

export default function Electronics121({en}:{en:boolean}) {
  const t:Text=(ko,english)=>en?english:ko;
  const [tab,setTab]=useState("gallery");
  const [board,setBoard]=useState<Board|"">("");
  const menu=useRef<HTMLDivElement>(null);
  const tabs=[
    {id:"gallery",icon:Layers3,label:t("Blender 외피","Blender views")},
    {id:"inspect",icon:Box,label:t("3D 내부 보기","3D inspection")},
    {id:"circuit",icon:CircuitBoard,label:t("기판과 회로","Boards and circuits")},
    {id:"wiring",icon:Cable,label:t("배선표","Wiring")},
  ];
  return <div className={s.design}>
    <p className={s.lead}>{t(
      `독립 모듈 A에는 기판 ${podCount}장, 양단 기둥을 쓰는 침대 운반 장치 C에는 ${groupCount}장이 들어갑니다. 저전압 벤치 시제품을 위한 설계입니다.`,
      `The four independent pods in A use ${podCount} boards. The bed carrier in C adds two columns for ${groupCount} boards in total. These designs are for a low-voltage bench prototype.`)}</p>
    <div className={s.tabs} ref={menu} role="group" aria-label={t("설계 자료","Design views")}>
      {tabs.map(({id,label,icon:Icon})=><button key={id} aria-pressed={tab===id} onClick={()=>{if(tab!==id){setBoard("");setTab(id);}}}><Icon size={17} strokeWidth={1.65}/>{label}</button>)}
    </div>
    <div className={s.panel}>
      {tab==="gallery"&&<Gallery t={t}/>}
      {tab==="inspect"&&<Inspection t={t}/>}
      {tab==="circuit"&&<Circuit t={t} inspect={key=>{
        setBoard(key);setTab("wiring");
        if ((menu.current?.getBoundingClientRect().top??100)<80) menu.current?.scrollIntoView();
      }}/>}
      {tab==="wiring"&&<Wiring t={t} initial={board}/>}
    </div>
    <div className={s.summary}>
      <strong>{t("검사 범위","Review scope")}</strong>
      <p>{t(
        `기판 3종의 넷 ${netCount}개를 핀맵과 대조했습니다. 배선표의 ${data.contacts}개 접점은 모든 선택 사양을 합한 수입니다. ${data.sites}개 단지의 기존 100 Hz 기록 ${format(data.samples)}행으로 신호 대응을 확인했습니다. 새 기판의 실물 통전과 주행 시험은 아직 진행하지 않았습니다.`,
        `The ${netCount} nets across three board designs were checked against pin maps. The ${data.contacts} contacts include all options. Signal mappings were checked against ${format(data.samples)} existing 100 Hz samples from ${data.sites} sites. Power-on and driving tests with the new hardware are pending.`)}</p>
    </div>
  </div>;
}
