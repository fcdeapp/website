"use client";

import {useEffect,useState} from "react";
import StudyView from "./StudyView";
import s from "./live.module.css";

type DatasetId="p0"|"p1"|"p2";
type Clip={category:string;name_ko:string;person?:string;actor?:string;duration_s:number;samples:number;events?:[number,string][]};
type Crossing={actor:string;payload:string;delay_s:number;lower_mm:number;load_mm:number;first_lower_s:number|null;first_load_s:number|null};
type Bundle={version?:string;qa?:Record<string,number|string|boolean>;clips:Record<string,Clip>;crossings?:Crossing[]};

const datasetLabels:Record<DatasetId,[string,string]>={
  p0:["P0 v0.4.0 · 기본 장애물 99동작 (CAD 12종·2,203솔리드)","P0 v0.4.0 · 99 base motions (12 CAD assemblies, 2,203 solids)"],
  p1:["P1 v0.4.0 · 이동·운반 접촉 100동작 (21모델)","P1 v0.4.0 · 100 transit contacts (21 models)"],
  p2:["P2 v0.2.0 · 생활환경 행동 140동작 (41모델)","P2 v0.2.0 · 140 living-env behaviors (41 models)"],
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
const defaults:Record<DatasetId,string>={p0:"H01",p1:"A11",p2:"R01"};

function describe(ds:DatasetId,id:string,clip:Clip,en:boolean){
  if(ds==="p0"){
    const who=clip.person?(en?clip.person:actors[clip.person])+" · ":"";
    return id+" · "+who+(en?motions[id[0]]?.[Number(id.slice(1,3))-1]??"Lift button and door":clip.name_ko);
  }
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
      const url=ds==="p0"?"/modular-robot/journey/p0/index.json":`/modular-robot/journey/obstacles/${ds}/index.json`;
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
  const groups=groupsByDataset[ds];
  const runs=ds==="p0"?(bundle.crossings??[]).filter(r=>r.actor===id):[];
  const contact=(seconds:number|null,mm:number)=>seconds===null?mm.toFixed(1)+" mm":seconds.toFixed(2)+t("초 접촉"," s contact");
  const assetKey=ds==="p0"?`p0/${id}`:`obstacles/${ds}/${id}`;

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
        v{bundle.version??(ds==="p0"?"0.4.0":ds==="p1"?"0.4.0":"0.2.0")} · {clip.samples} {t("프레임","frames")} · {clip.duration_s.toFixed(2)} s
        {ds!=="p0"&&bundle.qa&&` · ${t("정적 간섭","Static overlap")} ${bundle.qa.staticOverlaps??0}`}
      </span>
    </div>
    <StudyView key={assetKey} en={en} asset={assetKey} duration={clip.duration_s} label={describe(ds,id,clip,en)} readout={time=>{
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
