import {ChevronDown} from "lucide-react";
import d from "../_data/d27u.json";
import s from "./study1232.module.css";

const sites: Record<string,[string,string]> = {
  onebailey:["래미안 원베일리","One Bailey"],towerpalace:["타워팰리스","Tower Palace"],
  hannam:["한남더힐","Hannam The Hill"],bangbae_grand_xi:["방배그랑자이","Bangbae Grand Xi"]
};
const loads: Record<string,[string,string]> = {
  "42":["워시타워","Wash tower"],"57":["3도어 옷장","Three-door wardrobe"],
  "38":["세탁기","Washer"],"50":["43형 TV","43-inch TV"],"76":["책상","Desk"],
  BOX_M:["중형 상자 6개","6 medium boxes"],BOX_L:["대형 상자 2개","2 large boxes"]
};
const reasons: Record<string,[string,string]> = {
  board_inhibited:["구동 차단","Drive inhibited"],sensor_loss:["센서 신호 끊김","Sensor loss"],
  unsupported_threshold:["단차 통과 불가","Unsupported threshold"],load_too_heavy:["과하중","Overload"],
  load_uneven:["하중 불균형","Uneven load"],no_service:["승강기 이용 불가","Lift unavailable"],
  latch_open:["결속 열림","Latch open"],no_drop_mark:["도착 표식 없음","No drop mark"],
  sill_unsafe:["연결판 진입 차단","Sill unsafe"],driver_road_blocked:["진로 막힘","Road blocked"],
  gate_no_lift:["승강판 정지","Liftgate stalled"],pass:["배치 완료","Delivered"]
};
const conditions:Record<string,string>={
  door_blocked:"문 막힘",wrong_floor:"층 불일치",refuse:"탑승 거절",latch_fault:"결속 이상",stall:"트럭 센서 중단",
  no_target:"도착 표식 누락",no_sill_plate:"연결판 누락",gate_trolley:"승강판 주변 카트",gate_stuck:"승강판 고착",
  gate_person:"승강판 주변 보행자",pause:"일시정지",silent:"무응답",camera_off:"카메라 중단",laser_off:"레이저 중단",
  eye_off:"거리 센서 중단",load_heavy:"과하중",load_uneven:"하중 불균형",floor_up:"상향 단차",floor_down:"하향 단차",
  floor_gap:"바닥 틈",bypass:"우회",hidden:"숨은 고장",stuck_closed:"닫힘 고착",return_open:"귀환선 단선",
  return_short:"귀환선 단락",released:"결속 해제",tx:"송신",rx:"수신",both:"송수신",plan:"계획 신호",
  witness_drop:"감시 신호 누락",adc_stale:"ADC 갱신 중단",bus_off:"버스 중단",frame:"프레임",contact_open:"접점 열림"
};

