import { PDF_COPYRIGHT_CSS, pdfCopyrightMarkup } from '../pdfCopyright';
import { collectPaperNotices } from "./notices";
import { safeNoteLink } from "../questions/presentation";
import { medicalSectionOf, medicalSectionTitle, type MedicalSection } from "./medicalSections";
import { matchesScience } from "./selection";
import { questionPoints } from "./score";
import { FORECAST_CSS, forecastGroupMarkup, forecastOverview, type ExamForecast } from "./forecast";
import { matchesPurpose, purposeInfo, type MedicalPurpose } from "./purpose";
import { paperEvidenceCSS, snapshotQuestion, auditPaper } from "./audit";
import { paperIssue } from "./eligibility";
import { mdeetSpec, scienceReference } from "./reference";
import { paginateQuestions } from "./pagination";
import type { DisplayQuestion } from "../questions/model";
import { loadQuestion } from "../questions";
import { renderEvidence } from "../questions/render";
import { prepareEvidence } from "../questions/compiledEvidence";
import extensionCSS from "../questions/generated/question-evidence-css.json";
import { content, readText, getCatalog } from "../content";
import { parseDiagram } from "../diagrams/validate";
import { responsiveDiagram } from "../diagrams/responsive";
import { diagramSvg } from "../diagrams/svg";
import type { QuestionMedia } from "../schemas/question-media";

/**
 * A printed test booklet: the cover, two columns per page with a rule between them, the subject
 * at the head of every page and the folio on the outer corner, as on the entrance-exam papers.
 *
 * Everything is measured in A3 millimetres (the paper the exam is printed on) through --u, so an
 * A4 copy is the same page reduced by 1/√2, exactly as a photocopier would.
 */

export type PaperSize = "A4" | "A3";
export type PaperKind = "questions" | "answers" | "solutions";
export type PaperSettings = {
  forecast?: ExamForecast;
  benchmarks?: Record<string, { year: string; mean: string; sd?: string; maxScore: string; source: string }>;
  course?: "medicine" | "mdeet";
  medicalPurpose?: MedicalPurpose;
  medicalSection?: MedicalSection;
  science?: "1" | "2";
  kind?: PaperKind;
  /** The line above the period on the cover. */
  title: string;
  /** "제 1 교시" */
  period: string;
  /** The subject shown on the cover and at the head of every page, e.g. 자연과학Ⅰ. */
  subject: string;
  /** Minutes; blank leaves the time line out. */
  minutes: string;
  cover: boolean;
  /** One question per column (room to work, as on the exam) or as many as fit. */
  spacious: boolean;
  size: PaperSize;
};

/** A question already turned into paper markup. */
export type PaperQuestion = { medicalSection?: MedicalSection; id: string; html: string; profile?: string; revision?: string; fingerprint?: string; points?: number };

const h = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "−", "⁼": "=", "⁽": "(", "⁾": ")", "ⁿ": "n" };
const SUB: Record<string, string> = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "−", "₌": "=", "₍": "(", "₎": ")", "ₒ": "o", "ₙ": "n", "ₓ": "x" };
const map = (table: Record<string, string>) => (run: string) => [...run].map((c) => table[c]).join("");

/**
 * Body text: bold for **…**, "않은" underlined in "옳지 않은" as the exam prints it, and the
 * Unicode super/subscripts set as raised digits of the paper's own typeface (the web font has no
 * glyphs for them, and borrowed ones sit at the wrong size).
 */
export function paperText(text: string) {
  // Escape first, then restore only attribute-free inline typography tags.
  // Never accept arbitrary HTML, event attributes, links, or embedded media.
  return h(text)
    .replace(/&lt;(\/?)(i|em|b|strong|sub|sup|u)\s*&gt;/gi, (_, slash: string, tag: string) => `<${slash}${tag.toLowerCase()}>`)
    .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ]+/g, (run) => `<sup>${map(SUP)(run)}</sup>`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₒₙₓ]+/g, (run) => `<sub>${map(SUB)(run)}</sub>`)
    .replace(/℃/g, '<span class="nb">°C</span>')
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(옳지\s*)(않은)/g, "$1<u>$2</u>")
    .replace(/\n/g, "<br>");
}

const ROMAN = /([ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ])/g;
const subjectMarkup = (subject: string) => h(subject).replace(ROMAN, '<span class="roman">$1</span>');

// ── Figures ──────────────────────────────────────────────────────────────────

let figureSerial = 0;
/** Inline an authored SVG so it is set in the paper's typeface; ids are made unique per figure. */
function inlineSvg(svg: string) {
  const prefix = "f" + ++figureSerial;
  let out = svg
    .replace(/<\?xml[^>]*>/g, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");
  const ids = [...new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))];
  for (const id of ids)
    out = out
      .split(`id="${id}"`).join(`id="${prefix}-${id}"`)
      .split(`#${id})`).join(`#${prefix}-${id})`)
      .split(`"#${id}"`).join(`"#${prefix}-${id}"`);
  const box = /viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*"/.exec(out);
  const width = box ? Number(box[1]) : 540;
  // About 0.2 mm (A3) per drawing unit: a 540-wide figure fills a column, small ones stay small.
  return out.replace(/<svg\b([^>]*)>/, (_, attrs: string) =>
    `<svg${attrs.replace(/\s(width|height)="[^"]*"/g, "").replace(/\sstyle="[^"]*"/g, "")} style="${h(/\sstyle="([^"]*)"/.exec(attrs)?.[1] || "")};width:min(100%, calc(var(--u) * ${(width * 0.2).toFixed(1)}));height:auto;font-family:inherit" aria-hidden="true">`);
}

const INK = { surface: "#ffffff", ink: "#000000", muted: "#000000", border: "#000000", primary: "#000000", secondary: "#000000", tertiary: "#000000" };

async function figure(item: Extract<QuestionMedia, { type: "diagram" }>) {
  if (item.src) return `<figure class="fig">${inlineSvg(await readText(item.src))}</figure>`;
  const index = await content.read<{ diagrams: { id: string; path: string }[] }>("diagrams/index.json");
  const entry = index.diagrams.find((d) => d.id === item.diagramRef);
  if (!entry) throw new Error("필수 그림 자료 누락");
  const doc = responsiveDiagram(parseDiagram(await content.read(entry.path), item.diagramRef), 420, 1);
  return `<figure class="fig">${inlineSvg(diagramSvg(doc, INK))}</figure>`;
}

