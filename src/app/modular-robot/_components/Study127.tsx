"use client";

import {useEffect,useState} from "react";
import catalog from "../../../../public/modular-robot/journey/v126/catalog.json";
import {names} from "../_data/siteNames";
import {profile,methodNames,fleetNames} from "../_data/study127";
import StudyView from "./StudyView";
import Help from "./Help";
import {HistoricalStatus,historicalLabel,historicalReason,historicalRow} from "./HistoricalReview";
import c from "./study.module.css";

type Decision={status:string;uid?:string;yaw?:number;initial?:number;both?:boolean};
type Measure={seconds:number;passed:boolean;reasons:string[];clear:number[];tilt:number;slip:number;peak:number};
type Cold={id:number;site:string;uid:string;k:number;rail:string;station:number;half:number};
type Trials={
  cases:Record<string,Record<number,Record<string,Decision>>>;
  cold:Cold[];excluded:Record<number,string>;vehicles:Record<number,boolean[][]>;
};
type Door={site:string;name:string;mode:string;width:number;height:number;items:Record<number,{fixed:string;yaw:string}>};
const items=catalog.products.filter(p=>p.primary);
const messages:Record<string,[string,string]>={
  NO_SEAT:["지지 위치 없음","No support position"],NO_PATH:["경로 없음","No path"],
  REJECT_GAP:["여유 부족","Insufficient clearance"],GAP:["여유 부족","Insufficient clearance"],
  NO_NET:["순중량 미확인","Unverified net mass"],OVER_200:["연구 상한 200 kg 초과","Over 200 kg study limit"],
  tilt:["기울기 초과","Tilt limit"],initial:["초기 겹침","Initial overlap"],slip:["가구 밀림","Slip"],force:["하중 초과","Force limit"],
  end:["목표점 미도달","Target missed"],stop:["주행 중단","Run stopped"],reserve:["정차 여유 부족","Insufficient reserve"],
  pod_contact:["모듈 간 접촉","Pod contact"],track:["경로 이탈","Tracking error"],contact:["접촉","Contact"],
  CLOSED:["닫힘","Closed"],NO_APERTURE:["폭·높이 부족","No opening fits"],NO_ROBUST_APERTURE:["오차 여유 부족","Margin too small"],
  CLEAR_SECTION:["단면 적합","Section fits"],FLOOR_BAND:["바닥 단차","Floor step"],
  closed_center:["중앙 닫힘","Closed"],open_low:["개방","Open"],open_raised:["높이 보정","Raised"],
  closed_0:["닫힘","Closed"],closed_45:["닫힘 +45 mm","Closed +45 mm"],open_0:["개방","Open"],open_45:["개방 +45 mm","Open +45 mm"],
};
const rooms:Record<string,string>={main_entry:"현관",bedroom:"침실",bathroom:"욕실",storage:"창고",utility:"다용도실",rear_balcony:"후면 발코니"};
const uri="/modular-robot/journey/v127/";
async function read<T,>(file:string,signal:AbortSignal):Promise<T>{
  const response=await fetch(uri+file+".json",{signal});
  if(!response.ok)throw Error(file);
  return response.json();
}

