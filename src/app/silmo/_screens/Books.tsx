"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { bookCover, unitBanner } from "../_lib/bookCovers";
import type { Catalog } from "../_lib/content";
import { useRecords } from "../_lib/store";
import { useCatalog } from "../_components/Shell";
import TextbookDownload from "../_components/TextbookDownload";
import { Empty, PageHeading, Row, Segmented, url, styles as s } from "../_components/UI";

/** Supplied white A4 illustrated cover, usable as a shelf toggle button or a direct link. */
export function CourseCover({
  course,
  progress = 0,
  open = false,
  onClick,
  href,
}: {
  course: Catalog["courses"][number];
  progress?: number;
  open?: boolean;
  onClick?: () => void;
  href?: string;
}) {
  const cover = bookCover(course.id);
  const label = `${course.title.replace(/(\d)$/, " $1")}, ${course.chapters.length}개 단원 ${course.sectionCount}절`;
  const cls = `${s.book} ${cover ? s.illustratedBook : ""}`;
  const body = cover ? (
    <>
      <span className={s.coverIllustration}>
        <Image src={cover} alt="" fill sizes="(min-width: 1100px) 260px, (min-width: 600px) 30vw, 46vw" unoptimized />
      </span>
      {progress > 0 && (
        <span className={s.coverRibbon} aria-label={`${Math.round(progress * 100)}% 완료`}>
          <i style={{ width: `${Math.min(100, progress * 100)}%` }} />
        </span>
      )}
    </>
  ) : (
    <>
      <span className={s.bookTitle}>{course.title.replace(/(\d)$/, " $1")}</span>
      <span className={s.bookFoot}>
        <span>{course.chapters.length}개 단원 · {course.sectionCount}절</span>
        <b>실모<i>.</i></b>
      </span>
    </>
  );
  if (href) {
    return (
      <Link className={cls} href={href} aria-label={label}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} aria-label={label} aria-expanded={open} onClick={onClick}>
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

/** Books on a shelf; opening one lays its contents page out under its row (as on 대왕고래). */
function BookShelf<T>({ items, keyOf, cover, contents, initial }: {
  items: T[]; keyOf: (item: T) => string; cover: (item: T, open: boolean, toggle: () => void) => ReactNode; contents: (item: T) => ReactNode; initial?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [openKey, setOpenKey] = useState<string | undefined>(initial);
  const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <div ref={ref} className={s.shelf}>
      {rows.map((row, r) => {
        const shown = row.find((item) => keyOf(item) === openKey);
        return (
          <div key={r}>
            <div className={s.bookShelf} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              {row.map((item) => {
                const key = keyOf(item);
                return <div key={key}>{cover(item, openKey === key, () => setOpenKey(openKey === key ? undefined : key))}</div>;
              })}
            </div>
            {shown && (
              <div key={keyOf(shown)} className={`${s.openPage} ${s.turn}`}>
                <span className={s.gutter} aria-hidden />
                <div className={s.openBody}>{contents(shown)}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A 대단원 heading: its cover's title and illustration as a banner, or its name where there is none. */
function UnitHeading({ course, unit, units }: { course: string; unit: string; units: string[] }) {
  const src = unitBanner(course, units.indexOf(unit) + 1);
  if (!src) return <p className={s.unitTitle}>{unit}</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG banner, drawn at its own size
  return <h3 className={s.unitBanner}><img src={src} alt={unit} width={900} height={250} /></h3>;
}

const unitsOf = (catalog: Catalog, course: Catalog["courses"][number]) =>
  [...new Set(course.chapters.map((id) => catalog.chapters.find((x) => x.id === id)?.unit).filter((u): u is string => !!u))];

/** A contents-page line: number, title, dotted leader, and the extent at the right. */
function TocRow({ number, title, detail, meta, href }: { number?: string; title: string; detail?: string; meta?: string; href: string }) {
  return (
    <Link className={s.toc} href={href}>
      {number && <span className={s.tocNumber}>{number}</span>}
      <span className={s.tocTitle}><span>{title}</span>{detail && <small>{detail}</small>}</span>
      <span className={s.leader} aria-hidden />
      {meta && <span className={s.tocMeta}>{meta}</span>}
    </Link>
  );
}

export function Books() {
  const catalog = useCatalog();
  const records = useRecords();
  const params = useSearchParams();
  const [filter, setFilter] = useState("전체");
  const embedded = params.get("embed") === "app" && catalog.courses.some((c) => c.id === params.get("course"));
  if (embedded) return <TextbookDownload catalog={catalog} domainId={params.get("course")!} initialOpen embedded />;
  return (
    <div>
      <PageHeading title="교과서" lead="2022 개정 교육과정의 통합사회·통합과학 내용을 단원과 절로 나누어 정리했습니다. 교재를 펼치면 목차와 교재 PDF를 볼 수 있습니다.">
        <Segmented label="과목" value={filter} onChange={setFilter} items={["전체", "통합사회", "통합과학"].map((v) => ({ value: v, label: v }))} />
      </PageHeading>
      <BookShelf key={filter}
        items={catalog.courses.filter((c) => filter === "전체" || c.subject === filter)}
        keyOf={(c) => c.id}
        initial={params.get("course") || undefined}
        cover={(course, open, toggle) => {
          const ids = catalog.sections.filter((x) => x.course === course.id).map((x) => x.id);
          const done = ids.filter((id) => records["progress:" + id]?.data.completed).length;
          return (
            <CourseCover
              course={course}
              progress={ids.length ? done / ids.length : 0}
              open={open}
              onClick={toggle}
            />
          );
        }}
        contents={(course) => (
          <>
            <TextbookDownload catalog={catalog} domainId={course.id} />
            {course.chapters.map((id, i) => {
              const c = catalog.chapters.find((x) => x.id === id)!;
              const units = unitsOf(catalog, course);
              const first = catalog.chapters.find((x) => x.id === course.chapters[i - 1])?.unit !== c.unit;
              return (
                <div key={id}>
                  {first && <UnitHeading course={course.id} unit={c.unit} units={units} />}
                  <TocRow number={String(i + 1).padStart(2, "0")} title={c.title} meta={`${c.sections.length}절`} href={url("chapter", { id })} />
                </div>
              );
            })}
          </>
        )}
      />
    </div>
  );
}

export function Subject() {
  const catalog = useCatalog();
  const records = useRecords();
  const courseId = useSearchParams().get("course");
  const course = catalog.courses.find((c) => c.id === courseId);
  if (!course) return <Empty title="교과서를 찾을 수 없습니다." />;
  let unit = "";
  return (
    <div className={s.reader}>
      <nav className={s.breadcrumb} aria-label="위치"><Link href={url("books")}>교과서</Link><span>/</span><span>{course.title}</span></nav>
      <PageHeading title={course.title.replace(/(\d)$/, " $1")} lead={`${course.chapters.length}개 단원 · ${course.sectionCount}개 절`} />
      {course.chapters.map((id, index) => {
        const c = catalog.chapters.find((x) => x.id === id)!;
        const show = unit !== c.unit;
        unit = c.unit;
        const count = c.sections.filter((x) => records["progress:" + x]?.data.completed).length;
        return (
          <div key={id}>
            {show && <UnitHeading course={course.id} unit={c.unit} units={unitsOf(catalog, course)} />}
            <Row number={String(index + 1).padStart(2, "0")} title={c.title} subtitle={`${c.sections.length}개 절`}
              meta={count ? `${count}/${c.sections.length} 완료` : undefined} href={url("chapter", { id })} />
          </div>
        );
      })}
    </div>
  );
}

export function Chapter() {
  const catalog = useCatalog();
  const records = useRecords();
  const chapterId = useSearchParams().get("id");
  const c = catalog.chapters.find((x) => x.id === chapterId);
  if (!c) return <Empty title="단원을 찾을 수 없습니다." />;
  const course = catalog.courses.find((x) => x.id === c.course);
  const number = (course?.chapters.indexOf(c.id) ?? 0) + 1;
  const related = catalog.questions.filter((q) => q.chapterIds.includes(c.id));
  return (
    <div className={s.reader}>
      <nav className={s.breadcrumb} aria-label="위치">
        <Link href={url("books")}>교과서</Link><span>/</span><Link href={url("subject", { course: c.course })}>{c.course}</Link><span>/</span><span>{c.unit}</span>
      </nav>
      <header className={s.chapterHead}>
        <span className={s.chapterNumber}>{String(number).padStart(2, "0")}</span>
        <div><h1>{c.title}</h1><p>성취기준 {c.standard} · {c.sections.length}개 절</p></div>
      </header>
      {c.sections.map((id, index) => {
        const x = catalog.sections.find((y) => y.id === id)!;
        return <Row key={id} number={String(index + 1).padStart(2, "0")} title={x.title}
          meta={records["progress:" + id]?.data.completed ? "완료" : undefined} href={url("lesson", { id })} />;
      })}
      {related.length > 0 && (
        <section className={s.section}>
          <h2>이 단원의 문항</h2>
          <p className={s.muted} style={{ marginBottom: 8 }}>모의고사에서 이 단원을 다루는 {related.length}문항입니다.</p>
          <Row title={`${related.length}문항 이어서 풀기`} href={url("quiz", { ids: related.map((q) => q.id).join(",") })} />
        </section>
      )}
    </div>
  );
}
