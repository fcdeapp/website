"use client";

import Image from "next/image";
import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import HeaderNav from "../_components/HeaderNav";
import DeulsoFooter from "../_components/DeulsoFooter";
import Study1233 from "../_components/Study1233";
import { names } from "../_data/siteNames";
import orders from "../_data/orders1233.json";
import site from "../robot.module.css";
import s from "./lab.module.css";
import Research from "./Research";

const translate = (en:boolean) => (ko:string, english:string) => en ? english : ko;
const loads:Record<string,[string,string]> = {
  "42":["워시타워","Laundry tower"],"38":["세탁기","Washer"],"50":["43형 TV","43″ TV"],
  "57":["3도어 옷장","Wardrobe"],"76":["책상","Desk"],
  BOX_M:["중형 상자 6개","6 medium boxes"],BOX_L:["대형 상자 2개","2 large boxes"]
};

function Orders({en}:{en:boolean}) {
  const t=translate(en);
  const [issues, setIssues]=useState(false);
  const [metric,setMetric]=useState(false);
  const subset=orders.filter(r=>!issues || r.pad<0 || r.mm.includes(null));
  return <section id="orders" className={s.orders}>
    <div className={s.toolbar}>
      <h3>{t("공통 주문 9건 비교","Nine shared orders")}</h3>
      <div className={s.switch} role="group" aria-label={t("표시할 항목","Table metric")}>
        <button type="button" onClick={()=>setMetric(false)} aria-pressed={!metric}>{t("운반 결과","Outcome")}</button>
        <button type="button" onClick={()=>setMetric(true)} aria-pressed={metric}>{t("위치 오차","Position error")}</button>
      </div>
    </div>
    <p>{t("같은 짐과 경로, 같은 시드로 시험했습니다. D는 R18 기준판입니다. 위치 오차는 인계 시점에만 측정했습니다.",
      "Runs share load, route and seed. D uses R18. Position error is measured only at handover.")}</p>
    <label className={s.filter}><input type="checkbox" checked={issues} onChange={e=>setIssues(e.target.checked)}/>{t("중단·받침 이탈만 보기","Stops and pad overhang only")} · {subset.length}</label>
    <table>
      <caption className={s.sr}>{metric?t("인계 위치 오차, mm","Handover error, mm"):t("운반 결과","Run status")}</caption>
      <thead><tr><th scope="col">{t("주문 · 경로","Order · Route")}</th>{["A","B","C","D"].map(k=><th key={k} scope="col">{k}{metric?<small>mm</small>:null}</th>)}</tr></thead>
      <tbody>{subset.map(r=><tr key={r.id}>
        <th scope="row"><b>{String(r.id).padStart(2,"0")}</b> {loads[r.load][+en]}<small>{names[r.origin][en?3:2]} → {names[r.destination][en?3:2]}</small></th>
        {r.mm.map((mm,i)=>{
          const flag=i===2 && r.pad<0;
          return <td key={i} data-condition={mm===null?"stop":flag?"flag":"ok"}>
            {mm===null?t("중단","Stop"):metric?mm.toFixed(3):t("완료","Done")}{flag?"*":""}
          </td>;
        })}
      </tr>)}</tbody>
    </table>
    <p className={s.foot}>{t("* 10번은 C에서 인계했지만 받침이 세탁기 바깥으로 1.331 mm 나갔습니다. 12번은 A에서 탐색할 경로를 찾지 못했고 17번은 D에서 하역 전 확인이 끊겼습니다.",
      "* C handed over order 10 with 1.331 mm of pad overhang. A ran out of exploration targets on 12. D lost pre-unloading confirmation on 17.")}</p>
  </section>;
}

function Rig({en}:{en:boolean}) {
  const t=translate(en);
  const [index,setIndex]=useState(0);
  const views=[
    ["studio/00",t("운반틀과 네 구동 모듈","Frame and four drive modules")],
    ["module",t("구동 모듈과 휠","Drive module and wheels")],
    ["centre",t("중앙 연결부와 제어 기판","Centre linkage and controller")],
    ["below",t("하부와 지면 접촉부","Underside and wheel contacts")]
  ];
  const [file,label]=views[index];
  return <figure className={s.rig}>
    <div className={s.render}>
      <Image unoptimized priority={index===0} src={"/modular-robot/hardware-v1231/"+file+".webp"} alt={label} width={1200} height={800}/>
    </div>
    <figcaption>
      <span aria-live="polite"><b>0{index+1} / 04</b> {label}<small>v1.2.31 · {t("설계 렌더","Design render")}</small></span>
      <button type="button" aria-label={t("이전 설계 이미지","Previous view")} onClick={()=>setIndex((index+views.length-1)%views.length)}><ChevronLeft size={18}/></button>
      <button type="button" aria-label={t("다음 설계 이미지","Next view")} onClick={()=>setIndex((index+1)%views.length)}><ChevronRight size={18}/></button>
    </figcaption>
  </figure>;
}

