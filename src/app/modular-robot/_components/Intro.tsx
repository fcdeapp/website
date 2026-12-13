"use client";

import {useEffect,useRef,type MouseEvent} from "react";
import Help from "./Help";
import c from "./experience.module.css";

const studio="/modular-robot/journey/v125/studio/";
const last=60;

// All views are Cycles renders of the same rig. Prefetch a sparse set first
// so either scroll direction works while the in-between frames arrive.
function sequence(canvas:HTMLCanvasElement,signal:AbortSignal) {
  const ctx=canvas.getContext("2d");
  const frames:HTMLImageElement[]=[];
  const order=Array.from({length:last},(_,i)=>i+1);
  const priority=(n:number)=>n<=3?0:n%5===0?1:2;
  order.sort((a,b)=>priority(a)-priority(b));
  let shown=0,requested=0,started=false;
  function paint(){
    if(signal.aborted||!ctx||shown===requested)return;
    if(!requested) {
      canvas.hidden=true;
      shown=0;
      return;
    }
    let best=shown;
    frames.forEach((_,i)=>{
      if(Math.abs(i-requested)<Math.abs(best-requested)) best=i;
    });
    if(best===shown)return;
    ctx.drawImage(frames[best],0,0,canvas.width,canvas.height);
    shown=best;
    canvas.hidden=false;
  }
  async function next(){
    while(order.length&&!signal.aborted){
      const i=order.shift()!;
      const frame=new Image();
      frame.decoding="async";
      frame.fetchPriority="low";
      frame.src=studio+String(i).padStart(2,"0")+".webp";
      try {
        await frame.decode();
        frames[i]=frame;
        paint();
      } catch { /* Keep the last available pose. */ }
    }
  }
  return (t:number)=>{
    if(!started&&ctx){
      started=true;
      for(let i=0;i<4;i++)void next();
    }
    requested=Math.round(last*t);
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
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const ctrl=new AbortController(),options={signal:ctrl.signal};
    const draw=sequence(canvas,ctrl.signal);
    let frame=0;
    function update(){
      frame=0;
      const rect=root.getBoundingClientRect();
      if(reduce.matches){
        root.style.removeProperty("--rest");
        copy.removeAttribute("data-away");
        draw(0);
        return;
      }
      if(rect.bottom<=0)return;
      const top=parseFloat(getComputedStyle(root).getPropertyValue("--bar"));
      const p=Math.max(0,Math.min(1,(top-rect.top)/rect.height));
      const u=Math.min(1,p/.7);
      const travel=u*u*(3-2*u);
      root.style.setProperty("--travel",String(travel));
      // The text clears first. The module stays in view while the map
      // enters from below, then follows the page at its normal scroll speed.
      const fade=Math.max(0,Math.min(1,(p-.11)/.31));
      const drift=Math.max(0,Math.min(1,(p-.23)/.26));
      root.style.setProperty("--rest",String(1-fade*fade*(3-2*fade)));
      root.style.setProperty("--drift",String(drift*drift*(3-2*drift)));
      copy.dataset.away=String(fade===1);
      draw(travel);
    }
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update)};
    const cancel=()=>cancelAnimationFrame(flight.current);
    for(const event of ["touchstart","wheel","keydown","pointerdown"])window.addEventListener(event,cancel,options);
    window.addEventListener("scroll",onScroll,{passive:true,...options});
    window.addEventListener("resize",onScroll,options);
    reduce.addEventListener("change",onScroll,options);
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
    const distance=target.getBoundingClientRect().top-parseFloat(getComputedStyle(target).scrollMarginTop);
    function tick(now:number){
      const t=Math.max(0,Math.min(1,(now-startTime)/1540));
      window.scrollTo({top:y+distance*(.5-.5*Math.cos(t*Math.PI)),behavior:"instant"});
      if(t<1)flight.current=requestAnimationFrame(tick);
      else {
        history.pushState(null,"","#moving-journey");
        window.dispatchEvent(new Event("robot-reveal"));
        target?.focus({preventScroll:true});
      }
    }
    flight.current=requestAnimationFrame(tick);
  }
  return <section className={c.intro} ref={wrap} aria-label={t("들소 소개","Introducing Deulso")}>
    <div className={c.stage}>
      <div className={c.copy}>
        <h1>{t("들소","Deulso")}</h1>
        <p>{t("가구 운반 로봇","Furniture moving robot")}</p>
        <div className={c.actions}>
          <a onClick={start} href="#moving-journey">{t("이사 경로 선택","Choose a route")}</a>
          <Help floating label={t("들소 소개","About Deulso")}>
            <p>{t("네 대가 가구의 양쪽을 받쳐 함께 들어 올립니다. 좁은 문을 지날 때는 가구를 세워 폭을 줄입니다.","Four modules lift the furniture from both sides and turn it upright to fit through narrow doors.")}</p>
            <p>{t("v1.2.2 외피와 v1.2.5 구동 휠을 조합한 렌더입니다. 표면 마감과 동작은 예시이며 실물 조립 전입니다.","The render pairs the v1.2.2 housing with the v1.2.5 wheel. Finishes and movement are illustrative, pending assembly.")}</p>
          </Help>
        </div>
      </div>
      <div className={c.pod}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Fixed studio sequence with an immediate, unanimated first frame. */}
        <img src={studio+"00.webp"} alt={t("들소의 승강 받침과 구동 휠","Lift pad and drive wheels of a Deulso module")} width={2100} height={1400} fetchPriority="high"/>
        <canvas ref={model} width={1152} height={768} aria-hidden="true" hidden/>
      </div>
    </div>
  </section>;
}
