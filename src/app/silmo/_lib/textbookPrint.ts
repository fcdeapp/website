import { PDF_COPYRIGHT_CSS, pdfCopyrightMarkup } from './pdfCopyright';
import { loadChapter, loadContent, loadQuestion, loadSolution, type Catalog } from './content';
import { questionHTML } from './paper';
import { runsHTML } from './text';
import type { Mark, Paragraph } from './types';
import { textbookPrintCSS } from './textbookPrintStyle';

/**
 * 실모 교과서 as a printed A4 workbook, made the way 대왕고래 makes its textbook PDF: cover, contents,
 * one lesson per 단원 with the band opener, numbered section heads, the MEMO rail, 확인 문제 set as on
 * an exam paper with the answers upside down at the page foot, and the colophon with the copyright
 * notice. Only the point colours differ. Shared helpers are 대왕고래's, unchanged.
 */
export const escapeHTML = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const e = escapeHTML;
const MARKS=['①','②','③','④','⑤','⑥','⑦'];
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
  const roots=/^\.(q|box|hang|mk|nb|label|gap|fig|tbl|evidence|lead|pts|bogi|bogi-title|opts|stem|paper-source-notes|cond|mat|talk|who)\b/;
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

let figureSerial=0;

/** Paragraph text with the release's reader marks: key sentences highlighted, critical ones also bold. */
function markedHTML(p: Paragraph) {
  const chars = Array.from(p.text);
  const marks = [...(p.marks || [])].filter((m): m is Extract<Mark, { kind: 'highlight' }> => m.kind === 'highlight').sort((a, b) => a.start - b.start);
  let out = '', at = 0;
  for (const m of marks) {
    if (m.start < at || m.end > chars.length || m.end <= m.start) continue;
    out += runsHTML(chars.slice(at, m.start).join(''));
    const inner = runsHTML(chars.slice(m.start, m.end).join(''));
    out += `<mark>${m.level === 'critical' ? `<strong>${inner}</strong>` : inner}</mark>`;
    at = m.end;
  }
  return out + runsHTML(chars.slice(at).join(''));
}

const COVER_TONES = ['#5d5785', '#4f6a80', '#7a6175', '#5c7468'];
/** The A4 cover: the same cloth, letter and foot as the book on the 실모 shelf. */
// Figure SVGs carry their own <style>text{…}</style>, which applies to the whole page; the cover sets its text inline.
function coverSVG(course: Catalog['courses'][number], index: number, units: number) {
  const social = course.subject === '통합사회';
  const tone = COVER_TONES[index % COVER_TONES.length];
  return `<svg viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${e(course.title)} 표지" style="font-family:BookSans,'Apple SD Gothic Neo',sans-serif">
<rect width="210" height="297" fill="${tone}"/><rect width="7" height="297" fill="#000" opacity=".1"/>
<text x="24" y="30" font-size="5" style="fill:#fbf9fd;font-family:BookSans,&quot;Apple SD Gothic Neo&quot;,sans-serif" opacity=".82" letter-spacing=".4">2022 개정 교육과정</text>
<text x="20" y="128" font-size="104" font-weight="800" style="fill:#fbf9fd;font-family:BookSans,&quot;Apple SD Gothic Neo&quot;,sans-serif" letter-spacing="-5">${social ? '사' : '과'}</text>
<text x="24" y="146" font-size="6.2" style="fill:#fbf9fd;font-family:BookSans,&quot;Apple SD Gothic Neo&quot;,sans-serif" opacity=".8">${social ? 'Integrated Social Studies' : 'Integrated Science'} ${e(course.title.slice(-1))}</text>
<text x="24" y="246" font-size="17" font-weight="800" style="fill:#fbf9fd;font-family:BookSans,&quot;Apple SD Gothic Neo&quot;,sans-serif" letter-spacing="-.6">${e(course.title.replace(/(\d)$/, ' $1'))}</text>
<line x1="24" x2="186" y1="260" y2="260" stroke="#fff" stroke-opacity=".3" stroke-width=".4"/>
<text x="24" y="271" font-size="4.6" style="fill:#fbf9fd;font-family:BookSans,&quot;Apple SD Gothic Neo&quot;,sans-serif" opacity=".88">${units}개 대단원 · ${course.chapters.length}개 단원 · ${course.sectionCount}절</text>
<text x="186" y="271" font-size="6.4" font-weight="800" style="fill:#fbf9fd;font-family:BookSans,&quot;Apple SD Gothic Neo&quot;,sans-serif" text-anchor="end">실모<tspan style="fill:#f4c6cf">.</tspan></text>
</svg>`;
}

