"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronDown, Download } from "lucide-react";
import { type Copy, type Part, groups } from "./parts";
import { MoneyInput, RateNote, dollars, unitDollars, useRate } from "../_components/exchange";
import s from "./testing.module.css";

const stages: {label: Copy; rows: Part[]}[] = [
  { label: ["정적 벤치", "Static bench"], rows: groups.filter(g=>!g.scope).flatMap(g=>g.items) },
  { label: ["제동 검증 추가분", "Braking test add-ons"], rows: groups.filter(g=>g.scope==="dynamic").flatMap(g=>g.items) },
];
const orders = stages.flatMap(stage=>stage.rows);
const meters = (p:Part)=>p.id==="F1" || p.id==="Q3c";

function download(name:string, body:string) {
  const mime=name.endsWith(".csv")?"text/csv":"text/plain";
  const url=URL.createObjectURL(new Blob(["\ufeff",body,"\r\n"],{type:mime+";charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export default function Estimate({en}:{en:boolean}) {
  const t=(...pair:Copy)=>pair[Number(en)];
  const [owned,setOwned]=useState<string[]>([]);
  const [quotes,setQuotes]=useState<Record<string,string>>({});
  const rate=useRate(en);
  // Lines are multiplied in won, then shown in the page currency. Totals add the amounts on screen.
  const shown=(n:number)=>en?Math.round(n/rate.krw*100)/100:Math.round(n);
  const money=(n:number)=>en?dollars(n):n.toLocaleString("en-US")+"원";
  const price=(p:Part)=>p.price??(Number(quotes[p.id])||null);
  const unit=(p:Part)=>en?unitDollars((price(p)??0)/rate.krw):money(price(p)??0);
  const need=(p:Part)=>!owned.includes(p.id);
  const pending=(rows:Part[])=>rows.filter(p=>need(p)&&price(p)===null);
  const subtotal=(rows:Part[])=>rows.reduce((sum,p)=>sum+(need(p)?shown((price(p)??0)*p.qty):0),0);
  const requests=pending(orders);
  const missing=(count:number)=>t("견적 대기 "+count+"건",count+" pending");
  const label=(p:Part)=>t(...p.label);
  const exclusion=t("비교용 · 합산 제외","Comparison only");
  const tax=t("VAT 별도","Excl. VAT");
  const date=t("2027.01.01 공개가","Listed 1 Jan 2027");
  const amount=(n:number)=>en?n.toFixed(2):n;
  const save=()=>{
    const rows=[
      [t("구분","Group"),"ID",t("품목","Item"),t("규격과 요청 사항","Specification and request"),t("수량","Qty"),t("단위","Unit"),t("단가 KRW","Unit USD"),t("보유","Owned"),t("구매 소계 KRW","Subtotal USD"),t("근거","Basis"),t("부가세","VAT"),t("판매처","Vendor"),"URL",t("추가 출처","Other source"),"URL 2",t("미국 단품 합계 USD · 제외","US hardware USD · excluded")],
      ...groups.flatMap(g=>g.items.map(p=>[
        t(...g.name),p.id,label(p),t(...p.spec),p.qty,meters(p)?"m":p.price===null?t("식","kit"):t("판매 단위","sales unit"),
        price(p)===null?"":en?(price(p)!/rate.krw).toFixed(4):Math.round(price(p)!),need(p)?"":"Y",
        g.scope==="reference" || (need(p)&&price(p)===null)?"":amount(subtotal([p])),
        g.scope==="reference"?exclusion:p.price!==null?date:price(p)!==null?t("직접 입력","Entered"):t("견적 요청","Request quote"),
        p.net?tax:t("판매처 확인","Verify"),p.source,p.url,p.alt?.source??"",p.alt?.url??"",p.usd??""
      ])),
      ...stages.map(stage=>["","",t(...stage.label),missing(pending(stage.rows).length),"","","","",amount(subtotal(stage.rows)),t("배송·미회신 견적 제외","Excludes freight and outstanding quotes")]),
      ...(en?[["","","Won prices converted at KRW per USD",rate.date,"","",rate.krw]]:[]),
    ];
    download("deulso-bench-bom.csv",rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n"));
  };
  const requestList=()=>download("deulso-bench-rfq.txt",[
    t("들소 2 kg·4 kg 실측 벤치 견적 요청 목록","DEULSO 2 kg and 4 kg bench quote requests"),
    t("업체별로 해당 항목과 확정 도면만 보내세요. 소재비 포함 여부, 부가세, 운송·설치비, 납기, 견적 유효기간을 확인하세요.",
      "Send only the relevant item and approved drawings to each vendor. Confirm stock material costs, tax, shipping, installation, lead time and price validity."),
    ...requests.map(p=>[p.id+"  "+label(p)+" · "+p.source,p.url,
      t("아래 사양 1식의 공급 가능 여부와 항목별 견적을 부탁드립니다.","Please confirm feasibility and itemized prices for one set with the following specifications."),
      t(...p.spec),p.alt?p.alt.source+"  "+p.alt.url:""].filter(Boolean).join("\r\n"))
  ].join("\r\n\r\n"));

  return <section id="parts" className={s.chapter}>
    <div className={s.eyebrow}>02 &nbsp; / &nbsp; PARTS</div>
    <h2>{t("부품 목록과 견적","Parts and estimate")}</h2>
    <p className={s.lead}>{t("상판과 고정추를 합쳐 2 kg과 4 kg으로 구성합니다. 정지 상태에서 하중을 재려면 정적 벤치 항목까지 확인하세요. 제동 중 측정에는 D1–D5가 추가로 필요합니다.",
      "The deck and captive weights total 2 or 4 kg. For weighing at rest, use the static bench list. Braking tests also require D1–D5.")}</p>
    <div className={s.quote}>
      {stages.map(stage=>{
        const count=pending(stage.rows).length;
        return <div key={stage.label[0]}>
          <small>{t(...stage.label)} · {t("소계","Subtotal")}</small>
          <strong aria-live="polite">{money(subtotal(stage.rows))}</strong>
          <p>{count?missing(count)+t(" 제외"," excluded"):t("대기 항목 없음","No pending quotes")}</p>
        </div>;
      })}
    </div>
    <div className={s.orderTools}>
      <div className={s.actions}>
        <button className={s.pill} onClick={save}>{t("견적표 저장","Save estimate")} · CSV <Download size={16}/></button>
        <button className={s.link} onClick={requestList} disabled={!requests.length}>{t("견적 요청 목록","Quote requests")} ({requests.length}) <Download size={16}/></button>
        <button className={s.link} disabled={!owned.length&&!Object.values(quotes).some(Boolean)} onClick={()=>{setOwned([]);setQuotes({})}}>{t("초기화","Reset")}</button>
      </div>
      <p className={s.note}>{date} · {t("배송비 별도. element14 단가는 부가세 별도입니다. ‘보유’를 체크하면 해당 수량 전부를 뺍니다. 회신받은 견적은 원 단위로 입력하고 새로고침 전에 CSV로 저장하세요.",
        "Freight extra. Prices from element14 exclude VAT. Mark owned rows to deduct the full quantity. Enter quotes in US dollars and save as CSV before reloading.")}</p>
      {en&&<p className={s.note}><RateNote rate={rate}/></p>}
      <p className={s.note}>{t("Q1·Q2 가공 견적에 소재가 포함되면 해당 원소재를 ‘보유’로 제외하세요. 규격과 수량은 설계 검토용입니다. 도면·호환성·재고를 확인한 뒤 주문하세요.",
        "If Q1 or Q2 quotes include materials, mark the corresponding blanks as owned. Confirm drawings, compatibility, quantities and stock before ordering.")}</p>
    </div>
    {groups.map((group,i)=>{
      const comparison=group.scope==="reference";
      const count=pending(group.items).length;
      return <details className={s.group} key={group.name[0]} open={i===0}>
        <summary><span>{t(...group.name)} <small>{group.items.length}</small></span>
          <span><span className={s.sum}>{comparison?exclusion:count===group.items.length?t("견적 요청","Request quote"):money(subtotal(group.items))}
            {!comparison&&count>0&&count<group.items.length&&<span>{missing(count)}</span>}</span><ChevronDown size={17}/></span>
        </summary>
        {comparison&&<p className={s.compare}>{t("D5a의 제작 견적과 대조할 단품 가격입니다. 잠금·정격·안전회로 적합성은 미확인입니다. 구매 소계에 더하지 않습니다.",
          "Compare individual prices with the D5a build quote. Locking, ratings and circuit suitability are unverified. These items are excluded from both subtotals.")}</p>}
        <div className={s.tableWrap}>
        <table className={s.table} aria-label={t(...group.name)}>
          <thead><tr><th>{t("품목과 주문처","Item and vendor")}</th><th>{t("수량","Qty")}</th>
            <th>{t("단가","Unit price")}</th><th>{t("금액","Total")}</th>{!comparison&&<th>{t("보유","Owned")}</th>}
          </tr></thead>
          <tbody>{group.items.map(p=><tr key={p.id} data-id={p.id} data-owned={!need(p)}>
            <th scope="row"><span className={s.id}>{p.id}</span><a href={p.url} target="_blank" rel="noreferrer">{label(p)} <ArrowUpRight size={14}/></a>
              <small>{t(...p.spec)}</small>
              <small className={s.seller}>
                <a href={p.url} target="_blank" rel="noreferrer">{p.source} · {p.price===null?t("견적 문의","Request quote"):t("상품 보기","View item")} <ArrowUpRight size={13}/></a>
                {p.alt&&<a href={p.alt.url} target="_blank" rel="noreferrer">{p.alt.source} <ArrowUpRight size={13}/></a>}
              </small>
            </th>
            <td>{p.qty}{meters(p)?" m":p.price===null?t("식"," kit"):""}</td>
            <td data-label={t("단가","Unit price")}>{p.price===null?
              <MoneyInput className={s.amount} placeholder={t("회신가 입력","Quote USD")} aria-label={p.id+t(" 견적 금액 원"," quote USD")}
                disabled={!need(p)} en={en} rate={rate} won={quotes[p.id]??""} onWon={v=>setQuotes({...quotes,[p.id]:v})}
                readWon={text=>{const v=text.replaceAll(",","").trim();return /^(?:[1-9]\d{0,10})?$/.test(v)?v:null}}/>
              :unit(p)}{p.net&&<small className={s.tax}>{tax}</small>}</td>
            <td data-label={t("금액","Total")}>{need(p)&&price(p)===null?t("문의","Pending"):money(subtotal([p]))}</td>
            {!comparison&&<td><label><input type="checkbox" checked={!need(p)} aria-label={p.id+" "+label(p)+t(" 보유"," owned")}
              onChange={e=>setOwned(e.target.checked?[...owned,p.id]:owned.filter(id=>id!==p.id))}/><span>{t("보유","Owned")}</span></label></td>}
          </tr>)}</tbody>
        </table></div>
      </details>;
    })}
    <p className={s.note}>{t("D1 미국 단품가는 국내 세트 견적과 별도로 표시했습니다. D3는 제동 시험에서 E2를 대체합니다. element14에서 주문하려면 제조사 품번으로 ",
      "D1 US prices are separate from the domestic kit. D3 replaces E2 during braking tests. Use the manufacturer numbers for an ")}
      <a className={s.inlineLink} href="https://kr.element14.com/request-a-quote" target="_blank" rel="noreferrer">{t("견적 요청","element14 quote")}</a>
      {t(" 후 "," and review the ")}<a className={s.inlineLink} href="https://kr.element14.com/terms-and-conditions" target="_blank" rel="noreferrer">{t("거래 조건","terms")}</a>{t("을 확인하세요.",".")}</p>
  </section>;
}
