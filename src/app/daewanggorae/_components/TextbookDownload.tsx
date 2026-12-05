"use client";
import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Catalog } from '../_lib/types';
import type { PrintBook } from '../_lib/textbookPrint';
import { loadTextRenderer } from './Text';
import s from './TextbookDownload.module.css';
export default function TextbookDownload({catalog,domainId}:{catalog:Catalog;domainId:string}) {
  const [open,setOpen]=useState(false),[subject,setSubject]=useState(''),[progress,setProgress]=useState<{done:number;total:number}|null>(null),[error,setError]=useState('');
  const [book,setBook]=useState<PrintBook|null>(null),[ready,setReady]=useState(false);
  const frame=useRef<HTMLIFrameElement>(null),abort=useRef<AbortController|null>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);
  const subjects=catalog.subjects.filter(x=>x.domainId===domainId);
  const count=catalog.lessons.filter(x=>x.domainId===domainId && (!subject||x.subjectId===subject)).length;
  const prepare=async()=>{
    abort.current?.abort();
    const controller=new AbortController();abort.current=controller;
    setError('');setBook(null);setReady(false);setProgress({done:0,total:count});
    try {
      const [{prepareTextbook}]=await Promise.all([import('../_lib/textbookPrint'),loadTextRenderer()]);
      const result=await prepareTextbook(catalog,domainId,subject,window.DGText!,controller.signal,(done,total)=>setProgress({done,total}));
      if(!controller.signal.aborted)setBook(result);
    } catch(err){
      controller.abort();
      if(!(err instanceof DOMException && err.name==='AbortError'))setError(err instanceof Error?err.message:'교재를 준비하지 못했습니다. 다시 시도해 주세요.');
      setProgress(null);
    }
  };
  const loaded=async()=>{
    const doc=frame.current?.contentDocument,controller=abort.current;
    if(!doc||!book||controller?.signal.aborted)return;
    try {
      const {readyTextbook}=await import('../_lib/textbookPrint');
      await readyTextbook(doc,book);
      if(abort.current===controller&&!controller?.signal.aborted){setReady(true);setProgress(null);}
    } catch(err){setError(err instanceof Error?err.message:'자료 확인에 실패했습니다.');setProgress(null);}
  };
  const print=()=>{
    const win=frame.current?.contentWindow;if(!win||!ready||!book)return;
    const title=document.title;document.title=book.filename;
    win.addEventListener('afterprint',()=>{document.title=title;},{once:true});
    try{win.focus();win.print();}catch{document.title=title;setError('인쇄 창을 열지 못했습니다. 다시 시도해 주세요.');}
  };
  return <section className={s.wrap}>
    <button className={s.trigger} aria-expanded={open} onClick={()=>setOpen(!open)}><Download size={17} strokeWidth={1.6}/>교재 PDF</button>
    {open && <div className={s.panel}>
      <label>출력 범위<select value={subject} disabled={!!progress} onChange={ev=>setSubject(ev.target.value)}><option value="">이 교재 전체</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <span className={s.hint}>{count}개 학습 단원 · A4</span>
      <div className={s.actions}><button disabled={!!progress||!count} onClick={()=>void prepare()}>{progress?`교재 준비 ${progress.done} / ${progress.total}`:book?'다시 구성':'미리 보기'}</button>{ready&&<button onClick={print}>PDF 저장</button>}{progress&&<button onClick={()=>{abort.current?.abort();setProgress(null);setBook(null);}}><X size={16}/>취소</button>}</div>
      {progress&&<progress aria-label="교재 준비 진행률" max={progress.total} value={progress.done}/>}
      {error&&<p role="alert">{error}</p>}
    </div>}
    {open && book && <div className={s.preview} aria-busy={!ready}><iframe ref={frame} title="교재 인쇄 미리보기" srcDoc={book.html} onLoad={()=>void loaded()} style={{opacity:ready?1:0}} /></div>}
  </section>;
}
