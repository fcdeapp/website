import {useState} from "react";
import {ArrowUpRight,ChevronDown,Download} from "lucide-react";
import matrix from "../../../../public/modular-robot/field/validation/matrix.json";
import crossing from "../../../../public/modular-robot/field/validation/crossing.json";
import obstacles from "../../../../public/modular-robot/field/validation/obstacles.json";
import {names} from "../_data/siteNames";
import {initial} from "./setup";
import {clock,folder,phaseLabel,sites,type Plan,type Translate} from "./contract";
import s from "./studio.module.css";

// Only whitelisted environmental inputs are accepted. A link cannot start
// a run, import measured poses or grant the simulation server any authority.
export function fixture(code:string|null):Plan|null{
  if(code==="obstacles"||code==="crossing"){
    const {from,to,seed,start,end,schedule}=code==="obstacles"?obstacles.config:crossing.config;
    return {...initial,from,to,seed,start,end,populate:false,schedule,repeat:true};
  }
  const row=matrix.rows.find(r=>String(r.seed)===code);
  return row?{...initial,from:row.from,to:row.to,seed:row.seed}:null;
}

type Props={t:Translate;en:boolean;from:string;locked:boolean;load:(code:string)=>void};
export function Trials({t,en,from,locked,load}:Props){
  const [choice,select]=useState("");
  const rows=matrix.rows.filter(row=>row.from===(choice||from));
  const n=matrix.rows.length,done=matrix.rows.filter(r=>r.status==="done").length;
  const stairs=matrix.rows.filter(r=>r.status==="step").length;
  const outcome=(v:string)=>v==="done"?t("배치 완료","Delivered"):v==="step"?t("계단 감지","Steps"):
    v==="uncertain"?t("탐색 한도","Search limit"):v==="blocked"?t("경로 막힘","Blocked"):v;
  const url=(code:string)=>"/modular-robot/app/?case="+code+(en?"&lang=en":"");
  const open=(code:string,text:string)=>locked?<a href={url(code)} target="_blank" rel="noreferrer" className={s.text}>{t("새 창","Open")}<ArrowUpRight size={14}/></a>:
    <button className={s.text} data-example={code} onClick={()=>load(code)}>{text}</button>;
  return <details data-trials>
    <summary>{t("직접 다시 해 보는 시험 · 단지 조합 "+n+"건과 장애물 대응","Repeat a test · "+n+" site pairs and obstacle response")}<ChevronDown size={17}/></summary>
    <div className={s.experiments}>
      <div>
        <h3>{t("운반 중 장애물이 생기면","When the route changes")}</h3>
        <p>{t("압구정 현대에서 방배그랑자이로 TV를 옮깁니다. 카메라가 끊겼다가 복원되고, 출발 단지와 연결로, 도착 세대에 상자가 놓였다가 사라집니다. 저장된 8번의 환경 변화에 직접 개입해 보세요.",
          "Move a TV from Apgujeong to Bangbae. The camera drops out and recovers. Boxes appear and disappear in the pickup area, truck lane and destination. You can intervene between the eight edits.")}</p>
        {open("obstacles",t("장애물 시험 불러오기","Load obstacle test"))}
        <h3>{t("보행자가 가로지르면","When someone crosses")}</h3>
        <p>{t("시작 92초 뒤 출발 단지에서 가상 보행자가 0.8 m/s로 20초간 왕복합니다. 센서 지도에서 감속과 경로 변경을 확인해 보세요. 이 속도는 시험용 설정입니다.",
          "At 92 s, a simulated pedestrian crosses the pickup area at 0.8 m/s for 20 s. Watch braking and replanning on the sensor map. This is a synthetic test speed.")}</p>
        {open("crossing",t("보행자 시험 불러오기","Load crossing test"))}
        <h3>{t("단지 조합별 결과","Site pair results")}</h3>
        <p>{t("9개 단지에서 서로 다른 두 단지를 골라 43형 TV로 방향별 한 번씩 실행했습니다. "+done+"건은 배치 완료, "+stairs+"건은 계단 감지, 나머지 "+(n-done-stairs)+"건은 경로 탐색 중 멈췄습니다.",
          "One 43-inch TV trial per ordered pair of nine sites. "+done+" completed, "+stairs+" stopped on steps and "+(n-done-stairs)+" stopped while planning.")}</p>
        <p>{t("계단 감지·탐색 한도 등으로 10.1초 연속 이동을 보류하거나 500초가 지나면 이 비교를 종료했습니다. 시간은 정지한 경우에도 시험 종료까지 표시합니다. 실제 현장의 성공률을 뜻하지 않습니다.",
          "The comparison ended after 10.1 s of consecutive route holds or at 500 s. Times include interrupted runs up to cutoff. These are technical checks, not field success rates.")}</p>
        <a className={s.text} download href={folder+"validation/matrix.csv"}><Download size={15}/>{t("결과 전체 CSV","All results · CSV")}</a>
      </div>
      <div>
        <label className={s.line}>{t("출발 단지","Pickup")}
          <select value={choice||from} data-origin onChange={e=>select(e.target.value)}>
            {Object.keys(sites).map(k=><option value={k} key={k}>{names[k][+en]}</option>)}
          </select>
        </label>
        <table>
          <thead><tr><th>{t("도착 단지","Drop-off")}</th><th>{t("관측 결과","Outcome")}</th><th>{t("시간","Time")}</th><th>{t("조건","Setup")}</th></tr></thead>
          <tbody>{rows.map(r=><tr key={r.seed}>
            <th scope="row">{names[r.to][2+Number(en)]}<small>{t("시드 ","Seed ")}{r.seed}</small></th>
            <td data-ok={r.status==="done"}>{outcome(r.status)}<small>{phaseLabel(r.phase,t)}</small></td>
            <td>{clock(r.elapsed_s)}</td><td>{open(String(r.seed),t("불러오기","Load"))}</td>
          </tr>)}</tbody>
        </table>
        <p>{t("같은 조건에서 시작해 관측과 이동을 다시 계산합니다. 직접 실행할 때는 정지한 원인을 해소하고 계속할 수 있습니다.",
          "Each run recomputes observations and motion. Interactive runs let you resolve a blockage and continue.")}</p>
      </div>
    </div>
  </details>;
}
