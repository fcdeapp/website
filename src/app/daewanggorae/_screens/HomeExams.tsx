"use client";
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { loadPracticeCatalog, createPracticePaper, practicePapers, validPracticePaper, type PracticePaper } from '../_lib/exam/presets';
import { useLoad } from '../_lib/hooks';
import { resolvePaperSettings, type PaperKind, type PaperSettings } from '../_lib/exam/paper';
import { State } from '../_components/UI';
import s from './HomeExams.module.css';
const Preview=dynamic(()=>import('./ExamPaperPreview'),{loading:()=> <div className={s.skeleton} aria-label="시험지 준비 중" />});
const STORAGE='com.fcde.daewanggorae.web.v1:home-papers';
export default function HomeExams(){
  const catalog=useLoad(loadPracticeCatalog,'home-exam-catalog');
  const [selected,setSelected]=useState<PracticePaper | null>(null);
  const [kind,setKind]=useState<PaperKind>('questions');
  const [papers,setPapers]=useState<Partial<Record<PracticePaper,string[]>>>({});
  const [settings,setSettings]=useState<PaperSettings>(practicePapers.medicine.settings);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const initialized=useRef(false);
  useEffect(()=>{
    if(!catalog.data||initialized.current)return;
    try{
      let saved: Partial<Record<PracticePaper,unknown>>={};
      try{saved=JSON.parse(sessionStorage.getItem(STORAGE)||'{}') || {};}catch{}
      const next: Partial<Record<PracticePaper,string[]>>={};
      for(const paper of ['medicine','mdeet'] as const)next[paper]=validPracticePaper(catalog.data,paper,saved[paper]) ? saved[paper] : createPracticePaper(catalog.data,paper);
      setPapers(next);initialized.current=true;
    }catch(e){setError(e instanceof Error?e.message:'시험지를 준비하지 못했습니다.');}
  },[catalog.data]);
  useEffect(()=>{if(initialized.current)try{sessionStorage.setItem(STORAGE,JSON.stringify(papers));}catch{}},[papers]);
  const reduceMotion=useReducedMotion();
  const active=selected || 'medicine';
  const choose=(paper: PracticePaper)=>{setSelected(previous=>previous===paper?null:paper);setKind('questions');setSettings(practicePapers[paper].settings);setError('');};
  const regenerate=()=>{
    if(!catalog.data || !selected)return;
    try{const ids=createPracticePaper(catalog.data,selected);setPapers(v=>({...v,[selected]:ids}));setKind('questions');setRevision(v=>v+1);setError('');}catch(e){setError(e instanceof Error?e.message:'문항을 다시 구성하지 못했습니다.');}
  };
  const ids=papers[active] || [];
  const config=practicePapers[active];
  const customize='/daewanggorae/exam?track='+active+(active==='mdeet'?'&science=2':'&purpose=kmle&medicalSection=specific')+(ids.length?'&ids='+ids.map(encodeURIComponent).join(','):'');
  return <section className={s.home}>
    <header className={s.intro}><h1>모의고사</h1><p>의학각론과 MDEET 자연과학Ⅱ.<br/>문제지와 해설지를 펼쳐 보고 PDF로 저장하세요.</p></header>
    <div className={s.editions} role="group" aria-label="모의고사 선택">
      {(['medicine','mdeet'] as const).map(paper=><button type="button" className={s.edition} key={paper} aria-expanded={selected===paper} aria-controls="home-exam-reader" onClick={()=>choose(paper)}>
        <span className={s.bookTop}>{paper==='medicine'?'의학각론':'MDEET'}</span>
        <strong>{paper==='medicine'?'쿼터모의고사':'자연과학Ⅱ'}</strong>
        <span className={s.bookBottom}><span>{practicePapers[paper].count}문항</span><small>{paper==='mdeet'?'120점 · 문제지 · 해설지':'문제지 · 해설지'}</small></span>
        <span className={s.pageStack} aria-hidden="true">
          <span className={`${s.sheet} ${s.backSheet}`}><Image src={`/daewanggorae/exam-previews/${paper}-2.png`} width={540} height={764} alt="" draggable={false} unoptimized /></span>
          <span className={`${s.sheet} ${s.frontSheet}`}><Image src={`/daewanggorae/exam-previews/${paper}-1.png`} width={540} height={764} alt="" draggable={false} unoptimized /></span>
        </span>
      </button>)}
    </div>
    <AnimatePresence initial={false} mode="wait">
    {selected && <motion.div key={selected} initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}
      transition={{duration:reduceMotion?0:0.48,ease:[0.22,0.68,0,1]}} style={{overflow:'hidden'}}>
    <section id="home-exam-reader" className={s.reader} aria-label={config.title}>
      <header className={s.readerHead}><div><h2>{config.title}</h2><p>{config.detail}</p></div>
        <details className={s.tools}><summary aria-label="시험지 도구"><SlidersHorizontal size={20}/></summary><div><button type="button" onClick={regenerate}><RotateCcw size={15}/>새 문항으로 구성</button><Link href={customize}>직접 구성하기 <ArrowUpRight size={15}/></Link></div></details>
      </header>
      <div className={s.tabs} role="group" aria-label="문서 선택">{([{id:'questions',label:'문제지'},{id:'solutions',label:'해설지'}] as const).map(tab=><button key={tab.id} type="button" aria-pressed={kind===tab.id} onClick={()=>setKind(tab.id)}>{tab.label}</button>)}</div>
      {error ? <p className={s.error} role="alert">{error}<button type="button" onClick={regenerate}>다시 구성</button></p> : catalog.error ? <State error={catalog.error} retry={catalog.retry}/> : !ids.length ? <div className={s.skeleton} role="status" aria-label="시험지 준비 중"/> : <div className={s.document} key={`${selected}:${kind}:${revision}`}><Preview ids={ids} settings={resolvePaperSettings({...settings,kind})} kind={kind} onSettings={setSettings} showForecast={false}/></div>}
    </section>
    </motion.div>}
    </AnimatePresence>
    <p className={s.endnote}>의학 시험지는 자체 제작한 국시형 학습문항으로 구성됩니다.</p>
  </section>;
}
