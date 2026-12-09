"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, SlidersHorizontal, X } from 'lucide-react';
import type { Catalog } from '../_lib/content';
import type { PrintBook } from '../_lib/textbookPrint';
import s from './TextbookDownload.module.css';
import { lockPaperViewport } from '../_lib/paperPreview';
import type { BookState, BookView, PaperBook } from '../_lib/paperBook';
// Room under a turned book for the page counter.
const PAGER=64;
const VIEW_KEY='com.fcde.silmo.web.v1:textbook-view';
const savedView=():BookView=>{try{const v=JSON.parse(localStorage.getItem(VIEW_KEY)||'{}');return{spread:v.spread===true,flip:v.flip===true};}catch{return{spread:false,flip:false};}};
/** 교재 PDF, as on 대왕고래: choose the range, lay the book out in a frame, then save it through print. */
export default function TextbookDownload({catalog,domainId,initialOpen=false,embedded=false}:{catalog:Catalog;domainId:string;initialOpen?:boolean;embedded?:boolean}) {
  const [open,setOpen]=useState(initialOpen),[subject,setSubject]=useState(''),[progress,setProgress]=useState<{done:number;total:number}|null>(null),[error,setError]=useState('');
  const [book,setBook]=useState<PrintBook|null>(null),[ready,setReady]=useState(false),[saving,setSaving]=useState(false);
  // How the book is read on screen: one page or facing pages, scrolled or turned.
  const [view,setView]=useState<BookView>({spread:false,flip:false}),[place,setPlace]=useState<BookState|null>(null);
  const viewer=useRef<PaperBook|null>(null);
  useEffect(()=>{setView(savedView());},[]);
  const pages=useRef<HTMLDivElement>(null);
  const [toolsOpen,setToolsOpen]=useState(false);
  const preview=useRef<HTMLDivElement>(null);
  const frame=useRef<HTMLIFrameElement>(null),abort=useRef<AbortController|null>(null);
  // Cache key of the book on screen, kept until it is paginated and can be stored.
  const cacheKey=useRef('');
  useEffect(()=>{
    const doc=frame.current?.contentDocument,host=pages.current;
    if(!ready||!host||!doc)return;
    let alive=true;
    void import('../_lib/paperBook').then(({PaperBook})=>{
      if(!alive)return;
      const book=new PaperBook(host,doc,savedView(),setPlace);viewer.current=book;
      const box=preview.current;if(box)book.setSize(box.clientWidth-(embedded?0:24),box.clientHeight-(embedded?0:24)-(savedView().flip?PAGER:0));
    });
    return()=>{alive=false;viewer.current?.destroy();viewer.current=null;setPlace(null);};
  },[ready,book,embedded]);
  useEffect(()=>{viewer.current?.setView(view);},[view]);
  const choose=(next:Partial<BookView>)=>setView(old=>{const v={...old,...next};try{localStorage.setItem(VIEW_KEY,JSON.stringify(v));}catch{}return v;});
  useEffect(()=>()=>abort.current?.abort(),[]);
  useEffect(()=>{
    const element=preview.current;if(!element)return;
    // A4 layout stays fixed; only its display scale follows the available space.
    const resize=()=>viewer.current?.setSize(element.clientWidth-(embedded?0:24),element.clientHeight-(embedded?0:24)-(view.flip?PAGER:0));
    resize();const observer=new ResizeObserver(resize);observer.observe(element);
    return()=>observer.disconnect();
  },[open,book,embedded,view.flip,ready]);
  // A course's 대단원 stand where 대왕고래 has its subjects; its 단원 are the lessons.
  const chapters=(catalog.courses.find(c=>c.id===domainId)?.chapters||[]).map(id=>catalog.chapters.find(c=>c.id===id)!).filter(Boolean);
  const subjects=[...new Set(chapters.map(c=>c.unit))].map(unit=>({id:unit,title:unit}));
  const count=chapters.filter(c=>!subject||c.unit===subject).length;
  const prepare=useCallback(async(rebuild=false)=>{
    abort.current?.abort();
    const controller=new AbortController();abort.current=controller;
    setError('');setBook(null);setReady(false);setProgress({done:0,total:count});cacheKey.current='';
    try {
      const [{prepareTextbook},{PAPER_CSS},{getManifest},{textbookPrintCSS},{paginateTextbook},cache,studyCopy]=await Promise.all([import('../_lib/textbookPrint'),import('../_lib/paper'),import('../_lib/content'),import('../_lib/textbookPrintStyle'),import('../_lib/textbookPagination'),import('../_lib/textbookCache'),import('../_lib/studyCopy')]);
      // The same book of the same release, made by the same layout code, opens from this browser.
      const key=cache.bookKey((await getManifest()).fingerprint,domainId,subject,cache.layoutFingerprint(textbookPrintCSS,PAPER_CSS,String(paginateTextbook),String(prepareTextbook)+String(studyCopy.studyCopyMask)+String(studyCopy.scrubStudyNotes)+studyCopy.studyCopyRules));
      if(!rebuild){
        const saved=await cache.readBook(key);
        if(controller.signal.aborted)return;
        if(saved){setBook({html:saved.html,filename:saved.filename,lessons:saved.lessons,blocks:saved.blocks,complete:true,cached:true});return;}
      }
      cacheKey.current=key;
      // Answers ship with 실모's content, so the key comes from the release itself.
      const result=await prepareTextbook(catalog,domainId,subject,controller.signal,(done,total)=>{if(abort.current===controller&&!controller.signal.aborted)setProgress({done,total});},PAPER_CSS);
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
        // Each picture is fetched once: a lesson's picture repeats at the foot of all its pages.
        const inlined=new Map<string,Promise<string>>();
        const dataURL=(src:string)=>{let p=inlined.get(src);if(!p){p=(async()=>{const response=await fetch(new URL(src,doc.baseURI));if(!response.ok)throw new Error('교재 이미지를 준비하지 못했습니다. 다시 시도해 주세요.');const blob=await response.blob();return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);});})();inlined.set(src,p);}return p;};
        for(const img of Array.from(root.querySelectorAll('img'))){
          if(img.src.startsWith('data:'))continue;
          img.src=await dataURL(img.getAttribute('src')!);
        }
        const html='<!doctype html>'+root.outerHTML;
        if(html.length>31*1024*1024)throw new Error('교재가 큽니다. 과목별로 나누어 저장해 주세요.');
        bridge.postMessage(JSON.stringify({type:'silmo:textbook-pdf',filename:book.filename,html}));
      }catch(err){setError(err instanceof Error?err.message:'PDF를 준비하지 못했습니다.');}
      finally{setSaving(false);}
      return;
    }
    const win=frame.current?.contentWindow;if(!win||!ready||!book)return;
    // iPhone and iPad print the whole tab rather than a frame, so the book gets a tab of its own.
    if(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
      const tab=window.open('','_blank');
      if(tab&&frame.current?.contentDocument){const root=frame.current.contentDocument.documentElement.cloneNode(true) as HTMLElement;root.querySelector('nav')?.remove();tab.document.open();tab.document.write('<!doctype html>'+root.outerHTML);tab.document.close();void tab.document.fonts.ready.then(()=>tab.print());return;}
    }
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
      <div className={s.views}>
        <div role="group" aria-label="쪽 보기"><button type="button" aria-pressed={!view.spread} onClick={()=>choose({spread:false})}>한 쪽</button><button type="button" aria-pressed={view.spread} onClick={()=>choose({spread:true})}>두 쪽 펼침</button></div>
        <div role="group" aria-label="넘기는 방식"><button type="button" aria-pressed={!view.flip} onClick={()=>choose({flip:false})}>스크롤</button><button type="button" aria-pressed={view.flip} onClick={()=>choose({flip:true})}>책장 넘기기</button></div>
      </div>
      <div className={s.actions}><button disabled={!!progress||!count} onClick={()=>void prepare(!!book)}>{progress?`교재 준비 ${progress.done} / ${progress.total}`:book?'다시 구성':'미리 보기'}</button>{ready&&<button disabled={saving} onClick={()=>void print()}>{saving?"PDF 준비 중":"PDF 저장"}</button>}{progress&&<button onClick={()=>{abort.current?.abort();setProgress(null);setBook(null);}}><X size={16}/>취소</button>}</div>
      {!embedded&&progress&&<progress aria-label="교재 준비 진행률" max={progress.total} value={progress.done}/>}
    </div></div></div>}
    {error&&<div className={s.error} role="alert">{error}<button onClick={()=>void prepare()}>다시 시도</button></div>}
    {embedded&&progress&&<div className={s.loading} role="status"><span>교재를 펼치고 있습니다</span><progress aria-label="교재 준비 진행률" max={progress.total||1} value={progress.done}/></div>}
    {open && book && <div ref={preview} className={`${s.preview} ${view.flip?s.flipView:s.scrollView}`} aria-busy={!ready}>
      <div ref={pages} hidden={!ready} className={s.pages} aria-label="교재 페이지"/>
      {/* The measured book prints from this frame; the reader sees copies of its sheets above. */}
      <iframe ref={frame} aria-hidden="true" tabIndex={-1} title="교재 인쇄 미리보기" srcDoc={book.html} onLoad={()=>void loaded()} style={{opacity:0,width:'210mm',position:'fixed',left:0,top:0,marginLeft:0,height:1123,transform:'none',pointerEvents:'none',zIndex:-1}} />
      {view.flip&&place&&<div className={s.pager}><button type="button" aria-label="앞 쪽" disabled={!place.canPrev} onClick={()=>viewer.current?.prev()}><ChevronLeft size={20} strokeWidth={1.6}/></button><PageJump place={place} go={page=>viewer.current?.goTo(page)}/><button type="button" aria-label="다음 쪽" disabled={!place.canNext} onClick={()=>viewer.current?.next()}><ChevronRight size={20} strokeWidth={1.6}/></button></div>}
    </div>}
  </section>;
}

/** The page counter of a turned book; type a page number into it to open that page. */
function PageJump({place,go}:{place:BookState;go:(index:number)=>void}){
  const shown=place.first===place.last?String(place.first):`${place.first}–${place.last}`;
  const [draft,setDraft]=useState<string|null>(null);
  // While typing, the field starts empty and shows the open page faintly.
  const value=draft??shown,width=Math.max(2,value.length,draft===null?0:shown.length);
  return <form className={s.jump} onSubmit={event=>{event.preventDefault();const page=parseInt(draft||'',10);if(page>=1)go(Math.min(page,place.total)-1);setDraft(null);(event.currentTarget.elements[0] as HTMLInputElement|undefined)?.blur();}}>
    <input aria-label={`쪽 번호, 1–${place.total}`} inputMode="numeric" enterKeyHint="go" autoComplete="off" value={value} placeholder={shown} style={{width:`${width+1.2}ch`}} onFocus={()=>setDraft('')} onChange={event=>setDraft(event.target.value.replace(/\D/g,'').slice(0,4))} onBlur={()=>setDraft(null)} onKeyDown={event=>{if(event.key==='Escape'){setDraft(null);event.currentTarget.blur();}}}/>
    <span aria-live="polite">/ {place.total}</span>
  </form>;
}
