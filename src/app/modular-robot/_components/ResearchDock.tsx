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
import Study1233 from "./Study1233";
import FollowUp from "./FollowUp";
import Study1232C from "./Study1232C";
import Study1232,{HardwareLink} from "./Study1232";
import {TrialArchive1230,WasherTrial} from "./SimulationTrials";
import TrialVersion,{latestTrial,trialFromLink,type TrialKey} from "./TrialVersion";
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
import Simulation from "./Simulation";
import Engineering from "./Engineering";
import c from "./experience.module.css";

const keys=["bed-lift","latest","engineering","previous-design"];
// Only these studies take the selected origin and destination from the map.
const trialKeys=["v1224","v1223","v1225","v1232"];
const groups:Partial<Record<TrialKey,string>>={
  v1220:"v1220",v1219:"v1219","free-1218":"v1218","cabin-1217":"v1217",
  "crossing-1216":"v1216","fastening-1215":"v1215","mission-1214a":"v1214a",
  v1213a:"v1213a",v1212a:"v1212a",motion:"v1211",v1210:"v1210",v129:"v129",
  v128:"v128",v127:"v127",v126:"v126","bed-trials-125":"v125",
};

function ResultsForVersion({version,en,pair}:{version:TrialKey;en:boolean;pair:{from:string;to:string}}){
  const lang=en?"en":"ko";
  switch(version){
    case "v1233-a":return <Study1233 en={en} edition="a" anchor/>;
    case "v1233-b":return <Study1233 en={en} edition="b" anchor/>;
    case "v1233-c":return <Study1233 en={en} edition="c" anchor/>;
    case "v1233-d":return <Study1233 en={en} edition="d" anchor/>;
    case "v1232":return <Study1232 en={en} initial={pair} edition="a"/>;
    case "v1232-c":return <Study1232C en={en}/>;
    case "v1232-b":return <Study1232 en={en} edition="b"/>;
    case "v1232-d":
    case "v1233":return <FollowUp en={en} version={version}/>;
    case "v1231":return <HardwareLink en={en} anchor/>;
    case "v1230":return <TrialArchive1230 en={en}/>;
    case "v1225":return <Study1225 en={en} initial={pair}/>;
    case "v1224":return <Study1224 en={en} initial={pair}/>;
    case "v1223":return <Study1223 en={en} initial={pair}/>;
    case "v1222":return <WasherTrial lang={lang}/>;
    case "v1220":return <Study1220 en={en}/>;
    case "v1219":return <Study1219 en={en}/>;
    case "free-1218":return <Study1218 en={en}/>;
    case "cabin-1217":return <Study1217 en={en}/>;
    case "crossing-1216":return <Study1216 en={en}/>;
    case "fastening-1215":return <Study1215 en={en}/>;
    case "mission-1214a":return <Study1214a en={en} compact/>;
    case "v1213a":return <div id={version}><Results1213a en={en}/><Study1213a en={en}/></div>;
    case "v1212a":return <div id={version}><Study1212a en={en}/></div>;
    case "motion":return <div id={version}><Results1211 en={en}/><Study1211 en={en}/></div>;
    case "v1210":return <div id={version}><Results1210 en={en}/><Study1210 en={en}/></div>;
    case "v129":return <div id={version}><Results129 en={en}/><Study129 en={en}/></div>;
    case "v128":return <div id={version}><Results128 en={en}/><Study128 en={en}/></div>;
    case "v127":return <div id={version}><Results127 en={en}/><Study127 en={en}/></div>;
    case "v126":return <div id={version}><Results en={en}/><Study126 en={en} topic="runs"/></div>;
    case "bed-trials-125":return <Simulation lang={lang}/>;
  }
}

function showFragment(hash:string){
  const url=new URL(location.href);
  url.hash=hash;
  url.searchParams.delete("trial");
  history.replaceState(history.state,"",url);
}

export default function ResearchDock({lang,pair,onScene}:{lang:"ko"|"en";pair:{from:string;to:string};onScene:(id:string,frame:number)=>void}){
  const en=lang==="en",reduce=useReducedMotion();
  const labels=en?["Bed lift","Trial results","Field FAQ","Past designs"]:["침대 기립","시험 결과","현장 질문","이전 설계"];
  const titles=en?["Raising the bed","Trial results","Field FAQ and hardware","Earlier designs and build reviews"]:
    ["침대가 일어서는 순간","시험 결과","현장 질문과 하드웨어 설계","이전 설계와 제작 검토"];
  const [version,select]=useState<TrialKey>(latestTrial);
  const group=groups[version];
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
      const hash=location.hash.slice(1);
      const requested=trialFromLink(hash,new URLSearchParams(location.search).get("trial"));
      const idx=keys.indexOf(requested?"latest":hash);
      if(idx<0)return;
      if(disclosure.current)disclosure.current.open=true;
      if(requested)select(requested);
      target.current="research-panel";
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
    const hash=location.hash.slice(1);
    if(keys.includes(hash)||trialFromLink(hash,null))showFragment("");
  };
  return <details id="latest" className={c.dock} ref={disclosure} onKeyDown={e=>{
    if(e.key!=="Escape"||e.defaultPrevented||!e.currentTarget.open||e.target instanceof HTMLSelectElement)return;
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
            if(i===1)select(latestTrial);
            showFragment(keys[i]);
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
            active===1?<div>
              <TrialVersion en={en} value={version} onChange={next=>{showFragment(next);select(next)}}/>
              <div key={version} data-active-trial={version}>
                <ResultsForVersion version={version} en={en} pair={pair}
                  key={trialKeys.includes(version)?pair.from+"-"+pair.to:version}/>
                {group&&<HistoricalReview en={en} groupPrefix={group}/>}
              </div>
            </div>:<Engineering lang={lang} earlier={active===3} onScene={onScene}/>}
        </div>
      </motion.div>}
    </AnimatePresence>
    </div>
  </details>;
}
