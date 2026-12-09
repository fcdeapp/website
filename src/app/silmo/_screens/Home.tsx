"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Bookmark, CalendarCheck, NotebookPen, RotateCcw } from "lucide-react";
import { latestAttempts, useRecords } from "../_lib/store";
import { useCatalog } from "../_components/Shell";
import { PaperThumbs } from "./Questions";
import { CourseCover } from "./Books";
import SketchFilm from "../_components/SketchFilm";
import { Button, Islands, formNumber, url, styles as s } from "../_components/UI";

export default function Home() {
  const catalog = useCatalog();
  const records = useRecords();
  const [subject, setSubject] = useState<string | null>(null);
  const last = records["preference:lastRead"]?.data;
  const section = catalog.sections.find((x) => x.id === last?.sectionId);
  const attempts = latestAttempts(records);
  const due = Object.values(records).filter((r) => r.kind === "review" && !r.deleted && Number(r.data.due) <= Date.now());
  const subjects = Array.from(new Set(catalog.forms.map((f) => f.subject)));
  const forms = catalog.forms.filter((f) => f.subject === subject);
  return (
    <div className={s.home}>
      <section className={s.homeIntro}>
        <h1>통합사회·통합과학<br />실전 모의고사</h1>
        <p>과목별 3회분, 회당 25문항입니다.<br />웹에서 풀거나 문제지와 해설지를 PDF로 받을 수 있습니다.</p>
      </section>
      <div className={s.editions}>
        {subjects.map((name) => {
          const list = catalog.forms.filter((f) => f.subject === name);
          return (
            <button key={name} type="button" className={s.edition} aria-expanded={subject === name} onClick={() => setSubject(subject === name ? null : name)}>
              <span className={s.editionTop}>2022 개정 교육과정</span>
              <strong>{name}</strong>
              <span className={s.editionBottom}>
                <span>{list.length}회 · {list.reduce((n, f) => n + f.questions.length, 0)}문항</span>
                <small>문제지 · 해설지 · 웹 풀이</small>
              </span>
              <PaperThumbs formId={list[0].id} />
            </button>
          );
        })}
      </div>
      {subject && (
        <section className={s.examReader} key={subject}>
          <div className={s.examReaderHead}>
            <div>
              <h2>{subject} 모의고사</h2>
              <p>문제지는 수능과 같은 2단 편집입니다. A4와 A3 중에서 고를 수 있습니다.</p>
            </div>
            <Button href={url("exam", { form: forms[0].id })}>미리보기 <ArrowRight size={16} aria-hidden="true" /></Button>
          </div>
          {forms.map((f) => {
            const solved = f.questions.filter((id) => attempts[id]).length;
            return (
              <div key={f.id} className={s.row}>
                <span className={s.rowNumber}>{formNumber(f.id)}회</span>
                <span className={s.rowText}><strong>{f.title}</strong><small>{f.questions.length}문항{solved ? ` · ${solved}문항 풀이` : ""}</small></span>
                <span className={s.actions} style={{ margin: 0 }}>
                  <Button quiet href={url("exam", { form: f.id })}>문제지</Button>
                  <Button quiet href={url("exam", { form: f.id, kind: "solutions" })}>해설지</Button>
                  <Button primary href={url("quiz", { ids: f.questions.join(","), exam: 1 })}>풀기</Button>
                </span>
              </div>
            );
          })}
        </section>
      )}

      {section && (
        <Link className={s.continue} href={url("lesson", { id: section.id })}>
          <span><small>읽던 곳 · {section.course} {section.unit}</small><strong>{section.title}</strong></span>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      )}

      <h2>둘러보기</h2>
      <SketchFilm />

      <h2>교과서</h2>
      <div className={s.bookShelf} style={{ marginTop: 18 }}>
        {catalog.courses.map((c) => {
          const ids = catalog.sections.filter((x) => x.course === c.id).map((x) => x.id);
          const done = ids.filter((id) => records["progress:" + id]?.data.completed).length;
          return (
            <CourseCover
              key={c.id}
              course={c}
              progress={ids.length ? done / ids.length : 0}
              href={url("books", { course: c.id })}
            />
          );
        })}
      </div>

      <h2 style={{ marginTop: 48 }}>학습 기록</h2>
      <Islands label="학습 기록" items={[
        { key: "review", label: "복습", icon: RotateCcw, badge: due.length, href: url("review") },
        { key: "saved", label: "책갈피", icon: Bookmark, href: url("saved") },
        { key: "notes", label: "메모", icon: NotebookPen, href: url("notes") },
        { key: "plan", label: "학습 계획", icon: CalendarCheck, href: url("plan") },
      ]} />
    </div>
  );
}
