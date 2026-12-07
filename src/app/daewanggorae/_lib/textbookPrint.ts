import { PDF_COPYRIGHT_CSS, pdfCopyrightMarkup } from './pdfCopyright';
import { content, fileURL, readText } from './content';
import { bookCover } from './bookCovers';
import type { Catalog, Lesson, ContentBlock } from './types';
import { parseDiagram } from './diagrams/validate';
import { printDiagram } from './diagrams/print';
import { responsiveDiagram } from './diagrams/responsive';
import { diagramSvg } from './diagrams/svg';
import { textbookPrintCSS } from './textbookPrintStyle';

export const escapeHTML = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const e = escapeHTML;
const labels: Record<string,string> = {definition:'정의',clinicalPearl:'임상 포인트',warning:'주의',memorization:'기억할 내용',misconception:'흔한 오해',explanation:'해설',presentation:'증례',history:'병력',result:'결과',question:'생각할 질문',discussion:'논의',steps:'단계',nodes:'과정',edges:'연결',from:'시작',to:'다음',condition:'조건',action:'수행',notes:'참고',assumptions:'전제',title:'제목',description:'설명',label:'내용',id:'번호',term:'용어',ko:'한국어',en:'영어',definitionKo:'정의',name:'명칭',text:'내용',sourceRef:'출처'};
export type BookTextRenderer = {markdown:(s:string)=>string; formula:(s:string)=>string};
/** Optional services from the host page; without them the book prints plain text and titles only. */
export type BookExtras = {
  /** Reader data (key/critical highlights) for a lesson, when the release has it. */
  reader?: (lessonId:string)=>Promise<unknown|null>;
  /** Renders paragraph markdown with reader highlights and English glosses marked. */
  renderReader?: (markdown:string, blockId:string, data:unknown)=>Promise<string>;
  /** The question as set on an exam paper (stem, figures, 보기, options). */
  question?: (id:string)=>Promise<string>;
  /** Index of the correct option, from the grading server. */
  answer?: (id:string)=>Promise<number>;
  /** Stylesheet for the exam-paper question markup. */
  questionCSS?: string;
};
const MARKS=['①','②','③','④','⑤','⑥','⑦'];
let figureSerial=0;
/** An authored SVG inlined into the book: scripts and handlers removed, ids made unique, and its
 * fixed size dropped so it scales with the column. */
export function inlineSvg(svg:string, prefix:string):string {
  let out=svg.replace(/<\?xml[^>]*>/g,'').replace(/<!DOCTYPE[^>]*>/gi,'').replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi,'').replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi,'');
  for(const id of new Set([...out.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])))
    out=out.split(`id="${id}"`).join(`id="${prefix}-${id}"`).split(`#${id})`).join(`#${prefix}-${id})`).split(`"#${id}"`).join(`"#${prefix}-${id}"`);
  return out.replace(/<svg\b([^>]*)>/,(_,attrs:string)=>`<svg${attrs.replace(/\s(width|height)="[^"]*"/g,'')} role="img">`);
}
// Openers that are discourse words, not concepts.
const NOT_TERMS=/^(?:(?:이런|그런|저런|이러한|그러한|이|그|저|어떤|모든|각|일부|대부분|많은|여러|두|세|네|같은|다른|이번|다음|처음|하나|둘|여기|이곳|이 둘)(?: .*)?|이것|그것|이는|그는|이때|반대로|따라서|그러나|그리고|한편|또한|즉|결과|차이|핵심|문제|원리|방법|목적|예|예를 들어|모두|다만|특히|이후|이전|여기서|실험|자료|표|그림|그래프|정상|보통|일반적으로)$/;
// Words that end in a particle or verb ending are not part of the term before a gloss.
const PARTICLE=/[은는이가을를의에와과로도만서고며다면게지한된인적]$/;
type Emphasis={terms:Set<string>; definitions:number; glossary?:string[]};
/**
 * Textbook emphasis on rendered prose: a key term in bold where it is first introduced with its
 * English gloss, and, where the release marks no highlights for the paragraph, a soft highlight on
 * the sentence that defines it (a sentence that opens with the term). Text is never changed.
 */
