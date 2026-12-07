"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, ChevronLeft, ChevronRight, Filter, ListChecks, NotebookPen, Search, Shuffle, Timer } from "lucide-react";
import { loadQuestion, loadSolution } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { createRecord, latestAttempts, nextReview, saveRecord, useRecords } from "../_lib/store";
import type { Question, Solution } from "../_lib/types";
import { useCatalog } from "../_components/Shell";
import { Figure } from "../_components/Figure";
import { Button, Dialog, Empty, ErrorNotice, Field, Islands, PageHeading, Rich, Row, Segmented, Skeleton, formNumber, optionMark, url, styles as s } from "../_components/UI";

/* eslint-disable @next/next/no-img-element -- static paper thumbnails in an exported site */
export function PaperThumbs({ formId }: { formId: string }) {
  return (
    <span className={s.pageStack} aria-hidden="true">
      <span className={`${s.sheet} ${s.backSheet}`}><img src={`/silmo/exam-previews/${formId}-2.png`} alt="" loading="lazy" /></span>
      <span className={`${s.sheet} ${s.frontSheet}`}><img src={`/silmo/exam-previews/${formId}-1.png`} alt="" loading="lazy" /></span>
    </span>
  );
}

export function Bank() {
  const catalog = useCatalog();
  const router = useRouter();
  const records = useRecords();
  const attempts = useMemo(() => latestAttempts(records), [records]);
  const [subject, setSubject] = useState("전체");
  const [status, setStatus] = useState("전체");
  const [query, setQuery] = useState("");
  const questions = useMemo(
    () => catalog.questions.filter((q) =>
      (subject === "전체" || q.subject === subject) &&
      (status === "전체" || (status === "미풀이" && !attempts[q.id]) || (status === "오답" && attempts[q.id]?.data.correct === false)) &&
      (!query.trim() || q.title.includes(query.trim()))),
    [catalog, subject, status, query, attempts],
  );
  const open = (ids: string[], extra: Record<string, string | number> = {}) => router.push(url("quiz", { ids: ids.join(","), ...extra }));
  const wrong = catalog.questions.filter((q) => attempts[q.id]?.data.correct === false);
  return (
    <div>
      <PageHeading title="문제" lead={`통합사회와 통합과학 ${catalog.forms.length}회분, ${catalog.questions.length}문항입니다. 회차를 고르면 1번부터 풀 수 있습니다.`} />
      <div className={s.formGrid}>
        {catalog.forms.map((f) => {
          const solved = f.questions.filter((id) => attempts[id]);
          const right = solved.filter((id) => attempts[id].data.correct);
          return (
            <Link key={f.id} className={s.formCard} href={url("quiz", { ids: f.questions.join(",") })}>
              <small><span>{f.subject}</span><span>{f.questions.length}문항</span></small>
              <strong>{f.title}</strong>
              <span className={s.formFoot}>
                {solved.length ? `${solved.length}문항 풀이` : "풀지 않음"}
                <small>{solved.length ? `정답 ${right.length}문항` : "처음부터 풀기"}</small>
              </span>
              <PaperThumbs formId={f.id} />
            </Link>
          );
        })}
      </div>

      <h2 style={{ marginTop: 56 }}>문항 찾기</h2>
      <Islands label="문항 도구" items={[
        { key: "search", label: "검색", icon: Search, content: <Field label="발문에 들어간 말" value={query} onChange={setQuery} placeholder="예: 판 경계, 시장 실패" /> },
        { key: "filter", label: "조건", icon: Filter, content: (
          <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
            <Segmented label="과목" value={subject} onChange={setSubject} items={["전체", "통합사회", "통합과학"].map((v) => ({ value: v, label: v }))} />
            <Segmented label="풀이 상태" value={status} onChange={setStatus} items={["전체", "미풀이", "오답"].map((v) => ({ value: v, label: v }))} />
          </div>
        ) },
        { key: "exam", label: "시험처럼", icon: Timer, content: (
          <div>
            <p className={s.muted} style={{ marginBottom: 12 }}>채점과 해설은 마지막에 한 번에 확인합니다.</p>
            {catalog.forms.map((f) => <Row key={f.id} title={f.title} meta={`${f.questions.length}문항`} href={url("quiz", { ids: f.questions.join(","), exam: 1 })} />)}
          </div>
        ) },
        { key: "random", label: "무작위 10", icon: Shuffle, onClick: () => open([...questions].sort(() => Math.random() - 0.5).slice(0, 10).map((q) => q.id)) },
        { key: "wrong", label: "틀린 문제", icon: ListChecks, badge: wrong.length, onClick: () => wrong.length ? open(wrong.map((q) => q.id)) : router.push(url("review")) },
      ]} />
      <p className={s.muted}>{questions.length}문항</p>
      {questions.map((item) => (
        <Row key={item.id} number={String(item.number).padStart(2, "0")} title={<Rich text={item.title} />}
          subtitle={`${item.subject} ${formNumber(item.formId)}회${item.points ? ` · ${item.points}점` : ""}`}
          meta={attempts[item.id] ? (attempts[item.id].data.correct ? "정답" : "오답") : undefined}
          href={url("quiz", { ids: questions.map((q) => q.id).join(","), index: questions.indexOf(item) })} />
      ))}
      {!questions.length && <Empty title="조건에 맞는 문항이 없습니다." detail="검색어나 조건을 바꿔 보세요." />}
    </div>
  );
}

