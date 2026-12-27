"use client";

import {useState} from "react";
import Study126 from "./Study126";
import StudyView from "./StudyView";
import {names} from "../_data/siteNames";
import wiring from "../../../../public/modular-robot/journey/v128/hardware/wiring.json";
import c from "./study.module.css";

const path="/modular-robot/journey/v128/hardware/";
const boards:Record<string,string[]>={
  nav:["항법","Navigation"],voice:["음성","Voice"],
  pod:["포드 입력","Pod inputs"],monitor:["휠 상태","Wheel monitoring"],encoder:["엔코더","Encoders"],
  df1:["DF-1 인양","DF-1 lifter"],h1_base:["H1 차체","H1 base"],h1_arm:["H1 팔","H1 arm"],h1_aux:["H1 보조","H1 auxiliary"],
};
const views:Record<string,string[]>={
  voice:["음성 기판","Voice board"],speaker:["스피커 배선","Speaker wiring"],rail:["레일과 항법 기판","Rail and navigation"],
  optics:["광학부","Optics"],survey:["탐색","Survey"],contact:["접촉부","Contact"],truck:["트럭 접근","Truck approach"],
  depth:["깊이 센서","Depth sensor"],panel:["승강기 조작반","Lift panel"],deployed:["전개","Deployed"],stowed:["수납","Stowed"],
  ...Object.fromEntries(Object.entries(names).map(([k,n])=>[k,[n[0]+" 승강기",n[1]+" lift"]])),
  pod:["구동 모듈","Drive pod"],service:["벨트와 내부 배치","Drive belt and internals"],helper:["보조 로봇","Helper robot"],
  toe:["인양기","Lifter"],kit:["프레임과 경사판","Frames and ramps"],set_S:["레일형","Rail setup"],set_L:["인양기 결합형","Lift setup"],
  clearance:["간격 검토","Clearance study"],wardrobe:["옷장 운반","Wardrobe transport"],
  stop:["정차","Stop"],pod_pcb:["포드 기판 장착","Pod board mounting"],
  h1_pcb:["H1 기판 장착","H1 board mounting"],df1_pcb:["DF-1 기판 장착","DF-1 board mounting"],
};

