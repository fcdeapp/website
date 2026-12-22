"use client";

import {useEffect,useState} from "react";
import Image from "next/image";
import {Menu,Plus,X} from "lucide-react";
import {energy} from "./math";
import LiveQuote from "./LiveQuote";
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
      <LiveQuote en={en}/>
      <TransportAssembly en={en} home={home}/>
      <DesignReview en={en}/>
      <HandlingReview en={en}/>
      <section id="sensors">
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
      <Power en={en}/>
      <details className={a.archive} onToggle={e=>open(e.currentTarget.open)}>
        <summary>{t("과거 자료 · v1.2.6 가정 예산과 이전 조립도·센서 구성","Archive · v1.2.6 assumed budget, earlier assembly and sensor layouts")}<Plus size={18}/></summary>
        {archive&&<LegacyEstimate en={en} home={home}/>}
      </details>
    </main>
  </div>;
}

function Power({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [values,set]=useState(["","","",""]);
  const [wh,w,rate,reserve]=values;
  const {run,refill}=energy(wh,w,rate,reserve);
  const time=(minutes:number|null)=>minutes==null?"—":minutes===0?t("1분 미만","<1 min"):(minutes>=60?Math.floor(minutes/60)+t("시간 "," h "):"")+minutes%60+t("분"," min");
  const fields=[t("팩 용량 (Wh)","Capacity (Wh)"),t("평균 소비전력 (W)","Average draw (W)"),t("평균 순충전 전력 (W)","Net charge power (W)"),t("남길 잔량 (%)","Reserve (%)")];
  return <section id="power">
    <h2>{t("충전과 구동시간","Charging and runtime")}</h2>
      <p>{t("실제 운용 시간은 아직 측정하지 않았습니다. 각 장치의 사양과 소비전력을 확인한 뒤 전원별로 따로 계산하세요.","Runtime is unmeasured. Enter the capacity and measured power for one supply at a time.")}</p>
    <dl className={c.power}>
      <div><dt>{t("포드 4대 · E14","Four pods · E14")}</dt><dd>{t("포드마다 독립 전원과 배터리 관리 장치(BMS)를 둔다는 가정입니다. 24 V는 모터 후보의 사양입니다.","Each pod assumes a pack with a separate battery management system. 24 V refers to a candidate motor.")}</dd></div>
      <div><dt>{t("보조 로봇 · H07","Helper · H07")}</dt><dd>{t("H1은 주행, 센서, 팔과 연산 장치의 소비전력에 화면과 음성 장치 부하까지 더해야 합니다.","For H1 include the base, sensors, arm, computer, display and audio.")}</dd></div>
      <div><dt>{t("탈착식 상하차 모듈 · R09","Detachable loader · R09")}</dt><dd>{t("R2 전지함은 두 곳입니다. 승강과 구동, 전원 차단 시 하중 유지 방법을 분리해 검증해야 합니다.","R2 shows two battery enclosures. Lifting, propulsion and load holding on power loss need separate validation.")}</dd></div>
    </dl>
    <div className={c.calculator}>
      <div><h3>{t("전지 한 팩으로 계산하기","Estimate for one pack")}</h3>
        <p>{t("가정한 값으로 계산합니다. 포드 네 대를 함께 쓸 때는 가장 먼저 잔량 기준에 도달하는 모듈이 작업시간을 제한합니다.","Use your own assumptions. With four pods the first to reach reserve limits the job.")}</p>
        <div className={c.fields}>{fields.map((label,i)=><label key={i}>{label}
          <input type="number" inputMode="decimal" min={0} max={i===3?99.99:undefined} step="any" placeholder="—" value={values[i]}
            onChange={e=>set(values.map((v,j)=>j===i?e.target.value:v))}/>
        </label>)}</div>
        <button className={c.soft} onClick={()=>set(["","","",""])}>{t("입력 지우기","Clear")}</button>
      </div>
      <dl aria-live="polite">
        <div><dt>{t("완충에서 잔량 기준까지","Full to reserve")}</dt><dd>{time(run)}</dd></div>
        <div><dt>{t("잔량 기준에서 완충까지","Reserve to full")}</dt><dd>{time(refill)}</dd></div>
      </dl>
    </div>
    <p>{t("사용 가능 에너지는 팩 용량에 사용할 비율을 곱한 값입니다. 이 값을 평균 소비전력 또는 팩에 실제로 저장되는 평균 전력으로 나눕니다. 온도, 열화, 충전 말기의 전력 변화에 따라 실제 시간은 달라집니다.","Divide usable energy by average draw or net power stored in the battery. Actual times depend on temperature, ageing and charging taper.")}</p>
  </section>;
}
