import { loadContent, loadQuestion, loadSolution } from "./content";
import type { Question, Solution } from "./types";
import { html as h, runsHTML as t, tidy } from "./text";
import { PDF_COPYRIGHT_CSS, pdfCopyrightMarkup } from "./pdfCopyright";

/**
 * 실모 모의고사 as a printed 수능 탐구 booklet: the first page carries the title block (교시 oval,
 * 영역 title, 성명·수험 번호 boxes) and the subject tab on its edge; later pages carry the running
 * head (folio and subject on the outer side, the 영역 in the middle); two columns with a rule
 * between them; the folio n/N at the foot; the reminder box at the end.
 *
 * Measured in A3 millimetres through --u, from the 평가원's own 탐구 문제지 (A3 PDF): type area
 * 31–266 mm across, rule under the head at 52 mm (87 mm on the first page), columns down to 376.5 mm,
 * body 명조 at 11.2 pt with 17.1 pt leading, 영역 titles in a heavy 고딕, the folio n/N in a box.
 * A4 is the same page reduced by 1/√2.
 *
 * Every face is served from /silmo/fonts and is one the app's offline PDF printer embeds too
 * (SM, SG 400/700/800, Tinos 700), so the preview, the web PDF and the app PDF set the same type.
 */
export type PaperSize = "A4" | "A3";
export type PaperKind = "questions" | "solutions";
export type PaperSettings = { kind: PaperKind; size: PaperSize; subject: string; formTitle: string; formNumber: number };

const area = (subject: string) => (subject === "통합사회" ? "사회탐구 영역" : "과학탐구 영역");
const MARKS = "①②③④⑤⑥⑦⑧⑨";
const points = (p: number | null) => (p && p !== 2 ? `<span class="pts">[${p}점]</span>` : "");

let serial = 0;
/** An authored SVG inlined at its printed size (its mm/pt width), with ids made unique. */
function inlineSvg(svg: string, scale = 1) {
  const prefix = "f" + ++serial;
  let out = svg
    .replace(/<\?xml[^>]*>/g, "").replace(/<!DOCTYPE[^>]*>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "").replace(/<title>[\s\S]*?<\/title>/g, "");
  for (const id of new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])))
    out = out.split(`id="${id}"`).join(`id="${prefix}-${id}"`).split(`#${id})`).join(`#${prefix}-${id})`).split(`"#${id}"`).join(`"#${prefix}-${id}"`);
  const open = /<svg\b[^>]*>/.exec(out)?.[0] || "<svg>";
  const width = /\swidth="([\d.]+)(mm|pt|px)?"/.exec(open);
  const box = /viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)/.exec(open);
  const mm = width ? Number(width[1]) * (width[2] === "mm" ? 1 : width[2] === "pt" ? 0.3528 : 0.2646) : box ? Number(box[1]) * 0.19 : 110;
  return out.replace(/<svg\b([^>]*)>/, (_, attrs: string) =>
    `<svg${attrs.replace(/\s(width|height|style)="[^"]*"/g, "")} style="width:min(100%, calc(var(--u) * ${(mm * scale).toFixed(1)}));height:auto" aria-hidden="true">`);
}
const svgOf = async (assetKey?: string, svg?: string) => svg || (await loadContent<{ svg: string }>(assetKey || "")).svg;

function optionsHTML(options: Question["options"]) {
  const width = (s: string) => [...s.replace(/<[^>]+>/g, "")].reduce((n, c) => n + (/[\x00-\x7F]/.test(c) ? 0.55 : 1), 0);
  const longest = Math.max(...options.map((o) => width(o.text)));
  const layout = longest <= 6 ? "row" : longest <= 11 ? "three" : "list";
  return `<div class="opts ${layout}">${options.map((o, i) => `<p><span class="mk">${MARKS[i]}</span><span>${t(o.text)}</span></p>`).join("")}</div>`;
}

