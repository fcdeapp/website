"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loadQuestion, loadSolution } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { createRecord, latestAttempts, nextReview, saveRecord, useRecords } from "../_lib/store";
import type { Question, Solution } from "../_lib/types";
import { useCatalog } from "../_components/Shell";
import { Figure } from "../_components/Figure";
import { Button, Chips, Empty, ErrorNotice, Field, Heading, Island, Page, Row, Sheet, Skeleton, url, styles as s } from "../_components/UI";

const MARKS = "①②③④⑤⑥⑦⑧⑨";
const mark = (n: number) => MARKS[n] || String(n + 1);

export function Bank() {
  const catalog = useCatalog();
  const router = useRouter();
  const records = useRecords();
  const attempts = useMemo(() => latestAttempts(records), [records]);
  const [tools, setTools] = useState(false);
  const [subject, setSubject] = useState("전체");
  const [status, setStatus] = useState("전체");
  const [form, setForm] = useState("전체");
  const [query, setQuery] = useState("");
  const questions = useMemo(
    () => catalog.questions.filter((q) =>
      (subject === "전체" || q.subject === subject) &&
      (status === "전체" || (status === "미풀이" && !attempts[q.id]) || (status === "오답" && attempts[q.id]?.data.correct === false)) &&
      (form === "전체" || q.formId === form) &&
      (q.title + " " + q.id).includes(query)),
    [catalog, subject, status, form, query, attempts],
  );
  const start = (exam = false) => {
    setTools(false);
    if (questions.length) router.push(url("quiz", { ids: questions.map((q) => q.id).join(","), exam: exam ? 1 : undefined }));
  };
  return (
    <Page>
      <div style={{ paddingTop: 12, paddingBottom: 24 }}>
        <div className={s.headRow}>
          <Heading>문제풀이</Heading>
          <Island icon="control" label="문제 선택" onClick={() => setTools(true)} />
        </div>
        <p className={s.lead}>이해한 만큼, 차근차근.</p>
        <p className={`${s.p} ${s.muted} ${s.tiny}`} style={{ marginTop: 20 }}>{questions.length}문항</p>
      </div>
      {questions.map((item, i) => (
        <Row key={item.id} number={String(item.number).padStart(2, "0")} title={item.title}
          subtitle={`${item.subject} · ${Number(item.formId.split(".")[1])}회 · ${attempts[item.id] ? (attempts[item.id].data.correct ? "다시 풀기" : "복습하기") : "미풀이"}`}
          href={url("quiz", { ids: questions.map((q) => q.id).join(","), index: i })} />
      ))}
      {!questions.length && <Empty title="조건에 맞는 문제가 없습니다." detail="문제 선택에서 조건을 바꿔 주세요." />}
      <Sheet title="문제 선택" open={tools} onClose={() => setTools(false)}>
        <Field label="문제 검색" value={query} onChange={setQuery} />
        <Chips items={["전체", "통합사회", "통합과학"]} value={subject} onChange={(v) => { setSubject(v); setForm("전체"); }} label="과목" />
        <Chips items={["전체", "미풀이", "오답"]} value={status} onChange={setStatus} label="풀이 상태" />
        <p className={`${s.p} ${s.muted} ${s.small}`} style={{ marginTop: 12 }}>회차</p>
        <Chips items={["전체", ...catalog.forms.filter((f) => subject === "전체" || f.subject === subject).map((f) => f.id)]} value={form} onChange={setForm} label="회차" />
        <div style={{ display: "grid", gap: 2 }}>
          <Button block disabled={!questions.length} onClick={() => start()}>선택한 {questions.length}문항 풀기</Button>
          <Button block secondary disabled={!questions.length} onClick={() => start(true)}>시험처럼 풀기</Button>
          <Button block secondary disabled={!questions.length} onClick={() => {
            setTools(false);
            const ids = [...questions].sort(() => Math.random() - 0.5).slice(0, 10).map((q) => q.id);
            if (ids.length) router.push(url("quiz", { ids: ids.join(",") }));
          }}>무작위 10문항</Button>
        </div>
      </Sheet>
    </Page>
  );
}

