import catalog from "../../../../public/modular-robot/journey/v126/catalog.json";
import { categories, labels, type Group } from "./furnitureLabels";
import { getSeries, latest, runOf } from "./moveSeries";
import type { Load } from "../_components/Move1230";

// import_furniture027.py compares all fields used here to the v0.27.0 release.
// This catalogue is independent of the fixed preflight and recording tables.
export type Model = typeof catalog.products[number];
export type Choice = {
  id: string;
  group: Group;
  ko: string;
  en: string;
  code: string;
  model?: Model;
  load?: Load;
};

const { loads, runs } = getSeries(latest);
const previewRoot = "/modular-robot/journey/furniture-v027/";
const records = new Set(runs.map(run => run.load));
const primaries = catalog.products.filter(p => p.primary);
const productCode = (id:number) => "F" + String(id).padStart(3,"0");

function product(model:Model): Choice {
  const [group, ko, en] = labels[model.id];
  const code = productCode(model.id);
  // Load "3" is the F003 + F010 *set*, never the bare F003 bed frame.
  const id = model.id === 3 ? code : String(model.id);
  return { id, group, ko, en, code, model, load: loads.find(l => l.id === id) };
}

export const products = primaries.map(product);
const recordedChoices = loads.map((load):Choice => {
  const item = products.find(p => p.load === load);
  if (item) return item;
  const set = load.id === "3";
  return {
    id: load.id, group: set ? "beds" : "boxes", load,
    ko: load.ko, en: load.en, code: set ? "F003 + F010" : load.id,
  };
});
// Keep the familiar quick choices first. The full list groups products by identity.
export const stripItems = [...recordedChoices, ...products.filter(p => !p.load)];
export const allItems = [...products, ...recordedChoices.filter(p => !p.model)];
export const statesFor = (item:Choice) => catalog.products.filter(p => p.id === item.model?.id);
export const hasReplay = (item:Choice) => !!item.load && records.has(item.id);
export const preview = (item:Choice) => item.model
  ? previewRoot + item.model.key + ".webp"
  : "/modular-robot/journey/v1230/loads/" + item.id + ".webp";

export function defaultChoice(from:string, to:string) {
  const id = runOf(from,to)?.load;
  return recordedChoices.find(p => p.id === id) ?? recordedChoices[0];
}

export function withState(item:Choice, key:string):Choice {
  const primary = products.find(p => p.id === item.id);
  const model = statesFor(item).find(p => p.key === key);
  if (!primary || !model) return item;
  // An opened door or a detached part changes the physical test condition.
  return model.primary ? primary : { ...primary, model, load: undefined };
}

export function sku(model:Model, en:boolean) {
  return en ? model.sku.replace("상품 ID ", "ID ").replace("다나와 ", "Danawa ") : model.sku;
}

const stateNames:Record<string,string> = {
  default:"Assembled", head_1030:"High headboard, 1,030 mm", head_980:"Headboard, 980 mm",
  without_slats:"Slats removed", tarva_200:"200 mm clearance, five headboard rails",
  without_arms:"Armrests and lower legs removed", without_legs:"Wooden legs removed",
  without_back_cushions:"Back cushions removed", both_open:"Both doors open",
  dryer_open:"Dryer door open", washer_open:"Washer door open", no_stand:"Stand removed",
  mirror_left:"Mirror on left", mirror_right:"Mirror on right", extended:"Extended to 1,800 mm",
  traced_pulls:"Corrected drawer pulls", reverse_legs:"Legs reversed",
  piano_base:"Base and pedals", piano_main:"Upper body",
};
export function stateName(model:Model, en:boolean) {
  if (!en) return model.state_ko;
  const mm = model.state_ko.match(/\d+ mm/)?.[0];
  if (model.state === "seat_low") return "Seat lowered to " + mm;
  if (model.state.startsWith("drawer_")) {
    const position = model.id === 64 ? "" : model.state === "drawer_01_open" ? " left" : " right";
    return (model.state === "drawer_01_open" ? "Bottom" : "Top") + position + " drawer open " + mm;
  }
  return stateNames[model.state];
}

const normal = (text:string) => text.toLowerCase().normalize("NFD")
  .replace(/\p{M}/gu, "").normalize("NFC").replace(/[^\p{L}\p{N}]/gu,"");

// Search synonyms follow the product sources in the release.
function brand(id:number) {
  if (id <= 21 || id === 27 || (id >= 57 && id <= 93)) return "이케아 IKEA";
  if ([28,42,43,46,47,48,49,50,51,52,97,99].includes(id)) return "LG 엘지";
  if ((id >= 29 && id <= 41) || [44,45,53,54,55,56,98].includes(id)) return "삼성 Samsung";
  if (id === 94) return "바디프랜드 Bodyfriend";
  if (id === 95 || id === 96) return "야마하 Yamaha";
  if (id === 100) return "코웨이 Coway";
  return "";
}

function terms(item:Choice) {
  const { model, load, code, ko, en, group } = item;
  const category = group === "chairs" && model?.id !== 94 ? "의자 chairs" : categories[group].join(" ");
  return [code, ko, en, category, model?.name, model?.sku, load?.ko, load?.en, model && brand(model.id),
    group === "beds" && model && "침대프레임 bed frame",
    group === "sofas" && "소파 쇼파 sofa",
    (model?.id === 42 || model?.id === 43) && "워시 타워 세탁기 건조기 washer dryer tower",
    group === "tv" && "티비 텔레비전 television",
    group === "fridges" && "fridge",
    model && statesFor(item).map(p => [p.key, p.state_ko, stateName(p, true)].join(" ")).join(" "),
  ].filter(Boolean).map(word => normal(String(word))).join(" ");
}
const index = new Map(allItems.map(item => [item, terms(item)]));

export function searchItems(query:string, group:string, replaysOnly:boolean) {
  const words = query.trim().split(/\s+/).map(normal).filter(Boolean);
  return allItems.filter(item => (!group || item.group === group)
    && (!replaysOnly || hasReplay(item))
    && words.every(word => /^f\d{1,3}$/.test(word)
      ? item.model?.id === Number(word.slice(1))
      : index.get(item)?.includes(word)));
}
