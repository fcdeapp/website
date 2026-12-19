"use client";

import {useEffect,useState} from "react";
import summary from "../_data/v129.json";
import {names} from "../_data/siteNames";
import StudyView from "./StudyView";
import {HistoricalStatus,v129HistoryGroup} from "./HistoricalReview";
import c from "./study.module.css";
import z from "./study129.module.css";

type Trial={site:string;seed:number;method:string;kind?:string;offset:number;yaw:number;distance:number;
  error:number;result:string;passed:boolean;seconds:number;samples:number;asset:string;help?:boolean;contact?:boolean};
const topics={sweep:["승강기 진입","Lift entry"],transfer:["탐색 후 진입","Pose transfer"],scout:["H1 탐색","H1 search"]};
type Topic=keyof typeof topics;
type Data=Record<Topic,Trial[]>;
const methods:Record<string,string[]>={
  original:["기존 제어","Original"],revised:["수정 제어","Revised"],A:["정지 방향 유지","Keep heading"],B:["정면 정렬 가정","Assume aligned"],
  O0:["기본 탐색","Baseline"],O1:["현재 자세 제공","Known pose"],O2:["정적 지도 제공","Known map"],
  O3:["표지 첫 노출 정보","First sign sighting"],O4:["보행자 제거","Pedestrian removed"],
};
const scenes:Record<string,string[]>={empty:["빈 통로","Clear"],box:["상자","Boxes"],mixed:["상자와 보행자","Boxes and pedestrian"]};
const results:Record<string,string>={
  ARRIVED:"진입 완료",SUCCESS:"목표 도착",TRACKING_STOP:"출발 편차로 정지",BLOCKED:"진입 보류",NO_REFERENCE:"기준 경로 없음",
  NO_FRONTIER:"탐색 후보 소진",TIMEOUT:"시간 초과",WAIT_HELP:"도움 요청",PERSON_CONTACT:"보행자 모형 접촉",
};
const unique=(values:number[])=>Array.from(new Set(values)).sort((a,b)=>a-b);
const ratio=(a:number[])=>a.join("/");
const point=(x:number,y:number)=>x+"/"+y;
const describe=(r:Trial)=>r.offset+" mm  /  "+r.yaw+"°";

