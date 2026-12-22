"use client";

import Image from "next/image";
import {useState} from "react";
import {ArrowUpRight, Box, ChevronDown} from "lucide-react";
import data from "../../../../public/modular-robot/journey/handling-r3/review.json";
import strip from "./floorStrip.json";
import s from "./designReview.module.css";
import p from "./directHandling.module.css";

const base="/modular-robot/journey/handling-r3/";
const {items,trucks,summary:a,matrix,cutoff}=data;
const recovered=data.cancel.filter(q=>q.primary);
const guard=data.cancel.filter(q=>!q.primary);
const walls=data.walls.filter(q=>q.state==="EXPANSION_LANE"&&!q.contacts);
const okPads=data.seat.filter(q=>q.outcome==="OK").length;
const count=(name:string)=>matrix.filter(r=>r.result===name).length;
const proof=cutoff.find(c=>c.key==="truck_042_5_to_front")!;
const reserve=(n:number)=>cutoff.filter(t=>t.spring[n].lost===0&&!t.spring[n].floor&&!t.spring[n].other).length;
const n=(x:number,k=1)=>x.toFixed(k);
const bumps=strip.rows.filter(r=>r.rise>0);
const smooth=strip.rows.filter(r=>!r.rise&&r.name!=="lost_strip");
const views=["grip","stand","handover","stowed"] as const;
type Tab=(typeof views)[number];

