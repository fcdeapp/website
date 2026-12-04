"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileDown } from "lucide-react";
import { layoutPaper, paperDocument, paperQuestion, type PaperQuestion, type PaperSettings, type PaperKind } from "../_lib/exam/paper";
import { paperAnswer } from "../_lib/exam/answers";
import s from "../daewanggorae.module.css";
import x from "./ExamBuilder.module.css";
/** Loads the chosen questions, lays them on paper in an isolated frame and prints that frame. */
export default function PaperPreview({ ids, settings, kind = "questions" }: { ids: string[]; settings: PaperSettings; kind?: PaperKind }) {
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
        try { result = await (kind === "questions" ? paperQuestion(id) : paperAnswer(id, kind)); } catch (e) { result = { error: e instanceof Error ? e.message : String(e) }; }
        pending.current.delete(id);
        setLoaded((v) => ({ ...v, [id]: result }));
      }
    };
    void Promise.all(Array.from({ length: Math.min(2, missing.length) }, worker));
  }, [ids, loaded, attempt, kind]);

  const ready = ids.filter((id) => loaded[id] && "html" in loaded[id]!).map((id) => loaded[id] as PaperQuestion);
  const failed = ids.filter((id) => loaded[id] && "error" in loaded[id]!);
  const waiting = ids.length - ready.length - failed.length;

  // Typing in the settings should not rebuild the paper on every key.
  const [stable, setStable] = useState(settings);
  useEffect(() => {
    const t = setTimeout(() => setStable(settings), 350);
    return () => clearTimeout(t);
  }, [settings]);
  const documentSettings = useMemo(() => ({ ...stable, kind }), [stable, kind]);
  const html = useMemo(() => (waiting || !ready.length ? "" : paperDocument(ready, documentSettings)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [waiting, ready.map((q) => q.id).join(","), documentSettings]);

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
    const result = layoutPaper(doc, documentSettings);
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
    <section className={x.preview} aria-label={kind === "questions" ? "시험지 미리보기" : kind === "answers" ? "정답지 미리보기" : "해설지 미리보기"}>
      <div className={x.toolbar}>
        <span className={x.count}>
          {ids.length ? `${ready.length}문항${laidOut && pages ? ` · ${pages}쪽` : ""}` : "시험지"}
          {stable.size === "A3" ? " · A3" : " · A4"}
        </span>
        <button type="button" className={s.primary} disabled={!laidOut || !!waiting || !!failed.length || !ready.length} onClick={print}>
          <FileDown size={17} aria-hidden /> {kind === "questions" ? "문제지" : kind === "answers" ? "정답지" : "해설지"} PDF로 저장
        </button>
      </div>
      <p className={x.hint}>인쇄 창에서 대상을 ‘PDF로 저장’으로 고르면 이 모양 그대로 파일로 받을 수 있습니다.</p>
      {!!failed.length && (
        <div className={x.failed} role="alert">
          <span>{failed.length}문항을 불러오지 못했습니다. 모두 불러온 뒤 PDF로 저장할 수 있습니다.</span>
          <p>{failed.map(id => `${ids.indexOf(id) + 1}번: ${(loaded[id] as { error: string }).error}`).join(" / ")}</p>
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
          <div className={x.blank} role="status"><p>{!waiting && failed.length ? "자료를 다시 불러와 주세요." : <>문서를 만들고 있습니다{waiting ? ` (${ready.length + failed.length}/${ids.length})` : ""}</>}</p></div>
        ) : (
          <iframe
            ref={frame}
            title={kind === "questions" ? "시험지" : kind === "answers" ? "정답지" : "정답 및 해설"}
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
