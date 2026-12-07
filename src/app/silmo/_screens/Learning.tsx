"use client";
import { useState } from "react";
import { Bookmark, CalendarCheck, History as HistoryIcon, NotebookPen, RotateCcw, UserRound } from "lucide-react";
import { loadChapter } from "../_lib/content";
import { latestAttempts, nextReview, saveRecord, study, useRecords } from "../_lib/store";
import { useUser } from "../_lib/auth";
import { useCatalog } from "../_components/Shell";
import { Button, Dialog, Empty, ErrorNotice, Field, Islands, PageHeading, Rich, Row, Segmented, Skeleton, formNumber, url, styles as s } from "../_components/UI";

export function Study() {
  const catalog = useCatalog();
  const user = useUser();
  const records = useRecords();
  const attempts = Object.values(records).filter((r) => r.kind === "attempt" && !r.deleted);
  const latest = latestAttempts(records);
  const readings = Object.values(records).filter((r) => r.kind === "reading" && !r.deleted);
  const minutes = Math.floor(readings.reduce((sum, r) => sum + Number(r.data.seconds || 0), 0) / 60);
  const due = Object.values(records).filter((r) => r.kind === "review" && !r.deleted && Number(r.data.due) <= Date.now());
  const solved = Object.values(latest);
  return (
    <div>
      <PageHeading title="나의 학습" lead={user ? `${user.username || user.email} 계정에 동기화됩니다.` : "기록은 이 브라우저에 저장됩니다. 로그인하면 다른 기기에서도 볼 수 있습니다."} />
      <Islands label="학습 기록" items={[
        { key: "review", label: "복습", icon: RotateCcw, badge: due.length, href: url("review") },
        { key: "saved", label: "책갈피", icon: Bookmark, href: url("saved") },
        { key: "notes", label: "메모", icon: NotebookPen, href: url("notes") },
        { key: "plan", label: "학습 계획", icon: CalendarCheck, href: url("plan") },
        { key: "history", label: "풀이 기록", icon: HistoryIcon, href: url("history") },
        { key: "account", label: "계정", icon: UserRound, href: url("account") },
      ]} />
      <div className={s.stats}>
        <div><b>{minutes}</b><span>읽은 시간(분)</span></div>
        <div><b>{solved.length}</b><span>푼 문항</span></div>
        <div><b>{solved.filter((r) => r.data.correct).length}</b><span>맞힌 문항</span></div>
      </div>
      <p className={s.muted}>같은 문항을 여러 번 풀면 마지막 결과로 셉니다. 전체 풀이 {attempts.length}회.</p>

      <section className={s.section}>
        <h2>교과서 진도</h2>
        <div className={s.courseProgress}>
          {catalog.courses.map((c) => {
            const ids = catalog.sections.filter((x) => x.course === c.id).map((x) => x.id);
            const complete = ids.filter((id) => records["progress:" + id]?.data.completed).length;
            return (
              <div key={c.id}>
                <div><span>{c.title}</span><small>{complete} / {ids.length}절</small></div>
                <div className={s.bar} role="progressbar" aria-label={c.title + " 진도"} aria-valuemin={0} aria-valuemax={ids.length} aria-valuenow={complete}>
                  <i style={{ width: `${ids.length ? (100 * complete) / ids.length : 0}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <section className={s.section}>
        <h2>모의고사</h2>
        {catalog.forms.map((f) => {
          const done = f.questions.filter((id) => latest[id]);
          const right = done.filter((id) => latest[id].data.correct).length;
          return <Row key={f.id} title={f.title} subtitle={done.length ? `${done.length}/${f.questions.length}문항 풀이 · 정답 ${right}` : "풀지 않음"}
            href={url("quiz", { ids: f.questions.join(",") })} />;
        })}
      </section>
    </div>
  );
}

export function Saved() {
  const catalog = useCatalog();
  const records = useRecords();
  const [filter, setFilter] = useState("all");
  const saved = Object.values(records).filter((r) => !r.deleted && (r.kind === "bookmark" || r.kind === "highlight") && (filter === "all" || r.kind === filter))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <div className={s.reader}>
      <PageHeading title="책갈피">
        <Segmented label="종류" value={filter} onChange={setFilter} items={[{ value: "all", label: "전체" }, { value: "bookmark", label: "책갈피" }, { value: "highlight", label: "형광펜" }]} />
      </PageHeading>
      {saved.length ? saved.map((r) => {
        const section = catalog.sections.find((x) => x.id === r.data.sectionId);
        const question = catalog.questions.find((q) => q.id === r.data.questionId);
        return (
          <Row key={r.id} title={<Rich text={String(question?.title || r.data.title || section?.title || "표시한 문단")} />}
            subtitle={question ? `${question.subject} ${formNumber(question.formId)}회 ${question.number}번` : `${section?.course || ""} · ${r.kind === "highlight" ? "형광펜" : "책갈피"}`}
            href={r.data.questionId ? url("quiz", { ids: String(r.data.questionId) }) : url("lesson", { id: String(r.data.sectionId), block: r.id.slice(r.kind.length + 1) })} />
        );
      }) : <Empty title="저장한 곳이 없습니다." detail="교과서 문단이나 문항에서 책갈피와 형광펜을 쓸 수 있습니다." />}
    </div>
  );
}

export function Notes() {
  const records = useRecords();
  const [edit, setEdit] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<unknown>();
  const notes = Object.values(records).filter((r) => r.kind === "note" && !r.deleted && r.data.text).sort((a, b) => b.updatedAt - a.updatedAt);
  const current = notes.find((r) => r.id === edit);
  return (
    <div className={s.reader}>
      <PageHeading title="메모" />
      {notes.length ? notes.map((r) => (
        <Row key={r.id} title={String(r.data.text)} subtitle={<Rich text={String(r.data.title || "메모")} />} meta={new Date(r.updatedAt).toLocaleDateString("ko-KR")}
          onClick={() => { setEdit(r.id); setText(String(r.data.text)); }} />
      )) : <Empty title="메모가 없습니다." detail="교과서 문단과 문항에서 메모를 남길 수 있습니다." />}
      <Dialog open={!!edit} title="메모" onClose={() => setEdit(null)}>
        <Field label="내용" multiline value={text} onChange={setText} />
        {!!error && <ErrorNotice error={error} />}
        <div className={s.actions} style={{ margin: 0 }}>
          <Button primary onClick={() => { if (current) void study.put({ ...current, data: { ...current.data, text }, updatedAt: Date.now() }).then(() => setEdit(null)).catch(setError); }}>저장</Button>
          <Button quiet onClick={() => { if (current) void study.put({ ...current, deleted: true, updatedAt: Date.now() }).then(() => setEdit(null)).catch(setError); }}>삭제</Button>
          {current && <Button quiet href={current.data.questionId ? url("quiz", { ids: String(current.data.questionId) }) : url("lesson", { id: String(current.data.sectionId) })}>원문 보기</Button>}
        </div>
      </Dialog>
    </div>
  );
}

export function Plan() {
  const records = useRecords();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [error, setError] = useState<unknown>();
  const goals = Object.values(records).filter((r) => r.kind === "goal" && !r.deleted).sort((a, b) => String(a.data.date).localeCompare(String(b.data.date)));
  return (
    <div className={s.reader}>
      <PageHeading title="학습 계획"><Button primary onClick={() => setOpen(true)}>계획 추가</Button></PageHeading>
      {goals.length ? goals.map((r) => (
        <Row key={r.id} title={String(r.data.title)} subtitle={String(r.data.date)} meta={r.data.completed ? "완료" : "완료 표시"}
          onClick={() => void study.put({ ...r, data: { ...r.data, completed: !r.data.completed }, updatedAt: Date.now() }).catch(setError)} />
      )) : <Empty title="계획이 없습니다." detail="날짜와 할 일을 적어 두면 홈에서 다시 볼 수 있습니다." />}
      {!!error && <ErrorNotice error={error} />}
      <Dialog open={open} title="계획 추가" onClose={() => setOpen(false)}>
        <Field label="할 일" value={title} onChange={setTitle} autoFocus placeholder="예: 통합과학 1회 풀기" />
        <Field label="날짜" type="date" value={date} onChange={setDate} />
        <Button primary block disabled={!title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)} onClick={() => {
          void saveRecord("goal", String(Date.now()), { title: title.trim(), date, completed: false })
            .then(() => { setTitle(""); setOpen(false); }).catch(setError);
        }}>추가</Button>
      </Dialog>
    </div>
  );
}

export function Review() {
  const catalog = useCatalog();
  const records = useRecords();
  const [mode, setMode] = useState("questions");
  const [card, setCard] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const latest = latestAttempts(records);
  const wrong = catalog.questions.filter((q) => latest[q.id]?.data.correct === false);
  const studied = catalog.sections.filter((x) => records["progress:" + x.id]?.data.completed || records["bookmark:" + x.id]);
  const cards = (studied.length ? studied : catalog.sections).filter((x) => !records["review:" + x.id] || Number(records["review:" + x.id].data.due) <= Date.now());
  const current = cards[card % Math.max(1, cards.length)];
  const load = async () => {
    if (!current) return;
    setBusy(true);
    try {
      const c = await loadChapter(current.chapterId);
      setBody(c.sections.find((x) => x.id === current.id)?.summary || "");
      setReveal(true);
    } catch (e) { setError(e); } finally { setBusy(false); }
  };
  const rate = (quality: "again" | "hard" | "good") => {
    if (!current) return;
    const previous = records["review:" + current.id]?.data || {};
    void saveRecord("review", current.id, { sectionId: current.id, ...nextReview(previous, quality) })
      .then(() => { setCard(0); setReveal(false); }).catch(setError);
  };
  return (
    <div className={s.reader}>
      <PageHeading title="복습">
        <Segmented label="복습 방식" value={mode} onChange={setMode} items={[{ value: "questions", label: "틀린 문항" }, { value: "cards", label: "핵심 정리" }]} />
      </PageHeading>
      {mode === "questions" ? (
        wrong.length ? (
          <>
            <div className={s.actions}>
              <Button primary href={url("quiz", { ids: wrong.map((q) => q.id).join(",") })}>{wrong.length}문항 다시 풀기</Button>
            </div>
            {wrong.map((q) => <Row key={q.id} number={String(q.number).padStart(2, "0")} title={<Rich text={q.title} />} subtitle={`${q.subject} ${formNumber(q.formId)}회`} href={url("quiz", { ids: q.id })} />)}
          </>
        ) : <Empty title="틀린 문항이 없습니다." detail="채점에서 틀린 문항이 여기에 모입니다." action={<Button href={url("questions")}>문제 풀기</Button>} />
      ) : !current ? (
        <Empty title="오늘 복습할 절이 없습니다." detail="다음 복습일이 되면 다시 나타납니다." />
      ) : (
        <div>
          <p className={s.muted}>{current.course} · {current.unit} · 남은 {cards.length}절</p>
          <h2 style={{ marginTop: 12 }}>{current.title}</h2>
          <div className={s.flashBody}>
            {busy ? <Skeleton lines={3} /> : reveal ? <Rich text={body} /> : <span className={s.muted} style={{ fontSize: 15 }}>이 절의 핵심 내용을 떠올린 뒤 정리를 확인하세요.</span>}
          </div>
          {!!error && <ErrorNotice error={error} />}
          <div className={s.actions}>
            {!reveal ? <Button primary onClick={() => void load()}>정리 보기</Button> : (
              <>
                <Button quiet onClick={() => rate("again")}>다시</Button>
                <Button quiet onClick={() => rate("hard")}>어려움</Button>
                <Button primary onClick={() => rate("good")}>기억함</Button>
              </>
            )}
            <Button quiet href={url("lesson", { id: current.id })}>본문 읽기</Button>
          </div>
        </div>
      )}
    </div>
  );
}
