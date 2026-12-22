"use client";

import {useState} from "react";
import catalog from "../../../../public/modular-robot/journey/v126/catalog.json";
import trials from "../../../../public/modular-robot/journey/v126/trials.json";
import summary from "../_data/v126.json";
import current from "../_data/v127.json";
import siteDisplay from "../_data/sites-display.json";
import routeLimits from "../_data/routes060.json";
import sites057 from "../_data/sites057.json";
import sites059 from "../_data/sites059.json";
import seoul1220 from "../_data/seoul1220.json";
import sites1220 from "../_data/sites1220.json";
import {profile,approach,fleetNames as vehicles} from "../_data/study127";
import {entrances,names} from "../_data/siteNames";
import StudyView from "./StudyView";
import Help from "./Help";
import c from "./study.module.css";

export type Topic="runs"|"fleet"|"sites"|"products"|"hardware";
type Run=(typeof trials.runs)[number];
type Product=(typeof catalog.products)[number];

const stages:Record<string,string[]>={
  car:["승강기 진입","Lift entry"],window:["창가 대기","Window approach"],lift:["인양과 이재","Lifting"],load:["트럭 상차","Loading"],unload:["트럭 하차","Unloading"],
};
const labels:Record<string,string[]>={
  ROUTE:["경로 여유 15 mm 이상","Route clearance ≥ 15 mm"],TIGHT:["경로 여유 15 mm 미만","Route clearance < 15 mm"],
  CONTACT:["경로상 접촉","Contact"],NO_ROUTE:["경로 미확보","No route found"],NO_CAR_FIT:["승강기 공간 부족","Cabin too small"],
  NO_FRAME:["프레임 조건 미달","No compatible frame"],OVER_200KG:["목표 하중 초과","Above target load"],NO_STAGING:["준비 공간 부족","Insufficient staging space"],
  ENVELOPE:["외곽 조건 충족","Envelope fits"],SIZE:["크기 초과","Too large"],OBSTRUCTION:["간섭","Obstruction"],
  dry:["건조","Dry"],wet:["젖음","Wet"],worn:["마모","Worn"],
};
const hardware:Record<string,string[]>={
  SET_S:["레일형 4대 구성","Four pods with rails"],SET_L:["인양기 결합형","Pods with lifters"],
  POD:["구동 모듈","Drive pod"],DF1_S:["지상 인양기","Ground lifter"],DF1_L:["포드 결합 인양기","Pod lifter"],
  DF2_520:["휴대 레일","Portable rail"],DF2_1000:["확장 레일","Extended rail"],DF3:["세움 받침","Upright cradle"],
  DF4:["문턱 경사판","Threshold ramp"],H1:["보조 로봇","Helper robot"],
};
const items=catalog.products.filter(x=>x.primary);
const runs=trials.runs.map((x,index)=>({...x,index}));
const pad=(id:number)=>String(id).padStart(3,"0");
const primary=(id:number)=>items.find(x=>x.id===id)!;
const dry=(x:Run)=>!x.noise&&x.tyre==="dry";
export const siteStats=(site:string)=>summary.sites[site as keyof typeof summary.sites];
const siteModels:Partial<Record<string,(typeof sites059.sites)[keyof typeof sites059.sites]>>=sites059.sites;
const latestSites=Object.values(sites1220.sites).map(x=>x.latest).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));

