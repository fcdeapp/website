"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, SlidersHorizontal, X } from 'lucide-react';
import type { Catalog } from '../_lib/types';
import type { PrintBook } from '../_lib/textbookPrint';
import { loadTextRenderer } from './Text';
import s from './TextbookDownload.module.css';
import { lockPaperViewport, showPaperPages } from '../_lib/paperPreview';
export default function TextbookDownload({catalog,domainId,initialOpen=false,embedded=false}:{catalog:Catalog;domainId:string;initialOpen?:boolean;embedded?:boolean}) {
  const [open,setOpen]=useState(initialOpen),[subject,setSubject]=useState(''),[progress,setProgress]=useState<{done:number;total:number}|null>(null),[error,setError]=useState('');
  const [book,setBook]=useState<PrintBook|null>(null),[ready,setReady]=useState(false),[saving,setSaving]=useState(false);
  const [previewScale,setPreviewScale]=useState(1);
  const pages=useRef<HTMLDivElement>(null);
  const [toolsOpen,setToolsOpen]=useState(false);
  const preview=useRef<HTMLDivElement>(null);
  const frame=useRef<HTMLIFrameElement>(null),abort=useRef<AbortController|null>(null);
  // Cache key of the book on screen, kept until it is paginated and can be stored.
  const cacheKey=useRef('');
  useEffect(()=>{
    const doc=frame.current?.contentDocument;
    if(embedded&&ready&&pages.current&&doc)showPaperPages(pages.current,doc,previewScale);
  },[embedded,ready,previewScale,book]);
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
  const prepare=useCallback(async(rebuild=false)=>{
    abort.current?.abort();
    const controller=new AbortController();abort.current=controller;
    setError('');setBook(null);setReady(false);setProgress({done:0,total:count});cacheKey.current='';
    try {
      const [{prepareTextbook},{getReaderDocument},{paperQuestion,PAPER_CSS},{correctOptionIndex},{getManifest},{textbookPrintCSS},{paginateTextbook},cache]=await Promise.all([import('../_lib/textbookPrint'),import('../_lib/reader'),import('../_lib/exam/paper'),import('../_lib/exam/answers'),import('../_lib/content'),import('../_lib/textbookPrintStyle'),import('../_lib/textbookPagination'),import('../_lib/textbookCache'),loadTextRenderer()]);
      // The same book of the same release, made by the same layout code, opens from this browser.
      const key=cache.bookKey((await getManifest()).fingerprint,domainId,subject,cache.layoutFingerprint(textbookPrintCSS,PAPER_CSS,String(paginateTextbook),String(prepareTextbook),'white-covers-v2'));
      if(!rebuild){
        const saved=await cache.readBook(key);
        if(controller.signal.aborted)return;
        if(saved){setBook({html:saved.html,filename:saved.filename,lessons:saved.lessons,blocks:saved.blocks,complete:true,cached:true});return;}
      }
      cacheKey.current=key;
      // The grading server allows 90 requests a minute; keep answer lookups under it and wait out
      // a refusal instead of printing a book without its answer key.
      let slot=Promise.resolve(),down=false;
      const paced=(id:string)=>{if(down)return Promise.reject(new Error('채점 서버에 연결하지 못했습니다.'));const turn=slot.then(()=>new Promise<void>(r=>setTimeout(r,750)));slot=turn;return turn.then(async()=>{for(let attempt=0;;attempt++){try{return await correctOptionIndex(id);}catch(err){if(attempt>=3||controller.signal.aborted){down=true;throw err;}await new Promise(r=>setTimeout(r,20000));}}});};
      const result=await prepareTextbook(catalog,domainId,subject,window.DGText!,controller.signal,(done,total)=>{if(abort.current===controller&&!controller.signal.aborted)setProgress({done,total});},{
        reader:id=>getReaderDocument(id),
        renderReader:(markdown,blockId,data)=>window.DGText!.reader(markdown,blockId,data as Parameters<NonNullable<typeof window.DGText>['reader']>[2],true),
        question:async id=>(await paperQuestion(id)).html,
        answer:paced,
        questionCSS:PAPER_CSS,
      });
      if(!controller.signal.aborted)setBook(result);
    } catch(err){
      if(abort.current!==controller||controller.signal.aborted)return;
      controller.abort();
      if(!(err instanceof DOMException && err.name==='AbortError'))setError(err instanceof Error?err.message:'교재를 준비하지 못했습니다. 다시 시도해 주세요.');
      setProgress(null);
    }
  },[catalog,domainId,subject,count]);
  useEffect(()=>{if(embedded){void prepare();return()=>abort.current?.abort();}},[embedded,prepare]);
  const loaded=async()=>{
    const doc=frame.current?.contentDocument,controller=abort.current;
    if(!doc||!book||!controller||controller.signal.aborted||doc.title!==book.filename||!doc.querySelector("main"))return;
    try {
      lockPaperViewport(doc);
      if(book.cached&&doc.querySelector('.book-sheet')){
        // Already laid out: only wait for its fonts and pictures.
        await Promise.all([doc.fonts.ready,...Array.from(doc.images).map(img=>img.decode().catch(()=>{}))]);
      } else {
        const {readyTextbook}=await import('../_lib/textbookPrint');
        await readyTextbook(doc,book);
        const {paginateTextbook}=await import('../_lib/textbookPagination');
        paginateTextbook(doc);
        const key=cacheKey.current;
        if(key&&book.complete!==false&&!controller.signal.aborted){
          const {saveBook}=await import('../_lib/textbookCache');
          void saveBook({key,html:'<!doctype html>'+doc.documentElement.outerHTML,filename:book.filename,lessons:book.lessons,blocks:book.blocks});
        }
      }
      if(abort.current===controller&&!controller.signal.aborted&&frame.current?.contentDocument===doc){setReady(true);setProgress(null);}
    } catch(err){if(abort.current!==controller||controller.signal.aborted||frame.current?.contentDocument!==doc)return;setError(err instanceof Error?err.message:'자료 확인에 실패했습니다.');setProgress(null);}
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
  return <section className={`${s.wrap} ${embedded?s.embedded:''}`} data-app-pdf-v2="true">
    {embedded&&<div className={s.toolbar}><button className={s.island} aria-label="교재 PDF 도구" aria-expanded={toolsOpen} aria-controls="textbook-pdf-tools" onClick={()=>setToolsOpen(!toolsOpen)}>{toolsOpen?<X size={20} strokeWidth={1.5}/>:<SlidersHorizontal size={20} strokeWidth={1.5}/>}</button></div>}
    {!embedded&&<button className={s.trigger} aria-expanded={open} onClick={()=>setOpen(!open)}><Download size={17} strokeWidth={1.6}/>교재 PDF</button>}
    {open && <div id={embedded?"textbook-pdf-tools":undefined} className={`${s.tools} ${!embedded||toolsOpen?s.toolsOpen:''}`} inert={embedded&&!toolsOpen}><div><div className={s.panel}>
      <label>출력 범위<select value={subject} disabled={!!progress} onChange={ev=>setSubject(ev.target.value)}><option value="">이 교재 전체</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <span className={s.hint}>{count}개 학습 단원 · A4</span>
      <div className={s.actions}><button disabled={!!progress||!count} onClick={()=>void prepare(!!book)}>{progress?`교재 준비 ${progress.done} / ${progress.total}`:book?'다시 구성':'미리 보기'}</button>{ready&&<button disabled={saving} onClick={()=>void print()}>{saving?"PDF 준비 중":"PDF 저장"}</button>}{progress&&<button onClick={()=>{abort.current?.abort();setProgress(null);setBook(null);}}><X size={16}/>취소</button>}</div>
      {!embedded&&progress&&<progress aria-label="교재 준비 진행률" max={progress.total} value={progress.done}/>}
    </div></div></div>}
    {error&&<div className={s.error} role="alert">{error}<button onClick={()=>void prepare()}>다시 시도</button></div>}
    {embedded&&progress&&<div className={s.loading} role="status"><span>교재를 펼치고 있습니다</span><progress aria-label="교재 준비 진행률" max={progress.total||1} value={progress.done}/></div>}
    {open && book && <div ref={preview} className={s.preview} aria-busy={!ready}><div ref={pages} hidden={!embedded} aria-label="교재 페이지"/><iframe ref={frame} aria-hidden={embedded} tabIndex={embedded?-1:undefined} title="교재 인쇄 미리보기" srcDoc={book.html} onLoad={()=>void loaded()} style={{opacity:embedded?0:ready?1:0,width:'210mm',...(embedded?{position:'fixed',left:0,top:0,marginLeft:0,height:1123,transform:'none',pointerEvents:'none',zIndex:-1}:{height:`${100/previewScale}%`,transform:`scale(${previewScale})`})}} /></div>}
  </section>;
}