/** A heading of an experiment or inquiry: [실험 과정], [실험 결과], [탐구 과정], [가설] … */
const EXP_HEAD = /^\s*\[([^\]\n]{0,16}(?:실험|탐구|가설)[^\]\n]{0,16})\]\s*(.*)$/;
const startsExperiment = (text: string) => text.split("\n").some((line) => EXP_HEAD.test(line));

/** An experiment's text as the 평가원 sets it: 〔실험 과정〕 headings, (가)·(나) steps with a hanging indent. */
function experimentHTML(text: string) {
  return text.split("\n").map((line) => {
    const head = EXP_HEAD.exec(line);
    if (head) return `<p class="exp-h">〔${h(head[1])}〕</p>${head[2].trim() ? `<p>${t(head[2])}</p>` : ""}`;
    const step = /^\s*(\([가-하]\))\s*(.*)$/.exec(line);
    if (step) return `<p class="exp-step"><span class="mk">${h(step[1])}</span><span>${t(step[2])}</span></p>`;
    return line.trim() ? `<p>${t(line)}</p>` : "";
  }).join("");
}

export async function questionHTML(q: Question, number: number) {
  let body = "";
  // From its first heading on, an experiment's text, figures and tables share one box, like <보기>;
  // the next plain text (the question itself) closes it.
  let box: string | undefined;
  const close = () => { if (box !== undefined) body += `<div class="exp">${box}</div>`; box = undefined; };
  for (const b of q.blocks) {
    if (b.type === "figure") {
      const fig = `<figure class="fig">${inlineSvg(await svgOf(b.assetKey, b.svg))}</figure>`;
      if (box !== undefined) box += fig; else body += fig;
    } else if (b.kind !== "condition" && startsExperiment(b.text)) {
      box = (box || "") + experimentHTML(b.text);
    } else {
      close();
      body += `<p class="${b.kind === "condition" ? "cond" : "mat"}">${t(b.text)}</p>`;
    }
  }
  close();
  if (q.statements.length && q.format === "student_selection")
    body += `<div class="talk">${q.statements.map((s) => `<p><span class="who">학생 ${h(s.label)}</span><span>${t(s.text)}</span></p>`).join("")}</div>`;
  else if (q.statements.length)
    body += `<div class="bogi"><span class="bogi-title">&lt;보 기&gt;</span>${q.statements.map((s) => `<p><span class="mk">${h(s.label)}.</span><span>${t(s.text)}</span></p>`).join("")}</div>`;
  return `<article class="q" data-id="${h(q.meta.id)}"><p class="stem"><b class="no">${number}.</b><span>${t(q.stem)}${points(q.meta.points)}</span></p>${body}${optionsHTML(q.options)}</article>`;
}

export async function solutionHTML(q: Question, a: Solution, number: number, sections: Map<string, string>) {
  const answer = q.options.findIndex((o) => o.id === a.answer);
  let body = "";
  if (a.statements?.length) {
    body += `<div class="truth">${a.statements.map((s) => {
      const yes = s.truth === true || s.truth === "true" || s.truth === "참";
      const label = q.format === "student_selection" ? `학생 ${s.label || ""}` : `${s.label || ""}.`;
      return `<p><b>${h(label)}</b><span><i>${yes ? "옳다" : "옳지 않다"}</i> ${t(s.reason)}</span></p>`;
    }).join("")}</div>`;
  } else if (a.explanation) body += `<p class="exp">${t(a.explanation)}</p>`;
  const reasons = (a.options || []).filter((o) => o.reason?.trim());
  if (!a.statements?.length && reasons.length)
    body += `<div class="why">${reasons.map((o) => {
      const i = q.options.findIndex((x) => x.id === o.option_id);
      return `<p><span class="mk">${MARKS[i] || ""}</span><span>${t(tidy(o.reason))}</span></p>`;
    }).join("")}</div>`;
  for (const step of a.steps || []) {
    if (step.type === "figure") body += `<div class="math">${inlineSvg(await svgOf(step.assetKey, step.svg), 1.45)}</div>`;
    else if (step.text && !body.includes(h(step.text))) body += `<p class="exp lead">${t(step.text)}</p>`;
  }
  const refs = (a.textbook || []).map((id) => sections.get(id)).filter(Boolean);
  if (refs.length) body += `<p class="refs">교과서 ${refs.map((r) => h(r!)).join(" · ")}</p>`;
  return `<article class="q sol"><p class="shead"><b class="no">${number}.</b><span>정답 <b>${MARKS[answer] || h(a.answer)}</b></span></p>${body}</article>`;
}

