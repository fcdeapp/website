import {useState,useRef,useEffect,useMemo,type ReactNode} from "react";
import {ArrowRight,ArrowLeftRight,MapPin,RotateCcw,Download,Scan,Plus,Minus,Move,Crosshair,Smartphone,X,Box,Waypoints,Rotate3D} from "lucide-react";
import {describe,download,loads,label,moduleAt,siteData,sites,zoneLabel,zones,
  type Change,type Item,type Plan,type Translate,type View} from "./contract";
import {names} from "../_data/siteNames";
import {initial,positions,parse,checkItem,scatter,blank,fresh,matches,type Data} from "./setup";
import {useTrial} from "./useTrial";
import {CargoPicker,SelectSite,LinkPanel,Tuning,Obstacles} from "./Editor";
import {Controls,Progress} from "./Transport";
import {Pair} from "./Phone";
import {fixture,Trials} from "./Trials";
import {Sensors,Readout} from "./Readout";
import s from "./studio.module.css";
const pi=Math.PI;
const rnd=(x:number)=>Math.round(x*1000)/1000;
const first=(p:Plan)=>p.mode==="arrival"?"toGround":"fromHome";
type Pick="start"|"end";
export default function Bench({t,en,seed,renderNotes}:{t:Translate;en:boolean;seed:number|null;renderNotes:(plan:Plan)=>ReactNode}){
  const [plan,setPlan]=useState<Plan>(()=>fixture(new URLSearchParams(location.search).get("case"))??{...initial,seed:seed??fresh()}),[data,setData]=useState<Data|null>(null);
  const [mode,setMode]=useState("3d"),[gpu,graphics]=useState(true),[pan,drag]=useState(false);
  const [tab,show]=useState("setup"),[place,move]=useState<Pick|null>(null),[inspect,look]=useState("");
  const [draft,change]=useState<Item>(blank),[selected,select]=useState(0);
  const [alert,message]=useState(""),[bad,fail]=useState(""),[retry,attempt]=useState(0);
  const [path,guide]=useState(true),[scan,beams]=useState(false);
  const scene=useRef<HTMLDivElement>(null),side=useRef<HTMLDivElement>(null),view=useRef<View|null>(null);
  const click=useRef<(p:number[])=>void>(()=>{});
  const trial=useTrial(message),f=trial.frame;
  const {from,to,load,start,end,items}=plan;
  const ready=matches(data,plan)&&start.length===3&&end.length===3;
  const world=useMemo(()=>data?.geo.worlds(data.from,data.to,plan.seed),[data,plan.seed]);
  const zone=inspect||f?.zone||first(plan),space=world?.[zone],active=f?.zone===zone?f:null;
  const here=(f?.items??items).filter(o=>o.zone===zone);
  const done=!!f?.result,locked=!!f||trial.loading||plan.linked;
  const pos=place?plan[place]:null;
  const furniture=items.filter(i=>i.model&&i.zone==="fromHome");
  const furnished=items.some(i=>i.generated);
  const brush=tab==="objects"&&!done&&mode!=="observed";
  const viewReady=ready&&!!space&&!!data;
  const vertical=active&&(active.stage==="down"||active.stage==="up")?active:null;
  const rise=vertical?.stage==="down"?data?.from.ground.rise:data?.to.ground.rise;
  const progress=vertical?Math.max(0,Math.min(1,(vertical.elapsed-1.3)/(vertical.dwell-1.3))):0;
  const altitude=(vertical?.stage==="down"?1-progress:progress)*(rise??0);
  const info=zone==="road"?null:zone.startsWith("from")?from:to;
  const fit=!!data&&(plan.mode==="arrival"||data.geo.fitsLift(load,sites[from].lift))&&
    (plan.mode==="origin"||data.geo.fitsLift(load,sites[to].lift));
  useEffect(()=>{
    const a=new AbortController();
    fail("");
    Promise.all([moduleAt("geom"),siteData(from,a.signal),siteData(to,a.signal)]).then(([geo,origin,destination])=>{
      if(a.signal.aborted)return;
      const value={geo,from:origin,to:destination};
      setData(value);
      setPlan(p=>matches(value,p)?positions(p,value):p);
    }).catch(e=>{if(!a.signal.aborted)fail(e.message==="digest"?"digest":"data")});
    return ()=>a.abort();
  },[from,to,retry]);
  useEffect(()=>{
    let live=true;
    moduleAt("view").then(({WorkView})=>{
      if(!live||!scene.current)return;
      const report=(q:string)=>{
        if(!live)return;
        if(q==="gpu"){graphics(false);setMode("map")}
        message(q);
      };
      view.current=new WorkView(scene.current,(p:number[])=>click.current(p),report);
      refresh.current();
    }).catch(()=>{if(live)fail("data")});
    return ()=>{live=false;view.current?.dispose();view.current=null};
  },[retry]);
  const refresh=useRef<()=>void>(()=>{});
  useEffect(()=>{
    refresh.current=()=>{
      if(!viewReady)return;
      view.current?.update({space,load,start,end,pose:active?.pose??(zone==="fromHome"&&!f?start:null),
        frame:active,items:here,mode,pan,brush:brush?draft:null,selected,showPath:path,sensing:scan,catalog:loads});
    };
    refresh.current();
  });
  useEffect(()=>{if(alert){const id=setTimeout(()=>message(""),6800);return ()=>clearTimeout(id)}},[alert]);
  useEffect(()=>{
    if(done||trial.loading){show("setup");side.current?.scrollTo(0,0)}
    if(done)look("");
    select(0);
  },[done,trial.loading]);
  useEffect(()=>{
    select(0);
    if(zone!=="fromHome"&&place==="start"||zone!=="toHome"&&place==="end")move(null);
  },[zone,place]);
  function choose(o:Item|null){
    select(o?.id??0);
    if(o)change({...o});
    else change(p=>({...p,id:0}));
  }
  function panel(k:string){
    message("");show(k);side.current?.scrollTo(0,0);
    if(k!=="setup")move(null);
    if(k==="objects"&&mode==="observed")setMode("map");
  }
  function revisit(key:string){
    look(key===f?.zone?"":key);choose(null);move(null);
    if(mode==="observed"&&key!==f?.zone)setMode("map");
  }
  function configure(patch:Partial<Plan>){
    if(locked)return;
    message("");
    let next={...plan,...patch};
    if(patch.seed!=null||patch.start||patch.end||patch.load||patch.from||patch.to||patch.mode||patch.items||patch.populate)next.repeat=false;
    if(patch.load||patch.seed!=null)next={...next,start:[],end:[],populate:furnished};
    if(patch.from||patch.to)next.populate=furnished;
    if(patch.from||patch.to){
      if(next.from!==from)next={...next,start:[],items:next.items.filter(o=>!o.zone.startsWith("from"))};
      if(next.to!==to)next={...next,end:[],items:next.items.filter(o=>!o.zone.startsWith("to"))};
    }
    if(patch.mode||patch.from||patch.to||patch.load){
      move(null);look(patch.to&&!patch.from?"toHome":"");choose(null);
    }
    if(matches(data,next))next=positions(next,data);
    setPlan(next);
  }
  function assign(k:"from"|"to",v:string){
    const paired=k==="from"?to:from;
    if(v===paired)configure({from:to,to:from});else configure({[k]:v});
  }
  function placement(kind:Pick){
    move(place===kind?null:kind);look(kind==="start"?"fromHome":"toHome");choose(null);setMode("map");
    if(place!==kind)requestAnimationFrame(()=>view.current?.center(true));
  }
  function setPosition(k:Pick,v:number[]){
    if(!viewReady||locked)return;
    const key=k==="start"?"fromHome":"toHome";
    if(!data.geo.valid(world![key],data.geo.envelope(v,load),items.filter(o=>o.zone===key))){
      message(k==="start"?"invalidStart":"invalidEnd");return;
    }
    configure({[k]:v});
  }
  function apply(c:Change){
    if(done||trial.loading||!viewReady)return;
    message("");
    if(f){trial.edit(c);if(c.op!=="add")choose(null);return}
    if(locked)return;
    const list=items.filter(o=>c.op==="clear"?o.zone!==c.zone:c.op==="add"||o.id!==c.id);
    if(c.item){
      const problem=checkItem(c.item,list,plan,data.geo,world!);
      if(problem){message(problem);return}
      list.push({...c.item,generated:false,id:c.op==="add"?1+Math.max(0,...items.map(o=>o.id)):c.id!});
    }
    configure({items:list});choose(null);
  }
  function transfer(o:Item){
    if(!viewReady||locked||!o.model)return;
    const next=loads.find(c=>c.id===o.model)!;
    const other=items.filter(q=>q.id!==o.id),p=[o.x,o.y,o.angle];
    if(!data.geo.valid(world!.fromHome,data.geo.envelope(p,next),other.filter(q=>q.zone==="fromHome"))){message("invalidStart");return}
    const saved={...data.geo.pickItem("fromHome","furniture",start[0],start[1],start[2]),id:o.id,model:load.id,generated:o.generated,
      length:load.size[0],width:load.size[1],height:load.size[2]};
    if(data.geo.valid(world!.fromHome,data.geo.obstacleBox(saved),other.filter(q=>q.zone==="fromHome"))&&!data.geo.overlap(data.geo.obstacleBox(saved),data.geo.envelope(p,next)))other.push(saved);
    setPlan(positions({...plan,load:next,start:p,end:[],items:other},data));choose(null);panel("setup");
    requestAnimationFrame(()=>view.current?.center(false));
  }
  function addAt(p:number[]){
    const o={...draft,zone,x:rnd(p[0]),y:rnd(p[1])};
    apply({op:selected?"move":"add",item:o,id:selected||undefined});
  }
  function point(p:number[]){
    if(!viewReady||done||trial.loading||mode==="observed")return;
    if(place&&pos){setPosition(place,[rnd(p[0]),rnd(p[1]),pos[2]]);return}
    const tap=[p[0],p[1],.055,.055,0,3,0];
    const hit=here.find(o=>data.geo.overlap(data.geo.obstacleBox(o),tap));
    if(hit&&(!plan.linked||!!f)){
      if(tab!=="objects"&&!locked&&hit.model&&zone==="fromHome"){transfer(hit);return}
      choose(hit.id===selected?null:hit);panel("objects");return;
    }
    if(brush)addAt(p);
    else if(!locked&&zone==="fromHome"&&data.geo.overlap(data.geo.envelope(start,load,.08),tap))placement("start");
  }
  useEffect(()=>{click.current=point});
  function ahead(){
    if(!f||!world||!data)return;
    const [x,y,a]=f.pose;
    const dir=f.path.find(p=>Math.hypot(p[0]-x,p[1]-y)>.35);
    const yaw=dir?Math.atan2(dir[1]-y,dir[0]-x):Math.hypot(...f.velocity.slice(0,2))>.02?Math.atan2(f.velocity[1],f.velocity[0]):a;
    const far=f.zone==="road"?6.6:Math.max(1.88,(f.active.frame[0]+draft.length)/2+.8);
    for(const dx of [0,.3,-.3,.6,-.6,1,1.4]){
      const n=far+dx;
      const o={...draft,zone:f.zone,x:rnd(x+Math.cos(yaw)*n),y:rnd(y+Math.sin(yaw)*n)};
      const b=data.geo.obstacleBox(o);
      if(!data.geo.valid(world[f.zone],b,f.items.filter(i=>i.zone===f.zone))||
        data.geo.overlap(b,data.geo.envelope(f.pose,f.active,.18)))continue;
      look("");apply({op:"add",item:o});return;
    }
    message("occupied");
  }
  function sprinkle(){
    if(!data||!world||locked)return;
    const more=scatter(plan,data.geo,world,zone,fresh());
    if(more.length===items.length){message("occupied");return}
    configure({items:more});panel("objects");setMode("map");requestAnimationFrame(()=>view.current?.center(true));
  }
  async function importFile(file:File){
    try{
      if(!data||file.size>20e6)throw Error("invalid");
      const next=parse(await file.text(),data.geo);
      if(trial.session.current||trial.frame)return;
      setPlan(next);look("");move(null);choose(null);message("");setMode("map");
    }catch{message("invalid")}
  }
  function example(code:string){
    const p=fixture(code);
    if(!p||locked)return;
    setPlan(matches(data,p)?positions(p,data):p);
    panel("setup");message("");look("");choose(null);move(null);setMode(gpu?"3d":"map");
    requestAnimationFrame(()=>{view.current?.center(false);document.getElementById("content")?.scrollIntoView({block:"start"})});
  }
  function startRun(){
    if(!viewReady||trial.loading)return;
    move(null);look("");choose(null);panel("setup");
    requestAnimationFrame(()=>view.current?.center(false));
    trial.run(plan,data.from,data.to);
  }
  function again(vary:boolean){
    trial.reset();message("");panel("setup");look("");choose(null);setMode(gpu?"3d":"map");
    setPlan(vary&&data?positions({...plan,linked:false,start:[],end:[],items:[],populate:true,seed:fresh(),schedule:[],repeat:false},data):{...plan,linked:false});
    requestAnimationFrame(()=>view.current?.center(false));
  }
  const toggleLink=(linked:boolean)=>{
    if(f||trial.working)return;
    if(!linked&&trial.order?.confirmed&&trial.order.control!=="stopped"){
      if(!confirm(t("이 모의 주문을 종료하고 설정으로 돌아갈까요?","End this simulated order and return to setup?")))return;
      void trial.control("stop").then(()=>{if(trial.session.current?.state?.control==="stopped")again(false)});
      return;
    }
    trial.reset();move(null);choose(null);panel("setup");setPlan({...plan,linked});
  };
  const tip=place?t("바닥을 눌러 위치를 지정하세요","Tap the floor to set position"):brush?
    t(selected?"새 위치의 바닥을 누르세요":"바닥을 눌러 물체를 놓으세요",selected?"Tap to move the object":"Tap to place the object"):
    mode==="3d"&&!pan?t("드래그 회전 · 핀치 또는 ⌘/Ctrl + 휠 확대","Drag to orbit · Pinch or Ctrl + wheel to zoom"):
    t("드래그 이동 · 핀치 또는 ⌘/Ctrl + 휠 확대","Drag to pan · Pinch or Ctrl + wheel to zoom");
  const zoomButton=(title:string,action:()=>void,icon:ReactNode,pressed?:boolean)=><button type="button" title={title} aria-label={title} onClick={action} aria-pressed={pressed}>{icon}</button>;
  return <>
    <div className={s.grid}>
      <section className={s.monitor} aria-label={t("시험 장면","Test scene")}>
        <div className={s.zones}>
          {zones.map(k=><button key={k} data-zone={k} aria-pressed={k===zone} data-live={k===f?.zone&&!done} onClick={()=>revisit(k)}>{zoneLabel(k,t)}</button>)}
        </div>
        <div className={s.viewport}>
          <div ref={scene} className={s.scene} data-edit={!!place||brush} data-pan={pan}/>
          {!viewReady||bad?<div className={s.loading}>{bad?<><span>{describe(bad,t)}</span><button className={s.text} onClick={()=>attempt(retry+1)}>{t("다시 시도","Retry")}</button></>:t("단지 불러오는 중","Loading environment")}</div>:null}
          <div className={s.modes}>{["3d","map","observed"].map((k,i)=>
            <button key={k} data-view={k} disabled={k==="3d"&&!gpu||k==="observed"&&!f} aria-pressed={mode===k} onClick={()=>{
              if(k==="observed"){look("");move(null)}
              setMode(k);
            }}>{t(["3D","평면도","센서 지도"][i],["3D","Plan","Sensor map"][i])}</button>)}</div>
          <div className={s.tools}>
            {zoomButton(t("확대","Zoom in"),()=>view.current?.zoom(1.33),<Plus size={17}/>)}
            {zoomButton(t("축소","Zoom out"),()=>view.current?.zoom(.75),<Minus size={17}/>)}
            {zoomButton(t("전체 보기","Fit section"),()=>view.current?.center(true),<Scan size={16}/>)}
            {zoomButton(t("짐 따라가기","Follow load"),()=>{if(f)look("");requestAnimationFrame(()=>view.current?.center(false))},<Crosshair size={17}/>)}
            {mode==="3d"&&zoomButton(t("화면 이동","Pan"),()=>drag(!pan),<Move size={16}/>,pan)}
          </div>
          {f&&!active&&<button className={s.back} onClick={()=>look("")}><Crosshair size={15}/>{t("운반 장면으로","Follow trial")}</button>}
          {vertical&&rise!=null&&!alert&&!trial.loading&&<div className={s.liftPosition}>
            <span>{vertical.stage==="down"?"↓":"↑"} {t("승강기","Elevator")}</span>
            <strong>{altitude.toFixed(1)} m</strong>
            <div><i style={{width:(100*altitude/rise)+"%"}}/></div>
            <small>{t("1층 기준 모의 높이","Modelled above lobby")}</small>
          </div>}
          {(alert||trial.loading)&&<div className={s.toast} role="status">
            {alert?describe(alert,t):t("MuJoCo 물리 환경 준비 중","Preparing MuJoCo")}
            {alert&&<button aria-label={t("닫기","Close")} onClick={()=>message("")}><X size={17}/></button>}
          </div>}
        </div>
        {f&&<Controls {...{trial,f,t,plan}}/>}
        <div className={s.caption}>
          <span>{info?names[info][+en]+" · "+sites[info].building:t("가상 운송 구간","Simulated transit")} {info&&space?.representative?t("· 대체 모형","· Proxy"):""}</span>
          {f&&active?<span><button onClick={()=>guide(!path)} aria-pressed={path}><Waypoints size={14}/>{t("계획 경로","Route")}</button>
            {mode!=="observed"&&<button onClick={()=>beams(!scan)} aria-pressed={scan}>{t("관측점","Returns")}</button>}</span>:<span>{tip}</span>}
        </div>
      </section>
      <section className={s.panel} aria-label={t("시험 제어","Test controls")}>
        <div className={s.tabs}>
          {["setup","objects","sensors","log"].map((k,i)=><button key={k} data-tab={k} disabled={trial.loading||plan.linked&&!f&&k!=="setup"}
            onClick={()=>panel(k)} aria-pressed={tab===k}>{t([f?"운반 현황":"이사 설정","장애물","센서","기록"][i],[f?"Progress":"Setup","Obstacles","Sensors","Log"][i])}</button>)}
        </div>
        <div ref={side} className={s.panelBody}>
          {tab==="setup"&&(!f?plan.linked?<LinkPanel plan={plan} t={t} trial={trial} go={startRun} cancel={()=>toggleLink(false)}/>:<>
            <div className={s.locations}>
              <SelectSite title={t("출발","From")} k={from} en={en} change={v=>assign("from",v)} disabled={locked}/>
              <SelectSite title={t("도착","To")} k={to} en={en} change={v=>assign("to",v)} disabled={locked}/>
              <button className={s.swap} aria-label={t("출발·도착 교환","Swap origin and destination")} disabled={locked} onClick={()=>configure({from:to,to:from})}><ArrowLeftRight size={15}/></button>
            </div>
            <div className={s.stack}>
              <div className={s.line}><h3>{t("옮길 짐","Cargo")}</h3><small>{t("운반틀 폭","Frame width")} {Math.round(load.frame[1]*1000)} mm</small></div>
              <CargoPicker cargo={load} select={v=>configure({load:v})} en={en} t={t} disabled={locked}/>
              <div className={s.switch}>{(["start","end"] as const).map((k,i)=>
                <button key={k} data-set={k} disabled={!viewReady||locked} onClick={()=>placement(k)} aria-pressed={place===k}><MapPin size={15}/>{t(["출발 위치","배치 위치"][i],["Pickup","Drop-off"][i])}</button>)}</div>
              <div className={s.room}>
                <div className={s.line}>
                  <span>{t("시험용 가구","Test furniture")} · {t("출발","Pickup")} {furniture.length} / {t("도착","Drop-off")} {items.filter(i=>i.model&&i.zone==="toHome").length}</span>
                  {furnished?<button className={s.text} disabled={locked} onClick={()=>configure({items:items.filter(i=>!i.generated)})}>{t("비우기","Clear")}</button>:
                    <button className={s.text} disabled={!ready||locked} onClick={()=>configure({populate:true})}>{t("두 세대에 가구 배치","Furnish both units")}</button>}
                </div>
                {furniture.length>0&&<div className={s.homeList}>
                  {furniture.map(o=><button key={o.id} data-transfer={o.model} disabled={locked} onClick={()=>{look("fromHome");transfer(o)}}>{label(loads.find(c=>c.id===o.model)!,en)}</button>)}
                </div>}
                {furniture.length>0&&<small>{t("출발 세대의 가구나 위 이름을 누르면 옮길 짐이 바뀝니다.","Tap furniture in the pickup unit or its name above to carry it.")}</small>}
              </div>
              {place&&pos&&data&&<div className={s.stack}>
                <label className={s.line}><Rotate3D size={15}/><input type="range" min="-180" max="180" step="1" aria-label={t("짐의 각도","Orientation")} value={Math.round(pos[2]*180/pi)}
                  onChange={e=>setPosition(place,[pos[0],pos[1],+e.target.value*pi/180])}/>{Math.round(pos[2]*180/pi)}°</label>
                <div className={s.line}><small>{pos[0].toFixed(2)}, {pos[1].toFixed(2)} m</small>
                  <button className={s.text} onClick={()=>configure({[place]:[]})}><RotateCcw size={14}/>{t("초기화","Reset")}</button>
                  <button className={s.text} onClick={()=>move(null)}>{t("적용","Done")}</button>
                </div>
              </div>}
              {viewReady&&!fit&&<p className={s.alert}>{t("운반틀이 승강기 제원을 초과합니다. 시험 중 정지할 수 있습니다.","Frame exceeds lift dimensions. Expect a stop.")}</p>}
              {(plan.mode!=="arrival"&&sites[from].stepped||plan.mode!=="origin"&&sites[to].stepped)&&<p className={s.note}>{t("계단이 있는 단지입니다. 평면 우회로가 없으면 정지합니다.","Site includes steps. Motion stops without a level detour.")}</p>}
            </div>
            {!!plan.schedule?.length&&<label className={s.check}>
              <input type="checkbox" checked={!!plan.repeat} disabled={locked} onChange={e=>configure({repeat:e.target.checked})}/>
              {t("로그의 환경·센서 변경 "+plan.schedule.length+"건을 모의시간에 맞춰 적용합니다. 앱 명령은 제외됩니다.",
                "Repeat "+plan.schedule.length+" recorded scene and sensor changes at simulation time. Excludes app commands.")}
            </label>}
            <Tuning {...{t,plan,importFile}} config={configure} refresh={()=>configure({seed:fresh()})} scatter={sprinkle}/>
            <div className={s.stack}>
              <button className={s.primary} data-start onClick={startRun} disabled={locked||!viewReady||!!bad}>
                {trial.loading?t("준비 중","Preparing"):t(plan.mode==="full"?"이사 시작":plan.mode==="origin"?"출발 구간 시작":"도착 구간 시작","Start trial")}<ArrowRight size={18}/></button>
              {plan.mode==="full"&&<button className={s.secondary} data-link onClick={()=>toggleLink(true)} disabled={!viewReady||locked||!!bad}>
                <Smartphone size={16}/>{t("앱 서버 연동","Link app server")}</button>}
              <button className={s.smallLink} onClick={()=>download({format:"deulso-scenario/1",config:plan},"deulso-"+plan.seed)} disabled={!viewReady}><Download size={14}/>{t("시험 조건 저장","Save scenario")}</button>
            </div>
          </>:<Progress {...{trial,f,t,plan,en,again}} tab={panel}/>)}
          {tab==="objects"&&viewReady&&<Obstacles {...{zone,t,en,draft,change,apply,ahead,selected,choose,transfer}} geometry={data.geo} items={here} running={!!f} finished={done}/>}
          {tab==="sensors"&&<Sensors f={f} t={t} change={flags=>trial.edit({op:"fault",...flags})}/>}
          {tab==="log"&&<Readout f={f} t={t} save={trial.save} requests={trial.session.current?.log||[]}/>}
        </div>
      </section>
    </div>
    <div className={s.explain}><span><Box size={15}/> {t("연구용 가상 환경 · 실제 장비와 연결되지 않습니다.","Simulated study environment · No hardware connection.")}</span>
      <span>{t("시드","Seed")} {plan.seed} · MuJoCo 4.1.0</span></div>
    <section className={s.footnotes}><Trials {...{t,en,from,locked}} load={example}/></section>
    {renderNotes(plan)}
    {trial.paired&&trial.session.current&&<Pair session={trial.session.current} t={t} en={en} close={()=>trial.pair(false)}/>}
  </>;
}
