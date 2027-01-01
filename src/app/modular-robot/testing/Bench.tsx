"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, ChevronDown, Download,
  Maximize2, Menu, X, ZoomIn, ZoomOut, ArrowUp } from "lucide-react";
import HeaderNav from "../_components/HeaderNav";
import DeulsoFooter from "../_components/DeulsoFooter";
import site from "../robot.module.css";
import { type Copy, groups, parts, referencePrice } from "./parts";
import { assembly, measurement } from "./guide";
import s from "./testing.module.css";

const asset = "/modular-robot/testing/";
const pdf = asset + "nominal-speed.pdf";
const title = "Nominal Speed Selection for Large-Furniture Transport Robots Under Load and Contact Uncertainty";
const pages = 6;
const tr = (en: boolean) => (...pair: Copy) => pair[Number(en)];
type Locale = {en: boolean};

function Paper({en}: Locale) {
  const t = tr(en);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const move = (delta: number) => {
    setPage(n => Math.min(pages, Math.max(1, n + delta)));
    pane.current?.scrollTo(0, 0);
  };
  const open = () => {
    viewer.current?.showModal();
    pane.current?.scrollTo(0, 0);
  };
  const controls = <div className={s.pager}>
    <button aria-label={t("이전 쪽","Previous page")} disabled={page === 1} onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
    <span aria-live="polite">{page} / {pages}</span>
    <button aria-label={t("다음 쪽","Next page")} disabled={page === pages} onClick={()=>move(1)}><ChevronRight size={18}/></button>
  </div>;
  const sheet = <Image unoptimized src={asset+"p"+page+".webp"} width={1592} height={2060}
    alt={t("영문 논문 "+page+"쪽", "Manuscript page "+page)} />;
  return <section id="paper" className={s.chapter}>
    <div className={s.paperGrid}>
      <article>
        <div className={s.eyebrow}>01 &nbsp; / &nbsp; PAPER</div>
        <h2>{t("연구 논문","Research paper")}</h2>
        <h3 lang="en">{title}</h3>
        <p className={s.meta}>Doh Jung-Min &nbsp; · &nbsp; {t("영문 6쪽","6 pages")} &nbsp; · &nbsp; PDF, 640 KB</p>
        <p>{t("정지 상태에서 잰 두 패드의 하중만으로는 무게중심의 높이를 알 수 없습니다. 제동할 때 하중이 앞으로 얼마나 쏠리는지, 바닥 경사와 패드 위의 압력중심이 속도 선택에 어떤 영향을 주는지 살펴봤습니다.",
          "Static weighing leaves the height of the mass centre undetermined. The study examines how braking transfers load forward and how floor grade and pressure-centre travel affect speed selection.")}</p>
        <div className={s.plot}>
          <h4>{t("주행을 권고한 접근 횟수","Approaches with positive speed advice")}</h4>
          {([[t("점접촉","Point contact"),41],[t("선형 압력분포","Linear pressure"),35],[t("패드 전체","Full pad"),9]] as const).map(([name,value])=>
            <div key={name}><span>{name}</span><i><b style={{width:(value/48*100)+"%"}}/></i><strong>{value} / 48</strong></div>)}
          <p>{t("표 III · 독립 조립체 12개에 4가지 접근 조건을 적용한 시뮬레이션입니다. 점접촉 가정은 144개 후보 모두에서 실제 생성 상태를 제외했습니다.",
            "Table III · Four simulated approaches per assembly, 12 independent assemblies. The point model excluded the generating state in all 144 candidates.")}</p>
        </div>
        <div className={s.actions}>
          <a className={s.pill} href={pdf} target="_blank" rel="noreferrer">{t("원본 PDF 열기","Open original PDF")} <ArrowUpRight size={17}/></a>
          <a className={s.link} href={pdf} download>{t("내려받기","Download")} <Download size={16}/></a>
        </div>
      </article>
      <div className={s.preview}>
        <button className={s.sheet} onClick={open} aria-label={t("논문 크게 읽기","Read full size")}>{sheet}</button>
        <div className={s.previewTools}>{controls}<button onClick={open}><Maximize2 size={15}/>{t("크게 읽기","Expand")}</button></div>
      </div>
    </div>
    <dialog className={s.dialog} ref={viewer} aria-label={t("논문 뷰어","Paper reader")} onClose={()=>setZoom(false)}
      onKeyDown={e=>{if(e.key==="ArrowRight" || e.key==="ArrowLeft"){e.preventDefault(); move(e.key==="ArrowLeft" ? -1 : 1);}}}>
      <div className={s.readerBar}>
        {controls}
        <button onClick={()=>{setZoom(!zoom); pane.current?.scrollTo(0,0)}} aria-label={zoom?t("축소","Zoom out"):t("확대","Zoom in")}>{zoom?<ZoomOut size={20}/>:<ZoomIn size={20}/>}</button>
        <a href={pdf} target="_blank" rel="noreferrer">PDF <ArrowUpRight size={15}/></a>
        <button onClick={()=>viewer.current?.close()} aria-label={t("닫기","Close")}><X size={21}/></button>
      </div>
      <div ref={pane} className={s.reading} data-zoom={zoom} tabIndex={0}>{sheet}</div>
    </dialog>
  </section>;
}

