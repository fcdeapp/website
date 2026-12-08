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
