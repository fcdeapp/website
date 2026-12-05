"use client";
import { paperFilename } from "../_lib/exam/filename";
import ExamForecastPanel from "./ExamForecast";
import { forecastForPaper, loadForecast, unavailableForecast, type ExamForecast, type ForecastSelection } from "../_lib/exam/forecast";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileDown } from "lucide-react";
import { layoutPaper, paperDocument, paperQuestion, type PaperQuestion, type PaperSettings, type PaperKind } from "../_lib/exam/paper";
import { auditPaper, type PaperSnapshot } from "../_lib/exam/audit";
import { paperAnswer } from "../_lib/exam/answers";
import s from "../daewanggorae.module.css";
import x from "./ExamBuilder.module.css";
/** Loads the chosen questions, lays them on paper in an isolated frame and prints that frame. */
export default function PaperPreview({ ids, settings, kind = "questions", onSettings, showForecast = true, nativeExport = false }: { ids: string[]; settings: PaperSettings; kind?: PaperKind; onSettings: (settings: PaperSettings) => void; showForecast?: boolean; nativeExport?: boolean }) {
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

  const [forecast, setForecast] = useState<ExamForecast | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastAttempt, setForecastAttempt] = useState(0);
  const selectionKey = JSON.stringify(ready.map(q=>({id:q.id,revision:q.revision,fingerprint:q.fingerprint,points:q.points})));
  useEffect(() => {
    setForecast(null);
    if(waiting || failed.length || !ids.length){setForecastLoading(false);return;}
    const selection = JSON.parse(selectionKey) as ForecastSelection[];
    if(selection.some(q=>!q.revision || !q.fingerprint || !q.points)){setForecast(unavailableForecast(selection,'문항의 배점과 버전을 확인할 수 없습니다.'));return;}
    const controller=new AbortController();
    let active=true;
    setForecastLoading(true);
    const delay=setTimeout(()=>{
      setForecastLoading(true);
      const timeout=setTimeout(()=>{if(active){setForecast(unavailableForecast(selection,'분석 서버에 연결하지 못했습니다. 잠시 후 다시 확인해 주세요.'));setForecastLoading(false);}controller.abort();},15000);
      loadForecast(selection,controller.signal).then(value=>{if(active&&!controller.signal.aborted)setForecast(value);}).catch(error=>{
        if(!active || controller.signal.aborted)return;
        setForecast(unavailableForecast(selection,error instanceof Error?error.message:'분석을 불러오지 못했습니다.'));
      }).finally(()=>{clearTimeout(timeout);if(active&&!controller.signal.aborted)setForecastLoading(false);});
    },350);
    return ()=>{active=false;clearTimeout(delay);controller.abort();};
  },[selectionKey,waiting,failed.length,ids.length,forecastAttempt]);

  // Typing in the settings should not rebuild the paper on every key.
  const [stable, setStable] = useState(settings);
  useEffect(() => {
    const t = setTimeout(() => setStable(settings), 350);
    return () => clearTimeout(t);
  }, [settings]);
  const contextualForecast = useMemo(() => forecastForPaper(forecast, settings), [forecast, settings]);
  const documentForecast = kind === "questions" ? undefined : contextualForecast || undefined;
  const documentSettings = useMemo(() => ({ ...stable, kind, forecast: documentForecast }), [stable, kind, documentForecast]);
  const prepared = useMemo(() => {
    try { return { html: (waiting || !ready.length || (kind !== "questions" && !forecast)) ? "" : paperDocument(ready, documentSettings), error: "" }; }
    catch (e) { return { html: "", error: e instanceof Error ? e.message : "문서를 만들지 못했습니다." }; }
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [waiting, ready.map((q) => q.id).join(","), documentSettings, kind, documentForecast]);
  const html = prepared.html;

  const frame = useRef<HTMLIFrameElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [pages, setPages] = useState(0);
  const [laidOut, setLaidOut] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [validating, setValidating] = useState(false);
  const expected = useRef<PaperSnapshot[]>([]);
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
    setValidationError("");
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
    try {
      await Promise.all([...doc.images].map(image => image.decode()));
      const result = layoutPaper(doc, documentSettings);
      expected.current = result.expected;
      setPages(result.pages);
      fit();
      setLaidOut(true);
    } catch (e) {
      setValidationError(e instanceof Error ? e.message : "문서 배치를 확인하지 못했습니다.");
    }
  };

  const print = async () => {
    const win = frame.current?.contentWindow, doc = frame.current?.contentDocument;
    if (!win || !doc || validating) return;
    setValidating(true); setValidationError("");
    // Open synchronously on iOS to retain the user gesture; populate only after validation.
    const touchDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const nativeBridge = (window as unknown as {ReactNativeWebView?: {postMessage: (value: string) => void}}).ReactNativeWebView;
    const tab = touchDevice && !nativeBridge ? window.open("", "_blank") : null;
    try {
      // The read-only grading endpoint verifies answer existence and revision. Answers stay
      // out of the question document and are never stored as learner attempts.
      let cursor = 0;
      await Promise.all(Array.from({length: Math.min(2, ids.length)}, async () => {
        while (cursor < ids.length) await paperAnswer(ids[cursor++], "answers");
      }));
      await doc.fonts.ready;
      if (frame.current?.contentDocument !== doc) throw new Error("문서가 변경되었습니다. 다시 저장해 주세요.");
      layoutPaper(doc, documentSettings);
      auditPaper(doc, expected.current);
    } catch (e) {
      tab?.close();
      setValidationError(e instanceof Error ? e.message : "문항 검사를 완료하지 못했습니다.");
      setValidating(false); fit(); return;
    }
    setValidating(false);
    const printTitle = paperFilename(documentSettings, ready.length).replace(/\.pdf$/, "");
    doc.title = printTitle;
    if(nativeBridge) {
      const root=doc.documentElement.cloneNode(true) as HTMLElement;
      root.querySelector('#fit')?.remove();
      nativeBridge.postMessage(JSON.stringify({type:'daewanggorae:exam-pdf',filename:paperFilename(documentSettings,ready.length),html:'<!doctype html>'+root.outerHTML}));
      return;
    }
    // iPhone and iPad print the whole tab rather than a frame, so the paper gets a tab of its own.
    const touchMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) || touchMac) {
      if (tab) {
        tab.document.open();
        tab.document.write("<!doctype html>" + doc.documentElement.outerHTML.replace(/<style id="fit">[\s\S]*?<\/style>/, ""));
        tab.document.close();
        void tab.document.fonts.ready.then(() => tab.print());
        return;
      }
    }
    // Desktop browsers may use the embedding page title for an iframe's PDF name.
    const previousTitle = document.title;
    document.title = printTitle;
    const restoreTitle = () => { document.title = previousTitle; };
    win.addEventListener("afterprint", restoreTitle, { once: true });
    try { win.focus(); win.print(); }
    catch (error) { win.removeEventListener("afterprint", restoreTitle); restoreTitle(); throw error; }
    fit();
  };

  return (
    <section className={x.preview} aria-label={kind === "questions" ? "시험지 미리보기" : kind === "answers" ? "정답지 미리보기" : "해설지 미리보기"}>
      {showForecast && !!ids.length && <ExamForecastPanel settings={settings} onSettings={onSettings} forecast={contextualForecast} loading={forecastLoading} retry={()=>setForecastAttempt(n=>n+1)} />}
      <div className={x.toolbar}>
        <span className={x.count}>
          {ids.length ? `${ready.length}문항${laidOut && pages ? ` · ${pages}쪽` : ""}` : "시험지"}
          {stable.size === "A3" ? " · A3" : " · A4"}
        </span>
        <button type="button" className={s.primary} disabled={!laidOut || validating || !!prepared.error || !!waiting || !!failed.length || !ready.length} onClick={() => void print()}>
          <FileDown size={17} aria-hidden /> {validating ? "문항·정답 확인 중" : <>{kind === "questions" ? "문제지" : kind === "answers" ? "정답지" : "해설지"} PDF로 저장</>}
        </button>
      </div>
      <p className={x.hint}>{nativeExport ? "PDF로 저장한 뒤 파일 앱에 보관하거나 공유할 수 있습니다." : "인쇄 창에서 대상을 ‘PDF로 저장’으로 고르면 이 모양 그대로 파일로 받을 수 있습니다."}</p>
      {prepared.error && <div className={x.failed} role="alert">{prepared.error}</div>}
      {validationError && <div className={x.failed} role="alert">PDF 검사를 통과하지 못했습니다. {validationError}<button type="button" onClick={() => void onLoad()}>다시 검사</button></div>}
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
          <div className={x.blank} role="status"><p>{(prepared.error || (!waiting && failed.length)) ? "문항 선택과 자료를 확인해 주세요." : <>문서를 만들고 있습니다{waiting ? ` (${ready.length + failed.length}/${ids.length})` : ""}</>}</p></div>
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
