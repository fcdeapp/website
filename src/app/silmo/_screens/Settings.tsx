"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { clearContentCache } from "../_lib/content";
import { readPolicies, type Policies } from "../_lib/policies";
import { useCatalog, useThemeMode } from "../_components/Shell";
import { Button, Chips, ErrorNotice, Heading, Page, Row, Sheet, Skeleton, url, styles as s } from "../_components/UI";

export function Settings() {
  const catalog = useCatalog();
  const { mode, setMode } = useThemeMode();
  const [message, setMessage] = useState("");
  return (
    <Page>
      <Heading>설정</Heading>
      <p className={`${s.p} ${s.muted} ${s.small}`} style={{ marginTop: 28 }}>화면</p>
      <Chips items={["기기 설정", "밝게", "어둡게"]} label="화면 모드"
        value={mode === "system" ? "기기 설정" : mode === "dark" ? "어둡게" : "밝게"}
        onChange={(v) => setMode(v === "기기 설정" ? "system" : v === "밝게" ? "light" : "dark")} />
      <div style={{ marginTop: 24 }}>
        <Row title="계정과 동기화" href={url("account")} />
        <Row title="읽기 캐시 비우기" subtitle="학습 기록은 유지됩니다" onClick={() => { clearContentCache(); setMessage("읽기 캐시를 비웠어요."); }} />
        <Row title="이용약관" href={url("policy", { kind: "terms" })} />
        <Row title="개인정보 처리방침" href={url("policy", { kind: "privacy" })} />
        <Row title="자료와 출처 안내" href={url("policy", { kind: "sources" })} />
        <Row title="문의하기" subtitle="support@fcde.app" href="mailto:support@fcde.app" />
      </div>
      <p className={`${s.p} ${s.muted} ${s.tiny}`} style={{ marginTop: 30 }}>실모 웹 · 교재 데이터 {catalog.version}</p>
      <Sheet title="안내" open={!!message} onClose={() => setMessage("")}><p className={s.p}>{message}</p></Sheet>
    </Page>
  );
}

export function Policy() {
  const catalog = useCatalog();
  const kind = useSearchParams().get("kind") || "terms";
  const [data, setData] = useState<Policies>();
  const [license, setLicense] = useState<string | null>(null);
  const [error, setError] = useState<unknown>();
  useEffect(() => { void readPolicies().then((p) => setData(p.policies)).catch(setError); }, []);
  if (kind === "sources")
    return (
      <Page>
        <Heading>자료와 출처</Heading>
        <p style={{ marginTop: 24 }}>실모의 교재와 문항은 2022 개정 교육과정을 바탕으로 제작된 학습 자료입니다. 실제 시험 기출문항이나 공식 인증 자료가 아닙니다.</p>
        <p className={s.muted}>자료는 학습 중 보완될 수 있습니다. 오류를 발견하면 문항이나 단원 이름과 함께 support@fcde.app으로 알려 주세요.</p>
        <p className={`${s.muted} ${s.small}`}>{catalog.chapters.length}개 단원 · {catalog.sections.length}개 학습 절 · {catalog.questions.length}문항</p>
        {catalog.references.map((r) => (
          <div key={r.id} style={{ marginTop: 28 }}>
            <Heading small>{r.title}</Heading>
            {r.locator && <p className={`${s.p} ${s.muted} ${s.small}`}>{r.locator}</p>}
            {r.usage && <p className={`${s.muted} ${s.small}`} style={{ marginTop: 10 }}>{r.usage}</p>}
            {r.url && /^https:\/\//.test(r.url) && <a className={`${s.button} ${s.secondary}`} href={r.url} target="_blank" rel="noopener noreferrer">원문 출처</a>}
          </div>
        ))}
        <div style={{ marginTop: 28 }}>
          <Heading small>도표·수식 글꼴 이용 안내</Heading>
          {catalog.licenses.map((item) => (
            <Row key={item.name} title={item.name.includes("STIX") ? "STIX 글꼴" : "나눔명조 글꼴"} subtitle="라이선스 원문" onClick={() => setLicense(item.name)} />
          ))}
        </div>
        <Sheet title="글꼴 라이선스" open={!!license} onClose={() => setLicense(null)}>
          <p className={`${s.muted} ${s.tiny}`} style={{ whiteSpace: "pre-wrap" }}>{catalog.licenses.find((item) => item.name === license)?.text}</p>
        </Sheet>
        <p className={`${s.muted} ${s.tiny}`} style={{ marginTop: 30 }}>아이콘은 실모 브랜드 자산을 사용합니다. 교재·도표·문항의 원본 출처와 이용 조건은 각 자료 기록을 기준으로 유지합니다.</p>
      </Page>
    );
  const p = kind === "privacy" ? data?.privacy : data?.terms;
  return (
    <Page reader>
      {error ? <ErrorNotice error={error} /> : !p ? <Skeleton lines={10} /> : (
        <>
          <Heading>{p.title}</Heading>
          <p className={`${s.muted} ${s.tiny}`} style={{ margin: "10px 0 30px" }}>시행일 {p.effectiveDate}</p>
          {p.sections.map((section, i) => (
            <div key={i} style={{ marginBottom: 30 }}>
              <Heading small>{section.title}</Heading>
              <p className={s.p} style={{ whiteSpace: "pre-wrap" }}>{section.body}</p>
            </div>
          ))}
          <Button secondary href={url("settings")}>설정으로</Button>
        </>
      )}
    </Page>
  );
}
