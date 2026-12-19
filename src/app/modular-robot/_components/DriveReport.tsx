"use client";

import {useState} from "react";
import TrialAdvice from "./TrialAdvice";
import s from "./drive.module.css";

type Stats={key:string;start:number;peak:number;peakTime:number;rms:number|null;angle:number;wait:number;issues:string[]};
type Incident={id:string;category?:string;nameKo?:string;nameEn?:string;zone?:string;station?:number;angleDeg?:number;start:number;hold:number;clear:number;resume:number;end:number;lower:number;load:number};
type Reading={time:number;error:number|null;angle:number|null;key:string;waiting:boolean;event?:Incident};
export type Drive={rows:Stats[];total:Stats;events:Incident[];duration:number;sample:(t:number)=>Reading};

const names:Record<string,string[]>={
  pickup:["침실 반출","Bedroom exit"],window:["창호와 사다리차","Window and ladder"],
  load:["트럭 적재","Loading"],departure:["단지 출차","Departure"],road:["서울 도로","Road"],
  approach:["단지 진입","Vehicle entry"],unload:["트럭 하차","Unloading"],lobby:["공동현관과 홀","Entrance and hall"],
  lift:["승강기","Lift"],hall:["층 복도","Corridor"],placement:["침실 반입","Placement"],
  H01:["보행자 횡단 (H01)","Pedestrian crossing (H01)"],
  H03:["보행자 정지·재출발 (H03)","Pedestrian pause & resume (H03)"],
  H09:["보행자 비켜서 양보 (H09)","Pedestrian oblique yield (H09)"],
  H11:["아동 보행자 우회 (H11)","Child sidestep pass (H11)"],
  H12:["노인 보행자 서행 (H12)","Senior careful walk (H12)"],
  H14:["보행자 유턴 복귀 (H14)","Pedestrian U-turn (H14)"],
  D01:["반려견 직진 (D01)","Dog straight walk (D01)"],
  D02:["반려견 횡단 (D02)","Dog crossing (D02)"],
  D04:["반려견 코너 선회 (D04)","Dog corner turn (D04)"],
  W01:["단지 자전거 (W01)","Complex bicycle (W01)"],
  W06:["평판 대차 (W06)","Flatbed hand-cart (W06)"],
};
const reasons:Record<string,string[]>={
  pickup:["원본 반출 중단","Exit interrupted"],placement:["반입 경로 막힘","Entry blocked"],
  alignment:["창 정렬 미달","Window misaligned"],reach:["창 높이 미달","Window out of reach"],missing:["정렬 자료 없음","No alignment record"],
  cargo:["후문 간섭","Rear door conflict"],step:["단차 미해결","Level change"],
  closed:["현관 폐쇄","Entry closed"],height:["높이 제한 초과","Height conflict"],
  gate:["대문 외부 인계","External handoff"],settle:["정차 오차","Stop error"],contact:["장애물 접촉","Obstacle contact"],
};
const mm=(v:number|null)=>v==null?"—":v.toFixed(1)+" mm";
const deg=(v:number|null)=>v==null?"—":v.toFixed(2)+"°";
const when=(v:number)=>Math.floor(v/60)+":"+String(Math.floor(v%60)).padStart(2,"0");
export function driveStatus(drive:Drive,en:boolean){
  const n=drive.rows.filter(r=>r.issues.length).length;
  return n?(en?n+" stages need review":n+"개 구간 별도 인계·검토"):
    (en?"No known interruption · unverified":"기록상 중단 없음 · 실증 전");
}

