"use client";

import { useId, useMemo, useState } from "react";
import catalog from "../_data/historical-verdicts.json";
import s from "./HistoricalReview.module.css";

export type Code = "pass" | "fail" | "safe" | "undecided" | "unknown";
type RecordRow = [string, string, Code, string, number|null];
type Cell = [Code, string, number|null];
type Group = {
  id:string; ko:string; en:string; scope:string; count:Partial<Record<Code,number>>;
  rows:RecordRow[]; stages?:[string,string,string][]; cells?:Record<string,Cell[]>; names?:Record<string,[string,string]>;
};
const groups=catalog.groups as unknown as Group[];
const outcomes:Record<Code,[string,string]> = {
  pass:["통과","Passed"], fail:["실패","Failed"], safe:["안전 정지","Safe stop"],
  undecided:["기록 종료","Record ended"], unknown:["미확인","Unconfirmed"],
};
const scope:Record<string,[string,string]>={
  bench:["기록된 시험 구간","Recorded test scope"], cabin127:["건조 모형 · 적재 후 승강기 진입·정차","Dry model · preloaded lift entry and stop"], screen:["형상·준비 자료","Geometry and setup"],
  replay:["자세 재생","Pose replay"], aggregate:["당시 집계","Original aggregate"],
  mixed:["물리·자세 재생 구분","Physics and pose replay separated"],
};
const reasons:Record<string,[string,string]>={
  tracking_cutoff:["경로 기준에서 기록 종료. 이후 도착 여부 확인 불가.","Record ends at the tracking gate. Arrival afterward is unknown."],
  pre_sensor:["첫 10ms에 경로 기준으로 종료. 센서 처리와 이후 도착 여부 확인 불가.","Tracking stopped the run in the first 10 ms, before sensor processing. Subsequent arrival is unknown."],
  initial_overlap:["시작 자세가 겹쳐 정상 운반 결과를 확인할 수 없습니다.","The initial pose overlaps; it cannot establish a valid transport outcome."],
  cabin127:["적재한 채 모형 카에 진입해 정차 조건과 다섯 면 15 mm 여유를 확보했습니다. 인양·하역은 포함하지 않습니다.","Preloaded entry met the model car stopping conditions and 15 mm clearance on five faces. Pickup and unloading are outside this test."],
  collision:["금지 접촉 확인.","Prohibited contact recorded."],
  hazard:["기울기·고정·지지 또는 부품 조건 위반 확인.","Recorded tilt, retention, support or hardware limit violation."],
  support:["하중 이관·바닥 지지 또는 받침 해제 조건 미충족.","Load transfer, floor support or release requirements were not met."],
  clearance:["카·운반체의 실제 모델 여유 조건 미충족.","Insufficient clearance in the tested car and carrier geometry."],
  goal:["기록된 시험에서 필요한 동작을 끝내지 못함.","The recorded test did not complete the required motion."],
  mixed_timeout:["이전 기록에 시간 종료 또는 복합 조건만 남음.","The archive records only a timeout or combined stop criterion."],
  recorded_stop:["이 구간에서 정지 및 금지 접촉 없음 확인.","The recorded stage shows a stop without prohibited contact."],
  blocked_no_arrival:["진입 보류. 이 기록으로 후속 도착 확인 불가.","Entry was blocked; subsequent arrival cannot be determined from this record."],
  stop_evidence:["중단은 확인. 제동·지지·여유 조건 확인 자료 부족.","The stop is recorded; braking, support or clearance evidence is incomplete."],
  setdown_stop:["진입을 막고 바닥 인계·받침 해제 확인.","Entry was blocked and floor transfer and release were confirmed."],
  setdown:["시험 모형에서 도착·바닥 지지·받침 해제 확인.","Arrival, floor support and release confirmed in the trial model."],
  pickup_scope:["인양 또는 기울임 시험 구간 완료.","Pickup or tilt stage completed within this test."],
  entry_scope:["진입·정지 또는 인계 시험 구간 완료. 최종 바닥 인계는 별도.","Entry, stopping or handoff stage completed. Final floor transfer is separate."],
  exit_scope:["기록된 반출 구간 완료. 다음 운반 구간은 별도.","The recorded exit stage completed. The onward move is separate."],
  scout_only:["스카우트 이동 목표만 확인.","Only the scout movement target was verified."],
  component:["기록된 부분 시험의 완료 조건 확인.","Completion criteria recorded for this component test."],
  prepared:["개구부 준비 조건에서 해당 반출·하강 구간 완료.","The removal and descent stage completed with the opening prepared."],
  assisted:["시험 모형에서 작업자 보조 조건으로 통과.","Passed in the trial model with operator assistance."],
  stationary_truck:["정차한 시험 트럭의 상·하차 완료. 도로 주행과 최종 바닥 인계는 별도.","Completed loading and unloading on a stationary test truck. Road travel and final floor transfer are separate."],
  stationary:["정지 관측만 있음. 목적지 도착·내려놓기는 시험 범위 밖.","Stationary observation only. Arrival and setdown were out of scope."],
  wheel_gate:["바퀴 접촉 기준에서 중단. 금지 충돌·지지 상실을 구분할 기록 부족.","A wheel-contact gate stopped the run. Prohibited collision and loss of support are not resolved by the archive."],
  replay:["자세 재생 또는 변환 확인. 물리 도착·지지는 확인 범위 밖.","Pose playback or conversion was checked. Physical arrival and support are out of scope."],
  geometry:["형상·배치 검사. 물리 운반 판정에는 쓰지 않음.","Geometry or placement inspection. Excluded from physical transport verdicts."],
  fixture:["지그·수치 검토. 전체 운반 근거는 별도.","Fixture or numerical check. Whole-move evidence is separate."],
  not_run:["이 구간을 실행하지 않았거나 도달 전 기록 종료.","Not run, or the record ended before reaching this stage."],
  aggregate:["당시 집계만 표시. 개별 구간 판정과 합산하지 않음.","Original aggregate only. Not combined with individual stage verdicts."],
  component_no_terminal:["부분 동작 기록은 있으나 안전한 종료 또는 하중 인계 근거 부족.","A component motion was recorded; safe ending or load transfer evidence is incomplete."],
  insufficient:["시험 결과를 확인하기에 기록이 부족합니다.","The record is insufficient to confirm the outcome."],
};
const codes=Object.keys(outcomes) as Code[];
const byId = new Map(groups.map(g=>[g.id,g]));
const rowIndex=new Map(groups.flatMap(g=>g.rows.map(r=>[[g.id,r[0]].join(":"), r] as const)));
const words=(w:[string,string],en:boolean)=>w[+en];
const why=(reason:string,en:boolean)=>words(reasons[reason]||reasons.insufficient,en);
export const currentLabel=(code:Code,en:boolean)=>words(outcomes[code],en);
export const historicalRow=(group:string,id:string)=>rowIndex.get([group,id].join(":"));
export function historicalRecords(group:string) { return byId.get(group)?.rows??[]; }
export const historicalLabel=(group:string,id:string,en:boolean)=>currentLabel(historicalRow(group,id)?.[2]??"unknown",en);
export const historicalReason=(group:string,id:string,en:boolean)=>why(historicalRow(group,id)?.[3]??"insufficient",en);
export function statusCounts(rows: (RecordRow|undefined)[]){
  return rows.reduce((count,row)=>{
    count[row?.[2]??"unknown"]++;
    return count;
  },{pass:0,fail:0,safe:0,undecided:0,unknown:0});
}

