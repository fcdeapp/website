"use client";

import { Download, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import s from "./irPreview.module.css";

export type Language = "ko" | "en";

export type PreviewLinkProps = {
  lang: Language;
  className?: string;
  children: ReactNode;
  onOpen: (link: HTMLAnchorElement) => void;
};

export function PreviewLink({ href, className, children, onOpen, preview }: Omit<PreviewLinkProps, "lang"> & {
  href: string;
  preview: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Keep a real file link for new tabs and browsers without modal dialog support.
  return <>
    <a className={className} href={href} aria-haspopup="dialog"
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
            !window.HTMLDialogElement?.prototype.showModal) return;
        event.preventDefault();
        onOpen(event.currentTarget);
        setOpen(true);
      }}>{children}</a>
    {open && createPortal(preview(() => setOpen(false)), document.body)}
  </>;
}

type PreviewDialogProps = {
  lang: Language;
  label: string;
  title: string;
  detail: ReactNode;
  language: Language;
  languageLabel: string;
  onLanguage: (language: Language) => void;
  href: string;
  file: string;
  format: string;
  className?: string;
  onClose: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDialogElement>) => void;
  children: ReactNode;
};

export default function PreviewDialog({ lang, label, title, detail, language, languageLabel, onLanguage,
  href, file, format, className, onClose, onKeyDown, children }: PreviewDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} className={className ? `${s.reader} ${className}` : s.reader} lang={lang}
    aria-label={label}
    onClose={onClose}
    onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
    onKeyDown={event => {
      if (event.key === "Escape") event.stopPropagation();
      onKeyDown?.(event);
    }}>
    <div className={s.bar}>
      <div className={s.title}>
        <strong>{title}</strong>
        {detail}
      </div>
      <div className={s.languages} role="group" aria-label={languageLabel}>
        {(["ko", "en"] as const).map(code =>
          <button type="button" key={code} lang={code} aria-label={code === "ko" ? "한국어" : "English"}
            aria-pressed={code === language} onClick={() => onLanguage(code)}>{code.toUpperCase()}</button>)}
      </div>
      <a className={s.download} href={href} download={file}>
        <Download size={16} aria-hidden="true" />
        {lang === "ko"
          ? <span><span className={s.format}>{format} </span>다운로드</span>
          : <span>Download<span className={s.format}> {format}</span></span>}
      </a>
      <button type="button" aria-label={lang === "ko" ? "닫기" : "Close"}
        onClick={() => dialog.current?.close()}><X size={21} aria-hidden="true" /></button>
    </div>
    {children}
  </dialog>;
}
