import type { DisplayQuestion } from '../questions/model';
/** Classroom scoring is explicit, not a claim about official KMLE item weights. */
export function questionPoints(q: Pick<DisplayQuestion,'prompt'|'leadIn'|'profile'|'points'>): number {
  if (Number.isInteger(q.points) && q.points! > 0 && q.points! <= 10) return q.points!;
  const printed = /\[(\d+)점\]/.exec((q.prompt || '')+' '+(q.leadIn || ''));
  if(printed && +printed[1]>0 && +printed[1]<=10) return +printed[1];
  return q.profile?.startsWith('mdeet') ? 4 : 1;
}
