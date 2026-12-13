"use client";

import {useEffect,useRef,type MouseEvent} from "react";
import {ArrowDown} from "lucide-react";
import Help from "./Help";
import c from "./experience.module.css";

export default function Intro({en}:{en:boolean}) {
  const wrap=useRef<HTMLElement>(null);
  const model=useRef<HTMLDivElement>(null);
  const flight=useRef(0);
  const t=(ko:string,eng:string)=>en?eng:ko;
  useEffect(()=>{
    const root=wrap.current!,host=model.current!;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const ctrl=new AbortController(),options={signal:ctrl.signal};
    let frame=0,render:((p:number)=>void)|undefined;
    const ease=(p:number,a:number,b:number)=>{
      const x=Math.max(0,Math.min(1,(p-a)/(b-a)));
      return x*x*(3-2*x);
    };
    function update(){
      frame=0;
      const rect=root.getBoundingClientRect();
      const h=rect.height/2;
      const top=parseFloat(getComputedStyle(root).getPropertyValue("--bar"));
      const p=reduce.matches?0:Math.max(0,Math.min(1,(top-rect.top)/h));
      const mobile=innerWidth<=760&&!(innerHeight<=605&&innerWidth>innerHeight);
      root.style.setProperty("--cover",String(1-ease(p,.33,.84)));
      root.style.setProperty("--copy",String(1-ease(p,.04,.42)));
      root.style.setProperty("--fade",String(1-ease(p,.68,.98)));
      root.style.setProperty("--turn",String(ease(p,.15,.9)));
      root.style.setProperty("--exit",String(ease(p,.38,.98)));
      root.style.setProperty("--shift",mobile?"0vw":"-19vw");
      root.dataset.past=String(p>.45);
      if(root.inert!==(p>.45))root.inert=p>.45;
      render?.(reduce.matches?0:p);
    }
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update)};
    const cancel=()=>cancelAnimationFrame(flight.current);
    for(const event of ["touchstart","wheel","keydown"])window.addEventListener(event,cancel,options);
    window.addEventListener("scroll",onScroll,{passive:true,...options});
    window.addEventListener("resize",onScroll,options);
    reduce.addEventListener("change",onScroll,options);
    update();
    const entry="/modular-robot/mechanics-v125.js";
    import(/* webpackIgnore: true */ entry).then(m=>m.intro(host,ctrl.signal)).then(draw=>{
      if(ctrl.signal.aborted)return;
      render=draw;update();host.dataset.ready="true";
    }).catch(()=>{/* The Blender still remains available without WebGL. */});
    return ()=>{ctrl.abort();cancel();cancelAnimationFrame(frame)};
  },[]);
  function start(event:MouseEvent<HTMLAnchorElement>){
    if(event.ctrlKey||event.altKey||event.shiftKey||event.metaKey||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const target=document.getElementById("moving-journey");
    if(!target)return;
    event.preventDefault();
    cancelAnimationFrame(flight.current);
    const y=window.scrollY,startTime=performance.now();
    const distance=target.getBoundingClientRect().top-parseFloat(getComputedStyle(target).scrollMarginTop);
    function tick(now:number){
      const t=Math.min(1,(now-startTime)/1420);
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
    <div className={c.sticky}>
      <div className={c.studio}/>
      <div className={c.copy}>
        <div className={c.kicker}><i/>DEULSO　/　1.2.5</div>
        <h1>{t("무거운 가구를,","Heavy furniture,")}<br/>{t("함께 움직이도록.","moving together.")}</h1>
        <div className={c.actions}>
          <a onClick={start} href="#moving-journey">{t("서울 지도에서 이사 시작하기","Start a move in Seoul")}<ArrowDown size={18}/></a>
          <Help floating label={t("들소 소개","About Deulso")}>
            <p>{t("작은 로봇 네 대가 가구를 함께 들어 올려 옮깁니다. 스크롤해 받침과 구동 휠이 움직이는 모습을 살펴보세요.","Four modules lift and move furniture together. Scroll to see the lift pad and wheels move.")}</p>
            <p>{t("v1.2.2 외피와 v1.2.5 구동 휠을 조합한 작동 예시입니다. 실제 조립과 운반은 검증 전입니다.","An illustration using the v1.2.2 housing and v1.2.5 wheels. Physical assembly and transport remain unverified.")}</p>
          </Help>
        </div>
      </div>
      <div className={c.pod} ref={model} role="img" aria-label={t("들소 독립 모듈과 승강 받침","Deulso module and lift pad")}/>
      <div className={c.track} aria-hidden="true"><span/>01　—　02</div>
    </div>
  </section>;
}
