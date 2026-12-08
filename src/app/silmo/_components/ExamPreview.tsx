"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FileDown, SlidersHorizontal, X } from "lucide-react";
import { buildForm, filename, layoutPaper, paperDocument, type PaperSettings } from "../_lib/paper";
import { lockPaperViewport, showPaperPages } from "../_lib/paperPreview";
import { useCatalog } from "./Shell";
import { ErrorNotice, styles as s } from "./UI";

/** One 회차 laid out as a booklet in an isolated frame; the frame is what gets printed to PDF. */
export function ExamPreview({
  formId,
  settings,
  embedded = false,
  tools,
}: {
  formId: string;
  settings: PaperSettings;
  embedded?: boolean;
  tools?: ReactNode;
}) {
  const catalog = useCatalog();
  const form = catalog.forms.find((f) => f.id === formId);
  const frame = useRef<HTMLIFrameElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const pagesHost = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState("");
  const [error, setError] = useState<unknown>();
  const [pages, setPages] = useState(0);
  const [ready, setReady] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [inApp, setInApp] = useState(embedded);
  useEffect(() => {
    if ((window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView) setInApp(true);
  }, []);
  const isEmbedded = embedded || inApp;
  const sections = useMemo(() => new Map(catalog.sections.map((x) => [x.id, `${x.course} ${x.title}`])), [catalog]);
  const key = JSON.stringify(settings) + formId;

  useEffect(() => {
    if (!form) return;
    let active = true;
    setDoc(""); setReady(false); setError(undefined);
    if (pagesHost.current?.shadowRoot) pagesHost.current.shadowRoot.replaceChildren();
    buildForm(form.questions, settings.kind, sections)
      .then((body) => { if (active) setDoc(paperDocument(body, settings)); })
      .catch((e) => { if (active) setError(e); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, form, sections]);

  const fit = useCallback(() => {
    const box = wrap.current;
    if (!box) return;
    const width = (settings.size === "A3" ? 297 : 210) * (96 / 25.4);
    const available = isEmbedded ? box.clientWidth : Math.max(240, box.clientWidth - 24);
    if (available > 0) setScale(Math.min(1, available / width));
    const d = frame.current?.contentDocument;
    if (!d?.getElementById("fit")) return;
    // Keep CSS millimetres and typography intact; zooming the document itself
    // makes WebKit relayout text at a different scale from the paper geometry.
    d.getElementById("fit")!.textContent = "";
    lockPaperViewport(d, Math.round(width));
  }, [settings.size, isEmbedded]);

  useEffect(() => {
    const box = wrap.current;
    if (!box) return;
    fit();
    const observer = new ResizeObserver(() => fit());
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit, doc]);

  useEffect(() => {
    const d = frame.current?.contentDocument;
    if (ready && pagesHost.current && d) showPaperPages(pagesHost.current, d, scale);
  }, [ready, scale, doc]);

  const onLoad = async () => {
    const d = frame.current?.contentDocument;
    if (!d?.getElementById("pages")) return;
    lockPaperViewport(d, settings.size === "A3" ? 1123 : 794);
    try {
      await Promise.all([
        ...["16px SM", "bold 16px SM", "16px SG", "bold 16px SG", "800 16px SG", '16px "Black Han Sans"', '800 16px "Nanum Myeongjo"', "bold 16px Tinos"].map((f) => d.fonts.load(f, "가1")),
        ...Array.from(d.images).map((img) => img.decode().catch(() => {})),
      ]);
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
    // In the app the finished paper goes to the native PDF printer.
    const bridge = (window as unknown as { ReactNativeWebView?: { postMessage: (value: string) => void } }).ReactNativeWebView;
    if (bridge) {
      const root = d.documentElement.cloneNode(true) as HTMLElement;
      root.querySelector("#fit")?.remove();
      bridge.postMessage(JSON.stringify({ type: "silmo:exam-pdf", filename: title + ".pdf", size: settings.size, html: "<!doctype html>" + root.outerHTML }));
      return;
    }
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
    <section className={isEmbedded ? s.embeddedExam : undefined} data-app-pdf-v2="true" aria-label={`${form.title} ${label} 미리보기`}>
      {isEmbedded && (
        <div className={s.pdfToolbar}>
          <button type="button" className={s.pdfIsland} aria-label="시험지 PDF 도구" aria-expanded={toolsOpen} aria-controls="exam-export-tools" onClick={() => setToolsOpen((v) => !v)}>
            {toolsOpen ? <X size={20} strokeWidth={1.5} /> : <SlidersHorizontal size={20} strokeWidth={1.5} />}
          </button>
        </div>
      )}
      <div id="exam-export-tools" className={`${s.pdfTools} ${!isEmbedded || toolsOpen ? s.pdfToolsOpen : ""}`} inert={isEmbedded && !toolsOpen}>
        <div>
          {tools}
          <div className={s.previewBar}>
            <span>{form.title} {label} · {form.questions.length}문항{ready && pages ? ` · ${pages}쪽` : ""} · {settings.size}</span>
            <button type="button" className={s.primary} disabled={!ready} onClick={print}>
              <FileDown size={17} aria-hidden="true" /> PDF로 저장
            </button>
          </div>
          <p className={s.previewHint}>{isEmbedded ? "PDF로 저장하면 이 모양 그대로 파일을 만들어 공유 화면을 엽니다." : "인쇄 창에서 대상을 ‘PDF로 저장’으로 고르면 이 모양 그대로 저장됩니다."}</p>
        </div>
      </div>
      {!!error && <ErrorNotice error={error} />}
      <div ref={wrap} className={s.stage} style={isEmbedded ? { background: "transparent", borderRadius: 0, overflow: "visible", padding: 0 } : { padding: doc && ready ? "24px 12px" : 0 }}>
        {(!doc || !ready) && <div className={s.blank} role="status">{error ? "문서를 만들지 못했습니다." : "시험지를 만들고 있습니다"}</div>}
        <div ref={pagesHost} hidden={!ready} aria-label={`${form.title} ${label} 페이지`} />
        {!!doc && (
          <iframe
            ref={frame}
            aria-hidden="true"
            tabIndex={-1}
            title={`${form.title} ${label}`}
            srcDoc={doc}
            sandbox="allow-same-origin allow-modals"
            onLoad={() => void onLoad()}
            className={s.frame}
            style={{
              position: "fixed",
              left: 0,
              top: 0,
              width: settings.size === "A3" ? "297mm" : "210mm",
              height: settings.size === "A3" ? 1588 : 1123,
              opacity: 0,
              pointerEvents: "none",
              zIndex: -1,
            }}
          />
        )}
      </div>
    </section>
  );
}
