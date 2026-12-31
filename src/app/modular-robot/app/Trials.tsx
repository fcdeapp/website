import {useState} from "react";
import {ArrowUpRight,ChevronDown,Download} from "lucide-react";
import loadsCheck from "../../../../public/modular-robot/field/validation/loads.json";
import heavyCheck from "../../../../public/modular-robot/field/validation/heavy.json";
import matrix from "../../../../public/modular-robot/field/validation/matrix.json";
import crossing from "../../../../public/modular-robot/field/validation/crossing.json";
import obstacles from "../../../../public/modular-robot/field/validation/obstacles.json";
import {names} from "../_data/siteNames";
import {initial} from "./setup";
import {clock,folder,label,loads,phaseLabel,sites,type Plan,type Translate} from "./contract";
import s from "./studio.module.css";

const cargoChecks=[...loadsCheck.rows,...heavyCheck.rows];
const reference=(row:{seed:number;load:string})=>row.seed+"-"+row.load;
// Only whitelisted environmental inputs are accepted. A link cannot start
// a run, import measured poses or grant the simulation server any authority.
export function fixture(code:string|null):Plan|null{
  if(code==="obstacles"||code==="crossing"){
    const {from,to,seed,start,end,schedule}=code==="obstacles"?obstacles.config:crossing.config;
    return {...initial,from,to,seed,start,end,populate:false,schedule,repeat:true};
  }
  const row=matrix.rows.find(r=>String(r.seed)===code)??cargoChecks.find(r=>reference(r)===code);
  const load=loads.find(q=>q.id===row?.load);
  return row&&load?{...initial,from:row.from,to:row.to,seed:row.seed,load}:null;
}

type Props={t:Translate;en:boolean;from:string;locked:boolean;load:(code:string)=>void};
export function Trials({t,en,from,locked,load}:Props){
  const [choice,select]=useState("");
  const [item,pick]=useState("57");
  const series=cargoChecks.filter(row=>row.load===item);
  const counts=loadsCheck.outcomes;
  const rows=matrix.rows.filter(row=>row.from===(choice||from));
  const n=matrix.rows.length,done=matrix.rows.filter(r=>r.status==="done").length;
  const stairs=matrix.rows.filter(r=>r.status==="step").length;
  const outcome=(v:string)=>v==="done"?t("배치 완료","Delivered"):v==="step"?t("계단 감지","Steps"):
    v==="uncertain"?t("탐색 한도","Search limit"):v==="blocked"?t("경로 막힘","Blocked"):v==="fit"?t("승강기 규격","Lift fit"):v;
  const url=(code:string)=>"/modular-robot/app/?case="+code+(en?"&lang=en":"");
  const open=(code:string,text:string)=>locked?<a href={url(code)} target="_blank" rel="noreferrer" className={s.text}>{t("새 창","Open")}<ArrowUpRight size={14}/></a>:
    <button className={s.text} data-example={code} onClick={()=>load(code)}>{text}</button>;
  return <><details data-trials>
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
  </details>
  <details data-load-checks>
    <summary>{t("가구별 운반 결과와 승강기 통과 조건","Furniture trials and lift clearances")}<ChevronDown size={17}/></summary>
    <div className={s.experiments}>
      <div>
        <h3>{t("같은 가구를 다른 단지에서 옮기면","The same load in different buildings")}</h3>
        <p>{t("3도어 옷장은 압구정에서 승강기 탑승을 보류했고, 방배에서 원베일리로 옮길 때는 배치를 마쳤습니다. 옷장이나 세탁기를 고르면 다른 여섯 경로의 시험도 비교할 수 있습니다.",
          "The wardrobe stopped at the Apgujeong lift and reached its room from Bangbae to One Bailey. Select the wardrobe or washer to see six additional routes.")}</p>
        <div className={s.loadChoices}>{["57","38"].map(id=><button key={id} className={s.text} aria-pressed={id===item} onClick={()=>pick(id)}>
          {label(loads.find(c=>c.id===id)!,en)}</button>)}</div>
        <h3>{t("압구정에서 방배까지","Apgujeong to Bangbae")}</h3>
        <p>{t("시드 1773에서 적재 구성별로 한 번씩 시험했습니다. 103건 중 배치 완료 "+counts.done+"건, 승강기 규격 "+counts.fit+"건, 경로 막힘 "+counts.blocked+"건, 탐색 한도 "+counts.uncertain+"건입니다.",
          "With seed 1773 and one trial per load, "+counts.done+" of 103 delivered. "+counts.fit+" stopped at the lift, "+counts.blocked+" found a blockage and "+counts.uncertain+" reached the search budget.")}</p>
        <p>{t("짐의 크기에 따라 생성되는 가구 배치가 달라질 수 있습니다. 43형 TV는 위 단지 비교와 같은 조건입니다. 옷장·세탁기 추가 12건은 별도로 집계했습니다.",
          "Furnishing can vary with cargo size. The TV repeats the corresponding site check. The 12 extra wardrobe and washer trials are separate.")}</p>
        <div className={s.loadChoices}>
          <a className={s.text} download href={folder+"validation/loads.csv"}><Download size={14}/>{t("적재 구성 103건","103 load checks")}</a>
          <a className={s.text} download href={folder+"validation/heavy.csv"}><Download size={14}/>{t("추가 12건","12 extra checks")}</a>
        </div>
      </div>
      <div>
        <label className={s.line}>{t("옮길 짐","Cargo")}
          <select value={item} data-load-check onChange={e=>pick(e.target.value)}>
            {loads.map(c=><option value={c.id} key={c.id}>{label(c,en)} · {c.id}</option>)}
          </select>
        </label>
        <table>
          <thead><tr><th>{t("출발 → 도착","From → to")}</th><th>{t("관측 결과","Outcome")}</th><th>{t("시간","Time")}</th><th>{t("조건","Setup")}</th></tr></thead>
          <tbody>{series.map(r=><tr key={reference(r)}>
            <th scope="row">{names[r.from][2+Number(en)]} → {names[r.to][2+Number(en)]}<small>{t("시드 ","Seed ")}{r.seed}</small></th>
            <td data-ok={r.status==="done"}>{outcome(r.status)}<small>{phaseLabel(r.phase,t)}</small></td>
            <td>{clock(r.elapsed_s)}</td><td>{open(reference(r),t("불러오기","Load"))}</td>
          </tr>)}</tbody>
        </table>
        <p>{t("단독 시뮬레이션 기록입니다. 경로를 10.1초 연속 보류하거나 500초가 지나면 비교를 종료했습니다. 탐색 한도에 걸린 사례는 통과 가능 여부가 미확정입니다.",
          "Standalone tests stopped after 10.1 s of consecutive route holds or at 500 s. A search limit leaves feasibility open.")}</p>
      </div>
    </div>
  </details></>;
}
