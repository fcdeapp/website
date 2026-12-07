"use client";
import { useState } from "react";
import { loadContent } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import type { Figure as FigureType } from "../_lib/types";
import { Dialog, ErrorNotice, Skeleton, styles as s } from "./UI";

const clean = (svg: string) =>
  svg.replace(/<\?xml[^>]*>/g, "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");

/** A figure from the content: inline vector, readable as text, with an enlarged view. */
export function Figure({ figure, plain = false }: { figure: FigureType; plain?: boolean }) {
  const { value, error, retry } = useLoad(
    () => (figure.svg ? Promise.resolve({ svg: figure.svg }) : loadContent<{ svg: string }>(figure.assetKey || "")),
    figure.assetKey || figure.id,
  );
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(false);
  if (error) return <ErrorNotice error={error} retry={retry} />;
  if (!value) return <Skeleton lines={4} />;
  const svg = clean(value.svg);
  const labels = Array.from(svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g), (m) => m[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim()).filter(Boolean);
  if (figure.kind === "formula") return <div className={s.formula} role="img" aria-label={labels.join(" ") || "수식"} dangerouslySetInnerHTML={{ __html: svg }} />;
  return (
    <figure className={s.figure}>
      <div className={s.figurePlate} role="img" aria-label={figure.caption || labels.join(" ") || "자료"} dangerouslySetInnerHTML={{ __html: svg }} />
      {!plain && (
        <figcaption>
          <span>{figure.caption}</span>
          <div>
            <button type="button" aria-pressed={text} onClick={() => setText(!text)}>글로 보기</button>
            <button type="button" onClick={() => setOpen(true)}>확대</button>
          </div>
        </figcaption>
      )}
      {text && <p className={s.figureText}>{labels.join(" · ") || "글로 옮길 내용이 없는 자료입니다."}</p>}
      <Dialog wide title={figure.caption || "자료"} open={open} onClose={() => setOpen(false)}>
        <div className={s.figurePlate} style={{ minWidth: 0 }} dangerouslySetInnerHTML={{ __html: svg }} />
      </Dialog>
    </figure>
  );
}
