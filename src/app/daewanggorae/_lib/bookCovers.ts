/** Cover artwork mapped to stable domain IDs; unknown future domains keep the standard cover. */
const covers: Record<string, string> = {"01-anatomy": "medicine-01", "02-biomedical-sciences": "medicine-02", "03-pathology-pharmacology": "medicine-03", "04-immunity-infection": "medicine-04", "05-internal-medicine": "medicine-05", "06-surgery": "medicine-06", "07-obgyn-pediatrics": "medicine-07", "08-neuroscience-psychiatry": "medicine-08", "09-clinical-diagnostics": "medicine-09", "10-prevention-clerkships": "medicine-10", "01-cell": "mdeet-01", "02-metabolism-signaling": "mdeet-02", "03-genetics-molecular": "mdeet-03", "04-immunity": "mdeet-04", "05-animal-physiology": "mdeet-05", "06-microbes-viruses": "mdeet-06", "11-general-chemistry": "mdeet-07", "12-organic-chemistry": "mdeet-08"};
export function bookCover(id: string): string | undefined {
  return covers[id] ? `/daewanggorae/covers/${covers[id]}.svg` : undefined;
}
