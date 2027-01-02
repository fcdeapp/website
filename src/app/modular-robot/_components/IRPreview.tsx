"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import s from "./irPreview.module.css";

type Language = "ko" | "en";
const edition = "2027.01";
const folder = `/modular-robot/ir/${edition}/`;
const fileName = (lang: Language) => `DEULSO_IR_${edition}_${lang.toUpperCase()}.pdf`;
const sections = {
  ko: ["투자 제안서", "작업 환경", "제품", "기술", "시뮬레이션", "연구 원고", "경쟁 환경", "하중 목표", "시장",
    "사업 모델", "이사업체의 비용 절감", "팀", "개발 일정", "투자 요청", "비전", "참고 자료", "참고 자료"],
  en: ["Investor presentation", "Working conditions", "Product", "Engineering", "Simulation",
    "Research manuscript", "Competition", "Payload targets", "Market", "Business model", "Savings for moving companies",
    "Team", "Roadmap", "Funding", "Vision", "References", "References"],
};

type LinkProps = {
  lang: Language;
  className?: string;
  children: ReactNode;
  onOpen: (link: HTMLAnchorElement) => void;
};

export default function IRLink({ lang, className, children, onOpen }: LinkProps) {
  const [open, setOpen] = useState(false);
  // Keep a real PDF link for new tabs and browsers without modal dialog support.
  return <>
    <a className={className} href={folder + fileName(lang)} aria-haspopup="dialog"
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
            !window.HTMLDialogElement?.prototype.showModal) return;
        event.preventDefault();
        onOpen(event.currentTarget);
        setOpen(true);
      }}>{children}</a>
    {open && createPortal(<Reader lang={lang} onClose={() => setOpen(false)} />, document.body)}
  </>;
}

function Reader({lang, onClose}: {lang: Language; onClose: () => void}) {
  const t = (ko: string, en: string) => lang === "ko" ? ko : en;
  const [language, setLanguage] = useState(lang);
  const [page, setPage] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const touch = useRef<{x: number; y: number} | null>(null);
  const file = fileName(language);
  const src = folder + file;
  const max = sections[language].length;
  const slide = `${folder}${language}-${page}.webp`;
  const sheetLabel = language === "ko" ? `${page}쪽` : `Page ${page}`;

  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  const go = (number: number) => {
    if (number < 1 || number > max || number === page) return;
    setFailed(false);
    setPage(number);
    pane.current?.scrollTo(0, 0);
  };

  return <dialog ref={dialog} className={s.reader} lang={lang}
    aria-label={t("IR 자료 미리보기", "IR deck preview")}
    onClose={onClose}
    onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
    onKeyDown={event => {
      if (event.key === "Escape") event.stopPropagation();
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (zoomed && !failed && event.target === pane.current) return;
      const target = { ArrowLeft: page - 1, ArrowRight: page + 1, Home: 1, End: max }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        go(target);
      }
    }}>
    <div className={s.bar}>
      <div className={s.title}>
        <strong>{t("IR 자료", "IR deck")}</strong>
        <time dateTime="2027-01">{t("2027년 1월", "January 2027")}</time>
      </div>
      <div className={s.languages} role="group" aria-label={t("자료 언어", "Deck language")}>
        {(["ko", "en"] as const).map(code =>
          <button type="button" key={code} lang={code} aria-label={code === "ko" ? "한국어" : "English"}
            aria-pressed={code === language} onClick={() => {
              setFailed(false);
              setLanguage(code);
            }}>{code.toUpperCase()}</button>)}
      </div>
      <a className={s.download} href={src} download={file}>
        <Download size={16} aria-hidden="true" />
        {lang === "ko"
          ? <span><span className={s.format}>PDF </span>다운로드</span>
          : <span>Download<span className={s.format}> PDF</span></span>}
      </a>
      <button type="button" aria-label={t("닫기", "Close")}
        onClick={() => dialog.current?.close()}><X size={21} aria-hidden="true" /></button>
    </div>
    <div ref={pane} className={s.pane} data-zoom={zoomed && !failed} tabIndex={zoomed && !failed ? 0 : -1}
      onTouchStart={event => {
        const first = event.touches[0];
        touch.current = !zoomed && event.touches.length === 1 ? {x: first.clientX, y: first.clientY} : null;
      }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={event => {
        const start = touch.current;
        touch.current = null;
        if (!start || event.touches.length) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(page + (dx < 0 ? 1 : -1));
      }}>
      {failed
        ? <div className={s.error} role="alert">{t("미리보기를 불러오지 못했습니다.", "Preview unavailable.")}
            <a href={src} target="_blank" rel="noopener">{t("PDF로 보기", "Open PDF")}</a>
          </div>
        : <Image key={slide} unoptimized loading="eager" src={slide} width={2048} height={1152}
            lang={language} alt={`${sheetLabel} · ${sections[language][page - 1]}`} draggable={false}
            onError={() => setFailed(true)} />}
    </div>
    <div className={s.controls}>
      <a href={src} target="_blank" rel="noopener" aria-label={t("새 탭에서 PDF 열기", "Open PDF in a new tab")}>
        {t("PDF 열기", "Open PDF")} <ArrowUpRight size={15} aria-hidden="true" />
      </a>
      <div className={s.pages}>
        {/* Keep keyboard focus at either end so arrows, Home and End still work. */}
        <button type="button" aria-disabled={page === 1} aria-label={t("이전 쪽", "Previous page")}
          onClick={() => go(page - 1)}><ChevronLeft size={19} aria-hidden="true" /></button>
        <span aria-live="polite" aria-atomic="true">{page} <span>/ {max}</span></span>
        <button type="button" aria-disabled={page === max} aria-label={t("다음 쪽", "Next page")}
          onClick={() => go(page + 1)}><ChevronRight size={19} aria-hidden="true" /></button>
      </div>
      <button type="button" disabled={failed}
        onClick={() => {
          setZoomed(!zoomed);
          pane.current?.scrollTo(0, 0);
        }}>
        {zoomed ? <ZoomOut size={17} aria-hidden="true" /> : <ZoomIn size={17} aria-hidden="true" />}
        {zoomed ? t("축소", "Zoom out") : t("확대", "Zoom in")}
      </button>
    </div>
  </dialog>;
}
