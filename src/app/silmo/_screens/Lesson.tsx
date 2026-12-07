"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loadChapter } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { saveRecord, study, useRecords } from "../_lib/store";
import { useCatalog } from "../_components/Shell";
import { Figure } from "../_components/Figure";
import { Button, Chips, ErrorNotice, Field, Heading, Island, Page, Sheet, Skeleton, SoftReveal, url, styles as s } from "../_components/UI";

function Exercise({ title, prompt, answer, detail }: { title: string; prompt: string; answer: string; detail?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ margin: "20px 0" }}>
      <p className={`${s.p} ${s.muted} ${s.small}`}>{title}</p>
      <p className={s.p} style={{ marginTop: 10, whiteSpace: "pre-wrap" }}>{prompt}</p>
      <Button secondary onClick={() => setOpen((v) => !v)}>{open ? "접기" : "풀이 확인"}</Button>
      <SoftReveal open={open}>
        <div style={{ paddingTop: 14, display: "grid", gap: 10 }}>
          <p className={s.p} style={{ whiteSpace: "pre-wrap" }}>{answer}</p>
          {detail && <p className={`${s.p} ${s.muted}`} style={{ whiteSpace: "pre-wrap" }}>{detail}</p>}
        </div>
      </SoftReveal>
    </div>
  );
}

export default function Lesson() {
  const id = useSearchParams().get("id") || "";
  return <Reader key={id} id={id} />;
}

