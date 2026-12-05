import type { Concept } from "./types";

/** Body-system groups for browsing structures, matched against a structure's own and ancestor names. */
const RULES: [key: string, title: string, pattern: RegExp][] = [
  ["heart", "심장", /\b(heart|cardiac|atri(um|al)|valve|coronary sinus)\b/i],
  ["artery", "동맥", /arter/i],
  ["vein", "정맥", /vein|venous|sinus of dura/i],
  ["nerve", "신경계통", /nerv|neura|brain|spinal|gyrus|nucleus|cerebr|ganglion/i],
  ["muscle", "근육·힘줄", /muscle|tendon|aponeuro/i],
  ["bone", "뼈·연골·인대", /bone|cartilag|ligament|joint|vertebra|\brib\b|skull|tooth|teeth|skelet|sternum|xiphoid/i],
  ["resp", "호흡계통", /bronch|lung|trache|pleura|laryn|respirat/i],
  ["digest", "소화계통", /digest|alimentary|intestin|colon|stomach|liver|hepat|biliary|bile|esophag|pancrea|gastro|rect|anal/i],
  ["uro", "비뇨·생식·내분비", /kidney|renal|urin|ureter|bladder|genital|prostat|endocrin|thymus|thyroid|adrenal|pituitar/i],
  ["sense", "눈·귀·피부", /\beye|ocular|\bear\b|skin|integument|cornea|retina|lacrimal/i],
  ["vessel", "기타 혈관·림프", /vessel|vascular|lymph/i],
  ["region", "몸의 부위", /head|neck|trunk|limb|hand|foot|thorax|abdomen|pelvi|perine|mediastin|body wall|wall of|compartment/i],
];
const OTHER = { key: "other", title: "기타 구조" };
const ENGLISH: Record<string, string> = {"heart": "Heart", "artery": "Arteries", "vein": "Veins", "nerve": "Nervous system", "muscle": "Muscles and tendons", "bone": "Bones, cartilage and ligaments", "resp": "Respiratory system", "digest": "Digestive system", "uro": "Urinary, reproductive and endocrine", "sense": "Eye, ear and skin", "vessel": "Other vessels and lymphatics", "region": "Body regions", "other": "Other structures"};

export type ConceptGroup = { key: string; title: string; en: string; concepts: Concept[] };

/** Nearest-first names: the structure itself, then its is-a and part-of ancestors. */
function lineage(id: string, all: Record<string, Concept>) {
  const names: string[] = [];
  const seen = new Set([id]);
  let level = [id];
  for (let depth = 0; level.length && depth < 12; depth++) {
    const next: string[] = [];
    for (const current of level) {
      const concept = all[current];
      if (!concept) continue;
      names.push(concept.nameEn || "");
      for (const parent of [...(concept.parents.isa || []), ...concept.parents.partof])
        if (!seen.has(parent) && all[parent]) { seen.add(parent); next.push(parent); }
    }
    level = next;
  }
  return names;
}

export function groupConcepts(all: Record<string, Concept>): ConceptGroup[] {
  const groups = new Map<string, ConceptGroup>([...RULES.map(([key, title]) => [key, { key, title, en: ENGLISH[key], concepts: [] as Concept[] }] as const),
    [OTHER.key, { ...OTHER, en: ENGLISH.other, concepts: [] }]]);
  for (const concept of Object.values(all)) {
    let key = OTHER.key;
    search: for (const name of lineage(concept.id, all))
      for (const [rule, , pattern] of RULES) if (pattern.test(name)) { key = rule; break search; }
    groups.get(key)!.concepts.push(concept);
  }
  for (const group of groups.values()) group.concepts.sort((a, b) => label(a).localeCompare(label(b), "ko"));
  return [...groups.values()].filter((group) => group.concepts.length);
}

export const label = (concept: Concept) => concept.nameKo || concept.nameEn;

const INITIALS = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const MERGE: Record<string, string> = { "ㄲ": "ㄱ", "ㄸ": "ㄷ", "ㅃ": "ㅂ", "ㅆ": "ㅅ", "ㅉ": "ㅈ" };

/** Splits a long group by the first consonant of the Korean name (ㄱ, ㄴ, …), like a dictionary. */
export function byInitial(concepts: Concept[]) {
  const out = new Map<string, Concept[]>();
  for (const concept of concepts) {
    const code = label(concept).charCodeAt(0) - 0xac00;
    const initial = code >= 0 && code < 11172 ? INITIALS[Math.floor(code / 588)] : "";
    const key = initial ? MERGE[initial] || initial : "A–Z";
    if (!out.has(key)) out.set(key, []);
    out.get(key)!.push(concept);
  }
  return [...out.entries()].map(([key, items]) => ({ key, items }));
}
