export const PAPER_COPYRIGHT = '이 문제지의 저작권은 주식회사 파사드커넥트에 있으며, 무단 전재 복제 배포를 금지합니다.';
export type PaperNotice = { number: number; html: string };
const escape = (text: string) => text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Retain attribution and calibration; move notices, never remove them from the document. */
export function collectPaperNotices(doc: Document, questions: HTMLElement[]): PaperNotice[] {
  const notes: PaperNotice[]=[];
  const safe=(node: Node): string=>{
    if(node.nodeType===3)return escape(node.textContent || '');
    if(node.nodeType!==1)return '';
    const element=node as HTMLElement,children=[...element.childNodes].map(safe).join('');
    if(element.tagName==='A'){
      try {const href=new URL(element.getAttribute('href') || '', 'https://website.fcde.app');
        if(href.protocol==='https:'||href.protocol==='http:')return `<a href="${escape(href.href)}">${children}</a> <span class="notice-url">(${escape(href.href)})</span>`;
      }catch{}
    }
    if(['I','EM','B','STRONG','SUP','SUB'].includes(element.tagName))return `<${element.tagName.toLowerCase()}>${children}</${element.tagName.toLowerCase()}>`;
    return children;
  };
  questions.forEach((q,i)=>{
    const stored: string[]=JSON.parse(q.dataset.paperNotices || '[]');
    // Photo templates put their attribution in <small>, not a note paragraph.
    // Keep ordinary image captions and small table/unit text beside the material.
    const found=[...q.querySelectorAll<HTMLElement>('.paper-source-notes > p, .evidence p, .evidence figcaption, .evidence small, .evidence [data-attribution], .evidence .attribution, .evidence .source-credit')].filter(e=>
      e.parentElement?.classList.contains('paper-source-notes') ||
      e.hasAttribute('data-attribution') ||
      [...e.classList].some(c=>/(?:^|-)(?:note|credit|attribution|copyright|license)$/.test(c)) ||
      (e.tagName==='SMALL' && (!!e.querySelector('a[href^="https://"], a[href^="http://"]') || /(?:CC BY|저작권|이용\s*조건|출처|원본\s*변경)/i.test(e.textContent || '')))
    ).filter((e,_,all)=>!all.some(parent=>parent!==e && parent.contains(e)));
    for(const e of found){const html=[...e.childNodes].map(safe).join('');if(e.textContent?.trim()&&!stored.includes(html))stored.push(html);e.remove();}
    q.querySelector('.paper-source-notes')?.remove();
    q.dataset.paperNotices=JSON.stringify(stored);
    q.querySelector('.paper-note-ref')?.remove();
    if(stored.length){
      const marker=doc.createElement('a');marker.className='paper-note-ref';marker.textContent='*';marker.href=`#paper-notice-${i+1}`;marker.setAttribute('aria-label',`${i+1}번 자료 안내`);
      q.querySelector('.no')?.after(marker);
      for(const html of stored)notes.push({number:i+1,html});
    }
  });
  return notes;
}
