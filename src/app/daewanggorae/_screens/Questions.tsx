"use client";
import Link from "next/link";
import { Search, SlidersHorizontal, PencilLine } from "lucide-react";
import { IslandGroups } from "../_components/Island";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getCatalog } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { useRecords } from "../_lib/store";
import { latestAttempts } from "../_lib/records";
import { Heading, Select, State, url } from "../_components/UI";
import CourseSwitch, { courseOf } from "../_components/CourseSwitch";
import { ExamItem, ExamPages, PaperFold, PaperSection, PaperStack } from "../_components/Book";
import type { Track } from "../_lib/types";
import s from "../daewanggorae.module.css";
export default function Questions() {
  const router = useRouter(),
    params = useSearchParams();
  const r = useLoad(getCatalog, "catalog"),
    records = useRecords(),
    attempts = useMemo(() => latestAttempts(records), [records]);
  const [domain, setDomain] = useState(""),
    [subject, setSubject] = useState(params.get("subject") || ""),
    [lesson, setLesson] = useState(params.get("lesson") || ""),
    [status, setStatus] = useState("all"),
    [query, setQuery] = useState("");
  const [chosenTrack, setTrack] = useState<Track | undefined>(
    params.get("track") === "mdeet" ? "mdeet" : undefined,
  );
  if (!r.data) return <State error={r.error} retry={r.retry} />;
  const c = r.data;
  const track =
    chosenTrack ||
    courseOf(
      c.lessons.find((x) => x.id === lesson) ||
        c.subjects.find((x) => x.id === subject),
    );
  const filtered = c.questions.filter(
    (q) =>
      courseOf(q) === track &&
      (!domain || q.domainId === domain) &&
      (!subject || q.subjectId === subject) &&
      (!lesson || q.lessonId === lesson) &&
      q.title.toLowerCase().includes(query.toLowerCase()) &&
      (status === "all" ||
        (status === "new" && !attempts[q.id]) ||
        (status === "wrong" && attempts[q.id]?.data.correct === false)),
  );
  // Each question as a line on a printed paper: "1." and the opening of the stem.
  const item = (q: (typeof filtered)[number], i: number) => (
    <ExamItem
      key={q.id}
      number={i + 1}
      title={q.title}
      detail={c.lessons.find((l) => l.id === q.lessonId)?.title}
      status={!attempts[q.id] ? undefined : attempts[q.id].data.correct ? "정답" : "오답"}
      href={url("quiz") + "?ids=" + encodeURIComponent(q.id)}
    />
  );
  const papers = c.domains
    .filter((d) => courseOf(d) === track)
    .map((d) => {
      const inDomain = filtered.filter((q) => q.domainId === d.id);
      const subjects = c.subjects
        .filter((x) => x.domainId === d.id)
        .map((x) => ({ subject: x, questions: inDomain.filter((q) => q.subjectId === x.id) }))
        .filter((x) => x.questions.length);
      return { domain: d, count: inDomain.length, subjects };
    })
    .filter((g) => g.count);
  return (
    <>
      <Heading title="문제은행" />
      <IslandGroups
        groups={[
          {
            key: "search",
            label: "검색",
            icon: Search,
            badge: query ? 1 : 0,
            content: (
              <>
                {" "}
                <label className={s.field}>
                  문항 검색
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="출제 주제나 문항 내용"
                  />
                </label>
              </>
            ),
          },
          {
            key: "filters",
            label: "범위 선택",
            icon: SlidersHorizontal,
            badge: [domain, subject, lesson, status !== "all"].filter(Boolean)
              .length,
            content: (
              <>
                {" "}
                <CourseSwitch
                  value={track}
                  onChange={(value) => {
                    setTrack(value);
                    setDomain("");
                    setSubject("");
                    setLesson("");
                  }}
                />
                <div className={s.filters}>
                  <Select
                    label="분야"
                    value={domain}
                    onChange={(x) => {
                      setDomain(x);
                      setSubject("");
                      setLesson("");
                    }}
                    options={[
                      { id: "", title: "전체 분야" },
                      ...c.domains
                        .filter((x) => courseOf(x) === track)
                        .map((x) => ({ id: x.id, title: x.title.ko })),
                    ]}
                  />
                  <Select
                    label="과목"
                    value={subject}
                    onChange={(x) => {
                      setSubject(x);
                      setLesson("");
                    }}
                    options={[
                      { id: "", title: "전체 과목" },
                      ...c.subjects.filter(
                        (x) =>
                          courseOf(x) === track &&
                          (!domain || x.domainId === domain),
                      ),
                    ]}
                  />
                  <Select
                    label="단원"
                    value={lesson}
                    onChange={setLesson}
                    options={[
                      { id: "", title: "전체 단원" },
                      ...c.lessons.filter(
                        (x) =>
                          courseOf(x) === track &&
                          (!domain || x.domainId === domain) &&
                          (!subject || x.subjectId === subject),
                      ),
                    ]}
                  />
                  <Select
                    label="풀이 상태"
                    value={status}
                    onChange={setStatus}
                    options={[
                      { id: "all", title: "전체" },
                      { id: "new", title: "미풀이" },
                      { id: "wrong", title: "오답" },
                    ]}
                  />
                </div>
              </>
            ),
          },
          {
            key: "practice",
            label: "풀어보기",
            icon: PencilLine,
            content: (
              <div className={s.actions}>
                {" "}
                <button
                  disabled={!filtered.length}
                  className={s.primary}
                  onClick={() => {
                    const ids = filtered.map((x) => x.id);
                    for (let i = ids.length - 1; i > 0; i--) {
                      const j = Math.floor(Math.random() * (i + 1));
                      [ids[i], ids[j]] = [ids[j], ids[i]];
                    }
                    router.push(
                      url("quiz") +
                        "?ids=" +
                        encodeURIComponent(ids.slice(0, 10).join(",")),
                    );
                  }}
                >
                  랜덤 10문항
                </button>
                <Link className={s.button} href={url("exam") + "?track=" + track}>
                  시험지 만들기
                </Link>
                <Link className={s.button} href={url("history")}>
                  학습 기록
                </Link>
              </div>
            ),
          },
        ]}
      />
      {(query || domain || subject || lesson || status !== "all") && (
        <div className={s.resultToolbar}>
          <button
            onClick={() => {
              setQuery("");
              setDomain("");
              setSubject("");
              setLesson("");
              setStatus("all");
            }}
          >
            조건 지우기
          </button>
        </div>
      )}
      {query ? (
        // A search shows its matches directly, still set as a test sheet.
        <ExamPages>{filtered.map(item)}</ExamPages>
      ) : (
        // One exam paper per field, lying in a stack; it unfolds into its subjects, then sheets.
        <PaperStack>
        {papers.map((g) => (
          <PaperFold
            key={`${track}:${g.domain.id}`}
            title={g.domain.title.ko}
            count={`${g.count}문항`}
            preview={g.subjects.flatMap((x) => x.questions).slice(0, 2).map((q) => q.title)}
            initial={papers.length === 1}
          >
            {g.subjects.map(({ subject: x, questions }) => (
              <PaperSection key={x.id} title={x.title} count={questions.length}
                initial={papers.length === 1 && g.subjects.length === 1}>
                <ExamPages>{questions.map(item)}</ExamPages>
              </PaperSection>
            ))}
          </PaperFold>
        ))}
        </PaperStack>
      )}
      {!filtered.length && <State empty="조건에 맞는 문항이 없습니다." />}
    </>
  );
}
