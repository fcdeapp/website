"use client";
import Link from "next/link";
import {
  CalendarDays,
  Library,
  Compass,
  SlidersHorizontal,
} from "lucide-react";
import { IslandGroups } from "../_components/Island";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { getCatalog } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { recordsOf, useRecords } from "../_lib/store";
import { Heading, Row, Select, State, url } from "../_components/UI";
import s from "../daewanggorae.module.css";
import CourseSwitch, { courseOf } from "../_components/CourseSwitch";
import type { Track } from "../_lib/types";
import SceneViewer from "../_components/SceneViewer";
export function Home() {
  const r = useLoad(getCatalog, "catalog");
  const records = useRecords();
  const [track, setTrack] = useState<Track>("medicine");
  const last = recordsOf(records, "progress").sort(
    (a, b) => b.updatedAt - a.updatedAt,
  )[0];
  const lesson = r.data?.lessons.find((l) => l.id === last?.data.lessonId);
  const resumeScenes =
    r.data?.scenes.filter((s) => s.lessonId === lesson?.id) || [];
  const resumeScene =
    resumeScenes.find((s) => s.triggerBlockId === last?.data.lastBlockId) ||
    resumeScenes[0];
  const goals = recordsOf(records, "goal").filter((x) => !x.data.completed);
  const due = recordsOf(records, "review").filter(
    (x) => Number(x.data.due) <= Date.now(),
  );
  return (
    <>
      <div className={s.homeReading}>
        <Heading title={lesson ? "이어서 학습하기" : "교과서에서 시작하기"} />
        <section className={`${s.intro} ${s.homeIntro}`}>
          {lesson ? (
            <>
              <p>마지막으로 읽은 단원</p>
              <h2>{lesson.title}</h2>
              <p>
                {r.data?.subjects.find((x) => x.id === lesson.subjectId)?.title}
              </p>
              <Link
                className={`${s.button} ${s.primary}`}
                href={
                  url("lesson", lesson.id) +
                  (last.data.lastBlockId
                    ? "#" + encodeURIComponent(String(last.data.lastBlockId))
                    : "")
                }
              >
                이어서 읽기
              </Link>
            </>
          ) : (
            <>
              <h2>공부할 과목을 선택하세요.</h2>
              <p>교과서에서 개념을 익히고, 해부학과 문제로 연결해 보세요.</p>
              <div className={s.actions}>
                <Link
                  className={`${s.button} ${s.primary}`}
                  href={url("textbook")}
                >
                  교과서 펼치기
                </Link>
                <Link className={s.button} href={url("anatomy")}>
                  3D 해부학
                </Link>
              </div>
            </>
          )}
        </section>
        {resumeScene && (
          <section className={s.section}>
            <h2>{resumeScene.title}</h2>
            <SceneViewer sceneId={resumeScene.id} />
          </section>
        )}
        <IslandGroups
          groups={[
            {
              key: "today",
              label: "오늘의 학습",
              icon: CalendarDays,
              badge: due.length,
              content: (
                <>
                  {" "}
                  <section className={s.section}>
                    <h2>오늘의 학습</h2>
                    {goals.length ? (
                      goals
                        .slice(0, 4)
                        .map((g) => (
                          <Row
                            key={g.id}
                            title={String(g.data.title)}
                            detail={String(g.data.date || "")}
                            href={url("plan")}
                          />
                        ))
                    ) : (
                      <Row
                        title="학습 계획 세우기"
                        detail="오늘 읽을 단원과 목표를 정해 보세요."
                        href={url("plan")}
                      />
                    )}
                    <Row
                      title="예정된 복습"
                      meta={`${due.length}개`}
                      href={url("review")}
                    />
                    <Row title="북마크와 필기" href={url("bookmarks")} />
                    <Row title="주간 학습 기록" href={url("statistics")} />
                  </section>
                </>
              ),
            },
            {
              key: "subjects",
              label: "과목 탐색",
              icon: Library,
              content: (
                <>
                  {" "}
                  <section className={s.section}>
                    <h2>과정별 교과서</h2>
                    <CourseSwitch value={track} onChange={setTrack} />
                    {r.data ? (
                      r.data.domains
                        .filter((d) => courseOf(d) === track)
                        .map((d, i) => (
                          <Row
                            key={d.id}
                            number={String(i + 1).padStart(2, "0")}
                            title={d.title.ko}
                            detail={`${r.data!.subjects.filter((x) => x.domainId === d.id).length}개 과목`}
                            href={
                              url("textbook") +
                              "?track=" +
                              track +
                              "&domain=" +
                              d.id
                            }
                          />
                        ))
                    ) : (
                      <State error={r.error} retry={r.retry} />
                    )}
                  </section>
                </>
              ),
            },
            {
              key: "explore",
              label: "바로 가기",
              icon: Compass,
              content: (
                <>
                  <Row title="교과서" href={url("textbook")} />
                  <Row title="3D 해부학" href={url("anatomy")} />
                  <Row title="문제은행" href={url("questions")} />
                </>
              ),
            },
          ]}
        />
        <p className={s.notice}>
          로그인 없이도 학습할 수 있습니다. 학습 기록은 이 브라우저에
          저장됩니다.
        </p>
      </div>
    </>
  );
}
export function Textbook() {
  const r = useLoad(getCatalog, "catalog");
  const params = useSearchParams();
  const [domain, setDomain] = useState(params.get("domain") || "");
  const [chosenTrack, setTrack] = useState<Track | undefined>(
    params.get("track") === "mdeet" ? "mdeet" : undefined,
  );
  const track =
    chosenTrack || courseOf(r.data?.domains.find((d) => d.id === domain));
  const domains = r.data?.domains.filter((d) => courseOf(d) === track) || [];
  return (
    <>
      <Heading title="교과서" detail="목차를 펼쳐 공부할 과목을 선택하세요." />
      <IslandGroups
        groups={[
          {
            key: "course",
            label: "과정 · 분야",
            icon: SlidersHorizontal,
            content: (
              <>
                <CourseSwitch
                  value={track}
                  onChange={(value) => {
                    setTrack(value);
                    setDomain("");
                  }}
                />
                <div className={s.filters}>
                  <Select
                    label="분야"
                    value={domain}
                    onChange={setDomain}
                    options={[
                      { id: "", title: "전체 분야" },
                      ...domains.map((d) => ({ id: d.id, title: d.title.ko })),
                    ]}
                  />
                </div>
              </>
            ),
          },
        ]}
      />
      <p className={s.notice}>
        {track === "medicine" ? "의학" : "MDEET"} ·{" "}
        {domain ? domains.find((d) => d.id === domain)?.title.ko : "전체 분야"}
      </p>
      {r.data ? (
        <>
          <div className={s.bookShelf}>
            {domains
              .filter((d) => !domain || d.id === domain)
              .map((d) => {
                const subjects = r.data!.subjects.filter(
                  (x) => x.domainId === d.id,
                );
                const lessons = r.data!.lessons.filter(
                  (x) => x.domainId === d.id,
                );
                const number = String(domains.indexOf(d) + 1).padStart(2, "0");
                return (
                  <details
                    className={s.bookVolume}
                    key={d.id}
                    open={domain === d.id || undefined}
                  >
                    <summary className={s.bookCover}>
                      <span className={s.bookTop}>
                        {track === "medicine" ? "의학 교과서" : "MDEET 교과서"}
                        <span>대왕고래.</span>
                      </span>
                      <span className={s.bookNumber}>{number}</span>
                      <h2>{d.title.ko}</h2>
                      <span className={s.bookBottom}>
                        {subjects.length}개 과목 · {lessons.length}개 학습 절
                        <span>목차 펼치기 +</span>
                      </span>
                    </summary>
                    <div className={s.bookContents}>
                      {subjects.map((x, i) => (
                        <Row
                          key={x.id}
                          number={String(i + 1).padStart(2, "0")}
                          title={x.title}
                          detail={`${r.data!.lessons.filter((l) => l.subjectId === x.id).length}개 학습 절`}
                          href={url("subject", x.id)}
                        />
                      ))}
                    </div>
                  </details>
                );
              })}
          </div>
        </>
      ) : (
        <State error={r.error} retry={r.retry} />
      )}
    </>
  );
}
export function Subject() {
  const id = useSearchParams().get("id") || "";
  const r = useLoad(getCatalog, "catalog");
  const records = useRecords();
  if (!r.data) return <State error={r.error} retry={r.retry} />;
  const c = r.data,
    subject = c.subjects.find((x) => x.id === id);
  if (!subject) return <State empty="과목을 찾을 수 없습니다." />;
  return (
    <>
      <div className={s.breadcrumb}>
        <Link href={url("textbook") + "?track=" + courseOf(subject)}>
          교과서
        </Link>
        <span>
          {" "}
          / {c.domains.find((d) => d.id === subject.domainId)?.title.ko}
        </span>
      </div>
      <Heading title={subject.title} />
      {c.chapters
        .filter((x) => x.subjectId === id)
        .map((x, i) => {
          const ls = c.lessons.filter((l) => l.chapterId === x.id);
          return (
            <Row
              key={x.id}
              number={String(i + 1).padStart(2, "0")}
              title={x.title}
              detail={`${ls.length}개 단원 · ${ls.filter((l) => records["progress:" + l.id]?.data.completed).length}개 완료`}
              href={url("chapter", x.id)}
            />
          );
        })}
    </>
  );
}
export function Chapter() {
  const id = useSearchParams().get("id") || "";
  const r = useLoad(getCatalog, "catalog");
  const records = useRecords();
  if (!r.data) return <State error={r.error} retry={r.retry} />;
  const c = r.data,
    ch = c.chapters.find((x) => x.id === id),
    sub = c.subjects.find((x) => x.id === ch?.subjectId);
  if (!ch) return <State empty="단원을 찾을 수 없습니다." />;
  return (
    <>
      <div className={s.breadcrumb}>
        <Link href={url("textbook") + "?track=" + courseOf(sub)}>교과서</Link>
        <span>/</span>
        <Link href={url("subject", sub?.id)}>{sub?.title}</Link>
      </div>
      <div className={s.chapterHead}>
        <span className={s.chapterNumber}>
          {String(
            c.chapters
              .filter((x) => x.subjectId === ch.subjectId)
              .findIndex((x) => x.id === ch.id) + 1,
          ).padStart(2, "0")}
        </span>
        <div>
          <h1>{ch.title}</h1>
          <p className={s.muted}>
            {c.lessons.filter((x) => x.chapterId === id).length}개 학습 절
          </p>
        </div>
      </div>
      {c.lessons
        .filter((x) => x.chapterId === id)
        .map((x, i) => (
          <Row
            key={x.id}
            number={String(i + 1).padStart(2, "0")}
            title={x.title}
            detail={x.titleEn}
            meta={
              records["progress:" + x.id]?.data.completed
                ? "학습 완료"
                : undefined
            }
            href={url("lesson", x.id)}
          />
        ))}
    </>
  );
}
