"use client";

import {useEffect,useRef,useState} from "react";
import Image from "next/image";
import {ArrowDown,ArrowUpRight,ChevronDown,ChevronLeft,ChevronRight,Expand,X} from "lucide-react";
import report from "../_data/hardware1231.json";
import {RateNote,dollars,roughly,useRate} from "../_components/exchange";
import s from "./currentHardware.module.css";

const asset=(name:string)=>"/modular-robot/hardware-v1231/"+name+".webp";
const local=(en:boolean)=>(ko:string,english:string)=>en?english:ko;
const slides=[
  ["robot","운반체","Carrier","짧은 시험용 프레임에 구동 모듈 네 개를 연결한 모습","Four drive modules on the short test frame"],
  ["module","구동 모듈","Drive","덮개를 걷어낸 구동 기판과 두 바퀴의 벨트 구동부","Drive board and twin belt drives with the cover removed"],
  ["centre","허브","Hub","중앙 허브 기판과 배터리 배치","Central hub board and battery arrangement"],
  ["below","하부","Underside","아래에서 본 네 모듈과 프레임","Four modules and frame viewed from below"],
  ["turned","조향","Steering","승강 후 네 모듈의 조향 위치를 보여 주는 설계 자세","Steering position of all four modules after lifting"],
  ["eyes","센서 받침","Sensor mount","별도 운반틀의 거리 센서와 선 레이저·카메라 받침 조립도","Range sensor and laser camera mounts on the separate transport frame"],
];
const num=(value:number)=>value.toLocaleString("en-US");

function Gallery({en}:{en:boolean}){
  const t=local(en);
  const [index,show]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const [motion,animate]=useState(false);
  const [pose,set]=useState(0);
  const poses=report.poses;
  const current=poses[pose];
  const slide=slides[index];
  const height=t("승강","Lift")+" "+current.lift.toFixed(1)+" mm";
  const steer=t("조향","Steer")+" "+current.angle.toFixed(1)+"°";
  const travel=t("이동","Travel")+" "+current.distance.toFixed(1)+" mm";
  const caption=motion?[height,steer,travel].join(" · "):slide[en?4:3];
  const step=(offset:number)=>motion?set(n=>(n+poses.length+offset)%poses.length):show(n=>(n+slides.length+offset)%slides.length);
  const src=motion?"studio/"+String(pose).padStart(2,"0"):slide[0];
  const picture=motion?<Image unoptimized src={asset(src)} alt={caption} width={1152} height={768} loading="eager"/>:
    <Image unoptimized priority src={asset(slide[0])} alt={caption} width={slide[0]==="eyes"?1567:1400} height={slide[0]==="eyes"?1292:900}/>;
  useEffect(()=>{
    if(!motion)return;
    let cancelled=false;
    async function preload(){
      for(let i=1;i<poses.length&&!cancelled;i++){
        const img=new window.Image();
        img.fetchPriority="low";
        img.src=asset("studio/"+String(i).padStart(2,"0"));
        try{await img.decode()}catch{ /* The selected frame can retry when displayed. */ }
      }
    }
    void preload();
    return ()=>{cancelled=true};
  },[motion,poses.length]);
  const arrows=<div className={s.arrows}>
    <button type="button" aria-label={t("이전 그림","Previous view")} onClick={()=>step(-1)}><ChevronLeft size={18}/></button>
    <span>{motion?pose+1:index+1} / {motion?poses.length:slides.length}</span>
    <button type="button" aria-label={t("다음 그림","Next view")} onClick={()=>step(1)}><ChevronRight size={18}/></button>
  </div>;
  return <figure className={s.gallery} aria-label={t("외피 설계 그림","Enclosure gallery")} data-hardware-view={motion?"motion":slide[0]}>
    <div className={s.modes} role="group" aria-label={t("설계 보기","Design view")}>
      <button type="button" aria-pressed={!motion} data-gallery="views" onClick={()=>animate(false)}>{t("조립도","Assembly")}</button>
      <button type="button" aria-pressed={motion} data-gallery="motion" onClick={()=>animate(true)}>{t("승강·조향·주행","Lift, steer and roll")}</button>
    </div>
    <button type="button" className={s.picture} aria-label={t("크게 보기","Expand view")+" · "+caption} onClick={()=>dialog.current?.showModal()}>
      {picture}<span><Expand size={17}/></span>
    </button>
    <figcaption><span aria-live="polite">{caption}</span>{arrows}</figcaption>
    {motion?<div className={s.poses} data-pose-frame={current.frame}>
      <input type="range" aria-label={t("외피 모형 동작 보기","Inspect the model in motion")} aria-valuetext={caption}
        min="0" max={poses.length-1} step="1" value={pose} onChange={e=>set(Number(e.target.value))}/>
      <div>{[t("처음","Start"),t("들기","Lift"),t("조향","Steer"),t("주행","Roll")].map((label,i)=>
        <button type="button" key={i} data-jump-frame={i*12} aria-pressed={pose===i*12} onClick={()=>set(i*12)}>{label}</button>)}</div>
      <small>{t("Blender 모형의 37개 자세입니다. 카메라가 프레임을 따라가며, 수치는 모형에 입력한 동작값입니다.",
        "37 poses from Blender. The camera follows the frame. Values come from the model’s keyframes.")}</small>
    </div>:<div className={s.thumbs} role="group" aria-label={t("설계 보기 선택","Choose a view")}>
      {slides.map(([key,ko,english],i)=><button type="button" key={key} data-view={key} aria-pressed={i===index} onClick={()=>show(i)}>
        <Image unoptimized alt="" src={asset(key)} width={112} height={72}/><span>{en?english:ko}</span>
      </button>)}
    </div>}
    <dialog ref={dialog} aria-label={t("그림 확대","Enlarged view")} className={s.zoom}
      onKeyDown={e=>{if(e.key==="ArrowRight")step(1);if(e.key==="ArrowLeft")step(-1)}}
      onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <div>
        <button className={s.close} type="button" onClick={()=>dialog.current?.close()} aria-label={t("닫기","Close")}><X size={22}/></button>
        {picture}<div className={s.zoomFooter}><span aria-live="polite">{caption}</span>{arrows}</div>
      </div>
    </dialog>
  </figure>;
}