function Sections({en,site,id}:{en:boolean;site:string;id:number}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [doors,setDoors]=useState<Door[]>(),[failed,fail]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    read<Door[]>("doors",ctrl.signal).then(setDoors).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[]);
  const label=(code:string)=>messages[code]?.[+en]??code.replace("deg","°");
  const room=(key:string)=>en?key.replaceAll("_"," "):key.replace(/^(\d+)_([a-z_]+?)(?:_(\d+))?$/,(_,size,name,n)=>size+"형 "+rooms[name]+(n?" "+n:""));
  if(!doors)return <p role="status">{failed?t("검사표를 열 수 없습니다. 닫고 다시 열어주세요.","Close and reopen to retry."):t("검사표 불러오는 중","Loading checks")}</p>;
  return <>
    <p>{t("단지 0.5.6에서 열린 폭과 높이를 비교했습니다. 문 앞에서 가구 방향을 맞출 수 있다고 가정합니다. 복도 주행과 문 열기는 별도입니다.","Site models 0.5.6. These sections assume pre-alignment at the opening. Corridor travel and door operation are separate.")}</p>
    <div className={c.scroll}><table>
      <thead><tr>{[t("개구부","Opening"),t("상태","State"),"mm",t("방향 고정","Fixed"),t("회전 허용","Turning")].map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{doors.filter(d=>d.site===site).map((d,i)=><tr key={i}>
        <th>{d.name?room(d.name):site==="apgujeong"?t("출입구 ","Opening ")+(1+Math.floor(i/3)):t("동쪽 보행문","East pedestrian gate")}</th>
        <td>{label(d.mode)}</td><td>{d.width&&d.height?d.width+" × "+d.height:"—"}</td>
        <td>{label(d.items[id].fixed)}</td><td>{label(d.items[id].yaw)}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

type LocalRun=Measure&{uid:string;name:string;site:string;group:string};
const segments:Record<string,[string,string]>={
  lift:["승강기 진입","Lift entry"],portal_r1:["출입문 통과","Doorways"],
  scenarios:["복도·문턱·적재함","Corridors, steps and truck bed"],chair:["안마의자 받침 배치","Chair supports"],
};
const scenes:Record<string,[string,string]>={
  baseline:["진입","Entry"],exit:["후진 이탈","Reverse exit"],return:["왕복","Round trip"],
  L_side:["직각 복도 · 방향 고정","L turn · fixed"],L_yaw:["직각 복도 · 회전","L turn · yaw"],
  U_side:["U자 복도 · 방향 고정","U turn · fixed"],U_yaw:["U자 복도 · 회전","U turn · yaw"],
  furniture_block:["책상 앞 직진 · 충돌 대조","Desk · contact control"],furniture_detour:["책상 우회","Desk detour"],
  grade_5:["경사 5%","5% grade"],grade_8:["경사 8%","8% grade"],sill:["문턱 12 mm","12 mm sill"],
  sill_df4:["문턱 12 mm · 경사판","12 mm sill · ramp"],
  truck_in:["봉고 적재함 진입","Bongo · entry"],truck_out:["봉고 후진 이탈","Bongo · reverse exit"],
  truck_df4:["봉고 진입 · 경사판","Bongo · ramp entry"],
  truck_df4_out:["추가 시험 · 봉고 후진 · 경사판","Follow-up · Bongo reverse on ramp"],
  L_yaw_350:["추가 시험 · 직각 회전 · 350 mm","Follow-up · L turn · 350 mm"],
  U_yaw_350:["추가 시험 · U자 회전 · 350 mm","Follow-up · U turn · 350 mm"],
};

function diagnosticsTitle(x:LocalRun,en:boolean){
  const t=(ko:string,eng:string)=>en?eng:ko;
  if(x.group==="scenarios")return scenes[x.name][+en];
  if(x.group==="chair")return x.name.replace(/^k(\d)_yaw/,t("배치 $1 · ","Layout $1 · "))+"°";
  const site=names[x.site][en?3:2];
  const [type,angle,spacing]=x.name.split("_");
  if(type==="common"||type==="east"){
    return site+t(type==="east"?" 보행문":" 공동현관",type==="east"?" pedestrian gate":" lobby")+" · "+messages[angle+"_"+spacing][+en];
  }
  return site+" "+type+t("형 현관"," entry")+" · "+angle.replace("deg","°")+
    (spacing?t(" · 간격 조정"," · spacing adjusted"):"");
}

function TrialMenu({en,segment,choose}:{en:boolean;segment:string;choose:(v:string)=>void}){
  return <label>{en?"Trial":"시험 구간"}<select value={segment} onChange={e=>choose(e.target.value)}>
    {Object.entries(segments).map(([key,name])=><option key={key} value={key}>{name[+en]}</option>)}
  </select></label>;
}

function Diagnostics({en,segment,choose}:{en:boolean;segment:string;choose:(v:string)=>void}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const [chosen,pick]=useState(segment==="portal_r1"?"74_90deg_spacing":segment==="chair"?"k1_yaw-75":"sill_df4");
  const [list,setList]=useState<LocalRun[]>(),[error,fail]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    const ctrl=new AbortController();
    read<LocalRun[]>("diagnostics",ctrl.signal).then(setList).catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[attempt]);
  const choices=list?.filter(r=>r.group===segment);
  const run=choices?.find(x=>x.name===chosen)??choices?.[0];
  const item=items.find(x=>x.id===(segment==="chair"?94:38))!;
  const group="v127-diagnostics", recordId=(r:LocalRun)=>r.group+"/"+r.uid;
  return <div className={c.study} data-study="diagnostics">
    <div className={c.inputs}>
      <TrialMenu {...{en,segment,choose}}/>
      {run&&<label className={c.grow}>{t("시험 조건","Condition")} ({choices?.length})
        <select value={run.name} onChange={e=>pick(e.target.value)}>
          {choices?.map(r=><option key={r.name} value={r.name}>{diagnosticsTitle(r,en)} · {historicalLabel(group,recordId(r),en)}</option>)}
        </select>
      </label>}
      <Help floating label={t("추가 시험 안내","About the additional trials")}>
        <p>{t("각각 따로 시작한 추가 시험입니다. 승강기 모델 9개 비교와 분리해 집계했습니다.","These independent simulations are separate from the nine-model lift comparison.")}</p>
        <p>{segment==="portal_r1"?t("단지 0.5.6의 문 주변 형상을 사용했습니다. 문은 표시한 각도에 고정했으며 닫힌 문을 향하는 대조 시험도 포함합니다.","Local door geometry from 0.5.6 is fixed at the selected opening. Closed-door trials intentionally test collision detection."):
          segment==="chair"?t("원베일리 모델에서 받침 위치 4개와 각도 4개를 비교했습니다.","Four support positions and four yaw angles in the One Bailey lift model."):
          t("복도와 경사로는 시험용 가상 공간입니다. 봉고는 0.9.0 적재함과 리프트의 단면입니다. 기본 16건과 배치를 바꾼 후속 3건을 구분합니다.","Synthetic corridors and slopes. The Bongo uses a 0.9.0 bed and platform section. Three follow-ups are separate from the initial 16 runs.")}</p>
      </Help>
    </div>
    {run?<>
      <div className={c.info} aria-live="polite">
        <HistoricalStatus compact group={group} id={recordId(run)} en={en}/>
        <span>{item.key} · {en?item.sku:item.name} · {item.mass_kg} kg</span>
        <span>{t("밀림","Slip")} {run.slip.toFixed(2)} mm</span>
        <span>{t("최대 기울기","Peak tilt")} {run.tilt.toFixed(2)}°</span>
        <span>{historicalReason(group,recordId(run),en)}</span>
      </div>
      <StudyView key={run.uid} en={en} asset={"runs/"+run.uid} label={diagnosticsTitle(run,en)} category={item.category} duration={run.seconds}/>
    </>:error?<button className={c.retry} onClick={()=>{fail(false);retry(n=>n+1)}}>{t("다시 시도","Retry")}</button>:<p role="status">{t("기록 불러오는 중","Loading runs")}</p>}
  </div>;
}

export default function Study127({en,product=false,initialSite="eunma"}:{en:boolean;product?:boolean;initialSite?:string}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  const label=(k:string)=>messages[k]?.[+en]??k;
  const [segment,choose]=useState("lift");
  const [site,setSite]=useState(initialSite),[id,pick]=useState(41),[query,search]=useState("");
  const [mode,setMode]=useState(product?"model":"B5"),[variant,configure]=useState("");
  const [data,setData]=useState<{table:Trials;runs:Record<string,Measure>}>();
  const [error,fail]=useState(false),[attempt,retry]=useState(0),[sections,toggle]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    Promise.all([read<Trials>("cases",ctrl.signal),read<Record<string,Measure>>("measurements",ctrl.signal)])
      .then(([table,runs])=>{if(!ctrl.signal.aborted)setData({table,runs})})
      .catch(()=>{if(!ctrl.signal.aborted)fail(true)});
    return ()=>ctrl.abort();
  },[attempt]);
  if(segment!=="lift")return <Diagnostics key={segment} {...{en,segment,choose}}/>;
  if(!data)return <div className={c.study} role="status">{error?
    <button className={c.retry} onClick={()=>{fail(false);retry(v=>v+1)}}>{t("시험표 다시 불러오기","Retry loading trials")}</button>:
    t("시험표 불러오는 중","Loading trials")}</div>;

  const {table,runs}=data;
  const matches=items.filter(p=>(p.key+" "+p.sku+" "+p.name+" "+p.category).toLowerCase().includes(query.trim().toLowerCase()));
  const item=matches.find(p=>p.id===id)??matches[0];
  const variants=catalog.products.filter(p=>p.id===item?.id);
  const config=variants.find(p=>p.key===variant)??item;
  const model=mode==="model";
  const trial=item&&table.cases[site][item.id];
  const cold=table.cold.filter(x=>x.id===item?.id&&x.site===site);
  const extra=cold.find(x=>"C"+x.k===mode);
  const decision=trial?.[mode];
  const uid=extra?.uid??decision?.uid;
  const run=uid?runs[uid]:undefined;
  const asset=uid?"runs/"+uid:config?.primary?"items/"+config.id:config?.key;
  const lift=profile(site);
  const dims=(a:number[])=>a.map(v=>Math.round(v*1000)).join(" × ")+" mm";
  const title=(p:typeof item)=>p.key+" · "+(en?p.sku+" · "+p.name.split(" ")[0]:p.name);
  function reset(){
    configure("");
    if(mode.startsWith("C"))setMode("B5");
  }
  const group="v127-"+site;
  const recordId=(planner:string)=>`F${String(item?.id).padStart(3,"0")}/${planner}`;
  const activeGroup=extra?"v127-cold":group;
  const activeId=extra?extra.uid:recordId(mode);
  const result=(d:Decision,planner:string)=>d.uid?historicalLabel(group,recordId(planner),en):t("미실행","No run")+" · "+label(d.status);
  const diagnostic=historicalRow(activeGroup,activeId)?.[4];
  const fit=(v:boolean)=>v?t("후보","Candidate"):t("제외","Excluded");
  return <div className={c.study} data-study={product?"products":"runs"}>
    <div className={c.inputs}>
      {!product&&<TrialMenu {...{en,segment,choose}}/>}
      <label>{t("승강기 모델","Lift model")}<select value={site} onChange={e=>{setSite(e.target.value);if(extra)setMode("B5")}}>
        {Object.keys(names).map(k=><option value={k} key={k}>{names[k][+en]}</option>)}
      </select></label>
      <label>{t("제품 검색","Search")}<input type="search" placeholder={t("번호, 제품명, SKU","ID, name, SKU")} value={query} onChange={e=>{search(e.target.value);reset()}}/></label>
      <label className={c.grow}>{t("가구·가전","Furniture and appliances")} ({matches.length})
        <select disabled={!item} value={item?.id??""} onChange={e=>{pick(+e.target.value);reset()}}>
          {matches.map(p=><option key={p.id} value={p.id}>{title(p)}</option>)}
        </select>
      </label>
      {item&&<label>{t("보기","View")}<select value={mode} onChange={e=>{configure("");setMode(e.target.value)}}>
        <option value="model">{t("제품 형상","Product model")} · 0.19</option>
        {Object.entries(methodNames).map(([key,name])=><option key={key} value={key}>{key} · {name[+en]}</option>)}
        {cold.map(x=><option key={x.k} value={"C"+x.k}>{t("냉장고 배치","Fridge layout")} {x.k}</option>)}
      </select></label>}
      {model&&variants.length>1&&<label>{t("조립 상태","Configuration")}<select value={config.key} onChange={e=>configure(e.target.value)}>
        {variants.map(p=><option key={p.key} value={p.key}>{en?p.state.replaceAll("_"," "):p.state_ko}</option>)}
      </select></label>}
      <Help floating label={t("주행 판정 안내","Trial guide")}>
        <p>{t("연구 1.2.7은 적재를 마치고 열린 승강기 앞에서 출발합니다. 단지별 가상 모델을 사용했습니다.","Study 1.2.7 starts preloaded at an open lift. Dimensions are model assumptions.")}</p>
        <p>{t("문 폭과 높이","Door width and height")} {dims(lift.door)} · {t("내부 폭·깊이·높이","Cabin width, depth and height")} {dims(lift.cabin)}</p>
        <p>{t("가구 100종 중 순중량을 확인할 수 없는 6종과 200 kg을 넘는 1종은 제외했습니다. 주행 기록이 없으면 제품 형상만 표시합니다.","Six items without verified net mass and one over 200 kg were excluded. Only the product is shown when no run exists.")}</p>
        <p>{t("벽 전체를 켜면 승강기의 원래 높이를 볼 수 있습니다. 원베일리에서 F029, F030, F031, F034를 고르면 냉장고 받침 배치도 비교할 수 있습니다.","Use Full walls to see the lift at full height. At One Bailey, select F029, F030, F031 or F034 for refrigerator support comparisons.")}</p>
      </Help>
    </div>
    {!item?<p role="status">{t("일치하는 제품이 없습니다.","No products found.")}</p>:<>
      <div className={c.info} aria-live="polite">
        {model&&<><strong>{[config.width_mm,config.depth_mm,config.height_mm].join(" × ")} mm</strong>
          <span>{config.mass_kg==null?t("순중량 미확인","Mass unknown"):config.mass_kg+" kg"+(config.mass_is_estimate?t(" 추정"," estimated"):"")}</span></>}
        {!config.primary?<span>{t("기본 조립 상태에서만 시험했습니다.","Only the primary state was tested.")}</span>:
          !trial?<strong>{t("시험 제외","Excluded")} · {label(table.excluded[item.id])}</strong>:
          model?<span>B5 · {result(trial.B5,"B5")}</span>:
          !run?<strong>{result(decision,mode)}</strong>:<>
            <HistoricalStatus compact group={activeGroup} id={activeId} en={en}/>
            {extra?<span>{t("별도 배치","Separate layout")} {extra.k} · {extra.rail.toUpperCase()} · {t("지지 반간격","Half spacing")} {extra.half.toFixed(1)} mm</span>:
              <span>{t("수평 회전","Yaw")} {decision.yaw}°</span>}
            <span>{t("최종 최소 여유","Min. final gap")} {Math.min(...run.clear).toFixed(1)} mm</span>
            <span>{t("밀림","Slip")} {run.slip.toFixed(2)} mm</span>
            <span>{historicalReason(activeGroup,activeId,en)}{!!decision?.initial&&" "+decision.initial+" mm"}</span>
          </>}
        {!model&&!run&&<span>{t("제품 형상만 표시","Product model only")}</span>}
      </div>
      <StudyView key={asset} en={en} label={title(item)} asset={asset} category={item.category} duration={run?.seconds}/>
      {config.primary&&trial&&<div className={c.results}>
        <details><summary>{t("주행 방식별 결과","Results by planner")} · 1.2.7</summary>
          {run&&<>
            <p>{t("앞·뒤·왼쪽·오른쪽·위쪽 여유","Front, rear, left, right and roof gaps")} · {run.clear.map(v=>v.toFixed(1)).join(" / ")} mm</p>
            {decision?.both===false&&<p>{t("이 B2 주행은 질량과 마찰 변동을 포함한 보수적 선별 조건을 충족하지 못했습니다.","This nominal B2 run did not meet conservative screening for mass and friction changes.")}</p>}
            {diagnostic!=null&&<p>{t("최대 경로 편차","Peak path deviation")} {diagnostic.toLocaleString(en?"en":"ko")} mm · {t("계측값","Diagnostic")}</p>}
            <p>{t("최대 기울기","Peak tilt")} {run.tilt.toFixed(2)}° · {t("최대 서보 힘","Peak servo force")} {run.peak.toFixed(1)} N · {t("모의 주행","Simulated time")} {run.seconds.toFixed(2)} s</p>
          </>}
          <div className={c.scroll}><table><thead><tr>
            <th>{t("방식","Method")}</th><th>{t("판정","Result")}</th><th>{t("수평 회전","Yaw")}</th><th>{t("최종 여유","Final gap")}</th>
          </tr></thead><tbody>{Object.entries(methodNames).map(([key,name])=>{
            const d=trial[key],r=d.uid?runs[d.uid]:undefined;
            return <tr key={key}><th>{key} · {name[+en]}</th><td title={d.uid?historicalReason(group,recordId(key),en):undefined}>{result(d,key)}</td><td>{r?d.yaw+"°":"—"}</td><td>{r?Math.min(...r.clear).toFixed(1)+" mm":"—"}</td></tr>;
          })}</tbody></table></div>
          <p>{t("보기에서 방식을 바꿔 비교하세요. B2는 기본 조건으로 선별합니다. 음수는 카의 해당 면을 넘어선 거리입니다. 인양·하역은 시험 범위 밖입니다.","Choose a planner under View. B2 uses nominal screening. Negative gaps indicate protrusion. Pickup and unloading are outside this test.")}</p>
          {cold.length>0&&<p>{t("냉장고 배치 시험은 보기에서 별도로 재생할 수 있습니다.","Extra refrigerator layouts are available under View.")}</p>}
        </details>
        {["mokdong","apgujeong","bangbae_grand_xi"].includes(site)&&<details onToggle={e=>toggle(e.currentTarget.open)}>
          <summary>{t("출입문과 문턱 단면 검사","Door and threshold sections")} · {names[site][+en]}</summary>
          {sections&&<Sections en={en} site={site} id={item.id}/>}
        </details>}
        <details><summary>{t("트럭과 사다리차 적재 위치 검사","Truck and ladder placement checks")}</summary>
          <p>{t("트럭은 문턱과 그보다 25 mm 높은 인계판을, 사다리차는 중앙판과 날개를 펼친 상태를 비교했습니다. 정지 상태의 형상 검사로 상하차와 현장 진입 여부는 미확인입니다.","Static checks compare truck thresholds with a 25 mm higher bridge, and central ladder decks with extended wings. Loading and site access remain unverified.")}</p>
          <table><thead><tr><th>{t("차량","Vehicle")}</th><th>{t("문턱 / 중앙판","Threshold / centre")}</th><th>{t("인계판 / 날개","Bridge / wings")}</th></tr></thead>
            <tbody>{table.vehicles[item.id].map(([a,b],i)=><tr key={i}><th>{en?fleetNames[i]:catalog.fleet[i].name.split(" ").slice(0,i===2||i===3?3:2).join(" ")}</th><td>{fit(a)}</td><td>{fit(b)}</td></tr>)}</tbody>
          </table>
        </details>
      </div>}
    </>}
  </div>;
}
