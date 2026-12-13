"use client";

import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {AnimatePresence,motion,useReducedMotion} from "framer-motion";
import {CircleHelp,X} from "lucide-react";
import c from "./experience.module.css";

export default function Help({label,children,floating=false}:{label:string;children:ReactNode;floating?:boolean}) {
  const id=useId(),reduce=useReducedMotion();
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open)return;
    const close=(e:PointerEvent)=>{if(floating&&!root.current?.contains(e.target as Node)) setOpen(false)};
    const key=(e:KeyboardEvent)=>{
      if(e.key==="Escape"&&(floating||root.current?.contains(e.target as Node))){
        e.stopPropagation();setOpen(false);trigger.current?.focus({preventScroll:true});
      }
    };
    document.addEventListener("pointerdown",close);
    document.addEventListener("keydown",key,true);
    return ()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key,true)};
  },[open,floating]);
  return <div ref={root} className={c.help} data-float={floating}>
    <button ref={trigger} type="button" className={c.question} aria-label={label} title={label}
      aria-expanded={open} aria-controls={id} onClick={()=>{
        if(!open&&floating){
          const section=root.current?.closest("#moving-journey");
          if(section&&section.getBoundingClientRect().top>innerHeight*.23)section.scrollIntoView({block:"start"});
        }
        setOpen(v=>!v);
      }}>
      {open?<X size={19}/>:<CircleHelp size={20} strokeWidth={1.6}/>}
    </button>
    <AnimatePresence initial={false}>
      {open&&<motion.div className={c.answer} id={id} role="region" aria-label={label}
        initial={{opacity:0,height:0}} animate={{opacity:1,height:"auto"}} exit={{opacity:0,height:0}}
        transition={{duration:reduce?0:.32,ease:[.22,1,.36,1]}}>
        <div>{children}</div>
      </motion.div>}
    </AnimatePresence>
  </div>;
}