function QuestionBody({ question, selected, onSelect, solution }: { question: Question; selected: string; onSelect: (v: string) => void; solution?: Solution }) {
  return (
    <>
      <p className={s.stem}>{question.stem}</p>
      {question.blocks.map((b, i) => b.type === "figure" ? <Figure key={i} figure={b} /> : <p key={i} className={s.qtext}>{b.text}</p>)}
      {question.issues.length > 0 && <ErrorNotice error={new Error("이 문항의 일부 자료를 표시할 수 없습니다. 다른 문항을 풀거나 자료 오류를 알려 주세요.")} />}
      {question.statements.length > 0 && (
        <div className={s.statements}>
          {question.statements.map((st) => (
            <div key={st.id} className={s.statement}><span>{st.label}.</span><span style={{ whiteSpace: "pre-wrap" }}>{st.text}</span></div>
          ))}
        </div>
      )}
      <div className={s.options} role="radiogroup" aria-label="선지">
        {question.options.map((option, index) => {
          const active = selected === option.id;
          const correct = solution?.answer === option.id;
          return (
            <button key={option.id} type="button" role="radio" aria-checked={active} disabled={!!solution} className={s.option}
              data-correct={!!solution && correct} data-wrong={!!solution && active && !correct} onClick={() => onSelect(option.id)}>
              <span className={s.optionMark}>{mark(index)}</span>
              <span style={{ flex: 1, whiteSpace: "pre-wrap" }}>{option.text}</span>
              {solution && correct && <span style={{ color: "var(--success)" }}>✓</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Explanation({ solution, selected }: { solution: Solution; selected: string }) {
  return (
    <div className={s.explain}>
      <Heading small>{solution.answer === selected ? "잘 풀었어요" : "다시 짚어볼까요"}</Heading>
      <p className={`${s.muted} ${s.small}`}>정답 {mark(Number(solution.answer) - 1) || solution.answer}</p>
      <p>{solution.explanation}</p>
      {solution.steps?.map((step, i) => step.type === "figure" ? <Figure key={i} figure={step} /> : <p key={i} className={`${s.muted} ${s.small}`}>{step.text}</p>)}
      {solution.statements.map((st) => (
        <div key={st.id} style={{ display: "grid", gap: 6 }}>
          <p className={s.small} style={{ fontWeight: 600 }}>{st.text}</p>
          <p className={`${s.muted} ${s.small}`}>{st.reason}</p>
        </div>
      ))}
      {solution.options.map((o) => (
        <div key={o.option_id} style={{ display: "grid", gap: 6 }}>
          <p className={s.small} style={{ fontWeight: 600 }}>{mark(Number(o.option_id) - 1)} {o.correct ? "정답" : "오답"}</p>
          <p className={`${s.muted} ${s.small}`}>{o.reason}</p>
        </div>
      ))}
    </div>
  );
}

export function Quiz() {
  const params = useSearchParams();
  const key = params.toString();
  return <QuizRun key={key} />;
}

function QuizRun() {
  const catalog = useCatalog();
  const router = useRouter();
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
  const [tools, setTools] = useState(false);
  const [note, setNote] = useState("");
  const started = useRef(Date.now());
  const choice = selected[id] || "";
  const solution = solutions[id];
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
  if (!ids.length) return <Page><Empty title="풀 수 있는 문제가 없습니다." action={<Button href={url("questions")}>문제풀이로</Button>} /></Page>;
  if (finished) {
    const attempted = ids.filter((x) => selected[x]);
    const correct = attempted.filter((x) => solutions[x]?.answer === selected[x]);
    return (
      <Page reader>
        <Heading>이번 학습</Heading>
        <p className={s.score}>{correct.length}<small> / {ids.length}</small></p>
        <p className={`${s.p} ${s.muted}`} style={{ marginBottom: 20 }}>{attempted.length}문항 풀이 · {ids.length - attempted.length}문항 미응답</p>
        {ids.map((qid) => (
          <Row key={qid} title={`${catalog.questions.find((x) => x.id === qid)?.number}번`}
            subtitle={!selected[qid] ? "미응답" : solutions[qid]?.answer === selected[qid] ? "정답" : "복습하기"}
            onClick={() => { setFinished(false); move(ids.indexOf(qid)); }} />
        ))}
        <div style={{ display: "grid", gap: 2, marginTop: 12 }}>
          <Button block href={url("review")}>복습으로 이어가기</Button>
          <Button block secondary onClick={() => router.back()}>돌아가기</Button>
        </div>
      </Page>
    );
  }
  return (
    <Page reader>
      {q ? (
        <>
          <div className={s.headRow}>
            <div>
              <p className={`${s.p} ${s.muted} ${s.tiny}`}>{q.meta.subject} · {Number(q.meta.formId.split(".")[1])}회</p>
              <h2 className={s.subtitle} style={{ margin: 0 }}>{q.meta.number}번 <span className={`${s.muted} ${s.small}`} style={{ fontWeight: 400 }}> {index + 1} / {ids.length}</span></h2>
            </div>
            <Island icon="control" label="풀이 도구" onClick={() => { setNote(String(records["note:question:" + id]?.data.text || "")); setTools(true); }} />
          </div>
          <QuestionBody question={q} selected={choice} onSelect={(pick) => setSelected((v) => ({ ...v, [id]: pick }))} solution={solution} />
          {!!failure && <ErrorNotice error={failure} />}
          {busy && <Skeleton lines={2} />}
          {!exam && !solution && <Button block onClick={() => void submit()} disabled={!choice || busy || !!q.issues.length}>답안 제출</Button>}
          {solution && <Explanation solution={solution} selected={choice} />}
          <div style={{ marginTop: 22, display: "grid", gap: 2 }}>
            {index < ids.length - 1
              ? <Button block secondary={!solution && !exam} disabled={busy} onClick={() => move(index + 1)}>다음 문항</Button>
              : <Button block disabled={busy} onClick={() => void finish()}>학습 마치기</Button>}
            {index > 0 && <Button block secondary onClick={() => move(index - 1)}>이전 문항</Button>}
            {exam && index < ids.length - 1 && <Button block secondary disabled={busy} onClick={() => void finish()}>전체 답안 제출</Button>}
          </div>
        </>
      ) : error ? <ErrorNotice error={error} retry={retry} /> : <Skeleton lines={10} />}
      <Sheet open={tools} onClose={() => setTools(false)} title="풀이 도구">
        <Button block secondary onClick={() => {
          const on = !!records["bookmark:" + id] && !records["bookmark:" + id].deleted;
          void saveRecord("bookmark", id, { questionId: id, title: q?.stem }, on).catch(setFailure);
          setTools(false);
        }}>문항 책갈피{records["bookmark:" + id] && !records["bookmark:" + id].deleted ? "해제" : "추가"}</Button>
        <Field label="나의 풀이 메모" multiline value={note} onChange={setNote} />
        <Button block secondary onClick={() => {
          void saveRecord("note", "question:" + id, { questionId: id, text: note, title: q?.stem }).catch(setFailure);
          setTools(false);
        }}>메모 저장</Button>
        {q?.meta.chapterIds.map((cid) => (
          <Button key={cid} block secondary href={url("chapter", { id: cid })}>교과서 · {catalog.chapters.find((c) => c.id === cid)?.title}</Button>
        ))}
      </Sheet>
    </Page>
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
    <Page>
      <div style={{ marginBottom: 20 }}><Heading>풀이 기록</Heading></div>
      {attempts.length ? attempts.map((r) => (
        <Row key={r.id} title={catalog.questions.find((q) => q.id === r.data.questionId)?.title || String(r.data.questionId)}
          subtitle={`${new Date(r.updatedAt).toLocaleDateString("ko-KR")} · ${r.data.correct ? "정답" : "오답"}`} onClick={() => setView(r.id)} />
      )) : <Empty title="아직 풀이 기록이 없습니다." detail="문제를 풀면 당시의 문제와 해설이 함께 보관됩니다." />}
      <Sheet open={!!view} title="당시의 풀이" onClose={() => setView(null)}>
        {snapshot ? (
          <>
            <QuestionBody question={snapshot.question} selected={String(record?.data.selected)} onSelect={() => {}} solution={snapshot.solution} />
            <Explanation solution={snapshot.solution} selected={String(record?.data.selected)} />
          </>
        ) : <p className={s.muted}>저장된 문제 사본이 없습니다.</p>}
      </Sheet>
    </Page>
  );
}
