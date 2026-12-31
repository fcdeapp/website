"use client";

import {useEffect,useState,type ReactNode} from "react";
import {ArrowUpRight,Download} from "lucide-react";
import css from "./study1233.module.css";
import orders from "../_data/orders1233.json";
import data from "../_data/trials1233.json";
import Route1233,{folder,loads,phase,route} from "./Route1233";

const local=(en:boolean)=>(ko:string,eng:string)=>en?eng:ko;
const keys=["a","b","c","d"] as const;
export type Edition=typeof keys[number];
type Props={en:boolean};

function Table({headers,rows,caption}:{headers:string[];rows:ReactNode[][];caption:string}){
  return <div className={css.table} tabIndex={0} role="region" aria-label={caption}>
    <table><caption>{caption}</caption>
      <thead><tr>{headers.map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(([label,...cells],i)=><tr key={i}><th scope="row">{label}</th>{cells.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}
function FileLink({file,children}:{file:string;children:ReactNode}){
  return <a download href={folder+file+".csv"}><Download size={15} aria-hidden/>{children} · CSV</a>;
}

function Transport({en}:Props){
  const t=local(en);
  return <>
    <h4>{t("62건 중 61건을 도착 세대에 인계했습니다","61 of 62 loads reached handover")}</h4>
    <p>{t("기존 주문 9건 중 8건과 추가 조합 53건 전부가 인계 조건을 충족했습니다. 원베일리에서 한남더힐로 가던 12번 TV는 142.3초에 다음 탐색 지점을 찾지 못해 멈췄습니다.",
    "Eight of nine assigned orders and all 53 additional combinations met the handover criteria. The TV on order 12 stopped at 142.3 s in One Bailey when the planner found no reachable exploration target.")}</p>
    <Route1233 en={en}/>
    <div className={css.split}>
      <div>
        <h5>{t("936개 조합에서 62건을 고른 과정","From 936 combinations to 62 runs")}</h5>
        <p>{t("9개 단지의 72방향에 운반 상태 13종을 적용했습니다. 외부 계단 390건, 출입 동선 미확인 286건, 치수·통행 제한 154건, 추가 여유 부족 44건을 차례로 제외했습니다.",
        "We screened 13 load configurations over 72 directions at nine sites. Steps excluded 390, unverified access 286, dimensional or route constraints 154 and insufficient extra clearance 44.")}</p>
        <p>{t("4개 단지, 12방향, 화물 7종이 남았습니다. 조합마다 시드는 하나입니다. 왕복 31쌍 중 30쌍이 양방향 모두 통과했습니다.",
        "Four sites, 12 directions and seven cargo types remained, with one seed per combination. Both directions passed in 30 of 31 pairs.")}</p>
      </div>
      <Table caption={t("인계한 61건의 측정 범위","The 61 completed handovers")} headers={[t("항목","Measure"),t("최소","Min"),t("중앙값","Median"),t("최대","Max")]} rows={[
        [t("운반 시간 (초)","Time (s)"),"1,473.0","1,629.4","1,823.8"],
        [t("인계 오차 (mm)","Error (mm)"),"1.79","2.73","4.49"],
        [t("주행 RMSE (mm)","Path RMSE (mm)"),"11.67","15.99","66.21"],
        [t("미끄럼 (mm)","Slip (mm)"),"0.83","2.47","8.53"]]}/>
    </div>
    <h5>{t("현관 표지를 수정하자 다른 주문이 멈췄습니다","Correcting the entrance marker changed which run stopped")}</h5>
    <p>{t("원베일리 모형이 실내문을 현관 후보로 인식했습니다. 문턱과 문설주에 맞춰 표지를 옮기자 12번은 인계했고, 기존에 통과한 x50은 실패했습니다. 34건 중 인계 수는 수정 전후 모두 33건이었습니다.",
    "The model marked an interior door as a possible entrance. After moving the marker to the threshold and jambs, order 12 finished but x50 failed. Both versions handed over 33 of 34 loads.")}</p>
    <p>{t("별도 통합판은 같은 15건에서 인계를 14건에서 15건으로 늘렸습니다. 두 판 모두 인계한 14건의 시간 차이 중앙값은 통합판이 9.3초 길었습니다. 세탁기 받침을 10 mm 옮긴 별도 시험에서는 6건 중 5건이 받침과 인계 조건을 함께 충족했습니다.",
    "A separate combined revision increased handovers from 14 to 15 on 15 matched runs. Among the 14 paired completions the median time difference was +9.3 s. In another test moving washer supports 10 mm met both support and handover criteria in five of six runs.")}</p>
    <p>{t("경사 구간 15쌍을 대조하니 지지가 부족했던 5건 중 3건에서 제동을 요청하지 않았습니다. 하차 후 위치 추정은 별도 15건에서 오차 RMSE 중앙값이 18.79 mm에서 12.63 mm로 줄었지만 전체 기록 중 오차가 5 mm 넘게 커진 사례가 있어 적용을 보류했습니다.",
    "In 15 slope comparisons, braking was not requested in three of five cases with insufficient support. Median localization RMSE after unloading fell from 18.79 to 12.63 mm on 15 reserved cases. Errors increased by more than 5 mm on some runs in the full set, so the change was held back.")}</p>
    <p className={css.note}>{t("1 ms 간격으로 99,923,000회를 재계산했습니다. 금지 접촉은 0건, 모듈 지지 기준 미달은 첫 100 ms 구간 합계 510 ms, 이후 0 ms였습니다. 기본 운행은 계산이 끝날 때까지 기다렸고 응답 19,805회가 100 ms를 넘었습니다.",
    "Reintegration covered 99,923,000 one-millisecond steps. No prohibited contacts occurred. Module support fell below threshold for 510 ms in total during the initial 100 ms windows and 0 ms afterward. Simulation waited for computation. 19,805 replies exceeded 100 ms.")}</p>
    <div className={css.files}><FileLink file="a">{t("운행 62건","62 runs")}</FileLink><FileLink file="screen">{t("사전 판정 936건","936 screening decisions")}</FileLink></div>
  </>;
}

function Restraints({en}:Props){
  const t=local(en);
  const [id,pick]=useState(13);
  const row=orders.find(r=>r.id===id)!;
  const [force,setForce]=useState(true);
  const measure=force?"jack_N":"peak_Nm";
  const max=Math.max(...row.stages.map(p=>p[measure]));
  return <>
    <h4>{t("결속점을 부재 표면으로 옮겼습니다","Moving the tie points to the frame surface")}</h4>
    <p>{t("face33으로 선별 주문 9건을 모두 인계했습니다. 모의 운반 시간은 합계 14,619.6초, 인계 오차는 최대 5.019 mm였습니다. B44와 짝지은 6건은 두 판 모두 기존 검사 47개를 통과했지만, 별도로 결속선이 부재 안쪽을 지나는지 확인하자 차이가 드러났습니다.",
    "All nine selected orders finished on face33, with 14,619.6 s of simulated travel and a maximum handover error of 5.019 mm. Both versions passed all 47 original checks on six matched orders. A separate check found lines crossing frame members on B44.")}</p>
    <div className={css.split}>
      <div>
        <label>{t("주문별 구동 기록","Drive record by order")}<select value={id} onChange={e=>pick(+e.target.value)}>
          {orders.map(r=><option key={r.id} value={r.id}>{r.id} · {route(r,en)}</option>)}
        </select></label>
        <dl className={css.facts}>
          <div><dt>{t("인계 시간","Handover")}</dt><dd>{row.duration[1].toFixed(1)} s</dd></div>
          <div><dt>{t("짐 미끄럼","Load slip")}</dt><dd>{row.strap.slip_mm.toFixed(3)} mm</dd></div>
          <div><dt>{t("트럭 결속선 최소 장력","Min. truck tension")}</dt><dd>{row.strap.min_truck_N.toFixed(1)} N</dd></div>
          <div><dt>{t("트럭 결속선 최대 장력","Max. truck tension")}</dt><dd>{row.strap.max_truck_N.toFixed(1)} N</dd></div>
        </dl>
        <p className={css.note}>{t("기존 모형은 결속선 8개를 한꺼번에 조입니다. 13번 책상에서 6 mm 여유를 두고 순차 체결하자 모듈 지지력이 9 ms 동안 2 N 아래로 떨어졌습니다.",
        "The model tensions eight restraints at once. Tightening sequentially with 6 mm slack on desk order 13 left module support below 2 N for 9 ms.")}</p>
      </div>
      <div>
        <div className={css.switch}>
          <button aria-pressed={force} onClick={()=>setForce(true)}>{t("잭 최대 반력 (N)","Peak jack force (N)")}</button>
          <button aria-pressed={!force} onClick={()=>setForce(false)}>{t("최대 토크 (N·m)","Peak torque (N·m)")}</button>
        </div>
        {row.stages.map(s=><div key={s.name} className={css.bar}>
          <span>{phase(s.name,en)}</span><i><b style={{width:s[measure]/max*100+"%"}}/></i><span>{s[measure].toFixed(force?1:3)}</span>
        </div>)}
      </div>
    </div>
    <Table caption={t("결속선의 부재 관통 깊이와 인계 오차 (mm)","Line intrusion and handover error (mm)")}
      headers={[t("주문","Order"),t("B44 관통","B44 depth"),t("face33 관통","face33 depth"),t("B44 오차","B44 error"),t("face33 오차","face33 error")]}
      rows={orders.flatMap(r=>r.prior?[[r.id+" · "+loads[r.load][+en],r.prior.reference_own_intrusion_mm.toFixed(3),r.prior.candidate_own_intrusion_mm.toFixed(3),r.prior.reference_placement_mm.toFixed(3),r.prior.candidate_placement_mm.toFixed(3)]]:[])}/>
    <p className={css.note}>{t("2번과 13번은 고리 방향도 달라졌습니다. 선의 굵기와 마모, 고리 강도는 검증하지 않았습니다.","Hook orientation also changed on orders 2 and 13. Line thickness, wear and hook strength remain unverified.")}</p>
    <h5>{t("바닥 높이와 센서 지연에 남은 문제","Floor height and stale sensors")}</h5>
    <p>{t("9번 옷장은 경사판 근처 간격이 2.399 mm에 불과했습니다. 바닥 보정을 47 mm에서 44 mm로 줄이자 모형에서 금지 접촉이 발생했습니다. 정지 상태의 받침 반력을 MuJoCo와 PhysX에서 비교한 결과 중앙 하중은 13건 전부, 편심 하중은 추가 12건 중 7건이 기준에 들었습니다.",
    "Clearance near the ramp was just 2.399 mm on order 9. Reducing the floor correction from 47 to 44 mm triggered prohibited contact. Static support reactions in MuJoCo and PhysX agreed within tolerance on 13 of 13 centered loads and seven of 12 additional offset loads.")}</p>
    <p>{t("한 센서 채널만 멈춘 108건을 통합판이 감지하지 못했습니다. 기본 운행에서 판단 1,884회가 100 ms를 넘었습니다. 별도 책상 시험에서 결속 허가가 1.2초 끊겼을 때는 재확인 후 진행했고, 장시간 끊긴 두 건은 결속하지 않고 중단했습니다.",
    "The integrated controller missed all 108 single-channel stalls. In baseline runs 1,884 decisions exceeded 100 ms. A desk run resumed after rechecking a 1.2 s permit outage. Two longer outages ended without fastening.")}</p>
    <div className={css.files}><FileLink file="b-phases">{t("9건의 117개 구간","117 phases across nine orders")}</FileLink></div>
  </>;
}

function Steering({en}:Props){
  const t=local(en);
  const [count,choose]=useState(4);
  const controllers=["G7F",t("각도 유지","Hold angle"),t("속도 제한","Limit speed")];
  const distances=[[.444,0,.462],[.582,0,.627],[1.075,0,1.107],[10.513,11.654,10.440]][count-1];
  return <>
    <h4>{t("조향각을 유지하자 연속 오류에서 정지 거리가 늘었습니다","Holding the angle handled brief faults but increased travel after four faults")}</h4>
    <p>{t("한 모듈의 조향각 입력을 2.500 rad로 바꿨습니다. 각도 유지 방식은 마지막 정상값을 최대 세 번 사용합니다. 속도 제한 방식은 같은 동안 네 구동부의 목표 속도를 0으로 낮춥니다. 두 방식 모두 네 번째 연속 오류에 경보를 냅니다.",
    "We injected a 2.500 rad reading on one module. One candidate retained the last valid angle for up to three readings. The other also reduced the target speed of all four drives to zero. Both alarmed on the fourth consecutive fault.")}</p>
    <div className={css.split}>
      <div>
        <h5>{t("Isaac Sim 직선 주행","Straight travel in Isaac Sim")}</h5>
        <p>{t("화물 13종, 모듈 4개, 주입 시각 2개를 조합한 104개 장면씩 비교했습니다. 연속 오류 횟수를 바꿔 각 방식의 결과를 확인하세요.",
        "Each comparison covers 104 scenes across 13 loads, four modules and two injection times. Select the number of consecutive faults.")}</p>
        <div className={css.switch}>{[1,2,3,4].map(n=><button key={n} aria-pressed={count===n} onClick={()=>choose(n)}>{n}{t("회",n===1?" fault":" faults")}</button>)}</div>
        <p className={css.note}>{count===4?t("오류 직전 위치에서 가장 멀리 움직인 거리의 평균 (mm)","Mean maximum displacement from pre-fault position (mm)"):
          t("정상 궤적과의 최대 위치 차이 평균 (mm)","Mean maximum deviation from nominal travel (mm)")}</p>
        {controllers.map((c,i)=><div className={css.bar} key={c}><span>{c}</span><i><b style={{width:distances[i]/(count===4?12:1.2)*100+"%"}}/></i><span>{distances[i].toFixed(3)}</span></div>)}
      </div>
      <Table caption={t("4회 연속 오류 · 104개 장면","Four consecutive faults · 104 scenes")} headers={[t("평균","Mean"),...controllers]} rows={[
        [t("차단 직전 (mm/s)","Pre-cut (mm/s)"),"72.439","75.666","72.245"],
        [t("최대 변위 (mm)","Peak (mm)"),"10.513","11.654","10.440"],
        [t("첫 5 mm/s 미만¹ (ms)","First dip¹ (ms)"),"206.14","220.11","205.15"],
        [t("정지 유지¹ (ms)","Settled¹ (ms)"),"352.35","368.82","360.80"]]}/>
    </div>
    <p className={css.note}>{t("¹ 속력이 처음 5 mm/s 아래로 떨어진 시각과 그 아래로 유지된 시각을 구분했습니다. 두 후보 모두 39 ms에 경보를 냈고 59 ms 또는 69 ms에 이동 요청을 차단했습니다.",
    "¹ Times indicate the first drop below 5 mm/s and the point from which speed stayed below it. Both candidates alarmed at 39 ms and blocked motion requests at 59 or 69 ms.")}</p>
    <p>{t("각도 유지는 짧은 오류 312건 전부에서 정상 자세와 토크를 재현했지만, 4회 연속 오류에서는 G7F보다 104건 모두 더 멀리 갔습니다. 속도 제한은 평균 변위를 0.073 mm 줄였지만 정지 유지까지 걸린 시간이 24건에서 늘었습니다. 두 후보 모두 기본 적용을 보류했습니다.",
    "Angle hold reproduced nominal pose and torque in all 312 brief faults but traveled farther than G7F in all 104 four-fault scenes. Speed limiting reduced mean displacement by 0.073 mm but delayed settling in 24 cases. Neither candidate was adopted.")}</p>
    <h5>{t("세탁기를 지탱한 받침의 모서리가 1.331 mm 벗어났습니다","Washer supports carried load despite overhang")}</h5>
    <p>{t("오류를 넣지 않은 운반은 9건 모두 완료했고, 추가 기구 검사는 8건이 통과했습니다. 10번 세탁기와 받침의 길이는 모두 796 mm였습니다. 하차 중 1,608.569초에 모서리가 1.331 mm 나왔을 때도 두 받침 반력은 약 905 N과 976 N이었습니다.",
    "All nine fault-free runs finished and eight passed the added mechanical review. Both the washer and its supports measured 796 mm in length. At 1,608.569 s during unloading the pad extended 1.331 mm beyond the load, while reactions remained about 905 N and 976 N.")}</p>
    <Table caption={t("오류 없는 운반 9건 · 받침 여유가 음수이면 모서리 이탈","Nine baseline runs · negative clearance means overhang")}
      headers={[t("주문","Order"),t("인계 오차 (mm)","Error (mm)"),t("받침 여유 (mm)","Pad margin (mm)")]}
      rows={orders.map(r=>[r.id+" · "+loads[r.load][+en],r.mm[2]?.toFixed(3),r.pad<0?<strong>{r.pad.toFixed(3)}</strong>:r.pad.toFixed(3)])}/>
    <h5>{t("13번 책상에 조향 오류를 한 번 넣고 끝까지 추적한 결과","Following a single steering fault through desk order 13")}</h5>
    <p>{t("MuJoCo 구간 시험 89건에서 정지가 필요한 29건 모두 기준을 충족했습니다. 구간 시험 후 고른 책상 운반에서는 G7F가 도착했지만 지지력을 3 ms 잃었습니다. 각도 유지는 1,614.7초에 인계했고 속도 제한은 947.8초에 하중 확인 중 멈췄습니다. 이 한 건으로 장거리 운반 성능을 일반화할 수 없습니다.",
    "All 29 required stops passed among 89 MuJoCo segments. A desk run selected afterward reached the goal on G7F with 3 ms of support loss. Angle hold finished in 1,614.7 s. Speed limiting halted at 947.8 s during a load check. One selected run cannot establish long-route performance.")}</p>
    <div className={css.files}><FileLink file="c-stops">{t("두 후보의 정지 208건","208 stops across both candidates")}</FileLink></div>
  </>;
}

function Electronics({en}:Props){
  const t=local(en);
  const [only,flag]=useState(false);
  const [metric,setMetric]=useState(false);
  const format=(n:number|null)=>n==null?t("중단","Halt"):n.toFixed(3);
  return <>
    <h4>{t("화물 형상에 맞춰 정렬 기준을 바꾼 뒤 9건을 모두 배치했습니다","All nine placements finished with shape-specific alignment")}</h4>
    <p>{t("R18에서는 17번 대형 상자가 하역 전에 멈췄습니다. 전부 좁은 허용 범위로 바꾼 R19b에서는 12번 TV가 멈췄습니다. R19c는 운반틀과 짐의 치수에 따라 결속 전 허용 오차를 정했습니다. 이전 실패를 보고 조정한 뒤 같은 주문 9건을 다시 시험했습니다.",
    "R18 halted before unloading large boxes on order 17. Tighter limits on every load stopped TV order 12 on R19b. R19c used the dimensions of the frame and load to set tolerances before fastening. We reran all nine orders after tuning on earlier failures.")}</p>
    <Table caption={t("같은 9건의 인계 위치 오차 (mm)","Handover error on the same nine orders (mm)")} headers={[t("주문","Order"),"R18","R19b","R19c"]}
      rows={orders.map(r=>[r.id+" · "+loads[r.load][+en],...r.earlier.map(format),format(r.mm[3])])}/>
    <p>{t("R19c는 주문마다 검사 47개를 충족했습니다. 금지 접촉은 없었고 최대 위치 오차는 2.309 mm, 방향 오차는 최대 0.09046°였습니다. 바퀴 하나라도 2 N 미만이 된 구간은 2,592회로 최장 7 ms였습니다. 같은 모듈의 두 바퀴가 동시에 하중을 잃은 시간은 0 ms였습니다.",
    "R19c passed 47 checks per order with no prohibited contacts. Maximum errors were 2.309 mm and 0.09046°. At least one wheel fell below 2 N in 2,592 episodes lasting up to 7 ms. Both wheels on a module lost support together for 0 ms.")}</p>
    <h5>{t("결속선 파단 후 10건 중 8건만 정지 기준을 충족했습니다","Eight of ten restraint breaks met the stop criterion")}</h5>
    <p>{t("파단 후 운반은 모두 중단했습니다. 관찰 마지막 3초 내내 운반틀, 짐, 트럭의 평면 속도가 각각 5 mm/s 미만이어야 통과입니다. 세탁기 감속과 옷장 11번이 이 기준을 넘었습니다.",
    "All transports were aborted after a break. The frame, cargo and truck each had to stay below 5 mm/s for the final three seconds. Washer deceleration and wardrobe order 11 exceeded the threshold.")}</p>
    <div className={css.switch}>
      <button aria-pressed={!metric} onClick={()=>setMetric(false)}>{t("운반틀 변위","Frame displacement")}</button>
      <button aria-pressed={metric} onClick={()=>setMetric(true)}>{t("마지막 3초 속도","Final 3 s speeds")}</button>
    </div>
    <label className={css.check}><input type="checkbox" checked={only} onChange={e=>flag(e.target.checked)}/>{t("미충족 2건만 보기","Only the two failed stops")}</label>
    <Table caption={metric?t("마지막 3초의 최고 속도 (mm/s)","Peak speeds over the final three seconds (mm/s)"):t("파단 위치에서 가장 멀리 움직인 거리","Maximum displacement from break point")}
      headers={[t("주문 · 결속선","Order · Line"),...(metric?[t("운반틀","Frame"),t("짐","Cargo"),t("트럭","Truck")]:[t("최대 변위 (mm)","Peak (mm)")]),t("정지","Stop")]}
      rows={data.brakes.filter(r=>!only||!r.passed).map(r=>[r.order+" · T"+r.line+(r.order===10?(r.line===3?t(" 감속"," decel."):t(" 선회"," turn")):""),
        ...(metric?[r.frame.toFixed(3),r.parcel.toFixed(3),r.truck.toFixed(3)]:[r.mm.toFixed(2)]),r.passed?t("충족","Pass"):<strong>{t("미충족","Fail")}</strong>])}/>
    <p className={css.note}>{t("통과한 8건 중 7건도 회전하는 외곽의 속도는 한 번 이상 5 mm/s에 도달했습니다. 운반틀은 파단 지점에서 최대 1,021.32 mm 움직였습니다. 제동 복귀 신호만으로 실제 제동력을 알 수 없습니다.",
    "In seven of the eight passes a rotating extremity still reached 5 mm/s at least once. The frame moved up to 1,021.32 mm from the break point. Brake feedback alone cannot establish braking force.")}</p>
    <h5>{t("고장·설비 변경 53건 중 49건에서 요구한 반응이 나왔습니다","49 of 53 fault and facility tests met their objectives")}</h5>
    <p>{t("정지 또는 거부가 47건, 배치가 2건이었습니다. 카메라 전체 소실, 거리 입력 전체 소실, 불균형 하중, 하역 중 보행자 조건은 미충족입니다. 마지막 시험은 보행자가 나타나기 전에 중단됐습니다.",
    "47 stopped or refused and two finished placement. Total camera loss, total range loss, uneven load and a pedestrian during unloading missed their objectives. The last trial ended before the pedestrian appeared.")}</p>
    <p>{t("실제 호스트 계산에 전송 0.70 ms를 더하면 186,314주기 중 59,310주기가 늦었습니다. 별도 송신 시험에서 경보 후 이동 명령은 R19h 514회에서 R19j 0회로 줄었지만 제동 시점과 궤적은 같았습니다. 시험 기판 4종의 설계 검사는 끝났고 실물 제작과 운행은 보류했습니다.",
    "With 0.70 ms transmission added, 59,310 of 186,314 host cycles were late. In a separate test post-alarm motion transmissions fell from 514 on R19h to zero on R19j, with no change in braking onset or trajectory. Four board designs were checked. Fabrication and operation remain on hold.")}</p>
    <div className={css.files}><FileLink file="d-braking">{t("파단 10건","10 breaks")}</FileLink><FileLink file="d-incidents">{t("고장·설비 53건","53 fault and facility tests")}</FileLink></div>
  </>;
}

const panels={a:Transport,b:Restraints,c:Steering,d:Electronics};
export default function Study1233({en,lab=false,edition,anchor=false}:{en:boolean;lab?:boolean;edition?:Edition;anchor?:boolean}){
  const t=local(en);
  const [current,set]=useState<Edition>("a");
  const active=edition??current,Panel=panels[active];
  const titles={a:t("운반 경로와 인계","Transport and handover"),b:t("결속과 상하차","Restraints and loading"),
    c:t("조향 오류와 받침","Steering and support"),d:t("전장과 제동","Electronics and braking")};
  const outcome={a:t("61 / 62 인계","61 / 62 handed over"),b:t("9 / 9 인계","9 / 9 handed over"),
    c:t("8 / 9 기구 검사 통과","8 / 9 passed review"),d:t("9 / 9 배치","9 / 9 placed")};
  useEffect(()=>{
    if(!lab)return;
    const sync=()=>{
      const key=keys.find(k=>location.hash==="#v1233-"+k);
      if(key){
        set(key);
        requestAnimationFrame(()=>document.getElementById("v1233")?.scrollIntoView());
      }else if(location.hash==="#v1233")set("a");
    };
    sync();addEventListener("hashchange",sync);return ()=>removeEventListener("hashchange",sync);
  },[lab]);
  function choose(k:Edition){
    set(k);
    if(lab)history.replaceState(history.state,"","#v1233-"+k);
  }
  return <div className={css.results} id={anchor?"v1233-"+active:undefined}>
    {edition?<div className={css.edition}>v1.2.33-{active}　{titles[active]}</div>:
      <div role="group" className={css.index} aria-label={t("시험 선택","Select a study")}>
        {keys.map(k=><button key={k} type="button" data-edition={k} aria-pressed={k===active} onClick={()=>choose(k)}>
          <span>v1.2.33-{k}</span><b>{titles[k]}</b><small>{outcome[k]}</small>
        </button>)}
      </div>}
    <article data-study-panel={active}><Panel en={en}/></article>
    <p className={css.caution}>{t("작업자가 포장하고 고정한 짐을 운반했습니다. 인계는 도착 세대에서 짐을 운반틀에 올린 채 정차하는 단계입니다. 트럭은 모의 운전자가 조작했습니다. 같은 주문을 서로 다른 기준으로 검사했으므로 네 판의 결과를 합산하지 않습니다. 현장 운용은 보류 중입니다.",
      "Workers prepared and secured cargo. Handover means stopping in the destination home with cargo still on the frame. A simulated driver operated the truck. Shared orders have different checks, so the four counts cannot be pooled. Field use is on hold.")}</p>
    {!lab&&<a className={css.link} href={"/modular-robot/lab"+(en?"?lang=en":"")+"#orders"}>{t("연구실에서 공통 주문 9건 비교","Compare the nine shared orders in the lab")} <ArrowUpRight size={16}/></a>}
  </div>;
}
