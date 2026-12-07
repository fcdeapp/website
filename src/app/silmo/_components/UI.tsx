"use client";
import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import icons from "../_lib/icons.generated.json";
import s from "../silmo.module.css";

const iconSet = icons as Record<string, string>;
/** The app's own icons; every colour in the source is replaced by the requested one. */
export function Icon({ name, size = 22, color = "currentColor" }: { name: string; size?: number; color?: string }) {
  const xml = (iconSet[name] || iconSet.info || "")
    .replace(/#[0-9a-f]{3,8}\b/gi, color)
    .replace(/<svg\b/, `<svg width="${size}" height="${size}" aria-hidden="true" focusable="false"`)
    .replace(/\s(width|height)="\d+"(?=[^>]*width=)/g, "");
  return <span style={{ display: "inline-grid", width: size, height: size, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: xml }} />;
}

export const url = (page: string, params?: Record<string, string | number | boolean | undefined>) => {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) if (v !== undefined && v !== false && v !== "") query.set(k, String(v));
  const q = query.toString();
  return "/silmo" + (page ? "/" + page : "") + (q ? "?" + q : "");
};

export function Page({ children, reader = false }: { children: ReactNode; reader?: boolean }) {
  return <div className={`${s.page} ${reader ? s.reader : ""}`}>{children}</div>;
}
export function Heading({ children, small = false }: { children: ReactNode; small?: boolean }) {
  return small ? <h2 className={s.subtitle}>{children}</h2> : <h1 className={s.title}>{children}</h1>;
}
export function Button({ children, onClick, href, secondary = false, disabled = false, block = false, type = "button" }: {
  children: ReactNode; onClick?: () => void; href?: string; secondary?: boolean; disabled?: boolean; block?: boolean; type?: "button" | "submit";
}) {
  const className = `${s.button} ${secondary ? s.secondary : ""} ${block ? s.block : ""}`;
  if (href && !disabled) return <Link className={className} href={href}>{children}</Link>;
  return <button type={type} className={className} onClick={onClick} disabled={disabled}>{children}</button>;
}
export function Island({ icon, label, caption, selected, onClick, href }: {
  icon: string; label?: string; caption?: string; selected?: boolean; onClick?: () => void; href?: string;
}) {
  const body = (
    <>
      <span className={s.islandFace}><Icon name={icon} color={selected ? "var(--accent)" : "var(--ink)"} /></span>
      {caption && <span className={s.islandCaption}>{caption}</span>}
    </>
  );
  if (href) return <Link className={s.island} href={href} aria-label={label || caption}>{body}</Link>;
  return <button type="button" className={s.island} aria-label={label || caption} aria-pressed={selected === undefined ? undefined : selected} onClick={onClick}>{body}</button>;
}
export function Field({ label, value, onChange, multiline = false, type = "text", placeholder, autoFocus, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; multiline?: boolean; type?: string; placeholder?: string; autoFocus?: boolean; autoComplete?: string;
}) {
  return (
    <label className={s.field}>
      <span>{label}</span>
      {multiline
        ? <textarea className={s.input} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
        : <input className={s.input} type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus}
            autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} />}
    </label>
  );
}
function Chevron() {
  return <svg className={s.chevron} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
/** A list entry as a soft rounded card. */
export function Row({ title, subtitle, number, href, onClick, trailing }: {
  title: ReactNode; subtitle?: ReactNode; number?: string; href?: string; onClick?: () => void; trailing?: ReactNode;
}) {
  const body = (
    <>
      {number && <span className={s.rowNumber}>{number}</span>}
      <span className={s.rowText}><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</span>
      {trailing || ((href || onClick) && <Chevron />)}
    </>
  );
  if (href) return <Link className={s.row} href={href}>{body}</Link>;
  if (onClick) return <button type="button" className={s.row} onClick={onClick}>{body}</button>;
  return <div className={s.row} style={{ cursor: "default" }}>{body}</div>;
}
export function Chips({ items, value, onChange, label }: { items: string[]; value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div className={s.chips} role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item} type="button" className={s.chip} aria-pressed={value === item} onClick={() => onChange(item)}>{item}</button>
      ))}
    </div>
  );
}
/** A soft dialog: rises from the bottom on phones, centred on wide screens. Escape closes it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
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
      <div ref={panel} className={s.sheet} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <div className={s.sheetHead}>
          <h2 id={id}>{title}</h2>
          <button type="button" className={s.round} aria-label="닫기" onClick={onClose}><Icon name="close" size={20} /></button>
        </div>
        <div className={s.sheetBody}>{children}</div>
      </div>
    </div>
  );
}
export function SoftReveal({ open, children }: { open: boolean; children: ReactNode }) {
  return <div className={s.reveal} data-open={open} aria-hidden={!open} inert={!open}><div>{children}</div></div>;
}
export function Skeleton({ lines = 6 }: { lines?: number }) {
  return <div className={s.skeleton} role="status" aria-label="불러오는 중">{Array.from({ length: lines }, (_, i) => <span key={i} />)}</div>;
}
export function Empty({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className={s.empty}><h2 className={s.subtitle} style={{ margin: 0 }}>{title}</h2>{detail && <p className={`${s.p} ${s.muted}`}>{detail}</p>}{action}</div>;
}
export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className={s.error} role="alert">
      <p className={s.p}>{error instanceof Error ? error.message : "자료를 불러오지 못했습니다."}</p>
      {retry && <Button secondary onClick={retry}>다시 시도</Button>}
    </div>
  );
}
export const muted = s.muted;
export const styles = s;