export default function DriveReport({en,drive,clock,jump,pause,gaps,alignment,ladder,plain=false,displayTime=time=>time}:{en:boolean;plain?:boolean;drive:Drive;clock:number;jump:(t:number,play:boolean)=>void;pause:()=>void;gaps:number[];alignment:number|null;ladder:string;displayTime?:(time:number)=>number}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [limit,edit]=useState("");
  const [ask,toggle]=useState(false);
  const {rows,total,events}=drive;
  const now=drive.sample(clock);
  const name=(id:string)=>names[id]?.[+en]??id;
  const scene=now.waiting&&now.event&&clock<now.event.clear?now.event.id==="H01"?"PERSON":"UNKNOWN_OBJECT":"CLEAR";
  const tolerance=Number(limit)>0?Number(limit):Infinity;
  const above=rows.filter(r=>r.peak>tolerance);
  const issues=rows.filter(r=>r.issues.length);
  return <section className={plain ? `${s.report} ${s.plain}` : s.report} aria-label={t("전 과정 자율주행 모의시험","End-to-end driving simulation")}>
    <div className={s.head}>
      <strong>{t("자율주행 모의시험","Driving simulation")}</strong>
      <span>{name(now.key)} · {t("위치 오차","Position error")} {mm(now.error)} · {t("각도차","Angle error")} {deg(now.key==="road"?null:now.angle)}</span>
      <span>{t("추종 RMS","Tracking RMS")} {mm(total.rms)}</span>
      <button onClick={()=>jump(total.peakTime,false)}>{t("최대 추종 오차","Peak tracking error")} {mm(total.peak)} · {when(displayTime(total.peakTime))}</button>
    </div>
    <div className={s.head} data-role="issues">
      <span data-issue={!!issues.length}>{driveStatus(drive,en)}</span>
      {issues.map(r=><button key={r.key} onClick={()=>jump(r.start,false)}>{name(r.key)} · {r.issues.map(k=>reasons[k][+en]).join(", ")}</button>)}
      {events.map((e,idx)=><button key={`${e.id}-${idx}`} aria-pressed={now.event===e} onClick={()=>jump(e.start,true)}>
        {name(e.id)} · {(e.resume-e.hold).toFixed(2)} s
      </button>)}
    </div>
    <details>
      <summary>{t("구간별 오차와 정지 기록","Stage errors and stops")} ({rows.length})</summary>
      <label className={s.limit}>{t("허용 위치 오차","Position tolerance")}
        <input type="number" min="0" step="any" inputMode="decimal" placeholder={t("직접 입력","Set limit")} value={limit} onChange={e=>edit(e.target.value)}/> mm
        {Number.isFinite(tolerance)&&<span>{t("당시 추종 기준 초과 · 진단","Above original tracking threshold · diagnostic")} {above.length}/{rows.filter(r=>r.rms!==null).length}</span>}
      </label>
      <table>
        <thead><tr><th>{t("구간","Stage")}</th><th>RMS</th><th>{t("최대 위치 오차","Peak position")}</th><th>{t("최대 각도차","Peak angle")}</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.key} aria-current={r.key===now.key?"step":undefined}>
          <th><button onClick={()=>jump(r.start,false)}>{name(r.key)}</button>
            {r.issues.map(k=><small key={k}>{reasons[k][+en]}</small>)}</th>
          <td>{mm(r.rms)}</td>
          <td>{r.rms===null?"—":<button onClick={()=>jump(r.peakTime,false)}>{mm(r.peak)}{r.peak>tolerance&&<small>{t("초과","Over")}</small>}</button>}</td>
          <td>{deg(r.rms===null||r.key==="road"?null:r.angle)}</td>
        </tr>)}</tbody>
      </table>
      <p>{t("출발지 창 정렬 시험","Pickup window alignment")} · {ladder==="06"?"HR250N-P25P0":"PE-450"} · {alignment===null?t("기록 없음","No data"):alignment<0?t("창 높이 미달","Out of reach"):
        t("최소 수평 오차 ","Minimum horizontal gap ")+mm(alignment)+t(" / 기준 20 mm"," / target 20 mm")}. {ladder==="06"?t("침대 폭이 적재판을 넘습니다.","The bed is wider than the deck."):t("침대가 힌지에 걸립니다.","The bed interferes with the hinge.")} {t("본편은 가상 받침판으로 연결합니다. 정렬 오차는 주행 추종 오차와 별개입니다.","The animation assumes a virtual platform. Alignment is separate from tracking error.")}</p>
      <p>{t("구간 이름을 누르면 시작점, 최대 위치 오차를 누르면 해당 시점에서 멈춥니다. 수치는 전체 경로를 미리 계산한 결과입니다.","Select a stage or a peak to pause there. The table covers the entire precomputed route.")}</p>
      {events.map((e,idx)=><div className={s.event} key={`${e.id}-row-${idx}`}>
        <button onClick={()=>jump((e.hold+e.clear)/2,false)}>P0 {e.id} · {name(e.id)}</button>
        <span>{when(displayTime(e.hold))} {t("정지","Stop")} · {when(displayTime(e.resume))} {t("재개","Resume")}</span>
        <span>{t("정차 위치 최소 간격","Minimum gap at stop")} · {t("운반대","Rig")} {mm(1000*e.lower)} · {t("침대","Bed")} {mm(1000*e.load)}</span>
      </div>)}
      <details><summary>{t("측정 방법과 한계","Method and limits")}</summary>
      <p>{t("1.2.5 침대 경로에서 가구 중심과 자세를 비교합니다. 단지 출입은 차량 기준점, 도로는 경로를 따라간 거리의 차이입니다. 도로에서는 회전을 계산하지 않습니다. RMS는 모의 주행 시간으로 가중하며 정지 화면과 경로가 끊긴 인계 동작은 제외합니다.","Compares bed centre and orientation along the 1.2.5 route, vehicle reference point at gates and longitudinal distance on roads. No road rotation model. RMS uses model time and excludes static scenes and discontinuous handoffs.")}</p>
      <p>{t("웹 제어 모형은 속도 지령에 0.12초의 응답 지연과 위치 보정 계수 1.8/s를 적용합니다. 운반 0.45, 수직 이송 1, 단지 차량 3.2, 도로 11.1 m/s를 상한으로 두고 재생 시간을 압축했습니다. 입력한 허용치는 비교용입니다.","The web model uses 0.12 s first-order lag and 1.8/s position feedback with caps of 0.45, 1, 3.2 and 11.1 m/s for carrying, lifting, gate and road travel. Playback is compressed. Your tolerance is for comparison only.")}</p>
      <p>{t("P0 동작은 층 복도에 배치했습니다. 부위별 경계가 예상 통과 영역 350 mm 안으로 들어오기 전에 정차하고, 벗어난 뒤 0.6초를 기다립니다. 이 모델은 옆으로 미끄러지는 오차, 모든 벽체와의 충돌, 실차 주행을 검증하지 않습니다.","P0 crossings are on the upper landing. Stops are planned before link bounds enter the 350 mm buffer. Clearance must persist for 0.6 s. Lateral slip, full building collision checks and real vehicle operation are unverified.")}</p>
      <p>{t("단지와 도로 사이 미확인 연결 거리","Unverified links to the road")} · {gaps.map(v=>v.toFixed(1)+" m").join(" / ")}</p>
      </details>
    </details>
    <details onToggle={e=>toggle(e.currentTarget.open)}>
      <summary>{t("복도 장애물 AI API 요청","Corridor AI API requests")}</summary>
      {ask&&<>
        <p>{t("장애물을 선택하면 횡단 중 일시정지합니다. 현장 영상 없이 CARRY 상황 코드만 전송합니다. 응답은 참고용이며 정지와 재개는 웹에서 계산합니다.","Select a crossing to pause. Only a CARRY scene code is sent, with no video. Responses are advisory. The browser computes the stop and restart.")}</p>
        <div className={s.head}>{events.map((e,idx)=><button key={`${e.id}-ask-${idx}`} onClick={()=>jump((e.hold+e.clear)/2,false)}>{name(e.id)} · {t("정지 장면","Stopped")}</button>)}</div>
        <TrialAdvice epoch={events.findIndex(e=>e===now.event)} en={en} scene={scene} pause={pause} active={now.key==="hall"}/>
      </>}
    </details>
  </section>;
}
