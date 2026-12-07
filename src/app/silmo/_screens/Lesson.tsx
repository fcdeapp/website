"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Type } from "lucide-react";
import { loadChapter } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { saveRecord, study, useRecords } from "../_lib/store";
import type { Paragraph } from "../_lib/types";
import { useCatalog } from "../_components/Shell";
import { Figure } from "../_components/Figure";
import { Button, Dialog, Empty, ErrorNotice, Field, Rich, Segmented, Skeleton, url, styles as s } from "../_components/UI";

/** A paragraph with the release's marks: key sentences underlaid, concepts linked to their section. */
function Marked({ paragraph }: { paragraph: Paragraph }) {
  const chars = Array.from(paragraph.text);
  const marks = [...(paragraph.marks || [])].sort((a, b) => a.start - b.start);
  const out: ReactNode[] = [];
  let at = 0;
  marks.forEach((m, i) => {
    if (m.start < at || m.end > chars.length || m.end <= m.start) return;
    if (m.start > at) out.push(<Rich key={"t" + i} text={chars.slice(at, m.start).join("")} />);
    const text = <Rich text={chars.slice(m.start, m.end).join("")} />;
    if (m.kind === "link") out.push(<Link key={i} className={s.conceptLink} href={url("lesson", { id: m.target })} title={m.label}>{text}</Link>);
    else out.push(<mark key={i}>{m.level === "critical" ? <strong>{text}</strong> : text}</mark>);
    at = m.end;
  });
  if (at < chars.length) out.push(<Rich key="end" text={chars.slice(at).join("")} />);
  return <>{out}</>;
}