export default function Study129({en,initialSite="towerpalace",scoutOnly=false}:{en:boolean;initialSite?:string;scoutOnly?:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [data,setData]=useState<Data>(),[retry,load]=useState(0),[error,fail]=useState(false);
  const [topic,pick]=useState<Topic>(scoutOnly?"scout":"sweep"),[site,change]=useState(initialSite),[method,choose]=useState(scoutOnly?"O0":"revised");
  const [distance,move]=useState(1.8),[coord,position]=useState("0/0"),[scenario,prefer]=useState(scoutOnly?"mixed/12801":"");
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/modular-robot/journey/v129/index.json",{signal:ctrl.signal}).then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(v=>{if(!ctrl.signal.aborted)setData(v)}).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[retry]);
  if(!data)return <div role="status" className={c.study}>{error?<button className={c.retry} onClick={()=>{fail(false);load(v=>v+1)}}>{t("다시 불러오기","Retry")}</button>:t("시험 목록 불러오는 중","Loading trials")}</div>;
  const sweep=topic==="sweep",transfer=topic==="transfer";
  const subset=data[topic].filter(r=>r.method===method&&(!sweep||r.distance===distance));
  const sites=Object.keys(names).filter(id=>subset.some(r=>r.site===id));
  const selected=sites.includes(site)?site:sites[0];
  const choices=subset.filter(r=>r.site===selected);
  const id=(r:Trial)=>sweep?point(r.offset,r.yaw):r.kind+"/"+r.seed;
  const run=choices.find(r=>id(r)===(sweep?coord:scenario))??choices.find(r=>sweep&&id(r)==="0/0")??choices[0];
  const label=(r:Trial)=>sweep?describe(r):(r.method==="O4"?t("상자만 유지","Boxes retained"):scenes[r.kind!][+en])+" · "+r.seed;
  const cell=sweep?subset.filter(r=>id(r)===id(run)):[];
  const status=(r:Trial)=>en?r.result.toLowerCase().replaceAll("_"," "):(results[r.result]??r.result);
  const counts=new Map<string,number>();
  if(sweep)for(const r of subset)counts.set(id(r),(counts.get(id(r))??0)+Number(r.passed));
  const offsets=sweep?unique(choices.map(r=>r.offset)):[],angles=sweep?unique(choices.map(r=>r.yaw)):[];
  const list=sweep?["revised","original"]:transfer?["A","B"]:Object.keys(summary.scout);
  const contact=topic==="scout"&&data.scout.find(r=>r.contact&&r.method==="O0");
  return <div className={c.study} data-study="v129">
    {!scoutOnly&&<div className={c.switcher}>
      {(Object.keys(topics) as Topic[]).map(key=><button key={key} aria-pressed={topic===key} onClick={()=>{
        if(key===topic)return;
        choose(({sweep:"revised",transfer:"A",scout:"O0"})[key]);pick(key);prefer("");
      }}>{topics[key][+en]}</button>)}
    </div>}
    <div className={c.inputs}>
      <label>{t("단지","Site")}<select value={selected} onChange={e=>change(e.target.value)}>
        {sites.map(k=><option key={k} value={k}>{names[k][+en]}</option>)}
      </select></label>
      <label>{t("비교 조건","Condition")}<select value={method} onChange={e=>{
        const m=e.target.value;
        if(m==="O4")prefer("mixed/"+run.seed);
        choose(m);
      }}>{list.map(k=><option key={k} value={k}>{methods[k][+en]}</option>)}</select></label>
      {sweep&&<label>{t("출발 거리","Start distance")}<select value={distance} onChange={e=>{
        const d=+e.target.value;move(d);
        if(!data.sweep.some(r=>r.distance===d&&id(r)===coord))position("0/0");
      }}>{[1.8,2.5,3.5].map(m=><option key={m} value={m}>{m} m</option>)}</select></label>}
      <label>{sweep?t("좌우 편차와 각도","Offset and yaw"):t("장면과 시드","Scene and seed")}
        <select value={id(run)} onChange={e=>(sweep?position:prefer)(e.target.value)}>
          {choices.map(r=><option key={r.asset} value={id(r)}>{label(r)}</option>)}
        </select>
      </label>
      {contact&&<button className={c.retry} onClick={()=>{choose(contact.method);change(contact.site);prefer(id(contact))}}>
        {t("은마 보행자 접촉 사례","Eunma pedestrian contact")}
      </button>}
    </div>
    <p className={z.outcome} aria-live="polite"><HistoricalStatus compact group={v129HistoryGroup(topic,run.method,run.distance)} id={run.asset} en={en}/> · {t("당시","Original")}: {status(run)} · {run.seconds.toFixed(2)} s
      {run.samples>1&&<> · {t("종료 시 목표 오차","Final target error")} {run.error.toLocaleString(en?"en-US":"ko-KR")} mm</>}
      {sweep&&<> · {t("같은 출발 조건에서","Same start")} {cell.filter(r=>r.passed).length}/{cell.length} {t("곳 통과","lifts passed")}</>}
      {transfer&&<> · {describe(run)}</>}
    </p>
    <StudyView contact={run.contact} key={run.asset} asset={run.asset} label={names[selected][+en]+" · "+label(run)} en={en} duration={run.samples>1?run.seconds:0}/>
    <p>{t("1.2.9 모의시험","1.2.9 simulation")} · {run.samples===1?
      t("첫 10 ms에 정지해 한 프레임만 남았습니다.","Stopped in the first 10 ms. Only one frame was recorded."):
      topic==="scout"?t("평면 주행 기록에 표시용 벽과 H1 외형을 입혔습니다.","Recorded planar path with illustrative walls and H1 geometry."):
      t("옷장 F057, 74.81 kg. 마른 바닥에서 열린 승강기로 진입합니다.","Wardrobe F057, 74.81 kg. Dry floor, open lift.")}</p>
    {transfer&&<p>{t("탐색에 성공한 7개 단지의 정지 위치만 이어 썼습니다. 잠실과 목동은 도착 기록이 없습니다. 정면 정렬은 시작 조건이며 회전하는 과정은 시험하지 않았습니다.","Only seven sites had arrivals to transfer. Jamsil and Mokdong had none. Alignment was an initial condition. The turn itself was not tested.")}</p>}
    {sweep?<details className={c.archive}>
      <summary>{t("당시 출발 위치·각도별 통과 단지 수","Original lift counts by start position and yaw")} · {distance} m</summary>
      <p>{t("가로는 좌우 편차(mm), 세로는 각도(°)입니다. 숫자를 선택하면 해당 조건의 기록을 엽니다. 빈칸은 시험하지 않은 조합입니다.","Columns show lateral offset (mm) and rows show yaw (°). Select a count for that run. Blank cells were not tested.")}</p>
      <div className={c.scroll}><table className={z.matrix}>
        <thead><tr><th>° / mm</th>{offsets.map(x=><th key={x} scope="col">{x}</th>)}</tr></thead>
        <tbody>{angles.map(a=><tr key={a}><th scope="row">{a}</th>{offsets.map(x=>{
          const key=point(x,a),n=counts.get(key);
          return <td key={x}>{n!=null&&<button aria-label={x+" mm, "+a+"°, "+n+"/9"} aria-pressed={id(run)===key}
            style={{backgroundColor:"rgba(40,54,56,"+(.035+n*.083)+")",color:n>=7?"white":"#192023"}}
            onClick={()=>position(key)}>{n}</button>}</td>;
        })}</tr>)}</tbody>
      </table></div>
    </details>:<p>{methods[method][+en]} · {subset.filter(r=>r.passed).length}/{subset.length} {t("건 통과","passed")}
      {topic==="scout"&&<> · {t("보행자 모형 접촉","Pedestrian contacts")} {subset.filter(r=>r.contact).length}</>}</p>}
  </div>;
}

export function Results129({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const {controllers,transfer,scout,pedestrian}=summary;
  return <div className={c.results}>
    <h2>{t("승강기 앞에서 얼마나 곧게 서야 할까요?","How closely must the load line up with the lift?")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("1.8 m · 기존 제어","1.8 m · original")}</dt><dd>{ratio(controllers.original)}</dd></div>
      <div><dt>{t("1.8 m · 수정 제어","1.8 m · revised")}</dt><dd>{ratio(controllers.revised)}</dd></div>
      <div><dt>{t("탐색 후 방향 유지","Heading retained")}</dt><dd>{ratio(transfer.A)}</dd></div>
      <div><dt>{t("탐색 후 정면 정렬 가정","Assumed aligned")}</dt><dd>{ratio(transfer.B)}</dd></div>
    </dl>
    <p>{t("9개 승강기에서 출발 자세를 121가지씩 바꿨습니다. 두 제어기 모두 936건은 첫 10 ms에 멈췄습니다. 별도로 H1이 도착한 35건의 위치를 넘겼을 때는 방향만 맞춰도 25건에서 좌우 편차가 컸습니다.","Each of nine lifts had 121 start poses. Both controllers stopped in the first 10 ms in 936 cases each. In a separate test using 35 H1 arrivals, 25 lateral offsets remained too large even with the heading aligned.")}</p>
    <details><summary>{t("거리별 결과와 H1 탐색 조건","Distances and search conditions")} · {summary.version}</summary>
      <p>{t("중앙과 네 모서리 조건만 비교하면 수정 제어는 1.8 m와 2.5 m에서 각각 45건 모두 통과했습니다. 3.5 m에서는 양쪽 벽을 감지한 광선이 부족해 두 방식 모두 45건 전부 멈췄습니다. 실물의 허용 거리로 해석할 수 없습니다.","For the centre and four corners only, the revised controller passed 45/45 at both 1.8 and 2.5 m. At 3.5 m both methods stopped in all 45 runs due to insufficient wall returns in this model. These are not real-world distance limits.")}</p>
      <p>{t("보행자가 있는 27개 장면에서 H1 도착은 ","H1 arrived with pedestrians in ")}{ratio(pedestrian)}{t("건, 같은 배치에서 보행자만 제거하면 "," cases. With pedestrians removed it arrived in ")}{ratio(scout.O4)}{t("건이었습니다. 기본 탐색 중 보행자 모형에 한 번 접촉했습니다."," cases. The baseline had one pedestrian contact.")}</p>
      <div className={c.scroll}><table><tbody>{Object.entries(scout).map(([key,v])=><tr key={key}><th>{methods[key][+en]}</th><td>{ratio(v)}</td></tr>)}</tbody></table></div>
      <p>{t("진입 2,358건, 정지 자세 전달 70건, 탐색 351건입니다. 속도 측정용 20건은 제외했습니다. 1.2.8 하드웨어 모델을 그대로 사용했으며 실제 층간 이동이나 현장 성능은 확인 전입니다.","2,358 entries, 70 transfers and 351 searches. Excludes 20 timing trials. Hardware models are unchanged from 1.2.8. No floor change or field performance was tested.")}</p>
    </details>
  </div>;
}
