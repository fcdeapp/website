export type PaperPlacement = { index: number; top: number };
export type PaperPage = { left: PaperPlacement[]; right: PaperPlacement[] };

/** Keep numbering down the left column, then down the right. Each paired row
 * reserves the taller question's height, so the next row starts on one baseline. */
export function paginateQuestions(heights: number[], capacity: number, spacious: boolean,
  { rowGap = 0, maxPerPage = heights.length, pairedRows = false }:
  { rowGap?: number; maxPerPage?: number; pairedRows?: boolean } = {},
): PaperPage[] {
  if (!Number.isFinite(capacity) || !(capacity > 0) || !Number.isFinite(rowGap) || rowGap < 0 || heights.some(h => !Number.isFinite(h) || h < 0 || h > capacity))
    throw new Error("시험지 문항 높이를 확인할 수 없습니다.");
  const pages: PaperPage[] = [];
  let start = 0;
  while (start < heights.length) {
    let best: PaperPage = { left: [{ index: start, top: 0 }], right: [] };
    let taken = 1;
    for (let count = 2; count <= (spacious ? Math.min(2, heights.length - start) : Math.min(maxPerPage, heights.length - start)); count++) {
      if (pairedRows && count % 2) continue;
      const leftCount = Math.ceil(count / 2);
      const page: PaperPage = { left: [], right: [] };
      let top = 0;
      for (let row = 0; row < leftCount; row++) {
        if (row) top += rowGap;
        const left = start + row;
        const right = start + leftCount + row;
        page.left.push({ index: left, top });
        if (right < start + count) page.right.push({ index: right, top });
        top += Math.max(heights[left], right < start + count ? heights[right] : 0);
      }
      if (top <= capacity) { best = page; taken = count; }
    }
    pages.push(best);
    start += taken;
  }
  return pages;
}
