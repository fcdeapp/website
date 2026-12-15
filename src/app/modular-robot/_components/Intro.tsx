"use client";

import {useEffect,useRef,type MouseEvent} from "react";
import v1211 from "../_data/v1211.json";
import summary from "../_data/v1210.json";
import Help from "./Help";
import {introMotion} from "./introMotion";
import c from "./experience.module.css";

const studio="/modular-robot/journey/v128/studio/";
const last=60;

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
        <h1>{t("이 가구, 승강기에","Will it fit")}<br/>{t("들어갈까요?","in the lift?")}</h1>
        <p>{t("이삿날 들고 나가기 전에, 우리 팀이 옮길 가구와 단지를 골라 경로를 확인해 보세요.","Check the route for your crew’s furniture and building before moving day.")}</p>
        <small>{t(
          `1.2.11 동반 탑승 ${v1211.coBoarding.passed}/${v1211.coBoarding.total} · 바닥 상차 ${v1211.pickup.passed}/${v1211.pickup.total} · 목적지 하차 ${v1211.drop.passed}/${v1211.drop.total}`,
          `1.2.11 co-boarding ${v1211.coBoarding.passed}/${v1211.coBoarding.total} · floor pickup ${v1211.pickup.passed}/${v1211.pickup.total} · set-down ${v1211.drop.passed}/${v1211.drop.total}`
        )}</small>
        <div className={c.actions}>
          <a onClick={start} href="#moving-journey">{t("이사 경로 선택","Choose a route")}</a>
          <a className={c.compare} href="#crew-comparison" onClick={()=>{
            const form=document.querySelector<HTMLDetailsElement>("#crew-comparison");
            if(form)form.open=true;
          }}>{t("우리 팀과 비교","Compare crew time")}</a>
          <Help floating label={t("들소 소개","About Deulso")}>
            <p>{t("들소는 이사업체 작업팀이 침대를 직접 들어 세우는 부담을 줄이기 위해 개발 중인 운반 로봇입니다. 포장과 배치에 쓸 시간이 얼마나 늘어나는지는 현장에서 비교할 예정입니다.","Deulso is a robot in development for moving crews. We want to test whether supporting a bed during a lift gives crews more time for packing and placement.")}</p>
            <p>{t(
              `1.2.11에서는 4포드+H1 승강기 동반 탑승·복귀(${v1211.coBoarding.passed}/${v1211.coBoarding.total}), 무블록 바닥·구석 마이크로 웨지 상차(${v1211.pickup.passed}/${v1211.pickup.total}), 목적지 하차·벽 밀착(${v1211.drop.passed}/${v1211.drop.total})을 모두 리셋 없이 MuJoCo 4.1.0으로 검증했습니다. (1.2.10 동적 장애물 ${summary.full}건 본평가 포함)`,
              `Study 1.2.11 verified 4-pod + H1 elevator co-boarding (${v1211.coBoarding.passed}/${v1211.coBoarding.total}), zero-starter-block alcove/floor pickup (${v1211.pickup.passed}/${v1211.pickup.total}), and destination set-down/tuck-in (${v1211.drop.passed}/${v1211.drop.total}) with zero reset in MuJoCo 4.1.0, building on 1.2.10's ${summary.full} obstacle trials.`
            )}</p>
            <p>{t("1.2.8 벨트 구동 모듈의 외피를 렌더링했습니다. 표면 마감과 동작은 예시이며 실물 조립 전입니다.","This render shows the 1.2.8 belt-driven pod. Finishes and movement are illustrative, pending assembly.")}</p>
          </Help>
        </div>
      </div>
      <div className={c.pod}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Fixed studio sequence with an immediate, unanimated first frame. */}
        <img src={studio+"00.webp"} alt={t("들소의 벨트 구동 모듈과 접촉 패드","Belt-driven Deulso module and contact pad")} width={2100} height={1400} fetchPriority="high"/>
        <canvas ref={model} width={1152} height={768} aria-hidden="true" hidden/>
      </div>
    </div>
  </section>;
}
