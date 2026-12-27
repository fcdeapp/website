"use client";

import {useId,useMemo,useState} from "react";
import raw from "../_data/past-site-results.json";
import nativeRaw from "../_data/past-site-native-v1222.json";
import s from "./PastSiteResults.module.css";

type Verdict="pass"|"fail"|"safe"|"undecided"|"unknown";
type Display=Verdict|"mixed"|"missing"|"other"|"partial";
type Trial=[string,string,Verdict,string,string];
type Group={id:string;label:[string,string];scope:[string,string];data:Record<string,Record<string,Trial[]>>};
type Site=[string,string,string];
type Bilingual=[string,string];
type NativeTrial={label:Bilingual;verdict:Verdict;value:Bilingual};
type NativeCell={route:Bilingual;primary:NativeTrial;local:NativeTrial[];hover:Bilingual;originTicks:number};
type NativeRow={version:string;context:Bilingual;sites:Record<string,NativeCell>};
type Counts=Record<Verdict,number>;
const data=raw as unknown as {sites:Site[];versions:string[];coverage:Record<string,Record<string,Record<string,number>>>;cohorts:Group[]};
const nativeRows=(nativeRaw as unknown as {rows:NativeRow[]}).rows;
const empty=():Counts=>({pass:0,fail:0,safe:0,undecided:0,unknown:0});
function add(rows:Trial[]) {return rows.reduce((c,x)=>(c[x[2]]++,c),empty())}
const colour:Record<Display,[string,string]>={
 pass:["통과","Passed"],fail:["실패","Failed"],mixed:["통과·실패 혼재","Passed and failed"],
 partial:["일부만 확인","Partly confirmed"], safe:["안전 정지","Safe stop"],undecided:["기록 종료","Record ended"],unknown:["미검증","Unverified"],
 missing:["자료 없음","No record"],other:["다른 시험 기록","Other test records"],
};
const meanings:Record<string,[string,string]>={
 forbidden:["금지 접촉 기록","Prohibited contact recorded"],support:["기울기 또는 하중 지지 조건 미충족","Tilt or load support condition not met"],
 goal:["시험 목표 동작 미완료","Trial target not reached"],pickup:["인양·기울임 정지 확인","Pickup, tilt, and hold confirmed"],
 unconfirmed:["필요 기록 부족","Required evidence unavailable"],prepared:["준비 창으로 지상 도착","Ground reached through the prepared opening"],
 pre_sensor:["센서 처리 전 10ms 기록 종료","Record ended at 10 ms before sensor processing"],
 tracking_cutoff:["경로 편차에서 기록 종료","Record ended at the path-deviation cutoff"],
 blocked_no_arrival:["진입 보류 · 도착 확인 불가","Entry held · arrival unavailable"],
 entry_scope:["기록된 승강기 진입 범위 통과","Passed recorded lift entry"],
 collision:["금지 접촉 확인","Prohibited contact confirmed"],clearance:["모형 여유 부족","Insufficient model clearance"],
 setdown:["기록된 바닥 안착과 받침 해제 확인","Recorded floor setdown and release"],
 hazard:["지지·기울기·부품 조건 위반","Support, tilt, or component limit breached"],
};
function result(c:Counts,hasCoverage:boolean):Display{
  if(c.pass&&c.fail)return "mixed";
  if((c.pass||c.fail)&&(c.safe||c.undecided||c.unknown))return "partial";
  if(c.fail)return "fail";
  if(c.pass)return "pass";
  if(c.safe)return "safe";
  if(c.undecided)return "undecided";
  if(c.unknown)return "unknown";
  return hasCoverage?"other":"missing";
}
function n(c:Counts){return c.pass+c.fail}
function pct(c:Counts){return n(c)?Math.round(1000*c.pass/n(c))/10:null}
function Graph({rows,en}:{rows:[string,Counts][];en:boolean}){
 const t=(k:string,e:string)=>en?e:k;
 if(rows.length===1){const [v,c]=rows[0];return <p className={s.note}>{v} · {pct(c)}% ({c.pass}/{n(c)}) · {t("비교할 다른 버전이 없습니다.","No second version in this cohort.")}</p>;}
 if(!rows.length)return <p className={s.note}>{t("이 평가군에는 통과·실패를 확정한 버전이 없습니다. 미확인 값은 0%로 그리지 않습니다.","No version in this cohort has a confirmed pass or failure. Missing outcomes are not plotted as 0%.")}</p>;
 const w=Math.max(460,58+rows.length*91),h=212,top=20,bottom=149;
 const available=(w-57)/rows.length,y=(v:number)=>bottom-(bottom-top)*v/100;
 return <>
 <div className={s.chartScroll} tabIndex={0} role="region" aria-label={t("스크롤 가능한 버전별 성공 비율","Scrollable success by version")}>
   <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={t("같은 시험에서만 비교한 버전별 성공 비율","Success by version within one comparable test cohort")}>
      {[0,25,50,75,100].map(k=><g key={k}><path d={`M42 ${y(k)}H${w-11}`} stroke="#dbe4ec" strokeWidth="1"/><text x="35" y={y(k)+3} textAnchor="end" className={s.axis}>{k}%</text></g>)}
      {rows.map(([v,c],i)=>{
        const x=43+(i+.5)*available,y0=y(pct(c)!);
        return <g key={v}>
         <title>{v} · {pct(c)}% · {c.pass}/{n(c)} · {t("안전 정지","Safe stops")} {c.safe} · {t("기록 종료","Truncated")} {c.undecided} · {t("미검증","Unverified")} {c.unknown}</title>
         {pct(c)===0?<circle cx={x} cy={bottom} r={3.6} fill="#a33a4b"/>:<rect x={x-13} y={y0} width="26" height={bottom-y0} rx="2" fill="#3d9b69"/>}
         <text x={x} y={Math.max(13,y0-6)} textAnchor="middle" className={s.figure}>{pct(c)}%</text>
         <text x={x} y={bottom+19} textAnchor="middle" className={s.axis}>{v}</text>
         <text x={x} y={bottom+36} textAnchor="middle" className={s.axis}>n={n(c)}</text>
        </g>;
      })}
   </svg>
 </div>
 <ul className={s.srOnly}>{rows.map(([v,c])=><li key={v}>{v}: {pct(c)}%, {c.pass}/{n(c)}, {t("안전 정지","safe stops")} {c.safe}, {t("기록 종료","records ended")} {c.undecided}, {t("미검증","unverified")} {c.unknown}</li>)}</ul>
 </>;
}
export default function PastSiteResults({en}:{en:boolean}){
 const t=(k:string,e:string)=>en?e:k;
 const label=(c:Display)=>colour[c][+en];
 const uid=useId();
 const [group,change]=useState(data.cohorts.find(g=>g.id==="carrier-paired")||data.cohorts[0]);
 const [graphSite,setGraphSite]=useState("*");
 const [onlyMeasured,setOnlyMeasured]=useState(false);
 const [selected,pick]=useState<{version:string;site:Site}|null>(null);
 const sites=data.sites;
 const byVersion=useMemo(()=>data.versions.map(v=>[v,add(sites.filter(([id])=>graphSite==="*"||id===graphSite).flatMap(([id])=>group.data[v]?.[id]||[]))] as [string,Counts]),[group,graphSite,sites]);
 const recorded=(v:string)=>sites.some(([site])=>(group.data[v]?.[site]?.length||0)>0);
 const visible=[...data.versions].filter(v=>!onlyMeasured||recorded(v)).sort((a,b)=>Number(recorded(b))-Number(recorded(a)));
 // The appended rows report a distinct native test, not any historic chart denominator.
 const appendix=!onlyMeasured||group.id==="street-journey"?nativeRows:[];
 const matrixVersions=[...visible,...appendix.map(row=>row.version)];
 const selectedNative=selected?appendix.find(row=>row.version===selected.version):undefined;
 const nativeCell=selected&&selectedNative?selectedNative.sites[selected.site[0]]:undefined;
 const selRows=selected?group.data[selected.version]?.[selected.site[0]]||[]:[];
 const other=selected?data.coverage[selected.version]?.[selected.site[0]]||{}:{};
 const count=add(selRows);
 const codeList=Object.keys(colour) as Display[];
 return <div className={s.root} data-past-dashboard>
   <h4>{t("단지별 버전 기록","Version outcomes by site")}</h4>
   <p className={s.note}>{t("비교할 수 있는 버전을 먼저 보여줍니다. 다른 시험이나 기록이 없는 칸은 0%로 계산하지 않습니다.","Comparable versions are shown first. Different tests and missing records do not count as 0%.")}
      {!!appendix.length&&<> {t("1.2.22-a/b/c의 색은 출발 모형에서 확인한 반출·정차 결과입니다. 독립 시험은 칸의 상세에 있으며, 아래 성공 비율에는 합치지 않습니다.","Colors for 1.2.22-a/b/c show pickup and stopping in the origin model. Separate tests are in each cell and are not pooled into the success chart.")}</>}
   </p>
   <p className={s.note}><a href="#v1225"><u>{t("v1.2.25 방향별 운반과 장애물 회피","v1.2.25 transport and avoidance")}</u></a> · <a href="#v1224"><u>{t("v1.2.24 단지별 자율 탐색 보기","View v1.2.24 autonomous exploration by site")}</u></a> · <a href="#v1223"><u>{t("v1.2.23 단지별 후보와 구간 시험 보기","View v1.2.23 routes and stage tests")}</u></a> · <a data-previous-method href={"/modular-robot/?replay=archive"+(en?"&lang=en":"")+"#moving-journey"}><u>{t("이전 운반 방식 재생","Replay earlier methods")}</u></a></p>
   <div className={s.filters}>
      <label htmlFor={uid+"-cohort"}>{t("비교할 시험","Comparable test")}</label>
      <select id={uid+"-cohort"} data-past-cohort value={group.id} onChange={e=>{change(data.cohorts.find(n=>n.id===e.currentTarget.value)||data.cohorts[0]);pick(null);}}>
        {data.cohorts.map(g=><option key={g.id} value={g.id}>{g.label[+en]}</option>)}
      </select>
      <label className={s.check}><input type="checkbox" checked={onlyMeasured} onChange={e=>{setOnlyMeasured(e.currentTarget.checked);pick(null);}}/>{t("이 시험의 기록이 있는 버전만","Only versions with records in this cohort")}</label>
   </div>
   <p className={s.note}>{group.scope[+en]}</p>
   <div className={s.legend} aria-label={t("상태 범례","Verdict legend")}>{codeList.map(c=><span key={c}><i className={s[c]} aria-hidden="true"/>{label(c)}</span>)}</div>
   {matrixVersions.length>1?<div className={s.scroller} tabIndex={0} role="region" aria-label={t("단지별 버전 상태표","Version-by-site verdict matrix")}>
    <table data-past-table>
      <thead><tr><th scope="col">{t("버전","Version")}</th>{sites.map(([id,ko,eng])=><th key={id} scope="col">{en?eng:ko}</th>)}</tr></thead>
      <tbody>{matrixVersions.map(v=><tr key={v} data-past-version={v}><th scope="row">{v}</th>{sites.map(site=>{
       const [id,ko,eng]=site;
       const rows=group.data[v]?.[id]||[];
       const c=add(rows);
       const evidence=appendix.find(row=>row.version===v)?.sites[id];
       const status=evidence?.primary.verdict??result(c,!!data.coverage[v]?.[id]);
       const accessible=evidence
          ? [v,en?eng:ko,label(status),evidence.hover[+en]].join(" · ")
          : [v,en?eng:ko,label(status),"n="+n(c)].join(" · ");
       const select=()=>pick({version:v,site});
       return <td key={id} className={s[status]} data-past-site={id} data-past-verdict={status}><button type="button" aria-label={accessible} title={accessible} aria-controls={uid+"-cell"}
        aria-pressed={selected?.version===v&&selected?.site[0]===id} onClick={select} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();select();}}}/></td>
      })}</tr>)}</tbody>
    </table>
   </div>:visible.length===1?<div className={s.detail} data-past-compact>
     <p><strong>{visible[0]}</strong> · {t("이 평가군의 단일 버전","Only release in this cohort")}</p>
     {sites.filter(([site])=>(group.data[visible[0]]?.[site]?.length||0)>0).map(site=>{
       const rows=group.data[visible[0]][site[0]],c=add(rows);
       return <button key={site[0]} className={s.plain} type="button" onClick={()=>pick({version:visible[0],site})}>
        {site[en?2:1]} · {label(result(c,true))} · n={n(c)}
       </button>
     })}
   </div>:<p className={s.note}>{t("이 시험의 기록이 있는 버전이 없습니다.","No release has records under this cohort.")}</p>}
   <div id={uid+"-cell"} className={s.detail} aria-live="polite" data-past-detail>
     {selected&&selectedNative&&nativeCell?<>
      <p><strong>{selected.version} · {selected.site[en?2:1]}</strong> · {label(nativeCell.primary.verdict)}</p>
      <p>{nativeCell.route[+en]} · {nativeCell.originTicks.toLocaleString(en?"en":"ko")} {t("MuJoCo 적분 틱","MuJoCo integration steps")}</p>
      <p>{nativeCell.primary.value[+en]}</p>
      <p>{t("지상 접속·고박·도로까지 연결한 시험은 미실행입니다. 전 과정 성공 여부는 평가하지 못했습니다.","The ground links, rated restraints and road travel were not run as one sequence. Whole-move success could not be assessed.")}</p>
      <details key={selected.version+"-"+selected.site[0]} open><summary>{t("시험별 결과와 근거","Trial outcomes and evidence")} ({1+nativeCell.local.length})</summary>
       <ul>{[nativeCell.primary,...nativeCell.local].map((q,i)=><li key={i}>{q.label[+en]} · <strong>{label(q.verdict)}</strong> · {q.value[+en]}</li>)}</ul>
       <p>{selectedNative.context[+en]}</p>
      </details>
     </>:selected?<>
      <p><strong>{selected.version} · {selected.site[en?2:1]}</strong> · n={n(count)} · {n(count)?pct(count)+"%":t("성공 비율 확인 불가","No confirmed ratio")}</p>
      <p>{Object.entries(count).filter(([,v])=>v).map(([k,v])=>label(k as Verdict)+" "+v).join(" · ")||t("선택한 평가군의 원시 판정이 없습니다.","No source verdict for the selected cohort.")}</p>
      {!!Object.keys(other).length&&<details><summary>{t("공개 기록에서 확인한 다른 시험·자료 유형","Other trial and evidence types in the archive")}</summary>
        <ul>{Object.entries(other).map(([k,v])=><li key={k}>{k}: {v}</li>)}</ul>
      </details>}
      {!!selRows.length&&<details><summary>{t("시험별 결과와 근거","Trial outcomes and evidence")} ({selRows.length})</summary>
       <ul>{selRows.map(([id,old,now,why,value],i)=><li key={id+"-"+i}><code>{id}</code> · {t("기록 코드","Recorded code")}: {old} · <strong>{label(now)}</strong>{meanings[why]&&<> · {meanings[why][+en]}</>}{value&&<> · {value}</>}</li>)}</ul>
      </details>}
     </>:<p>{t("칸을 누르면 시험별 결과와 확인 범위를 볼 수 있습니다.","Select a cell to see the trial outcomes and what the evidence covers.")}</p>}
   </div>
   <section className={s.chart} aria-labelledby={uid+"-chart"}>
    <h4 id={uid+"-chart"}>{t("버전별 성공 비율","Success by version")}</h4>
    <label className={s.siteSelect}>{t("그래프 단지","Site for chart")}
      <select aria-label={t("그래프 단지","Site for chart")} data-past-graph-site value={graphSite} onChange={e=>setGraphSite(e.currentTarget.value)}>
       <option value="*">{t("아홉 단지 · 선택한 시험만","All sites · selected cohort only")}</option>
       {sites.map(([id,ko,eng])=><option key={id} value={id}>{en?eng:ko}</option>)}
      </select>
    </label>
    <p className={s.note}>{t("통과 ÷ (통과 + 실패). 안전 정지·기록 종료·미검증은 제외했습니다. n은 판정이 가능한 시험 수입니다.","Passes ÷ (passes + failures). Safe stops, truncated records, and unverified cases are excluded. n counts decided trials.")}</p>
    <Graph rows={byVersion.filter(([,c])=>n(c)>0)} en={en}/>
    {!!byVersion.filter(([,c])=>c.safe+c.undecided+c.unknown>0).length&&<details className={s.excluded}><summary>{t("버전별 분모에서 제외한 기록","Excluded records by version")}</summary>
     <ul>{byVersion.filter(([,c])=>c.safe+c.undecided+c.unknown>0).map(([v,c])=><li key={v}>{v} · n={n(c)} · {label("safe")} {c.safe} · {label("undecided")} {c.undecided} · {label("unknown")} {c.unknown}</li>)}</ul>
    </details>}
   </section>
 </div>;
}
