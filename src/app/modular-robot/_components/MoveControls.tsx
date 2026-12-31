"use client";

import {useEffect,useId,useRef,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {PanelRightOpen,X} from "lucide-react";
import m from "./move.module.css";

// Both the map and the player own their panel. The playback controls stay
// interactive while the panel is open, including during a paused seek.
export default function MoveControls({en,slot,open,change,planner=false,children}:{
  en:boolean;slot:HTMLElement|null;open:boolean;change:(next:boolean)=>void;planner?:boolean;children:ReactNode;
}){
  const id=useId(),trigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const label=en?"Controls":"제어";
  const update=useRef(change);
  useEffect(()=>{update.current=change},[change]);
  useEffect(()=>{
    if(!open||!slot)return;
    const frame=requestAnimationFrame(()=>closeButton.current?.focus({preventScroll:true}));
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=="Escape"||e.defaultPrevented)return;
      e.preventDefault();e.stopPropagation();close();
    };
    const owner=slot.closest("."+m.move)??slot;
    owner.addEventListener("keydown",escape as EventListener);
    return ()=>{cancelAnimationFrame(frame);owner.removeEventListener("keydown",escape as EventListener)};
  },[open,slot]);
  function close(){
    update.current(false);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  const toggle=<button ref={trigger} type="button" className={m.controlTrigger} data-move-control-trigger
    aria-expanded={open} aria-controls={id} onClick={()=>open?close():change(true)}>
    <PanelRightOpen size={16} strokeWidth={1.65} aria-hidden/>{label}
  </button>;
  return <>
    {planner&&<div className={m.controlRail}>{toggle}</div>}
    {slot&&createPortal(<>
      {!planner&&<div className={m.stageTrigger} inert={open}>{toggle}</div>}
      <aside id={id} aria-label={label} aria-hidden={!open} inert={!open}
        data-open={open} data-move-control-drawer className={m.controlDrawer}
        onClickCapture={event=>{
          const link=(event.target as Element).closest?.("a[href]");
          if(link?.getAttribute("href")?.match(/^(#|\/modular-robot\/research)/))change(false);
        }}>
        <div className={m.controlHead}>
          <h3>{label}</h3>
          <button ref={closeButton} type="button" className={m.controlClose} data-move-control-close
            aria-label={en?"Close controls":"제어 닫기"} onClick={close}>
            <X size={18} strokeWidth={1.7} aria-hidden/>
          </button>
        </div>
        <div className={m.controlBody}>{children}</div>
      </aside>
    </>,slot)}
  </>;
}