function Exercise({ title, prompt, answer, detail }: { title: string; prompt: string; answer: string; detail?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={s.exercise}>
      <small>{title}</small>
      <p><Rich text={prompt} /></p>
      <Button quiet onClick={() => setOpen((v) => !v)}>{open ? "풀이 닫기" : "풀이 보기"}</Button>
      {open && <div className={s.answerReveal}><p><Rich text={answer} /></p>{detail && <p><Rich text={detail} /></p>}</div>}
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
  if (!meta) return <Empty title="이 절을 찾을 수 없습니다." action={<Button href={url("books")}>교과서 목록</Button>} />;
  if (error) return <ErrorNotice error={error} retry={retry} />;
  if (!section || !chapter) return <div className={s.reader}><Skeleton lines={10} /></div>;
  const index = chapter.sections.indexOf(section);
  const previous = chapter.sections[index - 1];
  const next = chapter.sections[index + 1];
  const done = !!records["progress:" + section.id]?.data.completed;
  const live = (key: string) => !!records[key] && !records[key].deleted;
  const openNote = (pid: string) => { setNoteId(pid); setNote(String(records["note:" + pid]?.data.text || "")); };
  const related = catalog.questions.filter((q) => q.chapterIds.includes(chapter.id));
  const sources = Array.from(new Set(section.paragraphs.flatMap((p) => p.source_refs || [])))
    .map((rid) => catalog.references.find((r) => r.id === rid)?.title).filter(Boolean);
  const sectionMarked = live("bookmark:" + section.id);
  return (
    <div className={s.reader}>
      <nav className={s.breadcrumb} aria-label="위치">
        <Link href={url("subject", { course: chapter.meta.course })}>{chapter.meta.course}</Link><span>/</span>
        <Link href={url("chapter", { id: chapter.id })}>{chapter.title}</Link>
      </nav>
      <div className={s.runningHeader}>
        <span><span>{chapter.meta.unit}</span><span>{index + 1} / {chapter.sections.length}</span></span>
        <span style={{ display: "flex", gap: 4 }}>
          <button type="button" className={s.quiet} aria-pressed={sectionMarked} aria-label="이 절 책갈피"
            onClick={() => act(() => saveRecord("bookmark", section.id, { sectionId: section.id, title: section.title }, sectionMarked))}>
            <Bookmark size={16} fill={sectionMarked ? "currentColor" : "none"} aria-hidden="true" />
          </button>
          <button type="button" className={s.quiet} aria-label="글자 크기" onClick={() => setTools(true)}><Type size={16} aria-hidden="true" /></button>
        </span>
      </div>
      <article className={s.article} style={{ "--reader-scale": font / 17 } as CSSProperties}>
        <h1>{section.title}</h1>
        {section.paragraphs.map((p) => {
          const highlighted = live("highlight:" + p.id);
          const bookmarked = live("bookmark:" + p.id);
          const noted = !!records["note:" + p.id]?.data.text && !records["note:" + p.id]?.deleted;
          return (
            <div key={p.id} id={"p-" + p.id} className={s.block} data-highlight={highlighted} data-target={block === p.id}>
              <p><Marked paragraph={p} /></p>
              {(bookmarked || noted) && <p className={s.blockNote}>{[bookmarked && "책갈피", noted && `메모: ${records["note:" + p.id].data.text}`].filter(Boolean).join(" · ")}</p>}
              <div className={s.blockTools}>
                <button type="button" aria-pressed={highlighted} onClick={() => act(() => saveRecord("highlight", p.id, { sectionId: section.id, title: section.title }, highlighted))}>형광펜</button>
                <button type="button" aria-pressed={bookmarked} onClick={() => act(() => saveRecord("bookmark", p.id, { sectionId: section.id, title: section.title }, bookmarked))}>책갈피</button>
                <button type="button" aria-pressed={noted} onClick={() => openNote(p.id)}>메모</button>
              </div>
            </div>
          );
        })}
        {section.figures.map((f) => <Figure key={f.id} figure={f} />)}
        {section.summary && <div className={s.callout}><small>정리</small><p><Rich text={section.summary} /></p></div>}
        {section.misconception && <div className={s.callout}><small>헷갈리기 쉬운 점</small><p><Rich text={section.misconception} /></p></div>}
        {index === chapter.sections.length - 1 && (chapter.examples.length > 0 || chapter.exercises.length > 0) && (
          <section className={s.section}>
            <h2>예제와 연습</h2>
            {chapter.examples.map((e) => (
              <Exercise key={e.id} title={e.title} prompt={e.prompt} answer={e.answer} detail={[...(e.steps || []), e.trap].filter(Boolean).join("\n")} />
            ))}
            {chapter.exercises.map((e, i) => <Exercise key={e.id} title={`연습 ${i + 1}`} prompt={e.prompt} answer={e.answer} detail={e.explanation} />)}
          </section>
        )}
      </article>
      {message && <p className={s.error} role="status">{message}</p>}
      <div className={s.actions} style={{ marginTop: 32 }}>
        <Button primary={!done} onClick={() => act(() => saveRecord("progress", section.id, { completed: !done, offset: Math.round(window.scrollY) }))}>
          {done ? "완료 표시 취소" : "이 절 완료"}
        </Button>
        {related.length > 0 && <Button quiet href={url("quiz", { ids: related.map((q) => q.id).join(",") })}>이 단원 문항 {related.length}개</Button>}
      </div>
      <nav className={s.endLinks} aria-label="절 이동">
        {previous ? <a href={url("lesson", { id: previous.id })} onClick={(e) => { e.preventDefault(); router.replace(url("lesson", { id: previous.id })); }}><small>이전 절</small>{previous.title}</a> : <span />}
        {next ? <a href={url("lesson", { id: next.id })} onClick={(e) => { e.preventDefault(); router.replace(url("lesson", { id: next.id })); }}><small>다음 절</small>{next.title}</a>
          : <Link href={url("chapter", { id: chapter.id })}><small>단원 끝</small>단원 목차로</Link>}
      </nav>
      {sources.length > 0 && <p className={s.sources}>참고 자료 · {sources.join(" · ")}</p>}

      <Dialog title="글자 크기" open={tools} onClose={() => setTools(false)}>
        <Segmented label="글자 크기" value={String(font)} items={["15", "17", "19", "21"].map((v) => ({ value: v, label: v }))}
          onChange={(v) => act(() => saveRecord("preference", "reader", { fontSize: Number(v) }))} />
      </Dialog>
      <Dialog title="메모" open={!!noteId} onClose={() => setNoteId(null)}>
        <Field label="메모" multiline value={note} onChange={setNote} autoFocus />
        <Button primary block onClick={() => {
          if (noteId) act(() => saveRecord("note", noteId, { text: note, sectionId: section.id, title: section.title }));
          setNoteId(null);
        }}>저장</Button>
      </Dialog>
    </div>
  );
}
