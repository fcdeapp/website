import { matchesMedicalSection, type MedicalSection } from "./medicalSections";
import { matchesPurpose, type MedicalPurpose, type QuestionScope } from "./purpose";
import type { Track } from "../types";
export function courseSelection(ids: string[], track: Track, catalog: { id: string; track?: Track }[]) {
  const byId = new Map(catalog.map(q => [q.id, q]));
  return [...new Set(ids)].filter(id => byId.has(id) && (byId.get(id)?.track || "medicine") === track);
}

export function paperSelection(ids: string[], track: Track, catalog: QuestionScope[], purpose: MedicalPurpose, science?: "1" | "2", medicalSection: MedicalSection = "all") {
  const eligible = track === "medicine" ? catalog.filter(q => matchesPurpose(q, purpose) && (purpose !== "kmle" || matchesMedicalSection(q, medicalSection))) : catalog;
  return courseSelection(ids, track, science && track === "mdeet" ? eligible.filter(q => matchesScience(q, science)) : eligible);
}

export function matchesScience(q: QuestionScope, science: "1" | "2") { return q.profile === `mdeet-${science}`; }

/** Randomized fixed-count selection, preferring the closest attainable total. */
export function randomScoredSelection(pool: {id: string; points: number}[], count: number, target: number, random = Math.random): string[] {
  const shuffled = [...new Map(pool.map(q => [q.id, q])).values()];
  for (let i=shuffled.length-1;i>0;i--) {const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
  count=Math.min(Math.max(0,Math.floor(count)),shuffled.length);
  type Node = {id: string; previous?: Node};
  const reachable: Map<number,Node | undefined>[] = Array.from({length:count+1},()=>new Map());
  reachable[0].set(0,undefined);
  let seen=0;
  for(const q of shuffled) {
    if(!Number.isInteger(q.points) || q.points<1 || q.points>10) throw new Error('문항 배점을 확인할 수 없습니다.');
    for(let n=Math.min(count,++seen);n>0;n--) for(const [sum,previous] of reachable[n-1]) {
      if(!reachable[n].has(sum+q.points)) reachable[n].set(sum+q.points,{id:q.id,previous});
    }
  }
  let best: Node | undefined, distance=Infinity, ties=0;
  for(const [sum,node] of reachable[count]) {
    const d=Math.abs(sum-target);
    if(d<distance){distance=d;best=node;ties=1;}
    else if(d===distance && random()<1/++ties)best=node;
  }
  const ids: string[]=[];
  while(best){ids.push(best.id);best=best.previous;}
  return ids;
}