export function emphasize(html:string, state:Emphasis):string {
  let out=html.replace(/((?:[가-힣0-9·]{1,4} )?[가-힣][가-힣0-9·-]{0,15})(\s*<span class="technical-term">)/g,(all,word:string,rest:string)=>{
    let term=word;
    if(term.includes(' ')){const [first,second]=term.split(' ');if(PARTICLE.test(first))term=second;}
    const lead=word.slice(0,word.length-term.length);
    if(state.terms.has(term)) return all;
    state.terms.add(term);
    return `${lead}<b class="key-term">${term}</b>${rest}`;
  });
  // Terms from the lesson's own glossary: the first time each appears in the text.
  for(const term of state.glossary||[]){
    if(state.terms.has(term)) continue;
    let done=false;
    out=out.split(/(<[^>]+>)/).map((part,index,parts)=>{
      if(done||part.startsWith('<')) return part;
      const open=parts.slice(0,index).filter(x=>/^<(b|strong|a|code)\b/.test(x)).length-parts.slice(0,index).filter(x=>/^<\/(b|strong|a|code)>/.test(x)).length;
      if(open>0) return part;
      const at=part.indexOf(term);
      if(at<0) return part;
      done=true;
      return part.slice(0,at)+`<b class="key-term">${term}</b>`+part.slice(at+term.length);
    }).join('');
    if(done) state.terms.add(term);
  }
  const bold=(term:string)=>{if(state.terms.has(term)||NOT_TERMS.test(term))return false;state.terms.add(term);return true;};
  // A term the text names on the spot: "이를 MHC 결손 인식이라 한다".
  out=out.replace(/((?:^|[\s>])(?:이를|이것을|이 현상을|이 과정을|이 상태를|이러한 [가-힣]+을)\s)([^<>.,()]{2,24}?)((?:이)?라(?:고)?\s(?:한다|부른다))/g,(all,before:string,term:string,after:string)=>bold(term.trim())?`${before}<b class="key-term">${term}</b>${after}`:all);
  // The concept a paragraph is about, when it opens the paragraph as its topic: "선천 면역은 …".
  out=out.replace(/<p>((?:[가-힣A-Za-z0-9·+-]{1,10} )?[가-힣A-Za-z0-9·+-]{1,10})(은|는|이란|란)\s/g,(all,term:string,particle:string)=>bold(term)?`<p><b class="key-term">${term}</b>${particle} `:all);
  if(!out.includes('<mark') && state.definitions<6){
    out=out.replace(/(^|<p>|다\.\s)(<b class="key-term">[^<]{1,40}<\/b>(?:\s*<span class="technical-term">[^<]*<\/span>)?[^<]{0,180}?다\.)/,(all,before:string,sentence:string)=>{
      state.definitions++;
      return `${before}<mark class="definition">${sentence}</mark>`;
    });
  }
  return out;
}
/** Exam question styles, limited to the question markup inside the book's review section. */
export function scopeQuestionCSS(css:string, scope='.review'):string {
  const roots=/^\.(q|box|hang|mk|nb|label|gap|fig|tbl|evidence|lead|pts|bogi|bogi-title|opts|stem|paper-source-notes)\b/;
  let depth=0;
  // Only top-level one-line rules: anything nested in @media/@supports keeps its own conditions.
  const lines=css.split('\n').map(line=>line.trim()).filter(line=>{const top=depth===0;if(/^@[^{]*\{\s*$/.test(line)){depth++;return false;}if(line==='}'&&depth>0){depth--;return false;}return top;});
  return lines.filter(line=>/^[^@:{}][^{}]*\{[^{}]*\}$/.test(line)).flatMap(line=>{
    const [selectors,body]=[line.slice(0,line.indexOf('{')),line.slice(line.indexOf('{'))];
    const list=selectors.split(',').map(x=>x.trim());
    if(!list.every(x=>roots.test(x)))return [];
    return [list.map(x=>`${scope} ${x}`).join(', ')+' '+body];
  }).join('\n');
}
/** complete: every lesson with review questions got its answer key (only complete books are cached). */
export type PrintBook = { html:string; lessons:number; blocks:number; filename:string; complete?:boolean; cached?:boolean };

/** Uses original lesson order and stable IDs. No source data or learner records are written. */
export async function prepareTextbook(catalog:Catalog, domainId:string, subjectId:string, text:BookTextRenderer, signal:AbortSignal, progress:(done:number,total:number)=>void, extras:BookExtras={}):Promise<PrintBook> {
  const domain = catalog.domains.find(d=>d.id===domainId);
  if (!domain) throw new Error('교재를 찾을 수 없습니다.');
  const subjects = catalog.subjects.filter(s=>s.domainId===domainId && (!subjectId || s.id===subjectId));
  const entries = subjects.flatMap(s=>catalog.chapters.filter(c=>c.subjectId===s.id).flatMap(c=>catalog.lessons.filter(l=>l.subjectId===s.id && l.chapterId===c.id)));
  // Any valid lesson without a listed chapter must still be included.
  const ids=new Set(entries.map(l=>l.id));
  entries.push(...catalog.lessons.filter(l=>l.domainId===domainId && subjects.some(s=>s.id===l.subjectId) && !ids.has(l.id)));
  if (!entries.length) throw new Error('출력할 본문이 아직 없습니다.');
  const check=()=>{if(signal.aborted) throw new DOMException('취소했습니다.','AbortError');};
  const md=(s:unknown)=>text.markdown(String(s??''));
  const structured=(v:unknown):string=> {
    if(v==null) return '';
    if(typeof v!=='object') return /^[+*−-]+$/.test(String(v).trim()) ? e(v) : md(v);
    if(Array.isArray(v)) return `<ol>${v.map(x=>`<li>${structured(x)}</li>`).join('')}</ol>`;
    return `<dl>${Object.entries(v).map(([k,x])=>`<div><dt>${e(labels[k]||k)}</dt><dd>${structured(x)}</dd></div>`).join('')}</dl>`;
  };
  // Terms as a reader expects them: the Korean term, the English beside it, then its meaning.
  // Internal concept IDs are for linking only and never printed.
  const glossary=(items:unknown):string=>{
    if(!Array.isArray(items)) return structured(items);
    return `<dl class="glossary">${items.map(item=>{
      if(!item||typeof item!=='object') return `<div><dd>${structured(item)}</dd></div>`;
      const g=item as Record<string,unknown>;
      const term=String(g.ko??g.term??g.name??''),en=String(g.en??''),meaning=g.definitionKo??g.definition??g.description??g.text;
      return `<div><dt>${e(term)}${en&&en!==term?`<small>${e(en)}</small>`:''}</dt><dd>${meaning==null?'':md(meaning)}</dd></div>`;
    }).join('')}</dl>`;
  };
  const sourceIndex=await content.read<{references:{id:string;title:string;url?:string;reuseLicense?:string}[]}>('references/references.json');
  const source=(id:string)=>{const r=sourceIndex.references.find(x=>x.id===id);return r ? `<span>${e(r.title)}${r.url?` · <a href="${e(r.url)}">${e(r.url)}</a>`:''}${r.reuseLicense?` · ${e(r.reuseLicense)}`:''}</span>` : `<span>${e(id)}</span>`;};
  let diagrams:Promise<{diagrams:{id:string;path:string}[]}>|undefined;
  const prose=async(markdown:unknown,blockId:string,lesson:{data:unknown;emphasis:Emphasis})=>{
    const source=String(markdown??'');
    let html=md(source);
    if(extras.renderReader){try{html=await extras.renderReader(source,blockId,lesson.data);}catch{html=md(source);}}
    return emphasize(html,lesson.emphasis);
  };
  const block=async (b:ContentBlock,count:{h2:number}={h2:0},lesson:{data:unknown;emphasis:Emphasis}={data:null,emphasis:{terms:new Set(),definitions:0}}):Promise<string>=> {
    check();
    const raw=b as unknown as Record<string,unknown>;
    let body='';
    if('markdown' in raw) body=b.type==='paragraph' ? await prose(raw.markdown,b.id,lesson) : raw.type==='dataReading' ? `<div class="reading-point">${await prose(raw.markdown,b.id,lesson)}</div>` : `<aside><h4>${e(labels[b.type]||'자료 해석')}</h4>${md(raw.markdown)}</aside>`;
    else switch(b.type){
      case 'heading': body=b.level<=2?`<h2><span class="no">${String(++count.h2).padStart(2,'0')}</span><span>${e(b.text)}</span></h2>`:`<h3>${e(b.text)}</h3>`;break;
      case 'equation': body=`<div class="formula">${text.formula(b.latex)}</div>${b.caption?`<p class="caption">${e(b.caption)}</p>`:''}${structured(b.variables)}${structured(b.assumptions)}`;break;
      case 'table': case 'comparison': {
        const d=b.data, cols=Array.isArray(d.columns)?d.columns:[], rows=Array.isArray(d.rows)?d.rows:[];
        body=`${d.title?`<h3>${e(d.title)}</h3>`:''}<table><thead><tr>${cols.map(c=>`<th>${typeof c==='object'&&c?e(c.label||c.title||c.key):e(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${(Array.isArray(r)?r:Object.values(r)).map(c=>`<td>${structured(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${d.notes?`<div class="caption">${structured(d.notes)}</div>`:''}`;break;
      }
      case 'derivation':case 'process':case 'flowchart':case 'clinicalCase':case 'diagnosticAlgorithm':case 'treatmentAlgorithm': body=structured(b.data);break;
      case 'diagram': {
        const index=await (diagrams ||= content.read('diagrams/index.json'));
        const entry=index.diagrams.find(d=>d.id===b.diagramRef);
        // Figures shipped as their own SVG file (MDEET) are not in the diagram index.
        if(!entry && b.path?.endsWith('.svg')){
          const svg=inlineSvg(await readText(b.path),'f'+(++figureSerial));
          body=`<figure class="book-figure">${svg}<figcaption>${b.title?`<b>${e(b.title)}</b>`:e(b.alt)}</figcaption></figure>`;break;
        }
        if(!entry) throw new Error(`도표를 찾을 수 없습니다: ${b.diagramRef}`);
        const original=parseDiagram(await content.read(entry.path),b.diagramRef);
        const d=original.render.type==='graph'?printDiagram(original):responsiveDiagram(original,440,1);
        body=`<figure>${diagramSvg(d,{surface:'#ffffff',ink:'#222427',muted:'#555d64',border:'#dce3e8',primary:d.render.type==='graph'?'#666967':'#285e82',secondary:'#7a939d',tertiary:'#ad8064'},{editorial:d.render.type==='graph'})}<figcaption>${e(b.alt)}</figcaption></figure>`;break;
      }
      case 'image': body=`<figure><img src="${e(new URL(await fileURL(b.path),location.origin).href)}" alt="${e(b.alt)}"><figcaption>${e(b.alt)} · ${e(b.license)} · ${source(b.sourceRef)}</figcaption></figure>`;break;
      case 'anatomy3d': body=`<aside><h4>입체 해부학</h4><p>연결된 3D 장면은 온라인 교과서에서 확인할 수 있습니다.</p><a href="${e(location.origin+'/daewanggorae/anatomy?scene='+encodeURIComponent(b.sceneRef))}">3D 장면 열기</a><p class="caption">BodyParts3D, © DBCLS · CC BY 4.0</p></aside>`;break;
      case 'question':body=`<p>확인 문제 · <a href="${e(location.origin+'/daewanggorae/quiz?id='+encodeURIComponent(b.questionRef))}">문제 풀기</a></p>`;break;
      case 'reference':body=`<p class="caption">${source(b.sourceRef)}</p>`;break;
      default: throw new Error(`출력할 수 없는 본문 형식입니다: ${String(raw.type)} (${b.id})`);
    }
    if(!body.trim()) throw new Error(`내용이 비어 있습니다: ${b.id}`);
    return `<section class="block" data-block-id="${e(b.id)}">${body}</section>`;
  };
  let next=0,done=0,totalBlocks=0,complete=true;
  const pages=new Array<string>(entries.length);
  await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{
    while(next<entries.length){
      const i=next++, entry=entries[i];check();
      const lesson=await content.read<Lesson>(entry.path);
      if(!lesson.blocks?.length) throw new Error(`본문이 비어 있습니다: ${entry.title}`);
      const sections:string[]=[];
      const count={h2:0};
      const glossaryTerms=(Array.isArray(lesson.glossary)?lesson.glossary:[]).map(g=>String((g as Record<string,unknown>)?.ko??(g as Record<string,unknown>)?.term??'').trim()).filter(t=>t.length>=2).sort((a,b)=>b.length-a.length);
      const state={data:extras.reader?await extras.reader(lesson.id).catch(()=>null):null,emphasis:{terms:new Set<string>(),definitions:0,glossary:glossaryTerms}};
      for(const b of lesson.blocks) sections.push(await block(b,count,state));
      // 확인 문제 set as on an exam paper, with the answers upside down at the foot of the page.
      let review='',answers='';
      if(extras.question && lesson.reviewQuestions?.length){
        const set:{id:string;html:string}[]=[];
        for(const id of [...new Set(lesson.reviewQuestions)]){
          check();
          if(!catalog.questions.some(q=>q.id===id))continue;
          try{set.push({id,html:await extras.question(id)});}catch{/* incomplete questions are not printed */}
        }
        if(set.length){
          review=`<section class="review"><h2 class="review-head"><span>확인 문제</span></h2>${set.map((q,n)=>`<div class="review-item">${q.html.replace('<b class="no"></b>',`<b class="no">${n+1}.</b>`)}</div>`).join('')}</section>`;
          if(extras.answer){
            const keys:string[]=[];
            for(const [n,q] of set.entries()){check();const index=await extras.answer(q.id).catch(()=>-1);if(!MARKS[index]){keys.length=0;break;}keys.push(`${n+1} ${MARKS[index]}`);}
            if(keys.length===set.length)answers=keys.join('|');else complete=false;
          }
        }
      }
      const subject=subjects.find(s=>s.id===entry.subjectId), chapter=catalog.chapters.find(c=>c.id===entry.chapterId && c.subjectId===entry.subjectId);
      pages[i]=`<article class="lesson" id="lesson-${i}" data-title="${e(lesson.title.ko)}"${answers?` data-answers="${e(answers)}"`:''}><header class="running"><span>${e(subject?.title||domain.title.ko)}</span><span>${e(chapter?.title||'')}</span></header><div class="lesson-title"><div class="band"><div class="no"><small>LESSON</small><b>${String(i+1).padStart(2,'0')}</b></div><div class="titles"><p class="kicker">${e([subject?.title||domain.title.ko,chapter?.title].filter(Boolean).join(' · '))}</p><h1>${e(lesson.title.ko)}</h1>${lesson.title.en?`<p class="en">${e(lesson.title.en)}</p>`:''}</div></div></div><div class="lesson-columns"><div class="lesson-main">${lesson.learningObjectives?.length?`<aside class="objectives"><h4>학습 목표</h4><ol>${lesson.learningObjectives.map(o=>`<li>${md(o.text)}</li>`).join('')}</ol></aside>`:''}${sections.join('')}${review}${lesson.glossary?.length?`<h2>용어 정리</h2>${glossary(lesson.glossary)}`:''}${lesson.references?.length?`<footer class="references"><h3>참고자료</h3><ol>${lesson.references.map(r=>`<li>${source(r.sourceRef)}${r.use?`<p>${e(r.use)}</p>`:''}</li>`).join('')}</ol></footer>`:''}</div><div class="lesson-margin">${lesson.keyFacts?.length?`<aside><h4>핵심 정리</h4><ol>${lesson.keyFacts.map(f=>`<li>${md(f)}</li>`).join('')}</ol></aside>`:''}${lesson.reviewQuestions?.length&&!review?`<h2>확인 문제</h2><ol>${lesson.reviewQuestions.map(id=>`<li><a href="${e(location.origin+'/daewanggorae/quiz?id='+encodeURIComponent(id))}">${e(catalog.questions.find(q=>q.id===id)?.title||'관련 문제')}</a></li>`).join('')}</ol>`:''}</div></div></article>`;
      totalBlocks+=lesson.blocks.length;progress(++done,entries.length);
    }
  }));
  check();
  const title=subjectId?subjects[0].title:domain.title.ko;
  const filename=`대왕고래_교재_${title.replace(/[\\/:*?"<>|·\s]+/g,'_').slice(0,36)}_${new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'2-digit',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/\D/g,'')}.pdf`;
  const cover=bookCover(domainId);
  const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${e(location.origin)}"><title>${e(filename)}</title><link rel="stylesheet" href="/daewanggorae/runtime/text.css"><style>${textbookPrintCSS}${PDF_COPYRIGHT_CSS}${extras.questionCSS?scopeQuestionCSS(extras.questionCSS):''}</style></head><body><nav><span>${e(title)} · ${entries.length}개 학습 단원</span><button id="save" disabled>자료 확인 중</button></nav><main>${cover?`<section class="cover"><img src="${e(cover)}" alt="${e(domain.title.ko)} 표지"></section>`:''}<section class="contents"><p class="brand">대왕고래</p><h1>${e(title)}</h1><p class="edition">교과서 · ${e(catalog.version)}</p><p class="notice">의학 교육 및 학습용 자료입니다. 실제 진료 판단을 대체하지 않습니다.</p><h2>목차</h2><div class="contents-columns">${subjects.map((s,i)=>`<h3><b>${String(i+1).padStart(2,'0')}</b> ${e(s.title)}</h3><ol>${entries.flatMap((l,j)=>l.subjectId===s.id?[`<li><a href="#lesson-${j}"><span>${String(j+1).padStart(2,'0')}</span>${e(l.title)}</a></li>`]:[]).join('')}</ol>`).join('')}</div></section>${pages.join('')}<section class="colophon"><h2>자료 안내</h2><p>대왕고래 · ${e(title)} · 콘텐츠 ${e(catalog.version)}</p><p>본문에 연결된 확인 문제와 입체 해부학 장면은 온라인 교과서에서 이용할 수 있습니다.</p><p>원본 자료의 출처와 이용 조건은 각 본문의 참고자료에 기재되어 있습니다.</p><p>BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International</p><p>Copyright © ${new Date().getFullYear()} FacadeConnect Co., Ltd. 개별 자료의 권리는 각 권리자에게 있습니다.</p>${pdfCopyrightMarkup('textbook')}</section></main></body></html>`;
  return {html,lessons:entries.length,blocks:totalBlocks,filename,complete};
}

/** Waits for layout dependencies, then rejects missing blocks or broken assets before printing. */
export async function readyTextbook(doc:Document, expected:Pick<PrintBook,'lessons'|'blocks'>){
  let timer:ReturnType<typeof setTimeout>|undefined;
  const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('인쇄 자료 확인 시간이 초과되었습니다. 다시 시도해 주세요.')),45000);});
  try { await Promise.race([Promise.all([doc.fonts.ready,...Array.from(doc.images).map(img=>img.decode())]),timeout]); } finally { clearTimeout(timer); }
  if(doc.querySelectorAll('.lesson').length!==expected.lessons || doc.querySelectorAll('[data-block-id]').length!==expected.blocks) throw new Error('본문 일부가 누락되어 PDF 저장을 중단했습니다.');
  const bad=Array.from(doc.querySelectorAll<HTMLElement>('table,figure,.block')).some(el=>el.scrollWidth>el.clientWidth+3);
  if(bad) throw new Error('일부 자료가 인쇄 폭을 벗어났습니다. 해당 교재의 출력 구성을 확인해야 합니다.');
}
