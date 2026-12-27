"use client";
import {useEffect,useRef,useState} from "react";
import {AnimatePresence,motion,useReducedMotion} from "framer-motion";
import {BedDouble,ChartNoAxesColumn,ChevronDown,CircuitBoard,Layers3,X} from "lucide-react";
import {BedroomRenders} from "./FullMove";
import Study1213a,{Results1213a} from "./Study1213a";
import Study1214a from "./Study1214a";
import Study1215 from "./Study1215";
import Study1216 from "./Study1216";
import Study1217 from "./Study1217";
import Study1218 from "./Study1218";
import Study1219 from "./Study1219";
import HistoricalReview from "./HistoricalReview";
import Study1225 from "./Study1225";
import Study1232,{HardwareLink} from "./Study1232";
import {TrialArchive1230} from "./SimulationTrials";
import Study1224 from "./Study1224";
import Study1223 from "./Study1223";
import Study1220 from "./Study1220";
import Study1212a from "./Study1212a";
import Study1211,{Results1211} from "./Study1211";
import Study1210,{Results1210} from "./Study1210";
import Study129,{Results129} from "./Study129";
import Study128,{Results128} from "./Study128";
import Results127 from "./Results127";
import Study127 from "./Study127";
import Study126,{Results} from "./Study126";
import z from "./study.module.css";
import Simulation from "./Simulation";
import Engineering from "./Engineering";
import c from "./experience.module.css";

