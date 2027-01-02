"use client";

import {useState} from "react";
import Image from "next/image";
import {ArrowDown,ArrowUpRight,Download,Plus,Search} from "lucide-react";
import {checked,dollarList,fx,groups,labels,priceList,quoteCsv,type Edits} from "./currentQuote";
import {MoneyInput,RateNote,dollars,inDollars,unitDollars,useRate} from "../_components/exchange";
import c from "./detail.module.css";
import a from "./transport.module.css";

const num=(n:number)=>n.toLocaleString("ko-KR",{maximumFractionDigits:2});
const price=(n:number,code:string)=>code==="EUR"?"€"+n.toFixed(2):code==="USD"?"$"+n.toFixed(2):num(n)+"원";
const currencyCount=(n:number)=>n.toLocaleString("ko-KR",{minimumFractionDigits:2,maximumFractionDigits:2});

export default function LiveQuote({en}:{en:boolean}){
  const t=(ko:string,english:string)=>en?english:ko;
  const [query,search]=useState(""),[category,filter]=useState(-1),[show,choose]=useState("priced");
  const [edits,update]=useState<Edits>({});
  const rate=useRate(en);
  const korean=priceList(edits),q=en?dollarList(edits,rate.krw):korean;
  const money=(n:number)=>en?dollars(n):price(n,"KRW");
  const unit=(r:typeof q.lines[number])=>en?unitDollars(r.amount!*r.rate):price(r.amount!,r.currency);
  const rows=q.lines.filter(r=>(category===-1||category===r.group)&&
    (show==="all" || (show==="priced"?r.krw!==null:show==="edited"?r.edited:r.basis===show))&&
    [r.id,r.model,r.vendor,...r.title,...groups[r.group]].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const breakdown=[
    [t("판매처 표시가","Seller listings"),q.listing,"listing"],
    [t("검색 참고가","Indexed prices"),q.index,"index"],
    [t("배송 요율","Published delivery"),q.shipping,"shipping"],
    [t("별도 견적","Quotes needed"),q.open,"open"],
  ] as const;
  function download(){
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([quoteCsv(en,edits,rate)],{type:"text/csv;charset=utf-8"}));
    link.download="deulso-transport-"+checked+(en?"-en":"-ko")+".csv";
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  }
  function view(basis:string,group=-1){
    filter(group); choose(basis); search("");
  }
  return <section id="parts-1225" className={a.quote} data-transport-bom="">
    <div className={c.hero}>
      <div>
        <div className={a.eyebrow}>{t("한 세트 기준","One set")} · {checked}</div>
        <h2>{t("부품·배송비 확인분 소계","Partial parts and delivery cost")}</h2>
        <div className={c.total} data-listed={korean.published}>{en?dollars(q.published):<>{num(q.published)}<small>원</small></>}</div>
        {en&&<RateNote rate={rate}/>}
        <p>{t("사람이 모든 가구를 운반 자세로 고정해 넘깁니다. 포드 4대와 운반틀, H1, 탈착식 R2를 기준으로 자동 기립·체결 장치는 뺐습니다.",
          "The crew secures every item in transport position. This set covers four pods, the frame, H1 and detachable R2. Automated tilting and fastening are excluded.")}</p>
        <div className={a.limit}>{t(`별도 견적 ${q.open}개 항목이 남아 있습니다. 가공비, R2 승강·제동 장치, 해외 운송 등은 소계에서 빠져 완성품 도착가는 미정입니다.`,
          `${q.open} lines still need quotes. Machining, R2 lifting and braking, international freight and other costs remain open. The delivered total is unknown.`)}</div>
        <div className={a.jump}>
          <a href="#price-rows">{t("부품별 견적","Parts list")} <ArrowDown size={14}/></a>
          <a href="#assembly-1225">{t("조립 순서","Assembly sequence")} <ArrowDown size={14}/></a>
        </div>
      </div>
      <Image priority unoptimized src="/modular-robot/journey/hardware1226/carrier.webp" alt={t("운반 레일 두 개를 지지하는 R1 포드 4대","Four R1 pods supporting the two carrier rails")} width={1200} height={780}/>
    </div>
    <div className={a.summary}>
      {breakdown.map(([name,value,basis])=><button key={basis} type="button" aria-pressed={show===basis&&category===-1&&!query}
        onClick={()=>{view(show===basis?"all":basis);document.getElementById("price-rows")?.scrollIntoView({block:"start"});}}>
        <span>{name} {basis!=="open"&&<small>· {q.lines.filter(i=>i.basis===basis).length}</small>}</span>
        <strong>{basis==="open"?t(value+"개 항목",value+" lines"):money(value)}</strong>
      </button>)}
    </div>
    <div id="price-rows" className={c.heading}>
      <h2>{t("부품별 견적","Parts and sourcing")}</h2>
      <button type="button" className={c.soft} onClick={download}><Download size={15}/>{t("전체 견적 CSV","All lines CSV")}</button>
    </div>
    <p>{t("필요 수량과 최소 주문량을 구분했습니다. 각 항목을 열어 판매처와 단가 근거를 확인하고, 견적을 받았다면 해당 줄의 합계 금액을 입력하세요.",
      "Required and order quantities are separate. Expand a row for the seller and pricing conditions, or enter a supplier quote for the full line.")}</p>
    <details className={c.more}>
      <summary>{t("가격 확인일·환율·배송 기준","Price date, conversion and shipping")}<Plus size={18}/></summary>
      <div className={a.sources}>
        <p>{t(`${checked} 판매 페이지에 나온 수량별 단가를 썼습니다. 6개 수동 소자는 DigiKey 공개 검색 자료에 나온 컷테이프 가격입니다. 검색 자료는 과거 시점일 수 있어 결제 전 단가와 재고를 다시 확인해야 합니다.`,
          `Seller price tiers checked ${checked}. Six passives use indexed DigiKey cut-tape prices. These snapshots may be older. Recheck all prices and stock at checkout.`)}</p>
        <p><a href={fx.link} rel="noopener noreferrer" target="_blank">ECB · {fx.asOf}<ArrowUpRight size={14}/></a>
          <br/>€1 = {!en&&<>₩{currencyCount(fx.eur)} = </>}${fx.usdPerEur}. {t("구매 수량과 단가를 먼저 곱한 뒤 행별로 원 단위 반올림했습니다. 카드 수수료와 환율 변동은 제외했습니다.",
            "Quantities are multiplied first, then each line is converted and rounded to the cent. Dollar listings are unchanged. Card spreads are excluded.")}</p>
        <p>{t("서울 일반 배송 기준입니다. 판매가에 포함된 세금은 다시 더하지 않았습니다. 기판 부품 묶음 배송, 베어링, 카메라 요금만 반영했습니다. 해외 배송·세금과 맞춤 가공품 배송은 견적이 필요합니다.",
          "Standard Seoul delivery. Listed taxes are counted once. Shipping covers the passives, bearings and camera only. Overseas freight, taxes and custom-part delivery need quotes.")}</p>
        <p>{t("이 표는 주문서나 성능 보증서가 아닙니다. 부품 적합성, 가구별 보호재, 선적 조건과 30일 안의 조달은 미확정입니다. 인력 작업비, 트럭 운임과 인증비는 범위 밖입니다.",
          "No purchase order or performance guarantee. Fit, protective materials, shipping terms and 30-day supply are unconfirmed. Moving labor, transport services and certification are outside scope.")}</p>
      </div>
    </details>
    <div className={a.categories} role="group" aria-label={t("장치별 필터","Subsystem filter")}>
      {[-1,0,1,2,3,4,5].map(i=><button key={i} type="button" aria-pressed={category===i}
        onClick={()=>view("all",i)}>{i===-1?t("전체","All"):groups[i][+en]}</button>)}
    </div>
    <div className={a.bar}>
      <label><Search size={17}/><input type="search" aria-label={t("부품 검색","Search parts")} placeholder={t("품명·규격·판매처 검색","Part, model or seller")} value={query}
        onChange={e=>{search(e.target.value);if(e.target.value){filter(-1);choose("all");}}}/></label>
      <select aria-label={t("가격 구분","Price status")} value={show} onChange={e=>choose(e.target.value)}>
        <option value="all">{t("전체 항목","All lines")}</option>
        <option value="priced">{t("금액이 있는 항목","Published amounts")}</option>
        {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v[+en]}</option>)}
        <option value="edited">{t("직접 입력","Edited")}</option>
      </select>
      <span aria-live="polite">{rows.length} / {q.lines.length}</span>
      {(show!=="all"||category!==-1||query)&&<button className={a.link} onClick={()=>view("all")}>{t("전체 보기","Show all")}</button>}
    </div>
    <div className={a.priceTable}>
      <div className={a.priceRow+" "+a.cols}>
        <span>{t("품목 · 규격","Part · model")}</span><span>{t("필요 / 구매","Need / buy")}</span>
        <span>{t("단가","Unit price")}</span><span>{t("적용 소계","Line subtotal")}</span><span/>
      </div>
      {rows.map(r=><details key={r.id} data-item={r.id}>
        <summary className={a.priceRow}>
          <span className={a.name}><small>{r.id}</small><span>{r.title[+en]}<small>{r.model}</small></span></span>
          <span>{r.need} / {r.buy}</span>
          <span className={a.unit}>{r.amount!==null?unit(r):"—"}<small>{labels[r.basis][+en]}</small></span>
          <span className={a.sub}>{r.total===null?<span className={a.pending}>{t("미확정","Open")}</span>:money(r.total)}
            {r.edited&&<small>{t("입력값","Entered")}</small>}</span><Plus size={16}/>
        </summary>
        <div className={a.expand}>
          <div><small>{groups[r.group][+en]}</small>
            {r.url?<a href={r.url} target="_blank" rel="noopener noreferrer">{r.vendor}{r.basis==="open"&&t(" 사양서"," spec")}<ArrowUpRight size={15}/></a>:<span>{t("제작·조달 견적 필요","Supplier quote needed")}</span>}
            {r.source!==null&&<span>{r.buy} × {en?dollars(r.amount!*r.rate,r.currency==="USD"?2:4):price(r.amount!,r.currency)} = {en?dollars(r.listed!):price(r.source,r.currency)}</span>}
            {r.listed!==null&&r.edited&&<small>{t("기준 소계 ","Listed ")}{money(r.listed)}</small>}
          </div>
          <p>{en?inDollars(r.note[1],rate):r.note[0]}{r.basis==="index"&&t(" 검색 참고가이며 세금 별도입니다."," Indexed price before taxes.")}</p>
          <label>{t("이 줄 전체 견적 (원)","Entire line quote (USD)")}
            <MoneyInput aria-label={r.id+t(" 합계 입력"," line total")} placeholder={r.listed===null?t("견적 입력","Enter quote"):en?r.listed.toFixed(2):String(r.listed)}
              en={en} rate={rate} whole won={edits[r.id]??""} onWon={value=>update({...edits,[r.id]:value})}
              readWon={text=>{const value=text.replace(/[ ,₩원]/g,"");return /^\d{0,10}$/.test(value)?value:null}}/>
          </label>
        </div>
      </details>)}
      {!rows.length&&<p>{t("조건에 맞는 항목이 없습니다.","No matching lines.")}</p>}
    </div>
    <div className={a.foot}>
      <p>{t("소계는 필터와 무관하게 전체 표 기준입니다. 입력은 이 화면에만 유지됩니다. 배송 조건이 달라지면 배송 행도 수정한 뒤 CSV로 저장하세요.",
        "Subtotals include all rows regardless of filters. Edits last for this page only. Update delivery lines if terms change, then save a CSV.")}</p>
      <div className={c.sum} aria-live="polite">
        <div><span>{t("금액 미확정","Unpriced lines")}</span><strong>{q.unfilled} / {q.lines.length}</strong></div>
        {q.changed&&<div><button className={a.link} onClick={()=>update({})}>{t("직접 입력 초기화","Reset entries")}</button><span>{t("기준 소계 ","Original ")}{money(q.published)}</span></div>}
        <div><span>{q.changed?t("입력 반영 소계","Adjusted subtotal"):t("확인분 소계","Partial subtotal")}</span><strong data-applied={korean.total}>{money(q.total)}</strong></div>
      </div>
    </div>
  </section>;
}
