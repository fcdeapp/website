"use client";

import {useEffect, useId, useRef, useState} from "react";
import Image from "next/image";
import {Minus, Plus, RotateCcw} from "lucide-react";
import styles from "./assemblyViewport.module.css";

type Background = "white" | "gray" | "dark";

type Viewer = {
  load: (id: string, signal: AbortSignal) => Promise<void>;
  setActive: (active: boolean) => void;
  setBackground: (background: Background) => void;
  zoomBy: (ratio: number) => void;
  reset: () => void;
  dispose: () => void;
};

const viewerModule = "/modular-robot/assembly-viewer.js?v=carry1";
const zoomStep = 1.23;

export default function AssemblyViewport({
  id, en, background, active = true,
}: {
  id: string;
  en: boolean;
  background: Background;
  active?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const keyboardHelp = useId();
  const [enabled, setEnabled] = useState(active);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [stage, setStage] = useState<{id: string; status: "ready" | "error"}>();
  const isReady = stage?.id === id && stage.status === "ready";
  const failed = unavailable || (stage?.id === id && stage.status === "error");
  const t = (ko: string, english: string) => en ? english : ko;

  useEffect(() => {
    if (active) setEnabled(true);
  }, [active]);

  useEffect(() => {
    const element = host.current;
    if (!enabled || !element) return;
    let disposed = false;
    let controls: Viewer | undefined;
    import(/* webpackIgnore: true */ viewerModule)
      .then(module => {
        if (disposed) return;
        controls = module.createAssemblyViewer(element);
        setViewer(controls ?? null);
      })
      .catch(() => {
        if (!disposed) setUnavailable(true);
      });
    return () => {
      disposed = true;
      controls?.dispose();
    };
  }, [enabled]);

  useEffect(() => {
    viewer?.setActive(active);
  }, [viewer, active]);

  useEffect(() => {
    viewer?.setBackground(background);
  }, [viewer, background]);

  useEffect(() => {
    if (!active || !viewer) return;
    const request = new AbortController();
    viewer.load(id, request.signal)
      .then(() => {
        if (!request.signal.aborted) setStage({id, status: "ready"});
      })
      .catch(() => {
        if (!request.signal.aborted) setStage({id, status: "error"});
      });
    return () => request.abort();
  }, [active, id, viewer]);

  return (
    <div
      className={styles.viewport}
      data-background={background}
      data-ready={isReady}
      data-active={active}
      aria-busy={active && !isReady && !failed}
      aria-hidden={!active}
      inert={!active}
    >
      <Image
        className={styles.poster}
        unoptimized
        src={id.startsWith("T-") ? `/modular-robot/journey/assembly-r2/${id.slice(2)}.webp` : id.startsWith("R1-") ? `/modular-robot/journey/hardware1226/${id.slice(3)}.webp` : `/modular-robot/assembly-guide/${id}.webp`}
        height={780}
        width={1200}
        alt={failed ? t("3D 모델의 조립도", "Assembly diagram for this 3D model") : ""}
      />
      <div
        ref={host}
        className={styles.host}
        role="group"
        aria-label={t("회전 가능한 3D 조립도", "Rotatable 3D assembly")}
        tabIndex={isReady && active ? 0 : -1}
        aria-describedby={keyboardHelp}
      />
      <span id={keyboardHelp} className={styles.srOnly}>
        {t(
          "드래그 또는 방향키로 회전. 더하기와 빼기로 확대·축소. Home 키로 처음 시점.",
          "Drag or use arrow keys to rotate. Use plus and minus to zoom, and Home to reset.",
        )}
      </span>
      {active && !isReady && (
        <span className={styles.status} role="status">
          {failed ? t("3D를 열 수 없어 조립도를 표시합니다.", "Showing the diagram. 3D could not load.") : t("3D 불러오는 중", "Loading 3D")}
        </span>
      )}
      {isReady && (
        <div className={styles.controls} role="group" aria-label={t("3D 시점 조작", "3D view controls")}>
          <button type="button" title={t("축소", "Zoom out")} aria-label={t("축소", "Zoom out")} onClick={() => viewer?.zoomBy(1 / zoomStep)}><Minus size={16} aria-hidden="true" /></button>
          <button type="button" title={t("확대", "Zoom in")} aria-label={t("확대", "Zoom in")} onClick={() => viewer?.zoomBy(zoomStep)}><Plus size={16} aria-hidden="true" /></button>
          <button type="button" title={t("시점 초기화", "Reset view")} aria-label={t("시점 초기화", "Reset view")} onClick={() => viewer?.reset()}><RotateCcw size={15} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