export function HistoricalStatus({group,id,en,compact=false}:{group:string;id:string;en:boolean;compact?:boolean}){
  const row=historicalRow(group,id);
  if(!row)return null;
  const [,old,code,reason,mm]=row;
  return <span className={s.inline} data-history-code={code} title={why(reason,en)}>
    <strong>{currentLabel(code,en)}</strong>{!compact&&<><span> · {en?"Recorded code":"기록 코드"}: {old}</span>
    {mm!==null&&<span> · {en?"Path diagnostic":"추종 진단"} {mm.toLocaleString(en?"en":"ko")} mm</span>}</>}
  </span>;
}

export function v129HistoryGroup(kind:"sweep"|"transfer"|"scout",method:string,distance:number) {
  return "v129-"+kind+"-"+method+(kind==="sweep"&&distance!==1.8?"-supplement":"");
}

const ROWS=12;
export default function HistoricalReview({en,defaultGroup="v1219-moves",groupPrefix}:{
  en:boolean;defaultGroup?:string;groupPrefix?:string;
}){
  const available=groupPrefix?groups.filter(g=>g.id===groupPrefix||g.id.startsWith(groupPrefix+"-")||
    (groupPrefix==="v1210"&&(g.id==="v1210a"||g.id==="v1210b"))):groups;
  if(!available.length)return null;
  return <ReviewTable key={groupPrefix} en={en} choices={available} initial={defaultGroup}/>;
}

