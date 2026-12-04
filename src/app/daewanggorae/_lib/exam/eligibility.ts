import type { DisplayQuestion } from "../questions/model";
/** Structural completeness only; this does not certify a question's academic quality. */
export function paperIssue(q: DisplayQuestion, hasMaterialText: boolean): string | undefined {
  if (!q.prompt.trim() || q.options.length < 2 || q.options.some(o => !o.text.trim())) return "지문 또는 선지 누락";
  if (q.format === "v2") return;
  const media = (q.media?.items || []).filter(item => item.stage === "question");
  if (media.some(item => item.type !== "table" && item.type !== "diagram")) return "인쇄용 자료 미지원";
  if (media.some(item => item.type === "table" && (!item.columns.length || !item.rows.length))) return "표 내용 누락";
  const opening = q.prompt.split("\n")[0];
  // A declaration of supplied material must be followed by material, not just 보기/발문.
  if (!media.length && !hasMaterialText && (/^다음은/.test(opening) || /그림은|표는/.test(opening))) return "필수 제시 자료 누락";
}
