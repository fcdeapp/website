import {useState} from "react";
import {Plus} from "lucide-react";
import trials from "../../../../public/modular-robot/journey/v125/replay.json";
import {names} from "../_data/siteNames";
import summary from "../_data/v129.json";
import {crossingCount,medianCrossing as median} from "../_data/current";
import c from "./movers.module.css";

const {original,revised}=summary.controllers;
const sites=(Object.keys(trials.cases) as (keyof typeof trials.cases)[])
  .sort((a,b)=>trials.cases[a].width-trials.cases[b].width);

function FieldComparison({en}:{en:boolean}) {
  const t=(ko:string,english:string)=>en?english:ko;
  const [time,setTime]=useState("");
  const [workers,setWorkers]=useState("");
  const [rate,setRate]=useState("");
  const [jobs,setJobs]=useState("");
  const seconds=Number(time),people=Number(workers);
  const measured=Number.isFinite(seconds)&&seconds>0;
  const staffed=Number.isSafeInteger(people)&&people>0;
  const hourly=Number(rate),count=Number(jobs);
  const priced=measured&&staffed&&Number.isFinite(hourly)&&hourly>0&&Number.isSafeInteger(count)&&count>0;
  const daily=priced?hourly*people*seconds*count/3600:0;
  const difference=seconds-median;
  return <>
    <p>{t("침대를 들기 시작해 운반 장치의 맨 뒤가 방문 중심선을 지날 때까지 잰 시간을 입력하세요. 준비와 해체 시간은 제외합니다. 입력값은 이 화면에서만 계산합니다.","Enter the crew’s time from starting the lift until the rear of the assembly crosses the doorway centreline. Record setup and removal separately. Values stay on this page.")}</p>
    <div className={c.inputs}>
      <label>{t("현장 작업 시간 (초)","Crew time (seconds)")}
        <input type="number" min="0" step="any" inputMode="decimal" value={time} onChange={e=>setTime(e.target.value)}/>
      </label>
      <label>{t("투입 인원 (명)","Crew size")}
        <input type="number" min="1" step="1" inputMode="numeric" value={workers} onChange={e=>setWorkers(e.target.value)}/>
      </label>
      <label>{t("1인당 시급 (원)","Hourly rate per person (KRW)")}
        <input type="number" min="1" step="1" inputMode="numeric" value={rate} onChange={e=>setRate(e.target.value)}/>
      </label>
      <label>{t("하루 침대 반출 횟수","Bed exits per day")}
        <input type="number" min="1" step="1" inputMode="numeric" value={jobs} onChange={e=>setJobs(e.target.value)}/>
      </label>
    </div>
    <output className={c.comparison} aria-live="polite">
      <span>{t("현장 기록","Field record")} <b>{measured?seconds+t("초"," s"):"—"}</b></span>
      <span>{t("모의 중앙값","Simulation median")} <b>{median.toFixed(2)}{t("초"," s")}</b></span>
      <span>{t("현장 총 작업량","Crew labour")} <b>{measured&&staffed?(seconds*people/60).toFixed(1)+t("인·분"," person-min"):"—"}</b></span>
      {measured&&<span>{t("현장 시간과 모의 중앙값 차이 ","Crew time vs. median ")}<b>{Math.abs(difference)<.005?t("같음","equal"):
        Math.abs(difference).toFixed(2)+(difference>0?t("초 더 걸림"," s longer"):t("초 덜 걸림"," s shorter"))}</b></span>}
      {priced&&Number.isFinite(daily)&&<span>{t("현재 반출 구간의 하루 인건비 환산액","Current daily labour for this step")} <b>{Math.round(daily).toLocaleString(en?"en-US":"ko-KR")}{t("원"," KRW")}</b></span>}
    </output>
    <p>{t("인건비는 입력한 시급과 인원, 침대 반출 시간, 하루 횟수를 곱해 계산합니다. 실제 매출과 비용 변화를 알려면 장비 비용과 하루에 추가로 맡을 수 있는 작업 건수도 확인해야 합니다.","The estimate multiplies crew size, hourly rate, time per bed and daily bed count. Revenue and cost changes depend on equipment costs and how many additional jobs a crew could take.")}</p>
    <p>{t("실물 로봇으로 작업 시간, 필요 인원, 건당 비용과 파손률을 비교한 결과는 아직 없습니다.","We have no field comparison with a physical robot for time, staffing, cost per job or damage rates.")}</p>
    <p>{t("현장 비교에는 설치와 철수, 사람이 다시 들어 옮긴 횟수도 포함합니다. 작업 전에는 가구 상태를 함께 기록하고, 파손 시 확인 절차와 책임 범위를 협의해야 합니다.","A field comparison should include setup, pack-down and manual interventions. Partners would document the furniture’s condition and agree on damage reporting and responsibility before a trial.")}</p>
  </>;
}

