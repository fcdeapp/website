"use client";

import {useState} from "react";
import Study126 from "./Study126";
import wiring from "../../../../public/modular-robot/journey/v126/hardware/wiring.json";
import c from "./study.module.css";

const path="/modular-robot/journey/v126/hardware/";
const boards:Record<string,string[]>={
  pod:["포드 입력","Pod inputs"],monitor:["휠 상태","Wheel monitoring"],encoder:["엔코더","Encoders"],
  df1:["DF-1 인양","DF-1 lifter"],h1_base:["H1 차체","H1 base"],h1_arm:["H1 팔","H1 arm"],h1_aux:["H1 보조","H1 auxiliary"],
};
const views:Record<string,string[]>={
  pod:["구동 모듈","Drive pod"],service:["벨트와 내부 배치","Drive belt and internals"],helper:["보조 로봇","Helper robot"],
  toe:["인양기","Lifter"],kit:["프레임과 경사판","Frames and ramps"],set_S:["레일형","Rail setup"],set_L:["인양기 결합형","Lift setup"],
  clearance:["간격 검토","Clearance study"],wardrobe:["옷장 운반","Wardrobe transport"],lift:["인양","Lifting"],
  upright:["기립","Upright"],stop:["정차","Stop"],pod_pcb:["포드 기판 장착","Pod board mounting"],
  h1_pcb:["H1 기판 장착","H1 board mounting"],df1_pcb:["DF-1 기판 장착","DF-1 board mounting"],
};

export default function Hardware126({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko,lang=en?1:0;
  const [panel,select]=useState("enclosure"),[board,pick]=useState("pod");
  const [view,show]=useState("service"),[diagram,toggle]=useState(false),[filter,search]=useState("");
  const tabs:Record<string,string>={enclosure:t("외피","Enclosure"),cad:t("기구 3D","Assembly"),board:t("기판과 회로","PCB and circuit"),pins:t("핀 배선","Pin wiring"),links:t("시스템 배선","System wiring")};
  const pins=panel==="pins";
  const rows=(pins?wiring.pins.filter(p=>p[0]===board).map(p=>p.slice(1)):wiring.links)
    .filter(r=>r.join(" ").toLowerCase().includes(filter.toLowerCase().trim()));
  const headers=pins?[t("장치","Unit"),t("커넥터","Header"),t("핀","Pin"),t("신호","Net"),t("연결 대상","Endpoint"),t("귀환","Return"),t("구성","Option")]:
    ["ID",t("장치","Unit"),t("출발","From"),t("도착","To"),t("기능","Function"),t("적용","Applies")];
  const src=path+(panel==="board"?board+(diagram?".svg":".webp"):"view-"+view+".webp");
  return <div className={c.electrical}>
    <h3>{t("들소의 구조와 배선","Inside Deulso")}</h3>
    <div className={c.switcher}>{Object.entries(tabs).map(([key,name])=>
      <button key={key} aria-pressed={panel===key} onClick={()=>{select(key);search("")}}>{name}</button>)}</div>
    {panel==="cad"?<Study126 en={en} topic="hardware"/>:<>
      <div className={c.inputs}>
        {panel==="enclosure"&&<label>{t("설계 장면","Design view")}<select value={view} onChange={e=>show(e.target.value)}>
          {Object.entries(views).map(([key,v])=><option key={key} value={key}>{v[lang]}</option>)}
        </select></label>}
        {(panel==="board"||pins)&&<label>{t("기판 7종","Seven boards")}<select value={board} onChange={e=>{pick(e.target.value);search("")}}>
          {Object.entries(boards).map(([key,v])=><option key={key} value={key}>{v[lang]}</option>)}
        </select></label>}
        {panel==="board"&&<label>{t("도면","Drawing")}<select value={diagram?"circuit":"pcb"} onChange={e=>toggle(e.target.value==="circuit")}>
          <option value="pcb">PCB</option><option value="circuit">{t("회로도","Schematic")}</option>
        </select></label>}
        {(pins||panel==="links")&&<label>{t("연결 검색","Search wiring")} ({rows.length})<input type="search" value={filter} onChange={e=>search(e.target.value)}/></label>}
      </div>
      {pins||panel==="links"?<>
        <p>{t("선택 사양을 포함한 688개 접점과 436개 시스템 연결입니다. 실물 도통은 미확인입니다.","688 contacts and 436 system links include optional equipment. Physical continuity is unverified.")}</p>
        <div className={c.scroll}><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>
      </>:<>
        {/* eslint-disable-next-line @next/next/no-img-element -- Both board schematics and Cycles images can be opened at native size. */}
        <a href={src} target="_blank" rel="noreferrer"><img key={src} src={src} alt={panel==="board"?boards[board][lang]+(diagram?t(" 회로도"," schematic"):" PCB"):views[view][lang]}/></a>
        <p>{panel==="board"?t("7종의 회로와 배선 규칙 검사에서 오류는 없었습니다. 실물 조립과 전원 시험은 보류 중입니다.","All seven designs cleared electrical and layout rule checks. Assembly and powered tests remain on hold."):
          t("1.2.6 Blender 설계를 기준으로 렌더링했습니다. 표면 마감은 예시입니다.","Rendered from the 1.2.6 Blender design. Finishes are illustrative.")}</p>
      </>}
    </>}
  </div>;
}
