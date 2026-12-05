import authoredGroups from './similarity.generated.json';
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

export type AssemblyQuestion = { id: string; points: number; similarityGroups?: string[] };
const groupsById: Record<string, string[]> = authoredGroups;
const groupsOf = (q: Pick<AssemblyQuestion, 'id' | 'similarityGroups'>) => q.similarityGroups ?? groupsById[q.id] ?? [];
export function hasSimilarityConflict(ids: string[]): boolean {
  const seen = new Set<string>();
  for (const id of ids) for (const group of groupsOf({ id })) {
    if (seen.has(group)) return true;
    seen.add(group);
  }
  return false;
}

/** Choose at most one item per authored objective group. Overlapping groups form
 * one conservative bucket, so a bridge item can never introduce a duplicate.
 * Missing metadata does not imply that a question has been semantically reviewed. */
export function randomScoredSelection(pool: AssemblyQuestion[], count: number, target: number, random = Math.random, selected: string[] = []): string[] {
  const blocked = new Set(selected.flatMap(id => groupsOf({ id })));
  const existing = new Set(selected);
  const shuffled = [...new Map(pool.map(q => [q.id, q])).values()].filter(q => !existing.has(q.id) && !groupsOf(q).some(g => blocked.has(g)));
  for (let i=shuffled.length-1;i>0;i--) {const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
  const parents = shuffled.map((_, i) => i);
  const root = (i: number): number => parents[i] === i ? i : (parents[i] = root(parents[i]));
  const owners = new Map<string, number>();
  shuffled.forEach((q, i) => {
    if(!Number.isInteger(q.points) || q.points<1 || q.points>10) throw new Error('문항 배점을 확인할 수 없습니다.');
    for(const group of groupsOf(q)) {
      const owner=owners.get(group);
      if(owner!==undefined) parents[root(i)]=root(owner);
      owners.set(group,i);
    }
  });
  const buckets = new Map<number, AssemblyQuestion[]>();
  shuffled.forEach((q,i) => {const key=root(i);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key)!.push(q);});
  count=Math.min(Math.max(0,Math.floor(count)),buckets.size);
  type Node = {id: string; previous?: Node};
  const reachable: Map<number,Node | undefined>[] = Array.from({length:count+1},()=>new Map());
  reachable[0].set(0,undefined);
  let seen=0;
  for(const bucket of buckets.values()) {
    // Descending counts keep every transition on the previous bucket's states.
    for(let n=Math.min(count,++seen);n>0;n--) for(const q of bucket) for(const [sum,previous] of reachable[n-1]) {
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
