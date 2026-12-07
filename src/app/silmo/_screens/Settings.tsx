"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { clearContentCache } from "../_lib/content";
import { readPolicies, type Policies } from "../_lib/policies";
import { useCatalog, useThemeMode } from "../_components/Shell";
import { Button, Dialog, ErrorNotice, PageHeading, Row, Segmented, Skeleton, url, styles as s } from "../_components/UI";

export function Settings() {
  const catalog = useCatalog();
  const { mode, setMode } = useThemeMode();
  const [message, setMessage] = useState("");
  return (
    <div className={s.reader}>
      <PageHeading title="설정" />
      <section className={s.section} style={{ marginTop: 0 }}>
        <h2>화면</h2>
        <Segmented label="화면 모드" value={mode} onChange={setMode}
          items={[{ value: "system", label: "기기 설정" }, { value: "light", label: "밝게" }, { value: "dark", label: "어둡게" }]} />
      </section>
      <section className={s.section}>
        <h2>계정과 자료</h2>
        <Row title="계정과 동기화" href={url("account")} />
        <Row title="저장된 자료 다시 받기" subtitle="학습 기록은 지워지지 않습니다." onClick={() => { clearContentCache(); setMessage("저장된 자료를 비웠습니다. 다음에 열 때 새로 받습니다."); }} />
        <Row title="이용약관" href={url("policy", { kind: "terms" })} />
        <Row title="개인정보 처리방침" href={url("policy", { kind: "privacy" })} />
        <Row title="자료 출처" href={url("policy", { kind: "sources" })} />
        <Row title="문의" subtitle="support@fcde.app" href="mailto:support@fcde.app" />
      </section>
      <p className={s.sources}>실모 웹 · 자료 {catalog.version}</p>
      <Dialog title="완료" open={!!message} onClose={() => setMessage("")}><p>{message}</p></Dialog>
    </div>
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
      <div className={s.legal}>
        <PageHeading title="자료 출처" lead={`${catalog.chapters.length}개 단원 · ${catalog.sections.length}개 절 · ${catalog.questions.length}문항`} />
        <p className={s.muted} style={{ fontSize: 14, lineHeight: 1.85 }}>
          실모의 교과서 내용과 문항은 2022 개정 교육과정을 바탕으로 만든 학습 자료입니다. 오류를 발견하면 단원이나 문항 번호와 함께 support@fcde.app으로 알려 주세요.
        </p>
        {catalog.references.map((r) => (
          <section key={r.id}>
            <h2>{r.title}</h2>
            <p>{[r.locator, r.usage].filter(Boolean).join("\n")}</p>
            {r.url && /^https:\/\//.test(r.url) && <a className={s.button} href={r.url} target="_blank" rel="noopener noreferrer">원문 보기</a>}
          </section>
        ))}
        <section>
          <h2>글꼴</h2>
          {catalog.licenses.map((item) => (
            <Row key={item.name} title={item.name.includes("STIX") ? "STIX 글꼴" : "나눔명조 글꼴"} subtitle="라이선스 원문" onClick={() => setLicense(item.name)} />
          ))}
        </section>
        <Dialog wide title="글꼴 라이선스" open={!!license} onClose={() => setLicense(null)}>
          <p className={s.muted} style={{ whiteSpace: "pre-wrap" }}>{catalog.licenses.find((item) => item.name === license)?.text}</p>
        </Dialog>
      </div>
    );
  const p = kind === "privacy" ? data?.privacy : data?.terms;
  return (
    <div className={s.legal}>
      {error ? <ErrorNotice error={error} /> : !p ? <Skeleton lines={10} /> : (
        <>
          <PageHeading title={p.title} lead={`시행일 ${p.effectiveDate}`} />
          {p.sections.map((section, i) => (
            <section key={i}><h2>{section.title}</h2><p>{section.body}</p></section>
          ))}
          <Button href={url("settings")}>설정으로</Button>
        </>
      )}
    </div>
  );
}
