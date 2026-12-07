"use client";
import Link from "next/link";
import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import { runs } from "../_lib/text";
import s from "../silmo.module.css";

export const styles = s;

export const url = (page: string, params?: Record<string, string | number | boolean | undefined>) => {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) if (v !== undefined && v !== false && v !== "") query.set(k, String(v));
  const q = query.toString();
  return "/silmo" + (page ? "/" + page : "") + (q ? "?" + q : "");
};

export const formNumber = (formId: string) => Number(formId.split(".")[1]);
const MARKS = "①②③④⑤⑥⑦⑧⑨";
export const optionMark = (index: number) => MARKS[index] || String(index + 1);

/** Text from the dataset with its few inline styles (see _lib/text); nothing else is markup. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {runs(text).map((r, i) => {
        if (!r.tag) return <Fragment key={i}>{r.text}</Fragment>;
        const Tag = r.tag;
        return <Tag key={i}>{r.text}</Tag>;
      })}
    </>
  );
}

export function PageHeading({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className={s.pageHeading}>
      <div>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children && <div>{children}</div>}
    </header>
  );
}

export function Button({ children, onClick, href, primary = false, quiet = false, disabled = false, block = false, type = "button" }: {
  children: ReactNode; onClick?: () => void; href?: string; primary?: boolean; quiet?: boolean; disabled?: boolean; block?: boolean; type?: "button" | "submit";
}) {
  const className = [s.button, primary && s.primary, quiet && s.quiet, block && s.block].filter(Boolean).join(" ");
  if (href && !disabled) return <Link className={className} href={href}>{children}</Link>;
  return <button type={type} className={className} onClick={onClick} disabled={disabled}>{children}</button>;
}

/** A hairline list entry. */
export function Row({ title, subtitle, number, meta, href, onClick }: {
  title: ReactNode; subtitle?: ReactNode; number?: ReactNode; meta?: ReactNode; href?: string; onClick?: () => void;
}) {
  const body = (
    <>
      {number !== undefined && <span className={s.rowNumber}>{number}</span>}
      <span className={s.rowText}><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</span>
      {meta && <span className={s.meta}>{meta}</span>}
    </>
  );
  if (href) return <Link className={s.row} href={href}>{body}</Link>;
  if (onClick) return <button type="button" className={s.row} onClick={onClick}>{body}</button>;
  return <div className={s.row}>{body}</div>;
}

type Island = { key: string; label: string; icon: LucideIcon; content?: ReactNode; href?: string; onClick?: () => void; badge?: number };
/** Round tools; each opens its panel in place, below, without covering the page. */
export function Islands({ items, label = "도구", initial = null }: { items: Island[]; label?: string; initial?: string | null }) {
  const id = useId();
  const [open, setOpen] = useState<string | null>(initial);
  const [seen, setSeen] = useState<Set<string>>(() => new Set(initial ? [initial] : []));
  const triggers = useRef<Record<string, HTMLElement | null>>({});
  const face = (item: Island) => (
    <>
      <span className={s.circle}>
        <item.icon size={23} strokeWidth={1.6} aria-hidden="true" />
        {!!item.badge && <span className={s.badge}>{item.badge}</span>}
      </span>
      <span className={s.triggerLabel}>{item.label}</span>
    </>
  );
  return (
    <div className={s.islands} onKeyDown={(e) => {
      if (e.key === "Escape" && open) { e.stopPropagation(); triggers.current[open]?.focus(); setOpen(null); }
    }}>
      <div className={s.triggers} role="group" aria-label={label}>
        {items.map((item) => item.href ? (
          <Link key={item.key} href={item.href} className={s.trigger}>{face(item)}</Link>
        ) : item.onClick ? (
          <button key={item.key} type="button" className={s.trigger} onClick={item.onClick}>{face(item)}</button>
        ) : (
          <button key={item.key} type="button" className={s.trigger} id={`${id}-${item.key}`} aria-expanded={open === item.key} aria-controls={`${id}-${item.key}-panel`}
            ref={(node) => { triggers.current[item.key] = node; }}
            onClick={() => { setSeen((v) => new Set([...v, item.key])); setOpen((v) => (v === item.key ? null : item.key)); }}>
            {face(item)}
          </button>
        ))}
      </div>
      {items.filter((item) => item.content !== undefined).map((item) => (
        <div key={item.key} className={s.reveal} data-open={open === item.key} id={`${id}-${item.key}-panel`} role="region"
          aria-labelledby={`${id}-${item.key}`} aria-hidden={open !== item.key} inert={open !== item.key}>
          <div className={s.clip}>{seen.has(item.key) && <div className={s.panel}>{item.content}</div>}</div>
        </div>
      ))}
    </div>
  );
}

/** A pill switch; the highlight slides to the chosen item. */
export function Segmented<T extends string>({ items, value, onChange, label }: { items: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const index = Math.max(0, items.findIndex((i) => i.value === value));
  return (
    <div className={s.segmented} role="group" aria-label={label} style={{ "--count": items.length, "--index": index } as CSSProperties}>
      {items.map((item) => (
        <button key={item.value} type="button" aria-pressed={item.value === value} onClick={() => onChange(item.value)}>{item.label}</button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ items, value, onChange, label }: { items: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className={s.tabs} role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.value} type="button" role="tab" aria-selected={item.value === value} onClick={() => onChange(item.value)}>{item.label}</button>
      ))}
    </div>
  );
}

export function Field({ label, value, onChange, multiline = false, type = "text", placeholder, autoFocus, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; multiline?: boolean; type?: string; placeholder?: string; autoFocus?: boolean; autoComplete?: string;
}) {
  return (
    <label className={s.field}>
      <span>{label}</span>
      {multiline
        ? <textarea value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
        : <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}
            autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} />}
    </label>
  );
}

/** A centred dialog (a bottom sheet on phones). Escape and the backdrop close it; focus returns afterwards. */
export function Dialog({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} className={`${s.dialog} ${wide ? s.wide : ""}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <div className={s.dialogHead}>
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label="닫기" onClick={onClose}><X size={18} /></button>
        </div>
        <div className={s.dialogBody}>{children}</div>
      </div>
    </div>
  );
}

export function Skeleton({ lines = 6 }: { lines?: number }) {
  return <div className={s.skeleton} role="status" aria-label="불러오는 중">{Array.from({ length: lines }, (_, i) => <span key={i} />)}</div>;
}
export function Empty({ title, detail, action }: { title: string; detail?: ReactNode; action?: ReactNode }) {
  return <div className={s.empty}><strong>{title}</strong>{detail && <p>{detail}</p>}{action && <div className={s.actions}>{action}</div>}</div>;
}
export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className={s.error} role="alert">
      <span>{error instanceof Error ? error.message : "자료를 불러오지 못했습니다."}</span>
      {retry && <Button onClick={retry}>다시 시도</Button>}
    </div>
  );
}
