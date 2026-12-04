import type { Track } from "../types";
export function courseSelection(ids: string[], track: Track, catalog: { id: string; track?: Track }[]) {
  const byId = new Map(catalog.map(q => [q.id, q]));
  return [...new Set(ids)].filter(id => byId.has(id) && (byId.get(id)?.track || "medicine") === track);
}
