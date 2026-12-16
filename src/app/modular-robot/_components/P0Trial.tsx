"use client";

import {useEffect,useState} from "react";
import StudyView from "./StudyView";
import s from "./live.module.css";

type DatasetId="p0"|"p1"|"p2"|"p3"|"p4";
type Clip={category:string;name_ko:string;name_en?:string;person?:string;actor?:string;duration_s:number;samples:number;events?:[number,string][];
  mode?:string;installation?:string;rateHz?:number;outcome?:string;firstContactS?:number|null;contactPair?:string;overlapMm?:number;
  brakeS?:number|null;maxTipMm?:number;dimension?:string;sourceStartS?:number;stopS?:number|null;station?:string;
  phase?:string;lagMs?:number;inelastic?:string;stopAngleDeg?:number};
type Crossing={actor:string;payload:string;delay_s:number;lower_mm:number;load_mm:number;first_lower_s:number|null;first_load_s:number|null};
type Bundle={version?:string;qa?:Record<string,number|string|boolean|number[]>;clips:Record<string,Clip>;crossings?:Crossing[]};

const datasetLabels:Record<DatasetId,[string,string]>={
  p0:["P0 v0.4.0 · 기본 장애물 99동작 (CAD 12종·2,203솔리드)","P0 v0.4.0 · 99 base motions (12 CAD assemblies, 2,203 solids)"],
  p1:["P1 v0.5.0 · 이동·운반 접촉 100동작","P1 v0.5.0 · 100 transit motions"],
  p2:["P2 v0.5.0 · 생활환경 행동 140동작","P2 v0.5.0 · 140 living-environment motions"],
  p3:["P3 v0.5.0 · BA-01 R03 회전 차단기","P3 v0.5.0 · BA-01 R03 rotating barrier"],
  p4:["P4 v0.5.0 · CR90D 가동 케이블 덮개","P4 v0.5.0 · CR90D hinged cable cover"],
};

const groupsByDataset:Record<DatasetId,Record<string,[string,string]>>={
  p0:{
    human:["사람","People"],dog:["반려견","Dogs"],wheels:["자전거와 대차","Bicycles and carts"],
    doors:["출입문","Doors"],objects:["생활 물체","Objects"],interaction:["버튼과 승강기 문","Lift interactions"],
  },
  p1:{
    assist:["보조기구·유모차 (A)","Assistive & strollers (A)"],
    micromobility:["개인형 이동장치·자전거 (B)","Micromobility & bikes (B)"],
    delivery:["인력 운반·적재대차 (C)","Hand-carry & carts (C)"],
    sudden:["보행자·반려견 돌발 (D)","Pedestrian & dog sudden (D)"],
    threshold:["문·승강기 진입 (E)","Door & lift threshold (E)"],
  },
  p2:{
    "입주민":["입주민 R01–35","Residents R01–35"],
    "서비스 종사자":["서비스 종사자 S01–30","Service staff S01–30"],
    "동물":["동물(반려견·비둘기) A01–20","Animals A01–20"],
    "생활용품·쓰레기":["생활용품·쓰레기 O01–25","Objects & litter O01–25"],
    "관리·배송 장비":["관리·배송 장비 E01–30","Facility & delivery E01–30"],
  },
  p3:{},
  p4:{},
};

