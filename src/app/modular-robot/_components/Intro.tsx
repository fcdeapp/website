"use client";

import {useEffect,useRef,type MouseEvent} from "react";
import Help from "./Help";
import {introMotion} from "./introMotion";
import c from "./experience.module.css";

const studio="/modular-robot/hardware-v1231/studio/";
const last=36;

// All views are Cycles renders of the same rig. Prefetch a sparse set first
// so the departure can start before the in-between frames arrive.
function sequence(canvas:HTMLCanvasElement,signal:AbortSignal) {
  const ctx=canvas.getContext("2d");
  const frames:HTMLImageElement[]=[];
  const order=Array.from({length:last},(_,i)=>i+1);
  const priority=(n:number)=>n<=3?0:n%5===0?1:2;
  order.sort((a,b)=>priority(a)-priority(b));
  let shown=0,requested=0,loading=false,active=false;
  function paint(){
    if(signal.aborted||!active||!ctx||shown>=requested)return;
    // Never overshoot a missing pose. A late decode can only move forward.
    let best=requested;
    while(best>shown&&!frames[best])best--;
    if(best===shown)return;
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(frames[best],0,0,canvas.width,canvas.height);
    shown=best;
    canvas.hidden=false;
  }
  async function next(){
    while(active&&order.length&&!signal.aborted){
      const i=order.shift()!;
      const frame=new Image();
      frame.decoding="async";
      frame.fetchPriority="low";
      frame.src=studio+String(i).padStart(2,"0")+".webp";
      try {
        await frame.decode();
        if(signal.aborted)return;
        frames[i]=frame;
        paint();
      } catch { /* Keep the last available pose. */ }
    }
  }
  return (travel:number,returning:boolean,film:number)=>{
    // Hold the last real render through a mid-scroll turn, then expose the
    // high-resolution parked shot. No image may repaint during the return.
    active=!returning&&travel>0;
    canvas.style.opacity=String(film);
    if(film===0||(!returning&&!travel)){
      shown=requested=0;
      canvas.hidden=true;
      return;
    }
    if(!active||!ctx)return;
    requested=Math.round(last*travel);
    if(!loading&&order.length){
      loading=true;
      void Promise.all(Array.from({length:4},next)).finally(()=>{loading=false});
    }
    paint();
  };
}

