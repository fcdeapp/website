"use client";
import { useState } from "react";
import { loadContent } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import type { Figure as FigureType } from "../_lib/types";
import { Button, ErrorNotice, Sheet, Skeleton, styles as s } from "./UI";

/** A figure from the app's content: inline vector, readable as text, with a zoom view. */
const clean = (svg: string) =>
  svg.replace(/<\?xml[^>]*>/g, "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");
export function Figure({ figure }: { figure: FigureType }) {
  const { value, error, retry } = useLoad(
    () => (figure.svg ? Promise.resolve({ svg: figure.svg }) : loadContent<{ svg: string }>(figure.assetKey || "")),
    figure.assetKey || figure.id,
  );
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(false);
  if (error) return <ErrorNotice error={error} retry={retry} />;
  if (!value) return <Skeleton lines={4} />;
  const svg = clean(value.svg);
  const labels = Array.from(svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g), (m) => m[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")).filter(Boolean);
  const formula = figure.kind === "formula";
  return (
    <figure className={s.figure} style={{ margin: "22px 0" }}>
      <div className={`${s.figurePlate} ${formula ? s.formula : ""}`} role="img" aria-label={figure.caption || labels.join(" ") || "자료"}
        dangerouslySetInnerHTML={{ __html: svg }} />
      {!formula && (
        <div className={s.figureBar}>
          <figcaption className={`${s.muted} ${s.tiny}`}>{figure.caption}</figcaption>
          <div className={s.buttons}>
            <Button secondary onClick={() => setText(!text)}>{text ? "그림으로 보기" : "글로 보기"}</Button>
            <Button secondary onClick={() => setOpen(true)}>확대</Button>
          </div>
        </div>
      )}
      {text && <p className={`${s.p} ${s.muted} ${s.small}`}>{labels.join(" · ") || "그림을 확대해 자료를 확인해 주세요."}</p>}
      <Sheet title="자료 확대" open={open} onClose={() => setOpen(false)}>
        <div className={`${s.figurePlate} ${s.zoomPlate}`} dangerouslySetInnerHTML={{ __html: svg }} />
        <p className={`${s.p} ${s.muted} ${s.tiny}`} style={{ marginTop: 12 }}>옆으로 움직여 자료 전체를 확인할 수 있습니다.</p>
      </Sheet>
    </figure>
  );
}
