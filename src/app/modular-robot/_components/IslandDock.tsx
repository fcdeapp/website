"use client";
import {useId,useRef,useState,type ReactNode} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import {X} from 'lucide-react';
import s from '../robot.module.css';
import {popPanel,springIn} from './Motion';
export type IslandItem={id:string;label:string;icon:ReactNode;content:ReactNode};
export default function IslandDock({items,label,closeLabel}:{items:IslandItem[];label:string;closeLabel?:string}){
 const [active,setActive]=useState<string|null>(null),id=useId(),buttons=useRef<Map<string,HTMLButtonElement>>(new Map()),reduce=useReducedMotion();
 const selected=items.find(item=>item.id===active);
 const close=()=>{const previous=active;setActive(null);if(previous)buttons.current.get(previous)?.focus()};
 return <div className={s.islandDock} onKeyDown={e=>{if(e.key==='Escape'&&active){e.stopPropagation();close()}}}>
  <div className={s.roundTriggers} role="group" aria-label={label}>{items.map(item=><button key={item.id} ref={el=>{if(el)buttons.current.set(item.id,el);else buttons.current.delete(item.id)}} type="button" className={s.roundTrigger} aria-expanded={active===item.id} aria-controls={`${id}-panel`} onClick={()=>setActive(active===item.id?null:item.id)}><span className={s.roundCircle} aria-hidden="true">{item.icon}</span><span className={s.roundLabel}>{item.label}</span></button>)}</div>
  <AnimatePresence initial={false} mode="wait">{selected&&<motion.div key={selected.id} {...popPanel(reduce)} className={s.islandReveal}>
   <motion.div className={s.islandPanel} role="region" aria-label={selected.label} id={`${id}-panel`} {...springIn(reduce)}><div className={s.islandPanelHeading}><h3>{selected.label}</h3><button type="button" onClick={close} aria-label={`${selected.label} · ${closeLabel??(label==='Research tools'?'Close':'닫기')}`}><X size={18} strokeWidth={1.5}/></button></div>{selected.content}</motion.div>
  </motion.div>}</AnimatePresence>
 </div>
}
