"use client";

import {createElement,useEffect,useRef,useState} from "react";
import {Minus,Pause,Play,Plus,RotateCcw} from "lucide-react";
import catalog from "../../../../public/modular-robot/journey/v124/catalog/index.json";
import Help from "./Help";
import release from "../_data/current";
import s from "../robot.module.css";

type Item=typeof catalog.items[number];
type Trial={clear:boolean;orientation:string;part:string|null;obstacle:string|null;travel_m:number;offset_mm:number};
type Plan={duration:number;trial?:Trial};
const postures:Record<string,string[]>={
  upright:["기본 자세","Upright"],yaw90:["수평 회전 90°","Yaw 90°"],
  roll90:["옆으로 세움","On side"],yaw90_roll90:["수평 회전 후 세움","Turned on side"],
};
const tFor=(en:boolean)=>(ko:string,english:string)=>en?english:ko;

function Model({item,target,profile,en}:{item:Item;target:string;profile:string;en:boolean}) {
  const t=tFor(en);
  const [plan,setPlan]=useState<Plan>();
  const [time,setTime]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [zoom,setZoom]=useState(1);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const host=useRef<HTMLDivElement>(null);
  const duration=plan?.duration??0,trial=plan?.trial;
  useEffect(()=>{
    const ctrl=new AbortController(),options={signal:ctrl.signal};
    const error=()=>{setFailed(true);setPlaying(false);};
    host.current!.addEventListener("journey-ready",e=>setPlan((e as CustomEvent<Plan>).detail),options);
    host.current!.addEventListener("journey-error",error,options);
    let script=document.querySelector<HTMLScriptElement>("script[data-journey-viewer]");
    if(!script) {
      script=document.createElement("script");
      script.type="module";
      script.dataset.journeyViewer="true";
      script.src="/modular-robot/journey-viewer.js?v=1225&fix=arrival";
      script.onerror=()=>script?.remove();
      document.body.append(script);
    }
    script.addEventListener("error",error,options);
    return ()=>ctrl.abort();
  },[attempt]);
  useEffect(()=>{
    if(!playing) return;
    let previous=performance.now(),value=time,frame:number;
    const tick=(now:number)=>{
      value=Math.min(duration,value+Math.min(.1,(now-previous)/1000));
      previous=now;
      setTime(value);
      if (value<duration) frame=requestAnimationFrame(tick);
      else setPlaying(false);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
    // Start the clock only when playback resumes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing,duration]);
  return <>
    <div ref={host} className={s.journeyStage}>
      {!failed&&createElement("journey-viewer",{key:attempt,"data-mode":"product","data-item":item.id,"data-site":target,
        "data-profile":profile,"data-dimensions":JSON.stringify({origin_mm:item.origin_mm,dims_mm:item.dims_mm}),
        "data-time":time,"data-zoom":zoom,"aria-hidden":true})}
      {failed?<p role="alert"><button onClick={()=>{setFailed(false);retry(n=>n+1);}}>{t("제품 다시 불러오기","Retry product")}</button></p>:
      !plan?<p role="status">{t("제품을 불러오는 중","Loading product")}</p>:<>
        <div className={s.journeyStageLabel} data-stop={trial&&!trial.clear}>
          {!trial?t("제품 단독","Product"):trial.clear?t("통과","Clear"):!duration?t("출발 공간 부족 · 제품 단독 보기","Start blocked · Product only"):t("간섭 전 정지","Stopped before contact")}
        </div>
        <div className={s.journeyCamera}>
          <button aria-label={t("축소","Zoom out")} onClick={()=>setZoom(z=>Math.max(.5,z-.25))}><Minus size={16}/></button>
          <button onClick={()=>setZoom(1)}>{Math.round(zoom*100)}%</button>
          <button aria-label={t("확대","Zoom in")} onClick={()=>setZoom(z=>Math.min(3,z+.25))}><Plus size={16}/></button>
        </div>
      </>}
    </div>
    {duration>0&&<div className={s.replayControls}>
      <button aria-label={playing?t("일시정지","Pause"):t("재생","Play")} onClick={()=>{if(time===duration)setTime(0);setPlaying(!playing);}}>
        {playing?<Pause size={18}/>:<Play size={18}/>}
      </button>
      <input aria-label={t("제품 이동","Product travel")} type="range" min="0" max={duration} step="any" value={time} onChange={e=>{setPlaying(false);setTime(+e.target.value);}}/>
      <button aria-label={t("처음으로","Restart")} onClick={()=>{setPlaying(false);setTime(0);}}><RotateCcw size={16}/></button>
    </div>}
    <div className={s.journeyResults}>
      <div><h3>{item.name}</h3><p>{item.sku} · {item.count} {t("부품","parts")}</p>
        <p>{item.dims_mm.join(" × ")} mm · {item.net_kg==null?t("순중량 미상","Unknown net weight"):item.net_kg+" kg"} {item.basis==="overseas"&&t("(해외 자료)","(overseas)")}</p></div>
      {trial&&<div><h3>{postures[trial.orientation][Number(en)]} · {trial.travel_m.toFixed(3)} m</h3>
        <p>{t("중심선 편차","Centre offset")} {trial.offset_mm} mm</p>
        {trial.obstacle&&<p>{trial.part} · {trial.obstacle}</p>}
      </div>}
    </div>
  </>;
}

export default function Products({en}:{en:boolean}) {
  const t=tFor(en);
  const [query,search]=useState("");
  const [id,choose]=useState(3);
  const [key,select]=useState("apgujeong");
  const [mode,change]=useState(0);
  const q=query.trim().toLowerCase().replace(/[. ]/g,"");
  const items=catalog.items.filter(r=>(r.sku+" "+r.name+" "+r.category).toLowerCase().replace(/[. ]/g,"").includes(q));
  const item=items.find(r=>r.id===id)??items[0];
  const target=catalog.targets.find(r=>r.key===key);
  const p=target?.profiles[mode];
  const profile=p?p.bottom_mm+"-"+p.reserve_mm:"";
  const linked=catalog.linked;
  const matches=item?.matches.replaceAll("0","").length??0;
  return <>
    <Help label={t("가구 시험 요약","Product trial overview")}><div className={s.truckStats}>
      <span>{t("제품 부품","Product parts")} <strong>{release.catalog.summary.part_count.toLocaleString("en-US")}</strong></span>
      <span>{t("침실 문 통과","Doorway")} <strong>{release.catalog.summary.door_clear}/900</strong></span>
      <span>{t("추가 검토 조합","For review")} <strong>{linked.review_by_mass.net+linked.review_by_mass.overseas}/{linked.count}</strong></span>
    </div>
    </Help>
    <div className={s.journeySelectors}>
      <label>{t("제품 검색","Search products")}<input className={s.productSearch} type="search" value={query} placeholder={t("모델명 또는 SKU","Name or SKU")} onChange={e=>search(e.target.value)}/></label>
      <label>{t("가구·가전","Furniture and appliances")} ({items.length})
        <select value={item?.id??""} onChange={e=>choose(+e.target.value)}>
          {items.map(r=><option key={r.id} value={r.id}>{String(r.id).padStart(3,"0")} · {r.name}</option>)}
        </select>
      </label>
      <label>{t("검사 위치","Test location")}
        <select value={key} onChange={e=>{select(e.target.value);change(0);}}>
          <option value="solo">{t("제품 단독 보기","Product only")}</option>
          {catalog.targets.map(r=><option key={r.key} value={r.key}>{en?r.key.replaceAll("_"," "):r.title}</option>)}
        </select>
      </label>
      {target&&<label>{t("하부 높이 / 요구 여유","Elevation / reserve")}
        <select value={mode} onChange={e=>change(+e.target.value)}>
          {target.profiles.map((r,i)=><option key={i} value={i}>{r.bottom_mm} / {r.reserve_mm} mm · {r.fits}/100 {t("통과","clear")}</option>)}
        </select>
      </label>}
    </div>
    {item?<Model key={[item.id,key,mode].join("-")} {...{item,en,profile}} target={key}/>:<p role="status">{t("일치하는 제품이 없습니다.","No matching products.")}</p>}
    <Help label={t("제품 통과 조건","Product clearance criteria")}><p className={s.latestNote}>{t("제품을 직선 이동시킨 시험입니다. 표면은 데이터셋의 재질표에 따른 시각화 예시입니다. 가리는 벽이나 적재함은 잘라서 보여줍니다. 요구 여유 10 mm에서 제품을 적재함 바닥보다 20 mm 높이면 0/500건, 30 mm 높이면 434/500건이 통과했습니다. 차량 진입과 양쪽 통과 자세, 순중량을 함께 고려한 검토 대상은 39품목입니다.","Straight sweeps exclude the carrier. Finishes follow the dataset’s visual estimates. Walls and cargo bays use cutaways for visibility. With a 10 mm reserve, 0/500 passed at 20 mm above the deck and 434/500 at 30 mm. Access, shared orientation and mass checks identified 39 products for further review.")}</p></Help>
    {item&&<details className={s.journeyBench}>
      <summary>{t("선택한 제품의 단지·차량 조합","Site and vehicle pairs for this item")} · {matches}/45 {t("형상 일치","geometry matches")}</summary>
      <p className={s.latestNote}>{t("기준 진입·전개를 통과한 트럭 중 방문과 적재함을 같은 자세로 통과하는 조합입니다. 방문에서 120 mm, 적재함에서 30 mm를 띄우고 여유 10 mm를 적용했습니다.","Shared orientations for doorway and cargo tests with reference truck access. Elevations are 120 mm and 30 mm, respectively, with a 10 mm reserve.")}</p>
      <div className={s.tableScroll}>
        <table className={s.latestTable}>
          <caption>{item.payload==="within_200"?t("순중량 200 kg 이내 · 검토 대상","Mass within 200 kg · For review")+" "+matches:
            item.net_kg==null?t("순중량 미상으로 검토 대상에서 제외","Excluded from review due to missing net weight"):t("목표 하중 200 kg 초과","Above the 200 kg target")}</caption>
          <thead><tr><th>{t("단지","Site")}</th>{release.fleet.map(v=><th key={v.id} title={v.name}>{v.id.slice(0,2)}</th>)}</tr></thead>
          <tbody>{release.sites.map((location,i)=><tr key={location.site}>
            <th scope="row">{en?location.site.replaceAll("_"," "):location.name}</th>
            {release.fleet.map((v,j)=>{
              const code=catalog.options[Number(item.matches[i*release.fleet.length+j])];
              return <td key={v.id}>{code?code.split(",").map(p=>postures[p][Number(en)]).join(" / "):"—"}</td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
    </details>}
  </>;
}
