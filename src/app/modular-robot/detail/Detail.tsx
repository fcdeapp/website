"use client";

import {useEffect,useState} from "react";
import Image from "next/image";
import {Menu,Plus,X} from "lucide-react";
import {energy} from "./math";
import LiveQuote from "./LiveQuote";
import {CurrentHardware,CurrentCost} from "./CurrentHardware";
import h from "./currentHardware.module.css";
import TransportAssembly from "./TransportAssembly";
import LegacyEstimate from "./LegacyEstimate";
import a from "./transport.module.css";
import HeaderNav from "../_components/HeaderNav";
import HandlingReview from "./HandlingReview";
import DesignReview from "./DesignReview";
import s from "../robot.module.css";
import c from "./detail.module.css";

export default function Detail(){
  const [en,set]=useState(false),[menu,toggle]=useState(false);
  const [archive,open]=useState(false);
  const [previous,expand]=useState(false);
  useEffect(()=>{
    function revealArchive(){
      const anchor=location.hash.slice(1);
      if(!["parts-1225","design-1225","assembly-1225","sensors-1225","handling","price-rows"].includes(anchor))return;
      expand(true);
      requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView({block:"start",behavior:"instant"}));
    }
    revealArchive();
    window.addEventListener("hashchange",revealArchive);
    return ()=>window.removeEventListener("hashchange",revealArchive);
  },[]);
  const t=(ko:string,eng:string)=>en?eng:ko;
  useEffect(()=>{
    const choice=new URLSearchParams(location.search).get("lang")??localStorage.getItem("modular-robot.language");
    set(choice==="en");
    // The translated price panel above the deep link has a different height.
    const anchor=location.hash.slice(1);
    if(!["design","handling","parts","price-rows","assembly","sensors","power"].includes(anchor))return;
    const pending=new AbortController();
    const cancel=()=>pending.abort();
    for(const event of ["pointerdown","wheel","touchstart","keydown"]){
      window.addEventListener(event,cancel,{once:true,passive:true,signal:pending.signal});
    }
    void document.fonts.ready.then(()=>requestAnimationFrame(()=>{
      if(!pending.signal.aborted&&location.hash.slice(1)===anchor){
        document.getElementById(anchor)?.scrollIntoView({block:"start",behavior:"instant"});
      }
      cancel();
    }));
    return cancel;
  },[]);
  useEffect(()=>{document.documentElement.lang=en?"en":"ko"},[en]);
  function lang(value:boolean){
    set(value);
    const code=value?"en":"ko",url=new URL(location.href);
    url.searchParams.set("lang",code);
    history.replaceState(null,"",url);
    localStorage.setItem("modular-robot.language",code);
  }
  const home="/modular-robot/"+(en?"?lang=en":"");
  return <div className={s.site+" "+c.detail}>
    <header className={s.header} data-scrolled="true">
      <a href={home} className={s.wordmark} aria-label={t("들소 홈","Deulso home")}>
        <Image unoptimized src="/modular-robot/deulso-logo.svg" width={48} height={30} alt=""/>
        <span className={s.brandName}>DEULSO<span>ROBOTICS</span></span>
      </a>
      <HeaderNav
        lang={en?"en":"ko"}
        currentPage="detail"
        menuOpen={menu}
        onCloseMenu={()=>toggle(false)}
      />
      <div className={s.language}>{["KO","EN"].map((l,i)=><button key={l} aria-pressed={+en===i} onClick={()=>lang(!!i)}>{l}</button>)}</div>
      <button className={s.menuButton} onClick={()=>toggle(!menu)} aria-expanded={menu} aria-label={t("메뉴","Menu")}>{menu?<X size={18}/>:<Menu size={18}/>}</button>
    </header>
    <main className={c.main}>
      <CurrentHardware en={en}/>
      <CurrentCost en={en}/>
      <Power en={en}/>
      <details id="archive-1225" className={a.archive+" "+h.archive} open={previous} onToggle={e=>expand(e.currentTarget.open)}>
        <summary>{t("이전 설계와 조립도 (R1·R2)","Earlier designs and assembly drawings (R1 and R2)")}<Plus size={18}/></summary>
        {previous&&<>
          <p>{t("이하 금액은 당시 판매가와 배송비를 확인한 일부 품목의 합계입니다. 위의 v1.2.31 원가와 산정 범위가 다릅니다.","The figures below cover only parts and shipping verified at the time. The scope differs from the v1.2.31 estimate above.")}</p>
          <LiveQuote en={en}/>
          <TransportAssembly en={en} home={home}/>
          <DesignReview en={en}/>
          <HandlingReview en={en}/>
          <section id="sensors-1225">
            <h2>{t("센서·카메라와 제동 신호","Sensors, cameras and holding status")}</h2>
            <p>{t("사람이 고정한 가구를 인수한 뒤의 운반과 상하차가 범위입니다. 가구 고정, 차량 주행과 차량 안에서의 고박은 별도 작업입니다.",
              "The scope starts with secured cargo. It covers carrying, loading and unloading. The crew handles rigging, driving the truck and securing the load for the road.")}</p>
            <dl className={c.power}>
              <div><dt>H1 · H01–H03</dt><dd>{t("라이다, 전방 깊이 카메라, 연산 장치 각 1대를 가격 비교에 넣었습니다. 가구 뒤쪽 시야나 운반체 전체의 장애물 감지 성능은 검증되지 않았습니다.",
                "One LiDAR, one front depth camera and one computer are priced. Coverage behind the load and full-carrier obstacle detection are unverified.")}</dd></div>
              <div><dt>R1 · HOLD_IO / FRAME_IO</dt><dd>{t("각 18개 입력으로 유지 상태와 관측 신호를 받는 설계입니다. 카메라 영상 전송, 모터 구동, 비상 차단에는 별도 장치가 필요합니다.",
                "Two 18-input boards sense holding and observation status. Image transport, motor drives and emergency cutoff need separate hardware.")}</dd></div>
              <div><dt>R2 · R06 / R08 / R09</dt><dd>{t("13개 광학 창과 문턱 감지대의 위치를 검토했습니다. 가림이 있거나 높이·결합 상태가 불확실하면 지지를 넘기면 안 됩니다. 독립 제동과 추락 방지는 제작 전 검증 과제입니다.",
                "The layout shows 13 optical positions and a sill feeler. Obstruction or uncertain height or engagement must block handover. Independent braking and anti-drop protection still require validation.")}</dd></div>
            </dl>
          </section>
        </>}
      </details>
      <details className={a.archive+" "+h.archive} onToggle={e=>open(e.currentTarget.open)}>
        <summary>{t("초기 조립도와 센서 구성 (v1.2.6)","Early assembly and sensor layouts (v1.2.6)")}<Plus size={18}/></summary>
        {archive&&<LegacyEstimate en={en} home={home}/>}
      </details>
    </main>
  </div>;
}

