"use client";
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPracticePaper, loadPracticeCatalog, practicePapers, validPracticePaper, type PracticePaper } from '../_lib/exam/presets';
import { resolvePaperSettings, type PaperKind } from '../_lib/exam/paper';
import { useLoad } from '../_lib/hooks';
import PaperPreview from '../_screens/ExamPaperPreview';
import { State } from '../_components/UI';
import x from '../_screens/HomeExams.module.css';
export default function Practice(){
  const params=useSearchParams();
  const paper: PracticePaper=params.get('paper')==='mdeet'?'mdeet':'medicine';
  const r=useLoad(loadPracticeCatalog,'practice-catalog');
  const [ids,setIds]=useState<string[]>([]),[kind,setKind]=useState<PaperKind>('questions');
  const [settings,setSettings]=useState(practicePapers[paper].settings);
  const [error,setError]=useState(''),[revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!r.data)return;
    try{
      const key='com.fcde.daewanggorae.web.v1:app-paper:'+paper;
      let saved:unknown;
      try{saved=JSON.parse(sessionStorage.getItem(key)||'null');}catch{}
      const next=revision===0 && validPracticePaper(r.data,paper,saved)?saved:createPracticePaper(r.data,paper);
      setIds(next);setKind('questions');setSettings(practicePapers[paper].settings);setError('');
      try{sessionStorage.setItem(key,JSON.stringify(next));}catch{}
    }catch(e){setError(e instanceof Error?e.message:'시험지를 준비하지 못했습니다.');}
  },[paper,r.data,revision]);
  return <div className={x.home} style={{padding:'16px 0 32px'}}>
    <div className={x.readerHead}><div><h2>{practicePapers[paper].title}</h2><p>{practicePapers[paper].detail}</p></div><button type="button" onClick={()=>setRevision(v=>v+1)} style={{border:0,borderRadius:24,padding:'10px 14px',background:'var(--bg)',color:'var(--muted)',font:'inherit',fontSize:12}}>새 문항</button></div>
    <div className={x.tabs} role="group" aria-label="문서 선택">{([{id:'questions',label:'문제지'},{id:'solutions',label:'해설지'}] as const).map(tab=><button type="button" key={tab.id} aria-pressed={kind===tab.id} onClick={()=>setKind(tab.id)}>{tab.label}</button>)}</div>
    {error||r.error?<State error={error||r.error} retry={r.retry}/>:!ids.length?<div className={x.skeleton} role="status" aria-label="시험지 준비 중"/>:<PaperPreview key={`${paper}:${kind}:${revision}`} ids={ids} kind={kind} settings={resolvePaperSettings({...settings,kind})} onSettings={setSettings} showForecast={false} nativeExport/>}
  </div>;
}