function ReviewTable({en,choices,initial}:{en:boolean;choices:Group[];initial:string}){
  const first=choices.find(g=>g.id===initial)??choices[0];
  const [group,setGroup]=useState(first);
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState<Code|"all">("all");
  const [page,setPage]=useState(0);
  const [selected,setSelected]=useState<{row:RecordRow; col:number|null}|null>(null);
  const uid=useId();
  const label=(row:RecordRow)=>group.names?.[row[0]]?.[+en]||row[0];
  const match=useMemo(()=>{
    const q=search.trim().toLowerCase();
    return group.rows.filter(row=>(filter==="all" || row[2]===filter || group.cells?.[row[0]]?.some(cell=>cell[0]===filter))
      && (!q || [row[0],row[1],group.names?.[row[0]]?.join(" ")||""].some(str=>str.toLowerCase().includes(q))));
  },[group,search,filter]);
  const spread=group.stages||[[null,en?"Status":"판정",en?"Status":"판정"]];
  const maxPage=Math.max(0,Math.ceil(match.length/ROWS)-1);
  const shown=match.slice(page*ROWS,page*ROWS+ROWS);
  const selectedCell=selected&&selected.col!==null?group.cells?.[selected.row[0]]?.[selected.col]:null;
  const detail:Cell|undefined = selectedCell || (selected ? [selected.row[2],selected.row[3],selected.row[4]] : undefined);
  const choose=(next:string)=>{
    setGroup(choices.find(g=>g.id===next)??first);setSearch("");setFilter("all");setPage(0);setSelected(null);
  };
  return <details className={s.panel} data-historical-review>
    <summary>{en?"Trial records and outcomes":"시험 기록과 결과"}</summary>
    <div className={s.content}>
      <p className={s.intro}>{en
        ?"The table shows outcomes within each trial’s scope: contact, clearance, load support and documented completion. Path deviation is shown separately."
        :"접촉·통과 여유·하중 지지와 목표 동작의 완료 기록을 시험 범위별로 볼 수 있습니다. 경로 편차는 별도 계측값입니다."}</p>
      <div className={s.legend} aria-label={en?"Verdict legend":"상태 범례"}>{codes.map(code=><span key={code}><i className={s[code]} aria-hidden="true"/>{currentLabel(code,en)}</span>)}</div>
      <div className={s.controls}>
        <label htmlFor={uid+"-group"}>{en?"Test group":"시험 묶음"}</label>
        <select id={uid+"-group"} data-review-group value={group.id} onChange={e=>choose(e.currentTarget.value)}>{choices.map(g=><option value={g.id} key={g.id}>{en?g.en:g.ko}</option>)}</select>
        <div className={s.searchRow}>
          <input type="search" aria-label={en?"Find test ID or recorded code":"시험 ID 또는 기록 코드 검색"} placeholder={en?"Find test ID or recorded code":"시험 ID 또는 기록 코드 검색"} value={search} onChange={e=>{setSearch(e.currentTarget.value);setSelected(null);setPage(0);}}/>
          <select aria-label={en?"Filter trial or stage outcomes":"시험·구간 상태 필터"} value={filter} onChange={e=>{setFilter(e.currentTarget.value as Code|"all");setPage(0);setSelected(null);}}>
            <option value="all">{en?"All verdicts":"전체 판정"}</option>{codes.map(c=><option key={c} value={c}>{currentLabel(c,en)}</option>)}
          </select>
        </div>
      </div>
      <p className={s.caption} aria-live="polite">{words(scope[group.scope]||scope.bench,en)} · {match.length.toLocaleString()} / {group.rows.length.toLocaleString()} {en?"records":"개 기록"}
        <span>{en?"All records: ":"전체 기록: "}{codes.filter(c=>group.count[c]).map(c=>currentLabel(c,en)+" "+group.count[c]).join(" · ")}</span>
      </p>
      {group.stages&&<p className={s.help}>{en?"One row per trial, nine recorded indoor phases. The overall row verdict appears when a cell is selected.":"한 행이 한 시험입니다. 실제 기록된 실내 9구간을 표시했습니다. 칸을 누르면 해당 구간과 시험 전체 판정을 볼 수 있습니다."}</p>}
      {group.id.startsWith("v129-sweep")&&!group.id.endsWith("-supplement")&&<p className={s.help}>{en?"936 of 1,089 runs ended before sensor processing at the first 10 ms. No completion outcome is available for those records.":"1,089건 중 936건은 센서를 처리하기 전 첫 10ms에 기록이 종료되어 진입 완료 여부를 확인할 수 없습니다."}</p>}
      {shown.length>1?<div className={s.scroller} tabIndex={0} role="region" aria-label={en?"Scrollable outcome matrix":"스크롤 가능한 상태표"}>
        <table className={group.stages?s.matrix:s.single} data-review-table={group.id}>
          <thead><tr><th scope="col">{en?"Test":"시험"}</th>{spread.map(([k,ko,english],index)=><th scope="col" key={k||index}>{en?english:ko}</th>)}</tr></thead>
          <tbody>{shown.map(row=><tr key={row[0]} data-review-row={row[0]}>
            <th scope="row" title={row[0]}>{label(row)}</th>
            {(group.cells?.[row[0]]||[row.slice(2) as unknown as Cell]).map(([code,reason],i)=>{
              const text=label(row)+" · "+(en?spread[i][2]:spread[i][1])+" · "+currentLabel(code,en);
              const col=group.stages?i:null;
              return <td className={s[code]} key={i} data-verdict={code}>
                <button type="button" aria-label={text} title={text+" · "+why(reason,en)}
                  aria-controls={uid+"-detail"}
                  aria-pressed={selected?.row[0]===row[0]&&selected.col===col}
                  onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected({row,col});}}}
                  onClick={()=>setSelected({row,col})}/>
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>:shown.length===1?<div data-compact-trial className={s.selection}>
        <p><strong>{label(shown[0])}</strong> · {currentLabel(shown[0][2],en)} · {why(shown[0][3],en)}</p>
        <details><summary>{en?"Record reference":"기록 식별자"}</summary><p>{shown[0][1]}{label(shown[0])!==shown[0][0]&&<> · <code>{shown[0][0]}</code></>}</p></details>
        {shown[0][4]!==null&&<p>{en?"Recorded max tracking error (diagnostic)":"보존 기록의 최대 추종 오차 (진단)"}: {shown[0][4].toLocaleString(en?"en":"ko")} mm</p>}
        {group.stages&&<details><summary>{en?"Stage details":"구간별 판정"}</summary><ul>
          {group.cells?.[shown[0][0]]?.map(([code,reason,mm],i)=><li key={i}>{group.stages?.[i]?.[en?2:1]} · {currentLabel(code,en)} · {why(reason,en)}{mm!==null&&<> · {mm} mm</>}</li>)}
        </ul></details>}
      </div>:<p className={s.help}>{en?"No matching records.":"조건에 맞는 기록이 없습니다."}</p>}
      {match.length>ROWS&&<nav className={s.pagination} aria-label={en?"Pages of trial results":"시험 결과 페이지"}>
        <button type="button" disabled={page===0} onClick={()=>{setPage(page-1);setSelected(null)}}>{en?"Previous":"이전"}</button>
        <span>{page+1} / {maxPage+1}</span>
        <button type="button" disabled={page>=maxPage} onClick={()=>{setPage(page+1);setSelected(null)}}>{en?"Next":"다음"}</button>
      </nav>}
      <div id={uid+"-detail"} className={s.selection} aria-live="polite" data-review-detail>
      {shown.length===1?null:selected&&detail?<><p><strong>{label(selected.row)}</strong>{selected.col!==null&&<> · {en?spread[selected.col][2]:spread[selected.col][1]}</>}</p>
        {label(selected.row)!==selected.row[0]&&<p>{en?"Original ID":"원본 ID"}: <code>{selected.row[0]}</code></p>}
        <p>{en?"Outcome":"시험 결과"} <strong>{currentLabel(detail[0],en)}</strong> · {why(detail[1],en)}</p>
        {selected.col!==null&&<p>{en?"Overall outcome":"시험 전체 결과"}: {currentLabel(selected.row[2],en)}</p>}
        <details><summary>{en?"Record reference":"기록 식별자"}</summary><p>{selected.row[1]}</p></details>
        {detail[2]!==null&&<p>{en?"Recorded max tracking error (diagnostic)":"보존 기록의 최대 추종 오차 (진단)"}: {detail[2].toLocaleString(en?"en":"ko")} mm</p>}
      </>:<p>{en?"Select a cell to see the outcome, supporting evidence and recorded code.":"색 칸을 누르면 시험 결과와 근거를 볼 수 있습니다."}</p>}
      </div>
    </div>
  </details>;
}