const actors:Record<string,string>={adult:"성인",broad:"넓은 체형",senior:"고령자",child:"어린이"};
const signals:Record<string,string>={FINGER_CONTACT:"손끝 접촉",REQUEST_REGISTERED:"요청 접수",RELEASE:"손 뗌",ARRIVE:"승강기 도착",OPEN_END:"열림 완료",OPEN:"열림",CLOSE:"닫힘",CLOSED_END:"닫힘 완료"};
const motions:Record<string,string[]>={
  H:["Walk across","Stop and wait","Stop and resume","Left corner","Right corner","Step back","Sidestep","Short pause","Yield","Approach and stop","Pass sideways","Short strides","Look around","U-turn","Nod","Signal","Point","Stand and look","Reach down","Call lift"],
  D:["Walk","Trot","Stop and look","Turn","Yield","Back up","Sniff","Play","Sit and rise","Shake"],
  W:["Accelerate and brake","Left turn","Weave","Reverse","Kickstand","Cart crossing","Cart turn","Push and pull","Fold handle","Pivot"],
  G:["Push and hold","Swing shut","Half open","Latch","Auto door","Reopen","Extended hold","Lift opening","Lift closing","Lift reopen"],
  O:["Push parcel","Tip box","Drop from step","Roll can","Tip can","Can at sill","Spin book","Falling book","Bottle","Bottle and can"],
};
const defaults:Record<DatasetId,string>={p0:"H01",p1:"A11",p2:"R01",p3:"M01_C_late_load_6",p4:"J03_late_held"};
const installations:Record<string,[string,string]>={secured:["볼트·핀 고정","Bolts and pins fitted"],loose:["핀만 장착","Pins only"],released:["축만 장착","Hinges only"],early:["짧은 슬롯","Shorter slot"],nominal:["기준 슬롯","Nominal slot"],late:["긴 슬롯","Longer slot"]};
const policies:Record<string,[string,string]>={held:["일정 추진력","Constant drive"],watch:["30 Hz 감시·제동","30 Hz sensing and braking"]};
const barrierPolicies:Record<string,[string,string]>={base:["차체 감시","Chassis sensing"],load:["차체·짐 감시","Chassis and load sensing"],sector:["회전 영역 감시","Swept sector sensing"]};
const outcomes:Record<string,[string,string]>={reached:["도달","Reached"],blocked:["차단","Blocked"],contact:["접촉","Contact"],passed:["무접촉 통과","Passed without contact"],incomplete:["무접촉 미통과","Incomplete without contact"]};

function describe(ds:DatasetId,id:string,clip:Clip,en:boolean){
  if(ds==="p0"){
    const who=clip.person?(en?clip.person:actors[clip.person])+" · ":"";
    return id+" · "+who+(en?motions[id[0]]?.[Number(id.slice(1,3))-1]??"Lift button and door":clip.name_ko);
  }
  if(ds==="p3"){
    const onset=clip.phase==="early"?(en?"Early torque":"이른 외력"):(en?"Late torque":"늦은 외력");
    const lag=clip.lagMs?` · ${clip.lagMs} ms ${en?"delay":"지연"}`:"";
    return `${clip.station} · ${onset} · ${barrierPolicies[clip.mode??""]?.[+en]}${lag}`;
  }
  if(ds==="p4")return `${installations[clip.installation??""]?.[+en]} · ${policies[clip.mode??""]?.[+en]}`;
  const actorTag=clip.actor?`${clip.actor} · `:"";
  return `${id} · ${actorTag}${clip.name_ko}`;
}

