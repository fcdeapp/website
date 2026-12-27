import legacy from "./move1230.json";
import current from "./move1232a.json";
import review from "./review1232.json";
import type { Load, Run } from "../_components/Move1230";

export type Edition = "1.2.32-a" | "1.2.30";
export type Lift = {door:number; head:number; depth:number; width:number; registered?:boolean};
export type Place = {building:string; open?:boolean; stepped?:boolean; detail?:string|null; detail_en?:string|null; notes?:string[]|null};
export type MoveSet = {
  version: Edition; loads: Load[]; runs: Run[];
  lifts: Record<string,Lift>; estates: Record<string,Place>;
};

const libraries: Record<Edition, MoveSet> = {
  "1.2.32-a":current as unknown as MoveSet,
  "1.2.30":legacy as unknown as MoveSet,
};
export const latest: Edition = "1.2.32-a";
export function getSeries(edition:Edition) { return libraries[edition] }
export function runOf(from:string, to:string, load?:string, edition:Edition=latest) {
  return libraries[edition].runs.find(r=>r.src===from&&r.dst===to&&(!load||r.load===load));
}
export const routeKey = (from:string, to:string) => from+"/"+to;
const actual:Record<string,{kg:number; lifts:number[][]}> = review.actual;
const statuses:Record<string,Record<string,string>> = review.preflight.status;
type Limits=(typeof review.preflight.limits)[keyof typeof review.preflight.limits];
const limits:Record<string,Limits> = review.preflight.limits;
export function routeData(from:string,to:string,load:string) {
  const key=routeKey(from,to);
  return {limit:limits[load], status:statuses[key]?.[load], actual:actual[key]};
}
export function trialUrl(en:boolean, from:string, to:string) {
  const query = new URLSearchParams({from,to});
  if(en) query.set("lang","en");
  return "/modular-robot/?"+query+"#moving-journey";
}