function table(item: Extract<QuestionMedia, { type: "table" }>) {
  const head = item.columns.map((c) => `<th>${paperText(c.label + (c.unit ? ` (${c.unit})` : ""))}</th>`).join("");
  const rows = item.rows.map((r) => `<tr>${r.cells.map((cell) => `<td>${paperText(String(cell ?? ""))}</td>`).join("")}</tr>`).join("");
  return `<div class="tbl"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

// ── Question text ────────────────────────────────────────────────────────────

const LEAD = /(것은|것만을[^?]*|값은|무엇인가|옳은가|\S)\?\s*(\(단[\s\S]*\))?\s*(\[\d+점\])?\s*$/;

type Line = { kind: "bullet" | "step" | "label" | "text"; mark?: string; text: string } | { kind: "gap" } | { kind: "media"; html: string };

/** Splits a prompt into the stem's opening, the data lines, the <보기> lines and the question. */
export function parsePrompt(prompt: string) {
  const paragraphs = prompt.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  let leadIndex = -1;
  for (let i = paragraphs.length - 1; i >= 0; i--)
    if (LEAD.test(paragraphs[i]) && !/^<\s*보\s*기\s*>/.test(paragraphs[i])) { leadIndex = i; break; }
  const lead = leadIndex >= 0 ? paragraphs[leadIndex] : "";
  const bogi: string[] = [];
  const body: string[] = [];
  paragraphs.forEach((p, i) => {
    if (i === leadIndex) return;
    if (/^<\s*보\s*기\s*>/.test(p)) bogi.push(...p.split("\n").slice(1).map((l) => l.trim()).filter(Boolean));
    else body.push(p);
  });
  const [first = "", ...more] = body;
  const firstLines = first.split("\n");
  const intro = firstLines[0]?.trim() || "";
  const material: Line[] = [];
  const push = (paragraph: string) => {
    const lines = paragraph.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;
    if (material.length) material.push({ kind: "gap" });
    for (const line of lines) {
      let m: RegExpExecArray | null;
      if ((m = /^([◦○•])\s*(.*)$/.exec(line))) material.push({ kind: "bullet", mark: "◦", text: m[2] });
      else if ((m = /^(\([가-힣A-Za-z0-9]\))\s*(.*)$/.exec(line))) material.push({ kind: "step", mark: m[1], text: m[2] });
      else if (/^<[^<>]{1,12}>$/.test(line)) material.push({ kind: "label", text: line });
      else material.push({ kind: "text", text: line });
    }
  };
  push(firstLines.slice(1).join("\n"));
  more.forEach(push);
  return { intro: leadIndex === 0 && !body.length ? "" : intro, material, bogi, lead };
}

function lineHTML(line: Line) {
  switch (line.kind) {
    case "gap": return '<div class="gap"></div>';
    case "media": return line.html;
    case "label": return `<p class="label">${h(line.text)}</p>`;
    case "text": return `<p class="para">${paperText(line.text)}</p>`;
    case "bullet": return `<p class="hang"><span class="mk dot" aria-label="◦"></span><span>${paperText(line.text)}</span></p>`;
    default: return `<p class="hang step"><span class="mk">${h(line.mark)}</span><span>${paperText(line.text)}</span></p>`;
  }
}

function optionsHTML(q: DisplayQuestion) {
  const marks = ["①", "②", "③", "④", "⑤", "⑥", "⑦"];
  // Short answers (ㄱ, ㄴ / numbers) sit on one line at even tab stops; sentences get a line each.
  const short = q.options.every((o) => o.text.length <= 8 && !o.text.includes("\n"))
    && q.options.reduce((sum, o) => sum + [...o.text].reduce((n, c) => n + (/^[\x00-\x7F]$/.test(c) ? .55 : 1), 0), 0) <= 16;
  return `<div class="opts ${short ? "row" : "list"}">${q.options.map((o, i) => `<p><span class="mk">${marks[i] || i + 1}</span><span>${paperText(o.text)}</span></p>`).join("")}</div>`;
}

function bogiHTML(lines: string[]) {
  return `<div class="bogi"><span class="bogi-title">&lt;보 기&gt;</span>${lines.map((l) => {
    const m = /^([ㄱ-ㅎ]\.)\s*(.*)$/.exec(l);
    return m ? `<p class="hang"><span class="mk">${h(m[1])}</span><span>${paperText(m[2])}</span></p>` : `<p class="para">${paperText(l)}</p>`;
  }).join("")}</div>`;
}

const strip = (markup: string) =>
  markup
    .replace(/<details[\s\S]*?<\/details>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");

async function legacyBody(q: DisplayQuestion) {
  const { intro, material, bogi, lead } = parsePrompt(q.prompt);
  const items = (q.media?.items || []).filter((m) => m.stage === "question");
  const figures: string[] = [], tables: string[] = [];
  for (const item of items) {
    if (item.type === "diagram") figures.push(await figure(item));
    else if (item.type === "table") tables.push(table(item));
  }
  const textLines = material.filter((l) => l.kind !== "gap");
  const boxed = textLines.length > 0 || /^다음은/.test(intro);
  let parts = "";
  if (boxed) {
    // A figure follows the line that mentions it (or opens the box); a table follows the line
    // that mentions a 표 (or closes the box) — the order the exam reads in.
    const lines = [...material];
    const mentions = (pattern: RegExp) => lines.findIndex((l) => "text" in l && pattern.test(l.text));
    let figureAt = mentions(/그림/);
    figures.forEach((html) => {
      if (figureAt >= 0) lines.splice(++figureAt, 0, { kind: "media", html });
      else lines.unshift({ kind: "media", html });
    });
    let tableAt = mentions(/표[는와에의를가]|\s표\s|^표/);
    tables.forEach((html) => {
      if (tableAt >= 0) lines.splice(++tableAt, 0, { kind: "media", html });
      else lines.push({ kind: "media", html });
    });
    parts += `<div class="box">${lines.map(lineHTML).join("")}</div>`;
  } else {
    parts += figures.join("") + tables.join("");
  }
  return { intro, parts, lead, bogi };
}

async function v2Body(q: DisplayQuestion) {
  await prepareEvidence(q.evidence);
  const markup = q.evidence.map((e, i) => strip(q.presentation?.evidenceMarkup[i] ?? renderEvidence(e)));
  if (markup.some(m => !/<(?:svg|table|img)\b/i.test(m) && !m.replace(/<[^>]*>/g, "").trim()))
    throw new Error("필수 문항 자료가 비어 있습니다.");
  if (!q.leadIn.trim()) throw new Error("문항 발문이 없습니다.");
  return {
    intro: q.presentation?.displayStem ?? q.prompt,
    parts: markup.map((m) => `<div class="evidence">${m}</div>`).join(""),
    lead: q.leadIn,
    bogi: [] as string[],
  };
}

/** One question as it is set on the paper; the number is filled in when the paper is laid out. */
export async function paperQuestion(id: string): Promise<PaperQuestion> {
  const q = await loadQuestion(id);
  if (q.options.length !== 5) throw new Error("시험지 문항은 선지 5개가 필요합니다.");
  const issue = paperIssue(q, parsePrompt(q.prompt).material.some(line => line.kind !== "gap"));
  if (issue) throw new Error(issue);
  const { intro, parts, lead, bogi } = q.format === "v2" ? await v2Body(q) : await legacyBody(q);
  const printedPoints = /\[(\d+)점\]\s*$/.exec(lead);
  const score = questionPoints(q);
  const points = printedPoints?.[1] || (q.profile.startsWith("mdeet") && score !== 4 ? String(score) : "");
  const leadText = lead.replace(/\s*\[\d+점\]\s*$/, "");
  const html =
    `<article class="q" data-paper-id="${h(id)}"><b class="no"></b>` +
    (intro ? `<p class="stem">${paperText(intro)}</p>` : "") +
    parts +
    (leadText ? `<p class="lead">${paperText(leadText)}${points ? ` <span class="pts">[${points}점]</span>` : ""}</p>` : "") +
    (bogi.length ? bogiHTML(bogi) : "") +
    optionsHTML(q) +
    (q.presentation?.notes.length ? `<aside class="paper-source-notes">${q.presentation.notes.map(note=>`<p>${paperText(note.text)}${(note.links || []).filter(link=>safeNoteLink(link.href)).map(link=>` <a href="${h(link.href)}">${h(link.label)}</a>`).join("")}</p>`).join("")}</aside>` : "") +
    `</article>`;
  return { medicalSection: medicalSectionOf((await getCatalog()).questions.find(entry=>entry.id===id) || {}), id, html, profile: q.profile, revision: q.revision, fingerprint: q.fingerprint, points: questionPoints(q) };
}

// ── The paper ────────────────────────────────────────────────────────────────

const FONTS =
  "https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Nanum+Gothic:wght@400;700;800&family=Nanum+Myeongjo:wght@400;700;800&family=Tinos:ital,wght@1,700&display=block";

export const PAPER_CSS = `
:root { --u: 1mm; --body-size: 4.1; --table-size: 3.45; --ink: #000; color-scheme: light }
:root[data-size="A4"] { --u: 0.70711mm }
/* Paper dimensions already scale the text. Mobile WebKit must not independently
   inflate a long explanation paragraph after pagination or preview zoom. */
* { box-sizing: border-box; -webkit-text-size-adjust: none !important; text-size-adjust: none !important }
html, body { margin: 0; background: #eceef0; color: #000 }
body { font-family: 'Nanum Myeongjo', 'AppleMyungjo', 'Batang', serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; -webkit-text-size-adjust: none }
#src { position: absolute; left: -10000px; top: 0; visibility: hidden }
.pages { display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 24px 0 32px }
.page { position: relative; width: calc(var(--u) * 297); height: calc(var(--u) * 420); background: #fff; overflow: hidden; box-shadow: 0 1px 3px rgb(0 0 0 / .08), 0 8px 28px rgb(0 0 0 / .08); flex: none }
.inner { position: absolute; left: calc(var(--u) * 31); right: calc(var(--u) * 31); top: calc(var(--u) * 30); bottom: calc(var(--u) * 35); display: flex; flex-direction: column }

/* Head of a page: folio on the outer corner, the subject in the middle, a rule beneath. */
.head { position: relative; flex: none; height: calc(var(--u) * 21); border-bottom: calc(var(--u) * 0.45) solid #000 }
.folio { position: absolute; bottom: calc(var(--u) * 2.4); font-family: Tinos, 'Times New Roman', serif; font-style: italic; font-weight: 700; font-size: calc(var(--u) * 12.5); line-height: 1 }
.even .head .folio { left: 0 } .odd .head .folio { right: 0 }
.subject { position: absolute; left: 0; right: 0; bottom: calc(var(--u) * 3.1); text-align: center; font-family: 'Black Han Sans', 'Nanum Gothic', sans-serif; font-size: calc(var(--u) * 8.2); line-height: 1; letter-spacing: .02em }
.roman { font-family: 'Nanum Myeongjo', serif; font-weight: 400; margin-left: .18em }

/* Two columns, a hairline between them, a rule at the foot. */
.cols { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; border-bottom: calc(var(--u) * 0.35) solid #000 }
.col { position: relative; min-width: 0; min-height: 0; padding: calc(var(--u) * 5.2) calc(var(--u) * 4.8) 0 0; overflow: hidden }
.col + .col { padding: calc(var(--u) * 5.2) 0 0 calc(var(--u) * 5); border-left: calc(var(--u) * 0.3) solid #000 }

/* Reserve a number column plus a separate gap, including for two-digit numbers. */
.q { position: relative; padding: 0 0 calc(var(--u) * 9) 2.4em; font-size: calc(var(--u) * var(--body-size)); line-height: 1.65; letter-spacing: -.035em; word-break: keep-all; overflow-wrap: anywhere; text-align: justify }
.q p { margin: 0 }
.q, .q * { break-before: auto !important; break-after: auto !important; break-inside: auto !important; page-break-before: auto !important; page-break-after: auto !important; page-break-inside: auto !important }
.q .no { position: absolute; left: 0; top: 0; width: 1.8em; text-align: right; white-space: nowrap; font-weight: 800; letter-spacing: 0; font-variant-numeric: tabular-nums }
.q .stem + .box, .q .stem + .fig, .q .stem + .tbl, .q .stem + .evidence { margin-top: calc(var(--u) * 3.4) }
.q u { text-underline-offset: .18em; text-decoration-thickness: .06em }
.box { border: calc(var(--u) * 0.3) solid #000; padding: calc(var(--u) * 2.8) calc(var(--u) * 3.2); margin: calc(var(--u) * 3) 0 calc(var(--u) * 4) }
.hang { display: flex; gap: calc(var(--u) * 1.2) }
.hang .mk { flex: none }
.hang > span:last-child { flex: 1; min-width: 0 }
.mk.dot { width: calc(var(--u) * 1.75); height: calc(var(--u) * 1.75); margin: calc(var(--u) * 2) calc(var(--u) * .5) 0 0; border: calc(var(--u) * 0.28) solid #000; border-radius: 50% }
.q sup, .q sub { position: relative; font-size: .66em; line-height: 0; vertical-align: baseline; letter-spacing: 0 }
.q sup { top: -.5em } .q sub { bottom: -.22em }
.nb { white-space: nowrap; letter-spacing: -.02em }
.label { margin-top: calc(var(--u) * .6) }
.gap { height: calc(var(--u) * 3.2) }
.fig { margin: calc(var(--u) * 2.6) 0; text-align: center; break-inside: avoid }
.fig svg { display: inline-block; max-width: 100%; color: #000; font-family: inherit }
.tbl { margin: calc(var(--u) * 2.6) 0; display: flex; justify-content: center }
.tbl table, .evidence table { border-collapse: collapse; font-size: calc(var(--u) * var(--table-size)); line-height: 1.5; letter-spacing: -.03em; max-width: 100% }
.tbl th, .tbl td, .evidence th, .evidence td { border: calc(var(--u) * 0.3) solid #000; padding: calc(var(--u) * 1.1) calc(var(--u) * 2.6); text-align: center; vertical-align: middle; font-weight: 400; background: none !important; color: #000 !important }
.evidence { margin: calc(var(--u) * 3) 0; font-family: inherit }
.evidence .dataset-evidence, .evidence .evidence { margin: 0; padding: 0; background: none; color: #000; font: inherit }
.evidence table { width: 100% }
/* Dataset tables carry screen-specific class rules. Anchor typography on the table itself,
   then style cells and their inline content separately: blanket table-descendant inheritance
   would override cell sizes and let the dataset's 12–13px table font leak back in. */
.q .evidence div, .q .evidence figure, .q .evidence section { border: 0 !important; box-shadow: none !important; background: none !important; border-radius: 0 !important }
.q .evidence table { font-family: inherit !important; font-size: calc(var(--u) * var(--table-size)) !important; line-height: 1.5 !important; letter-spacing: -.03em !important; table-layout: auto !important; border-collapse: collapse !important; border: 0 !important; margin: 0 auto !important }
.q .evidence th, .q .evidence td { font-family: inherit !important; font-size: calc(var(--u) * var(--table-size)) !important; font-weight: 400 !important; line-height: 1.5 !important; letter-spacing: -.03em !important; padding: calc(var(--u) * 1.1) calc(var(--u) * 2.4) !important; border: calc(var(--u) * 0.3) solid #000 !important; text-align: center !important; vertical-align: middle !important; height: auto !important; width: auto !important }
.q .evidence p, .q .evidence li { font-family: inherit !important; font-size: inherit !important; line-height: 1.65 !important }
.q .evidence figcaption { font-family: inherit !important; font-size: calc(var(--u) * var(--table-size)) !important; line-height: 1.5 !important }
.q .evidence table :where(th, td) *, .q .evidence p *, .q .evidence li * { font-family: inherit !important; font-size: inherit !important }
.q .evidence :is(table, p, li) :is(sup, sub) { font-size: .66em !important; line-height: 0 !important }
.q .evidence svg { max-width: 100%; height: auto }
.evidence img { max-width: 100%; height: auto }
.lead { margin-top: calc(var(--u) * 4.2) }
.box + .lead, .fig + .lead, .tbl + .lead, .evidence + .lead { margin-top: calc(var(--u) * 4.2) }
.pts { float: right; margin-left: calc(var(--u) * 2) }

/* <보 기>: the title sits on the top rule. */
.bogi { position: relative; border: calc(var(--u) * 0.3) solid #000; padding: calc(var(--u) * 3.6) calc(var(--u) * 3.2) calc(var(--u) * 2.4); margin: calc(var(--u) * 5) 0 calc(var(--u) * 3.6) }
.bogi-title { position: absolute; top: 0; left: 50%; transform: translate(-50%, -54%); background: #fff; padding: 0 calc(var(--u) * 1.4); line-height: 1; letter-spacing: .05em; white-space: nowrap }
.opts { margin-top: calc(var(--u) * 3.6) }
.opts.row { display: grid; grid-template-columns: repeat(5, 1fr) }
.opts.row p { display: flex; gap: calc(var(--u) * 1.6); white-space: nowrap; letter-spacing: -.02em }
.opts.list p { display: flex; gap: calc(var(--u) * 1.4) }
.opts.list p + p { margin-top: calc(var(--u) * .6) }
.opts .mk { flex: none }

/* The cover. */
.cover .inner { top: calc(var(--u) * 33) }
.cv-title { text-align: center; font-size: calc(var(--u) * 6.4); font-weight: 700; letter-spacing: .02em; line-height: 1 }
.cv-row1 { position: relative; height: calc(var(--u) * 15); margin-top: calc(var(--u) * 9) }
.cv-period { position: absolute; left: calc(var(--u) * 4); bottom: calc(var(--u) * 2); font-weight: 800; font-size: calc(var(--u) * 7.6); line-height: 1; letter-spacing: -.01em }
.cv-subject { position: absolute; left: 0; right: 0; bottom: calc(var(--u) * 1); text-align: center; font-family: 'Black Han Sans', 'Nanum Gothic', sans-serif; font-size: calc(var(--u) * 12.4); line-height: 1; letter-spacing: .14em }
.cv-subject .roman { font-size: .92em; margin-left: .3em; letter-spacing: 0 }
.cv-row2 { position: relative; display: flex; align-items: flex-end; height: calc(var(--u) * 17); padding-bottom: calc(var(--u) * 2.6); border-bottom: calc(var(--u) * 0.45) solid #000; font-family: 'Nanum Gothic', sans-serif; font-weight: 800; font-size: calc(var(--u) * 5) }
.cv-name { display: flex; align-items: flex-end; gap: calc(var(--u) * 2); width: calc(var(--u) * 106) }
.cv-line { width: calc(var(--u) * 48); border-bottom: calc(var(--u) * 0.25) solid #000; margin-bottom: calc(var(--u) * .6) }
.cv-number { display: flex; align-items: flex-end; gap: calc(var(--u) * 2) }
.cv-boxes { display: flex }
.cv-boxes i { width: calc(var(--u) * 7.4); height: calc(var(--u) * 9.4); border: calc(var(--u) * 0.3) solid #000 }
.cv-boxes i + i { border-left: 0 }
.cv-dash { align-self: center; width: calc(var(--u) * 3.2); height: calc(var(--u) * 0.35); margin: calc(var(--u) * 4) calc(var(--u) * 2.4) 0; background: #000 }
.cover .folio { position: absolute; right: calc(var(--u) * 1); bottom: calc(var(--u) * 2.4); font-size: calc(var(--u) * 14) }
.cv-notes { list-style: none; margin: 0; padding: calc(var(--u) * 4.6) 0 calc(var(--u) * 6); border-bottom: calc(var(--u) * 0.35) solid #000; font-family: 'Nanum Gothic', sans-serif; font-size: calc(var(--u) * 3.35); line-height: 1.5; letter-spacing: -.02em }
.cv-notes li { display: flex; gap: calc(var(--u) * 2.4); padding-left: calc(var(--u) * 1) }
.cv-notes li + li { margin-top: calc(var(--u) * 4.1) }
.cv-notes b { font-weight: 800 }

/* The last page closes with the reminder to check the answer sheet. */
.check { word-break: keep-all; position: absolute; left: calc(var(--u) * 5); right: 0; bottom: calc(var(--u) * 3); font-family: 'Nanum Gothic', sans-serif; font-weight: 800; font-size: calc(var(--u) * 3.3); line-height: 1.6 }
.paper-note-ref { position:absolute; left:3em; top:-.2em; color:inherit; font-size:.65em; text-decoration:none; line-height:1 }
.notice-body { flex:1; min-height:0; padding-top:calc(var(--u)*6); font-size:calc(var(--u)*3.8); line-height:1.75; overflow-wrap:anywhere }
.notice-body h2 { font-size:calc(var(--u)*5); margin:0 0 calc(var(--u)*5) }
.notice-body p { margin:0 }
.notice-entry { display:grid; grid-template-columns:calc(var(--u)*17) 1fr; gap:calc(var(--u)*3); margin:calc(var(--u)*4) 0; break-inside:avoid }
.notice-entry b { font-weight:700 }
.notice-entry a { color:inherit; text-decoration:underline }
.notice-url { font-size:.85em; overflow-wrap:anywhere }
.notice-rights { padding-top:calc(var(--u)*5); border-top:calc(var(--u)*.2) solid #aaa }
.notice-copyright { padding-top:calc(var(--u)*4); font-size:calc(var(--u)*3.5) }
.check p { margin: 0 }
.check p + p { margin-top:calc(var(--u)*2) }

.science-reference { margin-top: calc(var(--u) * 6); font-size: calc(var(--u) * 3.5); line-height: 1.5 }
.science-reference h2 { font-family: 'Nanum Gothic', sans-serif; font-size: calc(var(--u) * 4.2); text-align: center; margin: calc(var(--u) * 4) 0 calc(var(--u) * 2.5) }
.reference-intro { margin: 0 0 calc(var(--u) * 3) }
.constants { display: grid; grid-template-columns: 1fr 1fr; border: calc(var(--u) * .3) solid; font-size: calc(var(--u) * 3.3) }
.constants dl { margin: 0; padding: calc(var(--u) * 3) calc(var(--u) * 4) }
.constants dl > div { display: grid; grid-template-columns: 1.6fr .4fr 1.5fr; align-items: baseline; gap: calc(var(--u) * 1); margin: calc(var(--u) * 1.4) 0 }
.constants dd { margin: 0; white-space: nowrap }
.constants sub, .constants sup { font-size: .65em; line-height: 0 }
.constant-right { border-left: calc(var(--u) * .15) solid }
.constant-right p { text-align: center; margin: 0 0 calc(var(--u) * 3) }
.fraction { display: inline-flex; vertical-align: middle; flex-direction: column; text-align: center; line-height: 1.25 }
.fraction > span:first-child { border-bottom: calc(var(--u) * .15) solid }
.periodic { width: 100%; border-collapse: collapse; table-layout: fixed; font-family: 'Nanum Gothic', sans-serif; font-size: calc(var(--u) * 3); line-height: 1.25 }
.periodic td, .periodic th { border: calc(var(--u) * .15) solid #000; text-align: center; padding: calc(var(--u) * .6) 0; height: calc(var(--u) * 12); font-weight: 400 }
.periodic td > span { display: block; white-space: nowrap }
.periodic td small { font-size: .55em; vertical-align: baseline; margin-right: .08em }
.periodic thead th { height: calc(var(--u) * 10) }
.periodic th:first-child, .periodic th:last-child { width: calc(var(--u) * 14) }
.periodic .periodic-gap { border: 0 }
.periodic.series { width: 78%; margin: calc(var(--u) * 5) auto 0; font-size: calc(var(--u) * 2.8) }
.periodic.series th:first-child { width: calc(var(--u) * 23) }
.periodic.series td { height: calc(var(--u) * 12) }
:root[data-kind="solutions"] .q { font-size: calc(var(--u) * 3.8); line-height: 1.75 }
.q.answer-entry { padding-left: 0; text-align: left; letter-spacing: -.025em }
.solution-head { display: flex; align-items: center; justify-content: space-between; gap: calc(var(--u) * 3); border-bottom: calc(var(--u) * .25) solid #555; padding: 0 0 calc(var(--u) * 2.2); margin-bottom: calc(var(--u) * 4) }
.q .solution-head .no { position: static; width: auto; text-align: left; font-family: 'Nanum Gothic', sans-serif; font-size: 1.25em; font-weight: 800 }
.answer-line { display: inline-flex; align-items: center; gap: calc(var(--u) * 2); white-space: nowrap; font-family: 'Nanum Gothic', sans-serif }
.answer-label { font-size: .78em; letter-spacing: .08em; color: #444 }
.answer-line strong { font-size: 1.1em; font-weight: 700 }
.answer-entry h3 { font-family: 'Nanum Gothic', sans-serif; font-size: .85em; font-weight: 700; margin: 0 0 calc(var(--u) * 2); color: #333 }
.solution-summary { margin-bottom: calc(var(--u) * 5) }
.answer-entry .solution-summary > p, .answer-entry .answer-option > div { font-size: inherit; line-height: inherit }
.answer-options { border-top: calc(var(--u) * .2) solid #bbb; padding-top: calc(var(--u) * 3) }
.answer-option { display: flex; align-items: baseline; gap: calc(var(--u) * 1.8); margin-top: calc(var(--u) * 3); break-inside: avoid }
.answer-option .option-number { flex: 0 0 1.2em }
.answer-option > div { flex: 1; min-width: 0 }
.answer-option b { font-weight: 700 }
.answer-option p { margin-top: calc(var(--u) * .8) }
.answer-missing { color: #555; font-size: .9em }
:root[data-kind="answers"] .q { padding-bottom: calc(var(--u) * 4) }
:root[data-kind="answers"] .solution-head { margin-bottom: 0; padding: calc(var(--u) * 2) 0; border-bottom-color: #bbb }


@media print {
  html, body { background: #fff }
  .pages { display: block; padding: 0; gap: 0 }
  .page { box-shadow: none; break-after: page; page-break-after: always }
  .page:last-child { break-after: auto; page-break-after: auto }
}
`;

export function paperDocument(questions: PaperQuestion[], settings: PaperSettings) {
  settings = resolvePaperSettings(settings);
  if (settings.course === "mdeet" && questions.some(q => !matchesScience(q, settings.science || "1")))
    throw new Error("선택한 자연과학 과목과 다른 문항이 포함되어 있습니다.");
  if (settings.course === "medicine" && settings.medicalPurpose && questions.some(q => !matchesPurpose(q, settings.medicalPurpose!)))
    throw new Error("시험 목적과 다른 유형의 문항이 포함되어 있습니다. 문항을 다시 선택해 주세요.");
  const title = [settings.title, settings.subject, settings.kind === "answers" ? "정답지" : settings.kind === "solutions" ? "정답 및 해설" : "문제지"].filter(Boolean).join(" ");
  const sheet = settings.size === "A3" ? "297mm 420mm" : "210mm 297mm";
  if(settings.course === "medicine" && settings.medicalPurpose === "kmle" && settings.medicalSection && settings.medicalSection !== "all" && questions.some(q=>q.medicalSection!==settings.medicalSection))
    throw new Error("선택한 국시 과목과 문항 구성이 다릅니다.");
  return `<!doctype html><html lang="ko" data-kind="${settings.kind || "questions"}" data-size="${settings.size}" style="--sheet:${sheet}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title || "문제지")}</title><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${FONTS}"><style>${paperEvidenceCSS(extensionCSS)}${PAPER_CSS}${FORECAST_CSS}${PDF_COPYRIGHT_CSS}.forecast-page .forecast-report{font-size:calc(var(--u)*4.6)}.forecast-page .forecast-report h2{font-size:calc(var(--u)*6.5);margin-bottom:calc(var(--u)*4)}.forecast-page .forecast-report svg{width:100%;height:auto;max-height:none}.forecast-page .forecast-metrics dd{font-size:calc(var(--u)*7)}.forecast-page .forecast-metrics dt,.forecast-page .forecast-note,.forecast-page .forecast-comparison{font-size:calc(var(--u)*4)}.forecast-page .forecast-bands{font-size:calc(var(--u)*4.9)}.forecast-page .forecast-bands th,.forecast-page .forecast-bands td{padding:calc(var(--u)*3.2) calc(var(--u)*2)}.forecast-page .forecast-footnote{font-size:calc(var(--u)*3.6)}@page{size:${sheet};margin:0}</style><style id="fit"></style></head><body><div id="src">${questions.map((q) => q.html).join("")}</div><main class="pages" id="pages"></main></body></html>`;
}

// ── Laying the questions onto pages ──────────────────────────────────────────

function el(doc: Document, tag: string, className?: string, html?: string) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function questionPage(doc: Document, settings: PaperSettings, folio: number) {
  const page = el(doc, "section", `page ${folio % 2 ? "odd" : "even"}`);
  const inner = el(doc, "div", "inner");
  const head = el(doc, "header", "head", `<span class="folio">${folio}</span><span class="subject">${subjectMarkup(settings.subject)}${settings.kind === "answers" ? " · 정답" : settings.kind === "solutions" ? " · 정답 및 해설" : ""}</span>`);
  const cols = el(doc, "div", "cols", '<div class="col"></div><div class="col"></div>');
  inner.append(head, cols);
  page.append(inner);
  return page;
}

function coverPage(doc: Document, settings: PaperSettings, count: number) {
  const page = el(doc, "section", "page cover odd");
  const exam = settings.course === "mdeet" ? mdeetSpec(settings.science) : undefined;
  const notes = [
    ...(settings.course === "medicine" ? [settings.medicalPurpose === "kmle" ? "자체 제작 국시형 학습문항으로 구성한 연습용 시험지입니다." : settings.medicalPurpose === "school" ? "기초·임상의학 내신 학습을 위한 자체 제작 문항입니다." : "여러 출제 유형을 함께 구성한 의학 종합 학습지입니다."] : []),
    "검사가 시작되기 전에 문제지를 넘기지 마십시오." + (exam ? " 문항을 미리 볼 경우 부정행위에 해당될 수 있습니다." : ""),
    `이 문제지는 <b>${count}문항</b>으로 구성되어 있습니다. 검사가 시작되면 문항 수를 확인하십시오.`,
    ...(exam ? ["배점이 <b>3점</b>과 <b>5점</b>인 문항에는 배점이 표시되어 있습니다. 나머지 문항은 <b>4점</b>입니다."] : []),
    "문제지에 성명과 수험 번호를 정확히 표기하십시오.",
    "답안지에 수험 번호와 답을 표기할 때에는 답안지 우측에 있는 ‘답안지 작성 시 반드시 지켜야 하는 사항’에 따라 표기하십시오.",
    ...(Number(settings.minutes) > 0 ? [`시험 시간은 <b>${exam ? exam.time + " (" : ""}${Math.round(Number(settings.minutes))}분${exam ? ")" : ""}</b>입니다.`] : []),
  ];
  page.innerHTML = `<div class="inner">
    <div class="cv-title">${h(settings.title)}</div>
    <div class="cv-row1">${settings.period.trim() ? `<span class="cv-period">제 ${h(settings.period.trim())} 교시</span>` : ""}<span class="cv-subject">${subjectMarkup(settings.subject)}</span></div>
    <div class="cv-row2">
      <span class="cv-name">성 명 :<span class="cv-line"></span></span>
      <span class="cv-number">수험 번호 :<span class="cv-boxes"><i></i><i></i></span><span class="cv-dash" aria-label="－"></span><span class="cv-boxes"><i></i><i></i><i></i><i></i><i></i></span></span>
      <span class="folio">1</span>
    </div>
    <ul class="cv-notes">${notes.map((n) => `<li><span>◦</span><span>${n}</span></li>`).join("")}</ul>
    ${exam && settings.science === "2" ? scienceReference() : ""}
  </div>`;
  return page;
}

/**
 * Moves the questions from the hidden source into pages. Run after the fonts are in, since the
 * heights depend on them. A question taller than a column is reduced to fit it.
 */
export function layoutPaper(doc: Document, settings: PaperSettings) {
  settings = resolvePaperSettings(settings);
  // Measure in paper pixels, not the preview's zoomed screen pixels.
  const fitStyle = doc.getElementById("fit");
  const previewFit = fitStyle?.textContent || "";
  if (fitStyle) fitStyle.textContent = "";
  const src = doc.getElementById("src")!;
  const pages = doc.getElementById("pages")!;
  const questions = [...src.querySelectorAll<HTMLElement>("article.q"), ...pages.querySelectorAll<HTMLElement>("article.q")];
  const notices = collectPaperNotices(doc, questions);
  const expected = questions.map(snapshotQuestion);
  pages.innerHTML = "";

  doc.querySelectorAll<SVGSVGElement>(".fig svg").forEach((svg) => {
    try {
      const box = svg.getBBox(), view = svg.viewBox.baseVal;
      if (!view || !view.width || !box.width) return;
      const x0 = Math.min(view.x, box.x - 2), y0 = Math.min(view.y, box.y - 2);
      const x1 = Math.max(view.x + view.width, box.x + box.width + 2), y1 = Math.max(view.y + view.height, box.y + box.height + 2);
      if (x0 < view.x || y0 < view.y || x1 > view.x + view.width || y1 > view.y + view.height)
        svg.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
    } catch {}
  });
  const probe = questionPage(doc, settings, 2);
  pages.append(probe);
  const [column, otherColumn] = probe.querySelectorAll<HTMLElement>(".col");
  const style = doc.defaultView!.getComputedStyle(column);
  const height = column.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // Reserve an additional 18mm (A3) between rows, beyond the question's 9mm end margin.
  // Measuring in the page's own units keeps A4 and preview scaling proportional.
  const rowGap = parseFloat(style.paddingTop) * (18 / 5.2);
  const measured = questions.map((q, i) => {
    q.style.zoom = "";
    q.style.marginTop = "";
    q.querySelector(".no")!.textContent = `${i + 1}.`;
    column.append(q);
    const leftHeight = q.getBoundingClientRect().height;
    otherColumn.append(q);
    return Math.max(leftHeight, q.getBoundingClientRect().height);
  });
  probe.remove();

  const sizes = measured.map((size, i) => {
    if (size > height) {
      questions[i].style.zoom = String(Math.floor((height / size) * 1000) / 1000);
      return height;
    }
    return size;
  });
  const plan = paginateQuestions(sizes, height, settings.spacious,
    !settings.kind || settings.kind === "questions"
      ? { rowGap, maxPerPage: 4, pairedRows: true }
      : {},
  );

  let folio = 0;
  if (settings.kind && settings.kind !== "questions" && settings.forecast) {
    const forecast=settings.forecast;
    const groups=forecast.status==='forecast'||forecast.status==='separate-populations' ? forecast.groups : [];
    for (const group of groups.length ? groups : [undefined]) {
      const page=el(doc,"section","page forecast-page");
      const inner=el(doc,"div","inner forecast-report",`<h2>시험 분석</h2>${forecastOverview(forecast)}${group ? forecastGroupMarkup(group) : ''}<p class="forecast-footnote">문항 난이도로 예상한 결과이며, 실제 성적과 차이가 있을 수 있습니다.</p>`);
      page.append(inner); pages.append(page); folio++;
    }
  } else if (settings.cover) { pages.append(coverPage(doc, settings, questions.length)); folio++; }
  let last: HTMLElement | undefined;
  for (const placement of plan.length ? plan : [{ left: [], right: [] }]) {
    const page = questionPage(doc, settings, ++folio);
    pages.append(page);
    const [left, right] = page.querySelectorAll<HTMLElement>(".col");
    for (const [col, items] of [[left, placement.left], [right, placement.right]] as const) {
      const padding = doc.defaultView!.getComputedStyle(col);
      for (const item of items) {
        // Position the unscaled slot rather than the question: zoom must not move its baseline.
        const slot = el(doc, "div", "slot");
        slot.style.position = "absolute";
        slot.style.top = `${parseFloat(padding.paddingTop) + item.top}px`;
        slot.style.left = padding.paddingLeft;
        slot.style.right = padding.paddingRight;
        slot.append(questions[item.index]);
        col.append(slot);
      }
    }
    last = right;
  }
  if (!settings.kind || settings.kind === "questions") {
    const reminder = "문제지와 답안지의 해당란에 필요한 내용을 정확하게 표기했는지 확인하십시오.";
    if(notices.length) {
      let body: HTMLElement;
      const nextNoticePage=()=>{
        const page=questionPage(doc,settings,++folio);page.classList.add('notice-page');
        page.querySelector('.cols')!.remove();
        body=el(doc,'div','notice-body','<h2>확인 사항</h2>');page.querySelector('.inner')!.append(body);pages.append(page);
      };
      nextNoticePage();
      const append=(node: HTMLElement)=>{
        body!.append(node);
        if(body!.scrollHeight>body!.clientHeight+1){node.remove();nextNoticePage();body!.append(node);}
        if(body!.scrollHeight>body!.clientHeight+1)throw new Error('자료 안내가 인쇄 영역을 초과합니다.');
      };
      append(el(doc,'p','notice-reminder',reminder));
      let previous=0;
      for(const note of notices){
        const entry=el(doc,'div','notice-entry',`<b>${note.number}번 *</b><p>${note.html}</p>`);
        if(previous!==note.number)entry.id=`paper-notice-${note.number}`;
        append(entry);previous=note.number;
      }
      append(el(doc,'p','notice-rights','외부 자료의 저작권과 이용 조건은 위 출처·라이선스 표기를 따릅니다.'));
      append(el(doc,'div','notice-copyright',pdfCopyrightMarkup('exam')));
      if(pages.querySelectorAll('.notice-entry').length!==notices.length)throw new Error('자료 안내 누락');
    } else if(last) {
      const check=el(doc,'div','check',`<p>* 확인 사항</p><p>${reminder}</p>${pdfCopyrightMarkup('exam')}`);last.append(check);
      const room=last.getBoundingClientRect().bottom-check.getBoundingClientRect().height;
      const content=[...last.querySelectorAll<HTMLElement>('article.q')].reduce((bottom,q)=>Math.max(bottom,q.getBoundingClientRect().bottom),0);
      if(content>room-8){check.remove();const page=questionPage(doc,settings,++folio);page.querySelectorAll('.col')[1].append(check);pages.append(page);}
    }
  }
  // Use remaining space on the final sheet; reserve a new sheet only when it would overlap content.
  if(!pages.querySelector('.pdf-copyright')) {
  const finalPage=pages.lastElementChild as HTMLElement|null;
  const rights=el(doc,'div','paper-copyright',pdfCopyrightMarkup('exam'));
  rights.style.cssText='position:absolute;bottom:0;left:0;right:0;background:#fff;z-index:1';
  finalPage?.querySelector('.inner')?.append(rights);
  const occupied=finalPage ? [...finalPage.querySelectorAll<HTMLElement>('article.q,.check,.notice-body>*')]
    .reduce((bottom,node)=>Math.max(bottom,node.getBoundingClientRect().bottom),0) : Infinity;
  if(!finalPage || occupied+16>rights.getBoundingClientRect().top){
    rights.remove();
    const page=questionPage(doc,settings,++folio);page.classList.add('copyright-page');
    page.querySelector('.cols')?.remove();page.querySelector('.inner')!.append(rights);pages.append(page);
  }
  }
  auditPaper(doc, expected);
  if (fitStyle) fitStyle.textContent = previewFit;
  return { expected, pages: pages.children.length };
}

export const defaultSettings: PaperSettings = {
  title: "대왕고래 모의고사",
  period: "1",
  subject: "",
  minutes: "",
  science: "1",
  cover: true,
  spacious: false,
  size: "A4",
};

/** MDEET I/II is an explicit paper choice, independent of question labels. */
export function resolvePaperSettings(settings: PaperSettings): PaperSettings {
  const kind = settings.kind || "questions";
  const exam = settings.course === "mdeet" ? mdeetSpec(settings.science) : undefined;
  const medical = settings.course === "medicine" ? purposeInfo(settings.medicalPurpose || "kmle") : undefined;
  const selectedSection = medical?.id === "kmle" && settings.medicalSection && settings.medicalSection !== "all" ? medicalSectionTitle(settings.medicalSection) : undefined;
  const medicalSubject = medical && (!settings.subject.trim() || settings.subject === "의학") ? medical.subject : settings.subject;
  return {
    ...settings,
    ...(medical ? {
      medicalPurpose: medical.id,
      title: !settings.title.trim() || settings.title === defaultSettings.title ? `대왕고래 ${selectedSection || medical.title} 학습지` : settings.title,
      subject: selectedSection || (medicalSubject.startsWith(medical.subject) ? medicalSubject : `${medical.subject} · ${medicalSubject}`),
    } : {}),
    ...(exam ? { title: exam.title, subject: exam.subject, period: exam.period, minutes: exam.minutes } : {}),
    kind,
    cover: kind === "questions" && settings.cover,
    spacious: kind === "questions" && settings.spacious,
  };
}

/** The subject printed on the paper when none is typed: 자연과학Ⅰ/Ⅱ for MDEET, 의학 otherwise. */
export function defaultSubject(profiles: (string | undefined)[]) {
  const set = new Set(profiles.filter(Boolean));
  if (!set.size) return "자연과학Ⅰ";
  if ([...set].every((p) => p === "mdeet-1")) return "자연과학Ⅰ";
  if ([...set].every((p) => p === "mdeet-2")) return "자연과학Ⅱ";
  if ([...set].every((p) => String(p).startsWith("mdeet"))) return "자연과학";
  return "의학";
}