export default function P0Trial({en}:{en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const [ds,setDs]=useState<DatasetId>("p0");
  const [bundles,setBundles]=useState<Partial<Record<DatasetId,Bundle>>>({});
  const [id,choose]=useState("H01");
  const [trace,update]=useState<{id:string;rows:number[][]}>(),[error,fail]=useState(false),[attempt,retry]=useState(0);

  const bundle=bundles[ds];
  const clip=bundle?.clips[id];

  useEffect(()=>{
    const ctrl=new AbortController();
    if(!bundle){
      const fixture=ds==="p3"||ds==="p4";
      const url=ds==="p0"?"/modular-robot/journey/p0/index.json":`/modular-robot/journey/obstacles/${ds}/index.json${fixture?"?v=050":""}`;
      fetch(url,{signal:ctrl.signal}).then(r=>{
        if(!r.ok)throw Error("Obstacle index");
        return r.json();
      }).then((data:Bundle)=>{
        if(ctrl.signal.aborted)return;
        setBundles(prev=>({...prev,[ds]:data}));
        if(!data.clips[id]){
          const fallback=data.clips[defaults[ds]]?defaults[ds]:Object.keys(data.clips)[0];
          choose(fallback);
        }
      }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    }else if(ds==="p0"&&clip?.events&&trace?.id!==id){
      fetch(`/modular-robot/journey/p0/${id}.json`,{signal:ctrl.signal}).then(r=>{
        if(!r.ok)throw Error("P0 trace");
        return r.json();
      }).then(data=>{
        if(!ctrl.signal.aborted)update({id,rows:data});
      }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    }
    return ()=>ctrl.abort();
  },[ds,bundle,clip,id,trace?.id,attempt]);

  const switchDataset=(next:DatasetId)=>{
    setDs(next);
    fail(false);
    const nextBundle=bundles[next];
    if(nextBundle){
      const nextId=nextBundle.clips[defaults[next]]?defaults[next]:Object.keys(nextBundle.clips)[0];
      choose(nextId);
    }else{
      choose(defaults[next]);
    }
  };

  if(error)return <button onClick={()=>{fail(false);retry(n=>n+1)}}>{t("다시 불러오기","Retry")}</button>;
  if(!bundle||!clip)return <p role="status">{t("장애물 데이터셋을 불러오는 중","Loading obstacle dataset")}</p>;

  const clips=Object.entries(bundle.clips);
  const groups=ds==="p3"||ds==="p4"
    ? Object.fromEntries(clips.map(([,row])=>[row.category,[`${row.category} · ${row.name_ko}`,row.category]]))
    : groupsByDataset[ds];
  const runs=ds==="p0"?(bundle.crossings??[]).filter(r=>r.actor===id):[];
  const contact=(seconds:number|null,mm:number)=>seconds===null?mm.toFixed(1)+" mm":seconds.toFixed(2)+t("초 접촉"," s contact");
  const assetKey=ds==="p0"?`p0/${id}`:`obstacles/${ds}/${id}`;
  const contactTime=clip.firstContactS;
  const checkpoints=ds==="p3"||ds==="p4"?[
    ...(clip.brakeS!=null?[{time:clip.brakeS,label:t("첫 제동","First brake")}]:[]),
    ...(clip.stopS!=null?[{time:clip.stopS,label:t("정지부에 닿음","Rotation stop engages")}]:[]),
    ...(contactTime!=null?[{time:contactTime,label:t("첫 접촉","First contact")}]:[]),
  ]:undefined;
  const qa=bundle.qa;

  return <>
    <div className={s.filters}>
      <select aria-label={t("장애물 데이터셋","Obstacle dataset")} value={ds} onChange={e=>switchDataset(e.target.value as DatasetId)}>
        {(Object.keys(datasetLabels) as DatasetId[]).map(k=><option key={k} value={k}>{datasetLabels[k][+en]}</option>)}
      </select>
      <select aria-label={t("장애물 분류","Obstacle group")} value={clip.category} onChange={e=>choose(clips.find(([,v])=>v.category===e.target.value)![0])}>
        {Object.entries(groups).map(([key,name])=><option key={key} value={key}>{name[+en]} ({clips.filter(([,v])=>v.category===key).length})</option>)}
      </select>
      <select aria-label={t("장애물 동작","Obstacle motion")} value={id} onChange={e=>choose(e.target.value)}>
        {clips.filter(([,v])=>v.category===clip.category).map(([k,v])=><option key={k} value={k}>{describe(ds,k,v,en)}</option>)}
      </select>
      <span>
        v{bundle.version??"0.4.0"} · {clip.samples} {t("저장 프레임","saved frames")} · {clip.duration_s.toFixed(2)} s
        {clip.rateHz&&` · ${t("원본 계산","Source solver")} ${clip.rateHz.toLocaleString("en-US")} Hz`}
      </span>
    </div>
    {ds==="p1"&&qa&&<p>{t(
      `휠체어와 유모차의 무인 잠금장치 시험을 추가한 판입니다. 원본 100동작 중 ${qa.updatedMotionContexts}동작의 장비 형상이 갱신됐습니다. 무인 시험에서 잠금핀 최대 변위는 ${qa.servicePinStrokeMm} mm입니다.`,
      `This release adds unattended wheelchair and stroller lock fixtures. It updates the equipment geometry for ${qa.updatedMotionContexts} of the 100 source motions. Maximum service pin travel was ${qa.servicePinStrokeMm} mm.`)}</p>}
    {ds==="p2"&&qa&&<p>{t(
      `140개 기본 동작을 유지했습니다. 별도 빈 대차의 회전 바퀴 잠금 시험은 ${qa.swivelTrials}회와 재시험 ${qa.swivelRetests}회이며, 가까운 짐 접촉 ${qa.swivelNearLoadContacts}회를 기록했습니다.`,
      `This release retains 140 baseline motions. The separate unoccupied trolley swivel-lock fixture recorded ${qa.swivelNearLoadContacts} near-load contacts across ${qa.swivelTrials} main trials, with ${qa.swivelRetests} reruns.`)}</p>}
    {ds==="p3"&&qa&&<p>{t(
      `BA-01 R03의 정지부 A–D를 1축 레일에서 시험했습니다. 전체 ${qa.railTests}회 중 ${qa.recordedScenes}개 장면의 240 Hz 기록 ${clips.length}건을 재생합니다. 화면에는 차단기·레일 운반체·짐을 표시합니다.`,
      `BA-01 R03 stop positions A–D were tested on a single-axis rail. Replay ${clips.length} source records from ${qa.recordedScenes} scenes in the ${qa.railTests}-trial suite. The viewer shows the barrier, rail carrier, and load.`)}</p>}
    {ds==="p4"&&qa&&<p>{t(
      `CR90D 케이블 보호대의 1축 운반 시험 ${qa.jobs}회 중 4,800 Hz의 ${clips.length}건을 재생합니다. H는 조립 상태, J는 슬롯 끝 위치를 비교합니다. 네 계산 간격 대조에서 ${qa.dimensionHolds}개 조합의 치수 판정을 보류했습니다.`,
      `Replay ${clips.length} of ${qa.jobs} single-axis CR90D cable-cover trials at the 4,800 Hz source rate. H compares mountings and J compares slot endpoints. Dimensional review was held for ${qa.dimensionHolds} combinations across four solver rates.`)}</p>}
    <StudyView key={assetKey} en={en} asset={assetKey} duration={clip.duration_s} label={describe(ds,id,clip,en)} checkpoints={checkpoints} readout={time=>{
      if((ds==="p3"||ds==="p4")&&clip.outcome)return <div className={s.filters}>
        <strong>{outcomes[clip.outcome]?.[+en]??clip.outcome}</strong>
        {contactTime!=null&&<span>{t("첫 접촉","First contact")} {contactTime.toFixed(4)} s · {clip.contactPair}</span>}
        {clip.brakeS!=null&&<span>{t("첫 제동","First brake")} {clip.brakeS.toFixed(4)} s</span>}
        {clip.stopS!=null&&<span>{t("정지부에 닿음","Rotation stop engages")} {clip.stopS.toFixed(4)} s</span>}
        {clip.sourceStartS!=null&&<span>{t("원본 기록 시작 시각","Start in original recording")} {clip.sourceStartS.toFixed(3)} s</span>}
        {clip.stopAngleDeg!=null&&<span>{t("설계 정지각","Designed stop angle")} {clip.stopAngleDeg.toFixed(3)}°</span>}
        {clip.inelastic&&<span>{t("독립 강체 대조","Independent rigid comparison")} {outcomes[clip.inelastic==="pad"||clip.inelastic==="chassis"?"contact":clip.inelastic]?.[+en]??clip.inelastic}</span>}
        {clip.maxTipMm!=null&&<span>{t("덮개 최고 높이","Peak cover height")} {clip.maxTipMm.toFixed(2)} mm</span>}
        {clip.dimension==="HOLD"&&<span>{t("치수 판정 보류","Dimensional review held")}</span>}
      </div>;
      if(ds!=="p0"||!clip.events||trace?.id!==id)return null;
      const [travel,force,gap]=trace.rows.map(row=>row[Math.min(row.length-1,Math.round(time*120))]);
      const event=clip.events.filter(([at])=>at<=time).at(-1)?.[1];
      return <div className={s.filters}>
        <strong>{event?(en?event.replaceAll("_"," "):signals[event]??event):t("버튼 접근","Approach")}</strong>
        <span>{t("버튼 변위","Travel")} {travel.toFixed(2)} mm</span>
        <span>{t("누르는 힘","Force")} {force.toFixed(2)} N</span>
        <span>{t("문 열림 폭","Door gap")} {gap.toFixed(1)} mm</span>
      </div>;
    }}/>
    {runs.length>0&&<details className={s.sweep}>
      <summary>{t("원본 교차 시험","Source crossing trials")} · {id} ({runs.length})</summary>
      <p>{t("가상 운반대와 세 가지 상자를 0.55 m/s로 통과시킨 P0 원본입니다. 첫 접촉 시각 또는 최소 간격을 표시합니다. 들소의 운반 시험과 조건이 다릅니다.","P0 reference rig and three box sizes at 0.55 m/s. First contact time or minimum clearance. This setup differs from the Deulso trial.")}</p>
      <table><thead><tr>{[t("짐","Load"),t("출발 지연","Delay"),t("운반대","Rig"),t("가구","Cargo")].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{runs.map(r=><tr key={r.payload+r.delay_s}>
          <td>{en?r.payload:({tall:"높은 짐",wide:"넓은 짐",short:"낮은 짐"} as Record<string,string>)[r.payload]}</td>
          <td>{r.delay_s} s</td><td>{contact(r.first_lower_s,r.lower_mm)}</td><td>{contact(r.first_load_s,r.load_mm)}</td>
        </tr>)}</tbody>
      </table>
    </details>}
  </>;
}
