/** Dataset styles target standalone pages. Paper pagination owns all media and page breaks. */
export function paperEvidenceCSS(css: string): string {
  let result = "", cursor = 0;
  const media = /@media\b/g;
  for (let match; (match = media.exec(css));) {
    result += css.slice(cursor, match.index);
    let i = css.indexOf("{", media.lastIndex), depth = 1, quote = "";
    if (i < 0) throw new Error("자료 스타일을 확인할 수 없습니다.");
    for (i++; i < css.length && depth; i++) {
      const c = css[i];
      if (quote) { if (c === "\\") i++; else if (c === quote) quote = ""; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
    }
    if (depth) throw new Error("자료 스타일을 확인할 수 없습니다.");
    cursor = i; media.lastIndex = i;
  }
  return result + css.slice(cursor);
}
const normalize = (text: string | null) => (text || "").replace(/\s+/g, "").normalize("NFC");
export type PaperSnapshot = { id: string; text: string; options: number; evidence: number };
export function snapshotQuestion(q: HTMLElement): PaperSnapshot {
  const copy = q.cloneNode(true) as HTMLElement;
  copy.querySelector(".no")?.remove();
  return {id: q.dataset.paperId || "", text: normalize(copy.textContent), options: q.querySelectorAll(".opts > p, .answer-option").length, evidence: q.querySelectorAll(":scope > .evidence, .fig, .tbl").length};
}
/** Run without preview zoom. Test the leaf text as well as the outer question box. */
export function auditPaper(doc: Document, expected: PaperSnapshot[]): void {
  const qs = [...doc.querySelectorAll<HTMLElement>("#pages article.q")];
  const problems: string[] = [];
  if (qs.length !== expected.length) problems.push("문항 수 불일치");
  for (const [i, q] of qs.entries()) {
    const current = snapshotQuestion(q), source = expected.find(s => s.id === current.id);
    const number = q.querySelector(".no")?.textContent || `${i + 1}번`;
    if (!source || expected[i]?.id !== current.id || source.text !== current.text || source.options !== current.options || source.evidence !== current.evidence) problems.push(`${number} 구성 요소 누락`);
    for (const media of q.closest(".col") ? q.querySelectorAll<HTMLElement>("svg, img, table") : []) {
      const rect = media.getBoundingClientRect(), container = q.closest(".col")!.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.right > container.right + 1 || rect.bottom > container.bottom + 1) problems.push(`${number} 자료 잘림`);
    }
    const col = q.closest<HTMLElement>(".col");
    if (!col) { problems.push(`${number} 배치 오류`); continue; }
    const boundary = col.getBoundingClientRect(), qr = q.getBoundingClientRect();
    if (qr.bottom > boundary.bottom + 1 || qr.right > boundary.right + 1) problems.push(`${number} 인쇄 영역 초과`);
    const walker = doc.createTreeWalker(q, 4);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim() || node.parentElement?.closest("svg, .no")) continue;
      const range = doc.createRange(); range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width && (rect.bottom > boundary.bottom + 1 || rect.right > boundary.right + 1 || rect.left < boundary.left - 1)) problems.push(`${number} 텍스트 잘림`);
      }
    }
    for (const element of [q, ...q.querySelectorAll<HTMLElement>("*")]) {
      const style = doc.defaultView!.getComputedStyle(element);
      if (/^(page|always|left|right)$/.test(style.breakBefore) || /^(page|always|left|right)$/.test(style.breakAfter)) problems.push(`${number} 자료의 강제 페이지 나눔`);
      if (!element.closest("svg") && element.textContent?.trim() && /hidden|clip|auto|scroll/.test(style.overflowY + style.overflowX)
        && (element.scrollHeight > element.clientHeight + 2 || element.scrollWidth > element.clientWidth + 2)) problems.push(`${number} 자료 내부 잘림`);
      if (!element.closest("svg") && element.textContent?.trim() && (style.display === "none" || style.visibility === "hidden")) problems.push(`${number} 숨겨진 내용`);
      if (element instanceof doc.defaultView!.HTMLImageElement && (!element.complete || !element.naturalWidth)) problems.push(`${number} 이미지 누락`);
    }
  }
  for (const report of doc.querySelectorAll<HTMLElement>("#pages .forecast-page .inner")) {
    const bounds=report.getBoundingClientRect();
    if (report.scrollHeight>report.clientHeight+2 || report.scrollWidth>report.clientWidth+2) problems.push("시험 분석 페이지 영역 초과");
    const walker=doc.createTreeWalker(report,4);
    for(let node=walker.nextNode();node;node=walker.nextNode()) {
      if(!node.textContent?.trim() || node.parentElement?.closest('svg'))continue;
      const range=doc.createRange();range.selectNodeContents(node);
      for(const rect of range.getClientRects()) if(rect.width && (rect.bottom>bounds.bottom+1 || rect.right>bounds.right+1 || rect.left<bounds.left-1)) problems.push("시험 분석 텍스트 잘림");
    }
    for(const svg of report.querySelectorAll('svg')) {const rect=svg.getBoundingClientRect();if(!rect.width || !rect.height || rect.bottom>bounds.bottom+1)problems.push("시험 분석 그래프 잘림");}
  }
  for (const body of doc.querySelectorAll<HTMLElement>('#pages .notice-body')) {
    const bounds=body.getBoundingClientRect();
    if(body.scrollHeight>body.clientHeight+2 || body.scrollWidth>body.clientWidth+2)problems.push('자료 안내 페이지 영역 초과');
    for(const element of body.querySelectorAll<HTMLElement>('p, b')) {
      const rect=element.getBoundingClientRect();
      if(rect.bottom>bounds.bottom+1 || rect.right>bounds.right+1)problems.push('자료 안내 잘림');
    }
  }
  if (problems.length) throw new Error([...new Set(problems)].join(" / "));
}
