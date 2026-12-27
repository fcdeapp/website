"use client";

import {useState} from "react";
import Image from "next/image";
import {Box, ChevronDown, Image as Still, Rotate3D} from "lucide-react";
import AssemblyViewport from "./AssemblyViewport";
import r from "../_data/hardware-r1.json";
import s from "./designReview.module.css";

const base="/modular-robot/journey/hardware1226/";
const {fit,electronics,visibility,structural}=r;
const order=["carrier","pod","joint","under","box","wiring","pickup"] as const;
type View=typeof order[number];
const n=(x:number)=>x.toLocaleString("en-US");
export default function DesignReview({en}:{en:boolean}) {
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [view,choose]=useState<View>("carrier");
  const [spin,enable]=useState(false);
  const [board,pick]=useState(0);
  const tabs:Record<View,[string,string,string,string,string]>={
    carrier:[t("전체","Carrier"),t("네 모듈이 두 레일을 받칩니다","Four pods carry two rails"),
      t("좌우 바퀴를 따로 구동하는 포드 네 대가 한 세트입니다. 두 레일 사이에 센서와 제동 상태를 읽는 전장함을 추가했습니다.",
        "Each pod drives its two wheels independently. A new cassette between the rails collects sensor and holding status."),
      t("구동축 · 잭","Wheel drives · jacks"),t("8축 · 4개","8 axes · 4 jacks")],
    pod:[t("포드 내부","Pod"),t("좌우 구동계를 분리했습니다","Two drives in each pod"),
      t("덮개를 열고 위에서 본 배치입니다. 지름 100mm 바퀴와 230mm 윤거를 유지하고 42mm 사각 모터 후보와 감속기, 축, 고정판의 공간을 확인했습니다.",
        "The top covers are hidden. The layout retains 100 mm wheels on a 230 mm track and checks a 42 mm square motor envelope, gearbox, shaft and mounting foot."),
      t("모터 후보","Motor candidate"),"42BLF02AG · 27:1"],
    joint:[t("구면 받침","Joint"),t("레일과 기울기 축을 분리합니다","A fixed seat over a tilting pod"),
      t("넓은 평판이 기울면서 레일을 파고들던 부분에 구면 받침을 넣었습니다. 분해도는 간격을 벌린 모습입니다. 이탈 방지와 접촉압은 실물 확인이 필요합니다.",
        "A spherical support replaces the tilting plate that intersected the rail. This is an exploded view. Retention and bearing pressure need physical tests."),
      t("추가 정적 검사","Additional static checks"),t(`${fit.extra}개 자세`,`${fit.extra} poses`)],
    under:[t("레일 하부","Underside"),t("타이어가 올라오는 자리를 비웠습니다","A contoured relief above each tyre"),
      t("포드를 숨긴 하부 모습입니다. 바퀴의 조향과 기울기를 함께 고려해 레일 밑면의 깊이를 달리 깎고 포드 외피의 모서리를 줄였습니다.",
        "With the pods hidden, the underside shows variable-depth tyre clearances for simultaneous steering and tilt. The pod corners are also trimmed."),
      t("같은 조합에서 간섭","Overlaps in matched checks"),t(`${fit.before}건 → ${fit.after}건`,`${fit.before} → ${fit.after}`)],
    box:[t("전장함","Enclosure"),t("고정 상태와 관측 시점을 따로 읽습니다","Separate boards for holding and timing"),
      t("윗덮개와 기판을 띄워 장착 위치를 보여줍니다. 바퀴·잭의 고정 신호와 센서 수신 신호를 확인하는 시험대용 입력 기판 두 장입니다.",
        "This exploded view shows the lid and both input boards. They monitor wheel and jack holding feedback and sensor acquisition timing on a bench."),
      t("기판 한 장","Each PCB"),electronics.sizeMm.join(" × ")+" mm"],
    wiring:[t("배선","Wiring"),t("기판에서 나오는 첫 굽힘","Cable exits at the board"),
      t("덮개를 숨기고 커넥터와 전선이 처음 꺾이는 자리만 표시했습니다. 회전부를 지나 전원과 센서에 닿는 전체 배선은 미확정입니다.",
        "The lid is hidden to expose plugs and the first cable bends. Routing through the rotating joints and onward to the equipment remains open."),
      t("커넥터","Connectors"),t(`${electronics.bends}곳`,String(electronics.bends))],
    pickup:[t("TV 인수","Pickup"),t("가구를 받기 직전의 간격","Clearance before lifting"),
      t(`F050 TV와 보호 포장의 모형입니다. 받침 위 간격은 ${fit.pickupGap}mm입니다. 잭을 ${fit.lift}mm 올린 별도 정적 자세에서 네 발은 바닥에서 ${fit.clearance}mm 떨어집니다.`,
        `The F050 TV package sits ${fit.pickupGap} mm above the pads. In a separate static pose, a ${fit.lift} mm jack extension raises its four feet ${fit.clearance} mm from the floor.`),
      t("모델상 포장 포함 질량","Modelled load"),"11.526 kg"]
  };
  const [label,title,caption,metric,value]=tabs[view];
  const idx=order.indexOf(view);
  return <section id="design-1225" className={s.review} aria-labelledby="design-title" data-review={r.revision}>
    <div className={s.heading}>
      <div><p>DEULSO &nbsp; / &nbsp; U0 &nbsp; / &nbsp; {r.revision}</p>
        <h2 id="design-title">{t("운반체와 전장 설계","Carrier and electronics")}</h2></div>
      <span>{t("설계 검토 중 · 제작 보류","Design review · Fabrication on hold")}</span>
    </div>
    <div className={s.choices} role="group" aria-label={t("부품 보기","Select a view")}>
      {order.map(k=><button key={k} type="button" aria-pressed={k===view} onClick={()=>choose(k)} data-part={k}>{tabs[k][0]}</button>)}
    </div>
    <div className={s.split}>
      <div className={s.viewport} data-view={view} data-spin={spin}>
        {spin?<AssemblyViewport id={"R1-"+view} en={en} background="gray"/>:
          <Image unoptimized width={1440} height={936} className={s.still} src={base+view+".webp"} alt={t("설계 렌더 · ","CAD render · ")+label}/>}
        <button className={s.mode} onClick={()=>enable(!spin)} type="button" aria-pressed={spin}>
          {spin?<Still size={16}/>:<Rotate3D size={17}/>}
          {spin?t("렌더 이미지","Still render"):t("3D로 돌려보기","Rotate in 3D")}
        </button>
      </div>
      <div className={s.copy} aria-live="polite" aria-atomic="true">
        <span className={s.count}><Box size={16} strokeWidth={1.55}/> 0{idx+1} / 07</span>
        <h3>{title}</h3>
        <p>{caption}</p>
        <div className={s.value}><span>{metric}</span><strong>{value}</strong></div>
        <small>{spin?t("드래그로 회전 · 일부 내부 부품 생략","Drag to rotate · Some internal parts omitted"):t("Blender 설계 렌더 · 정지 자세","Blender CAD render · Static view")}</small>
      </div>
    </div>
    <div className={s.findings}>
      <div><h3>{t("외피와 받침","Shell and support")}</h3>
        <p>{t(`같은 자세와 부품 조합 ${fit.paired}개에서 겹침이 ${fit.before}건에서 ${fit.after}건으로 줄었습니다. 치수 공차와 실제 하중을 적용한 주행은 확인 전입니다.`,
          `Overlaps fell from ${fit.before} to ${fit.after} across ${fit.paired} matched static checks. Loaded motion and manufacturing tolerances remain untested.`)}</p>
      </div>
      <div><h3>{t("포장 다리가 가리는 시야","Occlusion by the feet")}</h3>
        <p>{t(`적재 자세에서 하부 수평선 ${n(visibility.baseN)}개 중 ${visibility.base}개, 하향선 ${n(visibility.fanN)}개 중 ${visibility.loaded-visibility.base}개가 포장 다리에 먼저 닿습니다. 뒤쪽은 관측되지 않습니다.`,
          `In the loaded CAD pose, the feet intercept ${visibility.base} of ${n(visibility.baseN)} horizontal samples and ${visibility.loaded-visibility.base} of ${n(visibility.fanN)} downward samples. Space behind them stays unknown.`)}</p>
      </div>
      <div><h3>{t("200kg은 설계 목표입니다","200 kg is a design target")}</h3>
        <p>{t(`하중 75%가 한쪽에 걸리고 동하중 계수가 1.5라면 잭당 약 ${n(structural.assumedSupportN)}N이 필요합니다. 모델 한도 ${n(structural.jackLimitN)}N을 넘습니다.`,
          `With 75% of the load on one side and a 1.5 dynamic factor, each jack on that side needs about ${n(structural.assumedSupportN)} N. The model limit is ${n(structural.jackLimitN)} N.`)}</p>
      </div>
    </div>
    <details className={s.more}>
      <summary>{t("기판 2종과 남은 설계 과제","Two boards and remaining work")}<ChevronDown size={18}/></summary>
      <div className={s.boardRow}>
        <div className={s.boardImage}><Image unoptimized width={850} height={1570} src={base+electronics.boards[board].toLowerCase()+".webp"} alt={electronics.boards[board]+" · KiCad"}/></div>
        <div>
          <div className={s.choices} role="group" aria-label={t("기판 선택","Choose a board")}>{electronics.boards.map((id,i)=>
            <button key={id} type="button" aria-pressed={board===i} onClick={()=>pick(i)}>{id}</button>)}</div>
          <p>{board===0?t("바퀴 8개와 잭 4개의 고정 신호, 포드 4대의 주기 신호, 독립 정지회로의 상태 신호 2개를 읽습니다. 제동 명령을 내리지 않습니다.",
            "Reads eight wheel holds, four jack holds, four pod heartbeats and two stop-circuit status lines. It cannot command the brakes."):
            t("기저·상부·가장자리 센서 등 18개 그룹의 수신 시점을 확인합니다. 영상과 거리 데이터는 별도 통신망으로 보내고, 누락되거나 오래된 정보로는 통과를 허가할 수 없습니다.",
            "Checks arrival timing for 18 groups including base, lid and rim sensors. Measurements travel separately. Missing or stale data cannot establish clearance.")}</p>
          <p>{t(`KiCad ${electronics.kicad}에서 두 기판의 전기 규칙과 배선 규칙, 미연결, 회로도 일치 검사를 통과했습니다. 총 ${electronics.channels}개 입력은 신호 조정 후 3.3V를 전제로 합니다.`,
            `Both boards passed configured electrical, layout, connectivity and schematic parity checks in KiCad ${electronics.kicad}. All ${electronics.channels} inputs require conditioned 3.3 V signals.`)}</p>
          <p>{t("모터 드라이버와 전원, 물리 브레이크, 잭의 하중 유지, 회전 배선, 실제 카메라와 충돌 방지는 실물 검증이 필요합니다. 견적표에서 미확정 사양과 공급가를 구분했습니다.",
            "Drivers, power, brakes, jack retention, rotary wiring, physical cameras and collision prevention need hardware tests. The parts table distinguishes open specifications from listed prices.")}</p>
          <a href="https://www.promoco-motors.com/products/BLDC/42BLF%20PAG%20Series.pdf" target="_blank" rel="noreferrer">{t("모터 후보 치수 도면 ↗","Candidate motor datasheet ↗")}</a>
        </div>
      </div>
    </details>
  </section>
}