export default function Lab(){
  const [en,english]=useState(false);
  const [menu,open]=useState(false);
  useEffect(()=>{
    const query=new URLSearchParams(location.search).get("lang");
    english((query||localStorage.getItem("modular-robot.language"))==="en");
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")open(false)};
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[]);
  const lang=en?"en":"ko", t=translate(en);
  useEffect(()=>{document.documentElement.lang=lang},[lang]);
  function change(code:string) {
    english(code==="en");
    localStorage.setItem("modular-robot.language",code);
    const url=new URL(location.href);
    url.searchParams.set("lang",code);
    history.replaceState(history.state,"",url);
  }
  const query=en?"?lang=en":"";
  return <div className={site.site} lang={lang}>
    <a className={site.skip} href="#content">{t("본문 바로가기","Skip to content")}</a>
    <header className={site.header} data-scrolled="true">
      <a href={"/modular-robot/"+query} className={site.wordmark} aria-label={t("들소 홈","Deulso home")}>
        <Image unoptimized src="/modular-robot/deulso-logo.svg" width={48} height={30} alt=""/>
        <span className={site.brandName}>DEULSO<span>ROBOTICS</span></span>
      </a>
      <HeaderNav lang={lang} currentPage="lab" menuOpen={menu} onCloseMenu={()=>open(false)}/>
      <div className={site.language}>{["ko","en"].map(l=><button type="button" key={l} aria-pressed={lang===l} onClick={()=>change(l)}>{l.toUpperCase()}</button>)}</div>
      <button className={site.menuButton} type="button" onClick={()=>open(!menu)} aria-expanded={menu} aria-label={t("메뉴","Menu")}>{menu?<X size={18}/>:<Menu size={18}/>}</button>
    </header>
    <main className={s.lab} id="content">
      <div className={s.hero}>
        <div className={s.headline}>
          <div className={s.kicker}>DEULSO LAB <span/> 2026.12.30</div>
          <h1>{t("들소 연구실","Deulso Lab")}</h1>
          <p>{t("네 모듈이 가구를 어떻게 받치고, 어디까지 옮기고, 언제 멈추는지 시뮬레이션으로 확인합니다.",
            "We test how four modules support a load, where they can take it and when they need to stop.")}</p>
          <a className={s.pill} href="#v1233">{t("최신 시험 결과","Latest trials")}<ArrowDown size={17}/></a>
        </div>
        <Rig en={en}/>
      </div>
      <nav className={s.index} aria-label={t("연구 목차","Lab contents")}>
        <a href="#v1233">{t("제품 시험","Product trials")}</a>
        <a href="#orders">{t("주문 비교","Orders")}</a>
        <a href="#load">{t("하중 예측","Load prediction")}</a>
        <a href="#safety">{t("진입 안전","Entry safety")}</a>
      </nav>
      <section id="v1233" className={s.chapter}>
        <div className={s.kicker}>01 / PRODUCT TRIALS</div>
        <h2>{t("운반 시험","Transport trials")} <span>v1.2.33</span></h2>
        <p>{t("2026년 12월 30일 검산 기준입니다. A는 중간 집계이며, B·C·D는 선별한 모의 주문 9건을 각각 검토했습니다.",
          "Reviewed on December 30, 2026. A is an interim count. B, C and D each cover nine selected simulated orders.")}</p>
        <Study1233 en={en} lab/>
        <Orders en={en}/>
      </section>
      <Research en={en}/>
      <div className={s.end}>
        <a href={"/modular-robot/"+query+"#moving-journey"}>{t("v1.2.32 운반 경로 재생","Replay v1.2.32 routes")}<ArrowUpRight size={18}/></a>
        <a href={"/modular-robot/research/"+query+"#v1233"}>{t("연구 작업실 열기","Open research workbench")}<ArrowUpRight size={18}/></a>
      </div>
    </main>
    <DeulsoFooter lang={lang}/>
  </div>;
}
