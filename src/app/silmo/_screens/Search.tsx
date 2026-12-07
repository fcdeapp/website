"use client";
import { useEffect, useState } from "react";
import { searchContent } from "../_lib/content";
import type { SearchResult } from "../_lib/types";
import { Empty, ErrorNotice, Field, PageHeading, Rich, Row, Skeleton, url, styles as s } from "../_components/UI";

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
    return (at ? "…" : "") + text.slice(at, at + 120);
  };
  return (
    <div className={s.reader}>
      <PageHeading title="검색" lead="교과서 본문과 모의고사 문항에서 찾습니다." />
      <Field label="검색어" autoFocus placeholder="예: 판 구조론, 기회비용" value={query} onChange={(v) => { setQuery(v); setError(undefined); }} />
      {busy && <Skeleton lines={3} />}
      {!!error && <ErrorNotice error={error} />}
      {results.length > 0 && <p className={s.muted} style={{ margin: "20px 0 4px" }}>{results.length}건{results.length === 120 ? " (앞의 120건)" : ""}</p>}
      {results.map((item) => (
        <Row key={item.id} title={<Rich text={item.title} />} subtitle={<>{item.type === "question" ? "문항" : "교과서"} · {item.course} · <Rich text={excerpt(item.text)} /></>}
          href={item.type === "question" ? url("quiz", { ids: item.target }) : url("lesson", { id: item.target, block: item.id })} />
      ))}
      {!busy && query.trim() && !results.length && <Empty title="결과가 없습니다." detail="더 짧은 단어로 찾아보세요." />}
    </div>
  );
}