export default function DirectHandling({en}:{en:boolean}){
  const [view,change]=useState<Tab>("grip");
  const [slack,select]=useState(1);
  const t=(ko:string,eng:string)=>en?eng:ko;
  const name=(x:{ko:string;en:string})=>en?x.en:x.ko;
  const here=(key:string)=>"/modular-robot/?"+(en?"lang=en&":"")+"cycle="+key+"#auto-pickup";
  const choices:Record<Tab,string[]> = {
    grip:[t("네 곳 지지","Supports"),t("가구는 그대로 둡니다","Start with the furniture as it is"),
      t("로봇이 폭을 넓혀 양옆으로 들어갑니다. 틈을 확인하고 아래 받침을 넣은 뒤 패드로 가구를 잡습니다. 네 받침의 하중을 확인해야 바퀴가 움직입니다.",
        "The robot spreads the rails and approaches from both sides. It checks the gap, inserts four blades and closes the pads. Travel requires a load reading on every blade."),
      t("워시타워를 든 로봇의 폭","Robot width carrying a WashTower"),n(data.carry.dims[0],0)+" mm","floor_042"],
    stand:[t("TV 스탠드","TV stand"),t("화면을 피해서 잡기","Keep clear of the screen"),
      t("스탠드 밑으로 얇은 받침 끝을 넣고 위 패드로 누릅니다. 화면에 닿으면 실패입니다. 모델에서 틈은 1.4 mm입니다. 평지에서는 통과했지만 0.4 mm 높이의 돌기를 놓쳐 받침이 부딪혔습니다.",
        "The thin leading edge slides under the stand and a pad closes above. Contact with the display fails the test. The modeled gap is 1.4 mm. The blade cleared a flat floor but struck a 0.4 mm bump."),
      t("받침 맨 앞쪽 설계 두께","Leading edge thickness"),"0.75 mm","floor_047"],
    handover:[t("자체 상하차","Self-loading"),t("로봇 안에서 지지점 바꾸기","Transfer support on the robot"),
      t("네 다리로 올라가 앞 롤러부터 적재함을 짚습니다. 새 지지점에 힘이 실리고 이전 지지점의 힘이 줄어야 다리를 접습니다. 내릴 때는 순서가 반대입니다. 트럭에는 부품을 붙이지 않습니다.",
        "The legs raise the frame. Deck rollers take weight before each pair of legs retracts. Unloading reverses the support sequence. There are no truck attachments."),
      t("앞뒤 지지 전환 · 왕복 1회","Support transfers per round trip"),String(data.runs.find(r=>r.key==="truck_042_5")?.transfers??"–"),"truck_042_5"],
    stowed:[t("접은 모습","Stowed"),t("가구에 남는 부품 없이 회수","Leave no fittings behind"),
      t("가구를 내려놓고 접촉력이 빠진 다음 패드와 받침을 빼고 물러납니다. 장치를 접어도 좁은 현관이나 복도에서는 통과가 어려울 수 있습니다.",
      "With the load back on the floor, the pads and blades release. The machine backs clear and retracts. The stowed envelope may still exceed doorway and corridor limits."),
      t("접었을 때 폭 × 길이 × 높이","Stowed width × length × height"),data.compact.dims.map(x=>n(x,0)).join(" × ")+" mm","floor_042"]
  };
  const [label,title,description,kpi,measure,key]=choices[view];
  const reason:Record<string,string>={DOOR_WIDTH:t("폭","Width"),HEADER:t("높이","Height"),FACTORY_TAILGATE:t("리프트","Lift"),PENDING:t("확인 중","Pending")};
  const phase:Record<string,string>={
    floor_042_verify:t("워시타워 · 지상","WashTower · raised"),floor_047_verify:t("TV · 지상","TV · raised"),
    floor_096_gap_test:t("피아노 · 받침 전","Piano · pads only"),floor_096_verify:t("피아노 · 받침 후","Piano · supported"),
    truck_042_5_to_front:t("워시타워 · 상차 높이","WashTower · elevated"),truck_042_5_aboard:t("워시타워 · 적재함","WashTower · aboard")
  };
  const action=(k:string)=>k==="OK"?t("완료","Delivered"):k==="UNEXPECTED_CONTACT"?t("접촉","Hit"):t("삽입 전 정지","Stopped");
  const testCounts=[
    [t("초기 위치·질량·마찰·센서 오차","Initial pose, mass, friction and sensor variations"),a.vary,a.varyN],
    [t("물리 계산 간격 0.25 ms","0.25 ms time step"),a.fine,a.fineN],
    [t("초기 탄성 패드 · 내부 간섭 포함","Initial compliant pads · interference counted"),a.compliance,a.complianceN],
    [t("패드 뒤에 17 mm 공간을 둔 재시험","Retest with a 17 mm pad recess"),okPads,data.seat.length]
  ] as const;
  return <section id="handling" className={s.review} data-r3-review={data.revision} aria-labelledby="direct-title">
    <div className={s.heading}>
      <div><p>DEULSO &nbsp; / &nbsp; {data.revision} &nbsp; / &nbsp; {data.engine}</p>
        <h2 id="direct-title">{t("사전 장착 없이 가구 잡기","Pickup without pre-fitted parts")}</h2></div>
      <span>{t("물리 시뮬레이션 · 실물 사용 불가","Simulation · No hardware clearance")}</span>
    </div>
    <div className={s.choices} role="group" aria-label={t("자동 인수 장치","Pickup mechanism")}>
      {views.map(q=><button key={q} type="button" data-r3-part={q} aria-pressed={view===q} onClick={()=>change(q)}>{choices[q][0]}</button>)}
    </div>
    <div className={s.split}>
      <div className={s.viewport} data-r3-design={view}>
        <Image key={view} width={1440} height={936} className={s.still} unoptimized src={base+view+".webp"} alt={t("로봇 단독 설계도 · ","Robot-only design view · ")+label}/>
      </div>
      <div className={s.copy} aria-live="polite">
        <span className={s.count}><Box size={16} strokeWidth={1.6}/> 0{views.indexOf(view)+1} / 04</span>
        <h3>{title}</h3><p>{description}</p>
        <div className={s.value}><span>{kpi}</span><strong>{measure}</strong></div>
        <small>{t("설계 렌더 · 가구와 트럭은 생략","Design still · Load and truck omitted")}</small>
        <a className={p.replay} href={here(key)}>{t("이 장치의 동작 기록 보기","Replay the mechanism")} <ArrowUpRight size={15}/></a>
      </div>
    </div>
    <div className={s.findings}>
      <div><h3>{t("평지 인수와 배치","Floor handling")} · {a.floor+a.goals}/{a.floorN+a.goalsN}</h3>
        <p>{t(`11개 구성에서 뒤로 0.6, 1.0, 1.4 m 옮겼습니다. 시작부터 해제와 회수까지 한 번에 계산했습니다. 최종 배치 오차는 최대 ${n(Math.max(a.floorMax,a.goalsMax),2)} mm였습니다.`,
          `Each of 11 loads moved back 0.6, 1.0 and 1.4 m. Pickup, transport, release and recovery ran on one clock. Maximum placement error was ${n(Math.max(a.floorMax,a.goalsMax),2)} mm.`)}</p></div>
      <div><h3>{t("트럭 왕복","Truck round trips")} · {a.truck}/{a.total}</h3>
        <p>{t(`55조합 중 치수를 통과한 ${a.attempted}건을 시험했습니다. 정차한 차량의 열린 적재함에 올랐다가 같은 자리로 내려와 1 m 옮겼습니다. 주행 중 고정과 문 개폐는 제외했습니다.`,
          `Of 55 pairs, ${a.attempted} passed the fit screen and ran. Each returned from the same stationary truck to a 1 m placement target. Doors were open. Road restraints were outside the test.`)}</p></div>
      <div><h3>{t("제작 전 확인 사항","Before any build")}</h3>
        <p>{t(`로봇 질량은 모델에서 ${n(a.module)} kg입니다. 고정 위치는 가구별로 정했습니다. 독립형 가구와 평탄한 바닥이 필요합니다. 실내 통과, 설비 분리, 매트리스 변형과 표면 손상은 미검증입니다.`,
          `Modeled machine mass is ${n(a.module)} kg. Grasp presets assume a known, freestanding item and clear level floor. Indoor routing, disconnecting services, mattress deformation and surface damage are untested.`)}</p></div>
    </div>
    <div className={p.hazard}>
      <h3>{t("상차 중 정전 시 낙하 위험","Drop hazard during power loss")}</h3>
      <p>{t(`워시타워를 들어 올린 직후 모터와 제동력이 사라지면 모형에서 0.5초 동안 ${n(proof.off)} mm 내려갔습니다. 전원이 유지된 운반 결과만으로 실제 상하차를 허용할 수 없습니다.`,
        `Without drive or braking, the raised WashTower dropped ${n(proof.off)} mm in 0.5 s. Powered trials cannot establish safe use.`)}</p>
    </div>
    <details className={s.more} data-r3-fit="">
      <summary>{t("가구별로 가능한 트럭 조합","Truck fit by item")}<ChevronDown size={17}/></summary>
      <p className={p.note}>{t(`폭 ${count("DOOR_WIDTH")}건, 높이 ${count("HEADER")}건, 순정 리프트 간섭 ${count("FACTORY_TAILGATE")}건은 진입 전에 제외했습니다. 완료를 누르면 해당 기록을 재생할 수 있습니다.`,
        `Width ruled out ${count("DOOR_WIDTH")}, height ${count("HEADER")}, and factory lift interference ${count("FACTORY_TAILGATE")}. Select a completed trial for its replay.`)}</p>
      <span className={p.scrollCue}>{t("옆으로 밀어 차량 5종 모두 보기","Swipe to see all five vehicles")} →</span>
      <div className={p.scroll} tabIndex={0} role="region" aria-label={t("트럭별 55조합","55 load and vehicle pairs")}><table>
        <thead><tr><th scope="col">{t("가구","Item")}</th>{trucks.map(q=><th scope="col" key={q.index}>{name(q)}</th>)}</tr></thead>
        <tbody>{items.map(x=><tr key={x.id}><th scope="row">{name(x)}</th>{trucks.map(y=>{
          const why=matrix.find(m=>m.id===x.id&&m.slot===y.index)!.result;
          const run=data.runs.find(m=>m.id===x.id&&m.truck===y.index);
          return <td key={y.index} data-fit-result={why}>{why==="OK"&&run?<a href={here(run.key)} aria-label={name(x)+" · "+name(y)+" · "+t("완료 기록","completed run")}>{t("완료","Replay")} ↗</a>:reason[why]??t("중단","Stopped")}</td>
        })}</tr>)}</tbody>
      </table></div>
    </details>
    <details className={s.more} data-r3-retention="">
      <summary>{t("전원을 끊었을 때의 접촉 변화","Retention after power loss")}<ChevronDown size={17}/></summary>
      <p className={p.note}>{t("기록 속 같은 자세에서 전원을 끊고 로봇 안에서 스프링을 눌러 둔 채 구동축이 이미 잠겨 있다고 가정했습니다. 유격에 따른 2초 동안의 하강량과 접점 이탈 시간을 비교합니다. 잠금이 걸리는 동작 자체와 부품 수명은 검증하지 않았습니다.",
        "Each test branches from the same recorded state with an already locked input shaft and preloaded springs. Compare two-second drop and contact loss at different amounts of play. Engagement and fatigue remain untested.")}</p>
      <div className={s.choices} role="group" aria-label={t("구동부 유격","Mechanical play")}>
        {proof.spring.map((x,i)=><button type="button" key={i} aria-pressed={i===slack} onClick={()=>select(i)}>{x.slack} mm</button>)}
      </div>
      <p className={p.note} aria-live="polite">{t("접점을 모두 유지한 조건","All contacts retained")} <b data-r3-held="">{reserve(slack)} / {cutoff.length}</b></p>
      <div className={p.scroll+" "+p.drop} tabIndex={0} role="region" aria-label={t("정전 조건","Unpowered conditions")}><table>
        <thead><tr><th>{t("시험 시점","Condition")}</th><th>{t("최대 하강","Peak drop")} (mm)</th><th>{t("접점 이탈","Contact loss")} (ms)</th></tr></thead>
        <tbody>{cutoff.map(x=><tr key={x.key}><th scope="row">{phase[x.key]}</th><td>{n(Math.max(x.spring[slack].drop,0),3)}</td><td>{n(x.spring[slack].lost)}</td></tr>)}</tbody>
      </table></div>
      <p className={p.note}>{t("접촉 여부만 비교합니다. 하중 분담이나 실제 낙하 방지 성능을 입증하지 않습니다. 피아노 인수 직전에는 옆 패드 네 곳만 사용합니다.","This comparison checks contact presence only. It does not establish load share or anti-drop safety. Only the four side pads are engaged before inserting blades under the piano.")}</p>
    </details>
    <details className={s.more} data-r3-cancel="">
      <summary>{t("짐을 든 채 멈췄을 때","Stopping with a raised load")}<ChevronDown size={17}/></summary>
      <p className={p.note}>{t(`정상 전원이 남아 있는 고장 시험 중 짐이 공중에 남은 ${recovered.length}건을 다시 실행했습니다. 고장 시점까지 원래의 상태와 센서·모터 기록을 대조했습니다. 목적지 운반은 모두 실패입니다.`,
        `We repeated all ${recovered.length} powered failures that stopped with loads in the air. State, sensor and command traces matched through the triggering fault. Every delivery still failed.`)}</p>
      <div className={p.checks}>
        <div><span>{t("원위치에 내려놓고 집게 회수","Set down at origin and release")}</span><b>{recovered.filter(x=>x.restored).length} / {recovered.length}</b></div>
        <div><span>{t("그중 로봇까지 완전히 분리","Also backed clear")}</span><b>{recovered.filter(x=>x.withdrawn).length} / {recovered.length}</b></div>
        <div><span>{t("뒤가 막혀 가구 옆에서 정지","Released but rear path blocked")}</span><b>{recovered.filter(x=>x.restored&&!x.withdrawn).length} / {recovered.length}</b></div>
      </div>
      <p className={p.note}>{t(`바닥을 확인하지 못하거나 상승 상태에서 후진까지 막힌 추가 ${guard.length}건 중 ${guard.filter(x=>!x.restored).length}건은 짐을 내려놓지 못했습니다. 사람이 없어도 항상 복구할 수 있는 상태는 아닙니다.`,
        `In ${guard.filter(x=>!x.restored).length} of ${guard.length} additional trials with no floor reading or blocked elevated retreat, the load remained raised. Unassisted recovery remains incomplete.`)}</p>
    </details>
    <details className={s.more} data-r3-strip="">
      <summary>{t("TV 받침이 바닥에 걸리는 조건","When the TV blade hits the floor")}<ChevronDown size={17}/></summary>
      <p className={p.note}>{t(`평지 재생과 별도로 같은 TV와 바닥을 두 방식으로 시험했습니다. 기존 센서 검사에 받침이 지나갈 바닥을 ${strip.pitch_mm} mm 간격으로 읽는 단계를 추가했습니다. 각 쌍은 같은 위치에서 시작했습니다.`,
        `In a separate paired TV test, we added a floor scan at ${strip.pitch_mm} mm intervals along the blade path. Both methods started in the same pose on the same surface.`)}</p>
      <div className={p.checks}>
        <div><span>{t("돌기가 있을 때 접촉 · 기존","Bump contacts · original")}</span><b>{bumps.filter(r=>r.hitA).length} / {bumps.length}</b></div>
        <div><span>{t("돌기가 있을 때 접촉 · 추가 검사","Bump contacts · extra scan")}</span><b>{bumps.filter(r=>r.hitB).length} / {bumps.length}</b></div>
        <div><span>{t("평지에서 두 방식 모두 배치와 회수 완료","Flat trials completed by both")}</span><b>{smooth.filter(r=>r.previous==="OK"&&r.extra==="OK").length} / {smooth.length}</b></div>
      </div>
      <div className={p.scroll+" "+p.drop} tabIndex={0} role="region" aria-label={t("돌기별 결과","Bump trials")}><table>
        <thead><tr><th scope="col">{t("높이 × 폭 × 길이","H × W × L")} (mm)</th><th scope="col">{t("기존","Original")}</th><th scope="col">{t("추가 검사","Extra scan")}</th></tr></thead>
        <tbody>{bumps.map(q=><tr key={q.name}><th scope="row">{q.rise} × {q.width} × {q.length}</th><td>{action(q.previous)}</td><td>{action(q.extra)}</td></tr>)}</tbody>
      </table></div>
      <p className={p.note}>{t("추가 검사는 0.2 mm 돌기 앞에서도 멈췄습니다. 폭 0.45 mm의 작은 돌기는 측정선 사이에 있어 두 방식 모두 놓쳤습니다. 정지는 운반 성공에 포함하지 않았습니다.",
        "The extra scan also stopped at a 0.2 mm bump. Both methods missed a 0.45 mm wide spot between rays. Stops do not count as deliveries.")}</p>
      <p className={p.note}>{t(`추가 센서값 한 개를 누락한 별도 조건에서는 삽입 전에 멈췄습니다. 높이 차이 기준 ${strip.threshold_mm} mm, 거리 오차 ±${strip.range_error_um} μm는 시험 가정입니다. 실제 센서와 바닥에서 확인해야 합니다.`,
        `One missing return also stopped insertion in a separate test. The ${strip.threshold_mm} mm threshold and ±${strip.range_error_um} μm range error are simulation assumptions awaiting physical tests.`)}</p>
    </details>
    <details className={s.more} data-r3-limits="">
      <summary>{t("추가 시험과 실패 조건","Additional trials and failures")}<ChevronDown size={17}/></summary>
      <div className={p.checks}>{testCounts.map(([title,ok,total])=><div key={title}><span>{title}</span><b>{ok} / {total}</b></div>)}</div>
      <p className={p.note}>{t(`센서 가림, 기구 걸림, 미끄럼 등 이상 조건 ${a.faultN}건 중 ${a.stopped}건에서 운반이 끝나지 않았습니다. 이 중 금지 접촉은 ${a.contact}건입니다. 멈춘 뒤에도 하중이 남을 수 있습니다. 중단을 회수 완료로 세지 않았습니다.`,
        `Of ${a.faultN} injected faults including occlusion, jams and slip, ${a.stopped} did not finish. Forbidden contact occurred in ${a.contact}. A stop can leave the machine loaded and never counts as recovery.`)}</p>
      <p className={p.note}>{t(`기본 모형은 단단한 패드입니다. 별도 탄성 패드 시험 중 ${a.selfClashes}건에서 패드와 지지대가 겹쳐 탈락했습니다. 뒤쪽을 비우고 다시 시험해도 무른 패드로는 일부 가구를 고정할 수 없었습니다.`,
        `The primary model uses stiff pads. In a separate sweep, ${a.selfClashes} trials failed due to internal pad interference. After adding clearance, softer pads still failed to secure some loads.`)}</p>
      <p className={p.note}>{t(`워시타워 옆 벽 시험 한 건은 시작부터 로봇과 벽이 겹쳐 실패했습니다. 벽을 떨어뜨려 다시 배치한 ${data.walls.length}건에서는 좁은 ${walls.length}건을 펼치기 전에 차단했습니다. 나머지 ${data.walls.filter(q=>q.state==="OK").length}건은 운반을 마쳤습니다.`,
        `One WashTower trial began with a wall overlap and failed. In ${data.walls.length} additional layouts with initial clearance, ${walls.length} were rejected before expansion and ${data.walls.filter(q=>q.state==="OK").length} completed.`)}</p>
      <p className={p.note}>{t("R3 전장·전원·배선과 조립 치수는 실물 검증 전입니다. 이 페이지의 이전 비용표에 포함되지 않습니다.","Electrical, power, harness and assembly design remain unverified. The previous budget excludes R3.")}</p>
      <a href={base+"review.json"} download className={p.replay}>{t("조건별 시험 요약 내려받기","Download trial summaries")} · JSON</a>
    </details>
  </section>
}
