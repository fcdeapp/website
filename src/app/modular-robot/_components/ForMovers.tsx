"use client";

import Image from "next/image";
import {ChevronDown, Plus} from "lucide-react";
import {AnimatePresence, motion, useReducedMotion} from "framer-motion";
import {useRef, useState} from "react";
import {popPanel} from "./Motion";
import c from "./movers.module.css";
import MoversIsaacGallery from "./MoversIsaacGallery";

export default function ForMovers({en}:{en:boolean}) {
  const [resourcesOpen,setResourcesOpen]=useState(false);
  const [designOpen,setDesignOpen]=useState(false);
  const designToggle=useRef<HTMLButtonElement>(null);
  const reduce=useReducedMotion();
  const t=(ko:string,english:string)=>en?english:ko;
  const lang=en?"?lang=en":"";

  return <section id="for-movers" className={c.brief} aria-label={t("이사업체 안내","For movers")}>
    <div className={c.resources}>
      <button type="button" aria-expanded={resourcesOpen} aria-controls="movers-resources" onClick={()=>setResourcesOpen(open=>!open)}>
        {t("도입 검토 자료","Field trial resources")}<Plus size={18} aria-hidden="true" />
      </button>
      <div id="movers-resources" className={c.resourcesContent} data-open={resourcesOpen} inert={!resourcesOpen} aria-hidden={!resourcesOpen}>
        <div className={c.resourcesClip}>
          <ul>
            <li>
              <a href="#moving-journey">{t("이사 시뮬레이션 보기","View moving simulation")}</a>
              <p>{t("방문에서 승강기를 거쳐 트럭에 싣기까지 동선을 살펴볼 수 있습니다.","Explore the route from the bedroom door to the lift and truck.")}</p>
            </li>
            <li>
              <a href={"/modular-robot/detail/"+lang}>{t("기판과 부품 원가 보기","View boards and costs")}</a>
              <p>{t("v1.2.31 모듈 기판 4장과 중앙 허브, 센서, 외피 설계와 원가 추정을 확인하세요.","Explore v1.2.31 drive boards, hub, sensors, enclosure and estimated costs.")}</p>
            </li>
            <li>
              <a href={"/modular-robot/research"+lang+"#v1232"}>{t("시험 결과와 사전 점검표 보기","View test results and screening criteria")}</a>
              <p>{t("가구·상자 13종과 단지 간 72방향의 점검 조건을 확인하세요. 실제 통과 여부는 현장에서 측정해야 합니다.","Check 13 load types on 72 routes. On-site measurements are still required.")}</p>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div className={c.design} onKeyDown={e=>{
      if(e.key!=="Escape"||!designOpen)return;
      setDesignOpen(false);
      designToggle.current?.focus({preventScroll:true});
    }}>
      <button ref={designToggle} type="button" className={c.designTrigger} aria-expanded={designOpen}
        aria-controls="movers-design-panel" onClick={()=>setDesignOpen(open=>!open)}>
        <span>{t("설계 이미지","Design image")}</span>
        <ChevronDown size={16} strokeWidth={1.5} className={c.designChevron} aria-hidden="true" />
      </button>
      <div id="movers-design-panel" aria-hidden={!designOpen} inert={!designOpen}>
        <AnimatePresence initial={false}>
          {designOpen && <motion.div key="design" className={c.designReveal} {...popPanel(reduce)}>
            <div className={c.showcase}>
              <figure className={c.scene}>
                <Image unoptimized src="/modular-robot/journey/v125/renders/onebailey.webp" width={1320} height={742}
                  alt={t("노란 띠로 고정한 침대를 바퀴 달린 받침대가 아파트 방문 앞에서 기울여 받치는 모습","A wheeled frame supports a bed secured with yellow straps as it is tilted near an apartment doorway")} />
                <figcaption>{t("이전 기립 시험 렌더 · 현재는 사람이 침대를 세워 고정합니다","Past tilt study · The crew now secures the upright bed")}</figcaption>
              </figure>
              <div className={c.introduction}>
                <h2 id="movers-title">{t("무거운 가구를 받쳐 옮기는 모듈 로봇","A modular robot for moving heavy furniture")}</h2>
                <p>{t(
                  "운반틀에 고정한 가구를 포드 4대가 옮기고, 트럭에는 파워게이트로 싣고 내리는 설계입니다. 실물 검증은 남아 있습니다.",
                  "In this design, four pods carry the item secured on its frame, and a power gate lifts it onto and off the truck. Hardware validation is pending.",
                )}</p>
              </div>
            </div>
            <MoversIsaacGallery en={en} />
          </motion.div>}
        </AnimatePresence>
      </div>
    </div>
  </section>;
}
