"use client";

import {useState,type ReactNode} from "react";
import data from "../_data/v1230.json";
import {loads} from "./Move1230";
import {names} from "../_data/siteNames";
import s from "./SimulationTrials.module.css";
import {inDollars,useRate} from "./exchange";

type Span={min:number;median:number;max:number}|null;
type Case={src:string;dst:string;load:string;scene:string;model:string;verdict:string;ok:boolean;end:string;s:number;contacts:number|null;loss:number|null;person:number|null};
type Part={planned:number;run:number;ok:number;delivered:number;stopped:number;failed:number;contacts:number;loss:number;time:Span;slip:Span;torque:Span;person:Span;place:Span;lift:Span;cases:Case[]};
type Bench={run:number;passed:number;cases:{case:string;ok:boolean;s:number|null;kg:number;torque:number;slip:number;loss:number;tilt:number;hoist:number;cause:string}[]};
type Server={case:string;order:number;route:string;trip:string;units:string[];robots:{robot:number;own_phases:boolean;one_load_plan:boolean;frame_matches_plan:boolean;missed:number;delivered:boolean;end:string;commands:string[];sim_s:number}[]};
const groups=data.groups as unknown as Record<string,Part>;
const mujoco=data.mujoco as unknown as Record<string,Bench>,physx=data.physx as unknown as Record<string,Bench>;
const server=data.server as unknown as Server[];
const sites=["apgujeong","bangbae_grand_xi","eunma","hannam","jamsil","mokdong","olympic","onebailey","towerpalace"];
type RecordProps={id:string;engine:string;title:string;status:string;children:ReactNode;active:boolean;onToggle:()=>void};
type Text=[string,string];