function Reader({ id }: { id: string }) {
  const router = useRouter();
  const block = useSearchParams().get("block") || "";
  const catalog = useCatalog();
  const meta = catalog.sections.find((x) => x.id === id);
  const records = useRecords();
  const { value: chapter, error, retry } = useLoad(() => loadChapter(meta?.chapterId || ""), meta?.chapterId || "");
  const section = chapter?.sections.find((x) => x.id === id);
  const [tools, setTools] = useState(false);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const font = Number(records["preference:reader"]?.data.fontSize) || 17;
  const restored = useRef(false);

  // Last-read place, reading time and the scroll position, kept as the app keeps them.
  useEffect(() => {
    if (!meta) return;
    void saveRecord("preference", "lastRead", { sectionId: id, chapterId: meta.chapterId, title: meta.title }).catch((e) => setMessage(e.message));
    let began = Date.now();
    let visible = document.visibilityState === "visible";
    const flush = () => {
      const now = Date.now();
      if (visible && now > began)
        void saveRecord("reading", String(began), { sectionId: id, seconds: Math.min(1800, Math.round((now - began) / 1000)) }).catch(() => {});
      began = now;
    };
    const savePosition = () =>
      saveRecord("progress", id, { ...study.snapshot()["progress:" + id]?.data, offset: Math.round(window.scrollY) }).catch(() => {});
    const change = () => {
      flush();
      visible = document.visibilityState === "visible";
      if (!visible) void savePosition();
    };
    document.addEventListener("visibilitychange", change);
    window.addEventListener("pagehide", change);
    return () => {
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("pagehide", change);
      flush();
      void savePosition();
    };
  }, [id, meta]);
  useEffect(() => {
    if (!section || restored.current) return;
    restored.current = true;
    requestAnimationFrame(() => {
      const target = block && document.getElementById("p-" + block);
      if (target) target.scrollIntoView({ block: "center" });
      else window.scrollTo({ top: Number(study.snapshot()["progress:" + id]?.data.offset) || 0 });
    });
  }, [section, block, id]);

  const act = (fn: () => Promise<unknown>) => void fn().catch((e) => setMessage(e.message));
  if (!meta) return <Page><ErrorNotice error={new Error("이 학습 절을 찾을 수 없습니다.")} /></Page>;
  if (error) return <Page><ErrorNotice error={error} retry={retry} /></Page>;
  if (!section || !chapter) return <Page reader><Skeleton lines={10} /></Page>;
  const index = chapter.sections.indexOf(section);
  const previous = chapter.sections[index - 1];
  const next = chapter.sections[index + 1];
  const done = !!records["progress:" + section.id]?.data.completed;
  const live = (key: string) => !!records[key] && !records[key].deleted;
  const openNote = (pid: string) => { setNoteId(pid); setNote(String(records["note:" + pid]?.data.text || "")); };
  const related = catalog.questions.filter((q) => q.chapterIds.includes(chapter.id));
  const sources = Array.from(new Set(section.paragraphs.flatMap((p) => p.source_refs || [])))
    .map((rid) => catalog.references.find((r) => r.id === rid)?.title || "자료 안내에서 확인");
  return (
    <Page reader>
      <div className={s.readerMeta}>
        <div>
          <p className={`${s.p} ${s.muted} ${s.tiny}`}>{chapter.meta.course} · {chapter.title}</p>
          <p className={`${s.p} ${s.muted} ${s.tiny}`}>{String(section.number).padStart(2, "0")} / {chapter.sections.length}</p>
        </div>
        <Island icon="control" label="읽기 도구" onClick={() => setTools(true)} />
      </div>
      <Heading>{section.title}</Heading>
      <div className={s.hr} />
      {section.paragraphs.map((p) => {
        const highlighted = live("highlight:" + p.id);
        const bookmarked = live("bookmark:" + p.id);
        const noted = !!records["note:" + p.id]?.data.text && !records["note:" + p.id]?.deleted;
        return (
          <div key={p.id} className={s.paraWrap} style={{ marginBottom: 22 }}>
            <p id={"p-" + p.id} className={s.paragraph} data-highlight={highlighted} data-target={block === p.id}
              style={{ fontSize: font, lineHeight: 1.85, marginBottom: 0 }}>{p.text}</p>
            {(bookmarked || noted) && <p className={s.paraNote}>{[bookmarked && "책갈피", noted && "메모 있음"].filter(Boolean).join(" · ")}</p>}
            <div className={s.paraTools}>
              <button type="button" className={s.paraTool} aria-pressed={highlighted}
                onClick={() => act(() => saveRecord("highlight", p.id, { sectionId: section.id }, highlighted))}>하이라이트</button>
              <button type="button" className={s.paraTool} aria-pressed={bookmarked}
                onClick={() => act(() => saveRecord("bookmark", p.id, { sectionId: section.id, title: section.title }, bookmarked))}>책갈피</button>
              <button type="button" className={s.paraTool} aria-pressed={noted} onClick={() => openNote(p.id)}>메모</button>
            </div>
          </div>
        );
      })}
      {section.figures.map((f) => <Figure key={f.id} figure={f} />)}
      <div className={s.card} style={{ margin: "24px 0", display: "grid", gap: 12 }}>
        <p className={`${s.p} ${s.muted} ${s.small}`}>이 절의 핵심</p>
        <p className={s.p} style={{ whiteSpace: "pre-wrap" }}>{section.summary}</p>
      </div>
      <div style={{ margin: "20px 0" }}>
        <p className={`${s.p} ${s.muted} ${s.small}`}>헷갈리기 쉬운 부분</p>
        <p className={s.p} style={{ marginTop: 10, whiteSpace: "pre-wrap" }}>{section.misconception}</p>
      </div>
      {index === chapter.sections.length - 1 && (
        <div className={s.section}>
          <Heading small>예제와 연습</Heading>
          {chapter.examples.map((e) => (
            <Exercise key={e.id} title={e.title} prompt={e.prompt} answer={e.answer} detail={[...(e.steps || []), e.trap].filter(Boolean).join("\n")} />
          ))}
          {chapter.exercises.map((e, i) => <Exercise key={e.id} title={`연습 ${i + 1}`} prompt={e.prompt} answer={e.answer} detail={e.explanation} />)}
        </div>
      )}
      <div style={{ marginTop: 30, display: "grid", gap: 2 }}>
        <Button block secondary={done} onClick={() => act(() => saveRecord("progress", section.id, { completed: !done, offset: Math.round(window.scrollY) }))}>
          {done ? "학습 완료 ✓" : "이 절 학습 완료"}
        </Button>
        {next && <Button block onClick={() => router.replace(url("lesson", { id: next.id }))}>다음 절 · {next.title}</Button>}
        {previous && <Button block secondary onClick={() => router.replace(url("lesson", { id: previous.id }))}>이전 절</Button>}
      </div>
      {message && <p className={s.note} role="status">{message}</p>}
      <div style={{ marginTop: 30 }}>
        <p className={`${s.p} ${s.muted} ${s.tiny}`}>참고자료</p>
        <p className={`${s.p} ${s.muted} ${s.tiny}`}>{sources.join(" · ")}</p>
        <p className={`${s.p} ${s.muted} ${s.tiny}`} style={{ marginTop: 8 }}>자료 안내와 출처는 설정에서 확인할 수 있습니다.</p>
      </div>

      <Sheet title="읽기 도구" open={tools} onClose={() => setTools(false)}>
        <p className={`${s.p} ${s.muted} ${s.small}`}>글자 크기</p>
        <Chips items={["15", "17", "19", "21"]} value={String(font)} label="글자 크기"
          onChange={(v) => act(() => saveRecord("preference", "reader", { fontSize: Number(v) }))} />
        <div style={{ display: "grid", gap: 2 }}>
          <Button block secondary href={url("chapter", { id: chapter.id })}>단원 목차</Button>
          <Button block secondary onClick={() => { setTools(false); openNote(section.id); }}>이 절에 메모</Button>
          <Button block secondary onClick={() => act(() => saveRecord("bookmark", section.id, { sectionId: section.id, title: section.title }, live("bookmark:" + section.id)))}>
            책갈피{live("bookmark:" + section.id) ? "해제" : "추가"}
          </Button>
          {related.length > 0 && <Button block secondary href={url("quiz", { ids: related.map((q) => q.id).join(",") })}>관련 문제 풀기</Button>}
          <Button block secondary href={url("search")}>본문 검색</Button>
        </div>
      </Sheet>
      <Sheet title="메모" open={!!noteId} onClose={() => setNoteId(null)}>
        <Field label="개인 메모" multiline value={note} onChange={setNote} autoFocus />
        <Button block onClick={() => {
          if (noteId) act(() => saveRecord("note", noteId, { text: note, sectionId: section.id, title: section.title }));
          setNoteId(null);
        }}>메모 저장</Button>
      </Sheet>
    </Page>
  );
}
