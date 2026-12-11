"use client";
import {useId,useRef,useState,type ReactNode} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import {X} from 'lucide-react';
import s from '../robot.module.css';
export type IslandItem={id:string;label:string;icon:ReactNode;content:ReactNode};
export default function IslandDock({items,label,closeLabel}:{items:IslandItem[];label:string;closeLabel?:string}){
 const [active,setActive]=useState<string|null>(null),id=useId(),buttons=useRef<Map<string,HTMLButtonElement>>(new Map()),reduce=useReducedMotion();
 const selected=items.find(item=>item.id===active);
 const close=()=>{const previous=active;setActive(null);if(previous)buttons.current.get(previous)?.focus()};
 return <div className={s.islandDock} onKeyDown={e=>{if(e.key==='Escape'&&active){e.stopPropagation();close()}}}>
  <div className={s.roundTriggers} role="group" aria-label={label}>{items.map(item=><button key={item.id} ref={el=>{if(el)buttons.current.set(item.id,el);else buttons.current.delete(item.id)}} type="button" className={s.roundTrigger} aria-expanded={active===item.id} aria-controls={`${id}-panel`} onClick={()=>setActive(active===item.id?null:item.id)}><span className={s.roundCircle} aria-hidden="true">{item.icon}</span><span className={s.roundLabel}>{item.label}</span></button>)}</div>
  <AnimatePresence initial={false} mode="wait">{selected&&<motion.div key={selected.id} initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:reduce?0:.32,ease:[.22,1,.36,1]}} className={s.islandReveal}>
   <div className={s.islandPanel} role="region" aria-label={selected.label} id={`${id}-panel`}><div className={s.islandPanelHeading}><h3>{selected.label}</h3><button type="button" onClick={close} aria-label={`${selected.label} · ${closeLabel??(label==='Research tools'?'Close':'닫기')}`}><X size={18} strokeWidth={1.5}/></button></div><motion.div initial={{y:reduce?0:8}} animate={{y:0}} transition={{duration:reduce?0:.3}}>{selected.content}</motion.div></div>
  </motion.div>}</AnimatePresence>
 </div>
}
