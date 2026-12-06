import { getCatalog } from "../content";
import { medicalSectionOf } from "./medicalSections";
import { questionPoints } from "./score";
import { loadQuestion, submitQuestion } from "../questions";
import { optionLabel, type DisplayQuestion, type Grade } from "../questions/model";
import { paperText, type PaperKind, type PaperQuestion } from "./paper";

type Solution = { question: DisplayQuestion; grade: Grade };
const answers = new Map<string, Promise<Solution>>();
/** The existing guest grading endpoint is read-only: no attempt or learner record is saved.
 * Cache only in memory, after an explicit answer/solution request; never bundle answer keys. */
async function solution(id: string): Promise<Solution> {
  const question = await loadQuestion(id);
  const key = `${question.id}@${question.revision}:${question.fingerprint}`;
  let pending = answers.get(key);
  if (!pending) {
    pending = submitQuestion(question, question.options[0].id).then(grade => ({ question, grade }));
    answers.set(key, pending);
    pending.catch(() => { answers.delete(key); });
    if (answers.size > 80) answers.delete(answers.keys().next().value!);
  }
  return pending;
}
export function solutionMarkup(question: DisplayQuestion, grade: Grade, kind: Exclude<PaperKind, "questions">): PaperQuestion {
  const answerIndex = question.options.findIndex(o => o.id === grade.answer);
  if (grade.id !== question.id || grade.revision !== question.revision || grade.fingerprint !== question.fingerprint || answerIndex < 0)
    throw new Error("문항과 해설의 버전이 다릅니다.");
  const answer = `<span class="answer-line"><span class="answer-label">정답</span> <strong>${optionLabel(answerIndex)}</strong></span>`;
  const details = kind === "solutions" ? `<section class="solution-summary"><h3>해설</h3><p>${paperText(grade.explanation)}</p></section><section class="answer-options"><h3>선지별 풀이</h3>${question.options.map((option, i) => {
    const rationale = grade.optionRationales[option.id];
    return `<section class="answer-option"><span class="option-number">${optionLabel(i)}</span><div><b>${paperText(option.text)}</b><p${rationale ? "" : ' class="answer-missing"'}>${paperText(rationale || "이 선지의 개별 해설은 아직 제공되지 않습니다.")}</p></div></section>`;
  }).join("")}</section>` : "";
  return { id: question.id, profile: question.profile, revision: question.revision, fingerprint: question.fingerprint, points: questionPoints(question), html: `<article class="q answer-entry" data-paper-id="${question.id}"><header class="solution-head"><b class="no"></b>${answer}</header>${details}</article>` };

}
export async function paperAnswer(id: string, kind: Exclude<PaperKind, "questions">) {
  const { question, grade } = await solution(id);
  return {...solutionMarkup(question, grade, kind), medicalSection: medicalSectionOf((await getCatalog()).questions.find(entry=>entry.id===id) || {})};
}
/** Index of the correct option for a printed answer key (textbook 확인 문제). */
export async function correctOptionIndex(id: string): Promise<number> {
  const { question, grade } = await solution(id);
  if (grade.id !== question.id || grade.revision !== question.revision || grade.fingerprint !== question.fingerprint) throw new Error("문항과 해설의 버전이 다릅니다.");
  return question.options.findIndex(o => o.id === grade.answer);
}
