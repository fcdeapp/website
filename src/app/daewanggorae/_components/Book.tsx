"use client";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import b from "./Book.module.css";

/**
 * The textbook and question bank as printed matter, matching the app: A4 cloth-bound books on a
 * shelf, contents pages with dotted leaders, exam papers that unfold, and two-column test sheets.
 */

/** A portrait A4 cover: navy cloth, a darker spine, page block at the fore-edge and foot. */
export function BookCover({ title, subtitle, footer, progress, open, onClick, href, small, coverImage }: {
  title: string;
  subtitle?: string;
  footer?: string;
  /** 0–1: a reading ribbon along the foot. */
  progress?: number;
  open?: boolean;
  onClick?: () => void;
  href?: string;
  small?: boolean;
  coverImage?: string;
}) {
  const body = coverImage ? (
    <span className={b.illustration}>
      <Image src={coverImage} alt="" fill sizes="(min-width: 1100px) 280px, (min-width: 700px) 30vw, 45vw" unoptimized />
    </span>
  ) : (
    <>
      <span className={b.pages} aria-hidden />
      <span className={b.cloth}>
        <span className={b.spine} aria-hidden />
        <span className={b.coverText}>
          <strong>{title}</strong>
          <span className={b.rule} aria-hidden />
          {subtitle && <span className={b.subtitle}>{subtitle}</span>}
          <span className={b.grow} />
          {footer && <span className={b.footer}>{footer}</span>}
        </span>
        {progress !== undefined && (
          <span className={b.ribbon} aria-hidden>
            <span style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }} />
          </span>
        )}
      </span>
    </>
  );
  const cls = `${b.book} ${coverImage ? b.illustrated : ""} ${small ? b.small : ""} ${open ? b.bookOpen : ""}`;
  if (href) return <Link className={cls} href={href} aria-label={[title, footer].filter(Boolean).join(", ")}>{body}</Link>;
  return (
    <button type="button" className={cls} onClick={onClick} aria-expanded={open}
      aria-label={[title, subtitle].filter(Boolean).join(", ")}>
      {body}
    </button>
  );
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Books standing in rows. Opening one lifts it and lays its contents page out right under its
 * row, turning down like a page.
 */
