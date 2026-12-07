"use client";
import { useState } from "react";
import { useRecords } from "../_lib/store";
import { useCatalog } from "../_components/Shell";
import { Button, Heading, Island, Page, Row, SoftReveal, url, styles as s } from "../_components/UI";

export default function Home() {
  const catalog = useCatalog();
  const records = useRecords();
  const [open, setOpen] = useState(false);
  const [tools, setTools] = useState(false);
  const last = records["preference:lastRead"]?.data;
  const section = catalog.sections.find((x) => x.id === last?.sectionId);
  const due = Object.values(records).filter((r) => r.kind === "review" && !r.deleted && Number(r.data.due) <= Date.now());
  const goals = Object.values(records).filter((r) => r.kind === "goal" && !r.deleted && !r.data.completed);
  return (
    <Page>
      <section className={s.hero}>
        <p className={`${s.p} ${s.muted} ${s.small}`}>{section ? "읽던 곳에서 이어서" : "오늘도, 한 장씩"}</p>
        <div style={{ margin: "12px 0 8px" }}><Heading>{section?.title || "무엇부터 읽어볼까요?"}</Heading></div>
        <p className={`${s.p} ${s.muted}`} style={{ fontSize: 15 }}>
          {section ? `${section.course} · ${section.unit}` : "통합사회와 통합과학, 생각의 흐름을 따라 읽어보세요."}
        </p>
        <div style={{ marginTop: 20 }}>
          <Button href={section ? url("lesson", { id: section.id }) : url("books")}>{section ? "이어서 읽기" : "교과서 펼치기"}</Button>
        </div>
      </section>
      <div className={s.islands} style={{ marginBottom: 20 }}>
        <Island icon="textbook" caption="과목" label="과목 펼치기" selected={open} onClick={() => setOpen(!open)} />
        <Island icon="control" caption="학습 도구" selected={tools} onClick={() => setTools(!tools)} />
      </div>
      <SoftReveal open={open}>
        <div style={{ marginBottom: 16 }}>
          {catalog.courses.map((c) => <Row key={c.id} title={c.title} subtitle={`${c.sectionCount}개 학습 절`} href={url("subject", { course: c.id })} />)}
        </div>
      </SoftReveal>
      <SoftReveal open={tools}>
        <div className={s.card} style={{ display: "flex", justifyContent: "space-around", flexWrap: "wrap", gap: 16, padding: "20px 12px", marginBottom: 24 }}>
          <Island icon="save" caption="책갈피" href={url("saved")} />
          <Island icon="write" caption="나의 메모" href={url("notes")} />
          <Island icon="calendar_mono" caption="학습 계획" href={url("plan")} />
        </div>
      </SoftReveal>
      <div style={{ paddingTop: 8 }}>
        <Heading small>오늘의 학습</Heading>
        <Row title="문제로 확인하기" subtitle={`${catalog.questions.length}개의 학습 문항`} href={url("questions")} />
        <Row title="다시 짚어보기" subtitle={due.length ? `복습할 항목 ${due.length}개` : "차곡차곡 쌓이는 이해"} href={url("review")} />
        {goals.slice(0, 3).map((g) => <Row key={g.id} title={String(g.data.title)} subtitle="나의 학습 계획" href={url("plan")} />)}
      </div>
    </Page>
  );
}
