"use client";

import { ArrowUpRight, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import PreviewDialog, { PreviewLink, type Language, type PreviewLinkProps } from "./PreviewDialog";
import s from "./irPreview.module.css";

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

export default function IRLink({ lang, ...link }: PreviewLinkProps) {
  return <PreviewLink {...link} href={folder + fileName(lang)}
    preview={close => <Reader lang={lang} onClose={close} />} />;
}

function Reader({lang, onClose}: {lang: Language; onClose: () => void}) {
  const t = (ko: string, en: string) => lang === "ko" ? ko : en;
  const [language, setLanguage] = useState(lang);
  const [page, setPage] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const touch = useRef<{x: number; y: number} | null>(null);
  const file = fileName(language);
  const src = folder + file;
  const max = sections[language].length;
  const slide = `${folder}${language}-${page}.webp`;
  const sheetLabel = language === "ko" ? `${page}쪽` : `Page ${page}`;

  const go = (number: number) => {
    if (number < 1 || number > max || number === page) return;
    setFailed(false);
    setPage(number);
    pane.current?.scrollTo(0, 0);
  };

  return <PreviewDialog lang={lang} onClose={onClose}
    label={t("IR 자료 미리보기", "IR deck preview")}
    title={t("IR 자료", "IR deck")}
    detail={<time dateTime="2027-01">{t("2027년 1월", "January 2027")}</time>}
    language={language} languageLabel={t("자료 언어", "Deck language")}
    onLanguage={code => {
      setFailed(false);
      setLanguage(code);
    }}
    href={src} file={file} format="PDF"
    onKeyDown={event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (zoomed && !failed && event.target === pane.current) return;
      const target = { ArrowLeft: page - 1, ArrowRight: page + 1, Home: 1, End: max }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        go(target);
      }
    }}>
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
  </PreviewDialog>;
}
