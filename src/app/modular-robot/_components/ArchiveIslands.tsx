"use client";
import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, X } from "lucide-react";
import s from "../robot.module.css";

export type ArchiveItemProps = { id: string; label: string; caption: string; icon: ReactNode; targets?: string[]; children: ReactNode };
/** Declares one record. Its content stays in children so the page's language catalogue can translate it. */
export function ArchiveItem(props: ArchiveItemProps) { return <>{props.children}</>; }

/** Past records folded behind round island icons. Menu links into a record open it and scroll to the target. */
export default function ArchiveIslands({ children, title, closeLabel }: { children: ReactNode; title: string; closeLabel: string }) {
  const items = Children.toArray(children).filter(isValidElement).map((c) => (c as ReactElement<ArchiveItemProps>).props);
  const [active, setActive] = useState<string | null>(null);
  const shelf = useRef<HTMLDetailsElement>(null);
  const reduce = useReducedMotion();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const itemsRef = useRef(items);
  const pending = useRef<string | null>(null);
  const scrollToPending = useCallback(() => {
    const target = pending.current;
    pending.current = null;
    if (target) document.getElementById(target)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [reduce]);
  itemsRef.current = items;
  useEffect(() => {
    const reveal = () => {
      const target = location.hash.slice(1);
      const item = itemsRef.current.find((i) => i.id === target || i.targets?.includes(target));
      if (!item) return;
      if (shelf.current) shelf.current.open = true;
      // Scroll once the panel has finished opening, so the anchor no longer moves.
      pending.current = target;
      setActive((current) => {
        if (current === item.id) requestAnimationFrame(scrollToPending);
        return item.id;
      });
    };
    addEventListener("hashchange", reveal);
    addEventListener("robot-reveal", reveal);
    reveal();
    return () => { removeEventListener("hashchange", reveal); removeEventListener("robot-reveal", reveal); };
  }, [scrollToPending]);
  const selected = items.find((i) => i.id === active);
  const close = () => { const previous = active; setActive(null); if (previous) buttons.current.get(previous)?.focus(); };
  return (
    <details ref={shelf} id="research-archive" className={s.archiveShelf} onToggle={(event) => { if (!event.currentTarget.open) setActive(null); }} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape" && active) close(); }}>
      <summary className={s.archiveSummary}>{title}<ChevronDown size={17} strokeWidth={1.5} aria-hidden="true" /></summary>
      <div className={s.roundTriggers} data-reveal-group>
        {items.map((item) => (
          <button
            key={item.id}
            id={item.id}
            ref={(el) => { if (el) buttons.current.set(item.id, el); else buttons.current.delete(item.id); }}
            type="button"
            className={s.roundTrigger}
            aria-expanded={active === item.id}
            aria-controls={`${item.id}-body`}
            onClick={() => setActive(active === item.id ? null : item.id)}
          >
            <span className={s.roundCircle} aria-hidden="true">{item.icon}</span>
            <span className={s.roundLabel}>{item.label}</span>
            <small className={s.roundCaption}>{item.caption}</small>
          </button>
        ))}
      </div>
      <AnimatePresence initial={false} mode="wait">
        {selected && (
          <motion.div
            key={selected.id}
            id={`${selected.id}-body`}
            className={s.archiveReveal}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={scrollToPending}
          >
            <div className={s.archivePanel} role="region" aria-label={selected.label}>
              <div className={s.archivePanelHeading}>
                <h3>{selected.label}</h3>
                <button type="button" onClick={close} aria-label={`${selected.label} · ${closeLabel}`}><X size={18} strokeWidth={1.5} /></button>
              </div>
              <motion.div initial={{ y: reduce ? 0 : 10, opacity: reduce ? 1 : 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : 0.08 }}>
                {selected.children}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </details>
  );
}
