"use client";
import { useState } from "react";
import { loadChapter } from "../_lib/content";
import { latestAttempts, nextReview, saveRecord, study, useRecords } from "../_lib/store";
import { useUser } from "../_lib/auth";
import { useCatalog } from "../_components/Shell";
import { Button, Chips, Empty, ErrorNotice, Field, Heading, Island, Page, Row, Sheet, Skeleton, url, styles as s } from "../_components/UI";

export function Study() {
  const catalog = useCatalog();
  const user = useUser();
  const records = useRecords();
  const attempts = Object.values(records).filter((r) => r.kind === "attempt" && !r.deleted);
  const readings = Object.values(records).filter((r) => r.kind === "reading" && !r.deleted);
  const minutes = Math.floor(readings.reduce((sum, r) => sum + Number(r.data.seconds || 0), 0) / 60);
  return (
    <Page>
      <Heading>나의 학습</Heading>
      <p className={s.lead}>{user ? `${user.username || "학습자"}님의 책갈피` : "이 브라우저에 학습 기록을 보관하고 있어요."}</p>
      <div className={s.stats}>
        {[
          { n: minutes, label: "읽은 시간 · 분" },
          { n: attempts.length, label: "풀어본 문항" },
          { n: attempts.filter((r) => r.data.correct).length, label: "맞힌 문항" },
        ].map((x) => <div key={x.label}><b>{x.n}</b><span className={`${s.muted} ${s.tiny}`}>{x.label}</span></div>)}
      </div>
      <Heading small>교과서 진도</Heading>
      <div className={s.card} style={{ paddingTop: 4 }}>
        {catalog.courses.map((c) => {
          const ids = catalog.sections.filter((x) => x.course === c.id).map((x) => x.id);
          const complete = ids.filter((id) => records["progress:" + id]?.data.completed).length;
          return (
            <div key={c.id} style={{ marginTop: 18 }}>
              <div className={s.headRow}><span style={{ fontWeight: 600, fontSize: 15 }}>{c.title}</span><span className={`${s.muted} ${s.tiny}`}>{complete} / {ids.length}</span></div>
              <div className={s.bar} role="progressbar" aria-label={c.title + " 진도"} aria-valuemin={0} aria-valuemax={ids.length} aria-valuenow={complete}>
                <span style={{ width: `${ids.length ? (100 * complete) / ids.length : 0}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 36 }}>
        <Heading small>기록 모아보기</Heading>
        <Row title="복습" href={url("review")} />
        <Row title="책갈피와 하이라이트" href={url("saved")} />
        <Row title="나의 메모" href={url("notes")} />
        <Row title="풀이 기록" subtitle={`${attempts.length}건`} href={url("history")} />
        <Row title="학습 계획" href={url("plan")} />
        <Row title="계정" subtitle={user ? "동기화와 계정 연결" : "로그인은 선택이에요"} href={url("account")} />
        <Row title="설정과 자료 안내" href={url("settings")} />
      </div>
    </Page>
  );
}

export function Saved() {
  const catalog = useCatalog();
  const records = useRecords();
  const [filter, setFilter] = useState("전체");
  const saved = Object.values(records).filter((r) => !r.deleted && (r.kind === "bookmark" || r.kind === "highlight") &&
    (filter === "전체" || (filter === "책갈피" && r.kind === "bookmark") || (filter === "하이라이트" && r.kind === "highlight")));
  return (
    <Page>
      <Heading>책갈피</Heading>
      <Chips items={["전체", "책갈피", "하이라이트"]} value={filter} onChange={setFilter} label="종류" />
      <div style={{ marginTop: 12 }}>
        {saved.length ? saved.map((r) => {
          const section = catalog.sections.find((x) => x.id === r.data.sectionId);
          return (
            <Row key={r.id} title={String(r.data.title || section?.title || "표시한 문단")}
              subtitle={r.kind === "highlight" ? "하이라이트" : String(section?.course || "문제 책갈피")}
              href={r.data.questionId ? url("quiz", { ids: String(r.data.questionId) }) : url("lesson", { id: String(r.data.sectionId), block: r.id.slice(r.kind.length + 1) })} />
          );
        }) : <Empty title="다시 보고 싶은 곳을 남겨보세요." detail="본문 문단 아래의 책갈피와 하이라이트로 남길 수 있어요." />}
      </div>
    </Page>
  );
}

export function Notes() {
  const records = useRecords();
  const [edit, setEdit] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<unknown>();
  const notes = Object.values(records).filter((r) => r.kind === "note" && !r.deleted && r.data.text);
  const current = notes.find((r) => r.id === edit);
  return (
    <Page>
      <div style={{ marginBottom: 20 }}><Heading>나의 메모</Heading></div>
      {notes.length ? notes.map((r) => (
        <Row key={r.id} title={String(r.data.text)} subtitle={String(r.data.title || "학습 메모")} onClick={() => { setEdit(r.id); setText(String(r.data.text)); }} />
      )) : <Empty title="생각을 적어두는 여백" detail="교과서와 문제의 도구에서 메모를 남겨보세요." />}
      <Sheet open={!!edit} title="메모" onClose={() => setEdit(null)}>
        <Field label="메모 내용" multiline value={text} onChange={setText} />
        {!!error && <ErrorNotice error={error} />}
        <div style={{ display: "grid", gap: 2 }}>
          <Button block onClick={() => { if (current) void study.put({ ...current, data: { ...current.data, text }, updatedAt: Date.now() }).then(() => setEdit(null)).catch(setError); }}>저장</Button>
          <Button block secondary onClick={() => { if (current) void study.put({ ...current, deleted: true, updatedAt: Date.now() }).then(() => setEdit(null)).catch(setError); }}>삭제</Button>
          {current && (
            <Button block secondary href={current.data.questionId ? url("quiz", { ids: String(current.data.questionId) }) : url("lesson", { id: String(current.data.sectionId) })}>원문으로 이동</Button>
          )}
        </div>
      </Sheet>
    </Page>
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
    <Page>
      <div className={s.headRow} style={{ marginBottom: 20 }}>
        <Heading>학습 계획</Heading>
        <Island icon="plus" label="계획 추가" onClick={() => setOpen(true)} />
      </div>
      {goals.length ? goals.map((r) => (
        <Row key={r.id} title={`${r.data.completed ? "✓ " : ""}${r.data.title}`} subtitle={String(r.data.date)}
          onClick={() => void study.put({ ...r, data: { ...r.data, completed: !r.data.completed }, updatedAt: Date.now() }).catch(setError)} />
      )) : <Empty title="무리하지 않을 만큼만" detail="한 절 읽기, 문제 다섯 개. 나에게 맞는 계획을 적어보세요." />}
      {!!error && <ErrorNotice error={error} />}
      <Sheet open={open} title="새 학습 계획" onClose={() => setOpen(false)}>
        <Field label="할 일" value={title} onChange={setTitle} autoFocus />
        <Field label="날짜" type="date" value={date} onChange={setDate} />
        <Button block disabled={!title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)} onClick={() => {
          void saveRecord("goal", String(Date.now()), { title: title.trim(), date, completed: false })
            .then(() => { setTitle(""); setOpen(false); }).catch(setError);
        }}>계획 남기기</Button>
      </Sheet>
    </Page>
  );
}

export function Review() {
  const catalog = useCatalog();
  const records = useRecords();
  const [mode, setMode] = useState("문제 복습");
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
    <Page>
      <Heading>다시 짚어보기</Heading>
      <Chips items={["문제 복습", "핵심 정리"]} value={mode} onChange={setMode} label="복습 방식" />
      {mode === "문제 복습" ? (
        wrong.length ? (
          <>
            <p className={`${s.muted}`} style={{ margin: "20px 0 8px" }}>다시 풀어볼 {wrong.length}문항</p>
            <Button secondary href={url("quiz", { ids: wrong.map((q) => q.id).join(",") })}>차례로 복습하기</Button>
            <div style={{ marginTop: 16 }}>{wrong.map((q) => <Row key={q.id} title={q.title} subtitle={q.subject} href={url("quiz", { ids: q.id })} />)}</div>
          </>
        ) : <Empty title="여기서 다시 만나요." detail="틀린 문제는 이곳에 모아둘게요. 지금은 교과서의 핵심을 가볍게 짚어봐도 좋아요." />
      ) : !current ? (
        <Empty title="오늘의 복습을 마쳤어요." detail="다음 복습일에 다시 만나요." />
      ) : (
        <div style={{ marginTop: 28 }}>
          <p className={`${s.p} ${s.muted} ${s.small}`}>{current.course} · {current.unit}</p>
          <div style={{ padding: "20px 0" }}><Heading small>{current.title}</Heading></div>
          <div className={s.card} style={{ minHeight: 150 }}>
            {busy ? <Skeleton lines={3} /> : <p className={`${s.p} ${reveal ? "" : s.muted}`} style={{ whiteSpace: "pre-wrap" }}>{reveal ? body : "이 절의 핵심을 떠올려 보세요."}</p>}
          </div>
          {!!error && <ErrorNotice error={error} />}
          <div style={{ marginTop: 20 }}>
            {!reveal ? <Button secondary onClick={() => void load()}>핵심 확인</Button> : (
              <>
                <Chips items={["다시 보기", "조금 어려워요", "기억했어요"]} value="" label="기억한 정도"
                  onChange={(v) => rate(v === "다시 보기" ? "again" : v === "조금 어려워요" ? "hard" : "good")} />
                <div><Button secondary href={url("lesson", { id: current.id })}>교과서에서 읽기</Button></div>
              </>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}
