"use client";
import {useEffect,useState,type ReactNode} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import {FolderOpen,Plus} from 'lucide-react';
import s from '../robot.module.css';
export default function IslandArchive({id,title,children,targets=[]}:{id:string;title:string;children:ReactNode;targets?:string[]}){
 const [open,setOpen]=useState(false),reduce=useReducedMotion();
 useEffect(()=>{const reveal=()=>{const target=location.hash.slice(1);if(target===id||targets.includes(target)){setOpen(true);requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById(target)?.scrollIntoView({behavior:'smooth',block:'start'})))}};window.addEventListener('hashchange',reveal);window.addEventListener('robot-reveal',reveal);reveal();return()=>{window.removeEventListener('hashchange',reveal);window.removeEventListener('robot-reveal',reveal)}},[id,targets]);
 return <div id={id} className={s.archiveIsland}><button type="button" className={s.archiveTrigger} onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-controls={`${id}-body`}><FolderOpen size={20} strokeWidth={1.4}/><span>{title}</span><Plus size={17} strokeWidth={1.4} style={{transform:open?'rotate(45deg)':'none'}}/></button><AnimatePresence initial={false}>{open&&<motion.div id={`${id}-body`} initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:reduce?0:.36,ease:[.22,1,.36,1]}} className={s.archiveReveal}><div>{children}</div></motion.div>}</AnimatePresence></div>
}