export default function Intro({en}:{en:boolean}) {
  const wrap=useRef<HTMLElement>(null);
  const model=useRef<HTMLCanvasElement>(null);
  const flight=useRef(0);
  const t=(ko:string,eng:string)=>en?eng:ko;
  useEffect(()=>{
    const root=wrap.current!,canvas=model.current!;
    const copy=root.querySelector<HTMLElement>("h1")!.parentElement!;
    const stage=copy.parentElement!;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const ctrl=new AbortController(),options={signal:ctrl.signal};
    const draw=sequence(canvas,ctrl.signal);
    let sample=introMotion(),frame=0,offscreen=false;
    const cancel=()=>{cancelAnimationFrame(flight.current);flight.current=0};
    function update(now:number){
      frame=0;
      if(reduce.matches){
        cancel();
        sample=introMotion();
        offscreen=false;
        for(const prop of ["--travel","--drift","--settle","--rest","--inset"])root.style.removeProperty(prop);
        copy.removeAttribute("data-away");
        draw(0,true,0);
        return;
      }
      const rect=root.getBoundingClientRect();
      const top=parseFloat(getComputedStyle(root).getPropertyValue("--bar"));
      if(offscreen&&rect.bottom<=top+1)return;
      offscreen=rect.bottom<=top+1;
      const clearance=top+28-stage.getBoundingClientRect().top-copy.offsetTop;
      const view=sample(top-rect.top,rect.height,now,clearance);
      root.style.setProperty("--inset",view.inset+"px");
      root.style.setProperty("--travel",String(view.travel));
      root.style.setProperty("--drift",String(view.drift));
      root.style.setProperty("--settle",String(view.settle));
      root.style.setProperty("--rest",String(view.rest));
      copy.dataset.away=String(view.rest===0);
      draw(view.travel,view.returning,view.film);
      if(view.blending)frame=requestAnimationFrame(update);
    }
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update)};
    for(const event of ["touchstart","wheel","keydown","pointerdown"])window.addEventListener(event,cancel,options);
    window.addEventListener("scroll",onScroll,{passive:true,...options});
    window.addEventListener("resize",onScroll,options);
    reduce.addEventListener("change",()=>{cancel();onScroll()},options);
    window.addEventListener("pageshow",onScroll,options);
    window.addEventListener("popstate",cancel,options);
    onScroll();
    return ()=>{ctrl.abort();cancel();cancelAnimationFrame(frame)};
  },[]);
  function start(event:MouseEvent<HTMLAnchorElement>){
    if(event.ctrlKey||event.altKey||event.shiftKey||event.metaKey||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const target=document.getElementById("moving-journey");
    if(!target)return;
    event.preventDefault();
    event.currentTarget.blur();
    cancelAnimationFrame(flight.current);
    const y=window.scrollY,startTime=performance.now();
    const margin=parseFloat(getComputedStyle(target).scrollMarginTop);
    function tick(now:number){
      const t=Math.max(0,Math.min(1,(now-startTime)/1540));
      const distance=target!.getBoundingClientRect().top+window.scrollY-y-margin;
      window.scrollTo({top:y+distance*(.5-.5*Math.cos(t*Math.PI)),behavior:"instant"});
      if(t<1)flight.current=requestAnimationFrame(tick);
      else {
        flight.current=0;
        if(location.hash!=="#moving-journey")history.pushState(null,"","#moving-journey");
        window.dispatchEvent(new Event("robot-reveal"));
        target?.focus({preventScroll:true});
      }
    }
    flight.current=requestAnimationFrame(tick);
  }
  return <section className={c.intro} ref={wrap} aria-label={t("들소 소개","Introducing Deulso")}>
    <div className={c.stage}>
      <div className={c.copy}>
        <a href="#latest" className={c.latestLink}>{t("최신 모의시험","Latest simulations")} · v1.2.33 A–D <span aria-hidden>↗</span></a>
        <h1>{t("이 가구, 승강기에","Will it fit")}<br/>{t("들어갈까요?","in the lift?")}</h1>
        <p>{t("두 단지와 짐을 고르고, 시뮬레이션에서 어디까지 옮겼는지 살펴보세요.","Choose two estates and a load to see how far the carrier travelled in simulation.")}</p>
        <div className={c.actions}>
          <a onClick={start} href="#moving-journey">{t("이사 경로 선택","Choose a route")}</a>
          <a className={c.compare} href="#for-movers">{t("도입 안내","Explore a pilot")}</a>
          <Help floating label={t("들소 소개","About Deulso")}>
            <p>{t("들소는 이삿짐 운반을 돕기 위해 개발 중인 로봇입니다. 사람이 짐을 세우고 고정한 뒤, 들소는 세대에서 트럭까지 이동합니다. 트럭은 별도 운전자가 운전합니다.",
              "Deulso is a carrier in development. People position and secure the load. Deulso then moves it between the home and the truck. A separate driver handles the truck.")}</p>
            <p>{t("v1.2.32-a의 기록 72건은 단지 간 방향마다 짐 한 종류를 시험한 모의 결과입니다. 결속·고장·전원 시험은 별도 조건에서 진행했습니다. v1.2.33의 판별 결과는 들소 연구실에서 비교할 수 있습니다.",
              "The 72 v1.2.32-a simulations test one load per direction. Restraints, faults and power were tested separately. Compare v1.2.33 results in Deulso Lab.")}</p>
            <p>{t("이 화면은 전장 v1.2.31의 짧은 시험용 프레임과 승강·조향 동작을 보여주는 설계 렌더입니다. 현장 운용은 검증 전입니다.",
              "The design render shows lifting and steering on the short v1.2.31 test frame. On-site operation is unverified.")}</p>
          </Help>
        </div>
      </div>
      <div className={c.pod}><div className={c.frames}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Fixed studio sequence with an immediate, unanimated first frame. */}
        <img src={studio+"00.webp"} alt={t("들소 v1.2.31 구동 모듈 네 개와 시험용 프레임","Four Deulso v1.2.31 drive modules on the test frame")} width={2100} height={1400} fetchPriority="high"/>
        <canvas ref={model} width={1152} height={768} aria-hidden="true" hidden/>
      </div></div>
    </div>
  </section>;
}
