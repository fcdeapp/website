"use client";

import {useEffect,useRef,useState} from "react";
import {ArrowUpRight,ChevronLeft,ChevronRight,Plus} from "lucide-react";
import AssemblyViewport from "./AssemblyViewport";
import {steps,chapters} from "./transportSteps";
import {items} from "./currentQuote";
import a from "./transport.module.css";

const ordinal=(n:number)=>String(n+1).padStart(2,"0");

export default function TransportAssembly({en,home}:{en:boolean;home:string}){
  const t=(ko:string,english:string)=>en?english:ko;
  const [index,go]=useState(0);
  const [visible,show]=useState(false);
  const host=useRef<HTMLDivElement>(null);
  const step=steps[index];
  useEffect(()=>{
    const el=host.current;
    if(!el)return;
    const observer=new IntersectionObserver(([entry])=>show(entry.isIntersecting),{rootMargin:"480px"});
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  return <section id="assembly-1225" aria-labelledby="assembly-heading" className={a.guide}>
    <h2 id="assembly-heading">{t("조립 순서","Assembly sequence")}</h2>
    <p>{t("현재 모듈의 CAD 가조립 순서입니다. 부품의 위치와 조립 전 확인할 점을 보여 줍니다. 체결 공차, 하중 유지, 제동과 전원 설계가 미확정이라 제작·통전 지침으로 사용할 수 없습니다.",
      "These CAD dry-fit views locate the parts and identify open checks. Fits, holding, brakes and power remain unresolved. This is not a fabrication or power-up procedure.")}</p>
    <div className={a.nav} role="group" aria-label={t("조립 구간","Assembly chapters")}>
      {chapters.map((pair,k)=><button key={k} aria-pressed={step.group===k} onClick={()=>go(steps.findIndex(s=>s.group===k))}>{pair[+en]}</button>)}
    </div>
    <div className={a.drawing} ref={host} data-assembly-step={step.view}>
      <div className={a.stage}>
        <AssemblyViewport id={step.view} active={visible} en={en} background="gray"/>
        <div className={a.topline}><span>{ordinal(index)} / {steps.length}</span>
          <span>{step.view.startsWith("R1-")||index<5?"R1":step.group===2?t("H1 · 참고도","H1 · reference"):"R2"} · CAD</span></div>
      </div>
      <div className={a.descr}>
        <div className={a.picker}>
          <button aria-label={t("이전 단계","Previous step")} onClick={()=>go(index-1)} disabled={index===0}><ChevronLeft size={17}/></button>
          <select aria-label={t("조립 단계","Assembly step")} value={index} onChange={e=>go(Number(e.target.value))}>
            {chapters.map((chapter,k)=><optgroup key={k} label={chapter[+en]}>
              {steps.map((entry,i)=>entry.group===k?<option key={i} value={i}>{ordinal(i)} · {entry.title[+en]}</option>:null)}
            </optgroup>)}
          </select>
          <button aria-label={t("다음 단계","Next step")} onClick={()=>go(index+1)} disabled={index+1===steps.length}><ChevronRight size={17}/></button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h3>{step.title[+en]}</h3>
          <p>{step.action[+en]}</p>
          <div className={a.check}><b>{t("확인할 점","Check before proceeding")}</b><p>{step.check[+en]}</p></div>
        </div>
        <details key={step.view} className={a.partsKey}>
          <summary>{t("관련 부품","Parts")} · {step.ids.join(" · ")} <Plus size={15}/></summary>
          <ul>{step.ids.map(id=>{const part=items.find(row=>row.id===id)!;
            return <li key={id}><span>{id} · {part.title[+en]}</span><span>× {part.need}</span></li>})}</ul>
          <small>{t("한 세트 필요 수량입니다. 다른 단계에서 같은 부품이 다시 나와도 중복 구매하지 않습니다.","Required per set. Repeated items refer to the same parts across steps.")}</small>
        </details>
        {index===steps.length-1?<a href={home+"#moving-journey"}>{t("이사 전 과정 보기","View full move")}<ArrowUpRight size={15}/></a>:
          <button className={a.next} onClick={()=>go(index+1)}>{t("다음","Next")} · {steps[index+1].title[+en]} <ChevronRight size={15}/></button>}
      </div>
    </div>
    <div className={a.stepLinks}>{t("도면을 드래그하거나 방향키로 돌려 보세요. + / −는 확대·축소, Home은 시점 초기화입니다.",
      "Drag or use arrow keys to rotate. Use + / − to zoom and Home to reset.")} <a href="#price-rows">{t("부품표로 이동","Parts list")}<ArrowUpRight size={14}/></a></div>
  </section>;
}