// Native disclosures keep the complete brief in the static export, including
// before hydration. Only the optional comparison needs a running client.
export default function ForMovers({en}:{en:boolean}) {
  const t=(ko:string,english:string)=>en?english:ko;
  const specs=[
    [t("운반 방식","Handling"),t("구동 모듈 4대를 두 쌍으로 연결합니다. 짐에 따라 인양기나 레일, 세움 받침을 사용합니다.","Four drive pods work in pairs with lifters, rails or upright cradles selected for the load.")],
    [t("모듈 한 대","One pod"),t("320 × 278 × 126 mm, 패드 높이 114 mm","320 × 278 × 126 mm, pad height 114 mm")],
    [t("레일","Rails"),t("길이 520 mm 또는 1,000 mm","520 or 1,000 mm long")],
    [t("목표 하중","Target load"),t("4대 합계 200 kg. 실물 정격은 미확정입니다.","200 kg across four pods. The physical load rating is unverified.")],
    [t("구동","Drive"),t("벨트 구동, 모듈당 지름 100 mm, 폭 40 mm의 우레탄 휠 2개","Belt drive with two 100 × 40 mm polyurethane wheels per pod")],
    [t("보조 로봇 H1","H1 helper"),t("차체 520 × 420 mm, 앞판 15 mm 별도","520 × 420 mm chassis plus a 15 mm front plate")],
    [t("배터리","Battery"),t("배터리 용량과 1회 충전 사용 시간은 미정입니다.","Battery capacity and runtime are undetermined.")],
  ];
  return <section className={c.brief} id="for-movers" aria-labelledby="movers-title">
    <div className={c.lead}>
      <h2 id="movers-title">{t("우리 팀의 반출 시간과 비교해 보세요","Compare your crew’s time")}</h2>
      <p>{t("이사업체와 함께 침대를 옮길 때 몇 명이 얼마나 오래 작업하는지, 포장과 배치에 쓸 시간이 늘어나는지 확인하려 합니다.","We’re looking for moving companies to measure time and staffing for bed removal and see whether crews have more time for packing and placement.")}</p>
      <p>{t("현재 설계와 시뮬레이션 단계입니다. 아직 실물을 제작하거나 현장에서 시험하지 않았습니다.","Deulso is in design and simulation. A physical prototype and field trials are pending.")}</p>
      <a href={"mailto:support@fcde.app?subject="+encodeURIComponent(t("들소 현장 테스트 참여 신청","Deulso field trial interest"))+"&body="+encodeURIComponent(t("업체명　\n작업 지역　\n담당자와 회신 방법　\n현장에서 비교하고 싶은 작업　","Company\nService area\nContact and preferred reply method\nTask to compare"))}>{t("현장 테스트 참여 업체 모집","Join the field trial")}</a>
      <p className={c.contact}>{t("메일로 참여 의사를 남겨 주세요. 시험 일정은 미정입니다.","Email us to register interest. Trial dates are pending.")}<br/>support@fcde.app</p>
    </div>
    <div className={c.study}>
      <h3>{t("옷장을 실은 채 승강기 진입","Lift entry with furniture and pods")}</h3>
      <dl className={c.metrics}>
        <div><dt>{t("기존 제어","Original")}</dt><dd>{original.join("/")}</dd></div>
        <div><dt>{t("수정 제어","Revised")}</dt><dd>{revised.join("/")}</dd></div>
      </dl>
      <p>{t("74.81 kg 옷장을 실은 채 승강기 앞 1.8 m에서 출발했습니다. 9개 단지 모델마다 위치와 각도를 121가지로 바꿨습니다. 두 방식 모두 936건은 출발 편차 때문에 첫 10 ms에 멈췄습니다.","With a 74.81 kg wardrobe, each of nine lifts was tested from 121 poses at 1.8 m. Both controllers stopped within 10 ms on 936 starts due to initial misalignment.")}</p>
      <h3>{t("침대 한 대의 침실 반출 · 1.2.5","One bed through a doorway · 1.2.5")}</h3>
      <dl className={c.metrics}>
        <div><dt>{t("문 통과 시간 중앙값","Median crossing time")}</dt><dd>{median.toFixed(2)}<small>{t("초"," s")}</small></dd></div>
        <div><dt>{t("기본형 통과 단지","Sites cleared by the standard rig")}</dt><dd>{crossingCount}<small> / {sites.length}{t("곳","")}</small></dd></div>
      </dl>
      <p>{t("건조한 바닥에서 침대 무게를 68.96 kg으로 가정했습니다. 통과한 단지에서 시험 시작부터 운반 장치의 맨 뒤가 문 중심선을 넘기까지 걸린 시간을 비교했습니다.","The dry-floor model assumes a 68.96 kg bed. The median covers successful trials only, from simulation start until the back of the assembly crossed the doorway centreline.")}</p>
      <details id="crew-comparison">
        <summary>{t("우리 팀의 시간과 인건비 계산","Compare time and labour cost")}<Plus aria-hidden size={18}/></summary>
        <div><FieldComparison en={en}/></div>
      </details>
      <details>
        <summary>{t("설계 사양","Design specifications")}<Plus aria-hidden size={18}/></summary>
        <div>
          <dl className={c.specs}>{specs.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
          <p><a href={"/modular-robot/detail/"+(en?"?lang=en":"")}>{t("부품 견적과 조립 순서 보기","View parts and assembly")}</a></p>
          <p>{t("연구 버전 ","Research revision ")}{summary.version}{t("은 설계와 시뮬레이션 기록을 구분하는 번호입니다."," identifies the design and simulation records.")}</p>
        </div>
      </details>
      <details>
        <summary>{t("서울 9개 단지의 침대 반출 · 1.2.5","Bedroom exits in Seoul · 1.2.5")}<Plus aria-hidden size={18}/></summary>
        <div>
          <p>{t("목동신시가지 7단지의 복도식 구축 사례를 포함해 모델의 문 폭이 좁은 순서로 정리했습니다. 장치 후단이 문 중심선을 120 mm 넘으면 통과로 판정합니다.","The sample includes an older corridor-access apartment in Mokdong 7. Widths come from the models. A pass requires the rear of the assembly to move 120 mm beyond the doorway centreline.")}</p>
          <table>
            <thead><tr><th scope="col">{t("단지","Site")}</th><th scope="col">{t("문 폭","Opening")}</th><th scope="col">{t("후단 통과","Rear crossing")}</th></tr></thead>
            <tbody>{sites.map(key=>{
              const [ko,eng]=names[key];
              const r=trials.cases[key];
              return <tr key={key}><th scope="row">{t(ko,eng)}</th><td>{Math.round(r.width*1000)} mm</td>
                <td>{r.passed&&r.rear!=null?r.rear.toFixed(2)+t("초"," s"):t("정지","Stopped")}</td></tr>;
            })}</tbody>
          </table>
          <p>{t("별도 시험에서 6 mm 문턱은 16건 모두 통과하지 못했습니다. 복도식과 계단식의 회전 공간, 승강기 출입구와 내부 치수는 현장별로 확인할 항목입니다.","All 16 separate trials with a 6 mm threshold failed. Turning space in corridor and stairwell layouts, lift openings and cabin dimensions still need site checks.")}</p>
          <p>{t("가구·가전 100종의 경로 검사, 트럭 5종의 진입 시험과 사다리차 2종의 배치 시험은 각각 진행했습니다. 이사 전 과정을 연속으로 검증한 사례는 없습니다.","The 100-item clearance study, five moving truck models and two ladder truck models were tested separately. No complete move has been validated.")}</p>
        </div>
      </details>
    </div>
  </section>;
}