export function BookShelf<T>({ items, keyOf, cover, contents, initial }: {
  items: T[];
  keyOf: (item: T) => string;
  cover: (item: T, open: boolean, toggle: () => void) => ReactNode;
  contents: (item: T) => ReactNode;
  initial?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [openKey, setOpenKey] = useState<string | undefined>(initial);
  const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <div ref={ref} className={b.shelf}>
      {rows.map((row, r) => {
        const shown = row.find((item) => keyOf(item) === openKey);
        return (
          <div key={r} className={b.shelfRow}>
            <div className={b.shelfBooks} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              {row.map((item) => {
                const key = keyOf(item);
                return <div key={key}>{cover(item, openKey === key, () => setOpenKey(openKey === key ? undefined : key))}</div>;
              })}
            </div>
            {shown && (
              <div key={keyOf(shown)} className={`${b.openPage} ${b.turn}`}>
                <span className={b.gutter} aria-hidden />
                <div className={b.openBody}>{contents(shown)}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A contents-page line: number, title, dotted leader, and the extent at the right. */
export function TocRow({ number, title, detail, meta, href }: {
  number?: string; title: string; detail?: string; meta?: string; href: string;
}) {
  return (
    <Link className={b.toc} href={href}>
      {number && <span className={b.tocNumber}>{number}</span>}
      <span className={b.tocTitle}>
        <span>{title}</span>
        {detail && <small>{detail}</small>}
      </span>
      <span className={b.leader} aria-hidden />
      {meta && <span className={b.tocMeta}>{meta}</span>}
    </Link>
  );
}

/** Question-bank categories share the home page's overlapping-paper composition. */
export function PaperFold({ title, count, track = "medicine", number, initial = false, children }: {
  title: string; count?: string; track?: "medicine" | "mdeet"; number?: number; initial?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(initial);
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <section className={`${b.paper} ${open ? b.paperOpen : ""}`}>
      <button type="button" className={b.paperHead} aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>
        <span className={b.paperLabel}>{track === "medicine" ? "의학" : "MDEET"}{number !== undefined && <span>{String(number).padStart(2, "0")}</span>}</span>
        <strong>{title}</strong>
        {count && <span className={b.paperCount}>{count}</span>}
        <span className={b.paperArtwork} aria-hidden="true">
          <span className={`${b.paperSheet} ${b.paperBack}`}><Image src={`/daewanggorae/exam-previews/${track}-2.png`} alt="" width={540} height={764} unoptimized /></span>
          <span className={`${b.paperSheet} ${b.paperFront}`}><Image src={`/daewanggorae/exam-previews/${track}-1.png`} alt="" width={540} height={764} unoptimized /></span>
        </span>
      </button>
      <AnimatePresence initial={false}>{open && <motion.div id={id} initial={{height: 0, opacity: 0}} animate={{height: "auto", opacity: 1}} exit={{height: 0, opacity: 0}} transition={{duration: reduce ? 0 : .4, ease: [.22, .68, 0, 1]}} style={{overflow: "hidden"}}>
        <div className={b.paperBody}>{children}</div>
      </motion.div>}</AnimatePresence>
    </section>
  );
}

/**
 * Papers laid side by side: one per row on phones, two or three on wider screens. An opened paper
 * takes the whole row so its sheets have room.
 */
export function PaperStack({ children }: { children: ReactNode }) {
  return <div className={b.stack}>{children}</div>;
}

/** A section inside a paper (a subject): a quiet line that unfolds its questions. */
export function PaperSection({ title, count, initial = false, children }: {
  title: string; count?: number; initial?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(initial);
  return (
    <div className={b.section}>
      <button type="button" className={b.sectionHead} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>{title}</span>
        {count !== undefined && <small>{count}</small>}
        <ChevronDown size={18} className={open ? b.chevronOpen : b.chevron} aria-hidden />
      </button>
      {open && <div className={b.turn}>{children}</div>}
    </div>
  );
}

/** A question line on a printed paper: "1." and the stem's opening; the state sits quietly below. */
export function ExamItem({ number, title, detail, status, href }: {
  number: number; title: string; detail?: string; status?: string; href: string;
}) {
  return (
    <Link className={b.item} href={href}>
      <b>{number}.</b>
      <span className={b.itemText}>
        <span className={b.itemStem}>{title}</span>
        {detail && <small>{detail}</small>}
        {status && <small className={b.itemStatus}>{status}</small>}
      </span>
    </Link>
  );
}

/**
 * Questions set as printed test sheets: two columns with no rule between them, a fixed number per
 * sheet, every item the same height. Sheets turn sideways (swipe, trackpad, drag or arrow keys);
 * the page number sits at the foot, as on a test booklet.
 */
export function ExamPages({ children }: { children: ReactNode[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [page, setPage] = useState(0);
  // As many columns as the width reads comfortably: one on phones, two on tablets, three on wide screens.
  const columns = width >= 980 ? 3 : width >= 520 ? 2 : 1;
  const rowsPerSheet = columns === 1 ? 5 : 4;
  const per = rowsPerSheet * columns;
  const sheets: ReactNode[][] = [];
  for (let i = 0; i < children.length; i += per) sheets.push(children.slice(i, i + per));
  const drag = useRef<{ x: number; left: number } | null>(null);
  // A drag that turned the page must not also open the question under the pointer.
  const dragged = useRef(false);
  const go = (n: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(sheets.length - 1, n)) * el.clientWidth, behavior: "smooth" });
  };
  return (
    <div className={b.pagesWrap}>
      <div
        ref={ref}
        className={b.sheets}
        tabIndex={0}
        aria-label={`문항 ${sheets.length}쪽`}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); go(page + 1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); go(page - 1); }
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || !ref.current) return;
          drag.current = { x: e.clientX, left: ref.current.scrollLeft };
          dragged.current = false;
        }}
        onPointerMove={(e) => {
          if (!drag.current || !ref.current) return;
          if (Math.abs(e.clientX - drag.current.x) > 6) dragged.current = true;
          ref.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
        }}
        onPointerUp={(e) => {
          if (!drag.current || !ref.current) return;
          const moved = drag.current.x - e.clientX;
          drag.current = null;
          if (Math.abs(moved) > 40) go(page + (moved > 0 ? 1 : -1));
          else go(page);
        }}
        onPointerLeave={() => { if (drag.current) { drag.current = null; go(page); } }}
        onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}
      >
        {sheets.map((sheet, i) => (
          <div key={i} className={b.sheetPage} aria-label={`${i + 1}쪽`}
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {/* Columns fill top to bottom, left to right, as on paper. */}
            {Array.from({ length: columns }, (_, c) => (
              <div key={c} className={b.column}>
                {sheet.slice(c * Math.ceil(sheet.length / columns), (c + 1) * Math.ceil(sheet.length / columns))}
              </div>
            ))}
          </div>
        ))}
      </div>
      {sheets.length > 1 && <p className={b.folio}>- {page + 1} -</p>}
    </div>
  );
}
