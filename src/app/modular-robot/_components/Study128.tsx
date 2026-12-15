"use client";

import {useEffect,useState} from "react";
import summary from "../_data/v128.json";
import {names} from "../_data/siteNames";
import {fleetNames} from "../_data/study127";
import LiveTrial from "./LiveTrial";
import StudyView from "./StudyView";
import c from "./study.module.css";

type Trial={uid:string;batch:string;site:string|null;vehicle?:number;kind:string;result:string;seed:number;
  seconds:number;samples:number;error:number|null;reverse?:number;slip?:number;wait?:number;passed:boolean};
const batches:Record<string,string[]>={
  exit:["옷장 진입과 후진","Wardrobe entry and reverse"],fresh:["옷장 진입 · 보정 후","Entry · corrected"],
  fresh_base:["옷장 진입 · 보정 전","Entry · baseline"],main:["H1 승강기 탐색","H1 lift search"],dock:["H1 트럭 접근","H1 truck approach"],
  eval0:["초기 진입 시험","Initial entry"],posthoc:["초기 진입 · 사후 보정","Initial entry · post hoc"],
  same:["H1 탐색 · 반복","Search · repeat"],before:["H1 탐색 · 변경 전","Search · before"],after:["H1 탐색 · 변경 후","Search · after"],courtesy:["H1 탐색 · 양보","Search · yielding"],
};
const kinds:Record<string,string[]>={
  open:["빈 통로","Clear"],empty:["빈 통로","Clear"],clear:["빈 통로","Clear"],occluded:["시야 가림","Occluded"],
  mixed:["복합 장애물","Mixed obstacles"],box:["상자","Box"],crate:["상자","Box"],walker:["보행자","Walker"],pedestrian:["보행자","Pedestrian"],
};
const outcomes:Record<string,string>={
  SUCCESS:"목표 도달",BLOCKED:"통로 막힘",NO_REFERENCE:"기준 경로 없음",TIMEOUT:"시간 초과",EXITED:"후진 완료",
  NO_FRONTIER:"탐색 경계 없음",ARRIVED:"진입 완료",PERSON_CONTACT:"보행자 모형 접촉",AMBIGUOUS:"판별 보류",
  AT_STANDOFF:"이격 정차",WAIT_HELP:"도움 대기",
};

export default function Study128({en,initialSite="eunma",live=false}:{en:boolean;initialSite?:string;live?:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [trials,set]=useState<Trial[]>([]),[error,fail]=useState(false),[retry,load]=useState(0);
  const [site,pick]=useState(initialSite),[batch,choose]=useState(live?"fresh":"exit");
  const [vehicle,truck]=useState(1),[uid,select]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/modular-robot/journey/v128/trials.json",{signal:ctrl.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(data=>{if(!ctrl.signal.aborted)set(data)})
      .catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[retry]);
  if(!trials.length)return <div className={c.study} role="status">{error?<button onClick={()=>{fail(false);load(n=>n+1)}}>{t("다시 불러오기","Retry")}</button>:t("시험 목록 불러오는 중","Loading trials")}</div>;
  const dock=batch==="dock",search=!dock&&batch!=="exit"&&!Object.hasOwn(summary.entry,batch);
  const options=trials.filter(r=>r.batch===batch&&(dock?r.vehicle===vehicle:r.site===site)&&(!live||r.kind==="open"));
  const run=options.find(r=>r.uid===uid)??options[0];
  const result=(r:Trial)=>en?r.result.toLowerCase().replaceAll("_"," "):outcomes[r.result]??r.result;
  const context=dock?fleetNames[vehicle-1]:names[site][+en];
  return <div className={c.study} data-study={live?"live":"trials"}>
    <div className={c.inputs}>
      {!live&&<label>{t("시험 구간","Trial")}<select value={batch} onChange={e=>{choose(e.target.value);select("")}}>
        {Object.entries(batches).map(([k,label])=><option key={k} value={k}>{label[+en]}</option>)}
      </select></label>}
      {dock?<label>{t("차량","Truck")}<select value={vehicle} onChange={e=>truck(+e.target.value)}>
        {fleetNames.slice(0,5).map((name,i)=><option key={name} value={i+1}>{name}</option>)}
      </select></label>:<label>{t("단지","Site")}<select value={site} onChange={e=>pick(e.target.value)}>
        {Object.entries(names).map(([k,n])=><option key={k} value={k}>{n[+en]}</option>)}
      </select></label>}
      {!live&&<label>{t("조건과 결과","Scenario and outcome")}<select value={run.uid} onChange={e=>select(e.target.value)}>
        {options.map(r=><option value={r.uid} key={r.uid}>{kinds[r.kind][+en]} · {result(r)} · {r.seed}</option>)}
      </select></label>}
    </div>
    {live?<LiveTrial key={run.uid} {...{en,run,context}}/>:<>
      <p>{run.passed?t("통과","Passed"):t("미통과","Did not pass")} · {result(run)} · {run.seconds.toFixed(2)} s
        {run.error!=null&&<> · {t("경로 오차","Path RMS")} {run.error.toFixed(2)} mm</>}
        {run.reverse!=null&&<> · {t("후진 오차","Reverse RMS")} {run.reverse.toFixed(2)} mm</>}
        {!!run.wait&&<> · {t("대기","Wait")} {run.wait.toFixed(2)} s</>}</p>
      <StudyView key={run.uid} asset={"trials/"+run.uid} label={context+" · "+batches[batch][+en]} duration={run.seconds} en={en}/>
      <p>{t("1.2.8 저장 기록","1.2.8 recording")} · {run.samples} {t("프레임","frames")} · {search?
        t("H1의 평면 주행과 20 mm 격자 지도입니다. 벽 높이는 표시용입니다.","H1 planar trace over a 20 mm occupancy grid. Wall heights are illustrative."):
        dock?t("트럭 뒤 정차 지점까지의 평면 주행입니다. 상하차는 포함하지 않습니다.","Planar approach to a stop behind the truck. Loading is excluded."):
        t("옷장 F057 · 74.81 kg · 열린 승강기에서 같은 층으로만 주행했습니다.","Wardrobe F057 · 74.81 kg · Open lift on one floor only.")}</p>
    </>}
  </div>;
}

