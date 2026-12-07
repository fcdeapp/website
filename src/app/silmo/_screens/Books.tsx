"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRecords } from "../_lib/store";
import { useCatalog } from "../_components/Shell";
import { Chips, Empty, Heading, Page, Row, url, styles as s } from "../_components/UI";

export function Books() {
  const catalog = useCatalog();
  const [filter, setFilter] = useState("전체");
  return (
    <Page>
      <div style={{ paddingTop: 12, paddingBottom: 24 }}>
        <Heading>교과서</Heading>
        <p className={s.lead}>생각을 연결하며, 한 장씩.</p>
      </div>
      <Chips items={["전체", "통합사회", "통합과학"]} value={filter} onChange={setFilter} label="과목 분류" />
      <div className={s.books}>
        {catalog.courses.filter((c) => filter === "전체" || c.subject === filter).map((course) => (
          <Link key={course.id} className={s.book} href={url("subject", { course: course.id })}>
            <span className={`${s.muted} ${s.small}`}>2022 개정 교육과정</span>
            <span className={s.bookTitle}>
              <span className={s.title}>{course.title.replace(/(\d)$/, " $1")}</span>
              <span className={s.bookNo}>{String(catalog.courses.indexOf(course) + 1).padStart(2, "0")}</span>
            </span>
            <span className={s.bookRule} />
            <span className={`${s.muted} ${s.small}`}>{course.chapters.length}개 단원 · {course.sectionCount}개 학습 절</span>
          </Link>
        ))}
      </div>
    </Page>
  );
}

export function Subject() {
  const catalog = useCatalog();
  const records = useRecords();
  const courseId = useSearchParams().get("course");
  const course = catalog.courses.find((c) => c.id === courseId);
  if (!course) return <Page><Empty title="교과서를 찾을 수 없습니다." /></Page>;
  let unit = "";
  return (
    <Page>
      <Heading>{course.title}</Heading>
      <p className={s.lead} style={{ marginBottom: 12 }}>목차</p>
      {course.chapters.map((id, index) => {
        const c = catalog.chapters.find((x) => x.id === id)!;
        const show = unit !== c.unit;
        unit = c.unit;
        const count = c.sections.filter((x) => records["progress:" + x]?.data.completed).length;
        return (
          <div key={id}>
            {show && <p className={s.unitLabel}>{c.unit}</p>}
            <Row number={String(index + 1).padStart(2, "0")} title={c.title}
              subtitle={count ? `${count} / ${c.sections.length}절 학습` : `${c.sections.length}개 학습 절`} href={url("chapter", { id })} />
          </div>
        );
      })}
    </Page>
  );
}

export function Chapter() {
  const catalog = useCatalog();
  const records = useRecords();
  const chapterId = useSearchParams().get("id");
  const c = catalog.chapters.find((x) => x.id === chapterId);
  if (!c) return <Page><Empty title="단원을 찾을 수 없습니다." /></Page>;
  return (
    <Page>
      <p className={`${s.p} ${s.muted} ${s.small}`}>{c.course} · {c.unit}</p>
      <div style={{ padding: "16px 0 28px" }}><Heading>{c.title}</Heading></div>
      {c.sections.map((id, index) => {
        const x = catalog.sections.find((y) => y.id === id)!;
        return <Row key={id} number={String(index + 1).padStart(2, "0")} title={x.title}
          subtitle={records["progress:" + id]?.data.completed ? "학습 완료" : undefined} href={url("lesson", { id })} />;
      })}
      <p className={`${s.p} ${s.muted} ${s.tiny}`} style={{ marginTop: 32 }}>성취기준 {c.standard}</p>
    </Page>
  );
}
