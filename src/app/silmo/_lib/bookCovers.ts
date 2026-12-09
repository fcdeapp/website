/** White illustrated A4 covers mapped to stable course IDs. */
const covers: Record<string, string> = {
  통합사회1: "social-01",
  통합사회2: "social-02",
  통합과학1: "science-01",
  통합과학2: "science-02",
};

export function bookCover(id: string): string | undefined {
  return covers[id] ? `/silmo/covers/${covers[id]}.svg` : undefined;
}

/** A 대단원's A4 cover (n counts the course's 대단원 from 1), and the wide banner made from it. */
export function unitCover(id: string, n: number): string | undefined {
  return covers[id] && n > 0 ? `/silmo/covers/units/${covers[id]}-u${n}.svg` : undefined;
}
export function unitBanner(id: string, n: number): string | undefined {
  return covers[id] && n > 0 ? `/silmo/covers/units/${covers[id]}-u${n}-banner.svg` : undefined;
}