/** Loads one 회차 and returns its questions (and answers) as paper markup. */
export async function buildForm(ids: string[], kind: PaperKind, sections: Map<string, string>) {
  const questions = await Promise.all(ids.map(loadQuestion));
  if (kind === "questions") return (await Promise.all(questions.map((q, i) => questionHTML(q, i + 1)))).join("");
  const answers = await Promise.all(ids.map(loadSolution));
  const key = `<div class="q key"><table><tbody>${Array.from({ length: Math.ceil(ids.length / 5) }, (_, r) =>
    `<tr>${questions.slice(r * 5, r * 5 + 5).map((q, j) => {
      const n = r * 5 + j + 1;
      const i = q.options.findIndex((o) => o.id === answers[n - 1].answer);
      return `<th>${n}</th><td>${MARKS[i] || ""}</td>`;
    }).join("")}</tr>`).join("")}</tbody></table></div>`;
  return key + (await Promise.all(questions.map((q, i) => solutionHTML(q, answers[i], i + 1, sections)))).join("");
}

export const PAPER_CSS = `
@font-face { font-family: "SM"; src: url("/silmo/fonts/NanumMyeongjo-Regular.ttf"); font-weight: 400 }
@font-face { font-family: "SM"; src: url("/silmo/fonts/NanumMyeongjo-Bold.ttf"); font-weight: 700 }
@font-face { font-family: "SG"; src: url("/silmo/fonts/NanumGothic-Regular.ttf"); font-weight: 400 }
@font-face { font-family: "SG"; src: url("/silmo/fonts/NanumGothic-Bold.ttf"); font-weight: 700 }
@font-face { font-family: "SG"; src: url("/silmo/fonts/NanumGothic-ExtraBold.ttf"); font-weight: 800 }
@font-face { font-family: "Tinos"; src: url("/silmo/fonts/Tinos-Bold.ttf"); font-weight: 700 }
:root { --u: 1mm; color-scheme: light }
:root[data-size="A4"] { --u: 0.70711mm }
* { box-sizing: border-box; -webkit-text-size-adjust: none !important; text-size-adjust: none !important }
html, body { margin: 0; background: #e9e8ee; color: #000 }
body { font-family: "SM", "Nanum Myeongjo", "AppleMyungjo", "Batang", serif; -webkit-print-color-adjust: exact; print-color-adjust: exact }
#src { position: absolute; left: -10000px; top: 0; visibility: hidden }
.pages { display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 24px 0 32px }
.page { position: relative; width: calc(var(--u) * 297); height: calc(var(--u) * 420); background: #fff; overflow: hidden; box-shadow: 0 1px 3px rgb(0 0 0 / .08), 0 8px 28px rgb(0 0 0 / .08); flex: none }
.inner { position: absolute; left: calc(var(--u) * 31); right: calc(var(--u) * 31); top: calc(var(--u) * 33); bottom: calc(var(--u) * 43.5); display: flex; flex-direction: column }
.g { font-family: "SG", "Nanum Gothic", sans-serif }

/* First page: title block. */
.fh { flex: none; position: relative; height: calc(var(--u) * 49); border-bottom: calc(var(--u) * .4) solid #000 }
.fh-top { position: absolute; left: 0; right: 0; top: calc(var(--u) * 3.8); text-align: center; font-family: "SG", sans-serif; font-weight: 400; font-size: calc(var(--u) * 6.83); line-height: 1; letter-spacing: -.01em; word-spacing: .18em }
.fh-folio { position: absolute; right: 0; top: calc(var(--u) * -1.4); font-family: Tinos, "Times New Roman", serif; font-weight: 700; font-size: calc(var(--u) * 13.5); line-height: 1 }
.fh-title { position: absolute; left: 0; right: 0; top: calc(var(--u) * 16.4); height: calc(var(--u) * 13.7); display: flex; align-items: center; justify-content: center }
.fh-period { position: absolute; left: 0; top: 50%; transform: translateY(-50%); width: calc(var(--u) * 32.5); height: calc(var(--u) * 13); border: calc(var(--u) * .25) solid #000; border-radius: calc(var(--u) * 6.5); display: flex; align-items: center; justify-content: center; gap: .32em; font-family: "SM", "Nanum Myeongjo", serif; font-weight: 700; font-size: calc(var(--u) * 7); line-height: 1; letter-spacing: -.02em }
.fh-title h1 { margin: 0; display: flex; align-items: baseline; font-family: "SG", sans-serif; font-weight: 800; font-size: calc(var(--u) * 13.7); line-height: 1; letter-spacing: -.01em }
.fh-title h1 span { font-weight: 700; font-size: .77em; letter-spacing: 0; margin-left: .08em }
.fh-boxes { position: absolute; left: 0; right: 0; top: calc(var(--u) * 36.3); display: flex; justify-content: center; gap: calc(var(--u) * 5.4); font-family: "SG", sans-serif; font-weight: 400; font-size: calc(var(--u) * 5.36); line-height: 1 }
.fh-box { display: flex; height: calc(var(--u) * 9.4); border: calc(var(--u) * .22) solid #000 }
.fh-box > * { display: flex; align-items: center; justify-content: center; flex: none; height: 100% }
.fh-box .label { padding: 0 calc(var(--u) * 2) }
.fh-box .label + * { border-left: calc(var(--u) * .22) solid #000 }
.fh-box .blank { width: calc(var(--u) * 56) }
.fh-box .digit { width: calc(var(--u) * 7.8) }
.fh-box .digit + .digit { border-left: calc(var(--u) * .15) dashed #000 }
.fh-box .dash { width: calc(var(--u) * 7.9); border-left: calc(var(--u) * .22) solid #000; border-right: calc(var(--u) * .22) solid #000 }
.fh-box .dash::before { content: ""; width: calc(var(--u) * 3.6); border-top: calc(var(--u) * .2) solid #000 }
.fh-form .label { padding: 0 calc(var(--u) * 4) }
.tab { position: absolute; left: calc(var(--u) * 271); top: calc(var(--u) * 38); width: calc(var(--u) * 10.1); height: calc(var(--u) * 43.6); border-radius: calc(var(--u) * 1.2); background: linear-gradient(#e5e5e5 0 calc(var(--u) * 2.1), #b2b2b2 calc(var(--u) * 2.1)); display: flex; align-items: center; justify-content: center; padding-top: calc(var(--u) * 2.1) }
.tab span { writing-mode: vertical-rl; text-orientation: upright; font-family: "SG", sans-serif; font-weight: 800; font-size: calc(var(--u) * 4.93); letter-spacing: .2em; color: #fff }
.first .inner { top: calc(var(--u) * 38) }

/* Later pages: the running head. */
.head { position: relative; flex: none; height: calc(var(--u) * 19); border-bottom: calc(var(--u) * .4) solid #000; display: flex; align-items: flex-end; padding-bottom: calc(var(--u) * 2.6) }
.head .area { position: absolute; left: 0; right: 0; bottom: calc(var(--u) * 2.6); text-align: center; font-family: "SG", sans-serif; font-weight: 800; font-size: calc(var(--u) * 9.1); line-height: 1; letter-spacing: -.01em }
.head .side { display: flex; align-items: flex-end; gap: calc(var(--u) * 3.4); position: relative; z-index: 1 }
.odd .head .side { margin-left: auto }
.head .folio { font-family: Tinos, "Times New Roman", serif; font-weight: 700; font-size: calc(var(--u) * 13.5); line-height: .76 }
.head .subj { font-family: "SG", sans-serif; font-weight: 700; font-size: calc(var(--u) * 7.6); line-height: 1; padding-bottom: calc(var(--u) * .3) }
.odd .head .subj { background: #b2b2b2; border-right: calc(var(--u) * 1.6) solid #e5e5e5; color: #fff; font-weight: 800; font-size: calc(var(--u) * 6.85); padding: calc(var(--u) * 1.6) calc(var(--u) * 4.2); margin-bottom: calc(var(--u) * -.2) }
.odd .head .side { gap: calc(var(--u) * 2.8) }
/* The folio n/N in a box split by a diagonal, centred under the columns. */
.foot { position: absolute; left: 50%; bottom: calc(var(--u) * -13); width: calc(var(--u) * 17.8); height: calc(var(--u) * 7.8); margin-left: calc(var(--u) * -8.9); border: calc(var(--u) * .15) solid #000; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cline x1='0' y1='100' x2='100' y2='0' stroke='black' stroke-width='1' vector-effect='non-scaling-stroke'/%3E%3C/svg%3E") center / 100% 100% no-repeat; font-family: Tinos, "Times New Roman", serif; font-weight: 700; font-size: calc(var(--u) * 5.07); line-height: 1 }
.foot b { position: absolute; font-weight: 700 }
.foot b:first-child { left: calc(var(--u) * 1.3); top: calc(var(--u) * .5) }
.foot b:last-child { right: calc(var(--u) * 1.3); bottom: calc(var(--u) * .4) }

/* Two columns with a rule between them. */
.cols { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr }
.col { position: relative; min-width: 0; min-height: 0; padding: calc(var(--u) * 4.2) calc(var(--u) * 5.4) calc(var(--u) * 1) 0; overflow: hidden; display: flex; flex-direction: column; gap: calc(var(--u) * 10) }
.col + .col { padding: calc(var(--u) * 4.2) 0 calc(var(--u) * 1) calc(var(--u) * 5.4); border-left: calc(var(--u) * .3) solid #000 }
.col.spread { justify-content: space-between }

.q { position: relative; flex: none; font-size: calc(var(--u) * 4.05); line-height: 1.49; letter-spacing: -.05em; word-break: keep-all; overflow-wrap: anywhere; text-align: justify }
.q p { margin: 0 }
.q u { text-underline-offset: .18em; text-decoration-thickness: .06em }
.q sup, .q sub { position: relative; font-size: .66em; line-height: 0; vertical-align: baseline; letter-spacing: 0 }
.q sup { top: -.5em } .q sub { bottom: -.22em }
.stem { display: flex; align-items: baseline; gap: .4em }
.stem .no { flex: none; font-family: "SM", serif; font-weight: 700; font-size: 1.13em; letter-spacing: -.02em }
.pts { white-space: nowrap; margin-left: .3em; font-family: "SG", sans-serif; font-weight: 700; font-size: .92em }
.fig { margin: calc(var(--u) * 3.4) 0; text-align: center }
.fig svg { display: inline-block; max-width: 100%; color: #000; font-family: inherit }
.cond { margin: calc(var(--u) * 2) 0 0; font-size: .92em; padding-left: .6em }
.mat { margin: calc(var(--u) * 2.4) 0 0 }
/* 〔실험 과정〕·〔실험 결과〕 in one box ruled as <보기>. */
.exp { border: calc(var(--u) * .3) solid #000; padding: calc(var(--u) * 3) calc(var(--u) * 3.6) calc(var(--u) * 3.2); margin: calc(var(--u) * 3.4) 0 0 }
.exp p { margin: 0 }
.exp-h { font-family: "SG", sans-serif; letter-spacing: 0 }
.exp > * + .exp-h { margin-top: calc(var(--u) * 2.4) }
.exp-step { display: flex; gap: .3em }
.exp-step .mk { flex: none }
.exp .fig { margin: calc(var(--u) * 2.4) 0 calc(var(--u) * 1) }
.exp + .mat, .exp + .cond { margin-top: calc(var(--u) * 3.4) }
.bogi { position: relative; border: calc(var(--u) * .3) solid #000; padding: calc(var(--u) * 4) calc(var(--u) * 3.6) calc(var(--u) * 2.6); margin: calc(var(--u) * 5.6) 0 0 }
.bogi-title { position: absolute; top: 0; left: 50%; transform: translate(-50%, -54%); background: #fff; padding: 0 calc(var(--u) * 1.6); line-height: 1; letter-spacing: .08em; white-space: nowrap }
.bogi p, .opts p, .talk p, .why p, .truth p { display: flex; gap: calc(var(--u) * 1.4) }
.bogi p + p { margin-top: calc(var(--u) * .8) }
.mk { flex: none }
.talk { border: calc(var(--u) * .3) solid #000; border-radius: calc(var(--u) * 3); padding: calc(var(--u) * 3) calc(var(--u) * 3.6); margin-top: calc(var(--u) * 3.4) }
.talk p + p { margin-top: calc(var(--u) * 1.4) }
.talk .who { flex: none; font-family: "SG", sans-serif; font-weight: 700; font-size: .9em; padding-top: .08em }
.opts { margin-top: calc(var(--u) * 4) }
.opts.row { display: grid; grid-template-columns: repeat(5, 1fr) }
.opts.three { display: grid; grid-template-columns: repeat(3, 1fr); row-gap: calc(var(--u) * 1.2) }
.opts.row p, .opts.three p { white-space: nowrap; letter-spacing: -.03em }
.opts.list p + p { margin-top: calc(var(--u) * .9) }

/* The reminder at the end of the paper. */
.check { flex: none; margin-top: auto; align-self: flex-end; width: 100%; border: calc(var(--u) * .35) solid #000; padding: calc(var(--u) * 3) calc(var(--u) * 4); font-family: "SG", sans-serif; font-size: calc(var(--u) * 3.78); line-height: 1.6 }
.check b { font-weight: 800; display: block; margin-bottom: calc(var(--u) * 1) }
.check .pdf-copyright, .col > .pdf-copyright { font-size: calc(var(--u) * 2.9); line-height: 1.7; margin-top: calc(var(--u) * 4); padding-top: calc(var(--u) * 3.5); gap: calc(var(--u) * 4) }
.check .pdf-copyright small, .check .pdf-copyright .copyright-contact, .col > .pdf-copyright small, .col > .pdf-copyright .copyright-contact { font-size: calc(var(--u) * 2.6) }
.check .pdf-copyright .copyright-address, .col > .pdf-copyright .copyright-address { font-size: calc(var(--u) * 2.5) }
.check .pdf-copyright img, .col > .pdf-copyright img { width: calc(var(--u) * 19); height: calc(var(--u) * 19) }
.check .pdf-copyright figure, .col > .pdf-copyright figure { flex-basis: calc(var(--u) * 19) }
.col > .pdf-copyright { flex: none; margin-top: auto; font-weight: 400 }

/* 정답과 해설. */
:root[data-kind="solutions"] .col { gap: calc(var(--u) * 7) }
.sol { font-size: calc(var(--u) * 3.7); line-height: 1.72; text-align: left }
.shead { display: flex; align-items: baseline; gap: calc(var(--u) * 3); border-bottom: calc(var(--u) * .25) solid #000; padding-bottom: calc(var(--u) * 1.4); margin-bottom: calc(var(--u) * 2.6) !important; font-family: "SG", sans-serif }
.shead .no { font-weight: 800; font-size: 1.2em }
.shead b:not(.no) { font-weight: 800; font-family: "SM", serif; font-size: 1.12em }
.exp + .exp, .truth + .exp, .why + .exp { margin-top: calc(var(--u) * 2) }
.truth p + p, .why p + p { margin-top: calc(var(--u) * 1.4) }
.truth b { flex: none; font-family: "SG", sans-serif; font-weight: 700; font-size: .92em; min-width: 1.6em }
.truth i { font-style: normal; font-family: "SG", sans-serif; font-weight: 700; font-size: .86em; margin-right: .4em }
.math { margin: calc(var(--u) * 2.4) 0; text-align: center }
.math svg { display: inline-block; max-width: 100% }
.refs { margin-top: calc(var(--u) * 2.4) !important; font-family: "SG", sans-serif; font-size: .82em; color: #333 }
.key table { width: 100%; border-collapse: collapse; font-family: "SG", sans-serif; font-size: calc(var(--u) * 3.9); text-align: center }
.key th, .key td { border: calc(var(--u) * .3) solid #000; padding: calc(var(--u) * 1.6) 0 }
.key th { background: #e6e6e6; font-weight: 700; width: 8% }
.key td { font-family: "SM", serif; font-weight: 700; width: 12% }
@media print {
  html, body { background: #fff }
  .pages { display: block; padding: 0; gap: 0 }
  .page { box-shadow: none; break-after: page; page-break-after: always }
  .page:last-child { break-after: auto; page-break-after: auto }
}`;