export default function Hardware128({en,initial="enclosure"}:{en:boolean;initial?:string}){
  const t=(ko:string,eng:string)=>en?eng:ko,lang=en?1:0;
  const [panel,select]=useState(initial),[board,pick]=useState("nav");
  const [view,show]=useState("voice"),[diagram,toggle]=useState(false),[filter,search]=useState("");
  const [unit,setUnit]=useState<keyof typeof wiring.ports>("EXTRA"),[port,setPort]=useState("");
  const [audio,choose]=useState(wiring.audio[0]);
  const connector=wiring.ports[unit].find(p=>p.board+"_"+p.header===port);
  const unitName=(key:string)=>key==="EXTRA"?t("항법과 음성","Navigation and voice"):key;
  const tabs:Record<string,string>={enclosure:t("외피","Enclosure"),mount:t("배선 3D","Wiring 3D"),cad:t("기구 3D","Assembly"),board:t("기판과 회로","PCB and circuit"),pins:t("핀 배선","Pin wiring"),links:t("시스템 배선","System wiring"),sound:t("음성 안내","Voice prompts")};
  const pins=panel==="pins";
  const rows=(pins?wiring.pins.filter(p=>p[0]===board).map(p=>p.slice(1)):wiring.links)
    .filter(r=>r.join(" ").toLowerCase().includes(filter.toLowerCase().trim()));
  const headers=pins?[t("장치","Unit"),t("커넥터","Header"),t("핀","Pin"),t("신호","Net"),t("연결 대상","Endpoint"),t("귀환","Return"),t("구성","Option")]:
    ["ID",t("장치","Unit"),t("출발","From"),t("도착","To"),t("기능","Function"),t("적용","Applies"),t("경로","Route")];
  const src=path+(panel==="board"?board+(diagram?".svg":".png"):"view-"+view+".webp");
  return <div className={c.electrical}>
    <a className={c.currentDesign} href={`/modular-robot/detail/${en?"?lang=en":""}#design`}>
      <span><strong>{t("운반체와 전장 설계","Carrier and electronics")}</strong>
      <small>{t("v1.2.31 · 구동 기판과 허브, 외피와 부품 원가","v1.2.31 · Drive boards, hub, enclosure and costs")}</small></span>
      <span>{t("검토 보기","View review")} ↗</span>
    </a>
    <h3 className={c.hardwareHeading}>{t("기존 구조와 배선 · 1.2.8","Earlier hardware and wiring · 1.2.8")}</h3>
    <div className={c.switcher+" "+c.hardwareTabs} role="group" aria-label={t("기구와 배선 보기","Hardware and wiring views")}>{Object.entries(tabs).map(([key,name])=>
      <button key={key} type="button" aria-pressed={panel===key} onClick={()=>{select(key);search("")}}>{name}</button>)}</div>
    {panel==="sound"?<>
      <div className={c.inputs}><label>{t("한국어 안내","Korean prompts")}<select value={audio.id} onChange={e=>choose(wiring.audio.find(a=>a.id===e.target.value)!)}>
        {wiring.audio.map(a=><option value={a.id} key={a.id}>{a.id} · {a.text}</option>)}
      </select></label></div>
      <p>{audio.text}</p><audio controls preload="none" src={path+audio.id+".wav"}/>
    </>:panel==="mount"?<figure className={c.wiringFigure}>
      <div className={c.inputs+" "+c.wiringControls}>
        <label>{t("기판 장착부","Mount")}<select value={unit} onChange={e=>{setUnit(e.target.value as keyof typeof wiring.ports);setPort("")}}>
          {Object.keys(wiring.ports).map(k=><option key={k} value={k}>{unitName(k)}</option>)}
        </select></label>
        <label>{t("커넥터 확대","Inspect connector")}<select value={port} onChange={e=>setPort(e.target.value)}>
          <option value="">{t("전체 배치","All components")}</option>
          {wiring.ports[unit].map(p=><option key={p.board+p.header} value={p.board+"_"+p.header}>{boards[p.board][lang]} · {p.header}</option>)}
        </select></label>
      </div>
      <StudyView key={unit+port} asset={"hardware/"+unit} category={port}
        label={connector?`${unitName(unit)} · ${boards[connector.board][lang]} ${connector.header}`:unitName(unit)} en={en}/>
      <figcaption className={c.hardwareCaption}>
        {connector&&<p role="status">Ø {connector.diameter} mm · {t("굽힘 반경","Bend radius")} {connector.radius} mm</p>}
        <p>{t("커넥터를 선택하면 해당 기판만 보입니다. 전선은 첫 굽힘까지 표시합니다. 전체 배선 경로와 실제 마감은 조립 전 검토 단계입니다.","Select a connector to isolate its board. Leads show the first bend. Full routing and production finishes await assembly checks.")}</p>
      </figcaption>
    </figure>:panel==="cad"?<Study126 en={en} topic="hardware"/>:<>
      <div className={c.inputs}>
        {panel==="enclosure"&&<label>{t("설계 장면","Design view")}<select value={view} onChange={e=>show(e.target.value)}>
          {Object.entries(views).map(([key,v])=><option key={key} value={key}>{v[lang]}</option>)}
        </select></label>}
        {(panel==="board"||pins)&&<label>{t("기판 9종","Nine boards")}<select value={board} onChange={e=>{pick(e.target.value);search("")}}>
          {Object.entries(boards).map(([key,v])=><option key={key} value={key}>{v[lang]}</option>)}
        </select></label>}
        {panel==="board"&&<label>{t("도면","Drawing")}<select value={diagram?"circuit":"pcb"} onChange={e=>toggle(e.target.value==="circuit")}>
          <option value="pcb">PCB</option><option value="circuit">{t("회로도","Schematic")}</option>
        </select></label>}
        {(pins||panel==="links")&&<label>{t("연결 검색","Search wiring")} ({rows.length})<input type="search" value={filter} onChange={e=>search(e.target.value)}/></label>}
      </div>
      {pins||panel==="links"?<>
        <p>{t("선택 사양을 포함한 848개 접점과 489개 시스템 연결입니다. 실물 도통은 미확인입니다.","848 contacts and 489 system links include optional equipment. Physical continuity is unverified.")}</p>
        <div className={c.scroll}><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
      </>:<>
        <figure className={c.hardwareFigure}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Both board schematics and Cycles images can be opened at native size. */}
          <a href={src} target="_blank" rel="noreferrer"><img key={src} src={src} alt={panel==="board"?boards[board][lang]+(diagram?t(" 회로도"," schematic"):" PCB"):views[view][lang]}/></a>
          <figcaption className={c.hardwareCaption}><p>{panel==="board"?t("기판 9종을 총 21장 쓰는 설계입니다. 조립과 전원 시험은 확인 전입니다.","Nine board designs, 21 boards planned. Assembly and power tests remain unverified."):
            t("1.2.8 Blender 설계를 기준으로 렌더링했습니다. 표면 마감은 예시입니다.","Rendered from the 1.2.8 Blender design. Finishes are illustrative.")}</p></figcaption>
        </figure>
      </>}
    </>}
  </div>;
}