const keys=["bed-lift","latest","engineering","previous-design"];
const trialKeys=["v1224","v1223","v1225","v1232","v1231","v1230","v1225-trace","v1225-desk","motion","v1212a","v1213a","mission-1214a","fastening-1215","crossing-1216","cabin-1217","free-1218"];
export default function ResearchDock({lang,pair,onScene}:{lang:"ko"|"en";pair:{from:string;to:string};onScene:(id:string,frame:number)=>void}){
  const en=lang==="en",reduce=useReducedMotion();
  const labels=en?["Bed lift","Trial results","Field FAQ","Past designs"]:["침대 기립","시험 결과","현장 질문","이전 설계"];
  const titles=en?["Raising the bed","Latest trial results","Field FAQ and hardware","Earlier designs and build reviews"]:
    ["침대가 일어서는 순간","최신 시험 결과","현장 질문과 하드웨어 설계","이전 설계와 제작 검토"];
  const [prior12a,showPrior12a]=useState(false);
  const [prior11,showPrior11]=useState(false);
  const [prior10,showPrior10]=useState(false);
  const [prior9,showPrior9]=useState(false);
  const [prior,showPrior]=useState(false);
  const [earlier,showEarlier]=useState(false);
  const [archive,showArchive]=useState(false);
  const [active,open]=useState(-1);
  const disclosure=useRef<HTMLDetailsElement>(null);
  const disclosureToggle=useRef<HTMLElement>(null);
  const target=useRef(""),buttons=useRef<(HTMLButtonElement|null)[]>([]);
  const scroll=()=>{
    if(!target.current)return;
    const node=document.getElementById(target.current);
    if(node){node.scrollIntoView({block:"start"});target.current=""}
  };
  useEffect(()=>{
    const reveal=()=>{
      const hash=location.hash.slice(1),isTrial=trialKeys.includes(hash),idx=keys.indexOf(isTrial?"latest":hash);
      if(idx<0)return;
      if(disclosure.current)disclosure.current.open=true;
      if(hash==="v1212a")showPrior12a(true);
      if(hash==="motion")showPrior11(true);
      target.current=(hash==="v1225-trace"||hash==="v1225-desk")?"v1225":isTrial?hash:"research-panel";
      open(idx);
      if(active===idx)requestAnimationFrame(scroll);
    };
    addEventListener("hashchange",reveal);
    addEventListener("robot-reveal",reveal);
    return ()=>{removeEventListener("hashchange",reveal);removeEventListener("robot-reveal",reveal)};
  },[active]);
  useEffect(()=>{window.dispatchEvent(new Event("robot-reveal"))},[]);
  const close=()=>{
    buttons.current[active]?.focus({preventScroll:true});
    open(-1);target.current="";
    if([...keys,...trialKeys].includes(location.hash.slice(1)))history.replaceState(null,"",location.pathname+location.search);
  };
  return <details className={c.dock} ref={disclosure} onKeyDown={e=>{
    if(e.key!=="Escape"||e.defaultPrevented||!e.currentTarget.open)return;
    if(active!==-1&&e.target!==disclosureToggle.current)close();
    else {
      e.currentTarget.open=false;
      disclosureToggle.current?.focus({preventScroll:true});
    }
  }}>
    <summary ref={disclosureToggle}>{en?"Trial results and field questions":"시험 결과와 현장 질문"}<ChevronDown size={19} aria-hidden="true"/></summary>
    <div className={c.dockBody}>
    <div className={c.icons} role="group" aria-label={en?"Research":"연구 자료"}>
      {[BedDouble,ChartNoAxesColumn,CircuitBoard,Layers3].map((Icon,i)=>
        <button type="button" key={keys[i]} ref={el=>{buttons.current[i]=el}} title={titles[i]} aria-label={titles[i]}
          aria-expanded={active===i} aria-controls="research-panel"
          onClick={()=>{
            if(active===i){close();return}
            history.replaceState(null,"","#"+keys[i]);
            target.current="research-panel";open(i);
          }}><i><Icon size={23} strokeWidth={1.6}/></i>{labels[i]}</button>)}
    </div>
    <AnimatePresence mode="wait" initial={false}>
      {active>=0&&<motion.div id="research-panel" key={active} className={c.paper} role="region" aria-label={titles[active]}
        initial={{height:0,opacity:0,y:14}} animate={{height:"auto",opacity:1,y:0}} exit={{height:0,opacity:0,y:8}}
        transition={{duration:reduce?0:.42,ease:[.22,1,.36,1]}} onAnimationComplete={state=>{if(typeof state==="object"&&"opacity" in state&&state.opacity===1)scroll()}}>
        <div>
          <button type="button" className={c.close} onClick={close} aria-label={en?"Close research":"연구 자료 닫기"}><X size={19}/></button>
          {active===0?<div id="bed-lift"><BedroomRenders key={pair.from+pair.to} en={en} {...pair}/></div>:
            active===1?<section id="latest">
              <Study1232 en={en} initial={pair} key={pair.from+pair.to}/>
              <HardwareLink en={en} anchor/>
              <TrialArchive1230 en={en}/>

              <Study1225 en={en} initial={pair} key={pair.from+"-"+pair.to}/>
              <Study1224 en={en} initial={pair}/>
              <Study1223 en={en} initial={pair}/>
              <HistoricalReview en={en}/>
              <Study1220 en={en}/>
              <Study1219 en={en}/>
              <Study1218 en={en}/>
              <Study1217 en={en}/>
              <Study1216 en={en}/>
              <Study1215 en={en}/>
              <Study1214a en={en} compact/>
              <Results1213a en={en}/>
              <section id="v1213a" style={{scrollMarginTop:100}}><Study1213a en={en}/></section>
              <details id="v1212a" style={{scrollMarginTop:100}} className={z.archive} onToggle={e=>showPrior12a(e.currentTarget.open)} open={prior12a}>
                <summary>{en?"H1 clearance and pre-lift rigging · 1.2.12-a":"H1 문·침대 간섭 및 인양 전 결속 · 1.2.12-a"}</summary>
                {prior12a&&<Study1212a en={en}/>}
              </details>
              <details id="motion" style={{scrollMarginTop:100}} className={z.archive} onToggle={e=>showPrior11(e.currentTarget.open)} open={prior11}>
                <summary>{en?"Co-boarding & floor pickup/set-down · 1.2.11":"동반 탑승 및 바닥 상하차 · 1.2.11"}</summary>
                {prior11&&<><Results1211 en={en}/><Study1211 en={en}/></>}
              </details>
              <details className={z.archive} onToggle={e=>showPrior10(e.currentTarget.open)} open={prior10}>
                <summary>{en?"Dynamic obstacles & 6-layer guard · 1.2.10":"동적 장애물과 6단 보조 감지 · 1.2.10"}</summary>
                {prior10&&<><Results1210 en={en}/><Study1210 en={en}/></>}
              </details>
              <details className={z.archive} onToggle={e=>showPrior9(e.currentTarget.open)} open={prior9}>
                <summary>{en?"Lift entry & H1 search · 1.2.9":"승강기 진입과 H1 탐색 · 1.2.9"}</summary>
                {prior9&&<><Results129 en={en}/><Study129 en={en}/></>}
              </details>
              <details className={z.archive} onToggle={e=>showPrior(e.currentTarget.open)} open={prior}>
                <summary>{en?"Wardrobe entry, reversing and H1 · 1.2.8":"옷장 진입과 후진, H1 · 1.2.8"}</summary>
                {prior&&<><Results128 en={en}/><Study128 en={en}/></>}
              </details>
              <details className={z.archive} onToggle={e=>showEarlier(e.currentTarget.open)} open={earlier}>
                <summary>{en?"Lift comparisons · 1.2.7":"승강기 진입 비교 · 1.2.7"}</summary>
                {earlier&&<><Results127 en={en}/><Study127 en={en}/></>}
              </details>
              <details className={z.archive} onToggle={e=>showArchive(e.currentTarget.open)} open={archive}>
                <summary>{en?"Earlier trial results · 1.2.6":"이전 구간별 시험 · 1.2.6"}</summary>
                {archive&&<><Results en={en}/><Study126 en={en} topic="runs"/></>}
              </details>
              <details className={z.archive}><summary>{en?"Bedroom exit trials · 1.2.5":"이전 침실 반출 시험 · 1.2.5"}</summary>
                <Simulation lang={lang}/>
              </details>
            </section>:<Engineering lang={lang} earlier={active===3} onScene={onScene}/>}
        </div>
      </motion.div>}
    </AnimatePresence>
    </div>
  </details>;
}