export function paperDocument(body: string, settings: PaperSettings) {
  const sheet = settings.size === "A3" ? "297mm 420mm" : "210mm 297mm";
  const title = `실모 ${settings.formTitle} ${settings.kind === "solutions" ? "정답과 해설" : "문제지"}`;
  return `<!doctype html><html lang="ko" data-kind="${settings.kind}" data-size="${settings.size}"><head><meta charset="utf-8"><meta name="viewport" content="width=${settings.size === "A3" ? 1123 : 794},initial-scale=1"><base href="${typeof location === "undefined" ? "" : h(location.origin)}/"><title>${h(title)}</title><style>${PAPER_CSS}${PDF_COPYRIGHT_CSS}@page{size:${sheet};margin:0}</style><style id="fit"></style></head><body><div id="src">${body}</div><main class="pages" id="pages"></main></body></html>`;
}

function el(doc: Document, tag: string, className: string, markup = "") {
  const node = doc.createElement(tag);
  node.className = className;
  node.innerHTML = markup;
  return node;
}

function page(doc: Document, settings: PaperSettings, folio: number) {
  const subject = h(settings.subject);
  const node = el(doc, "section", `page ${folio === 1 ? "first odd" : folio % 2 ? "odd" : "even"}`);
  const label = settings.kind === "solutions" ? "정답과 해설" : "문제지";
  const head = folio === 1
    ? `<header class="fh">
        <div class="fh-top">실모 실전 모의고사 ${label}</div><span class="fh-folio">1</span>
        <div class="fh-title"><span class="fh-period"><span>제</span><span>4</span><span>교시</span></span><h1>${area(settings.subject)}<span>(${subject})</span></h1></div>
        <div class="fh-boxes">${settings.kind === "questions"
          ? `<span class="fh-box"><span class="label">성명</span><span class="blank"></span></span><span class="fh-box"><span class="label">수험 번호</span>${'<span class="digit"></span>'.repeat(4)}<span class="dash"></span>${'<span class="digit"></span>'.repeat(4)}</span>`
          : `<span class="fh-box fh-form"><span class="label">${h(settings.formTitle)}</span></span>`}</div>
      </header>`
    : `<header class="head"><span class="area">${area(settings.subject)}</span><span class="side">${folio % 2
        ? `<span class="subj">${subject}</span><span class="folio">${folio}</span>`
        : `<span class="folio">${folio}</span><span class="subj">(${subject})</span>`}</span></header>`;
  node.innerHTML = `<div class="inner">${head}<div class="cols"><div class="col"></div><div class="col"></div></div><span class="foot"></span></div>${folio === 1 ? `<span class="tab"><span>${subject}</span></span>` : ""}`;
  return node;
}