export function Results128({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const {entry,exit,dock,scout,h1,vision}=summary;
  const ratio=(a:number[])=>a.slice(0,2).join("/");
  return <div className={c.results}>
    <h2>{t("옷장을 싣고 들어간 뒤, 뒤로 나올 수 있을까요?","Can the loaded robot back out of a lift?")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("옷장 진입","Wardrobe entry")}</dt><dd>{entry.fresh.passed}/{entry.fresh.total}</dd></div>
      <div><dt>{t("같은 층 후진","Same-floor reverse")}</dt><dd>{exit.passed}/{exit.total}</dd></div>
      <div><dt>{t("H1 승강기 탐색","H1 lift search")}</dt><dd>{ratio(scout.main)}</dd></div>
      <div><dt>{t("H1 트럭 접근","H1 truck approach")}</dt><dd>{ratio(dock)}</dd></div>
    </dl>
    <p>{t("승강기 9개 모델에서 빈 통로와 보행자 횡단을 시험했습니다. 새 조건에서 진입 성공은 보정 전 13건에서 보정 후 18건으로 늘었습니다. 상자가 길을 막은 9건은 모두 대기했으며 진입 건수에서 제외했습니다.","Across nine lifts with clear or pedestrian crossings, successful entries increased from 13 to 18 on fresh seeds. Nine additional blocked runs waited and are excluded.")}</p>
    <p>{t("H1의 복합 장애물 탐색은 27건 중 2건만 성공했습니다. 은마아파트 모델에서 보행자 모형에 한 번 접촉했습니다.","H1 succeeded in only two of 27 mixed scenes. One run at Eunma contacted the pedestrian proxy.")}</p>
    <details><summary>{t("시험별 측정값과 한계","Measurements and limitations")} · {summary.version}</summary>
      <p>{t("진입 경로의 평균 RMS 오차","Mean entry RMS")} {entry.fresh_base.rms} mm / {entry.fresh.rms} mm · {t("후진 평균","Mean reverse RMS")} {exit.rms} mm · {t("완전 정지 후 재출발","Restart after full stop")} {exit.resumed}/{exit.total}</p>
      <p>{t("승강기 탐색 성공","Lift search success")} · {t("빈 통로","Clear")} {ratio(scout.empty)} · {t("상자","Boxes")} {ratio(scout.box)} · {t("복합","Mixed")} {ratio(scout.mixed)}</p>
      <p>{Object.entries(summary.sites).map(([site,count])=>names[site][+en]+" "+count+"/9").join(" · ")}</p>
      <p>{t("H1 별도 과제 통과","Separate H1 task passes")} · {t("버튼 누르기","Direct press")} {ratio(h1.direct)} · {t("도움 요청","Help")} {ratio(h1.help)} · {t("물체 이동","Move")} {ratio(h1.move)}</p>
      <p>{t("시야 관측","Visual observations")} {summary.observations} · {t("정면과 사선에서 유효 후보","True candidates, frontal and oblique")} {ratio(vision.clean_3)}, {ratio(vision.angle_3)} · {t("높이 변경과 중복 형상에서 오검출","False candidates, raised and duplicate geometry")} {ratio(vision.raised_3)}, {ratio(vision.duplicate_mesh)}</p>
    </details>
  </div>;
}
