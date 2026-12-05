"use client";
import Link from "next/link";
import { Search, BookOpen, ChevronDown } from "lucide-react";
import { IslandGroups } from "../_components/Island";
import { useState, useDeferredValue, useMemo, useId, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { getCatalog, getConcepts } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { Heading, Row, State, url } from "../_components/UI";
import SceneViewer from "../_components/SceneViewer";
import s from "../daewanggorae.module.css";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { groupConcepts, byInitial } from "../_lib/anatomyGroups";
import x from "./Anatomy.module.css";
import { BookCover, BookShelf } from "../_components/Book";
import { anatomyCover } from "../_lib/anatomyCovers";

function AnatomyFold({ title, count, number, children, nested = false }: { title: string; count: number; number?: number; children: ReactNode; nested?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const reduce = useReducedMotion();
  return <section className={`${x.fold} ${nested ? x.nested : ""}`} data-open={open}>
    <button type="button" className={x.foldButton} aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>
      {number !== undefined && <span className={x.number}>{String(number).padStart(2, "0")}</span>}
      <span className={x.title}>{title}</span><span className={x.count}>{count}</span>
      <ChevronDown size={18} strokeWidth={1.5} className={open ? x.arrowOpen : x.arrow} aria-hidden />
    </button>
    <AnimatePresence initial={false}>{open && <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : .35, ease: [.22, .68, 0, 1] }} style={{ overflow: "hidden" }}>
      <div className={x.contents}>{children}</div>
    </motion.div>}</AnimatePresence>
  </section>;
}
export default function Anatomy() {
  const params = useSearchParams(),
    sceneId = params.get("scene") || undefined,
    conceptId = params.get("concept") || undefined;
  const r = useLoad(
    async () => ({
      catalog: await getCatalog(),
      concepts: await getConcepts(),
    }),
    "anatomy",
  );
  const [query, setQuery] = useState(""),
    [limit, setLimit] = useState(50);
  const q = useDeferredValue(query.trim().toLowerCase());
  const groups = useMemo(() => r.data ? groupConcepts(r.data.concepts) : [], [r.data]);
  if (!r.data) return <State error={r.error} retry={r.retry} />;
  const { catalog, concepts } = r.data,
    c = conceptId ? concepts[conceptId] : undefined;
  const list = Object.values(concepts).filter((x) =>
    [x.nameKo, x.nameEn, x.fmaId, ...x.synonyms]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  return (
    <>
      <Heading
        title={
          c?.nameKo ||
          c?.nameEn ||
          (sceneId
            ? catalog.scenes.find((x) => x.id === sceneId)?.title
            : "3D 해부학") ||
          "해부학 학습 장면"
        }
      />
      {sceneId || conceptId ? (
        <>
          <Link className={s.button} href={url("anatomy")}>
            전체 해부학 탐색
          </Link>
          <div className={s.anatomyGrid} style={{ marginTop: 24 }}>
            <SceneViewer
              key={sceneId || conceptId}
              sceneId={sceneId}
              conceptId={conceptId}
            />
            <IslandGroups
              groups={[
                {
                  key: "related",
                  label: "함께 살펴보기",
                  icon: BookOpen,
                  content: (
                    <>
                      <h2>함께 살펴보기</h2>
                      {c && (
                        <>
                          <p>{c.nameEn}</p>
                          <p className={s.muted}>
                            {c.fmaId} ·{" "}
                            {c.laterality === "left"
                              ? "왼쪽"
                              : c.laterality === "right"
                                ? "오른쪽"
                                : "좌우 구분 없음"}
                          </p>
                          {(["partof", "isa"] as const).map((tree) => (
                            <details key={tree}>
                              <summary>
                                {tree === "partof" ? "포함 관계" : "분류 관계"}
                              </summary>
                              {[
                                ...new Set([
                                  ...(c.parents[tree] || []),
                                  ...(c.children[tree] || []),
                                ]),
                              ].map((id) => (
                                <Row
                                  key={id}
                                  title={
                                    concepts[id]?.nameKo ||
                                    concepts[id]?.nameEn ||
                                    id
                                  }
                                  href={
                                    url("anatomy") +
                                    "?concept=" +
                                    encodeURIComponent(id)
                                  }
                                />
                              ))}
                            </details>
                          ))}
                        </>
                      )}
                      {sceneId &&
                        catalog.scenes.find((x) => x.id === sceneId)
                          ?.lessonId && (
                          <Row
                            title="연결된 교과서"
                            href={url(
                              "lesson",
                              catalog.scenes.find((x) => x.id === sceneId)!
                                .lessonId,
                            )}
                          />
                        )}
                      <p className={s.notice}>
                        구조를 선택하면 한국어·영어 명칭과 관련 교과서를 확인할
                        수 있습니다.
                      </p>
                    </>
                  ),
                },
              ]}
            />
          </div>
        </>
      ) : (
        <>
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
                      해부학 검색
                      <input
                        type="search"
                        placeholder="한국어 · 영어 · FMA ID"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setLimit(50);
                        }}
                      />
                    </label>
                  </>
                ),
              },
              {
                key: "scenes", label: "학습 장면", icon: BookOpen, badge: catalog.scenes.length,
                content: <><h2>교과서와 함께 보는 장면</h2>{catalog.scenes.map(scene => <Row key={scene.id} title={scene.title} detail={catalog.lessons.find(l => l.id === scene.lessonId)?.title} href={url("anatomy") + "?scene=" + encodeURIComponent(scene.id)} />)}</>,
              },
            ]}
          />
          {q ? (
            <>
              <p className={s.notice}>“{query}” · {list.length}개 구조</p>
              {catalog.scenes.filter(scene => scene.title.toLowerCase().includes(q)).map(scene => <Row key={scene.id} title={scene.title} detail="학습 장면" href={url("anatomy") + "?scene=" + encodeURIComponent(scene.id)} />)}
              {list.slice(0, limit).map(concept => <Row key={concept.id} title={concept.nameKo || concept.nameEn} detail={[concept.nameEn, concept.fmaId].join(" · ")} href={url("anatomy") + "?concept=" + encodeURIComponent(concept.id)} />)}
              {list.length > limit && <button onClick={() => setLimit(n => n + 50)}>구조 더 보기</button>}
              {!list.length && !catalog.scenes.some(scene => scene.title.toLowerCase().includes(q)) && <State empty="검색 결과가 없습니다." />}
            </>
          ) : (
            <BookShelf items={groups} keyOf={group => group.key}
              cover={(group, open, toggle) => <div className={x.book}>
                <BookCover title={group.title} subtitle={`${group.concepts.length}개 구조`}
                  coverImage={anatomyCover(group.key)} open={open} onClick={toggle} />
                <p className={x.bookCaption}>{group.concepts.length.toLocaleString()}개 구조</p>
              </div>}
              contents={group => <>
                <div className={x.bookHeading}><h2>{group.title}</h2><span>{group.concepts.length.toLocaleString()}개 구조</span></div>
                {group.concepts.length <= 40 ? group.concepts.map(concept => <Row key={concept.id} title={concept.nameKo || concept.nameEn} detail={[concept.nameEn, concept.fmaId].join(" · ")} href={url("anatomy") + "?concept=" + encodeURIComponent(concept.id)} />)
                  : byInitial(group.concepts).map(part => <AnatomyFold key={part.key} title={part.key} count={part.items.length} nested>
                    {part.items.map(concept => <Row key={concept.id} title={concept.nameKo || concept.nameEn} detail={[concept.nameEn, concept.fmaId].join(" · ")} href={url("anatomy") + "?concept=" + encodeURIComponent(concept.id)} />)}
                  </AnatomyFold>)}
              </>}
            />
          )}
        </>
      )}
    </>
  );
}
