"use client";
import { useState } from "react";
import Image from "next/image";
import { readText } from "../_lib/content";
import { useLoad } from "../_lib/hooks";
import { State } from "./UI";
import Link from "next/link";
import type {
  QuestionMediaCollection,
  QuestionMedia as Media,
} from "../_lib/schemas/question-media";
import { mediaAtStage } from "../_lib/questionMedia";
import { Table } from "./Blocks";
import Diagram from "./Diagram";
import SceneViewer from "./SceneViewer";
import { url } from "./UI";
import s from "../daewanggorae.module.css";
function AssetDiagram({ src, title }: { src: string; title?: string }) {
  // Content-addressed assets use .medical; declare the image MIME explicitly
  // after checking the manifest hash instead of relying on the static host.
  const result = useLoad(async () => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(await readText(src)), "question-diagram:" + src);
  const [zoom, setZoom] = useState(false);
  return result.data ? <>
    <div className={s.diagramScroll}>
      <Image unoptimized src={result.data} alt={title || "문항 자료"}
        width={900} height={600} style={{ width: zoom ? "160%" : "100%", maxWidth: "none", height: "auto" }} />
    </div>
    <button onClick={() => setZoom(!zoom)}>{zoom ? "크기 맞춤" : "확대"}</button>
  </> : <State error={result.error} retry={result.retry} />;
}
export default function QuestionMedia({
  media,
  stage,
}: {
  media?: QuestionMediaCollection;
  stage: Media["stage"];
}) {
  const [open, setOpen] = useState("");
  return (
    <>
      {mediaAtStage(media, stage).map((item) => (
        <figure key={item.id} className={s.figure}>
          {item.type === "table" && (
            <Table
              data={{
                title: item.title,
                columns: item.columns.map(
                  (c) => c.label + (c.unit ? " (" + c.unit + ")" : ""),
                ),
                rows: item.rows.map((r) => r.cells),
              }}
            />
          )}
          {item.type === "diagram" && (item.src ? <AssetDiagram src={item.src} title={item.title} /> : <Diagram id={item.diagramRef} />)}
          {item.type === "anatomy3d" && (
            <>
              <h3>{item.title}</h3>
              <button onClick={() => setOpen(open === item.id ? "" : item.id)}>
                {open === item.id ? "3D 닫기" : "3D로 살펴보기"}
              </button>
              {open === item.id && <SceneViewer sceneId={item.sceneRef} />}
            </>
          )}
          {item.caption && <figcaption>{item.caption}</figcaption>}
          {item.sourceRefs?.map((id, i) => (
            <Link
              key={id}
              className={s.button}
              href={url("sources") + "?id=" + encodeURIComponent(id)}
            >
              자료 출처 {i + 1}
            </Link>
          ))}
        </figure>
      ))}
    </>
  );
}
