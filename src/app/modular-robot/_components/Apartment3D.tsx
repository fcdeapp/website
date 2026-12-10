"use client";
import {createElement,useEffect,useRef,useState} from "react";
import s from "../robot.module.css";
export default function Apartment3D({site,furniture,time,zoom,en}:{site:string;furniture:string;time:number;zoom:number;en:boolean}) {
 const host=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{const el=host.current;const ok=()=>setReady(true),bad=()=>setFailed(true);el?.addEventListener('replay-ready',ok);el?.addEventListener('replay-error',bad);let script=document.querySelector<HTMLScriptElement>('script[data-apartment-viewer]');if(!script){script=document.createElement('script');script.type='module';script.src='/modular-robot/apartment-viewer.js';script.dataset.apartmentViewer='true';document.body.appendChild(script)}script.addEventListener('error',bad);return()=>{el?.removeEventListener('replay-ready',ok);el?.removeEventListener('replay-error',bad);script?.removeEventListener('error',bad)}},[]);
 return <div ref={host} className={s.replay3dHost}>{!failed&&createElement('apartment-viewer',{'data-src':`/modular-robot/apartments/3d/${site}-${furniture}.json`,'data-time':String(time),'data-zoom':String(zoom),class:s.replay3d,'aria-label':en?'Recorded 3D simulation':'기록된 3D 시뮬레이션'})}{!ready&&!failed&&<p role="status" className={s.replay3dMessage}>{en?'Loading 3D replay…':'3D 기록을 불러오고 있습니다.'}</p>}{failed&&<p role="alert" className={s.replay3dMessage}>{en?'3D is unavailable. Switch to plan view to continue.':'3D 화면을 표시하지 못했습니다. 평면 보기로 전환해 기록을 확인해 주세요.'}</p>}</div>
}
