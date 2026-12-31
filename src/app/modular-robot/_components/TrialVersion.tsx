import {ChevronDown} from "lucide-react";
import s from "./TrialVersion.module.css";

// The keys are public fragments. Keep the original links to individual experiments valid.
const versions={
  v1233: ["1.2.33","A–D 운반과 안전","A–D transport and safety"],
  "v1233-a": ["1.2.33-a","운반 경로와 인계","Transport and handover"],
  "v1233-b": ["1.2.33-b","결속과 상하차","Restraints and loading"],
  "v1233-c": ["1.2.33-c","조향 오류와 받침","Steering and support"],
  "v1233-d": ["1.2.33-d","전장과 제동","Electronics and braking"],
  v1232: ["1.2.32-a","72방향 운반과 앱 제어","72 routes and app control"],
  "v1232-b": ["1.2.32-b","보행자와 상하차","Pedestrians and loading"],
  "v1232-c": ["1.2.32-c","운반과 제동","Transport and stopping"],
  "v1232-d": ["1.2.32-d","전원과 승강판 제어","Power and gate control"],
  v1231: ["1.2.31","구동 기판과 외피","Drive boards and enclosure"],
  v1230: ["1.2.30","파워게이트 이사","Power-gate moves"],
  v1225: ["1.2.25","자율 운반","Autonomous moves"],
  v1224: ["1.2.24","카메라와 LiDAR","Cameras and LiDAR"],
  v1223: ["1.2.23","아홉 단지 운반","Nine-site transport"],
  v1222: ["1.2.22","세탁기 운반","Washer transport"],
  v1220: ["1.2.20","하차와 단지별 도착","Unloading and arrival"],
  v1219: ["1.2.19","승강기별 운반 방식","Carrier selection"],
  "free-1218": ["1.2.18","승강기 자율 탑승","Unassisted lift entry"],
  "cabin-1217": ["1.2.17","크래들 탑승과 하차","Cradle boarding"],
  "crossing-1216": ["1.2.16","체결과 승강기 통과","Lift crossing"],
  "fastening-1215": ["1.2.15","웨빙과 고정핀","Webbing and pins"],
  "mission-1214a": ["1.2.14-a","침대 결속과 운반","Bed rigging"],
  v1213a: ["1.2.13-a","침대 기립과 운반","Upright transport"],
  v1212a: ["1.2.12-a","인양 전 결속","Pre-lift rigging"],
  motion: ["1.2.11","동반 탑승과 상하차","Co-boarding"],
  v1210: ["1.2.10","동적 장애물","Moving obstacles"],
  v129: ["1.2.9","승강기 진입과 탐색","Lift entry and search"],
  v128: ["1.2.8","옷장 운반과 후진","Wardrobe and reverse"],
  v127: ["1.2.7","승강기 진입 비교","Lift comparisons"],
  v126: ["1.2.6","구간별 시험","Route segments"],
  "bed-trials-125": ["1.2.5","침실 반출","Bedroom exit"],
} as const;
export type TrialKey=keyof typeof versions;
export const latestTrial:TrialKey="v1233";
const all=Object.keys(versions) as TrialKey[];
const simulation=all.slice(0,all.indexOf("v1222")+1);

export function trialFromLink(hash:string,tab:string|null):TrialKey|undefined {
  if(hash==="latest"||hash==="v1232"){
    if(tab==="walk"||tab==="gate")return "v1232-b";
    return hash==="v1232"||tab==="app"?"v1232":latestTrial;
  }
  if(hash==="v1225-trace"||hash==="v1225-desk")return "v1225";
  return all.find(key=>key===hash);
}

export default function TrialVersion({en,value,onChange,archive=false}:{
  en:boolean;value:TrialKey;onChange:(next:TrialKey)=>void;archive?:boolean;
}){
  const choices=archive?simulation:all;
  return <label className={s.version}>
    <span>{en?"Trial version":"시험 버전"}</span>
    <select value={value} data-trial-picker={archive?"archive":"results"}
      onChange={e=>onChange(e.currentTarget.value as TrialKey)}>
      {choices.map(key=>{
        const [version,ko,english]=versions[key];
        return <option key={key} value={key}>v{version}　{en?english:ko}</option>;
      })}
    </select>
    <ChevronDown size={17} strokeWidth={1.6} aria-hidden/>
  </label>;
}
