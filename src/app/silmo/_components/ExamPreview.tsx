"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileDown } from "lucide-react";
import { buildForm, filename, layoutPaper, paperDocument, type PaperSettings } from "../_lib/paper";
import { useCatalog } from "./Shell";
import { ErrorNotice, styles as s } from "./UI";

/** One 회차 laid out as a booklet in an isolated frame; the frame is what gets printed to PDF. */
export function ExamPreview({ formId, settings }: { formId: string; settings: PaperSettings }) {
  const catalog = useCatalog();
  const form = catalog.forms.find((f) => f.id === formId);
  const frame = useRef<HTMLIFrameElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState("");
  const [error, setError] = useState<unknown>();
  const [height, setHeight] = useState(0);
  const [pages, setPages] = useState(0);
  const [ready, setReady] = useState(false);
  const sections = useMemo(() => new Map(catalog.sections.map((x) => [x.id, `${x.course} ${x.title}`])), [catalog]);
  const key = JSON.stringify(settings) + formId;

  useEffect(() => {
    if (!form) return;
    let active = true;
    setDoc(""); setReady(false); setError(undefined);
    buildForm(form.questions, settings.kind, sections)
      .then((body) => { if (active) setDoc(paperDocument(body, settings)); })
      .catch((e) => { if (active) setError(e); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, form, sections]);

  const fit = useCallback(() => {
    const d = frame.current?.contentDocument, box = wrap.current;
    if (!d?.getElementById("fit") || !box) return;
    const width = (settings.size === "A3" ? 297 : 210) * (96 / 25.4);
    d.getElementById("fit")!.textContent = `@media screen{.pages{zoom:${Math.min(1, (box.clientWidth - 32) / width).toFixed(4)}}}`;
    setHeight(Math.ceil(d.documentElement.scrollHeight));
  }, [settings.size]);
  useEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const observer = new ResizeObserver(() => fit());
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit]);

  const onLoad = async () => {
    const d = frame.current?.contentDocument;
    if (!d?.getElementById("pages")) return;
    try {
      await Promise.all(["16px SM", "bold 16px SM", "16px SG", "bold 16px SG", "800 16px SG", '16px "Black Han Sans"', '800 16px "Nanum Myeongjo"', "bold 16px Tinos"].map((f) => d.fonts.load(f, "가1")));
      await d.fonts.ready;
    } catch {}
    try {
      setPages(layoutPaper(d, settings).pages);
      fit();
      setReady(true);
    } catch (e) { setError(e); }
  };

  const print = () => {
    const win = frame.current?.contentWindow, d = frame.current?.contentDocument;
    if (!win || !d) return;
    const title = filename(settings);
    d.title = title;
    // iPhone and iPad print the whole tab rather than a frame, so the paper gets a tab of its own.
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
      const tab = window.open("", "_blank");
      if (tab) {
        tab.document.open();
        tab.document.write("<!doctype html>" + d.documentElement.outerHTML.replace(/<style id="fit">[\s\S]*?<\/style>/, ""));
        tab.document.close();
        void tab.document.fonts.ready.then(() => tab.print());
        return;
      }
    }
    const previous = document.title;
    document.title = title;
    win.addEventListener("afterprint", () => { document.title = previous; }, { once: true });
    win.focus();
    win.print();
  };

  if (!form) return <ErrorNotice error={new Error("회차를 찾을 수 없습니다.")} />;
  const label = settings.kind === "solutions" ? "해설지" : "문제지";
  return (
    <section aria-label={`${form.title} ${label} 미리보기`}>
      <div className={s.previewBar}>
        <span>{form.title} {label} · {form.questions.length}문항{ready && pages ? ` · ${pages}쪽` : ""} · {settings.size}</span>
        <button type="button" className={s.primary} disabled={!ready} onClick={print}>
          <FileDown size={17} aria-hidden="true" /> PDF로 저장
        </button>
      </div>
      <p className={s.previewHint}>인쇄 창에서 대상을 ‘PDF로 저장’으로 고르면 이 모양 그대로 저장됩니다.</p>
      {!!error && <ErrorNotice error={error} />}
      <div ref={wrap} className={s.stage}>
        {!doc ? <div className={s.blank} role="status">{error ? "문서를 만들지 못했습니다." : "시험지를 만들고 있습니다"}</div> : (
          <iframe ref={frame} title={`${form.title} ${label}`} srcDoc={doc} sandbox="allow-same-origin allow-modals"
            onLoad={() => void onLoad()} className={s.frame} style={{ height: height || 640, opacity: ready ? 1 : 0 }} />
        )}
      </div>
    </section>
  );
}
