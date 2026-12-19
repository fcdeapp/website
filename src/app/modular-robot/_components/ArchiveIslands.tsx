"use client";
import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, X } from "lucide-react";
import { popItem, popPanel, popTray, springIn } from "./Motion";
import s from "../robot.module.css";

export type ArchiveItemProps = { id: string; label: string; caption: string; icon: ReactNode; targets?: string[]; children: ReactNode };
/** Declares one record. Its content stays in children so the page's language catalogue can translate it. */
export function ArchiveItem(props: ArchiveItemProps) { return <>{props.children}</>; }

/**
 * Past records, two layers deep: one quiet island opens a tray of record islands, and each of those
 * opens its panel. Menu links into a record open both layers, then scroll once the panel has settled.
 */
export default function ArchiveIslands({ children, title, closeLabel, nested=false }: { children: ReactNode; title: string; closeLabel: string; nested?: boolean }) {
  const items = Children.toArray(children).filter(isValidElement).map((c) => (c as ReactElement<ArchiveItemProps>).props);
  const containerId=nested?"past-archive-details":"research-archive";
  const [open, setOpen] = useState(nested);
  const [active, setActive] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const opener = useRef<HTMLButtonElement>(null);
  const itemsRef = useRef(items);
  const pending = useRef<string | null>(null);
  itemsRef.current = items;
  const scrollToPending = useCallback(() => {
    const target = pending.current;
    pending.current = null;
    if (target) document.getElementById(target)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [reduce]);
  useEffect(() => {
    const reveal = () => {
      const target = location.hash.slice(1);
      if (target === containerId) { setOpen(true); return; }
      const item = itemsRef.current.find((i) => i.id === target || i.targets?.includes(target));
      if (!item) return;
      setOpen(true);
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
  }, [containerId,scrollToPending]);
  const selected = open ? items.find((i) => i.id === active) : undefined;
  const closeRecord = () => { const previous = active; setActive(null); if (previous) buttons.current.get(previous)?.focus(); };
  const toggleTray = () => { if (open) setActive(null); setOpen(!open); };
  return (
    <section
      id={containerId}
      className={s.archiveShelf}
      data-archive-nested={nested || undefined}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (nested && !active) return;
        if (active) { e.stopPropagation(); closeRecord(); }
        else if (open) { setOpen(false); opener.current?.focus(); }
      }}
    >
      <div className={s.archiveOpener}>
        <button ref={opener} type="button" className={s.archiveToggle} aria-expanded={open} aria-controls={containerId+"-tray"} onClick={toggleTray}>
          {title}<ChevronDown size={19} aria-hidden="true" />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key="tray" id={containerId+"-tray"} className={s.archiveTray} {...popTray(reduce)}>
            <motion.div className={s.roundTriggers} data-archive-count={items.length} variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.05, delayChildren: reduce ? 0 : 0.04 } } }} initial="hidden" animate="show">
              {items.map((item) => (
                <motion.button
                  key={item.id}
                  id={item.id}
                  variants={popItem(reduce)}
                  ref={(el: HTMLButtonElement | null) => { if (el) buttons.current.set(item.id, el); else buttons.current.delete(item.id); }}
                  type="button"
                  className={s.roundTrigger}
                  aria-expanded={active === item.id}
                  aria-controls={`${item.id}-body`}
                  onClick={() => setActive(active === item.id ? null : item.id)}
                >
                  <span className={s.roundCircle} aria-hidden="true">{item.icon}</span>
                  <span className={s.roundLabel}>{item.label}</span>
                  <small className={s.roundCaption}>{item.caption}</small>
                </motion.button>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false} mode="wait">
        {selected && (
          <motion.div key={selected.id} id={`${selected.id}-body`} className={s.archiveReveal} {...popPanel(reduce)} onAnimationComplete={scrollToPending}>
            <motion.div className={s.archivePanel} role="region" aria-label={selected.label} {...springIn(reduce)}>
              <div className={s.archivePanelHeading}>
                <h3>{selected.label}</h3>
                <button type="button" onClick={closeRecord} aria-label={`${selected.label} · ${closeLabel}`}><X size={18} strokeWidth={1.5} /></button>
              </div>
              {selected.children}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
