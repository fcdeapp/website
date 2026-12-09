/**
 * Printed books leave out the release's notes that its data are made up for study — "[학습용 가상
 * 자료]", "(학습용 가상 자료)", "표는 학습용 가상 자료이다.", "학습용 가상 자료 · 실제 관측값 아님".
 * Only such wording goes: "가상 지역", "가상 국가 갑" or the exam's "(단, 자료는 가상의 것이다.)"
 * are part of the matter and stay. The content itself is never changed; this runs on output.
 */

// Each rule is (kept prefix)(deleted part); the prefix stands in for a lookbehind, which older WebKit lacks.
const START = String.raw`(^|\n|[.?!]\s+)`;
const RULES: RegExp[] = [
  // Tags and asides: "[학습용 가상 자료] …", "…하자(학습용 가상 자료).", "(가상 자료; PJ는 페타줄)".
  /()(\[(?:학습용|가상)[^\]\n]*\]\s*)/g,
  /()(\s*\((?:학습용\s?)?가상\s?(?:자료|사례)\))/g,
  /(\()((?:학습용\s?)?가상\s?자료;\s*)/g,
  // Labels: "학습용 가상 자료: …", "학습용 모형: …", "가상 자료: …".
  /()((?:학습용\s?(?:가상\s?)?|가상\s?)(?:측정\s?)?(?:자료|모형)\s?:\s*)/g,
  // Openers: "학습용 가상 자료에서 …", "가상 상황에서 …", "가상 자료이며 …".
  new RegExp(START + String.raw`((?:학습용\s?|가상\s?){1,2}(?:관찰\s|모의\s|측정\s)?(?:자료|상황|조사|시험|데이터셋)에서\s)`, "g"),
  /()((?:학습용\s?(?:가상\s?)?|가상\s?)자료이며\s)/g,
  /()(하며\s여기서는\s가상\s자료만\s이용)/g,
  // "실제 관측값이 아닌 …", "…; 실제 관측 또는 계산 모형 실행 결과 아님".
  /()(실제\s?(?:관측|측정)값?(?:이|가)?\s아닌\s)/g,
  new RegExp(START + String.raw`([^.,;\n]*(?:가상|학습용)[^.,;\n]*(?:아니며|아니고),\s*)`, "g"),
  /()(;\s*실제\s?(?:관측|측정)[^.\n]*?아님)/g,
  // Credits for the book's own drawings: "출처: NOAA CPC … · 자체 제작 그래프", "(실모 자체 제작)".
  /()(\s*[·,]\s*(?:실모\s)?자체\s?제작(?:\s?(?:그래프|그림|도판|도식|자료|모형|지도))?(?=\s*$|\s*[.)\n]))/g,
  /()(\s*\((?:실모\s)?자체\s?제작\))/g,
  // The words themselves, where they only qualify the data.
  /()((?:학습용으로 구성한|학습을 위해 구성한|학습용|문항용)\s?)/g,
  /()(가상(?:의)?\s?)(?=측정|관찰|온도|모의|시험|자료|수치|값|데이터|조사|검체|별빛|상황|사례|모형)/g,
];
const META = /가상|학습용|자체\s?제작|실제\s?(?:관측|측정)/;
/** Changes whenever a rule does, so books kept from an older filter are laid out again. */
export const studyCopyRules = [...RULES, META].map(String).join("\n");
// Sentences left saying only that the data are data.
const DROP: RegExp[] = [
  /^(?:[가-힣]+\s){0,2}(?:자료|값|관찰값|측정값|모의실험|수치|데이터)(?:이다|임)?\.?$/,
  /^(?:표는|표의 (?:값|수치)는)\s(?:\S+\s){0,2}(?:자료|값|수치|데이터)(?:이다|임)?\.?$/,
  /^(?:이 (?:수치|자료|값)|아래 자료|별도 도판의 \S+|수치)(?:은|는)\s/,
  /(?:은|는)\s(?:자료|값|수치)(?:이다|임)?\.?$/,
];

/** Plain text in, and for each character whether it stays. Sentences never span a "\n". */
export function studyCopyMask(text: string): boolean[] {
  const keep: boolean[] = new Array(text.length).fill(true);
  let chars = Array.from({ length: text.length }, (_, i) => i);
  for (const rule of RULES) {
    const now = chars.map((i) => text[i]).join("");
    const gone = new Set<number>();
    for (const m of now.matchAll(rule)) {
      const from = m.index! + m[1].length;
      for (let k = from; k < from + m[2].length; k++) gone.add(k);
    }
    if (!gone.size) continue;
    chars = chars.filter((i, k) => {
      if (!gone.has(k)) return true;
      keep[i] = false;
      return false;
    });
  }
  // Whole sentences, judged on what is left of them.
  for (const m of text.matchAll(/(?:[^.?!\n]|[.?!](?!\s|$))+(?:[.?!]+(?=\s|$)|(?=\n)|$)/g)) {
    const start = m.index!, end = start + m[0].length;
    const original = m[0].trim();
    if (!META.test(original) && !/^(?:관측|측정)값이 아님\.?$/.test(original)) continue;
    const changed = keep.slice(start, end).some((k) => !k);
    const left = Array.from({ length: end - start }, (_, k) => (keep[start + k] ? text[start + k] : "")).join("").trim();
    const disclaims = /(?:이|가)\s아니다\.?$|아님\.?$/.test(left);
    if (!(disclaims || (changed && DROP.some((d) => d.test(left))))) continue;
    let to = end;
    while (to < text.length && text[to] === " ") to++;
    for (let k = start; k < to; k++) keep[k] = false;
  }
  return keep;
}

export const withoutStudyNotes = (text: string) => {
  const keep = studyCopyMask(text);
  return text.split("").filter((_, i) => keep[i]).join("").replace(/\s+$/, "");
};

const INLINE = new Set(["b", "i", "u", "em", "strong", "mark", "span", "sup", "sub", "small", "a", "tspan"]);
const EMPTY = "p, li, figcaption, figcaption b, text, tspan";

/** The same, over rendered markup (SVG text included), keeping every tag; emptied paragraphs and labels go. */
export function scrubStudyNotes(html: string): string {
  if (!META.test(html) && !/측정값이 아님/.test(html)) return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("style,script") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  const block = (n: Node) => {
    let el = n.parentElement;
    while (el && INLINE.has(el.localName)) el = el.parentElement;
    return el;
  };
  let plain = "";
  const spans: { node: Text; from: number }[] = [];
  nodes.forEach((node, i) => {
    if (i && block(node) !== block(nodes[i - 1])) plain += "\n";
    spans.push({ node, from: plain.length });
    plain += node.data;
  });
  const keep = studyCopyMask(plain);
  for (const { node, from } of spans) {
    const data = node.data.split("").filter((_, k) => keep[from + k]).join("");
    if (data !== node.data) node.data = data;
  }
  doc.body.querySelectorAll(EMPTY).forEach((el) => {
    if (!el.textContent?.trim() && !el.querySelector("img,svg,math")) el.remove();
  });
  return doc.body.innerHTML;
}