const scenes:Record<string,Text>={
  p0_late:["사람이 늦게 나타남","Person appears late"],p0_near:["사람이 가까이 지나감","Person passes close"],p0_far:["사람이 멀리 지나감","Person passes at a distance"],
  p0_later:["하차 뒤 사람이 나타남","Person appears after unloading"],p0_car_early:["승강기 앞 사람 · 이른 시점","Person at the lift, early"],p0_car_late:["승강기 앞 사람 · 늦은 시점","Person at the lift, late"],crowd:["여러 사람","Several people"],
  p0_loss:["사람과 센서 끊김이 겹침","Person during a sensor dropout"],blackout:["모든 센서 잠시 끊김","All sensors drop out briefly"],fog:["거리 신호 일부 소실","Part of the range signal lost"],door_divert:["문 앞이 막혀 우회","Blocked doorway, detour"],
  gate_left:["차가 왼쪽으로 치우쳐 정차","Truck parked to the left"],gate_right:["차가 오른쪽으로 치우쳐 정차","Truck parked to the right"],p0_delay:["명령 지연","Delayed commands"],p0_jitter:["들쭉날쭉한 명령 지연","Irregular command delay"],
  pause:["앱에서 정지 후 다시 시작","Paused and resumed in the app"],silent:["앱 연결 끊김 후 복구","App link lost and restored"],
  stall:["센서 값이 멈춤","Frozen sensor values"],camera_off:["카메라 고장","Camera failure"],laser_off:["LiDAR 고장","LiDAR failure"],latch_fault:["체결 풀림","Latch opens"],load_uneven:["편하중","Off-centre load"],load_heavy:["과적","Overload"],
  door_blocked:["승강기 문이 막힘","Lift door blocked"],no_target:["놓을 자리가 없음","No place to set down"],wrong_floor:["다른 층에 섬","Lift stops at another floor"],refuse:["승강기가 응답하지 않음","Lift does not answer"],
  floor_down:["출발 층 단차","Step at the first floor served"],floor_up:["도착 층 단차","Step at the arrival floor"],floor_gap:["승강기 틈","Gap at the lift sill"],gate_blocked:["파워게이트 앞이 막힘","Way to the gate blocked"],
  gate_trolley:["게이트 옆 카트","Trolley beside the gate"],no_sill_plate:["틈 덮개판 없음","Sill plate missing"],gate_stuck:["게이트가 올라가지 않음","Gate does not rise"],gate_person:["게이트 옆 사람","Person beside the gate"],
};
const reasons:Record<string,Text>={
  finish_signal:["내려놓음","Set down"],sensor_loss:["센서 이상 감지","sensor fault detected"],latch_open:["체결 풀림 감지","open latch detected"],load_uneven:["편하중 감지","off-centre load detected"],load_too_heavy:["과적 감지","overload detected"],
  no_service:["승강기 응답 없음","no lift service"],portal_blocked:["문이 막힘","doorway blocked"],search_timeout:["찾기 시간 초과","search time ran out"],frontier_empty:["갈 수 있는 곳이 없음","no way onward"],footprint_blocked:["움직일 공간 없음","no room to move"],
  unsupported_threshold:["단차·틈 감지","step or gap detected"],path_obstructed:["길이 막힘","path blocked"],driver_road_blocked:["게이트 둘레 장애물","obstacle around the gate"],sill_unsafe:["적재함 틈 감지","open sill detected"],
  "gate_timeout:raise":["게이트 상승 시간 초과","gate did not rise in time"],gate_no_lift:["게이트 상승 불가","gate did not rise"],request_assistance:["도움 요청","help requested"],dock_timeout:["승강기 정렬 시간 초과","lift alignment timed out"],
  corridor_no_retreat:["좁은 통로를 지나지 않기로 판단","declined the narrow corridor"],section_end:["통과","passed"],time_limit:["시험 시간 초과","test time ran out"],
};
const conditions:[string,Text][]=[
  ["items",["기본 왕복","Load and unload"]],["creep",["0.04 m/s 저속 왕복","Round trip at 0.04 m/s"]],["items_deep",["깊이 1,800 mm 플랫폼","1,800 mm platform"]],["no_plates",["진입판·덮개판 없음","Without entry and sill plates"]],
  ["slope",["차량 기울기 2~5°","Truck tilted 2–5°"]],["friction",["바닥 마찰 0.20~0.45","Friction 0.20–0.45"]],["gap",["적재함 틈 5~40 mm","Sill gap 5–40 mm"]],["level",["정지 높이 오차 0~20 mm","Stop height error 0–20 mm"]],["stiffness",["힌지 강성 1/3~2배","Hinge stiffness ⅓–2×"]],
  ["sill",["적재함 높이 835·850 mm","Bed height 835 and 850 mm"]],["approach",["비뚤어진 진입","Misaligned approach"]],["eccentric",["편하중","Off-centre load"]],["strap",["짐 벨트 없음","Load not strapped"]],["limit",["221 kg에 10~80 kg 추가","10–80 kg above 221 kg"]],["overload",["154 kg에 100~560 kg 추가","100–560 kg above 154 kg"]],
  ["power_brake",["경사에서 전원 차단 · 제동 있음","Power lost on a slope, brake on"]],["power_loss",["경사에서 전원 차단 · 제동 없음","Power lost on a slope, no brake"]],["brake_upper",["틀과 짐 위쪽을 고정하고 0.3~0.8 g 제동","0.3–0.8 g braking, frame and upper load lashed"]],["brake_lashed",["틀만 고정하고 제동","Braking, frame only lashed"]],["brake_loose",["고정 없이 제동","Braking, not lashed"]],
];
const name=(key:string,en:boolean)=>names[key]?.[en?1:0]??key;
const end=(c:Case,en:boolean)=>c.ok&&c.model==="steps"&&c.verdict==="stopped"?(en?"stopped at the entrance steps":"현관 계단 앞에서 멈춤"):pick(reasons[c.end],c.end,en);
// A run can stop for the right reason and still miss a limit on the way.
const broken=(c:Case,en:boolean)=>c.verdict==="failed"&&c.loss?(en?`wheel load lost for ${c.loss} ms · `:`바퀴 하중 ${c.loss} ms 끊김 · `):"";
const pick=(t:Text|undefined,key:string,en:boolean)=>t?.[en?1:0]??key;
const loadName=(id:string,en:boolean)=>{const l=loads.find(l=>l.id===id);return l?en?l.en:l.ko:id};
const minutes=(n:number,en:boolean)=>Math.floor(n/60)+(en?" min ":"분 ")+Math.round(n%60)+(en?" s":"초");
const most=(x:Span,digits:number)=>x?x.max.toFixed(digits):"—";

