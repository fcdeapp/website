export type MedicalPurpose = "kmle" | "school" | "comprehensive";
export type QuestionScope = {id: string; track?: "medicine" | "mdeet"; profile?: string; subjectId?: string; domainId?: string; medicalSection?: string};
export const medicalPurposes = [
  {id: "kmle", title: "국시 대비", subject: "국시 대비", description: "국시형 문항으로 구성하는 연습용 시험지입니다."},
  {id: "school", title: "의대 내신", subject: "의대 내신", description: "기초의학·임상의학 내신형 문항을 과목별로 고릅니다."},
  {id: "comprehensive", title: "종합 학습", subject: "의학 종합", description: "출제 유형을 함께 선택하는 종합 학습용 시험지입니다."},
] as const;
export function isMedicalPurpose(value: unknown): value is MedicalPurpose {
  return medicalPurposes.some(p => p.id === value);
}
export function matchesPurpose(q: QuestionScope, purpose: MedicalPurpose): boolean {
  if (q.track === "mdeet" || q.profile?.startsWith("mdeet")) return false;
  if (purpose === "kmle") return q.profile === "kmle";
  if (purpose === "school") return q.profile === "basic-school" || q.profile === "clinical-school";
  return true;
}
export function inferPurpose(ids: string[], catalog: QuestionScope[]): MedicalPurpose {
  const selected = catalog.filter(q => ids.includes(q.id) && q.track !== "mdeet");
  if (!selected.length || selected.every(q => matchesPurpose(q, "kmle"))) return "kmle";
  return selected.every(q => matchesPurpose(q, "school")) ? "school" : "comprehensive";
}
export const purposeInfo = (purpose: MedicalPurpose) => medicalPurposes.find(p => p.id === purpose)!;
