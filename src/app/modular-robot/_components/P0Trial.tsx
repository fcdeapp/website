"use client";

import {useEffect,useState} from "react";
import StudyView from "./StudyView";
import s from "./live.module.css";

type Clip={category:string;name_ko:string;person?:string;duration_s:number;samples:number;events?:[number,string][]};
type Crossing={actor:string;payload:string;delay_s:number;lower_mm:number;load_mm:number;first_lower_s:number|null;first_load_s:number|null};
type Bundle={clips:Record<string,Clip>;crossings:Crossing[]};
const groups:Record<string,string[]>={
  human:["사람","People"],dog:["반려견","Dogs"],wheels:["자전거와 대차","Bicycles and carts"],
  doors:["출입문","Doors"],objects:["생활 물체","Objects"],interaction:["버튼과 승강기 문","Lift interactions"],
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
const base="/modular-robot/journey/p0/";
function describe(id:string,clip:Clip,en:boolean){
  const who=clip.person?(en?clip.person:actors[clip.person])+" · ":"";
  return id+" · "+who+(en?motions[id[0]]?.[Number(id.slice(1,3))-1]??"Lift button and door":clip.name_ko);
}
export default function P0Trial({en}:{en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const [bundle,set]=useState<Bundle>(),[id,choose]=useState("H01");
  const [trace,update]=useState<{id:string;rows:number[][]}>(),[error,fail]=useState(false),[attempt,retry]=useState(0);
  const clip=bundle?.clips[id];
  useEffect(()=>{
    const ctrl=new AbortController();
    const file=!bundle?"index":clip?.events?id:null;
    if(!file)return;
    fetch(base+file+".json",{signal:ctrl.signal}).then(r=>{
      if(!r.ok)throw Error("P0");
      return r.json();
    }).then(data=>{
      if(!ctrl.signal.aborted){
        if(file==="index")set(data);
        else update({id,rows:data});
      }
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[bundle,clip,id,attempt]);
  if(error)return <button onClick={()=>{fail(false);retry(n=>n+1)}}>{t("다시 불러오기","Retry")}</button>;
  if(!clip||!bundle)return <p role="status">{t("P0 동작 목록을 불러오는 중","Loading P0 motions")}</p>;
  const clips=Object.entries(bundle.clips);
  const runs=bundle.crossings.filter(r=>r.actor===id);
  const contact=(seconds:number|null,mm:number)=>seconds===null?mm.toFixed(1)+" mm":seconds.toFixed(2)+t("초 접촉"," s contact");
  return <>
    <div className={s.filters}>
      <select aria-label={t("장애물 분류","Obstacle group")} value={clip.category} onChange={e=>choose(clips.find(([,v])=>v.category===e.target.value)![0])}>
        {Object.entries(groups).map(([key,name])=><option key={key} value={key}>{name[+en]} ({clips.filter(([,v])=>v.category===key).length})</option>)}
      </select>
      <select aria-label={t("P0 동작","P0 motion")} value={id} onChange={e=>choose(e.target.value)}>
        {clips.filter(([,v])=>v.category===clip.category).map(([k,v])=><option key={k} value={k}>{describe(k,v,en)}</option>)}
      </select>
      <span>{clip.samples} {t("프레임","frames")} · {clip.duration_s.toFixed(2)} s</span>
    </div>
    <StudyView key={id} en={en} asset={"p0/"+id} duration={clip.duration_s} label={describe(id,clip,en)} readout={time=>{
      if(!clip.events||trace?.id!==id)return null;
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
