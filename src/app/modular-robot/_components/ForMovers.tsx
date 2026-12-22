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
              <a href={"/modular-robot/detail/"+lang}>{t("부품 견적과 조립 순서 보기","View parts and assembly")}</a>
              <p>{t("포드 4대와 운반틀, H1, R2 상하차 장치의 구성과 판매가를 확인하세요.","See prices and parts for the four pods, frame, H1 and R2 loader.")}</p>
            </li>
            <li>
              <a href={"/modular-robot/research"+lang+"#free-1218"}>{t("승강기 모의시험 기록 보기","View the simulated lift trial")}</a>
              <p>{t("v1.2.18에서 약 69 kg 침대를 고정하고, 비뚤게 선 자세에서 출발해 모형 승강기에 타고 내리는 과정을 시험했습니다.","Study v1.2.18 simulated securing a roughly 69 kg bed, starting askew, and moving it into and out of a model lift.")}</p>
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
                  "작업자가 가구를 운반 자세로 고정하면 포드 4대가 운반하고 탈착식 R2가 트럭 상하차를 맡는 설계입니다. 실물 검증은 남아 있습니다.",
                  "In this design, the crew secures each item, four pods carry it and the detachable R2 handles truck loading and unloading. Hardware validation is pending.",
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
