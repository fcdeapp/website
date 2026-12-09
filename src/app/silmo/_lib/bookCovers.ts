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
/** The small picture of a 단원 (n counts the course's 단원 from 1), shown by its name at the page foot. */
export function lessonArt(id: string, n: number): string | undefined {
  return covers[id] && n > 0 ? `/silmo/covers/lessons/${covers[id]}-${String(n).padStart(2, "0")}.svg` : undefined;
}
/** The same picture in white lines, for the dark band that opens a 단원 in the textbook PDF. */
export function lessonArtWhite(id: string, n: number): string | undefined {
  return lessonArt(id, n)?.replace(/\.svg$/, "-white.svg");
}
export function unitBanner(id: string, n: number): string | undefined {
  return covers[id] && n > 0 ? `/silmo/covers/units/${covers[id]}-u${n}-banner.svg` : undefined;
}