/** Moves the items from the hidden source onto pages, in reading order. Run after the fonts load. */
export function layoutPaper(doc: Document, settings: PaperSettings) {
  const fit = doc.getElementById("fit");
  const zoom = fit?.textContent || "";
  if (fit) fit.textContent = "";
  const src = doc.getElementById("src")!;
  const pages = doc.getElementById("pages")!;
  const items = [...src.children, ...pages.querySelectorAll(".q")] as HTMLElement[];
  pages.innerHTML = "";
  const capacity = (folio: number) => {
    const probe = page(doc, settings, folio);
    pages.append(probe);
    const col = probe.querySelector<HTMLElement>(".col")!;
    const style = doc.defaultView!.getComputedStyle(col);
    const result = { height: col.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom), gap: parseFloat(style.rowGap) || 0, col };
    return result;
  };
  const first = capacity(1), rest = capacity(2);
  const heights = items.map((item) => {
    item.style.zoom = "";
    rest.col.append(item);
    const size = item.getBoundingClientRect().height;
    if (size > rest.height) { item.style.zoom = String(Math.floor((rest.height / size) * 1000) / 1000); return rest.height; }
    return size;
  });
  pages.innerHTML = "";

  let folio = 0, side = 1, used = 0, room = 0;
  let current: HTMLElement[] = [];
  const columns: HTMLElement[][] = [];
  const next = () => {
    if (++side === 2) {
      folio++;
      const node = page(doc, settings, folio);
      pages.append(node);
      current = [...node.querySelectorAll<HTMLElement>(".col")];
      side = 0;
    }
    columns.push([]);
    used = 0;
    room = (folio === 1 ? first : rest).height;
  };
  next();
  items.forEach((item, i) => {
    const gap = used ? rest.gap : 0;
    if (used && used + gap + heights[i] > room) next();
    if (heights[i] > room) next();
    current[side].append(item);
    columns[columns.length - 1].push(item);
    used += (used ? rest.gap : 0) + heights[i];
  });
  // Questions spread down their column to leave room to work, as on the exam.
  if (settings.kind === "questions") {
    pages.querySelectorAll<HTMLElement>(".col").forEach((col) => { if (col.children.length > 1) col.classList.add("spread"); });
    const check = el(doc, "div", "check", `<b>* 확인 사항</b>◦ 답안지의 해당란에 필요한 내용을 정확히 기입(표기)했는지 확인하시오.${pdfCopyrightMarkup("exam")}`);
    const last = current[side];
    last.classList.remove("spread");
    last.append(check);
    if (last.scrollHeight > last.clientHeight + 1) {
      check.remove();
      if (side === 0) current[1].append(check);
      else { const node = page(doc, settings, ++folio); pages.append(node); node.querySelectorAll(".col")[1].append(check); }
    }
  } else {
    // The 해설지 closes with the same copyright notice, below its last entry.
    const rights = el(doc, "div", "", pdfCopyrightMarkup("exam")).firstElementChild as HTMLElement;
    const last = current[side];
    last.append(rights);
    if (last.scrollHeight > last.clientHeight + 1) {
      rights.remove();
      if (side === 0) current[1].append(rights);
      else { const node = page(doc, settings, ++folio); pages.append(node); node.querySelectorAll(".col")[0].append(rights); }
    }
  }
  const total = pages.children.length;
  pages.querySelectorAll(".foot").forEach((foot, i) => { foot.innerHTML = `<b>${i + 1}</b><b>${total}</b>`; foot.setAttribute("aria-label", `${i + 1}/${total}`); });
  if (fit) fit.textContent = zoom;
  return { pages: total };
}

export const filename = (settings: PaperSettings) => `실모_${settings.formTitle.replace(/\s+/g, "")}_${settings.kind === "solutions" ? "해설지" : "문제지"}_${settings.size}`;
