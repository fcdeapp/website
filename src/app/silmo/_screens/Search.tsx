"use client";
import { useEffect, useState } from "react";
import { searchContent } from "../_lib/content";
import type { SearchResult } from "../_lib/types";
import { Empty, ErrorNotice, Field, Page, Row, Skeleton, url, styles as s } from "../_components/UI";

export default function Search() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    const controller = new AbortController();
    if (!query.trim()) { setResults([]); setBusy(false); return () => controller.abort(); }
    setBusy(true);
    const timeout = setTimeout(() => {
      searchContent(query, controller.signal)
        .then((v) => { if (!controller.signal.aborted) setResults(v); })
        .catch((e) => { if (!controller.signal.aborted) setError(e); })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }, 220);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [query]);
  const excerpt = (text: string) => {
    const at = Math.max(0, text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase().trim().split(/\s+/)[0] || "") - 35);
    return text.slice(at, at + 120);
  };
  return (
    <Page>
      <Field label="교과서와 문제 검색" autoFocus placeholder="궁금한 개념을 입력해 보세요" value={query} onChange={(v) => { setQuery(v); setError(undefined); }} />
      {busy && <Skeleton lines={3} />}
      {!!error && <ErrorNotice error={error} />}
      {results.length > 0 && <p className={`${s.p} ${s.muted} ${s.tiny}`} style={{ marginBottom: 12 }}>{results.length}개 결과{results.length === 120 ? " · 상위 120개" : ""}</p>}
      {results.map((item) => (
        <Row key={item.id} title={item.title} subtitle={`${item.course} · ${excerpt(item.text)}`}
          href={item.type === "question" ? url("quiz", { ids: item.target }) : url("lesson", { id: item.target, block: item.id })} />
      ))}
      {!busy && !results.length && (
        <Empty title={query ? "검색 결과가 없습니다." : "어떤 개념이 궁금한가요?"}
          detail={query ? "짧은 단어나 다른 표현으로 찾아보세요." : "교과서 본문과 문제를 함께 찾아드려요."} />
      )}
    </Page>
  );
}