/** Uses original chapter order and stable IDs. No source data or learner records are written. */
export async function prepareTextbook(catalog:Catalog, courseId:string, unit:string, signal:AbortSignal, progress:(done:number,total:number)=>void, questionCSS:string):Promise<PrintBook> {
  const course = catalog.courses.find(c=>c.id===courseId);
  if (!course) throw new Error('교재를 찾을 수 없습니다.');
  const all = course.chapters.map(id=>catalog.chapters.find(c=>c.id===id)!).filter(Boolean);
  const units = [...new Set(all.map(c=>c.unit))];
  const subjects = units.filter(u=>!unit || u===unit);
  const entries = all.filter(c=>subjects.includes(c.unit));
  if (!entries.length) throw new Error('출력할 본문이 아직 없습니다.');
  const check=()=>{if(signal.aborted) throw new DOMException('취소했습니다.','AbortError');};
  const text=(v:unknown)=>`<p>${runsHTML(String(v??''))}</p>`;
  const reference=(id:string)=>{const r=catalog.references.find(x=>x.id===id);return r?`<span>${e(r.title)}${r.url?` · <a href="${e(r.url)}">${e(r.url)}</a>`:''}</span>`:'';};
  let next=0,done=0,totalBlocks=0;
  const pages=new Array<string>(entries.length);
  await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{
    while(next<entries.length){
      const i=next++, entry=entries[i];check();
      const chapter=await loadChapter(entry.id);
      if(!chapter.sections?.length) throw new Error(`본문이 비어 있습니다: ${entry.title}`);
      const emphasis={terms:new Set<string>(),definitions:0};
      const blocks:string[]=[];
      const section=(id:string,body:string)=>{if(!body.trim())throw new Error(`내용이 비어 있습니다: ${id}`);blocks.push(`<section class="block" data-block-id="${e(id)}">${body}</section>`);};
      for(const [n,x] of chapter.sections.entries()){
        check();
        section(x.id,`<h2><span class="no">${String(n+1).padStart(2,'0')}</span><span>${e(x.title)}</span></h2>`);
        for(const p of x.paragraphs) section(p.id,emphasize(`<p>${markedHTML(p)}</p>`,emphasis));
        for(const f of x.figures){
          const svg=f.svg||(await loadContent<{svg:string}>(f.assetKey||'')).svg;
          section(f.id,`<figure class="book-figure">${inlineSvg(svg,'f'+(++figureSerial))}${f.caption?`<figcaption><b>${e(f.caption)}</b></figcaption>`:''}</figure>`);
        }
        if(x.misconception) section(x.id+'.misconception',`<aside class="wb-note"><h4>흔한 오해</h4>${text(x.misconception)}</aside>`);
      }
      // 예제 set like a workbook problem: numbered tag, the problem, then its 풀이 under a dashed rule.
      if(chapter.examples.length){
        section(chapter.id+'.practice',`<h2><span class="no">${String(chapter.sections.length+1).padStart(2,'0')}</span><span>예제</span></h2>`);
        for(const [n,x] of chapter.examples.entries()) section(x.id,`<aside class="wb-example"><p class="wb-head"><span class="wb-tag">예제 ${String(n+1).padStart(2,'0')}</span>${x.title?`<b>${e(x.title.replace(/^예제\s*\d+\s*[·.:]\s*/,''))}</b>`:''}</p>${text(x.prompt)}<div class="wb-sol"><p><span class="wb-label">풀이</span>${runsHTML(x.answer)}</p>${(x.steps||[]).map(text).join('')}${x.trap?`<p class="wb-trap"><span class="wb-label">주의</span>${runsHTML(String(x.trap))}</p>`:''}</div></aside>`);
      }
      // 연습 문제 sit in the MEMO margin after 핵심 정리, as short drills with their answers.
      const drills=chapter.exercises.map((x,n)=>`<section class="block" data-block-id="${e(x.id)}"><div class="wb-drill"><p class="wb-drill-q"><b>${n+1}</b>${runsHTML(String(x.prompt??''))}</p><p class="wb-drill-a"><span>답</span>${runsHTML(x.answer)}${x.explanation?` <i>${runsHTML(String(x.explanation))}</i>`:''}</p></div></section>`);
      // 확인 문제 set as on the 실모 exam paper, with the answers upside down at the foot of the page.
      let review='',answers='';
      const ids=catalog.questions.filter(q=>q.chapterIds.includes(entry.id)).map(q=>q.id);
      if(ids.length){
        const set:{id:string;html:string;answer:number}[]=[];
        for(const [n,id] of ids.entries()){
          check();
          try{const [q,a]=await Promise.all([loadQuestion(id),loadSolution(id)]);set.push({id,html:await questionHTML(q,n+1),answer:q.options.findIndex(o=>o.id===a.answer)});}catch{/* incomplete questions are not printed */}
        }
        if(set.length){
          set.forEach((q,n)=>{q.html=q.html.replace(/<b class="no">\d+\.<\/b>/,`<b class="no">${n+1}.</b>`);});
          review=`<section class="review"><h2 class="review-head"><span>확인 문제</span></h2>${set.map(q=>`<div class="review-item">${q.html}</div>`).join('')}</section>`;
          if(set.every(q=>MARKS[q.answer]))answers=set.map((q,n)=>`${n+1} ${MARKS[q.answer]}`).join('|');
        }
      }
      const sources=[...new Set(chapter.sections.flatMap(x=>x.paragraphs.flatMap(p=>p.source_refs||[])))].map(reference).filter(Boolean);
      const facts=chapter.sections.filter(x=>x.summary);
      const number=all.indexOf(entry)+1;
      pages[i]=`<article class="lesson" id="lesson-${i}" data-title="${e(entry.title)}"${answers?` data-answers="${e(answers)}"`:''}><header class="running"><span>${e(entry.unit)}</span><span>${e(entry.title)}</span></header><div class="lesson-title"><div class="band"><div class="no"><small>LESSON</small><b>${String(number).padStart(2,'0')}</b></div><div class="titles"><p class="kicker">${e([course.title,entry.unit].join(' · '))}</p><h1>${e(entry.title)}</h1><p class="en">성취기준 ${e(entry.standard)}</p></div></div></div><div class="lesson-columns"><div class="lesson-main">${blocks.join('')}${review}${sources.length?`<footer class="references"><h3>참고자료</h3><ol>${sources.map(x=>`<li>${x}</li>`).join('')}</ol></footer>`:''}</div><div class="lesson-margin">${facts.length?`<aside><h4>핵심 정리</h4><ol>${facts.map(x=>`<li>${runsHTML(x.summary)}</li>`).join('')}</ol></aside>`:''}${drills.length?`<h4 class="wb-drill-head">연습 문제</h4>${drills.join('')}`:''}</div></div></article>`;
      totalBlocks+=blocks.length+drills.length;progress(++done,entries.length);
    }
  }));
  check();
  const title=unit?unit:course.title;
  const filename=`실모_교재_${title.replace(/[\\/:*?"<>|·\s]+/g,'_').slice(0,36)}_${new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'2-digit',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/\D/g,'')}.pdf`;
  const cover=coverSVG(course,catalog.courses.indexOf(course),units.length);
  const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${e(location.origin)}"><title>${e(filename)}</title><style>${textbookPrintCSS}${PDF_COPYRIGHT_CSS}${scopeQuestionCSS(questionCSS)}.review .stem .no,.review .pts,.review .talk .who{font-family:BookSans,sans-serif}.lesson-main aside.wb-note{margin:5mm 0;padding:2.6mm 0 2.4mm;border:0;border-top:.5mm solid #2e2647;border-bottom:.2mm solid #2e2647;border-radius:0;background:none}.lesson-main aside.wb-note h4{float:left;margin:.35mm 2.4mm 0 0;padding:0 1.6mm;border:.25mm solid #2e2647;border-radius:0;background:#fff;color:#2e2647;font-size:7.8pt;font-weight:800;line-height:1.55}.lesson-main aside.wb-note p{margin:0}.lesson-main aside.wb-example{margin:5mm 0 6mm;padding:0;border:0;border-radius:0;background:none}.wb-example .wb-head{display:flex;align-items:baseline;gap:2.4mm;margin:0 0 2mm;padding-bottom:1.4mm;border-bottom:.2mm solid #2e2647}.wb-example .wb-tag{flex:none;padding:.2mm 1.8mm;background:#2e2647;color:#fff;font:800 8pt/1.5 BookSans,sans-serif;letter-spacing:.02em}.wb-example .wb-head b{font-size:9.6pt}.wb-example .wb-sol{margin-top:2.6mm;padding-top:2.4mm;border-top:.25mm dashed #8a8496;color:#3d3a46}.wb-example .wb-sol p{margin:0 0 1.6mm}.wb-label{display:inline-block;margin-right:1.8mm;padding:0 1.3mm;border:.25mm solid #3d3a46;font:700 7.6pt/1.5 BookSans,sans-serif;color:#3d3a46}.wb-trap .wb-label{border-color:#9b3d3d;color:#9b3d3d}.lesson-margin .wb-drill-head{margin-top:1mm}.lesson-margin .block{margin:0}.wb-drill{margin:0 0 3.2mm;padding-bottom:2.6mm;border-bottom:.2mm dashed #bdb6d6}.wb-drill p{margin:0}.wb-drill-q{padding-left:5.2mm;text-indent:-5.2mm}.wb-drill-q b{display:inline-block;width:5.2mm;text-indent:0;font-family:BookSans,sans-serif;font-weight:800;color:#2e2647}.wb-drill-a{margin-top:1.2mm!important;padding-left:5.2mm;font-size:7.6pt;color:#5f5a6b}.wb-drill-a span{margin-right:1.4mm;padding:0 1mm;border:.2mm solid #8a8496;font-weight:700;font-size:7pt}.wb-drill-a i{display:block;margin-top:.6mm;font-style:normal}</style></head><body><nav><span>${e(title)} · ${entries.length}개 학습 단원</span><button id="save" disabled>자료 확인 중</button></nav><main><section class="cover">${cover}</section><section class="contents"><p class="brand">실모</p><h1>${e(title)}</h1><p class="edition">교과서 · ${e(catalog.version)}</p><p class="notice">2022 개정 교육과정 ${e(course.subject)}의 내용을 단원별로 정리한 학습 자료입니다.</p><h2>목차</h2><div class="contents-columns">${subjects.map((s)=>`<h3><b>${String(units.indexOf(s)+1).padStart(2,'0')}</b> ${e(s)}</h3><ol>${entries.flatMap((l,j)=>l.unit===s?[`<li><a href="#lesson-${j}"><span>${String(all.indexOf(l)+1).padStart(2,'0')}</span>${e(l.title)}</a></li>`]:[]).join('')}</ol>`).join('')}</div></section>${pages.join('')}<section class="colophon"><h2>자료 안내</h2><p>실모 · ${e(title)} · 콘텐츠 ${e(catalog.version)}</p><p>확인 문제의 해설과 모의고사는 온라인 교과서에서 이용할 수 있습니다.</p><p>원본 자료의 출처와 이용 조건은 각 본문의 참고자료에 기재되어 있습니다.</p><p>나눔고딕·나눔명조, © NAVER Corporation licensed under SIL Open Font License 1.1</p><p>Copyright © ${new Date().getFullYear()} FacadeConnect Co., Ltd. 개별 자료의 권리는 각 권리자에게 있습니다.</p>${pdfCopyrightMarkup('textbook')}</section></main></body></html>`;
  return {html,lessons:entries.length,blocks:totalBlocks,filename,complete:true};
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