export default function Study1230({en,record:Record}:{en:boolean;record:(p:RecordProps)=>ReactNode}){
  const t=(ko:string,us:string)=>en?us:ko;
  const rate=useRate(en);
  const [active,setActive]=useState<string|null>(null);
  const [from,setFrom]=useState(sites[0]);
  const item=(id:string)=>({id:"v1230-"+id,active:active===id,onToggle:()=>setActive(active===id?null:id)});
  const w=groups.whole;
  const modelled=w.cases.filter(c=>c.model!=="typical").length;
  // A record appears once every planned case of it has run.
  const ran=(keys:string[])=>keys.filter(k=>groups[k].run===groups[k].planned);
  const trips=w.cases.filter(c=>c.src===from).sort((a,b)=>sites.indexOf(a.dst)-sites.indexOf(b.dst));
  const list=(keys:string[])=>{
    const rows=new Map<string,Case[]>();
    keys.flatMap(k=>groups[k].cases).forEach(c=>rows.set(c.scene,[...(rows.get(c.scene)??[]),c]));
    return [...rows];
  };
  const varied=ran(["people","rough","link"]),faults=ran(["stops","gate_faults"]);
  const deliver=varied.map(k=>groups[k]),halt=faults.map(k=>groups[k]);
  const sum=(p:Part[],k:"ok"|"planned")=>p.reduce((n,q)=>n+q[k],0);
  const gate=[mujoco,physx].map(q=>q.items);
  const cell=(b:Bench|undefined)=>b?b.passed+"/"+b.run:"—";
  const table=(keys:string[])=><table className={s.table}><thead><tr><th scope="col">{t("조건","Condition")}</th><th scope="col">{t("결과","Outcome")}</th><th scope="col">{t("끝난 이유","How it ended")}</th></tr></thead>
    <tbody>{list(keys).map(([scene,cases])=><tr key={scene}><th scope="row">{pick(scenes[scene],scene,en)}</th>
      <td>{cases.filter(c=>c.ok).length}/{cases.length}</td>
      <td>{[...new Set(cases.map(c=>(c.verdict==="failed"?t("실패 · ","Failed · "):"")+broken(c,en)+pick(reasons[c.end],c.end,en)))].join(", ")}</td></tr>)}</tbody></table>;
  return <>
    <header className={s.header}>
      <h4>{t("파워게이트로 이사 전 과정","Whole move with a power gate")}</h4>
      <p>{w.run?t("9개 단지 사이 72개 방향 · v1.2.30 · 2026.12.25","72 directions between nine sites · v1.2.30 · 25 Dec 2026"):t("v1.2.30 · 2026.12.24 · 72개 방향 시험은 진행 중","v1.2.30 · 24 Dec 2026 · trials for all 72 directions are still running")}</p>
    </header>
    {ran(["whole"]).length>0&&<Record {...item("whole")} engine="MuJoCo" title={t("출발 세대에서 도착 세대까지","From one home to the next")} status={t(`72개 방향 중 ${w.delivered}개 시뮬레이션 완주`,`${w.delivered} of 72 directions completed in simulation`)}>
      <dl className={s.facts}>
        <div><dt>{t("걸린 시간","Time")}</dt><dd>{w.time?minutes(w.time.min,en)+" ~ "+minutes(w.time.max,en):"—"}</dd></div>
        <div><dt>{t("의도하지 않은 접촉","Unintended contacts")}</dt><dd>{w.contacts}</dd></div>
        <div><dt>{t("짐이 가장 많이 밀린 거리","Largest load slip")}</dt><dd>{most(w.slip,2)} mm</dd></div>
        <div><dt>{t("최대 바퀴 토크","Peak wheel torque")}</dt><dd>{most(w.torque,2)} N·m</dd></div>
        <div><dt>{t("가장 큰 배치 오차","Largest placement error")}</dt><dd>{most(w.place,1)} mm</dd></div>
      </dl>
      <p>{t("로봇은 카메라와 LiDAR 측정값만으로 길을 정했습니다. 각 방향은 끊기지 않은 물리 기록 하나입니다.","The robot chose its way from camera and LiDAR readings alone. Each direction is one unbroken physics record.")}</p>
      <p>{t(`${modelled}개 방향은 실제 단지의 동, 현관, 앞마당 모양에서, 목동이나 잠실이 들어간 ${w.cases.length-modelled}개 방향은 대표 건물에서 시험했습니다. 은마 8동과 올림픽 318동은 현관이 계단이나 가파른 경사로뿐이라 로봇이 드나들 수 없습니다.`,`${modelled} directions ran in the shape of the actual buildings, entrances and forecourts. The ${w.cases.length-modelled} directions with Mokdong or Jamsil ran in a representative building. Eunma 8 and Olympic 318 have only steps or a steep ramp at the entrance, which the robot cannot use.`)}</p>
      <p><label>{t("출발 단지","Departure")} <select data-v1230-origin value={from} onChange={e=>setFrom(e.currentTarget.value)}>{sites.map(q=><option key={q} value={q}>{name(q,en)}</option>)}</select></label></p>
      <table className={s.table} data-v1230-routes><thead><tr><th scope="col">{t("도착 단지","Destination")}</th><th scope="col">{t("짐","Load")}</th><th scope="col">{t("결과","Outcome")}</th></tr></thead>
        <tbody>{trips.map(c=><tr key={c.dst}><th scope="row">{name(c.dst,en)}</th><td>{loadName(c.load,en)}</td>
          <td>{c.verdict==="delivered"?t("완주","Completed"):(c.verdict==="stopped"?t("안전 정지","Safe stop"):t("실패","Failed"))+" · "+broken(c,en)+end(c,en)} · {minutes(c.s,en)}</td></tr>)}</tbody></table>
    </Record>}
    <Record {...item("gate")} engine="MuJoCo · PhysX" title={t("파워게이트 상하차","Power gate loading and unloading")}
      status={"MuJoCo "+t(`짐 13종 중 ${gate[0].passed}종 통과`,`${gate[0].passed} of 13 loads passed`)+(gate[1]?" · PhysX "+t(`${gate[1].run}종 중 ${gate[1].passed}종 통과`,`${gate[1].passed} of ${gate[1].run} passed`):"")}>
      <p>{t("도로에서 올라가 적재함까지 들어갔다가 다시 내려오는 왕복입니다. 바퀴 하중이 1 ms라도 사라지거나 짐이 틀 위에서 10 mm 넘게 밀리면 통과로 세지 않았습니다. 두 엔진의 결과는 합치지 않았습니다.","Each run climbs from the road into the bed and comes back down. A run fails if any pod loses its road load for even 1 ms or the load moves more than 10 mm on its frame. The two engines are counted separately.")}</p>
      {gate[1]&&<p>{t("PhysX에서 떨어진 짐은 대부분 진입판 모서리를 넘을 때 바퀴 하중이 잠깐 끊겼습니다. PhysX의 바퀴는 눌리지 않는 단단한 물체라 두 엔진의 결과가 다릅니다. 실제 바퀴가 어느 쪽에 가까운지는 시제품으로 확인해야 합니다.","Most PhysX failures are brief losses of wheel load while crossing the edge of the entry plate. Wheels in PhysX are rigid and do not compress, so the two engines differ. A prototype has to show which one real wheels follow.")}</p>}
      <table className={s.table} data-v1230-gate><thead><tr><th scope="col">{t("짐","Load")}</th><th scope="col">{t("총중량","Total")}</th><th scope="col">MuJoCo</th><th scope="col">PhysX</th></tr></thead>
        <tbody>{gate[0].cases.slice().sort((a,b)=>b.kg-a.kg).map(c=>{
          const id=c.case.startsWith("BOX")?c.case:String(+c.case.slice(1)),p=gate[1]?.cases.find(q=>q.case===c.case);
          const text=(q:typeof c|undefined)=>!q?t("시험 안 함","Not run"):(q.ok?t("통과","Pass"):t("실패","Fail"))+" · "+(q.cause.includes("|")?t("게이트에 닿음 · ","touched the gate · "):"")+(q.loss?t("하중 소실 ","load lost ")+q.loss+" ms":q.torque.toFixed(2)+" N·m");
          return <tr key={c.case}><th scope="row">{loadName(id,en)}</th><td>{c.kg} kg</td><td>{text(c)}</td><td>{text(p)}</td></tr>})}</tbody></table>
      <table className={s.table} data-v1230-conditions><thead><tr><th scope="col">{t("바꾼 조건","Changed condition")}</th><th scope="col">MuJoCo</th><th scope="col">PhysX</th></tr></thead>
        <tbody>{conditions.filter(([k])=>k!=="items"&&mujoco[k]).map(([k,label])=><tr key={k}><th scope="row">{label[en?1:0]}</th><td>{cell(mujoco[k])}</td><td>{cell(physx[k])}</td></tr>)}</tbody></table>
      <p>{t("틀만 고정하면 키가 큰 짐이 제동 때 기울었습니다. 이사 전 과정에서는 틀 모서리와 짐 위쪽을 끈 여덟 줄로 함께 고정합니다.","With only the frame lashed, tall loads leaned under braking. In the whole move, eight straps hold both the frame corners and the upper part of the load.")}</p>
    </Record>
    <Record {...item("people")} engine="MuJoCo" title={t("사람·통신·정차 조건을 바꾼 이사","Moves with people, link faults and parking offsets")} status={t(`${sum(deliver,"planned")}건 중 ${sum(deliver,"ok")}건 완주`,`${sum(deliver,"ok")} of ${sum(deliver,"planned")} completed`)}>
      <p>{t("사람을 감지하면 멈추고 250 mm 이상 거리를 유지했는지 확인했습니다. 연결이 끊기면 그 자리에서 기다렸다가 이어 갔습니다.","Checks include stopping for people and keeping at least 250 mm away. When the link dropped, the robot waited in place and then went on.")}</p>
      {table(varied)}
    </Record>
    <Record {...item("stops")} engine="MuJoCo" title={t("멈춰야 하는 상황","Conditions that must stop the robot")} status={t(`${sum(halt,"planned")}건 중 ${sum(halt,"ok")}건이 정한 방식으로 끝남`,`${sum(halt,"ok")} of ${sum(halt,"planned")} ended as required`)}>
      <p>{t("멈춘 뒤 접촉이 없고 짐이 틀 위에 그대로 있어야 통과입니다. 안전 정지는 완주에 넣지 않았습니다.","A pass requires no contact and the load still resting on its frame. Safe stops do not count as completed moves.")}</p>
      {table(faults)}
    </Record>
    <Record {...item("hall")} engine="MuJoCo" title={t("사람과 마주친 좁은 통로","Meeting a person in a narrow corridor")} status={t(`${data.hall.length}건 중 ${data.hall.filter(r=>r.ok).length}건이 접촉 없이 거리 유지`,`${data.hall.filter(r=>r.ok).length} of ${data.hall.length} kept their distance without contact`)}>
      <table className={s.table}><thead><tr><th scope="col">{t("통로 폭 × 길이","Width × length")}</th><th scope="col">{t("짐","Load")}</th><th scope="col">{t("로봇의 판단","What the robot did")}</th><th scope="col">{t("사람과 거리","Distance")}</th></tr></thead>
        <tbody>{data.hall.map((r,i)=><tr key={i}><th scope="row">{r.width.toFixed(2)} × {r.length} m</th><td>{loadName(r.load,en)}</td>
          <td>{!r.entered?t("들어가지 않음","Did not enter"):(r.back>.1?t(`${r.back.toFixed(1)} m 후진`,`Backed out ${r.back.toFixed(1)} m`):t("벽 쪽으로 비켜섬","Moved to the wall"))+" · "+(r.through?t("통과","passed"):pick(reasons[r.end],r.end,en))}</td>
          <td>{r.entered&&r.gap!==null?Math.floor(1000*r.gap)+" mm":"—"}</td></tr>)}</tbody></table>
    </Record>
    <Record {...item("r2")} engine="MuJoCo" title={t("R2와 파워게이트 비교","R2 loader and power gate compared")} status={t("같은 가구의 상하차 왕복","Round trip with the same items")}>
      <table className={s.table} data-v1230-r2><thead><tr><th scope="col">{t("짐","Load")}</th><th scope="col">{t("R2 방식","R2 loader")}</th><th scope="col">{t("파워게이트","Power gate")}</th></tr></thead>
        <tbody>{gate[0].cases.filter(c=>data.r2.some(r=>"F"+r.load.padStart(3,"0")===c.case)).map(c=>{
          const all=data.r2.filter(r=>"F"+r.load.padStart(3,"0")===c.case),r=all.find(q=>q.truck==="1톤")??all[0];
          return <tr key={c.case}><th scope="row">{loadName(r.load,en)}</th><td>{r.truck==="1톤"?t("1톤","1-ton"):t("5톤만 가능","5-ton only")} · {r.s.toFixed(0)}{t("초","s")} · {Math.round(r.kg)} kg · {r.torque.toFixed(2)} N·m</td>
            <td>{c.ok?t("1톤","1-ton")+" · "+Math.round(c.s??0)+t("초","s")+" · ":t("실패 · ","Failed · ")}{Math.round(c.kg)} kg · {c.torque.toFixed(2)} N·m</td></tr>})}</tbody></table>
      <p>{t("R2 방식은 짐을 싣기 전후에 R2를 따로 내리고 싣는 76초가 더 필요합니다. R2의 부품 견적은 받지 않아 제작비를 비교할 수 없습니다. 파워게이트 제작·장착비는 240만~330만 원입니다.",inDollars("The R2 method needs another 76 s to deploy and stow the loader. R2 parts were never quoted, so build costs cannot be compared. Building and fitting the power gate costs ₩2,400,000–₩3,300,000.",rate))}</p>
    </Record>
    {server.length>0&&<Record {...item("server")} engine={t("앱 서버 · MuJoCo","App server · MuJoCo")} title={t("앱에서 시작한 이사","Moves started from the app")} status={t(`로봇 ${server.reduce((n,o)=>n+o.robots.length,0)}대 · 주문 ${server.length}건`,`${server.reduce((n,o)=>n+o.robots.length,0)} robots · ${server.length} orders`)}>
      <p>{t("앱이 쓰는 서버 요청으로 시뮬레이터 로봇을 등록하고 출발시켰습니다. 로봇마다 자기 주문의 단계와 짐 정보만 보고했는지 확인했습니다. 실물 로봇은 연결하지 않았습니다.","Simulated robots were paired and started through the same server requests the app uses. Each robot had to report only the steps and load of its own order. No physical robot was connected.")}</p>
      <table className={s.table}><thead><tr><th scope="col">{t("주문","Order")}</th><th scope="col">{t("로봇","Robots")}</th><th scope="col">{t("결과","Outcome")}</th></tr></thead>
        <tbody>{server.map(o=>{const [a,b]=o.route.split(":"),own=o.robots.every(r=>r.own_phases&&r.one_load_plan&&r.frame_matches_plan&&r.missed===0);
          return <tr key={o.case+o.order}><th scope="row">{name(a,en)} → {name(b,en)}</th><td>{o.robots.length}</td>
            <td>{o.trip==="completed"?t("완료","Completed"):o.case==="stop"?t("앱 정지 요청으로 멈춤","Stopped from the app"):o.trip} · {own?t("주문별 상태 일치","order states kept apart"):t("상태 불일치","state mismatch")}</td></tr>})}</tbody></table>
    </Record>}
    <Record {...item("open")} engine={t("현장 확인 필요","Needs field checks")} title={t("아직 확인하지 못한 것","What is still unconfirmed")} status={t("실물 제작 전 시험 필요","Tests needed before building")}>
      <p>{t("무거운 가구를 운반틀에 올리고 내리는 작업, 실제 승강기와 보행로 치수, 실제 카메라의 조명 변화, 파워게이트의 처짐과 틈은 시험하지 못했습니다. 침대와 매트리스는 9개 단지 모두, 높이 2.2 m 책장은 타워팰리스를 뺀 8개 단지의 승강기에 들어가지 않습니다.","Lifting heavy furniture onto and off the frame, real lift and path dimensions, lighting effects on real cameras, and the sag and gap of a real gate are untested. The bed and the mattress do not fit any of the nine lifts, and the 2.2 m bookcase fits only the one at Tower Palace.")}</p>
      <p>{t("진입판과 덮개판, 운반틀 센서는 제작 견적이 없습니다.","There are no quotes yet for the entry plate, the sill plate or the frame sensors.")}</p>
    </Record>
  </>;
}