export default function D27Results({en}:{en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const lang=en?1:0;
  const time=(sec:number)=>Math.floor(sec/60)+":"+(sec%60).toFixed(1).padStart(4,"0");
  const method=(fresh:boolean)=>fresh?t("기록 대조 + 재실행","Replay + rerun"):t("기록 대조만","Replay only");
  const table=(id:string,headers:string[],rows:(string|number)[][])=>
    <div className={s.tableWrap} data-d-table={id} tabIndex={0} role="region" aria-label={headers[0]}>
      <table><thead><tr>{headers.map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(([key,...values])=><tr key={key}><th scope="row">{key}</th>
        {values.map((v,i)=><td key={headers[i+1]}>{v}</td>)}</tr>)}</tbody></table>
    </div>;
  const heading=t("경로 번호","Route ID");
  const channel=t("원본 판","Source");
  const duration=t("시간 (분:초)","Time (min:sec)");
  const check=t("검증 방식","Verification");
  const result=t("결과","Outcome");
  return <>
    <h4>{t("선별 경로 9건 · D27U","Nine selected routes · D27U")}</h4>
    <p>{t("기준 경로 72개 중 9개를 다시 주행해 배치를 마쳤습니다. 나머지 63개는 D27U 미검증입니다. 경로 번호는 원본 번호이며 거리는 단축된 시험 도로 기준입니다.",
      "Nine of 72 assigned routes were rerun to placement. The other 63 remain unverified for D27U. IDs follow the source. Distances use a shortened test road.")}</p>
    {table("routes",[heading,t("출발 → 도착","From → To"),t("짐","Load"),result,duration,t("로봇 m","Robot m"),t("트럭 m","Truck m"),t("배치 오차 mm","Error mm"),t("소비 Wh","Source Wh"),channel,check],
      d.routes.map(r=>[r.id,sites[r.src][lang]+" → "+sites[r.dst][lang],loads[r.load][lang],reasons[r.reason][lang],time(r.seconds),
        r.metres.toFixed(2),r.truck.toFixed(2),r.error.toFixed(3),r.wh.toFixed(2),r.origin,method(r.fresh)]))}
    <p>{t("기록 대조는 이전 판의 관측값에 D27U가 같은 명령을 내렸는지 확인합니다. 재실행은 물리 시뮬레이션을 처음부터 돌려 신호와 종료 결과를 대조합니다. 같은 조건은 한 번만 집계했습니다.",
      "Replay checks D27U commands against archived observations. Reruns restart the physics simulation and compare signals and outcomes. Each condition counts once.")}</p>
    <details className={s.methods}><summary>{t("경로별 전원 모형 · 9건","Power model by route · 9")}<ChevronDown size={16}/></summary>
      <p>{t("소비량은 전원 모형에서 꺼낸 에너지입니다. 단자 출력과의 차이는 팩 손실입니다. F1 밖 전하량은 허브 측정 분기를 지나지 않은 부하입니다.",
        "Source energy includes pack loss. Terminal energy excludes it. Off-shunt charge bypasses the hub’s F1 measurement branch.")}</p>
      {table("power",[heading,t("소비 Wh","Source Wh"),t("단자 Wh","Terminal Wh"),t("허브 전압 V","Hub V"),t("F1 밖 Ah","Off-shunt Ah")],
        d.routes.map(r=>[r.id,r.wh.toFixed(2),r.terminal.toFixed(2),r.hub.map(v=>v.toFixed(2)).join(" – "),r.offShunt.toFixed(3)]))}
    </details>
    <details className={s.methods}><summary>{t("거리 센서 · 낮은 물체와 빈 바닥","Range sensing · Low objects and clear floors")}<ChevronDown size={16}/></summary>
      <p>{t("지름 30 mm, 높이 15 mm 원통과 빈 바닥을 따로 시험했습니다. 빈 바닥에서 정지를 요청한 경우는 오검출입니다.",
        "The cylinder measured 30 mm across and 15 mm high. Stop requests on clear floors are false alarms.")}</p>
      {table("sensor",[t("조건","Condition"),t("물체 감지 시 정지 요청","Object · stops"),t("빈 바닥 정지 요청","Clear floor · stops"),t("접촉 제외","Excluded contacts")],
        ["static","motion","near"].map((mode,i)=>{
          const pair=d.sensor.filter(x=>x.mode===mode).sort((a,b)=>a.blank-b.blank);
          return [[t("이전에 놓친 위치","Previously missed"),t("접이판 동작 중","Plate in motion"),t("하강 끝 부근","End of descent")][i],
            ...pair.map(x=>x.final+" / "+x.eligible),pair.reduce((a,x)=>a+x.contact,0)];
        }))}
      <p>{t(`별도 신호 오류 ${d.signal[2]}건에서 기본 수신기는 ${d.signal[0]}건, 구역 검사를 추가한 수신기는 ${d.signal[1]}건을 차단했습니다.`,
        `In ${d.signal[2]} separate signal faults the receiver blocked ${d.signal[0]} before and ${d.signal[1]} after zone checks.`)}</p>
    </details>
    {(["faults","changes"] as const).map(type=>{
      const rows=d[type],fault=type==="faults";
      const name=fault?t("고장 주입","Injected faults"):t("운행 조건 변경","Changed conditions");
      return <details key={type} className={s.methods}><summary>{name} · {rows.length} / {t("별도 재실행","reruns")} {rows.filter(x=>x.fresh).length}<ChevronDown size={16}/></summary>
        <p>{t("16번 경로 · 대형 상자 2개. 출발 거부와 제동 유지도 시험 목표에 포함됩니다. 대시는 해당 측정값이 없는 경우입니다.",
          "Route 16 · Two large boxes. Goals include refusing to start or holding the brakes. Dashes indicate unavailable measurements.")}</p>
        {table(type,[name,result,duration,...(fault?[t("이상 후 최대 변위 mm","Excursion mm")]:[]),channel,check],rows.map(r=>{
          const [device,,...parts]=r.case.replace(/_ticket$/,"").split("_");
          const key=parts.join("_").replace(/^normal_/,"");
          return [(device.startsWith("P")?device+" · ":"")+(en?key.replaceAll("_"," "):conditions[key]??key),
            reasons[r.reason][lang],time(r.seconds),...(fault?[("excursion" in r && typeof r.excursion==="number")?r.excursion.toFixed(3):"—"]:[]),r.origin,method(r.fresh)];
        }))}
      </details>;
    })}
  </>;
}