export function Results({en}:{en:boolean}){
  const t=(ko:string,eng:string)=>en?eng:ko;
  return <div className={c.results}>
    <h2>{t("가구와 로봇이 승강기 안에 다 들어갈까요?","Does the whole load fit inside the lift?")}</h2>
    <dl className={c.metrics}>
      <div><dt>{t("경로 여유 15 mm 이상","Route clearance ≥ 15 mm")}</dt><dd>{summary.route} / 900</dd></div>
      <div><dt>{t("건조 조건 비교 기록","Dry comparison records")}</dt><dd>{summary.dry_controller.split("/").at(-1)}</dd></div>
      <div><dt>{t("종료 자세 · 카 내부","Final pose · within car")}</dt><dd>{summary.dry}</dd></div>
      <div><dt>{t("정차 후 사방·상부 여유 15 mm 이상","15 mm to each side and ceiling")}</dt><dd>{summary.reserved}/60</dd></div>
    </dl>
    <p>{t("서울 9개 단지와 가구 100종을 조합했습니다. 선별한 건조 주행 60건 중 39건은 정차 후에도 가구나 모듈이 승강기 문 밖으로 나와 있었습니다.","Among 60 selected dry runs from 900 site and furniture combinations, the load or pods still protruded past the lift door in 39 cases.")}</p>
    <details><summary>{t("시험 범위와 미실행 항목","Coverage and outstanding trials")}</summary>
      <p>{t("연구 1.2.6은 가구 0.18, 단지 0.5.5, 트럭 0.6.0, 사다리차 0.8.0을 사용했습니다. 6곳은 이전 실내 모델을 연결했습니다. 각 구간은 시작 자세를 따로 정했으며 작업자의 준비 동작은 생략했습니다.","Revision 1.2.6 used furniture 0.18, sites 0.5.5, trucks 0.6.0 and ladders 0.8.0. Six sites used earlier interiors. Each stage starts independently, without manual preparation.")}</p>
      <p>{t("창가 대기·평지 제동·이재·상하차·H1 발끝 삽입은 독립 구간입니다. 각 기록은 해당 모형 구간만 보여줍니다.","Window approach, braking, load transfer, truck loading and H1 toe insertion are separate trial stages.")}</p>
      <p>{t("1.2.6에서 보류한 1,738건 · 1.2.7에서 별도 실행","1,738 deferred in 1.2.6 and run separately in 1.2.7")} · {t("평지·제동","Bench")} {summary.deferred.bench} · {t("문턱","Thresholds")} {summary.deferred.steps} · {t("상하차","Truck")} {summary.deferred.truck} · {t("건조 주행","Dry runs")} {summary.deferred.car} · {t("조건 비교","Condition tests")} {summary.deferred.conditions}</p>
      <table><thead><tr>{[t("단지","Site"),t("경로","Route"),t("전체 진입","Inside"),t("창가","Window"),"H1"].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{Object.entries(summary.sites).map(([key,x])=><tr key={key}><th>{names[key][en?3:2]}</th><td>{x.route}/100</td><td>{x.dry}</td><td>{x.windows==="0/0"?"—":x.windows}</td><td>{x.shared}</td></tr>)}</tbody>
      </table>
      <p>{t("H1은 동시에 정차할 공간만 검토했습니다. 창가 대기 이후의 창 통과·인계·하강은 미검증입니다.","H1 figures cover parking space only. Window passage, handoff and descent were not verified.")}</p>
    </details>
  </div>;
}

export default function Study126({en,topic,initialSite="bangbae_grand_xi",initialVehicle=3}:{en:boolean;topic:Topic;initialSite?:string;initialVehicle?:number}){
  const lang=en?1:0,t=(ko:string,eng:string)=>en?eng:ko;
  const [site,setSite]=useState(initialSite),[vehicle,setVehicle]=useState(initialVehicle);
  const [deploy,setDeploy]=useState(false),[part,setPart]=useState("SET_S");
  const [goal,setGoal]=useState("car"),[query,search]=useState("");
  const [id,pick]=useState(57),[state,configure]=useState(""),[chosen,choose]=useState(-1);
  const [extent,setExtent]=useState("exterior");
  const [north,setNorth]=useState(false);
  const [eastGate,setEastGate]=useState(true);
  const [eunmaBuildings,showEunmaBuildings]=useState(false);
  const [hannamView,showHannamView]=useState("east");
  const fresh=extent==="exterior"||extent==="street";
  const exterior=siteDisplay.sites[site as keyof typeof siteDisplay.sites];
  const city=extent==="city",gate=extent==="gate";
  const westGate=gate&&site==="onebailey";
  // Bangbae: the photo-based east pedestrian gate of 0.5.12, or the estimated north vehicle gate of 0.5.6.
  const bangbaeGate=gate&&site==="bangbae_grand_xi",bangbaeEast=bangbaeGate&&eastGate;
  const eunmaOverview=extent==="site"&&site==="eunma";
  const hannamOverview=extent==="site"&&site==="hannam";
  const historicalOverview=(eunmaOverview&&eunmaBuildings)||(hannamOverview&&hannamView==="whole");
  const siteModel=extent==="site"&&!historicalOverview?siteModels[site]:undefined;
  const hannamDetails=sites059.sites.hannam.views;
  const siteDetail=hannamOverview?hannamDetails.find(view=>view.id===hannamView):undefined;
  const product=topic==="products",isRun=topic==="runs",fleet=topic==="fleet",sites=topic==="sites";
  const truck=goal==="load"||goal==="unload",indoor=goal==="car"||goal==="window";
  const options=runs.filter(x=>x.goal===goal&&(!indoor||site===x.site)&&(!truck||x.truck===vehicle));
  const matches=items.filter(x=>(pad(x.id)+" "+x.name+" "+x.sku).toLowerCase().includes(query.trim().toLowerCase()));
  const item=matches.find(x=>x.id===id)??matches[0];
  const variants=catalog.products.filter(x=>x.id===item?.id);
  const config=variants.find(x=>x.key===state)??item;
  const itemRuns=runs.filter(x=>x.site===site&&x.number===item?.id&&x.goal==="car");
  const records=product?itemRuns:options;
  const selected=records.find(x=>x.index===chosen);
  const run=selected??(isRun?(records.find(x=>x.number===id&&dry(x))??records.find(x=>dry(x)&&x.passed)??records[0]):undefined);
  const stats=siteStats(site);
  const access=profile(site).vehicles[vehicle-1];
  const [base,raised]=current.fleet[vehicle-1];
  const matrix=trials.matrix[site as keyof typeof trials.matrix];
  const entry=matrix[String(item?.id) as keyof typeof matrix];
  const name=(p:Product)=>en?p.sku+" · "+p.name.split(" ")[0]:p.name;
  const pose=deploy?"deployed":"transport";
  const data=catalog.fleet[vehicle-1];
  const label=(v:number)=>en?vehicles[v-1]:catalog.fleet[v-1].name;
  const text=(key:string)=>labels[key]?.[lang]??key;
  const outcome=(v:Run)=>v.end&&v.end[0]<0?t("종료 자세 · 전면 돌출","Final pose · front protrudes"):
    v.end&&v.end.every(x=>x>=0)?t("종료 자세 · 카 내부","Final pose · within car"):t("주행 기록 · 완료 미확인","Drive recorded · completion unconfirmed");
  const siteAsset=fresh?(extent==="street"?exterior.street.asset:exterior.asset):city?seoul1220.asset:siteDetail?.asset??siteModel?.asset??extent+"-"+site+(westGate&&north?"-north":"")+(bangbaeEast?"-east":"");
  const asset=run?"run-"+run.index:product?config?.key:fleet?pose+vehicle:sites?siteAsset:topic==="hardware"?part:"";
  const title=run?stages[run.goal][lang]+" · "+pad(run.number):product&&item?name(item):fleet?label(vehicle):sites?city?t("서울 전역","Seoul"):names[site][lang]:hardware[part][lang];
  const reset=()=>choose(-1);
  const vehicleSelect=(limit:number)=><label>{t("차량","Vehicle")}<select value={vehicle} onChange={e=>{setVehicle(+e.target.value);reset()}}>{catalog.fleet.slice(0,limit).map((v,i)=><option key={i} value={i+1}>{label(i+1)}</option>)}</select></label>;
  return <div className={c.study} data-study={topic}>
    <div className={c.inputs}>
      {isRun&&<label>{t("시험 구간","Trial")}<select value={goal} onChange={e=>{setGoal(e.target.value);reset()}}>{Object.entries(stages).map(([k,v])=><option key={k} value={k}>{v[lang]}</option>)}</select></label>}
      {sites&&<label>{t("지도 범위","Extent")}<select value={extent} onChange={e=>setExtent(e.target.value)}><option value="exterior">{t("단지 전경","Estate overview")} · {exterior.version}</option>
        <option value="street">{t("입구와 조경","Entry and landscape")} · {exterior.version}</option>
        <option value="site">{t("이전 단지 모델","Previous site model")}</option><option value="gate">{t("이전 진입로 시험","Earlier access study")}</option><option value="city">{t("서울 전역","All Seoul")}</option></select></label>}
      {((sites&&!city)||product||(isRun&&indoor)||fleet)&&<label>{t("단지","Site")}<select value={site} onChange={e=>{setSite(e.target.value);reset()}}>
        {Object.keys(names).map(k=><option key={k} value={k}>{names[k][lang]}</option>)}
      </select></label>}
      {sites&&eunmaOverview&&<label>{t("표시 자료","Model")}<select value={eunmaBuildings?"buildings":"terrain"} onChange={e=>showEunmaBuildings(e.target.value==="buildings")}>
        <option value="terrain">{t("추정 지형과 수관","Estimated terrain and canopy")} · 0.5.7</option>
        <option value="buildings">{t("이전 건물 모델","Earlier building model")} · 0.5.6</option>
      </select></label>}
      {sites&&hannamOverview&&<label>{t("표시 자료","Model")}<select value={hannamView} onChange={e=>showHannamView(e.target.value)}>
        <option value="east">{t("동측 접근로와 116~119동","East approach and buildings 116–119")} · 0.5.7</option>
        {hannamDetails.map(view=><option key={view.id} value={view.id}>{view.label[lang]} · 0.5.7</option>)}
        <option value="whole">{t("이전 단지 전경","Earlier whole-site view")} · 0.5.6</option>
      </select></label>}
      {sites&&bangbaeGate&&<label>{t("출입구","Entrance")}<select value={eastGate?"east":"north"} onChange={e=>setEastGate(e.target.value==="east")}>
        <option value="east">{t("동측 보행문 · 방배로","East pedestrian gate · Bangbae-ro")}</option>
        <option value="north">{t("북측 차량 출입구","North vehicle gate")}</option>
      </select></label>}
      {sites&&westGate&&<label>{t("문주","Gate")}<select value={north?"W1":"W2"} onChange={e=>setNorth(e.target.value==="W1")}>
        <option value="W2">{t("서남측 · 107동과 110동 사이","Southwest · 107 and 110")}</option>
        <option value="W1">{t("서북측 · 105동과 107동 사이","Northwest · 105 and 107")}</option>
      </select></label>}
      {fleet&&vehicleSelect(7)}{isRun&&truck&&vehicleSelect(5)}
      {fleet&&<label>{t("자세","Configuration")}<select value={pose} onChange={e=>setDeploy(e.target.value==="deployed")}><option value="transport">{t("주행","Transport")}</option><option value="deployed">{t("작업","Deployed")}</option></select></label>}
      {product&&<>
        <label>{t("제품 검색","Search")}<input type="search" value={query} onChange={e=>{search(e.target.value);configure("");reset()}} placeholder={t("번호, 제품명, SKU","ID, product, SKU")}/></label>
        <label className={c.grow}>{t("가구·가전","Furniture and appliances")} ({matches.length})<select disabled={!item} value={item?.id??""} onChange={e=>{pick(+e.target.value);configure("");reset()}}>
          {matches.map(x=><option key={x.id} value={x.id}>{pad(x.id)} · {name(x)}</option>)}
        </select></label>
        {variants.length>1&&!run&&<label>{t("조립 상태","Configuration")}<select value={config.key} onChange={e=>{configure(e.target.value);reset()}}>{variants.map(x=><option key={x.key} value={x.key}>{en?x.state.replaceAll("_"," "):x.state_ko}</option>)}</select></label>}
      </>}
      {topic==="hardware"&&<label>{t("조립체","Assembly")}<select value={part} onChange={e=>setPart(e.target.value)}>{Object.entries(hardware).map(([key,v])=><option value={key} key={key}>{key.replaceAll("_"," ")} · {v[lang]}</option>)}</select></label>}
      {product&&item&&records.length>0&&<label>{t("보기","View")}<select value={run?.index??-1} onChange={e=>choose(+e.target.value)}>
        <option value={-1}>{t("최신 형상","Current model")} · 0.19</option>
        {records.map(x=><option key={x.index} value={x.index}>{t("시험 재생","Replay")} · {text(x.tyre)}{x.noise?t(" + 위치 오차"," + error"):""}</option>)}
      </select></label>}
      {isRun&&run&&<label className={c.grow}>{t("기록","Recording")} ({options.length})<select value={run.index} onChange={e=>{choose(+e.target.value);pick(runs[+e.target.value].number)}}>
        {options.map(x=><option key={x.index} value={x.index}>{pad(x.number)} · {name(primary(x.number))} · {text(x.tyre)}{x.noise?t(" + 위치 오차"," + position error"):""} · {outcome(x)}</option>)}
      </select></label>}
      <Help floating label={t("자료 범위","Data sources")}>
        {fleet&&<>
          <p>{t("1.2.7에서 차량 7종과 가구 93종의 정지 상태를 검사했습니다. 트럭은 적재 바닥과 인계판 위, 사다리차는 중앙판과 양쪽 날개를 포함한 위치입니다. 실제 작업 가능 여부는 현장 확인이 필요합니다.","1.2.7 screens 93 items on seven vehicles at rest. It compares truck floors and raised bridges, or central ladder decks and extended wings. Actual use requires site checks.")}</p>
          {access.grade!=null&&<p>{t("주변 최대 경사 추정","Peak grade in context")} {access.grade}%</p>}
          <p>{t("직선 구간에서 추가 여유를 두지 않고 비교했습니다. 방배는 주차장 자료, 타워팰리스는 가정한 높이입니다. 대문 통과와 사다리차 설치 여부는 확인되지 않았습니다.","Straight sections use no added margin. Heights use parking data at Bangbae and assumed limits at Tower Palace. Gate access and ladder setup are unknown.")}</p>
        </>}
        {(product||isRun)&&<><p>{t("연구 1.2.6의 시험에는 가구 0.18, 단지 0.5.5, 트럭 0.6.0, 사다리차 0.8.0을 썼습니다. 현재 선택한 단지의 시험용 실내 모델은 ","Research 1.2.6 used furniture 0.18, sites 0.5.5, trucks 0.6.0 and ladders 0.8.0. This site's trial interior is ")}{stats.indoor}.</p>
        <p>{t("가구 형상 0.19에 워시타워 외장 보정 0.20.0을 적용했습니다. 차량 형상은 0.9.0입니다. 통과 판정은 시험에 사용한 버전에 해당합니다.","Furniture geometry 0.19 includes the 0.20.0 WashTower coating update. Fleet geometry is 0.9.0. Clearance results apply to the tested versions.")}</p>
        {product&&<p>{t("치수와 질량은 선택한 조립 상태의 값입니다. 경로와 주행 판정은 시험 당시의 가구와 준비 상태에만 해당합니다.","Dimensions and mass follow the displayed configuration. Route and drive results refer to the original trial configuration only.")}</p>}
        <p>{t("재생은 저장된 위치와 회전을 보간한 단면도입니다. 세 축 치수가 맞는 가구에는 시험 원본의 외형을 입히고 나머지는 충돌 검사 형상으로 표시합니다. 벽 전체를 켜면 원래 높이를 볼 수 있습니다.","Playback interpolates recorded poses in cutaway. Original product meshes are shown only when all three dimensions match. Other cases show collision solids. Choose Full walls to restore their height.")}</p></>}
        {sites&&<>
          <p>{t(`전경과 입구는 선택한 단지의 외부 모델 ${exterior.version}입니다. 사진과 공개 자료를 토대로 추정한 부분이 있습니다. 이전 모델은 ${latestSites[0]}–${latestSites.at(-1)} 자료에 포함된 외관 0.5.7과 진입로 0.5.6, 방배 동측 보행문 0.5.12입니다. 서울 지도는 0.15.0입니다.`,`The overview and approach show exterior model ${exterior.version} for this estate. Some dimensions are inferred from public images and maps. Earlier ${latestSites[0]}–${latestSites.at(-1)} archives include the 0.5.7 exterior, 0.5.6 access views and the 0.5.12 Bangbae east gate. Seoul is 0.15.0.`)}</p>
          <p>{t("차량 진입, 시설 치수와 건물 내부 동선은 현장 확인이 필요합니다.","Vehicle access, facility clearances and indoor routes require on-site verification.")}</p>
          {bangbaeGate&&<p>{t("방배 북측 차량 출입구는 위치가 GIS 추정이고, 기둥·차단기·초소는 자료에 가정 형상으로 들어 있습니다. 0.5.12까지 현장 사진이나 측량이 없습니다. 동측 보행문은 2025년 3월 공개 사진 1장으로 만든 문틀·유리·철제 펜스·상부 글자를 표시하며, 아치형 지지대와 띠는 가정 형상입니다. 치수는 실측이 아닙니다. 옅은 파란 면은 서울시 T-GIS 공식 횡단보도 면(0.5.11)으로 위치 참고용입니다.","At Bangbae the north vehicle gate is placed from GIS and its pillars, barriers and booth are assumed shapes in the data; up to 0.5.12 there is no site photo or survey. The east pedestrian gate shows the frame, glazing, wrought fence and fascia letters modelled from one public photo of March 2025; the arched supports and band are assumed. Dimensions are not measured. The pale blue area is the official Seoul T-GIS crossing (0.5.11), for location only.")}</p>}
          {siteModel&&<p>{"release" in siteModel?siteModel.release:siteModel.archive}{"overviewCellM" in siteModel&&` · ${t("웹 표시용 단순화","Simplified for web display")}`}</p>}
        </>}
        {topic==="hardware"&&<p>{t("1.2.7의 주행 시험은 1.2.6의 기구 설계를 기반으로 합니다.","Study 1.2.7 uses the 1.2.6 mechanical design.")}</p>}
      </Help>
    </div>
    <div className={c.info} aria-live="polite">
      {run?<><strong>{outcome(run)}</strong>
        {run.end&&<span>{run.end[0]<0?t("문 밖으로 ","Past the door "):t("전면 여유 ","Front gap ")}{Math.abs(run.end[0])} mm</span>}
        <span>{run.mass} kg · {run.mode} · {t("준비 인원 ","Setup crew ")}{run.human}{t("명","")}</span>
        {run.peak!==null&&<span>{t("최대 밀림","Peak slip")} {run.peak} mm</span>}
        <span>{run.skin?t("시험 형상","Trial model"):t("시험용 외곽","Trial envelope")} · 1.2.6</span>
      </>:isRun?<span>{t("이 단지에서 창가 대기 주행을 실행한 기록이 없습니다.","No window approach was run here.")}</span>:
      product?(item?<><strong>{[config.width_mm,config.depth_mm,config.height_mm].join(" × ")} mm</strong><span>{config.mass_kg} kg{config.mass_is_estimate?t(" 추정"," estimated"):""}</span>
        <span>{t("1.2.6 시험 경로","1.2.6 trial route")} · {text(entry.status)}{entry.gap!==null&&" · "+entry.gap+" mm"}</span>
        {!records.length&&<span>{entry.deferred?t("주행 시험 보류","Drive deferred"):t("주행 미실행","No drive")}</span>}
      </>:t("일치하는 제품이 없습니다.","No products found.")):
      fleet?<><strong>{data[pose].join(" × ")} mm</strong><span>{t("차량 외곽","Vehicle envelope")} · 0.9.0</span>
        <span>{vehicle<6?t("문턱 기준 후보","Threshold candidates"):t("중앙판 후보","Deck candidates")} {base}/93</span>
        <span>{vehicle<6?t("인계판 +25 mm","Bridge +25 mm"):t("날개 포함","With wings")} {raised}/93</span>
        <span>{t("진입로","Access")} · {approach(access,en)}</span>
        {access.gap!=null&&<span>{t("직선 도로 폭과 차폭 차이","Road width minus vehicle width")} {access.gap} m</span>}
        <span>{t("현장 확인 전","Unverified on site")}</span></>:
      sites?city?<span>{t(`서울 전역 ${seoul1220.version} · 지형과 건물 높이를 42 m 간격으로 요약했습니다.`,`Seoul ${seoul1220.version} · Terrain and roof heights sampled at 42 m intervals.`)}</span>:
        <><strong>{names[site][lang]} · {fresh?exterior.version:siteModel?("overviewFrom" in siteModel?`${sites057.version} ${siteModel.revision}`:`${sites059.version} · ${t("외부 모델","exterior")} ${sites057.version} ${siteModel.revision}`):bangbaeEast?"0.5.12":"0.5.6"}</strong><span>{fresh?t(extent==="street"?"보행 접근부와 식재 · 외부 참고 형상":"단지 외관과 지형 · 웹용 경량 모델",extent==="street"?"Approach and planting · exterior reference":"Exteriors and terrain · web model"):siteDetail?siteDetail.note[lang]:siteModel?siteModel.note[lang]:bangbaeEast?t("동측 보행문 · 공개 사진 1장 기반 · 치수 미실측","East pedestrian gate · From one public photo · Not measured"):westGate&&north?t("서북측 문주 · 사진 기반","Northwest gate · Photo model"):gate?entrances[site][lang]:hannamOverview?t("동별 외피와 지형을 포함한 이전 단지 전경입니다.","Earlier whole-site overview with building exteriors and terrain."):t("이전 주거동 배치 검토용 형상입니다.","Earlier schematic residential building layout.")}</span></>:
      <><strong>{title}</strong><span>{t("기구 설계 1.2.6 · 실물 제작 전","Mechanical design 1.2.6 · Pre-prototype")}</span></>}
    </div>
    {asset&&<StudyView key={asset} asset={asset} en={en} category={run?primary(run.number).category:product?config.category:""} duration={run?.duration} label={title}/>}
    {sites&&fresh&&<p data-site-evidence={site}><strong>{t("현장 경로","Site access")}</strong> · {routeLimits[site as keyof typeof routeLimits][Number(en)]}</p>}
    {run?.end&&<p>{t("정차 시 후면","Rear gap at stop")} {run.end[1]} mm · {t("측면","Side")} {run.end[2]} mm · {t("상부","Top")} {run.end[3]} mm</p>}
    {run?.goal==="window"&&<p>{t("창가 대기점까지의 기록입니다. 창 통과와 적재대 인계는 시험하지 않았습니다.","The recording ends at the staging point. Window passage and platform handoff were not tested.")}</p>}
    {sites&&<p>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL · Mapzen Terrain Tiles · USGS · S-Map · <a href="/modular-robot/journey/v126/attribution.txt">{t("지형 출처","Terrain credits")}</a> · <a href="/modular-robot/journey/sites070/credits.txt">{t("단지 외관 출처","Exterior credits")}</a></p>}
  </div>;
}
