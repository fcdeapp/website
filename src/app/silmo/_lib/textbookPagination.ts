/** Freeze A4 pagination before handing the document to a browser or native printer.
 * WebKit's print formatter does not implement Chromium's @page/multicol flow.
 * Both exports therefore print the same measured sheets, rather than reflowing a book.
 */
export function paginateTextbook(doc: Document) {
  if (doc.querySelector('[data-textbook-sheets]')) return;
  const main = doc.querySelector('main');
  if (!main) throw new Error('교재 본문을 찾지 못했습니다.');
  const style = doc.createElement('style');
  style.textContent = `
html,body{width:210mm!important;min-width:210mm!important;-webkit-text-size-adjust:none!important;text-size-adjust:none!important}
main{width:210mm!important;max-width:none!important;padding:0!important;margin:0!important}
.book-sheet{width:210mm;height:297mm;padding:20mm 22mm;box-sizing:border-box;background:#fff;position:relative;break-after:page;page-break-after:always;overflow:visible}
.book-sheet *{break-before:auto!important;break-after:auto!important;page-break-before:auto!important;page-break-after:auto!important;break-inside:auto!important}.book-sheet:last-child{break-after:auto;page-break-after:auto}.book-sheet .lesson,.book-sheet .contents,.book-sheet .colophon{break-before:auto!important;margin:0!important;padding:0!important;border:0!important}
.book-sheet .lesson-columns{display:grid!important;grid-template-columns:minmax(0,2fr) minmax(0,1fr)!important;gap:7mm!important;align-items:start!important}
.book-sheet .lesson-main{font-size:9.8pt!important}.book-sheet .lesson-margin{font-size:8.2pt!important}
.book-sheet .contents-columns{column-count:1!important;display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10mm;align-items:start}
.book-sheet .contents li{list-style:none}.book-sheet .contents a>span{flex:0 0 2ch;white-space:nowrap}.book-sheet .unit-cover{margin:0!important;width:210mm!important;height:297mm!important;aspect-ratio:auto!important}.book-sheet .cover{margin:0!important;width:210mm!important;height:297mm!important;break-after:auto!important}.book-sheet-cover{padding:0}
.book-page-number{position:absolute;bottom:9mm;left:22mm;right:22mm;display:flex;justify-content:space-between;align-items:center;gap:8mm;font:7.5pt/1.4 BookSans,'Apple SD Gothic Neo',sans-serif;color:#857f92}.book-page-number span{display:flex;align-items:center;gap:2.2mm;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.book-page-number span::before{content:'';flex:none;width:1.6mm;height:1.6mm;border-radius:50%;background:#bdb6d6}.book-page-number b{flex:none;font-weight:800;font-size:8.5pt;color:#2e2647}
/* Facing pages: even pages are left-hand pages, so the MEMO rail, the folio and the answer key sit on the outer edge. */
.book-page-number span.has-art::before{display:none}.book-page-art{flex:none;display:block;width:6mm;height:6mm;object-fit:contain}
.book-sheet.verso .lesson-columns{grid-template-columns:minmax(0,1fr) minmax(0,2fr)!important}.book-sheet.verso .lesson-margin{order:-1}.book-sheet.verso .book-page-number{flex-direction:row-reverse}.book-sheet.verso .answer-key{right:auto;left:22mm}
@page{size:A4;margin:0!important;@bottom-left{content:none!important;border:0!important}@bottom-right{content:none!important;border:0!important}}
@media print{html,body{margin:0!important;padding:0!important}.book-sheet{margin:0!important}}
`;
  doc.head.append(style);
  const sections = Array.from(main.children) as HTMLElement[];
  const normalize=(text:string)=>text.replace(/\s/g,'');
  const originalText=(selector:string)=>normalize(Array.from(main.querySelectorAll(selector)).map(x=>x.textContent||'').join(''));
  const expectedMain=originalText('.lesson-main'),expectedMargin=originalText('.lesson-margin>:not(.pub-notes)');
  const expectedBlocks=Array.from(main.querySelectorAll('[data-block-id]')).map(x=>x.getAttribute('data-block-id')).sort().join('\n');
  const output = doc.createElement('div');output.dataset.textbookSheets = 'true';
  main.replaceChildren(output);
  // The foot of each page names what is on it: the lesson (세부단원) for body pages.
  const bookTitle=(sections.find(x=>x.matches('.contents'))?.querySelector('h1')?.textContent||'').trim();
  // A lesson's pages name it at the foot with its small picture; other pages keep the dot.
  // Each MEMO rail keeps this much room while it is filled, for the answers gathered at its foot afterwards.
  const ANSWER_ROOM=6;
  const sheet = (cover = false, label = '', art = '') => {
    const page=doc.createElement('div');page.className='book-sheet'+(cover?' book-sheet-cover':'')+((output.children.length+1)%2?' recto':' verso');output.append(page);
    if(!cover){const footer=doc.createElement('div');footer.className='book-page-number';const name=doc.createElement('span');if(art){const img=doc.createElement('img');img.className='book-page-art';img.src=art;img.alt='';name.classList.add('has-art');name.append(img);}name.append(label);const number=doc.createElement('b');number.textContent=String(output.children.length);footer.append(name,number);page.append(footer);}
    return page;
  };
  const fits=(column:HTMLElement,page:HTMLElement)=>column.getBoundingClientRect().bottom<=page.getBoundingClientRect().top+page.clientHeight-20*96/25.4+1;
  // Split only at actual DOM/text boundaries; preserve inline math, links and markup.
  const splitText=(node:HTMLElement,column:HTMLElement,page:HTMLElement):HTMLElement|undefined=>{
    const original=node.cloneNode(true) as HTMLElement;
    const walker=doc.createTreeWalker(original,4);const texts:Text[]=[];let t:Node|null;
    while((t=walker.nextNode()))texts.push(t as Text);
    const length=texts.reduce((sum,x)=>sum+x.length,0);if(length<2)return;
    const fragment=(end:number,start=0)=>{
      const range=doc.createRange();let offset=0;
      const position=(at:number):[Text,number]=>{offset=0;for(const text of texts){if(at<=offset+text.length)return[text,at-offset];offset+=text.length;}return[texts[texts.length-1],texts[texts.length-1].length];};
      const [a,ao]=position(start),[b,bo]=position(end);range.setStart(a,ao);range.setEnd(b,bo);return range.cloneContents();
    };
    let low=1,high=length-1,best=0;
    while(low<=high){const mid=Math.floor((low+high)/2);node.replaceChildren(fragment(mid));if(fits(column,page)){best=mid;low=mid+1;}else high=mid-1;}
    node.replaceChildren(...Array.from(original.cloneNode(true).childNodes));
    if(!best)return;
    // Rebuild ranges against the original nodes after measuring clones.

    const tail=node.cloneNode(false) as HTMLElement;tail.removeAttribute('id');tail.removeAttribute('data-block-id');
    const rest=fragment(length,best),front=fragment(best);tail.append(rest);node.replaceChildren(front);return tail;
  };
  // A rail's footnotes (.pub-notes) sit in its reserved bottom padding and do not count as its content.
  const content=(column:HTMLElement)=>Array.from(column.children).filter(x=>!x.classList.contains('pub-notes')) as HTMLElement[];
  const flow=(nodes:HTMLElement[],getColumn:()=>HTMLElement,getPage:()=>HTMLElement,next:()=>void)=>{
    const queue=[...nodes];let column=getColumn(),page=getPage();
    while(queue.length){const node=queue.shift()!;column.append(node);if(fits(column,page))continue;
      node.remove();
      const isHeading=(x:Element|null)=>!!x&&(x.matches('h1,h2,h3,h4')||(x.childElementCount===1&&!!x.firstElementChild?.matches('h1,h2,h3,h4')));
      // A column holding only a heading is not left empty: the block is split under the heading instead.
      if(content(column).length&&!(content(column).length===1&&isHeading(content(column)[0]))){
        const last=content(column).pop()||null;
        const heading=isHeading(last)?last:null;
        heading?.remove();next();column=getColumn();page=getPage();if(heading)column.append(heading);column.append(node);if(fits(column,page))continue;node.remove();}
      // An oversized compound block is continued at its child boundaries.
      if(node.children.length>1&&!node.matches('table,figure,svg')){
        const parts=Array.from(node.children) as HTMLElement[];
        queue.unshift(...parts.map((part,i)=>{const shell=node.cloneNode(false) as HTMLElement;if(i){shell.removeAttribute('id');shell.removeAttribute('data-block-id');}
          // A list split item by item keeps counting where it was.
          if(shell instanceof doc.defaultView!.HTMLOListElement)shell.start=(node as HTMLOListElement).start+i;
          shell.append(part);return shell;}));continue;
      }
      column.append(node);
      if(node.matches('p,div,.block')&&!node.querySelector('svg,img,table')&&node.textContent){
        const rest=splitText(node,column,page);if(rest){next();column=getColumn();page=getPage();queue.unshift(rest);continue;}
      }
      // Large figures/tables remain whole, with their proportions preserved.
      const available=page.getBoundingClientRect().top+page.clientHeight-20*96/25.4-node.getBoundingClientRect().top-parseFloat(doc.defaultView!.getComputedStyle(column).paddingBottom||'0');
      const ratio=Math.min(1,available/node.getBoundingClientRect().height);
      if(ratio<=0)throw new Error('교재 자료를 페이지에 배치하지 못했습니다.');
      node.style.zoom=String(ratio);
    }
  };
  for(const section of sections){
    if(section.matches('.cover')){sheet(true).append(section);continue;}
    // A 대단원 opens on a right-hand page, as in a printed book; a blank left-hand page goes before it when needed.
    if(section.matches('.unit-cover')){if(output.children.length%2===1)sheet(true);sheet(true).append(section);continue;}
    if(section.matches('.lesson')){
      const head=Array.from(section.children).filter(x=>!x.matches('.lesson-columns'));
      const sourceMain=section.querySelector<HTMLElement>('.lesson-main')!,sourceMargin=section.querySelector<HTMLElement>('.lesson-margin')!;
      let page:HTMLElement,column:HTMLElement,margin:HTMLElement;
      // The lesson opener (number and large title) stands only on its first page; the pages that
      // continue it carry just the slim running head.
      let opened=false;
      const rails:{page:HTMLElement,margin:HTMLElement}[]=[];
      const next=()=>{page=sheet(false,section.dataset.title||'',section.dataset.art||'');const article=section.cloneNode(false) as HTMLElement;page.append(article);for(const h of head)if(opened?h.matches('.running'):!h.matches('.running'))article.append(h.cloneNode(true));opened=true;const cols=doc.createElement('div');cols.className='lesson-columns';column=doc.createElement('div');column.className='lesson-main';margin=doc.createElement('div');margin.className='lesson-margin';margin.style.paddingBottom=`calc(5mm + ${ANSWER_ROOM}mm)`;cols.append(column,margin);article.append(cols);rails.push({page,margin});};
      next();const firstMargin=margin!;const firstPage=page!;
      flow(Array.from(sourceMain.children) as HTMLElement[],()=>column!,()=>page!,next);
      // Which textbooks the text on each page follows, at the foot of that page's MEMO rail, like footnotes.
      // The rail keeps that space free: its bottom padding grows by the notes' height before it is filled.
      for(const {page:p,margin:m} of rails){
        const refs=Array.from(p.querySelectorAll<HTMLElement>('.lesson-main .pub-ref'));
        if(!refs.length)continue;
        const notes=doc.createElement('div');notes.className='pub-notes';
        for(const r of refs){const line=doc.createElement('p');const n=doc.createElement('b');n.textContent=r.textContent;const label=doc.createElement('span');label.textContent=r.dataset.pub||'';line.append(n,label);notes.append(line);}
        m.append(notes);
        m.style.paddingBottom=`calc(${doc.defaultView!.getComputedStyle(m).paddingBottom} + ${notes.getBoundingClientRect().height+12}px)`;
      }
      // The margin continues on the lesson's following pages; a page is added only when the margin outruns the text.
      let rail=firstMargin,railPage=firstPage,railIndex=0;
      flow(Array.from(sourceMargin.children) as HTMLElement[],()=>rail,()=>railPage,()=>{if(++railIndex>=rails.length)next();({margin:rail,page:railPage}=rails[railIndex]);});
      // Answers to the lesson's 확인 문제, upside down at the foot of its last page, as in a textbook.
      if(section.dataset.answers){
        const key=doc.createElement('div');key.className='answer-key';
        const label=doc.createElement('b');label.textContent='정답';key.append(label);
        for(const entry of section.dataset.answers.split('|')){const item=doc.createElement('span');item.textContent=entry;key.append(item);}
        (output.lastElementChild as HTMLElement).append(key);
      }
    }else if(section.matches('.contents')){
      const entries=section.querySelector('.contents-columns')!;
      const rows=Array.from(entries.children).flatMap(x=>x.matches('ol')?Array.from(x.children):[x]) as HTMLElement[];
      let page:HTMLElement,col:HTMLElement,columns:HTMLElement,index=0;
      const nextPage=()=>{page=sheet(false,'목차');const container=section.cloneNode(false) as HTMLElement;page.append(container);for(const h of Array.from(section.children).filter(x=>x!==entries))container.append(h.cloneNode(true));columns=doc.createElement('div');columns.className='contents-columns';container.append(columns);col=doc.createElement('div');columns.append(col);index=0;};
      nextPage();flow(rows,()=>col!,()=>page!,()=>{if(index===0){col=doc.createElement('div');columns.append(col);index=1;}else nextPage();});
    }else if(section.matches('.book-references')){
      // Sources flow down the left column, then the right, then onto the next page; the heading opens the first page only.
      const items=Array.from(section.querySelectorAll<HTMLElement>('.ref-item'));
      let page:HTMLElement,col:HTMLElement,columns:HTMLElement,index=0,first=true;
      const nextPage=()=>{page=sheet(false,'참고자료');const container=section.cloneNode(false) as HTMLElement;page.append(container);if(first){const h=section.querySelector('h2');if(h)container.append(h.cloneNode(true));first=false;}columns=doc.createElement('div');columns.className='ref-columns';container.append(columns);col=doc.createElement('div');col.className='ref-col';columns.append(col);index=0;};
      nextPage();flow(items,()=>col!,()=>page!,()=>{if(index===0){col=doc.createElement('div');col.className='ref-col';columns.append(col);index=1;}else nextPage();});
    }else{const label=section.matches('.colophon')?'자료 안내':bookTitle;let page=sheet(false,label),column=section.cloneNode(false) as HTMLElement;page.append(column);flow(Array.from(section.children) as HTMLElement[],()=>column,()=>page,()=>{page=sheet(false,label);column=section.cloneNode(false) as HTMLElement;page.append(column);});}
  }
  const actualBlocks=Array.from(main.querySelectorAll('[data-block-id]')).map(x=>x.getAttribute('data-block-id')).sort().join('\n');
  if(actualBlocks!==expectedBlocks||originalText('.lesson-main')!==expectedMain||originalText('.lesson-margin>:not(.pub-notes)')!==expectedMargin)throw new Error('교재 본문 일부를 배치하지 못했습니다. 다시 불러와 주세요.');
  const view=doc.defaultView!;
  for(const rail of Array.from(main.querySelectorAll<HTMLElement>('.book-sheet .lesson-margin'))){
    // The room kept for answers is given back, and the answers of the drills on this page gather in it,
    // at the foot of the rail just above the textbook notes, instead of under each drill.
    rail.style.paddingBottom=`${parseFloat(view.getComputedStyle(rail).paddingBottom)-ANSWER_ROOM*96/25.4}px`;
    const answers=Array.from(rail.querySelectorAll<HTMLElement>('.wb-drill-a'));
    if(!answers.length)continue;
    const box=doc.createElement('div');box.className='drill-answers';
    const head=doc.createElement('h4');head.textContent='정답';box.append(head);
    for(const a of answers){const line=doc.createElement('p');const n=doc.createElement('b');n.textContent=a.dataset.n||'';const body=doc.createElement('span');body.append(...Array.from(a.childNodes));line.append(n,body);box.append(line);a.remove();}
    rail.append(box);
  }
  // The MEMO panel runs to the foot of every page, written on or not, like a workbook margin.
  for(const rail of Array.from(main.querySelectorAll<HTMLElement>('.book-sheet .lesson-margin'))){
    const page=rail.closest<HTMLElement>('.book-sheet')!;
    // Leave the corner free for the upside-down answer key.
    const bottom=page.getBoundingClientRect().top+page.clientHeight-(page.querySelector('.answer-key')?29:20)*96/25.4;
    rail.style.minHeight=Math.max(0,bottom-rail.getBoundingClientRect().top)+'px';
    const box=rail.querySelector<HTMLElement>('.drill-answers');
    if(box){const free=rail.getBoundingClientRect().bottom-parseFloat(view.getComputedStyle(rail).paddingBottom)-box.getBoundingClientRect().bottom;if(free>0)box.style.marginTop=`${parseFloat(view.getComputedStyle(box).marginTop)+free}px`;}
  }
}
