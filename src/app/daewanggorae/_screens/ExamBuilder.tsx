"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Check, FileDown, Plus, Shuffle, X } from "lucide-react";
import { getCatalog } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { profileLabel } from "../_lib/questions/model";
import {
  defaultSettings,
  defaultSubject,
  layoutPaper,
  paperDocument,
  paperQuestion,
  type PaperQuestion,
  type PaperSettings,
} from "../_lib/exam/paper";
import { Heading, Select, State } from "../_components/UI";
import CourseSwitch, { courseOf } from "../_components/CourseSwitch";
import type { Track } from "../_lib/types";
import s from "../daewanggorae.module.css";
import x from "./ExamBuilder.module.css";

const KEY = "com.fcde.daewanggorae.web.v1:exam-paper";
const LIMIT = 80;
const PAGE = 30;

type Draft = { ids: string[]; settings: PaperSettings };
function readDraft(): Draft | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && Array.isArray(raw.ids)) return { ids: raw.ids.filter((v: unknown) => typeof v === "string"), settings: { ...defaultSettings, ...raw.settings } };
  } catch {}
}
function writeDraft(draft: Draft) {
  try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch {}
}

export default function ExamBuilder() {
  const params = useSearchParams();
  const r = useLoad(getCatalog, "catalog");
  const [ids, setIds] = useState<string[]>([]);
  const [settings, setSettings] = useState<PaperSettings>(defaultSettings);
  const [restored, setRestored] = useState(false);
  const [track, setTrack] = useState<Track>(params.get("track") === "medicine" ? "medicine" : "mdeet");
  const [domain, setDomain] = useState(""),
    [subject, setSubject] = useState(""),
    [lesson, setLesson] = useState(""),
    [query, setQuery] = useState(""),
    [shown, setShown] = useState(PAGE),
    [randomCount, setRandomCount] = useState("10");

  // The selection survives a reload; a link with ?ids= starts a new paper from those questions.
  useEffect(() => {
    const fromLink = (params.get("ids") || "").split(",").filter(Boolean);
    const draft = readDraft();
    if (fromLink.length) setIds(fromLink.slice(0, LIMIT));
    else if (draft) setIds(draft.ids.slice(0, LIMIT));
    if (draft) setSettings(draft.settings);
    setRestored(true);
  }, [params]);
  useEffect(() => { if (restored) writeDraft({ ids, settings }); }, [ids, settings, restored]);

  if (!r.data) return <State error={r.error} retry={r.retry} />;
  const c = r.data;
  const byId = new Map(c.questions.map((q) => [q.id, q]));
  const chosen = ids.filter((id) => byId.has(id));
  const chosenSet = new Set(chosen);
  const lessonTitle = new Map(c.lessons.map((l) => [l.id, l.title]));
  const subjectTitle = new Map(c.subjects.map((l) => [l.id, l.title]));
  const words = query.trim().toLowerCase();
  const filtered = c.questions.filter(
    (q) =>
      courseOf(q) === track &&
      (!domain || q.domainId === domain) &&
      (!subject || q.subjectId === subject) &&
      (!lesson || q.lessonId === lesson) &&
      (!words || (q.title + " " + (lessonTitle.get(q.lessonId) || "")).toLowerCase().includes(words)),
  );
  const toggle = (id: string) =>
    setIds((list) => (list.includes(id) ? list.filter((v) => v !== id) : list.length >= LIMIT ? list : [...list, id]));
  const move = (index: number, by: number) =>
    setIds((list) => {
      const next = list.filter((id) => byId.has(id));
      const to = index + by;
      if (to < 0 || to >= next.length) return next;
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  const addRandom = () => {
    const pool = filtered.map((q) => q.id).filter((id) => !chosenSet.has(id));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setIds((list) => [...list.filter((id) => byId.has(id)), ...pool].slice(0, Math.min(LIMIT, list.length + Number(randomCount))));
  };
  const autoSubject = defaultSubject(chosen.map((id) => byId.get(id)?.profile));
  const paper: PaperSettings = { ...settings, subject: settings.subject.trim() || autoSubject };
  const set = <K extends keyof PaperSettings>(key: K, value: PaperSettings[K]) => setSettings((v) => ({ ...v, [key]: value }));

  return (
    <>
      <Heading title="시험지 만들기" />
      <div className={x.layout}>
        <div className={x.controls}>
          <section className={x.card} aria-labelledby="exam-pick">
            <h2 id="exam-pick">문항 고르기</h2>
            <CourseSwitch className={x.courseSwitch} value={track} onChange={(v) => { setTrack(v); setDomain(""); setSubject(""); setLesson(""); setShown(PAGE); }} />
            <div className={x.filters}>
              <Select label="분야" value={domain} onChange={(v) => { setDomain(v); setSubject(""); setLesson(""); setShown(PAGE); }}
                options={[{ id: "", title: "전체 분야" }, ...c.domains.filter((d) => courseOf(d) === track).map((d) => ({ id: d.id, title: d.title.ko }))]} />
              <Select label="과목" value={subject} onChange={(v) => { setSubject(v); setLesson(""); setShown(PAGE); }}
                options={[{ id: "", title: "전체 과목" }, ...c.subjects.filter((v) => courseOf(v) === track && (!domain || v.domainId === domain))]} />
              <Select label="단원" value={lesson} onChange={(v) => { setLesson(v); setShown(PAGE); }}
                options={[{ id: "", title: "전체 단원" }, ...c.lessons.filter((v) => courseOf(v) === track && (!domain || v.domainId === domain) && (!subject || v.subjectId === subject))]} />
              <label className={s.field}>
                <span>검색</span>
                <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder="문항 내용이나 단원" />
              </label>
            </div>
            <div className={x.bulk}>
              <span className={x.count}>{filtered.length}문항</span>
              <label className={x.inlineSelect}>
                <select value={randomCount} onChange={(e) => setRandomCount(e.target.value)} aria-label="무작위로 담을 문항 수">
                  {["5", "10", "15", "20", "30"].map((n) => <option key={n} value={n}>{n}문항</option>)}
                </select>
              </label>
              <button type="button" onClick={addRandom} disabled={!filtered.some((q) => !chosenSet.has(q.id)) || chosen.length >= LIMIT}>
                <Shuffle size={16} aria-hidden /> 무작위로 담기
              </button>
            </div>
            <ul className={x.list}>
              {filtered.slice(0, shown).map((q) => {
                const on = chosenSet.has(q.id);
                return (
                  <li key={q.id}>
                    <button type="button" className={x.pick} aria-pressed={on} onClick={() => toggle(q.id)}
                      disabled={!on && chosen.length >= LIMIT}>
                      <span className={x.tick} aria-hidden>{on ? <Check size={14} strokeWidth={2.4} /> : <Plus size={14} />}</span>
                      <span className={x.pickText}>
                        <span className={x.pickTitle}>{q.title}</span>
                        <small>{[profileLabel(q.profile || ""), subjectTitle.get(q.subjectId || ""), lessonTitle.get(q.lessonId)].filter(Boolean).join(" · ")}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {filtered.length > shown && (
              <button type="button" className={x.more} onClick={() => setShown((n) => n + PAGE)}>
                더 보기 <small>{filtered.length - shown}</small>
              </button>
            )}
            {!filtered.length && <p className={x.quiet}>조건에 맞는 문항이 없습니다.</p>}
          </section>

          <section className={x.card} aria-labelledby="exam-chosen">
            <div className={x.cardHead}>
              <h2 id="exam-chosen">고른 문항 <small>{chosen.length}</small></h2>
              {!!chosen.length && <button type="button" className={x.textButton} onClick={() => setIds([])}>모두 빼기</button>}
            </div>
            {chosen.length ? (
              <ol className={x.chosen}>
                {chosen.map((id, i) => (
                  <li key={id}>
                    <b>{i + 1}.</b>
                    <span className={x.pickTitle}>{byId.get(id)!.title}</span>
                    <span className={x.rowTools}>
                      <button type="button" aria-label={`${i + 1}번을 위로`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
                      <button type="button" aria-label={`${i + 1}번을 아래로`} disabled={i === chosen.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
                      <button type="button" aria-label={`${i + 1}번 빼기`} onClick={() => toggle(id)}><X size={15} /></button>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className={x.quiet}>문항을 누르면 이곳에 순서대로 담깁니다.</p>
            )}
            {chosen.length >= LIMIT && <p className={x.quiet}>한 시험지에는 {LIMIT}문항까지 담을 수 있습니다.</p>}
          </section>

          <section className={x.card} aria-labelledby="exam-settings">
            <h2 id="exam-settings">시험지 구성</h2>
            <div className={x.settings}>
              <label className={s.field}><span>시험 이름</span>
                <input value={settings.title} maxLength={40} onChange={(e) => set("title", e.target.value)} /></label>
              <label className={s.field}><span>과목</span>
                <input value={settings.subject} maxLength={20} placeholder={autoSubject} onChange={(e) => set("subject", e.target.value)} /></label>
              <label className={s.field}><span>교시</span>
                <input value={settings.period} maxLength={3} inputMode="numeric" onChange={(e) => set("period", e.target.value)} /></label>
              <label className={s.field}><span>시험 시간(분)</span>
                <input value={settings.minutes} maxLength={3} inputMode="numeric" placeholder="표시 안 함" onChange={(e) => set("minutes", e.target.value.replace(/\D/g, ""))} /></label>
              <Select label="배치" value={settings.spacious ? "spacious" : "compact"} onChange={(v) => set("spacious", v === "spacious")}
                options={[{ id: "spacious", title: "한 단에 한 문항" }, { id: "compact", title: "이어서 배치" }]} />
              <Select label="용지" value={settings.size} onChange={(v) => set("size", v === "A3" ? "A3" : "A4")}
                options={[{ id: "A4", title: "A4" }, { id: "A3", title: "A3 (시험지 원래 크기)" }]} />
            </div>
            <label className={x.check}>
              <input type="checkbox" checked={settings.cover} onChange={(e) => set("cover", e.target.checked)} />
              <span>표지 넣기</span>
            </label>
          </section>
        </div>

        <PaperPreview ids={chosen} settings={paper} />
      </div>
    </>
  );
}

/** Loads the chosen questions, lays them on paper in an isolated frame and prints that frame. */
function PaperPreview({ ids, settings }: { ids: string[]; settings: PaperSettings }) {
  const [loaded, setLoaded] = useState<Record<string, PaperQuestion | { error: string }>>({});
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(new Set<string>());
  useEffect(() => {
    const missing = ids.filter((id) => !loaded[id] && !pending.current.has(id));
    if (!missing.length) return;
    missing.forEach((id) => pending.current.add(id));
    let index = 0;
    const worker = async () => {
      while (index < missing.length) {
        const id = missing[index++];
        let result: PaperQuestion | { error: string };
        try { result = await paperQuestion(id); } catch (e) { result = { error: e instanceof Error ? e.message : String(e) }; }
        pending.current.delete(id);
        setLoaded((v) => ({ ...v, [id]: result }));
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, missing.length) }, worker));
  }, [ids, loaded, attempt]);

  const ready = ids.filter((id) => loaded[id] && "html" in loaded[id]!).map((id) => loaded[id] as PaperQuestion);
  const failed = ids.filter((id) => loaded[id] && "error" in loaded[id]!);
  const waiting = ids.length - ready.length - failed.length;

  // Typing in the settings should not rebuild the paper on every key.
  const [stable, setStable] = useState(settings);
  useEffect(() => {
    const t = setTimeout(() => setStable(settings), 350);
    return () => clearTimeout(t);
  }, [settings]);
  const html = useMemo(() => (waiting || !ready.length ? "" : paperDocument(ready, stable)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [waiting, ready.map((q) => q.id).join(","), stable]);

  const frame = useRef<HTMLIFrameElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [pages, setPages] = useState(0);
  const [laidOut, setLaidOut] = useState(false);
  const fit = useCallback(() => {
    const doc = frame.current?.contentDocument, box = wrap.current;
    if (!doc?.getElementById("fit") || !box) return;
    const pageWidth = (stable.size === "A3" ? 297 : 210) * (96 / 25.4);
    const scale = Math.min(1, (box.clientWidth - 24) / pageWidth);
    doc.getElementById("fit")!.textContent = `@media screen{.pages{zoom:${scale.toFixed(4)}}}`;
    setHeight(Math.ceil(doc.documentElement.scrollHeight));
  }, [stable.size]);
  useEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const observer = new ResizeObserver(() => fit());
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit]);

  const onLoad = async () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.getElementById("pages")) return;
    setLaidOut(false);
    try {
      await Promise.all([
        doc.fonts.load('16px "Nanum Myeongjo"', "가나다"),
        doc.fonts.load('bold 16px "Nanum Myeongjo"', "가나다"),
        doc.fonts.load('16px "Nanum Gothic"', "가"),
        doc.fonts.load('16px "Black Han Sans"', "가"),
        doc.fonts.load('italic bold 16px Tinos', "1"),
      ]);
      await doc.fonts.ready;
    } catch {}
    const result = layoutPaper(doc, stable);
    setPages(result.pages);
    fit();
    setLaidOut(true);
  };

  const print = () => {
    const win = frame.current?.contentWindow, doc = frame.current?.contentDocument;
    if (!win || !doc) return;
    // iPhone and iPad print the whole tab rather than a frame, so the paper gets a tab of its own.
    const touchMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) || touchMac) {
      const tab = window.open("", "_blank");
      if (tab) {
        tab.document.open();
        tab.document.write("<!doctype html>" + doc.documentElement.outerHTML.replace(/<style id="fit">[\s\S]*?<\/style>/, ""));
        tab.document.close();
        void tab.document.fonts.ready.then(() => tab.print());
        return;
      }
    }
    win.focus();
    win.print();
  };

  return (
    <section className={x.preview} aria-label="시험지 미리보기">
      <div className={x.toolbar}>
        <span className={x.count}>
          {ids.length ? `${ready.length}문항${laidOut && pages ? ` · ${pages}쪽` : ""}` : "시험지"}
          {stable.size === "A3" ? " · A3" : " · A4"}
        </span>
        <button type="button" className={s.primary} disabled={!laidOut || !!waiting || !ready.length} onClick={print}>
          <FileDown size={17} aria-hidden /> PDF로 저장
        </button>
      </div>
      <p className={x.hint}>인쇄 창에서 대상을 ‘PDF로 저장’으로 고르면 이 모양 그대로 파일로 받을 수 있습니다.</p>
      {!!failed.length && (
        <div className={x.failed} role="alert">
          <span>{failed.length}문항을 불러오지 못해 시험지에서 뺐습니다.</span>
          <button type="button" onClick={() => {
            setLoaded((v) => { const next = { ...v }; failed.forEach((id) => delete next[id]); return next; });
            setAttempt((n) => n + 1);
          }}>다시 불러오기</button>
        </div>
      )}
      <div ref={wrap} className={x.stage}>
        {!ids.length ? (
          <div className={x.blank}><p>문항을 고르면 이곳에 시험지가 만들어집니다.</p></div>
        ) : !html ? (
          <div className={x.blank} role="status"><p>시험지를 만들고 있습니다{waiting ? ` (${ready.length + failed.length}/${ids.length})` : ""}</p></div>
        ) : (
          <iframe
            ref={frame}
            title="시험지"
            srcDoc={html}
            sandbox="allow-same-origin allow-modals"
            onLoad={() => void onLoad()}
            className={x.frame}
            style={{ height: height || 600, opacity: laidOut ? 1 : 0 }}
          />
        )}
      </div>
    </section>
  );
}