export function CurrentHardware({en}:{en:boolean}){
  const t=local(en);
  const b=report.boards;
  const checks=report.checks;
  const [board,setBoard]=useState<keyof typeof b>("pod_drive");
  const selected=b[board];
  const pod=board==="pod_drive";
  return <div className={s.current} data-hardware-version={report.version}>
    <section id="design" className={s.hero}>
      <div>
        <h1>{t("들소 운반체","Deulso carrier")}</h1>
        <p>{t("네 모서리에 구동 모듈을 하나씩 배치한 설계입니다. 각 모듈의 기판은 바퀴 두 개와 잭, 브레이크를 제어합니다. 중앙 허브는 모듈에 전원을 공급하고 컴퓨터와 신호를 주고받습니다.",
          "Each corner has a drive module. Its board controls two wheels, a jack and the brakes. The central hub distributes battery power and connects all four modules to the computer.")}</p>
        <dl className={s.key}>
          <div><dt>{t("시험틀 외형","Test frame")}</dt><dd>{report.envelope.join(" × ")} mm</dd></div>
          <div><dt>{t("구동 휠 8개","Eight drive wheels")}</dt><dd><a href="https://www.blickle.com/product/gthn-100-20h7-459784" target="_blank" rel="noopener noreferrer">Blickle GTHN 100/20H7</a></dd></div>
          <div><dt>{t("설계 검토","Design checks")}</dt><dd>{t("회로·외피·가상 보드","CAD and virtual boards")}</dd></div>
        </dl>
        <div className={s.links}><a href="#parts">{t("부품 원가","Parts cost")}<ArrowDown size={15} aria-hidden/></a>
          <a href="#assembly">{t("기판과 배선","Boards and wiring")}<ArrowDown size={15} aria-hidden/></a></div>
      </div>
      <Gallery en={en}/>
    </section>
    <p className={s.caution}>{t("렌더는 조립을 검토하기 위한 짧은 시험틀입니다. 화물별 운반틀과의 통합, 실물 조립 및 주행, 안전 인증은 아직 확인되지 않았습니다.",
      "Renders show the short assembly frame. Integration with cargo-specific frames, a physical build, field operation and safety certification remain unverified.")}</p>

    <section id="assembly" className={s.section}>
      <h2>{t("기판과 배선","Boards and wiring")}</h2>
      <p>{t("아래 배선도에서 기판을 선택하면 연결된 장치와 회로 검사 결과를 볼 수 있습니다.",
        "Select a board for its role and design checks. The diagram shows the connections at system level.")}</p>
      <div className={s.split}>
        <div className={s.diagram}>
          <div className={s.feeds}>
            <span>{t("배터리","Battery")}<b>25.6 V · 10.2 Ah</b></span>
            <span>{t("로봇 컴퓨터","Robot computer")}<b>N100 · USB</b></span>
          </div>
          <button type="button" aria-pressed={!pod} onClick={()=>setBoard("carrier_hub")}><span>CARRIER_HUB</span><small>× 1</small></button>
          <div className={s.bus}>{t("모듈 전원","Module power")} + CAN</div>
          <button type="button" aria-pressed={pod} onClick={()=>setBoard("pod_drive")}><span>POD_DRIVE</span><small>× 4</small></button>
          <div className={s.devices}>{[t("휠 모터","Wheel motors"),t("잭","Jacks"),t("브레이크","Brakes"),t("하중 센서","Load cells")].map((name,i)=>
            <span key={name}>{name}<b>× {[8,4,8,12][i]}</b></span>)}</div>
        </div>
        <div className={s.board} aria-live="polite" data-active-board={board}>
          <h3>{pod?"POD_DRIVE":"CARRIER_HUB"}</h3>
          <strong>{pod?"110 × 86 mm":"160 × 110 mm"} · {t("4층","4 layers")} · ESP32-S3</strong>
          <p>{pod?t("바퀴 모터 2개와 잭 모터 1개, 스프링 브레이크를 맡습니다. 조향각과 원점 신호를 읽고 모듈마다 하중 센서 3개를 분배 기판으로 연결합니다.",
            "Handles two wheel motors, one jack motor and the spring brakes. Steering and homing inputs are local. Three load cells per module share a multiplexer."):
            t("배터리와 충전기, 직렬 릴레이 2개, 퓨즈를 거친 모듈 전원과 비상정지 입력을 담당합니다. 컴퓨터와 모듈 사이에 명령과 상태를 전달합니다.",
              "Manages battery and charger connections, two relays in series, fused module power and emergency stop inputs. Relays commands and status between the computer and modules.")}</p>
          {pod&&<p>{t("선정한 구동 휠은 주철 중심에 92 Shore A 폴리우레탄을 입힌 구조입니다. 공기압을 측정할 공기실이 없습니다. 시험 기록에서는 바퀴 지지 이탈과 모터 토크를 별도로 확인합니다.",
            "The selected wheels have a 92 Shore A polyurethane tread on cast iron. There is no air chamber to monitor. The simulation tracks wheel support and motor torque separately.")}</p>}
          <dl className={s.checks}>
            {[[t("회로 검사","Electrical rules")+" · ERC",selected.erc],[t("배치 검사","Layout rules")+" · DRC",selected.drc],
              [t("미연결","Unconnected"),selected.open],[t("회로도 불일치","Schematic mismatch"),selected.mismatch]].map(([label,value])=>
              <div key={label}><dt>{label}</dt><dd>{value}{t("건","")}</dd></div>)}
          </dl>
          <small>{t("KiCad에 설정된 검사 기준입니다. 발열과 전류, 실제 비상정지 성능은 별도 측정이 필요합니다.",
            "Results use the configured KiCad rules. Thermal, current and emergency stop performance need physical testing.")}</small>
        </div>
      </div>
      <div className={s.validation} id="w1g" data-w1g="hold">
        <div>
          <h3>{t("v1.2.33-d · W1G 시험 기판","v1.2.33-d · W1G bench board")}</h3>
          <p>{t("후속 설계 W1H-Q는 감시, T8b는 결속선 8개 장력 계측, F8e는 장력 이탈 표시, K4는 거리계 수신, W8D는 바퀴 하중 관측을 다룹니다. 모두 벤치 신호 검토용이며 실제 제작과 전력 연결은 보류 중입니다.",
            "Later bench designs cover monitoring (W1H-Q), eight restraint tensions (T8b), tension alarms (F8e) ranging inputs (K4) and wheel loads (W8D). Fabrication and power connection remain on hold.")} <a href={"/modular-robot/lab"+(en?"?lang=en":"")+"#v1233-d"}>{t("전장 시험 결과","Electronics trials")} ↗</a></p>
          <p>{t("위 구동 계통과 분리된 3.3 V 신호 시험용입니다. 차량·배터리·24 V 전원이나 모터를 연결하지 않습니다. 실물 측정과 제조 승인은 보류 중입니다.",
            "This 3.3 V logic fixture is separate from the drive system above. No vehicle, battery, 24 V supply or motors. Physical testing and manufacturing approval are pending.")}</p>
          <p>{t("개선안은 W1G 배선을 유지하고 회로도에서 겹친 접지선과 라벨을 정리했습니다. J1과 J2는 같은 규격이라 서로 바꿔 꽂을 수 있습니다. 뒷면에 채널과 핀 번호를 표시했습니다.",
            "The revision keeps W1G routing and removes overlapping ground wires and labels in the schematic. J1 and J2 can still be interchanged, so the back identifies channels and pins.")}</p>
          <dl>
            {[[t("개선안 · ERC / DRC 위반","Revision · ERC / DRC violations"),"0 / 0"],
              [t("대조한 논리 핀 · GPIO","Logical pins · GPIO checked"),"185 · 21"],
              [t("기판 도통 실측","Board pairs measured"),"0 / 127"],
              [t("시험 케이블 실측","Loom pins measured"),"0 / 34"]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
        <figure>
          <Image unoptimized src="/modular-robot/hardware-v1233/w1g-rear.png" alt={t("W1G 납땜면의 J1 HEAD, J2 AUX, J3 HOST, J4 TEST 핀 번호와 신호","W1G solder-side pin numbers and signals for J1 HEAD, J2 AUX, J3 HOST and J4 TEST")} width={848} height={640} style={{width:"100%",height:"auto",borderRadius:12}}/>
          <figcaption>{t("개선안 납땜면 · G는 접지입니다. J4 TEST와 SCOPE는 같은 포트입니다.",
            "Revised solder side · G denotes ground. TEST and SCOPE refer to the same J4 port.")}</figcaption>
        </figure>
      </div>
      <p>{t("v1.2.32-d 기준 기판 17종에서 패드 2,223개와 플렉스 배선 144개를 대조했습니다. 하네스 348구간 중 기판 양쪽을 확인한 구간은 96개입니다. 센서 키트 13종의 10,998구간은 도면과 검사표가 일치하며 실측값은 모두 비어 있습니다.",
        "We checked 2,223 pads and 144 flex tracks across 17 baseline v1.2.32-d designs. Of 348 harness spans, 96 had board pins at both ends. All 10,998 spans across 13 sensor kits match the plans, with no physical readings.")}</p>
    </section>

    <section id="sensors" className={s.section}>
      <h2>{t("주행 센서","Navigation sensors")}</h2>
      <div className={s.sensors}>
        <Image unoptimized src={asset("eyes")} width={1567} height={1292} alt={t("운반틀 센서 받침 조립도","Sensor bracket assembly")}/>
        <div>
          <h3>{t("바닥 거리 센서 14개","Fourteen downward range sensors")}</h3>
          <p>{t("VL53L8CX마다 XIAO ESP32C3 한 장을 두고 USB로 컴퓨터에 연결합니다. 이 14장은 구동·허브 기판 5장과 별도입니다. 운반체용 LiDAR는 4대입니다.",
            "Each VL53L8CX has a XIAO ESP32C3 reader connected over USB. These 14 readers are separate from the five drive and hub boards. The carrier has four LiDAR units.")}</p>
          <h3>{t("낮은 장애물과 사각지대","Low obstacles and blind spots")}</h3>
          <p>{t("얇은 전선과 낮은 문턱은 거리 센서만으로 놓칠 수 있습니다. 선 레이저와 카메라를 추가하는 설계도 검토 중입니다. 1,040 × 668 mm 운반틀 4종에서 받침 배치를 검토했고 실물 출력과 광학 시험이 남았습니다.",
            "Thin cables and low sills can escape the range sensors. Optional line lasers and cameras are under study. Brackets were checked on four 1,040 × 668 mm frames. Fabrication and optical tests are pending.")}</p>
          <h3>{t("자율주행 모형과 전장 설계","Navigation model and electronics")}</h3>
          <p>{t("v1.2.32 운반 연구는 깊이 카메라 4대와 짐에 붙인 거리 센서 24개를 사용합니다. v1.2.31 보드용 프로그램은 가르친 경로를 따라가는 방식으로, 센서를 실물에 연결한 자율 운반은 검증 전입니다.",
            "The v1.2.32 study uses four depth cameras and 24 sensors on the load. The v1.2.31 board software follows a taught route. Autonomous transport with physical sensors remains unverified.")}</p>
        </div>
      </div>
      <div className={s.validation}>
        <div>
          <h3>{t("제어 프로그램의 가상 시험","Virtual tests of the control software")}</h3>
          <p>{t("압구정–방배 모의 이사에서 짐 6개를 배치했고 접촉은 0건이었습니다. 당시 조건은 모터 풀리 20치와 구름 저항 1%입니다. 현재 설계는 16치와 3%를 사용해 같은 조건의 전체 시험이 남아 있습니다.",
            "A simulated Apgujeong–Bangbae move placed six items with zero contacts. It used a 20-tooth motor pulley and 1% rolling resistance. The current 16-tooth, 3% design still needs an end-to-end test.")}</p>
          <a href={"/modular-robot/research"+(en?"?lang=en":"")+"#v1232"}>{t("운반과 정지 시험 보기","View route and stop trials")} <ArrowUpRight size={16}/></a>
        </div>
        <dl>{([["faults",t("펌웨어 고장 대응","Firmware faults")],["bench",t("가상 작업대","Virtual bench")],
          ["control",t("서버·로봇·보드 연결","Server to board")],["route",t("경로 제어","Route control")]] as const).map(([k,label])=>
          <div key={k}><dt>{label}</dt><dd>{checks[k].join(" / ")}</dd></div>)}</dl>
      </div>
    </section>
  </div>;
}

// The study only provides a rounded carrier-only figure. Round once after options.
export function partsEstimate(helper:boolean, laser:boolean) {
  const c=report.cost;
  const withHelper=c.base-c.removed+c.added;
  const subtotal=(helper?withHelper:c.withoutHelperApprox)+(laser?c.laser:0);
  return {subtotal,rounded:Math.round(subtotal/10000)*10000};
}

export function CurrentCost({en}:{en:boolean}){
  const t=local(en);
  const [helper,include]=useState(true);
  const [laser,add]=useState(false);
  const c=report.cost;
  const {subtotal,rounded}=partsEstimate(helper,laser);
  const rate=useRate(en);
  const money=(x:number)=>en?dollars(x/rate.krw,0):num(x)+"원";
  const estimate=(x:number)=>en?"≈ "+roughly(x/rate.krw):"약 "+num(x/10000)+"만 원";
  // Take the H1 step between the rounded dollar totals so the lines on screen add up.
  const tens=(x:number)=>Math.round(x/rate.krw/10)*10;
  const helperCost=en?"≈ "+dollars(tens(c.withHelperApprox)-tens(c.withoutHelperApprox),0):estimate(c.withHelperApprox-c.withoutHelperApprox);
  return <section id="parts" className={s.cost} data-cost-edition={report.date} aria-labelledby="parts-title">
    <div className={s.sheet}>
      <h2 id="parts-title">{t("예상 부품 원가","Estimated parts cost")}</h2>
      <output className={s.amount} aria-live="polite" aria-atomic="true" data-estimate-won={rounded}>
        {en?<><span>≈ </span>{roughly(rounded/rate.krw)}</>:
          <><span>약 </span>{num(rounded/10000)}<span>만 원</span></>}
      </output>
      <div className={s.options} role="group" aria-label={t("원가에 포함할 부품","Parts to include")}>
        <div><span>{t("운반체 1대","One carrier")}</span><span>{estimate(c.withoutHelperApprox)}</span></div>
        <label>
          <input type="checkbox" checked={helper} onChange={e=>include(e.target.checked)}/>
          {t("보조 로봇 H1","H1 helper robot")}<span>+ {helperCost}</span>
        </label>
        <label>
          <input type="checkbox" checked={laser} onChange={e=>add(e.target.checked)}/>
          {t("선 레이저와 카메라","Line lasers and cameras")}<span>+ {money(c.laser)}</span>
        </label>
      </div>
      <p className={s.caution}>{t("제작 견적은 아직 확정되지 않았습니다. 화물별 운반틀, 진입판, 짐에 붙이는 거리 센서와 신규 수입 부품의 관세·운임은 제외했습니다.",
        "Supplier quotes are pending. Estimates exclude cargo-specific frames, entry plates, load-mounted range sensors, and duties and freight on new imports.")}</p>
      {en&&<p className={s.caution}><RateNote rate={rate}/></p>}
      <details className={s.basis}>
        <summary>{t("원가 산정 근거","How costs are estimated")}<ChevronDown size={16} aria-hidden/></summary>
        <p>{t("운반체에는 Blickle GTHN 100/20H7 바퀴 8개("+money(c.wheels)+")와 기판 5장("+money(c.boards)+")이 포함됩니다. 부품 가격 중 "+money(c.assumptions)+"은 기판을 포함한 추정값입니다.",
          "The carrier includes eight Blickle GTHN 100/20H7 wheels ("+money(c.wheels)+") and five boards ("+money(c.boards)+"). Assumed prices total "+money(c.assumptions)+", including the boards.")}</p>
        <p>{helper?t("선택한 구성의 산출액은 "+money(subtotal)+"입니다. H1 추가 비용은 원가표의 반올림 금액을 비교해 추정했습니다.",
          "The selected parts total "+money(subtotal)+". The H1 increment is estimated from rounded totals."):
          t("운반체 단독 원가는 원가표에서 만 원 단위로 반올림한 값입니다.",
            "The carrier-only figure was already rounded in the cost study.")}</p>
      </details>
    </div>
    <figure className={s.module}>
      <Image unoptimized src={asset("module")} width={1400} height={900} alt={t("덮개를 연 구동 모듈의 바퀴와 벨트, 구동 기판","Wheels, belts and circuit board in an open drive module")}/>
      <figcaption>{t("구동 모듈 내부. 운반체 한 대에 모듈 4개와 중앙 허브 1개가 들어갑니다.",
        "Inside a drive module. Each carrier uses four modules and one central hub.")}</figcaption>
    </figure>
  </section>;
}
