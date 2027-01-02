import Image from "next/image";
import {ArrowRight,Check,ChevronDown,ChevronLeft,ChevronRight,MapPin,Move,MousePointer2,RefreshCw,RotateCw,Shuffle,Smartphone,Trash2,X} from "lucide-react";
import {useEffect,useRef,useState} from "react";
import {itemName,kinds,label,loads,research,catalog,photo,sites,describe,type Item,type Load,type Maps,type Plan,type Translate,type Change} from "./contract";
import {orderText} from "./Phone";
import type {useTrial} from "./useTrial";
import {RateNote,dollars,useRate} from "../_components/exchange";
import s from "./studio.module.css";
import {categories} from "../_data/furnitureLabels";
import {names} from "../_data/siteNames";
type Trial=ReturnType<typeof useTrial>;

function Inventory({cargo,select,en,t,close}:{cargo:Load;select:(l:Load)=>void;en:boolean;t:Translate;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [all,expand]=useState(!!cargo.product),[term,find]=useState(""),[group,filter]=useState("");
  const normal=(v:string)=>v.normalize("NFKD").toLowerCase().replace(/\s+/g,"");
  const results=(all?catalog:research).filter(c=>(!all||!group||c.group===group)&&
    (!term||normal([c.ko,c.en,c.name,c.sku,c.id,c.product].join(" ")).includes(normal(term))));
  useEffect(()=>{const d=ref.current;d?.showModal();return ()=>d?.close()},[]);
  return <dialog ref={ref} className={s.dialog+" "+s.inventory} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <div>
      <div className={s.line}><h2>{t("옮길 짐 선택","Select cargo")}</h2><button className={s.icon} onClick={close} aria-label={t("닫기","Close")}><X size={20}/></button></div>
      <div className={s.switch}>
        <button onClick={()=>{expand(false);find("")}} aria-pressed={!all}>{t("연구 구성 13종","Study loads · 13")}</button>
        <button onClick={()=>{expand(true);find("")}} aria-pressed={all}>{t("가구 100종","Catalogue · 100")}</button>
      </div>
      <p>{all?t("연구 구성이 없는 제품은 카탈로그 치수와 질량으로 운반틀과 무게중심을 추정합니다. 실제 운반이 검증된 품목을 뜻하지 않습니다.",
        "For products outside the study, frame and centre of mass are estimates from catalogue values. These are not verified moves."):
        t("들소 연구에 쓰인 가구·상자 구성입니다. 고른 짐은 출발 세대에 놓입니다.","Study furniture and box sets. Your choice is placed in the departure unit.")}</p>
      {all&&<div className={s.filters}>
        <input type="search" placeholder={t("가구 이름·제품 코드","Name or SKU")} aria-label={t("가구 검색","Search furniture")} value={term} onChange={e=>find(e.target.value)}/>
        <select aria-label={t("제품 분류","Category")} value={group} onChange={e=>filter(e.target.value)}>
          <option value="">{t("모든 종류","All categories")}</option>
          {Object.entries(categories).filter(([k])=>k!=="boxes").map(([k,v])=><option key={k} value={k}>{v[+en]}</option>)}
        </select></div>}
      {!results.length&&<p>{t("해당하는 가구가 없습니다.","No matching products.")}</p>}
      <div className={s.gallery}>{results.map(c=><button key={c.id} data-cargo={c.id} onClick={()=>{select(c);close()}} aria-pressed={cargo.id===c.id}>
        <Image unoptimized alt="" loading="lazy" src={photo(c)} width={134} height={94}/><b>{label(c,en)}</b>
        <small>{c.estimated?"≈ ":""}{c.kg} kg · {Math.round(c.frame[1]*1000)} mm {t("폭","wide")}</small>
        {all&&<small>{c.product?t("추정 구성","Estimated"):t("연구 구성","Study")} · {c.sku||"F"+c.id.padStart(3,"0")}</small>}</button>)}</div>
    </div>
  </dialog>;
}
export function CargoPicker({cargo,en,t,select,disabled=false}:{cargo:Load;en:boolean;t:Translate;select:(l:Load)=>void;disabled?:boolean}){
  const [open,show]=useState(false);
  return <>
    <button className={s.chosen} disabled={disabled} data-pick-load onClick={()=>show(true)}>
      <Image unoptimized src={photo(cargo)} alt="" width={86} height={68}/>
      <span><b>{label(cargo,en)}</b><small>{cargo.estimated?"≈ ":""}{cargo.kg} kg · {cargo.size.map(v=>Math.round(v*1000)).join(" × ")} mm</small>{cargo.product&&<small>{t("추정 구성","Estimated frame")} · {cargo.sku}</small>}</span>
      {!disabled&&<ChevronRight size={17}/>}
    </button>
    {open&&<Inventory {...{cargo,en,t,select}} close={()=>show(false)}/>}
  </>;
}
export function SelectSite({k,title,en,change,disabled}:{k:string;title:string;en:boolean;change:(k:string)=>void;disabled:boolean}){
  return <label className={s.location}><span>{title}</span><select value={k} onChange={e=>change(e.target.value)} disabled={disabled}>
    {Object.keys(sites).map(key=><option key={key} value={key}>{names[key][+en]} · {en?sites[key].building.replace("동",""):sites[key].building}</option>)}
  </select><ChevronDown size={15}/></label>;
}

export function LinkPanel({trial,en,t,plan,go,cancel}:{trial:Trial;en:boolean;t:Translate;plan:Plan;go:()=>void;cancel:()=>void}){
  const {order,working,problem}=trial;
  const [ok,tick]=useState(false);
  const rate=useRate(en);
  return <div className={s.stack}>
    <div className={s.line}><b>{t("들소 앱 연동","Deulso app")}</b><button disabled={working} className={s.text} onClick={cancel}><ChevronLeft size={14}/>{t("설정으로","Settings")}</button></div>
    {problem&&<p role="alert" className={s.alert}>{describe(problem,t)}</p>}
    {!order?<><p className={s.note}>{t("들소 한국 서버에 짐 종류·수량·치수·무게와 단지 간 거리만 보내 모의 견적을 받습니다. 집 주소, 영상과 센서 패킷은 보내지 않습니다.",
      "Request a simulated quote from the Korean Deulso server using item type, quantity, dimensions, weight and inter-site distance. No addresses, images or sensor data.")}</p>
      <button data-quote className={s.primary} disabled={working} onClick={()=>trial.quote(plan)}>{working?t("서버 확인 중","Connecting"):t("모의 견적 요청","Request test quote")}<ArrowRight size={17}/></button></>:
      <>
        <div className={s.quote}><small>{t("참고 거리","Reference trip")} {order.distance} km · {order.count} {t("개","items")} · {order.kg} kg</small>
          <strong>{order.estimate?.map(v=>en?dollars(v/rate.krw,0):v.toLocaleString("en-US")).join(" – ")}{!en&&" 원"}</strong>{en&&<RateNote rate={rate}/>}<small>{t("모의 금액 · 결제 및 실제 배차 없음","Example only. No payment or actual dispatch.")}</small></div>
        {order.review?<><p className={s.alert}>{describe("manual_review_required",t)}</p>
          <button className={s.secondary} onClick={cancel}>{t("기기 단독 시험으로 돌아가기","Return to standalone test")}</button></>:
          !order.confirmed?<><label className={s.check}><input type="checkbox" checked={ok} onChange={e=>tick(e.target.checked)}/>{t("모의 주문의 포장·결속과 집결지·공용부 사용 확인을 시험 조건으로 설정합니다.","Simulate packing, restraint and approval of the staging and shared areas.")}</label>
            <small>{t("체크리스트의 역할만 서버로 보냅니다. 사진이나 실제 현장 승인 자료는 사용하지 않습니다.","Only checklist roles are sent. This does not supply photographs or real clearances.")}</small>
            <button data-confirm className={s.primary} disabled={!ok||working} onClick={trial.confirm}>{working?t("등록 중","Connecting"):t("시험 로봇 등록","Register simulator")}</button></>:
          <>
            <div className={s.line}><b><Check size={16}/> {orderText(order,t)}</b><span>SIM · {order.robot}</span></div>
            <button data-pair className={s.secondary} onClick={()=>trial.pair(true)} disabled={order.control==="stopped"}><Smartphone size={16}/>{t("휴대폰 연결","Pair phone")}</button>
            <button className={s.primary} onClick={go} disabled={working||!!problem||order.control!=="active"||trial.loading}>{t("연동 시험 시작","Start linked test")}<ArrowRight size={17}/></button>
            {order.control==="paused"&&<button className={s.text} onClick={()=>trial.control("resume")}>{t("통로 확인 후 재개","Confirm and resume")}</button>}
          </>}
      </>}
  </div>;
}
export function Tuning({t,plan,config,refresh,scatter,importFile}:{t:Translate;plan:Plan;config:(v:Partial<Plan>)=>void;refresh:()=>void;scatter:()=>void;importFile:(f:File)=>void}){
  return <details className={s.details}>
    <summary>{t("시험 조건","Test settings")}<span>{t("시드","Seed")} {plan.seed}<ChevronDown size={15}/></span></summary>
    <div className={s.stack}>
      <div className={s.switch}>{["full","origin","arrival"].map((k,i)=><button key={k} onClick={()=>config({mode:k})} aria-pressed={k===plan.mode}>
        {t(["전 과정","출발만","도착만"][i],["Full","Pickup","Delivery"][i])}</button>)}</div>
      <div className={s.line}><label>{t("시드","Seed")} <input aria-label={t("시드","Seed")} type="number" value={plan.seed} min={0} max={99999999} onChange={e=>config({seed:Math.max(0,Math.min(99999999,Math.trunc(+e.target.value)))})}/></label>
        <button className={s.text} onClick={refresh}><RefreshCw size={14}/>{t("새 시드","New seed")}</button></div>
      <label className={s.line}>{t("거리 오차 범위","Range noise")}<select value={plan.error} onChange={e=>config({error:+e.target.value})}>{[0,2,5,10,20].map(n=><option key={n} value={n}>±{n} mm</option>)}</select></label>
      <label className={s.check}><input type="checkbox" checked={plan.hold} onChange={e=>config({hold:e.target.checked})}/>{t("리프트 버튼을 직접 누르기","Manual tail-lift hold")}</label>
      <button className={s.secondary} onClick={scatter}><Shuffle size={16}/>{t("임의 장애물 추가","Add random obstacles")}</button>
      <label className={s.smallLink}>{t("시험 조건·로그 불러오기","Load a scenario or trace")}
        <input className={s.hidden} type="file" accept="application/json" onChange={e=>{if(e.target.files?.[0])importFile(e.target.files[0]);e.target.value=""}}/></label>
    </div>
  </details>;
}
export function Obstacles({zone,geometry,t,en,items,draft,change,apply,ahead,selected,choose,running,finished,transfer}:{
  zone:string;geometry:Maps;t:Translate;en:boolean;items:Item[];draft:Item;change:(item:Item)=>void;
  apply:(c:Change)=>void;ahead:()=>void;selected:number;choose:(v:Item|null)=>void;running:boolean;finished:boolean;transfer:(v:Item)=>void;
}){
  const set=(fields:Partial<Item>)=>change({...draft,...fields});
  const selectedItem=items.find(o=>o.id===selected);
  const load=loads.find(q=>q.id===draft.model);
  return <>
    <p className={s.note}>{t("물체를 고르고 장면의 바닥을 누르세요. 다른 구역에도 미리 놓을 수 있습니다.","Choose an object and tap the ground. You can also prepare a later section.")}</p>
    <div className={s.objects}>{kinds.map((k,i)=><button key={k} data-add={k} aria-pressed={draft.kind===k&&!selectedItem} disabled={finished}
      onClick={()=>{
        choose(null);const o=geometry.pickItem(zone,k,0,0);
        if(i===5){const c=loads[6];o.model=c.id;[o.length,o.width,o.height]=c.size}
        change(o);
      }}>{itemName(k,t)}</button>)}</div>
    {selectedItem&&<div className={s.line}><span><Move size={15}/> {t("이동할 바닥을 누르세요","Tap the new location")}</span>
      <button className={s.text} onClick={()=>choose(null)}>{t("취소","Cancel")}</button></div>}
    {load&&<CargoPicker cargo={load} t={t} en={en} select={c=>set({model:c.id,length:c.size[0],width:c.size[1],height:c.size[2]})}/>}
    <div className={s.stack}>
      <label className={s.line}><span><RotateCw size={15}/> {t("방향","Angle")}</span>
        <input type="range" min="-180" max="180" step="5" value={Math.round(draft.angle*180/Math.PI)} onChange={e=>set({angle:+e.target.value*Math.PI/180})}/>{Math.round(draft.angle*180/Math.PI)}°</label>
      {!load&&draft.kind!=="person"&&<div className={s.sizes}>
        {(["length","width","height"] as const).map((k,i)=><label key={k}>{t(["길이","너비","높이"][i],["Length","Width","Height"][i])} m
          <input type="number" min={i===2?.05:.1} max={[5,4,2.5][i]} step=".05" value={draft[k]} onChange={e=>set({[k]:+e.target.value})}/></label>)}
      </div>}
      <label className={s.check}><input type="checkbox" checked={draft.range>0}
        onChange={e=>set(e.target.checked?{range:2.4,speed:.8}:{range:0,speed:0})}/>{t("지정 방향으로 왕복","Move back and forth")}</label>
      {draft.range>0&&<><label className={s.line}>{t("거리","Distance")} <input type="range" min=".2" max="12" step=".1" value={draft.range} onChange={e=>set({range:+e.target.value})}/>{draft.range.toFixed(1)} m</label>
        <label className={s.line}>{t("속도","Speed")} <input type="range" min=".1" max="1.8" step=".1" value={draft.speed} onChange={e=>set({speed:+e.target.value})}/>{draft.speed.toFixed(1)} m/s</label></>}
      {running&&!selectedItem&&<button className={s.secondary} data-ahead onClick={ahead} disabled={finished}><MapPin size={16}/>{t("현재 진로 앞에 놓기","Place ahead")}</button>}
      {selectedItem&&<button className={s.secondary} disabled={finished} onClick={()=>apply({op:"move",item:{...draft,x:selectedItem.x,y:selectedItem.y,zone},id:selected})}>{t("변경 적용","Apply changes")}</button>}
    </div>
    <div className={s.line}><h3>{t("이 구역의 물체","In this section")} · {items.length}</h3>
      {items.length>0&&<button className={s.text} disabled={finished} onClick={()=>apply({op:"clear",zone})}>{t("모두 삭제","Clear")}</button>}</div>
    {items.map(o=><div className={s.row} key={o.id}>
      <button className={s.text} disabled={finished} aria-pressed={o.id===selected} onClick={()=>choose(o)}>
        <MousePointer2 size={14}/>{o.model?label(loads.find(c=>c.id===o.model)!,en):itemName(o.kind,t)}
        <small>{o.x.toFixed(2)}, {o.y.toFixed(2)}</small></button>
      {o.model&&!running&&zone==="fromHome"&&<button className={s.text} onClick={()=>transfer(o)}>{t("운반","Carry")}</button>}
      <button className={s.icon} disabled={finished} aria-label={t("삭제","Remove")} onClick={()=>apply({op:"remove",id:o.id})}><Trash2 size={16}/></button>
    </div>)}
  </>;
}