function exportCSV(name:string, rows:(string|number)[][]) {
  const csv=rows.map(row=>row.map(val=>'"'+String(val).replaceAll('"','""')+'"').join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob(["\ufeff",csv,"\r\n"],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url; a.download=name+".csv"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

function Parts({en}: Locale) {
  const t=tr(en);
  const [owned,setOwned]=useState<string[]>([]);
  const won=(n:number)=>en?"₩"+n.toLocaleString("en-US"):n.toLocaleString("en-US")+"원";
  const left=(id:string)=>!owned.includes(id);
  const cost = (list:typeof parts)=> list.reduce((n,p)=>n+(left(p.id)?(p.price??0)*p.qty:0),0);
  const download=()=>exportCSV("deulso-bench-bom",[
    [t("구분","Group"),"ID",t("품목","Item"),t("사양","Spec"),t("필요 수량","Qty"),t("단가 KRW","Unit KRW"),t("보유","Owned"),t("구매 소계 KRW","Subtotal KRW"),t("견적 구분","Basis"),t("출처","Source"),"URL"],
    ...groups.flatMap(g=>g.items.map(p=>[t(...g.name),p.id,t(...p.label),t(...p.spec),p.qty,p.price??"",left(p.id)?"":"Y",
      p.price===null?"":cost([p]),p.price===null?t("별도 견적","RFQ"):t("공개가 2027-01-01","Listed 2027-01-01"),p.source??"",p.url??""])),
    ["", "",t("공개가 구매 소계 · 배송 및 견적품 제외","Priced items only, excluding shipping and RFQs"),"","","","",cost(parts)],
  ]);
  return <section id="parts" className={s.chapter}>
    <div className={s.eyebrow}>02 &nbsp; / &nbsp; PARTS</div>
    <h2>{t("부품 목록과 견적","Parts and estimate")}</h2>
    <p className={s.lead}>{t("2 kg과 4 kg은 상판과 고정추를 합친 질량입니다. 먼저 정지 상태의 하중을 재고, 제동 중 측정은 독립 기준 장비를 갖춘 뒤에 진행합니다.",
      "The 2 and 4 kg loads include the deck and captive weights. Begin with static weighing. Braking tests require independent reference instruments.")}</p>
    <div className={s.quote}>
      <div>
        <small>{t("공개가 기준 구매 소계","Remaining priced items")}</small>
        <strong aria-live="polite">{won(cost(parts))}</strong>
        <p>{t("배송비와 별도 견적 9개 항목 제외","Excludes shipping and nine unpriced items")}</p>
      </div>
      <div>
        <p>{t("이미 갖춘 품목에 ‘보유’를 표시하면 해당 수량 전부를 뺀 금액을 계산합니다.","Mark a row as owned to remove its full quantity from the estimate.")}</p>
        <div className={s.actions}>
          <button className={s.pill} onClick={download}>{t("견적표 저장","Save estimate")} · CSV <Download size={16}/></button>
          <button className={s.link} disabled={!owned.length} onClick={()=>setOwned([])}>{t("초기화","Reset")}</button>
        </div>
      </div>
    </div>
    {groups.map((group,i)=>{
      const quoted=group.items[0].price===null;
      return <details className={s.group} key={group.name[0]} open={i===0}>
        <summary><span>{t(...group.name)} <small>{group.items.length}</small></span>
          <span>{quoted?t("견적 요청","Request quote"):won(cost(group.items))}<ChevronDown size={17}/></span>
        </summary>
        <div className={s.tableWrap}>
        <table className={s.table} data-quote={quoted} aria-label={t(...group.name)}>
          <thead><tr><th>{t("품목과 규격","Item and specification")}</th><th>{t("수량","Qty")}</th>
            {!quoted&&<><th>{t("단가","Unit")}</th><th>{t("금액","Total")}</th><th>{t("보유","Owned")}</th></>}
          </tr></thead>
          <tbody>{group.items.map(p=><tr key={p.id} data-owned={!left(p.id)}>
            <th scope="row"><span className={s.id}>{p.id}</span>{p.url?<a href={p.url} target="_blank" rel="noreferrer">{t(...p.label)} <ArrowUpRight size={14}/></a>:t(...p.label)}
              <small>{t(...p.spec)}{p.source?" · "+p.source:""}</small></th>
            <td>{p.qty}{p.id==="F1"?" m":""}</td>
            {p.price!==null&&<><td data-label={t("단가","Unit")}>{won(p.price)}</td><td data-label={t("금액","Total")}>{won(cost([p]))}</td>
              <td><label><input type="checkbox" checked={!left(p.id)} aria-label={t(...p.label)+t(" 보유"," owned")}
                onChange={e=>setOwned(e.target.checked?[...owned,p.id]:owned.filter(id=>id!==p.id))}/><span>{t("보유","Owned")}</span></label></td></>}
          </tr>)}</tbody>
        </table></div>
      </details>;
    })}
    <p className={s.note}>{t("2027.01.01 공개가 17종 기준 ","17 listed items on 1 Jan 2027 · ")}{won(referencePrice)}. {t("품목명을 누르면 판매처나 제조사로 이동합니다. 부가세 포함가가 표시된 경우 그 가격을 사용했습니다. 할인·배송·옵션 및 재고는 주문 전에 확인하세요. 보유 표시는 이 페이지를 보는 동안만 유지됩니다.",
      "Item links open vendor pages. VAT-inclusive prices are used where shown. Confirm stock, shipping, options and discounts before ordering. Selections last until the page is reloaded.")}</p>
    <p className={s.note}>{t("가공 의뢰 시 셀 도면, 결합부 치수, 허용 편심과 최대 예상 하중을 함께 보냅니다. D3는 제동 시험에서 E2를 대체하며 D1의 전용 수집기는 별도로 필요합니다. 모델명은 검토 후보입니다.",
      "Send cell drawings, mounting dimensions, offset limits and maximum loads with a quote request. D3 replaces E2 for dynamic tests. D1 still needs its own interface. Models are candidates pending review.")}</p>
  </section>;
}

function Steps({en,steps}:{en:boolean;steps:typeof assembly}) {
  const t=tr(en);
  return <div className={s.steps}>{steps.map((step,i)=>
    <details key={step.title[0]} className={s.group} open={i===0}>
      <summary><span><b>0{i+1}</b>{t(...step.title)}</span><ChevronDown size={18}/></summary>
      <div className={s.instructions}>
        {step.rows.map(pair=><p key={pair[0]}>{t(...pair)}</p>)}
        {step.wiring&&<table className={s.pins}><caption>{t("Uno R3 예시 핀 배치","Example Uno R3 assignments")}</caption>
          <thead><tr><th>{t("위치","Position")}</th><th>HX711</th><th>DOUT</th><th>SCK</th></tr></thead>
          <tbody>{["RL","RR","FL","FR"].map((id,n)=><tr key={id}><td>{id}</td><td>{n+1}</td><td>D{2+n*2}</td><td>D{3+n*2}</td></tr>)}</tbody>
        </table>}
        <p className={s.check}>{t(...step.check)}</p>
      </div>
    </details>
  )}</div>;
}

function Guide({en}:Locale){
  const t=tr(en);
  return <>
    <section id="assembly" className={s.chapter}>
      <div className={s.eyebrow}>03 &nbsp; / &nbsp; ASSEMBLY</div>
      <h2>{t("배송 후 조립","Assembly on arrival")}</h2>
      <p className={s.lead}>{t("정적 시험대 설계 예시입니다. 실물 검증 전이므로 가공 치수와 체결 조건은 수령한 부품의 도면을 기준으로 확정하세요.","This static fixture is a design example awaiting physical verification. Confirm machining and fastening details from the supplied drawings.")}</p>
      <div className={s.drawing}>
        <Image unoptimized src={asset+"frame.webp"} width={1600} height={924} alt={t("상판을 제거한 뒤·앞 패드와 레일, 네 로드셀의 배치","Rear and front pad assemblies with the deck removed")}/>
        <div><h3>{t("상판 아래의 하중 경로","Load path under the deck")}</h3>
          <p>{t("그림 왼쪽의 뒤 패드 R과 오른쪽의 앞 패드 F가 각각 레일 하나를 누릅니다. 레일마다 로드셀 두 개가 힘을 나눠 받습니다.",
            "The rear pad R on the left and the front pad F on the right each load one rail. Two cells support each rail.")}</p>
          <dl>{[[t("프레임 외곽","Frame"),"600 × 240 mm"],[t("패드 중심 간격","Pad spacing"),"300 mm"],[t("패드 한 장","Each pad"),"60 × 120 × 3 mm"]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </div>
      <Steps en={en} steps={assembly}/>
      <div className={s.sources}>
        <a target="_blank" rel="noreferrer" href="https://learn.sparkfun.com/tutorials/load-cell-amplifier-hx711-breakout-hookup-guide/all">{t("바형 로드셀 장착법","Bar cell mounting")} <ArrowUpRight size={14}/></a>
        <a target="_blank" rel="noreferrer" href="https://docs.arduino.cc/hardware/uno-rev3/">Uno R3 <ArrowUpRight size={14}/></a>
        <a target="_blank" rel="noreferrer" href="https://github.com/bogde/HX711/tree/master/examples">{t("HX711 코드 예제","HX711 examples")} <ArrowUpRight size={14}/></a>
      </div>
    </section>
    <section id="measurement" className={s.chapter}>
      <div className={s.eyebrow}>04 &nbsp; / &nbsp; MEASUREMENT</div>
      <h2>{t("교정과 측정","Calibration and measurement")}</h2>
      <p className={s.lead}>{t("정적 벤치에서는 패드별 수직반력을 추정합니다. 제동 중 최소반력과 압력분포는 별도의 동기 계측 시험으로 남아 있습니다.","The static bench estimates vertical reactions per pad. Dynamic minima and pressure maps still require synchronized tests.")}</p>
      <Steps en={en} steps={measurement}/>
      <div className={s.sources}>
        <a href={asset+"measurement-log.csv"} download><Download size={16}/>{t("측정 기록 양식","Measurement log")} · CSV</a>
        <a href={asset+"samples.csv"} download><Download size={16}/>{t("채널별 원시 기록 양식","Raw samples")} · CSV</a>
        <a target="_blank" rel="noreferrer" href="https://www.osha.gov/etools/machine-guarding/introduction/guards">{t("방호 장치 참고 자료","Machine guarding")} <ArrowUpRight size={14}/></a>
      </div>
    </section>
  </>;
}

export default function Bench(){
  const [en,setEn]=useState(false);
  const [menu,setMenu]=useState(false);
  const [inside,setInside]=useState(false);
  const lang=en?"en":"ko",t=tr(en);
  useEffect(()=>{
    const q=new URLSearchParams(location.search).get("lang");
    try{setEn((q||localStorage.getItem("modular-robot.language"))==="en");}catch{setEn(q==="en");}
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenu(false)};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[]);
  useEffect(()=>{document.documentElement.lang=lang},[lang]);
  function change(code:string){
    setEn(code==="en");
    try{localStorage.setItem("modular-robot.language",code);}catch{/* URL works without storage. */}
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
      <HeaderNav lang={lang} currentPage="testing" menuOpen={menu} onCloseMenu={()=>setMenu(false)}/>
      <div className={site.language}>{["ko","en"].map(code=><button type="button" key={code} aria-pressed={code===lang} onClick={()=>change(code)}>{code.toUpperCase()}</button>)}</div>
      <button type="button" className={site.menuButton} onClick={()=>setMenu(!menu)} aria-expanded={menu} aria-label={t("메뉴","Menu")}>{menu?<X size={18}/>:<Menu size={18}/>}</button>
    </header>
    <main className={s.main} id="content">
      <section className={s.hero}>
        <div>
          <div className={s.eyebrow}>DEULSO LAB <i/> TESTING</div>
          <h1>{t("지지반력 실측 벤치","Support reaction bench")}</h1>
          <p>{t("가구를 운반하다 멈출 때 두 패드에 남는 힘을 어떻게 잴 수 있을까요? 논문과 저하중 시험대 설계를 함께 살펴봅니다.","How much force remains on each pad during braking? Read the paper and explore the low-load fixture design.")}</p>
          <div className={s.actions}>
            <a className={s.pill} href="#paper">{t("논문 읽기","Read paper")} <ArrowDownRight size={18}/></a>
            <a className={s.link} href="#parts">{t("부품과 견적","Parts and estimate")} <ArrowDownRight size={16}/></a>
          </div>
        </div>
        <figure>
          <Image unoptimized priority src={asset+(inside?"frame":"bench")+".webp"} width={1600} height={924} alt={inside?t("두 패드 아래의 지지 구조","Dual pad support frame"):t("상판과 위치 조절식 고정추를 장착한 시험대","Test bench with loaded deck")}/>
          <figcaption>
            <span aria-live="polite"><b>{inside?"02":"01"} / 02</b>{inside?t("레일과 로드셀","Rails and cells"):t("모의 가구 장착","Loaded deck")}<small>{t("설계 렌더","Design render")}</small></span>
            <button onClick={()=>setInside(!inside)} aria-label={t("이전 설계 이미지","Previous view")}><ChevronLeft size={17}/></button>
            <button onClick={()=>setInside(!inside)} aria-label={t("다음 설계 이미지","Next view")}><ChevronRight size={17}/></button>
          </figcaption>
        </figure>
      </section>
      <nav className={s.index} aria-label={t("페이지 목차","Contents")}>
        {["paper","parts","assembly","measurement"].map((id,i)=><a key={id} href={"#"+id}><span>0{i+1}</span>{[t("연구 논문","Paper"),t("부품과 견적","Parts"),t("조립 순서","Assembly"),t("측정 방법","Measurement")][i]}</a>)}
      </nav>
      <Paper en={en}/>
      <Parts en={en}/>
      <Guide en={en}/>
      <div className={s.end}><a href={"/modular-robot/lab"+query}>{t("들소 연구실","Deulso Lab")} <ArrowUpRight size={16}/></a><a href="#content">{t("맨 위로","Back to top")} <ArrowUp size={16}/></a></div>
    </main>
    <DeulsoFooter lang={lang}/>
  </div>;
}
