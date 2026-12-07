/**
 * Inline typography of the dataset's text. Only <sup> <sub> <i> <b> <u> are honoured; any other tag
 * is dropped. x^8, x^{-2} and Unicode super/subscripts become raised or lowered characters, and
 * "않은" in "옳지 않은" is underlined as the exam prints it.
 */
export type Run = { text: string; tag?: "sup" | "sub" | "i" | "b" | "u" };

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "−", "⁼": "=", "⁽": "(", "⁾": ")", "ⁿ": "n" };
const SUB: Record<string, string> = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "−", "₌": "=", "₍": "(", "₎": ")" };

/** Particles written for either ending, after a 자모 label (ㄱ, ㄴ, ㄷ all end in a consonant). */
export const tidy = (text: string) =>
  String(text ?? "")
    .replace(/([ㄱ-ㅎ])을\(를\)/g, "$1을")
    .replace(/([ㄱ-ㅎ])이\(가\)/g, "$1이")
    .replace(/([ㄱ-ㅎ])은\(는\)/g, "$1은")
    .replace(/([ㄱ-ㅎ])과\(와\)/g, "$1과");

export function runs(source: string): Run[] {
  const out: Run[] = [];
  const push = (text: string, tag?: Run["tag"]) => { if (text) out.push(tag ? { text, tag } : { text }); };
  const plain = (text: string) => {
    const pattern = /(\^\{[^}]*\}|\^\(?[-−+]?[\d.]+\+?\)?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ]+|[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎]+|않은)/g;
    let at = 0;
    for (const m of text.matchAll(pattern)) {
      const piece = m[0];
      if (piece === "않은") {
        if (!/옳지\s*$/.test(text.slice(0, m.index))) continue;
        push(text.slice(at, m.index)); push(piece, "u");
      } else {
        push(text.slice(at, m.index));
        if (piece.startsWith("^")) push(piece.replace(/^\^\{?\(?|\)?\}?$/g, "").replace(/-/g, "−"), "sup");
        else if (piece[0] in SUP) push([...piece].map((c) => SUP[c]).join(""), "sup");
        else push([...piece].map((c) => SUB[c]).join(""), "sub");
      }
      at = m.index! + piece.length;
    }
    push(text.slice(at));
  };
  const text = tidy(source);
  const tags = /<(sup|sub|i|b|u|em|strong)>([^<]*)<\/\1>/gi;
  let at = 0;
  for (const m of text.matchAll(tags)) {
    plain(text.slice(at, m.index).replace(/<\/?[a-z][^>]*>/gi, ""));
    const tag = m[1].toLowerCase();
    push(m[2], tag === "em" ? "i" : tag === "strong" ? "b" : (tag as Run["tag"]));
    at = m.index! + m[0].length;
  }
  plain(text.slice(at).replace(/<\/?[a-z][^>]*>/gi, ""));
  return out;
}

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const html = escape;
/** The same runs as safe HTML, for the printed paper. */
export const runsHTML = (text: string) =>
  runs(text).map((r) => (r.tag ? `<${r.tag}>${escape(r.text)}</${r.tag}>` : escape(r.text))).join("").replace(/\n/g, "<br>");
