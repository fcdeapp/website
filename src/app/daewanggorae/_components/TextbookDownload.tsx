"use client";
import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Catalog } from '../_lib/types';
import { loadTextRenderer } from './Text';
import s from './TextbookDownload.module.css';
export default function TextbookDownload({catalog,domainId}:{catalog:Catalog;domainId:string}) {
  const [open,setOpen]=useState(false),[subject,setSubject]=useState(''),[progress,setProgress]=useState<{done:number;total:number}|null>(null),[error,setError]=useState('');
  const abort=useRef<AbortController|null>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);
  const subjects=catalog.subjects.filter(x=>x.domainId===domainId);
  const count=catalog.lessons.filter(x=>x.domainId===domainId && (!subject||x.subjectId===subject)).length;
  const prepare=async()=>{
    // Open within the tap event so popup protection does not discard the finished book.
    const tab=window.open('about:blank','_blank');
    if(!tab){setError('PDF 창을 열 수 없습니다. 이 사이트의 팝업을 허용한 뒤 다시 시도해 주세요.');return;}
    tab.opener=null;
    tab.document.title='교재 준비 중';
    tab.document.body.textContent='교재를 준비하고 있습니다. 잠시 기다려 주세요.';
    const controller=new AbortController();abort.current=controller;
    setError('');setProgress({done:0,total:count});
    try {
      const [{prepareTextbook,readyTextbook}]=await Promise.all([import('../_lib/textbookPrint'),loadTextRenderer()]);
      const book=await prepareTextbook(catalog,domainId,subject,window.DGText!,controller.signal,(done,total)=>{
        setProgress({done,total});
        if(!tab.closed)tab.document.body.textContent=`교재를 준비하고 있습니다. ${done} / ${total}`;
      });
      if(controller.signal.aborted||tab.closed)throw new DOMException('취소했습니다.','AbortError');
      tab.document.open();tab.document.write(book.html);tab.document.close();
      const deadline=Date.now()+45000;
      while(!tab.document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]')?.sheet){
        if(tab.closed||controller.signal.aborted)throw new DOMException('취소했습니다.','AbortError');
        if(Date.now()>deadline)throw new Error('인쇄 서식을 불러오지 못했습니다. 다시 시도해 주세요.');
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      await readyTextbook(tab.document,book);
      if(controller.signal.aborted)throw new DOMException('취소했습니다.','AbortError');
      const button=tab.document.getElementById('save') as HTMLButtonElement;
      button.disabled=false;button.textContent='인쇄 / PDF 저장';
      button.onclick=()=>{tab.focus();tab.print();};
    } catch(err){
      controller.abort();
      if(!tab.closed)tab.close();
      if(!(err instanceof DOMException && err.name==='AbortError'))setError(err instanceof Error?err.message:'교재를 준비하지 못했습니다. 다시 시도해 주세요.');
    } finally {if(abort.current===controller){abort.current=null;setProgress(null);}}
  };
  return <section className={s.wrap}>
    <button className={s.trigger} aria-expanded={open} onClick={()=>setOpen(!open)}><Download size={17} strokeWidth={1.6}/>교재 PDF</button>
    {open && <div className={s.panel}>
      <div><strong>종이로 읽는 교과서</strong><p>표지와 목차, 본문과 도표를 함께 담습니다.</p></div>
      <label>출력 범위<select value={subject} disabled={!!progress} onChange={ev=>setSubject(ev.target.value)}><option value="">이 교재 전체</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <span className={s.hint}>{count}개 학습 단원 · A4 · PDF 저장 창에서 ‘PDF로 저장’을 선택하세요.</span>
      <div className={s.actions}><button disabled={!!progress||!count} onClick={()=>void prepare()}>{progress?`본문 준비 ${progress.done} / ${progress.total}`:'PDF 준비하기'}</button>{progress&&<button aria-label="준비 취소" onClick={()=>abort.current?.abort()}><X size={16}/>취소</button>}</div>
      {progress&&<progress aria-label="교재 준비 진행률" max={progress.total} value={progress.done}/>}
      {error&&<p role="alert">{error}</p>}
    </div>}
  </section>;
}
