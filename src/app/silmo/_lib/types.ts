export type Figure = {
  kind?: "formula";
  id: string;
  svg?: string;
  assetKey?: string;
  caption: string;
};
/** Reader marks from the release, as code-point offsets into the paragraph text. */
export type Mark = { kind: "highlight"; start: number; end: number; level: "key" | "critical" } | { kind: "link"; start: number; end: number; target: string; label: string };
export type PublisherId = "donga" | "miraen" | "visang" | "jihak" | "chunjae";
export type PublisherSource = {
  sourceId: string;
  publisherId: PublisherId;
  shortLabel: string;
  publisherName: string;
  title: string;
  leadAuthor?: string;
  availabilityNote?: string;
};
export type PublisherEvidence = {
  pdfPage: number;
  printedPage: string | null;
  heading?: string;
  location?: string;
  evidenceType?: string;
  relation: "direct" | "application";
  emphasis: "explicit" | "ordinary";
  emphasisReason?: string;
  summary: string;
};
export type PublisherReference = {
  sourceId: string;
  evidence: PublisherEvidence[];
};
export type PublisherAlignment = {
  id: string;
  start: number;
  end: number;
  exact: string;
  learningPoint: string;
  references: PublisherReference[];
};
export type Paragraph = { id: string; text: string; source_refs?: string[]; marks?: Mark[]; publishers?: PublisherAlignment[] };
export type Section = {
  id: string;
  number: number;
  title: string;
  paragraphs: Paragraph[];
  summary: string;
  misconception: string;
  figures: Figure[];
};
export type ChapterMeta = {
  id: string;
  title: string;
  course: string;
  unit: string;
  standard: string;
  revision: string;
  sections: string[];
};
export type SectionMeta = {
  id: string;
  title: string;
  chapterId: string;
  course: string;
  unit: string;
  number: number;
};
export type Chapter = {
  id: string;
  revision: string;
  title: string;
  meta: ChapterMeta;
  sections: Section[];
  examples: {
    id: string;
    title: string;
    prompt: string;
    answer: string;
    steps: string[];
    trap: string;
  }[];
  exercises: {
    id: string;
    prompt: string;
    answer: string;
    explanation: string;
  }[];
  related_item_refs: string[];
};
export type QuestionMeta = {
  id: string;
  revision: string;
  subject: string;
  formId: string;
  number: number;
  title: string;
  chapterIds: string[];
  points: number | null;
};
export type Question = {
  meta: QuestionMeta;
  stem: string;
  blocks: ({ type: "text"; kind?: "condition"; text: string } | ({ type: "figure" } & Figure))[];
  /** statement_combination | single_choice | student_selection | blank_fill */
  format?: string;
  statements: { id: string; label: string; text: string }[];
  options: { id: string; text: string }[];
  issues: unknown[];
};
export type Solution = {
  id: string;
  revision: string;
  sourceRevision: string;
  steps?: ({ type: "text"; text: string } | ({ type: "figure" } & Figure))[];
  answer: string;
  explanation: string;
  options: { option_id: string; correct: boolean; reason: string }[];
  statements: { id: string; label?: string; text: string; truth: boolean | string; reason: string }[];
  note: string;
  /** Textbook sections this question draws on. */
  textbook?: string[];
};
export type SearchResult = {
  id: string;
  type: "paragraph" | "question";
  title: string;
  text: string;
  target: string;
  course: string;
};
