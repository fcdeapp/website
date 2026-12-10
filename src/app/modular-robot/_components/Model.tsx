"use client";
import { createElement, useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw, Play, Pause, MoveUpRight } from "lucide-react";
import { localize } from "../_data/localize";
import s from "../robot.module.css";
const angles = [0, 15, 30, 45, 60, 65];
export default function Model({ lang }: { lang: "ko" | "en" }) {
  const [active, setActive] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState(5);
  const [module, setModule] = useState("all");
  const [zoom, setZoom] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!active) return;
    let script = document.querySelector<HTMLScriptElement>(
      "script[data-robot-viewer]",
    );
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.src = "/modular-robot/viewer.js";
      script.dataset.robotViewer = "true";
      script.onerror = () => setFailed(true);
      document.body.appendChild(script);
    }
    const el = host.current;
    const ok = () => setReady(true),
      bad = () => setFailed(true);
    el?.addEventListener("viewer-ready", ok);
    el?.addEventListener("viewer-error", bad);
    return () => {
      el?.removeEventListener("viewer-ready", ok);
      el?.removeEventListener("viewer-error", bad);
    };
  }, [active]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setPose((v) => (v + 1) % 6), 2200);
    return () => clearInterval(id);
  }, [playing]);
  return localize(
    <div className={s.modelStage}>
      <div className={s.stageTop}>
        <span>기록된 움직임</span>
        <span>침대 · 85 kg</span>
      </div>
      <div ref={host} className={s.canvasHost}>
        {active &&
          createElement("robot-viewer", {
            "data-pose": String(pose),
            "data-module": module,
            "data-zoom": String(zoom),
            class: s.canvas,
            lang,
          })}
        {!ready && (
          <div className={s.poster}>
            <img
              src="/modular-robot/assembly-1200.webp"
              alt="실제 모델로 렌더링한 네 모듈 협력 인양 장면"
            />
            {!active ? (
              <button className={s.activate} onClick={() => setActive(true)}>
                3D 살펴보기 <MoveUpRight size={16} />
              </button>
            ) : (
              <span>
                {failed
                  ? "3D를 표시할 수 없어 정지 화면으로 보여드립니다."
                  : "모델 불러오는 중"}
              </span>
            )}
          </div>
        )}
      </div>
      <div className={s.stageTag}>
        <span className={s.liveDot} />
        {lang === "ko" ? "MuJoCo 기록 자세" : "MuJoCo recorded pose"} ·{" "}
        {angles[pose]}°
      </div>
      <div className={s.modelControls} aria-label="3D 모델 조작">
        <button
          disabled={!ready}
          aria-label={playing ? "자세 재생 정지" : "기록된 자세 순서대로 재생"}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <input
          disabled={!ready}
          aria-label="기록된 자세 선택"
          type="range"
          min="0"
          max="5"
          step="1"
          value={pose}
          onChange={(e) => {
            setPlaying(false);
            setPose(Number(e.target.value));
          }}
        />
        <output>{angles[pose]}°</output>
        <button
          aria-label="축소"
          disabled={!ready || zoom <= -2}
          onClick={() => setZoom((z) => z - 1)}
        >
          <Minus size={16} />
        </button>
        <button
          aria-label="확대"
          disabled={!ready || zoom >= 2}
          onClick={() => setZoom((z) => z + 1)}
        >
          <Plus size={16} />
        </button>
        <button
          aria-label="모듈 강조와 자세 초기화"
          onClick={() => {
            setPose(5);
            setZoom(0);
            setModule("all");
            setPlaying(false);
          }}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <div className={s.moduleControls}>
        <span>구조 살펴보기</span>
        {[
          ["all", "전체"],
          ["m1", "01"],
          ["m2", "02"],
          ["m3", "03"],
          ["m4", "04"],
        ].map(([id, label]) => (
          <button
            key={id}
            disabled={!ready}
            aria-label={id === "all" ? "전체 구조" : `모듈 ${label} 강조`}
            aria-pressed={module === id}
            onClick={() => setModule(id)}
          >
            {label}
          </button>
        ))}
        <MoveUpRight size={14} />
      </div>
      <p className={s.modelNote}>
        드래그로 회전 · 기록된 여섯 자세 사이를 부드럽게 전환합니다. 실시간
        동역학 계산이 아닙니다.
      </p>
    </div>,
    lang,
  );
}
