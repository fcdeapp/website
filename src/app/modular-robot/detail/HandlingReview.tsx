"use client";

import Image from "next/image";
import {useState} from "react";
import {Box,ChevronDown} from "lucide-react";
import data from "../../../../public/modular-robot/journey/handling-r2/review.json";
import s from "./designReview.module.css";

const base="/modular-robot/journey/handling-r2/";
const order=["travel","key","transfer","aboard","cartridge","track","pin"] as const;
const {matrix,nominalPeaks,stopped,lines}=data;
const n=(x:number)=>x.toFixed(1);
const drop=(id:number,arm:string)=>n(data.gravity.find(r=>r.pid===id&&r.arm===arm)!.downMm);
const v=lines["47"],w=lines["42"];
type View=typeof order[number];

function TipDrop({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [pid,setPid]=useState(47),[i,setIndex]=useState(50);
  const arms=[
    ["free",t("제동 없음","Unbraked"),"#b54814",""],
    ["passive",t("10 ms 뒤 제동","Brake after 10 ms"),"#212529","5 3"],
    ["zero_g",t("무중력 대조","Zero gravity"),"#486486","2 3"]
  ];
  const series=arms.map(([arm,label,colour,dash])=>({
    arm,label,colour,dash,values:data.gravity.find(g=>g.pid===pid&&g.arm===arm)!.downEvery5ms
  }));
  const x=(index:number)=>41+index*5.3, y=(d:number)=>48+d*.67;
  const aria=t("전원 차단 뒤 경과 시간","Time after cutoff");
  return <div className={s.dropPlot} data-drop-plot={pid}>
    <div>
      <h3>{t("모터를 끄면 끝쇠가 얼마나 내려갈까","How far does the tongue fall?")}</h3>
      <p>{t("한 줄을 올리다가 같은 위치와 속도에서 구동을 끊었습니다. 차단 순간을 0으로 두고 아래로 움직인 거리를 표시합니다. 음수는 관성으로 더 올라간 거리입니다.",
        "We cut the drive of one rising tongue from the same state in all three tests. Positive displacement is down. A negative reading means the tongue was still rising.")}</p>
      <div className={s.choices} role="group" aria-label={t("가구","Load")}>
        {[47,42].map(v=><button key={v} type="button" data-drop-case={v} onClick={()=>setPid(v)} aria-pressed={pid===v}>{v===47?t("65형 TV","65-inch TV"):t("워시타워","WashTower")}</button>)}
      </div>
      {series.map(g=><div key={g.arm} className={s.dropValue}>
        <span><i aria-hidden style={{borderColor:g.colour,borderTopStyle:g.arm==="free"?"solid":g.arm==="passive"?"dashed":"dotted"}}/>{g.label}</span>
        <strong data-drop-result={g.arm}>{g.values[i].toFixed(1)} mm</strong></div>)}
    </div>
    <div className={s.traceColumn}>
      <svg viewBox="0 0 322 196" role="img" aria-label={t("끝쇠의 수직 변위와 경과 시간","Tongue displacement over time")}>
        <text x={5} y={14}>mm ↓</text>
        {[-30,0,50,100,150,180].map(v=><g key={v}>
          <line x1={41} y1={y(v)} x2={306} y2={y(v)} stroke={v===0?"#959da4":"#e3e5e6"}/>
          <text x={32} y={y(v)+4} textAnchor="end">{v}</text>
        </g>)}
        {[0,50,100,150,200,250].map(v=><text key={v} x={x(v/5)} y={188} textAnchor="middle">{v}</text>)}
        <text x={306} y={14} textAnchor="end">{aria} (ms)</text>
        <line x1={x(i)} x2={x(i)} y1={24} y2={171} stroke="#7a7f85" strokeWidth={1.1}/>
        {series.map(g=><g key={g.arm}>
          <polyline points={g.values.map((d,j)=>x(j)+","+y(d)).join(" ")} stroke={g.colour} strokeDasharray={g.dash||undefined} fill="none" strokeWidth={2} strokeLinejoin="round"/>
          <circle cx={x(i)} cy={y(g.values[i])} r={3.7} fill={g.colour} stroke="white"/>
        </g>)}
      </svg>
      <label><input type="range" min={0} max={250} step={5} value={5*i} aria-label={aria} aria-valuetext={5*i+" ms"} onChange={e=>setIndex(Number(e.target.value)/5)}/><span>{5*i} ms</span></label>
      <small>{t("한 줄 시험 · 5 ms 간격 · 제동력은 가정값","Single-band simulation · 5 ms samples · Assumed brake force")}</small>
    </div>
  </div>;
}

export default function HandlingReview({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [view,select]=useState<View>("travel");
  const tabs:Record<View,[string,string,string,string,string]>={
    travel:[t("탈착 모듈","Loader"),t("짐을 감싸는 U자형 모듈","A loader that straddles the carrier"),
      t("평지에서 스스로 다가와 네 개의 결합쇠를 운반체 받침에 끼웁니다. 네 기둥이 운반체와 짐을 함께 올립니다. 적재함에 고정 장치를 달지 않습니다.",
        "The loader approaches on level ground, inserts four blades into the carrier and lifts it on four posts. The truck needs no fixed fittings."),
      t("모듈 자체 질량 가정","Assumed loader mass"),data.rigKg+" kg"],
    key:[t("결합쇠","Keys"),t("운반체 아래로 결합쇠 네 개를 넣습니다","Four sliding keys support the carrier"),
      t("모터가 작은 기어를 돌리면 맞물린 톱니가 결합쇠를 밀어냅니다. 내부를 보이려고 가이드와 덮개를 생략했습니다. 물리 시험에서는 구동력을 제한하고 결합쇠의 직선 운동을 계산했습니다.",
        "A pinion drives the rack under each blade. The guide and cover are hidden here. The physics model uses a force-limited linear actuator for each slide."),
      t("시험한 최대 삽입 이동량","Longest commanded stroke"),"182 mm"],
    transfer:[t("지지 전환","Transfer"),t("적재함이 하중을 받은 뒤 다리를 접습니다","Support before retraction"),
      t("좌우 롤러가 각각 120 N을 넘은 상태가 0.2초 이어지면 다리를 접습니다. 접는 동안 반력이 한쪽이라도 40 N 이하로 떨어지면 멈춥니다. 앞뒤를 차례로 점검합니다. 그림은 적재함을 잘라 본 모습입니다.",
        "Both rollers must sustain over 120 N each for 0.2 s. Retraction stops if either falls to 40 N or less. The front pair goes first. The truck is shown in cutaway."),
      t("롤러 한 곳의 최대 반력","Peak roller reaction"),n(nominalPeaks.peak_roller_N)+" N"],
    aboard:[t("회수","Retrieval"),t("다리와 바퀴도 함께 싣습니다","The whole loader rides inside"),
      t("적재함 안에서는 롤러가 모듈을 받칩니다. 하차할 때는 다리를 내려 지면 지지를 확인한 뒤 뒤로 움직입니다. 짐을 내려놓고 분리한 빈 모듈도 스스로 오르내리는지 따로 시험했습니다.",
        "The rollers support the loader inside. During unloading, it extends its legs and checks ground support before reversing farther. We also ran empty deployment and retrieval tests."),
      t("빈 모듈 왕복 시험","Empty round trips"),data.empty+" / "+(5-1)],
    cartridge:[t("이송부","Band drive"),t("모터가 끈의 끝쇠를 보냅니다","A driven tongue pays out the band"),
      t("보호틀과 가이드를 미리 장착합니다. 두 모터가 0.38초 간격으로 끝쇠를 보내고 권취기가 장력을 유지합니다. 끝쇠를 끌어 올리는 도중 동력이 끊기면 아래로 떨어질 수 있습니다.",
        "Protective frames and guides are fitted in advance. Two drives start 0.38 s apart, with reel tension during feed. A rising tongue can fall if power is lost."),
      t("TV용 끝쇠 낙하량 · 무제동 0.25초","TV tongue drop · 0.25 s unbraked"),drop(47,"free")+" mm"],
    track:[t("모서리","Guide"),t("보호틀을 따라 위를 건넙니다","A guided path over the load"),
      t("모서리 받침이 끈을 가구에서 띄웁니다. 위쪽 자유 구간은 끈의 무게와 장력으로 처짐을 계산합니다. 가이드 이탈, 꼬임과 실제 표면의 마찰은 추가 검증이 필요합니다.",
        "Corner saddles separate the band from the product. The upper span sags under gravity and tension. Derailment, twisting and real surface friction still need tests."),
      t("65형 TV · 최대 처짐","65-inch TV · Peak sag"),n(v.sag)+" mm"],
    pin:[t("잠금핀","Latch"),t("잠금핀이 힘을 받는지 확인합니다","Check that the pin carries load"),
      t("끝쇠에 핀을 밀어 넣고 이송 모터의 힘을 뺍니다. 핀이 당기는 힘을 버티면 권취기로 조입니다. 받침을 더 누르는 힘은 내부 압축력입니다. 실제 제품의 허용 눌림은 확인 전입니다.",
        "The pin enters the tongue and the feed drive disengages. Only a loaded pin permits tightening. Added pad load is internal compression. Product pressure limits remain unknown."),
      t("65형 TV · 핀 한 곳의 유지 반력","65-inch TV · Holding force per pin"),n(v.pin)+" N"]
  };
  const [label,title,caption,measure,value]=tabs[view];
  return <section id="handling" data-r2-review={data.revision} className={s.review} aria-labelledby="handling-title">
    <div className={s.heading}>
      <div><p>DEULSO &nbsp; / &nbsp; U0 &nbsp; / &nbsp; {data.revision}</p>
        <h2 id="handling-title">{t("가구 체결과 자체 상하차","Restraints and self-loading")}</h2></div>
      <span>{t("구간별 물리 모형 · 실물 검증 전","Segment simulations · Hardware untested")}</span>
    </div>
    <div className={s.choices} role="group" aria-label={t("상하차와 체결 구조","Loading and restraint views")}>
      {order.map(k=><button type="button" key={k} data-r2-part={k} aria-pressed={k===view} onClick={()=>select(k)}>{tabs[k][0]}</button>)}
    </div>
    <div className={s.split}>
      <div className={s.viewport} data-r2-view={view}>
        <Image key={view} unoptimized width={1440} height={936} className={s.still} src={base+view+".webp"} alt={t("설계 렌더 · ","Design render · ")+label}/>
      </div>
      <div className={s.copy} aria-live="polite" aria-atomic="true">
        <span className={s.count}><Box size={16} strokeWidth={1.55}/> 0{order.indexOf(view)+1} / {String(order.length).padStart(2,"0")}</span>
        <h3>{title}</h3><p>{caption}</p>
        <div className={s.value}><span>{measure}</span><strong>{value}</strong></div>
        <small>{t("Blender 설계 렌더 · ","Blender design still · ")}{data.engine}</small>
      </div>
    </div>
    <div className={s.findings}>
      <div><h3>{t("두 줄이 누르는 힘","Additional pad force")}</h3>
        <p>{t(`가구 ${Object.keys(lines).length}개 구성에서 두 줄을 체결하고 풀었습니다. 받침이 추가로 받은 힘은 65형 TV에서 ${n(v.padDelta)} N, 워시타워에서 ${n(w.padDelta)} N이었습니다. 더 무른 받침에선 워시타워의 변형량이 계산 범위를 벗어났습니다.`,
             `Both bands fastened and released on ${Object.keys(lines).length} load configurations. Added pad load was ${n(v.padDelta)} N for the 65-inch TV and ${n(w.padDelta)} N for the WashTower. Softer pads exceeded the model range with the WashTower.`)}</p></div>
      <div><h3>{t("차량에 따라 달라지는 결과","Vehicle compatibility")}</h3>
        <p>{t(`트럭 5종과 조합한 ${matrix.pairs}건 중 ${matrix.complete}건이 상하차를 완료했습니다. 높이가 부족한 ${matrix.header}건과 순정 리프트가 가로막는 ${matrix.gate}건은 제외했습니다. 문이 열린 정차 차량과 평탄하고 마른 바닥을 가정했습니다.`,
            `Of ${matrix.pairs} combinations with five trucks, ${matrix.complete} completed both directions. We excluded ${matrix.header} for headroom and ${matrix.gate} for interference with the factory gate. The truck was stopped with doors open on dry level ground.`)}</p></div>
      <div><h3>{t("감지와 제동이 필요한 이유","Why sensing and brakes matter")}</h3>
        <p>{t(`이상 조건에서 ${stopped.noContact}건은 접촉 없이, ${stopped.probeContact}건은 감지대가 닿아 정지했습니다. 감지대를 무력화하고 검사를 우회한 ${stopped.bypassCrash}건에서는 본체가 충돌했습니다. 별도 전원 차단 시험에서는 무제동 6건 모두 20 mm 넘게 내려갔습니다.`,
          `Under faults, ${stopped.noContact} stopped without contact and ${stopped.probeContact} after feeler contact. Disabling the feeler and bypassing its checks caused ${stopped.bypassCrash} crashes. All six unbraked power cuts exceeded 20 mm of drop.`)}</p></div>
    </div>
    <details className={s.more}><summary>{t("고장·하중 시험과 남은 검증","Faults, load transfer and limitations")}<ChevronDown size={17}/></summary>
      <TipDrop en={en}/>
      <div className={s.findings}>
        <div><h3>{t("두 풀리의 응답 지연","Drive latency")}</h3>
          <p>{t(`기본 조건에서 풀리 한 곳의 최대 요구 토크는 ${data.cord.maxDemandNm.toFixed(3)} N·m였습니다. TV와 워시타워에서 명령을 0.5 ms 늦추면 두 건 모두 완료했지만 2·4·12 ms로 늦추면 여섯 건 모두 중단됐습니다.`,
             `Peak nominal demand was ${data.cord.maxDemandNm.toFixed(3)} N·m per pulley. Both the TV and WashTower finished with a 0.5 ms delay. All six runs at 2, 4 and 12 ms stopped.`)}</p></div>
        <div><h3>{t("적재함 높이 변화","Truck suspension")}</h3>
          <p>{t(`적재함이 아래위로 움직이는 모형에서 기존 제어는 ${data.heave.before} / ${data.heave.pairs}건을 마쳤습니다. 거리 센서 두 개로 수평을 맞추고 하중을 서서히 넘기자 ${data.heave.after} / ${data.heave.pairs}건이 완료됐습니다. TV와 워시타워에 각각 세 가지 강성을 가정했습니다. 실제 차량의 강성은 모릅니다.`,
             `On a vertically compliant floor, ${data.heave.before} of ${data.heave.pairs} trials finished before the change and ${data.heave.after} after adding two range gauges and gradual load transfer. We assumed three stiffnesses each for the TV and WashTower. The truck was not measured.`)}</p></div>
        <div><h3>{t("센서가 가려질 때","Sensor occlusion")}</h3>
          <p>{t(`후방 센서를 보강재 아래로 옮겼습니다. 설계도에서 ${data.geometry.clear}개의 광축을 점검했습니다. 높이 센서 한쪽의 신호가 끊기거나 두 값이 어긋난 ${data.heave.gradeStops}건은 모두 정지했습니다. 실제 시야각과 반사율은 확인 전입니다.`,
             `We moved the aft sensor below the beam and checked ${data.geometry.clear} optical axes in CAD. All ${data.heave.gradeStops} trials with a missing or conflicting grade reading stopped. Real fields of view and reflectivity remain untested.`)}</p></div>
        <div><h3>{t("잠금 전 끝쇠","Before latching")}</h3>
          <p>{t(`워시타워 끝쇠는 모터를 끄고 0.25초 뒤 ${drop(42,"free")} mm 떨어졌습니다. 별도 제동이 10 ms 뒤 작동하는 모형에서는 ${drop(42,"passive")} mm였습니다.`,
              `After 0.25 s the WashTower tongue fell ${drop(42,"free")} mm. An assumed independent brake acting after 10 ms limited this to ${drop(42,"passive")} mm.`)}</p></div>
        <div><h3>{t("승강축 정지 유지","Post retention")}</h3>
          <p>{t("같은 여섯 상태에서 승강축 제동 지연을 바꿨습니다. 1.8초 관찰 기준을 충족한 횟수입니다.","We varied brake delay from six matched states. Counts show retention over 1.8 s.")}</p>
          {data.brakeLoss.map(a=><p key={a.brake}>{a.brake==="free"?t("제동 없음","Unbraked"):a.brake} · {a.retained} / {a.total}</p>)}</div>
        <div><h3>{t("남은 검증","Open work")}</h3>
          <p>{t("준비된 보호틀과 정렬된 차량을 썼습니다. 보호틀 장착과 문 조작, 운송 중 고정, 연속 자율 이사와 실물 안전성은 검증 전입니다. R2 비용은 이 페이지의 예산에 포함되지 않았습니다.","Trials start with fitted guides and aligned vehicles. Fitting, door operation, road restraints, complete autonomous moves and physical safety remain unverified. R2 costs are excluded above.")}</p>
          <p><a href={base+"review.json"} download>{t("시험 요약 내려받기","Download test summary")} (JSON)</a></p></div>
      </div>
    </details>
  </section>;
}