function Power({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [values,set]=useState(["261.12","","",""]);
  const [wh,w,rate,reserve]=values;
  const {run,refill}=energy(wh,w,rate,reserve);
  const time=(minutes:number|null)=>minutes==null?"—":minutes===0?t("1분 미만","<1 min"):(minutes>=60?Math.floor(minutes/60)+t("시간 "," h "):"")+minutes%60+t("분"," min");
  const fields=[t("팩 용량 (Wh)","Capacity (Wh)"),t("평균 소비전력 (W)","Average draw (W)"),t("평균 순충전 전력 (W)","Net charge power (W)"),t("남길 잔량 (%)","Reserve (%)")];
  return <section id="power" className={h.power}>
    <div>
      <h2>{t("충전과 구동 시간","Charging and runtime")}</h2>
      <p>{t("중앙 배터리 한 팩이 허브를 통해 구동 모듈 네 개에 전원을 공급합니다. 실제 운용 시간은 아직 측정하지 않았습니다.",
        "One central battery pack supplies all four drive modules through the hub. Runtime has yet to be measured.")}</p>
      <dl className={h.key}>
        <div><dt>{t("배터리 구성","Battery pack")}</dt><dd>8S3P · LiFePO₄</dd></div>
        <div><dt>{t("설계 용량","Design capacity")}</dt><dd>25.6 V × 10.2 Ah = 261.12 Wh</dd></div>
        <div><dt>{t("평지 주행 전류","Level ground")}</dt><dd>4.1 A</dd></div>
        <div><dt>{t("5° 경사 주행 전류","5° slope")}</dt><dd>10.9 A</dd></div>
      </dl>
      <p className={h.caution}>{t("전체 질량 310 kg, 속도 0.35 m/s로 가상 보드에서 계산한 전류입니다. 로봇 컴퓨터의 소비 전류는 제외했습니다.",
        "Simulated current at a total mass of 310 kg and a speed of 0.35 m/s, excluding the robot computer.")}</p>
    </div>
    <div className={h.calc}>
      <h3>{t("배터리 한 팩으로 계산하기","Estimate for one pack")}</h3>
      <p>{t("평균 소비전력에는 같은 팩에 연결한 구동부, 센서, 컴퓨터의 전력을 모두 더해 주세요.",
        "Add up the average draw of all devices on this pack, including motors, sensors and computer.")}</p>
      <div className={h.fields}>{fields.map((label,i)=><label key={i}>{label}
        <input type="number" inputMode="decimal" min={0} max={i===3?99.99:undefined} step="any" placeholder="—" value={values[i]}
          onChange={e=>set(values.map((v,j)=>j===i?e.target.value:v))}/>
      </label>)}</div>
      <div className={h.readout}>
        <dl aria-live="polite" className={h.key}>
          <div><dt>{t("완충에서 잔량 기준까지","Full to reserve")}</dt><dd>{time(run)}</dd></div>
          <div><dt>{t("잔량 기준에서 완충까지","Reserve to full")}</dt><dd>{time(refill)}</dd></div>
        </dl>
        <button type="button" onClick={()=>set(["","","",""])}>{t("입력 지우기","Clear")}</button>
      </div>
      <p className={h.caution}>{t("사용 가능한 용량을 평균 소비전력 또는 순충전 전력으로 나눈 값입니다. 온도, 배터리 열화, 충전 말기의 전력 변화에 따라 실제 시간은 달라집니다.",
        "Usable capacity is divided by average draw or net charging power. Temperature, battery age and charging taper affect actual times.")}</p>
    </div>
  </section>;
}
