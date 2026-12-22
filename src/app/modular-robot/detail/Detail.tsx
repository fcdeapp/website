"use client";

import {useEffect,useState} from "react";
import Image from "next/image";
import {Download,Menu,Plus,Search,X} from "lucide-react";
import sheet from "../_data/detail.json";
import {options,parts,channels,boards} from "./sources";
import {estimate,energy,type Edits} from "./math";
import HeaderNav from "../_components/HeaderNav";
import AssemblyGuide from "./AssemblyGuide";
import DirectHandling from "./DirectHandling";
import HandlingReview from "./HandlingReview";
import DesignReview from "./DesignReview";
import s from "../robot.module.css";
import c from "./detail.module.css";

const images="/modular-robot/journey/v128/hardware/";
const number=(v:number)=>v.toLocaleString("ko-KR",{maximumFractionDigits:2});
const won=(v:number,en:boolean)=>en?"₩"+number(v):number(v)+"원";
const groupNames=[["구동 모듈","Pods"],["운반 프레임","Frames"],["보조 로봇 H1","Helper H1"],["운송·통관","Logistics"]];
const digits=(v:string)=>v.replace(/[^0-9]/g,"").slice(0,9);

export default function Detail(){
  const [en,set]=useState(false),[menu,toggle]=useState(false);
  const [plan,select]=useState("A"),[group,filter]=useState(-1),[query,search]=useState("");
  const [fx,adjust]=useState(false),[prices,edit]=useState<Edits>({});
  const t=(ko:string,eng:string)=>en?eng:ko;
  useEffect(()=>{
    const choice=new URLSearchParams(location.search).get("lang")??localStorage.getItem("modular-robot.language");
    set(choice==="en");
    // The translated price panel above the deep link has a different height.
    const anchor=location.hash.slice(1);
    if(!["design","handling"].includes(anchor))return;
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
  const {lines,groups,net,tax,paid,reserve,publicSubtotal,remaining,total}=estimate(sheet.items,plan,prices,fx);
  const changed=lines.some(i=>i.revised)||fx;
  const rows=lines.filter(i=>(group<0||i.id[0]==="PFHS"[group])&&
    [i.name,i.id,parts[i.id][0],parts[i.id][3],...channels[parts[i.id][2]]].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const title=(i:typeof lines[number])=>en?parts[i.id][0]:i.name;
  const basis=(i:typeof lines[number])=>{
    if(i.revised)return t("직접 입력","Edited");
    switch(i.priceStatus){
      case "publicLocal":return t("국내 공개가","Local price");
      case "publicForeign":return t("해외 공개가","Foreign price");
      case "rfq":return t("견적 필요","Quote needed");
      case "discontinued":return t("판매처 단종","Discontinued");
      case "unconfirmed":return t("미확인","Unconfirmed");
      default:return t("예비비","Allowance");
    }
  };
  const priceTax=(i:typeof lines[number])=>i.revised?t("세전 입력","Pre-tax input"):i.taxIncluded?t("VAT 포함 표시가","Price includes VAT"):i.id==="P12"||i.id==="S05"?t("VAT 미확인 · 예산 가정","VAT unconfirmed · budget basis"):t("예산 산입 기준","Budget input");
  const lightweight=plan==="D"||plan==="E";
  const price=(i:typeof lines[number])=>i.revised?won(Number(prices[i.id]),en):i.currency==="KRW"?won(i.unit,en):(i.currency==="USD"?"$":"€")+i.unit.toFixed(2);
  const vendor=(i:typeof lines[number])=>parts[i.id][3]??channels[parts[i.id][2]][+en];
  const link=(i:typeof lines[number])=>i.link||channels[parts[i.id][2]][2];
  function csv(){
    const fields=[
      [t("구성","Plan"),"ID",t("품명","Part"),t("수량","Qty"),t("단가","Unit"),t("통화","Currency"),t("적용 환율","Rate"),t("세전 소계(원)","Line net KRW"),t("단가 근거","Basis"),t("조달 후보","Source"),"URL",t("확인 사항","Check"),t("표시가 기준","Unit price basis"),t("포함 VAT(원)","Included VAT (KRW)")],
      ...lines.map(i=>[plan,i.id,title(i),i.qty,i.revised?Number(prices[i.id]):i.unit,i.revised?"KRW":i.currency,i.revised?1:i.rate*(fx&&i.currency!=="KRW"?1.1:1),i.total,basis(i),vendor(i),link(i),en?parts[i.id][1]:i.note,priceTax(i),i.includedTax]),
      ...[
        [t("공개가 반영 소계","Published price subtotal"),publicSubtotal],[t("나머지 예산","Remaining budget"),remaining],
        [t("세전","Net"),net],[t("표시가에 포함된 VAT","VAT included in listings"),paid],[t("세금 예비비","Tax reserve"),reserve],
        [t("잠정 합계","Planning total"),total],
      ].map(([label,v])=>[plan,"",label,"","","KRW","",v]),
      [sheet.rates.date,"",t("ECB 비교환율","ECB reference rates"),"","","","",t("서울 도착 실구매액 미확정","Delivered price to Seoul unconfirmed"),"","",sheet.rates.link],
      ...(lightweight?[[sheet.date,"H11",t("판매처 단종: 대체품·성능 미확정","Discontinued at supplier; replacement and performance unconfirmed")]]:[]),
      [sheet.date,t("1.2.6 가격표 기준 · 1.2.8 추가 전장과 DF-1 독립 전원, 1.2.10 가드 센서·카메라 추가분, 1.2.13-a H1 자율 체결 기구·스트랩·소켓, R1 변경과 R2·R3 모듈, 가공 변경, 외주 조립, 시험과 인증 비용 별도","1.2.6 estimate. Excludes 1.2.8 electronics, DF-1 power, 1.2.10 guard sensor/camera additions, 1.2.13-a H1 autonomous rigging hardware, R1 revisions and R2 and R3 modules, machining changes, outsourced assembly, testing and certification.")],
    ];
    const content=fields.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(",")).join("\r\n");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob(["\uFEFF"+content],{type:"text/csv;charset=utf-8"}));
    a.download="deulso-"+plan+"-"+sheet.date+".csv";a.click();
    window.setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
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
      <section className={c.hero}>
        <div>
          <h1>{t("들소 한 세트의 잠정 예산","Planning budget per set")}</h1>
          <div className={c.total} aria-live="polite">{en&&<small>₩</small>}{number(total)}{!en&&<small>원</small>}</div>
          <dl className={c.costEvidence}>
            <div><dt>{t("공개가 반영","Published prices")}</dt><dd>{won(publicSubtotal,en)}</dd></div>
            <div><dt>{t("나머지 세전 예산","Remaining before tax")}</dt><dd>{won(remaining,en)}</dd></div>
          </dl>
          <p>{options[plan][2+Number(en)]}</p>
          {lightweight&&<p className={c.costWarning}>{t("A010은 Seeed 판매 단종입니다. 대체품 조달과 성능은 미확정입니다.","Seeed discontinued A010. Replacement supply and performance remain unconfirmed.")}</p>}
          <label className={c.pick}>{t("조달 구성","Configuration")}
            <select aria-label={t("조달 구성","Configuration")} value={plan} onChange={e=>{select(e.target.value);filter(-1);search("")}}>
              {sheet.plans.map(p=><option key={p.id} value={p.id}>{p.id} · {options[p.id][+en]}</option>)}
            </select>
          </label>
          <small>{sheet.date} · {t("v1.2.6 기준 · R1 변경분과 R2·R3 모듈 별도 · 도착가 미확정","v1.2.6 base · R1, R2 and R3 excluded · Delivery total unconfirmed")}</small>
        </div>
        <Image priority unoptimized src={images+"view-set_S.webp"} alt={t("레일 두 개를 받치는 구동 모듈 네 대","Four drive pods under two load rails")} width={1500} height={1000}/>
      </section>
      <DirectHandling en={en}/>
      <HandlingReview en={en}/>
      <DesignReview en={en}/>
      <section id="parts">
        <div className={c.heading}>
          <h2>{t("부품별 견적","Parts and sourcing")}</h2>
          <button onClick={csv} className={c.soft}><Download size={15}/>{t("한 세트 견적 CSV","Export set CSV")}</button>
        </div>
        <p>{t("품목을 열어 조달처와 확인 사항을 보고, 받은 견적을 입력해 총액을 다시 계산하세요.","Open a part for sourcing notes. Enter a quote to recalculate the price of the set.")}</p>
        <div className={c.breakdown}>
          {[...groups,tax].map((amount,i)=>{
            const content=<><span>{i===4?t("VAT·세금 예비비","VAT and tax reserve"):groupNames[i][+en]}</span><strong>{won(amount,en)}</strong>
              <i><span style={{width:amount/Math.max(1,...groups)*100+"%"}}/></i></>;
            return i===4?<div key={i}>{content}</div>:<button disabled={!amount&&!lines.some(r=>r.id.startsWith("PFHS"[i]))} key={i} aria-pressed={group===i} onClick={()=>{filter(group===i?-1:i);search("")}}>{content}</button>;
          })}
        </div>
        <div className={c.tools}>
          <label><Search size={16}/><input type="search" value={query} placeholder={t("품명, 부품 번호, 조달처","Part, ID or source")} aria-label={t("부품 검색","Find a part")} onChange={e=>search(e.target.value)}/></label>
          <button onClick={()=>{filter(-1);search("")}}>{t("전체","All")} ({lines.length})</button>
          <label><input type="checkbox" checked={fx} onChange={e=>adjust(e.target.checked)}/>{t("외화 단가 10% 상승","Foreign prices +10%")}</label>
          {changed&&<button onClick={()=>{edit({});adjust(false)}}>{t("금액 초기화","Reset prices")}</button>}
        </div>
        <div className={c.table}>
          <div className={c.row+" "+c.head}><span>{t("품명","Item")}</span><span>{t("수량","Qty")}</span><span>{t("단가","Unit price")}</span><span>{t("세전 소계","Net amount")}</span></div>
          {rows.map(i=><details key={i.id}>
            <summary className={c.row}>
              <span className={c.name}><small>{i.id}</small>{title(i)}</span>
              <span>{i.qty}</span>
              <span className={c.unit}>{price(i)}<small>{basis(i)}</small></span>
              <span>{won(i.total,en)}</span><Plus size={16} strokeWidth={1.45}/>
            </summary>
            <div className={c.expanded}>
              <div><small>{i.link?t("확인한 페이지","Source page"):t("조달 문의 후보","Sourcing lead")}</small>
                {link(i)?<a href={link(i)} target="_blank" rel="noreferrer" className={c.soft}>{vendor(i)}</a>:<strong>{vendor(i)}</strong>}
              </div>
              <div><small>{t("견적 전 확인","Before requesting a quote")}</small>{en?parts[i.id][1]:i.note}
                <small>{i.revised?"KRW":i.currency} {number(i.revised?Number(prices[i.id]):i.unit)} × {i.qty}{!i.revised&&i.rate>1&&" × "+number(i.rate*(fx?1.1:1))} · {priceTax(i)}</small>
              </div>
              <label>{t("받은 단가 · 세전 원화","Quoted unit price · KRW before tax")}
                <input inputMode="numeric" maxLength={9} placeholder={number(Math.round(i.total/i.qty))} value={prices[i.id]??""} onChange={e=>edit({...prices,[i.id]:digits(e.target.value)})}/>
                <small>{t("비우면 원래 단가가 적용됩니다.","Clear to restore the base price.")}</small>
              </label>
            </div>
          </details>)}
          {!rows.length&&<p>{t("조건에 맞는 품목이 없습니다.","No matching items.")}</p>}
        </div>
        <div className={c.sum}>
          <div><span>{t("조회 품목","Filtered items")} · {rows.length}</span>{won(rows.reduce((a,i)=>a+i.total,0),en)}</div>
          <div><span>{t("구성 전체 세전 소계","Set before tax")}</span>{won(net,en)}</div>
          {paid>0&&<div><span>{t("표시가에 포함된 VAT","VAT included in listings")}</span>{won(paid,en)}</div>}
          <div><span>{t("나머지 금액의 세금 예비비 10%","10% reserve on remaining amounts")}</span>{won(reserve,en)}</div>
          <div><span>{t("한 세트 잠정 합계","Planning total per set")}</span><strong>{won(total,en)}</strong></div>
        </div>
        <p>{t("v1.2.6 기준 예산입니다. v1.2.8 추가 전장·DF-1 독립 전원, v1.2.10 가드 센서·4방향 RGB-D, v1.2.13-a H1 자율 체결 기구 및 후속 설계 변경은 별도입니다. 외주 조립·재가공·시험·인증 비용도 포함하지 않았습니다.","This budget covers v1.2.6. Later electronics, independent DF-1 power, guard sensors, four-way RGB-D and H1 rigging hardware are separate, as are subsequent design changes. Outsourced assembly, rework, testing and certification are excluded.")}</p>
        <details className={c.more}><summary>{t("가격 기준과 발주 전 확인 사항","Cost assumptions and procurement checks")}<Plus size={18}/></summary>
          <p><a href={sheet.rates.link} target="_blank" rel="noreferrer" className={c.costLink}>{sheet.rates.date} · {t("ECB 기준환율","ECB reference rates")}</a> · {t("공개 외화 가격은 USD 1 ≈ 1,345.05원, EUR 1 = 1,439.74원으로 줄마다 반올림했습니다. 재확인하지 못한 외화 항목은 원래 가정을 유지합니다. 직접 입력한 세전 원화는 같은 품번에 적용되며 페이지를 닫으면 사라집니다. 표시가에 포함된 VAT에는 10%를 다시 더하지 않습니다.","Checked listings use USD 1 ≈ KRW 1,345.05 and EUR 1 = KRW 1,439.74, rounded per line. Unconfirmed foreign prices keep their earlier assumptions. Pre-tax edits stay with the part ID until the page closes. The 10% reserve excludes VAT-inclusive prices.")}</p>
          <p>{t("가정 단가는 공급사 견적을 받기 전의 예산입니다. 특히 F01 인양 구동기와 P07 승강 장치의 하중 조건과 단가를 먼저 확인하세요. 재고, 국내 배송, 납기와 조립 적합성은 미확인입니다.","Allowances are provisional. Verify loaded performance and pricing for F01 and P07 first. Stock, delivery, lead time and fit are unconfirmed.")}</p>
        </details>
      </section>
      <Sensors en={en}/>
      <Assembly en={en} home={home}/>
      <Power en={en}/>
    </main>
  </div>;
}

function Assembly({en,home}:{en:boolean;home:string}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [board,change]=useState<keyof typeof sheet.boards>("nav");
  const pcb=sheet.boards[board];
  return <section id="assembly" aria-labelledby="assembly-heading">
    <h2 id="assembly-heading">{t("조립 순서","Assembly sequence")}</h2>
    <p>{t("파란 부품과 점선으로 결합 자리를 찾고, 설명에서 끼우는 방향을 확인하세요.", "Use the blue parts and dashed arrows to find each joint, then follow the instructions for the fitting direction.")}</p>
    <AssemblyGuide en={en}/>
    <p>{t("기구 v1.2.6과 전장 배치 v1.2.8 CAD에 따른 가조립 안내입니다. 실물 제작·통전·인양에 앞서 체결 사양과 배선, 간섭 및 하중 유지 검증이 필요합니다.", "This dry-fit guide uses the v1.2.6 mechanical and v1.2.8 electronics CAD. Fasteners, wiring, clearance and load retention need verification before physical fabrication, power-up or lifting.")}</p>
    <details className={c.more}><summary>{t("기판 9종 · 21장의 세부 부품표","Component list for 21 boards across 9 designs")}<Plus size={18}/></summary>
      <p>{t("실장 부품 1,113개에 대한 수량표입니다. 앞의 제어·배선 묶음과 중복될 수 있어 별도 금액을 더하지 않았습니다.","1,113 on-board components. These can overlap the control and wiring allowances and are not added to the price twice.")}</p>
      <div className={c.circuit}>
        <Image unoptimized src={images+board+".png"} width={700} height={460} alt={boards[board][+en]}/>
        <div><select aria-label={t("기판 종류","Board")} value={board} onChange={e=>change(e.target.value as keyof typeof sheet.boards)}>
          {Object.entries(sheet.boards).map(([name,b])=><option value={name} key={name}>{boards[name][+en]} × {b.copies}</option>)}
        </select>
        <table><thead><tr><th>{t("부품·규격","Component")}</th><th>{t("장당","Each")}</th><th>{t("전체","Total")}</th></tr></thead>
          <tbody>{pcb.lines.map(r=><tr key={r.value+r.footprint}><td>{r.value}<small>{r.footprint.split(":").pop()} · {r.spec}</small></td><td>{r.qty}</td><td>{r.qty*pcb.copies}</td></tr>)}</tbody>
        </table></div>
      </div>
      <p>{t("선택 사양을 포함한 커넥터 하우징","Connector housings including options")} · PHR-4 × {sheet.connectors["PHR-4"]}, PHR-8 × {sheet.connectors["PHR-8"]}. {t("앰프 쪽 외부 저항 R_EXT1은 기판 수량과 별도입니다.","External amplifier resistor R_EXT1 is separate.")}</p>
    </details>
    <a className={c.soft} href={home+"#engineering"}>{t("기판과 배선 3D 보기","Inspect wiring in 3D")}</a>
  </section>;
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
    <p>{t("한 번 충전했을 때 실제로 몇 시간 움직이는지는 아직 측정하지 않았습니다. 충전 단자, 분리형 여부, 팩 용량과 전압, 충전기 사양과 v1.2.10 센서·카메라 추가 소비전력도 실물 확정 전입니다.","Runtime has not been measured. Connector type, removability, capacity, voltage, charger spec, and v1.2.10 sensor/camera draw budget are still open prior to physical build.")}</p>
    <dl className={c.power}>
      <div><dt>{t("구동 모듈 4대","Four drive pods")}</dt><dd>{t("P08은 포드마다 전지와 배터리 관리 장치(BMS), 충전 경로를 독립적으로 두는 가정입니다. 24 V 표기는 모터 후보의 사양입니다.","P08 assumes an independent battery, BMS and charge path for each pod. The 24 V figure describes a motor candidate.")}</dd></div>
      <div><dt>{t("보조 로봇 H1","H1 helper")}</dt><dd>{t("H05는 별도 전지와 BMS, 충전 비용을 화면과 음성 장치 비용에 묶었습니다. 주행과 센서, 연산 장치의 소비전력을 합쳐야 합니다.","H05 groups a separate battery, BMS and charging with display and audio. Total draw includes drive, sensors and computing.")}</dd></div>
      <div><dt>{t("인양 장치 DF-1","DF-1 lifter")}</dt><dd>{t("포드가 들어오기 전에도 작동해야 해 별도 전원과 하중 유지가 필요합니다. 전원 구성과 비용을 추가로 검토해야 합니다.","Needs independent power and retention before the pods can move under the load. Supply design and cost remain open.")}</dd></div>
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

function Sensors({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const pillars:[string,string][]=[
    [t("155 mm 정면·측면 + 4방향 RGB-D","155 mm LiDAR + 4-way RGB-D"),
      t("155 mm 높이 609빔(152°) 정면 라이다와 좌우 2개 측면 거리계, 전·좌·우·후 RGB 및 깊이 시야를 결합해 주행 경로와 적재물을 감시합니다.","Combines a 609-ray (152°) 155 mm front LiDAR, 2 side rangers, and Front/Left/Right/Rear RGB + Depth views to track clear paths and payloads.")],
    [t("6단 가드 평면 (35–1,760 mm)","6-layer guard planes (35–1,760 mm)"),
      t("35·85·186·440·1,220·1,760 mm 6개 높이(각 181빔, 180°)에서 저상 문턱·반려견·가구 하단·보행자 상체를 동시 감지합니다.","Scans six heights (35, 85, 186, 440, 1220, 1760 mm; 181 rays × 180° each) to spot low thresholds, pets, cargo undersides, and pedestrians.")],
    [t("4종 인터록 · 120 ms 워치독","4 safety interlocks · 120 ms watchdog"),
      t("가드 베토, 센서 신선도(120 ms 초과 시 정지), 광학 호출 허가(45 ms 누름 · 3프레임 LED), 통로 여유폭(편측 40 mm · 6프레임 안정)을 실시간 판정합니다.","Evaluates guard vetoes, 120 ms freshness limit, optical call permit (45 ms press + 3 LED frames), and width clearance (40 mm/side × 6 stable frames).")]
  ];
  const hardware:[string,string,string][]=[
    [t("정면·측면 라이다 (155 mm · 609빔)","Front/side LiDAR (155 mm · 609 rays)"),"H01 · H10",t("1.2.6 기본 + 1.2.8 별도","1.2.6 base + 1.2.8 excl.")],
    [t("6단 가드 평면 스캔 (35–1,760 mm)","6-layer guard planes (35–1,760 mm)"),t("신규 추가","Added"),t("1.2.10 별도 견적","1.2.10 quote needed")],
    [t("4방향 RGB + 깊이 카메라 (전·좌·우·후)","4-way RGB + Depth cameras (F/L/R/B)"),"H05 · H11",t("시야 확장 별도","Vision expansion excl.")],
    [t("IMU·인코더·정지 워치독 (120 ms)","IMU, encoders & 120 ms watchdog"),"P02 · H02 · H12",t("1.2.6/1.2.8 혼용","1.2.6/1.2.8 split")],
    [t("광학 호출·비콘·문열림 허가 링크","Optical call, beacon & gate permit"),"H03 · H13",t("광학/비콘 별도","Optics/beacon excl.")]
  ];
  const rules:[string,string,string][]=[
    [t("저상/화물/보행자 가드 베토","Guard clearance veto"),t("stop / slow / pass 실시간 판정","Real-time stop / slow / pass"),"35–1,760 mm"],
    [t("센서 프레임 신선도 감시","Sensor freshness watchdog"),t("120 ms 초과 시 정지 베토","Stop veto above 120 ms"),"≤ 120 ms"],
    [t("승강기 호출 광학 확인","Optical elevator permit"),t("45 ms 누름 + LED 3프레임 확인","45 ms press + 3 LED frames"),"3 frames"],
    [t("문폭·통로 안정 여유 판정","Passage width stability"),t("편측 40 mm · 6프레임 연속 확인","40 mm/side × 6 stable frames"),"± 40 mm"]
  ];
  return <section id="sensors">
    <h2>{t("센서·카메라·판단 구성 (v1.2.10)","Sensing, cameras and decision stack (v1.2.10)")}</h2>
    <p>{t("38개 부품 견적(1.2.6 기준)에는 구동 모듈·프레임·H1 기본 구조가 포함되며, v1.2.10에서 검증한 6단 가드 센서와 4방향 RGB-D 카메라, 광학 호출 인터록은 1.2.8 추가 전장과 함께 별도 견적 항목으로 분리되어 있습니다.","The 38-item 1.2.6 BOM covers pods, frames and base H1 mechanics. The v1.2.10 6-layer guard array, 4-way RGB-D cameras and optical permit hardware sit outside the base price alongside 1.2.8 electronics additions.")}</p>
    <dl className={c.power}>
      {pillars.map(([title,desc],i)=><div key={i}><dt>{title}</dt><dd>{desc}</dd></div>)}
    </dl>
    <div className={c.circuit}>
      <div>
        <h3>{t("센서·카메라별 BOM 반영 범위","Sensor & camera BOM coverage")}</h3>
        <table>
          <thead><tr><th>{t("구성 항목","Subsystem")}</th><th>BOM</th><th>{t("견적 상태","Budget scope")}</th></tr></thead>
          <tbody>{hardware.map(([name,bom,scope],i)=><tr key={i}><td>{name}</td><td>{bom}</td><td>{scope}</td></tr>)}</tbody>
        </table>
      </div>
      <div>
        <h3>{t("v1.2.10 안전 인터록 판정 기준","v1.2.10 safety interlock thresholds")}</h3>
        <table>
          <thead><tr><th>{t("인터록","Interlock")}</th><th>{t("동작","Rule")}</th><th>{t("기준값","Threshold")}</th></tr></thead>
          <tbody>{rules.map(([name,rule,val],i)=><tr key={i}><td>{name}</td><td>{rule}</td><td>{val}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  </section>;
}