/** The question as it is printed on the paper. */
function QuestionBody({ question, selected, onSelect, solution }: { question: Question; selected: string; onSelect: (v: string) => void; solution?: Solution }) {
  const points = question.meta.points;
  return (
    <div className={s.question}>
      <p className={s.stem}><b>{question.meta.number}.</b><span><Rich text={question.stem} />{points && points !== 2 ? ` [${points}점]` : ""}</span></p>
      {question.blocks.map((b, i) => b.type === "figure" ? <Figure key={i} figure={b} plain />
        : <p key={i} className={b.kind === "condition" ? s.condition : s.material}><Rich text={b.text} /></p>)}
      {question.issues.length > 0 && <ErrorNotice error={new Error("이 문항의 일부 자료를 표시할 수 없습니다.")} />}
      {question.statements.length > 0 && (question.format === "student_selection" ? (
        <div className={s.dialogue}>
          {question.statements.map((st) => <p key={st.id}><span>학생 {st.label}</span><span><Rich text={st.text} /></span></p>)}
        </div>
      ) : (
        <div className={s.bogi}>
          <span className={s.bogiTitle}>&lt;보 기&gt;</span>
          {question.statements.map((st) => <p key={st.id}><span>{st.label}.</span><span><Rich text={st.text} /></span></p>)}
        </div>
      ))}
      <div className={s.options} role="radiogroup" aria-label="선지" data-layout={question.options.every((o) => o.text.replace(/<[^>]+>/g, "").length <= 7) ? "row" : undefined}>
        {question.options.map((option, index) => {
          const active = selected === option.id;
          const correct = solution?.answer === option.id;
          return (
            <button key={option.id} type="button" role="radio" aria-checked={active} disabled={!!solution} className={s.option}
              data-correct={!!solution && correct} data-incorrect={!!solution && active && !correct} onClick={() => onSelect(option.id)}>
              <span className={s.optionNumber}>{index + 1}</span>
              <span className={s.optionCopy}>
                <Rich text={option.text} />
                {solution && (correct || active) && <span className={s.optionStatus}>{correct ? "정답" : "고른 답"}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Explanation({ question, solution, selected }: { question: Question; solution: Solution; selected: string }) {
  const catalog = useCatalog();
  const answer = question.options.findIndex((o) => o.id === solution.answer);
  const right = solution.answer === selected;
  const sections = (solution.textbook || []).map((id) => catalog.sections.find((x) => x.id === id)).filter(Boolean);
  return (
    <section className={s.explain} aria-label="해설">
      <div className={s.verdict} data-correct={selected ? right : undefined}>
        <strong>{!selected ? "미응답" : right ? "정답" : "오답"}</strong>
        <span>정답 {optionMark(answer)}{selected && !right ? ` · 고른 답 ${optionMark(question.options.findIndex((o) => o.id === selected))}` : ""}</span>
      </div>
      <div className={s.explainBody}>
        {solution.statements?.length ? (
          <div className={s.truth}>
            {solution.statements.map((st) => {
              const yes = st.truth === true || st.truth === "true" || st.truth === "참";
              return (
                <div key={st.id}>
                  <span>{question.format === "student_selection" ? st.label : `${st.label}.`}</span>
                  <span><Rich text={st.text} /></span>
                  <em data-true={yes}>{yes ? "옳음" : "옳지 않음"}</em>
                  <p><Rich text={st.reason} /></p>
                </div>
              );
            })}
          </div>
        ) : solution.explanation ? <p><Rich text={solution.explanation} /></p> : null}
        {solution.steps?.map((step, i) => step.type === "figure" ? <Figure key={i} figure={step} plain /> : <p key={i}><Rich text={step.text} /></p>)}
        {!solution.statements?.length && solution.options?.some((o) => o.reason?.trim()) && (
          <div className={s.optionReasons}>
            {solution.options.filter((o) => o.reason?.trim()).map((o) => {
              const i = question.options.findIndex((x) => x.id === o.option_id);
              return <p key={o.option_id}><span>{optionMark(i)}</span><span><Rich text={o.reason} /></span></p>;
            })}
          </div>
        )}
      </div>
      {sections.length > 0 && (
        <div className={s.textbookLinks}>
          {sections.map((x) => <Link key={x!.id} href={url("lesson", { id: x!.id })}>{x!.course} · {x!.title}</Link>)}
        </div>
      )}
    </section>
  );
}

export function Quiz() {
  const params = useSearchParams();
  return <QuizRun key={params.toString()} />;
}

function QuizRun() {
  const catalog = useCatalog();
  const params = useSearchParams();
  const records = useRecords();
  const ids = (params.get("ids") || "").split(",").filter((id) => catalog.questions.some((q) => q.id === id));
  const [index, setIndex] = useState(Math.min(Math.max(0, Number(params.get("index")) || 0), Math.max(0, ids.length - 1)));
  const exam = params.get("exam") === "1";
  const id = ids[index];
  const { value: q, error, retry } = useLoad(() => loadQuestion(id || ""), id || "");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [solutions, setSolutions] = useState<Record<string, Solution>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const [finished, setFinished] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const started = useRef(Date.now());
  const choice = selected[id] || "";
  const solution = solutions[id];
  const meta = catalog.questions.find((x) => x.id === id);
  const form = catalog.forms.find((f) => f.id === meta?.formId);
  const bookmarked = !!records["bookmark:" + id] && !records["bookmark:" + id].deleted;
  const grade = async (question: Question, pick: string) => {
    const answer = await loadSolution(question.meta.id);
    const correct = answer.answer === pick;
    await createRecord("attempt", {
      questionId: question.meta.id, revision: question.meta.revision, selected: pick, correct, answer: answer.answer,
      elapsedSeconds: Math.round((Date.now() - started.current) / 1000), snapshot: { question, solution: answer }, exam,
    });
    if (!correct) await saveRecord("review", question.meta.id, { questionId: question.meta.id, ...nextReview({}, "again") });
    return answer;
  };
  const submit = async () => {
    if (!q || !choice || busy || solution) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const answer = await grade(q, choice);
      setSolutions((v) => ({ ...v, [id]: answer }));
    } catch (e) { setFailure(e); } finally { setBusy(false); }
  };
  const finish = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const result: Record<string, Solution> = { ...solutions };
      for (const qid of ids) if (selected[qid] && !result[qid]) result[qid] = await grade(await loadQuestion(qid), selected[qid]);
      setSolutions(result);
      setFinished(true);
      window.scrollTo({ top: 0 });
    } catch (e) { setFailure(e); } finally { setBusy(false); }
  };
  const move = (v: number) => {
    setIndex(v);
    started.current = Date.now();
    window.scrollTo({ top: 0 });
    setFailure(undefined);
  };
  if (!ids.length) return <Empty title="풀 수 있는 문항이 없습니다." action={<Button href={url("questions")}>문제 목록</Button>} />;
  if (finished) {
    const attempted = ids.filter((x) => selected[x]);
    const correct = attempted.filter((x) => solutions[x]?.answer === selected[x]);
    return (
      <div className={s.paper}>
        <PageHeading title="채점 결과" lead={`${attempted.length}문항 응답 · ${ids.length - attempted.length}문항 미응답`} />
        <p className={s.score}>{correct.length}<small> / {ids.length}</small></p>
        <div className={s.answerGrid}>
          {ids.map((qid, i) => (
            <button key={qid} type="button" data-state={!selected[qid] ? "empty" : solutions[qid]?.answer === selected[qid] ? "correct" : "wrong"}
              onClick={() => { setFinished(false); move(i); }}>
              {catalog.questions.find((x) => x.id === qid)?.number}
              <small>{!selected[qid] ? "미응답" : solutions[qid]?.answer === selected[qid] ? "정답" : "오답"}</small>
            </button>
          ))}
        </div>
        <div className={s.actions}>
          <Button primary href={url("review")}>틀린 문제 복습</Button>
          <Button href={url("questions")}>문제 목록</Button>
        </div>
      </div>
    );
  }
  return (
    <div className={s.paper}>
      <div className={s.paperHead}>
        <div>
          <small>{form ? form.title : meta?.subject}{exam ? " · 시험처럼 풀기" : ""}</small>
          <h1>{meta?.number}번<span>{index + 1} / {ids.length}</span></h1>
        </div>
        {exam && <Button quiet disabled={busy} onClick={() => void finish()}>답안 제출</Button>}
      </div>
      <span className={s.progress}><i style={{ width: `${((index + 1) / ids.length) * 100}%` }} /></span>
      {q ? (
        <>
          <QuestionBody question={q} selected={choice} onSelect={(pick) => setSelected((v) => ({ ...v, [id]: pick }))} solution={solution} />
          {!!failure && <ErrorNotice error={failure} />}
          <div className={s.quizActions}>
            <div>
              <Button quiet disabled={index === 0} onClick={() => move(index - 1)}><ChevronLeft size={16} aria-hidden="true" /> 이전</Button>
              {index < ids.length - 1
                ? <Button quiet disabled={busy} onClick={() => move(index + 1)}>다음 <ChevronRight size={16} aria-hidden="true" /></Button>
                : <Button disabled={busy} onClick={() => void finish()}>마치고 채점</Button>}
            </div>
            {!exam && !solution && <Button primary onClick={() => void submit()} disabled={!choice || busy || !!q.issues.length}>{busy ? "채점 중" : "채점하기"}</Button>}
          </div>
          <div className={s.quizTools}>
            <button type="button" aria-pressed={bookmarked} onClick={() => void saveRecord("bookmark", id, { questionId: id, title: q.stem }, bookmarked).catch(setFailure)}>
              <Bookmark size={16} aria-hidden="true" /> 책갈피
            </button>
            <button type="button" onClick={() => { setNote(String(records["note:question:" + id]?.data.text || "")); setNoteOpen(true); }}>
              <NotebookPen size={16} aria-hidden="true" /> 메모
            </button>
          </div>
          {solution && <Explanation question={q} solution={solution} selected={choice} />}
        </>
      ) : error ? <ErrorNotice error={error} retry={retry} /> : <Skeleton lines={10} />}
      <Dialog open={noteOpen} onClose={() => setNoteOpen(false)} title={`${meta?.number}번 메모`}>
        <Field label="풀이 메모" multiline value={note} onChange={setNote} autoFocus />
        <Button primary block onClick={() => {
          void saveRecord("note", "question:" + id, { questionId: id, text: note, title: q?.stem }).catch(setFailure);
          setNoteOpen(false);
        }}>저장</Button>
      </Dialog>
    </div>
  );
}

export function History() {
  const catalog = useCatalog();
  const records = useRecords();
  const [view, setView] = useState<string | null>(null);
  const attempts = Object.values(records).filter((r) => r.kind === "attempt" && !r.deleted).sort((a, b) => b.updatedAt - a.updatedAt);
  const record = attempts.find((a) => a.id === view);
  const snapshot = record?.data.snapshot as { question: Question; solution: Solution } | undefined;
  return (
    <div>
      <PageHeading title="풀이 기록" lead="풀었을 때의 문항과 해설을 그대로 보관합니다." />
      {attempts.length ? attempts.map((r) => {
        const meta = catalog.questions.find((q) => q.id === r.data.questionId);
        return (
          <Row key={r.id} title={meta ? <Rich text={meta.title} /> : String(r.data.questionId)}
            subtitle={`${meta ? `${meta.subject} ${formNumber(meta.formId)}회 ${meta.number}번 · ` : ""}${new Date(r.updatedAt).toLocaleDateString("ko-KR")}`}
            meta={r.data.correct ? "정답" : "오답"} onClick={() => setView(r.id)} />
        );
      }) : <Empty title="풀이 기록이 없습니다." detail="문항을 채점하면 여기에 남습니다." action={<Button href={url("questions")}>문제 풀기</Button>} />}
      <Dialog wide open={!!view} title="풀이 기록" onClose={() => setView(null)}>
        {snapshot ? (
          <>
            <QuestionBody question={snapshot.question} selected={String(record?.data.selected)} onSelect={() => {}} solution={snapshot.solution} />
            <Explanation question={snapshot.question} solution={snapshot.solution} selected={String(record?.data.selected)} />
          </>
        ) : <p className={s.muted}>저장된 문항 사본이 없습니다.</p>}
      </Dialog>
    </div>
  );
}
