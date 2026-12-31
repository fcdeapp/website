"use client";
import Image from "next/image";
import {Menu,X,Smartphone,ChevronDown,ExternalLink,Download} from "lucide-react";
import {useEffect,useState} from "react";
import HeaderNav from "../_components/HeaderNav";
import DeulsoFooter from "../_components/DeulsoFooter";
import site from "../robot.module.css";
import {names} from "../_data/siteNames";
import {words,sites,folder,type Plan,type Translate} from "./contract";
import Phone from "./Phone";
import Bench from "./Bench";
import s from "./studio.module.css";

export function Sources({plan,t,en}:{plan:Plan;t:Translate;en:boolean}){
  return <section className={s.footnotes}>
    <details>
      <summary>{t("시험 방법과 모델의 범위","How to test and what is modelled")}<ChevronDown size={17}/></summary>
      <div className={s.columns}>
        <div><h3>{t("위치를 바꿔 보세요","Choose your starting point")}</h3>
          <p>{t("짐을 고른 뒤 ‘출발 위치’와 ‘배치 위치’에서 평면도를 누르고 각도를 조절하세요. 장애물 탭에서 가구를 더 놓고 출발 세대의 물체 목록에서 ‘운반’을 누르면 그 가구를 옮길 수 있습니다.",
          "Pick cargo, then tap the plan to set pickup and drop-off positions and adjust their angles. You can also add furniture under Obstacles and choose Carry in the pickup apartment.")}</p>
          <p>{t("운반 중 어느 구역에서든 바닥을 누르면 물체를 추가할 수 있습니다. 이동 거리와 속도를 설정하면 왕복합니다. 센서를 끊거나 승강기 안을 막고, 물체를 치운 뒤 운반이 이어지는지 확인해 보세요.",
          "Tap any section during a run to add obstacles. Set travel and speed for moving objects. Interrupt sensors or block the elevator, then restore the environment to test recovery.")}</p>
        </div>
        <div><h3>{t("관측에서 경로까지","From sensing to motion")}</h3>
          <p>{t("작업 지점은 미리 알려 주고 경로는 주지 않습니다. 가상 LiDAR 4대의 두 높이 거리값과 RGB-D 카메라 4대의 색·깊이를 0.1초마다 만들고, 주행계로 관측 지도를 갱신합니다. 실제 장비에서 받은 센서 기록이나 현장 영상은 없습니다.",
          "The robot gets task anchors, with no recorded route. Four simulated dual-height scanners and four RGB-D cameras generate observations every 100 ms. Odometry updates a local map. No real hardware streams or site footage are used.")}</p>
          <p>{t("관측 영역은 최대 6 m입니다. 미관측 영역과 작은 물체, 색상 인식, 가려짐, 주행계 오차 등으로 놓치거나 멈출 수 있습니다. 화면의 전체 평면도는 시험자가 확인하는 도면입니다.",
          "Range is capped at 6 m. Unseen areas, small objects, colour cues, occlusion and odometry error can cause stops or missed detections. The full plan is for the operator.")}</p>
        </div>
        <div><h3>{t("접촉과 이송의 한계","Motion model limits")}</h3>
          <p>{t("포장한 짐 한 단위를 운반틀에 결속한 상태에서 시작합니다. MuJoCo가 5 ms마다 바퀴 네 곳의 접촉, 두 받침과 결속띠 네 개의 힘, 가구의 밀림과 기울기를 계산합니다. 배치는 도착 지점에서 운반틀을 낮춘 뒤 0.5초 이상 안정된 상태까지 확인합니다.",
          "One packed item starts strapped to the frame. Every 5 ms MuJoCo solves for four wheel contacts, two pads, four elastic straps, slip and tilt. Placement requires the loaded frame to lower and settle for 0.5 s.")}</p>
          <p>{t("초기 0.4초간 접촉을 안정화하며 이 구간의 지지력은 주행 로그에 별도로 남깁니다. 포장 해제와 가구 분리는 시험 범위에서 제외합니다. 구동력과 경사 하중은 단순화했습니다. 승강기·리프트는 구역 간 이동 조건을 검사하고 승하강을 표시합니다. 연결로는 가상의 짧은 운송 구간입니다. 실제 도로 운전이나 장비 안전 인증에 사용할 수 없습니다.",
          "The trace records 0.4 s of initial settling separately. Unpacking and removal from the frame are excluded. Planar drive and grade forces are simplified. Elevator and tail-lift transfers use checked transitions and visual motion. The truck lane is synthetic and shortened. This is not road navigation or equipment safety certification.")}</p>
        </div>
      </div>
    </details>
    <details>
      <summary>{t("단지별 데이터와 가정","Site data and assumptions")}<ChevronDown size={17}/></summary>
      <div className={s.columns}>
        {[plan.from,plan.to].map(k=>{
          const data=sites[k];
          return <div key={k}><h3>{names[k][+en]} · {data.building}</h3>
            <p>{t("승강기 문","Lift opening")} {data.lift.door*1000} mm · {t("깊이","Depth")} {data.lift.depth*1000} mm · {t("높이","Headroom")} {data.lift.head*1000} mm</p>
            <p>{data.lift.registered?t("등록 제원 기반","Registered dimensions"):t("승강기·지상 구간은 가정 형상입니다.","Assumed lift and ground approach.")} {data.stepped?t("계단 구간을 포함합니다.","Includes steps."):""}</p>
            <p>{en?data.detail_en||"Study geometry with inferred features. Not a site survey.":data.notes?.join(". ")||data.detail}</p></div>;
        })}
        <div><h3>{t("출처","Sources")}</h3>
          <p>{t("들소 v1.2.32a의 9개 단지 형상과 적재물 13종을 사용합니다. 가구 100종 중 연구 구성과 중복되지 않는 90종은 v0.27 카탈로그와 앱 치수 입력 모델로 운반틀과 관성을 추정합니다. 실제 세대의 가구 목록과 현장 실측을 대체하지 않습니다. 잠실과 목동의 지상 경로에는 대체 모델이 포함됩니다.",
          "Nine study sites and 13 load configurations from Deulso v1.2.32a. Of 100 catalogue products, 90 use the size-based app model for their frame and inertia. These do not establish an actual household inventory or as-built measurements. Jamsil and Mokdong use proxy ground layouts.")}</p>
          <p>{t("앱 견적용 거리 자료","Trip distances for test quotes")} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>.</p>
          <a className={s.text} href={folder+"sites/index.json"} download><Download size={14}/>{t("형상 목록·SHA-256","Manifest and checksums")}</a>
        </div>
      </div>
    </details>
    <details>
      <summary>{t("휴대폰과 모의 주문 연결","Mobile pairing and test orders")}<ChevronDown size={17}/></summary>
      <div className={s.columns}>
        <p>{t("‘앱 서버 연동’에서 견적을 받고 시험용 포장·공용부 조건을 확인하면 모의 주문이 등록됩니다. 서버에서 수동 검토가 필요한 품목은 기기 단독으로만 시험할 수 있습니다.",
          "Use Link app server to get a quote and confirm simulated packing and access. Items requiring manual review are limited to standalone trials.")}</p>
        <p>{t("‘휴대폰 연결’의 첫 QR을 기본 카메라로 열고, 연동 화면에서 두 번째 QR을 읽으세요. 연결 QR에는 이 시험 세션의 접근 권한이 있습니다. 공유하지 마세요.",
          "Open the first QR in your phone camera. Scan the second QR in the companion screen. The second QR grants access to this simulated session. Keep it private.")}</p>
        <p>{t("휴대폰은 들소 모의 주문 서버를 통해 단계 확인과 일시정지·재개·중단을 요청합니다. 신호 전달에는 지연이 있습니다. 브라우저를 벗어나면 모의시간은 정지합니다. 실제 결제·배차·기계 제어는 없습니다.",
          "Check milestones, pause, resume or stop via the Deulso simulation server. Requests have latency. The simulator freezes in the background. No payment, live dispatch or hardware control.")}</p>
      </div>
    </details>
  </section>;
}
export default function Studio(){
  const [en,english]=useState(false),[menu,open]=useState(false),[phone,mobile]=useState<boolean|null>(null);
  const [seed,setSeed]=useState<number|null>(null);
  useEffect(()=>{
    const p=new URLSearchParams(location.search);
    const preferred=p.get("lang");
    try{english((preferred||localStorage.getItem("modular-robot.language"))==="en")}catch{english(preferred==="en")}
    mobile(p.get("phone")==="1");
    if(/^[0-9]{1,8}$/.test(p.get("seed")||""))setSeed(Number(p.get("seed")));
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")open(false)};
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[]);
  const lang=en?"en":"ko",t=words(en);
  useEffect(()=>{document.documentElement.lang=lang},[lang]);
  function change(code:string){
    english(code==="en");
    try{localStorage.setItem("modular-robot.language",code)}catch{}
    const url=new URL(location.href);url.searchParams.set("lang",code);
    history.replaceState(history.state,"",url);
  }
  return <div className={site.site} lang={lang}>
    <a className={site.skip} href="#content">{t("본문 바로가기","Skip to content")}</a>
    <header className={site.header} data-scrolled="true">
      <a href={"/modular-robot/"+(en?"?lang=en":"")} className={site.wordmark} aria-label={t("들소 홈","Deulso home")}>
        <Image unoptimized src="/modular-robot/deulso-logo.svg" width={48} height={30} alt=""/>
        <span className={site.brandName}>DEULSO<span>ROBOTICS</span></span>
      </a>
      <HeaderNav lang={lang} currentPage="app" menuOpen={menu} onCloseMenu={()=>open(false)}/>
      <div className={site.language}>{["ko","en"].map(l=><button type="button" key={l} aria-pressed={lang===l} onClick={()=>change(l)}>{l.toUpperCase()}</button>)}</div>
      <button className={site.menuButton} type="button" onClick={()=>open(!menu)} aria-expanded={menu} aria-label={t("메뉴","Menu")}>{menu?<X size={18}/>:<Menu size={18}/>}</button>
    </header>
    {phone?<Phone en={en} t={t}/>:<main id="content" className={s.studio}>
      <div className={s.intro}>
        <div>
          <h1>{t("이사 운반 시험","Moving simulator")}</h1>
          <p>{t("짐과 목적지를 고르고 운반 중에 장애물을 놓아 보세요. 센서 지도에서 들소가 찾은 경로를 볼 수 있습니다.",
            "Choose a load and a destination. Add obstacles in motion and watch the route change on the sensor map.")}</p>
        </div>
        <a href={"/modular-robot/app/?phone=1"+(en?"&lang=en":"")} className={s.phoneLink}><Smartphone size={16}/>{t("휴대폰으로 연결","Phone companion")}<ExternalLink size={13}/></a>
      </div>
      {phone===false?<Bench en={en} t={t} seed={seed} renderNotes={plan=><Sources {...{plan,t,en}}/>}/>:<div className={s.loading}>{t("단지 불러오는 중","Loading environment")}</div>}
    </main>}
    {!phone&&<DeulsoFooter lang={lang}/>}
  </div>;
}
