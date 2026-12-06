"use client";
import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Catalog } from '../_lib/types';
import type { PrintBook } from '../_lib/textbookPrint';
import { loadTextRenderer } from './Text';
import s from './TextbookDownload.module.css';
export default function TextbookDownload({catalog,domainId,initialOpen=false}:{catalog:Catalog;domainId:string;initialOpen?:boolean}) {
  const [open,setOpen]=useState(initialOpen),[subject,setSubject]=useState(''),[progress,setProgress]=useState<{done:number;total:number}|null>(null),[error,setError]=useState('');
  const [book,setBook]=useState<PrintBook|null>(null),[ready,setReady]=useState(false),[saving,setSaving]=useState(false);
  const [previewScale,setPreviewScale]=useState(1);
  const preview=useRef<HTMLDivElement>(null);
  const frame=useRef<HTMLIFrameElement>(null),abort=useRef<AbortController|null>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);
  useEffect(()=>{
    const element=preview.current;if(!element)return;
    // A4 layout stays fixed; only its display scale follows the available space.
    const resize=()=>setPreviewScale(Math.min(1,element.clientWidth/(210*96/25.4)));
    resize();const observer=new ResizeObserver(resize);observer.observe(element);
    return()=>observer.disconnect();
  },[open,book]);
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
  const print=async()=>{
    const bridge=(window as unknown as {ReactNativeWebView?:{postMessage:(value:string)=>void}}).ReactNativeWebView;
    if(bridge&&ready&&book&&frame.current?.contentDocument){
      if(saving)return;
      setSaving(true);setError('');
      try {
        const doc=frame.current.contentDocument,root=doc.documentElement.cloneNode(true) as HTMLElement;
        root.querySelector('nav')?.remove();
        const css=Array.from(doc.styleSheets).map(sheet=>Array.from(sheet.cssRules).map(rule=>rule.cssText).join('\n')).join('\n');
        root.querySelectorAll('link[rel="stylesheet"],style').forEach(node=>node.remove());
        const style=doc.createElement('style');style.textContent=css;root.querySelector('head')!.append(style);
        for(const img of Array.from(root.querySelectorAll('img'))){
          if(img.src.startsWith('data:'))continue;
          const response=await fetch(new URL(img.getAttribute('src')!,doc.baseURI));
          if(!response.ok)throw new Error('교재 이미지를 준비하지 못했습니다. 다시 시도해 주세요.');
          const blob=await response.blob();
          img.src=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);});
        }
        const html='<!doctype html>'+root.outerHTML;
        if(html.length>31*1024*1024)throw new Error('교재가 큽니다. 과목별로 나누어 저장해 주세요.');
        bridge.postMessage(JSON.stringify({type:'daewanggorae:textbook-pdf',filename:book.filename,html}));
      }catch(err){setError(err instanceof Error?err.message:'PDF를 준비하지 못했습니다.');}
      finally{setSaving(false);}
      return;
    }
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
      <div className={s.actions}><button disabled={!!progress||!count} onClick={()=>void prepare()}>{progress?`교재 준비 ${progress.done} / ${progress.total}`:book?'다시 구성':'미리 보기'}</button>{ready&&<button disabled={saving} onClick={()=>void print()}>{saving?"PDF 준비 중":"PDF 저장"}</button>}{progress&&<button onClick={()=>{abort.current?.abort();setProgress(null);setBook(null);}}><X size={16}/>취소</button>}</div>
      {progress&&<progress aria-label="교재 준비 진행률" max={progress.total} value={progress.done}/>}
      {error&&<p role="alert">{error}</p>}
    </div>}
    {open && book && <div ref={preview} className={s.preview} aria-busy={!ready}><iframe ref={frame} title="교재 인쇄 미리보기" srcDoc={book.html} onLoad={()=>void loaded()} style={{opacity:ready?1:0,width:'210mm',height:`${100/previewScale}%`,transform:`scale(${previewScale})`}} /></div>}
  </section>;
}
