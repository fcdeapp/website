"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Layers, Pause, Play, RotateCcw, Sliders } from "lucide-react";
import Link from "next/link";
import bench from "../_data/research_bench.json";
import v1210 from "../_data/v1210.json";
import detailJson from "../_data/detail.json";
import AiCopilotPane, { type AttachedFileItem } from "./AiCopilotPane";
import ReleaseStatus from "./ReleaseStatus";
import SimCanvas from "./SimCanvas";
import {
  DEFAULT_ROBOT_CONFIG,
  EDITABLE_FIELDS,
  SCENARIO_PRESETS,
  SITES,
  runBatch24,
  runContinuousSimulation,
  type BatchResult,
  type RobotConfig,
  type SimRunResult,
  type SimScenario,
} from "./simEngine";
import s from "./research.module.css";

export default function ResearchWorkbench() {
  const [lang, setLang] = useState<"ko" | "en">("ko");
  const en = lang === "en";
  const t = (ko: string, eng: string) => (en ? eng : ko);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("lang");
    const saved = localStorage.getItem("modular-robot.language");
    if (q === "en" || (!q && saved === "en")) setLang("en");
  }, []);

  const changeLanguage = (next: "ko" | "en") => {
    setLang(next);
    localStorage.setItem("modular-robot.language", next);
  };

  const [siteId, setSiteId] = useState("eunma");
  const [scenario, setScenario] = useState<SimScenario>(SCENARIO_PRESETS[2]); // board_human_00 default
  const [config, setConfig] = useState<RobotConfig>(DEFAULT_ROBOT_CONFIG);
  const [prevRun, setPrevRun] = useState<SimRunResult | null>(null);
  const [prevBatch, setPrevBatch] = useState<BatchResult | null>(null);
  const [prePatchSnapshot, setPrePatchSnapshot] = useState<RobotConfig | null>(null);
  const [patchHistory, setPatchHistory] = useState<Array<{ at: string; title: string; patch: Partial<RobotConfig> }>>([]);
  const [attachments, setAttachments] = useState<AttachedFileItem[]>([]);
  const [mobilePane, setMobilePane] = useState<"bench" | "ai">("bench");

  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speedMult, setSpeedMult] = useState(2);

  const site = useMemo(() => SITES.find(x => x.id === siteId) || SITES[2], [siteId]);

  const result = useMemo(() => runContinuousSimulation(site, scenario, config), [site, scenario, config]);
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);

  useEffect(() => {
    setFrameIdx(0);
  }, [siteId, scenario.id]);

  useEffect(() => {
    if (!playing || result.frames.length <= 1) return;
    const timer = window.setInterval(() => {
      setFrameIdx(prev => (prev + speedMult >= result.frames.length ? 0 : prev + speedMult));
    }, 80);
    return () => window.clearInterval(timer);
  }, [playing, speedMult, result.frames.length]);

  const updateField = <K extends keyof RobotConfig>(key: K, value: RobotConfig[K]) => {
    setPrevRun(result);
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const applyAiPatch = (patch: Partial<RobotConfig>, title: string) => {
    setPrePatchSnapshot(config);
    setPrevRun(result);
    if (batchResult) setPrevBatch(batchResult);
    const nextCfg = { ...config, ...patch };
    setConfig(nextCfg);
    setPatchHistory(prev => [{ at: new Date().toISOString().slice(11, 19), title, patch }, ...prev]);
    if (batchResult) {
      setBatchResult(runBatch24(site, nextCfg));
    }
    setPlaying(true);
    setFrameIdx(0);
  };

  const revertPatch = (snapshot: RobotConfig) => {
    setPrevRun(result);
    if (batchResult) setPrevBatch(batchResult);
    setConfig(snapshot);
    if (batchResult) {
      setBatchResult(runBatch24(site, snapshot));
    }
    setPrePatchSnapshot(null);
  };

  const resetConfig = () => {
    setPrevRun(result);
    setConfig(DEFAULT_ROBOT_CONFIG);
    setPrePatchSnapshot(null);
  };

  const runFullBatch = () => {
    if (batchResult) setPrevBatch(batchResult);
    setBatchResult(runBatch24(site, config));
  };

  const downloadSimTrace = () => {
    const header = "t,phase,mode,veto,x_m,y_m,yaw_rad,v_mps,age_ms,slip_mm,tilt_deg,doorGapMm,wallGapMm";
    const rows = result.frames.map(f =>
      [f.t, f.phase, f.mode, f.veto || "-", f.x, f.y, f.yaw, f.v, f.ageMs, f.slipMm, f.tiltDeg, f.doorGapMm, f.wallGapMm].join(",")
    );
    const blob = new Blob([[`# ${result.summaryText.replace(/\n/g, " | ")}`, header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `deulso-sim-${site.id}-${scenario.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const contextOptions = useMemo(
    () => [
      {
        id: "sim",
        label: "sim-log",
        buildText: () =>
          [
            result.summaryText,
            prevRun
              ? `[PREV_RUN_DIFF] prevPassed=${prevRun.passed} (${prevRun.state}, ${prevRun.totalS}s) -> currPassed=${result.passed} (${result.state}, ${result.totalS}s)`
              : "",
            `[SITE_GEOMETRY] doorWidthM=${site.cabin.doorWidthM}, cabinFrontM=${site.cabin.frontM}, cabinBackM=${site.cabin.backM}, halfWidthM=${site.cabin.halfWidthM}, realBackWallX=${site.backWallX}`,
          ]
            .filter(Boolean)
            .join("\n"),
      },
      {
        id: "robot",
        label: "robot-config",
        buildText: () => JSON.stringify({ config, patchHistory }, null, 2),
      },
      {
        id: "batch",
        label: "batch-24",
        buildText: () => {
          const b = batchResult || runBatch24(site, config);
          const failed = b.rows.filter(r => !r.passed);
          return JSON.stringify(
            {
              siteId: b.siteId,
              passed: `${b.passed}/${b.total}`,
              prevPassed: prevBatch ? `${prevBatch.passed}/${prevBatch.total}` : null,
              failedRows: failed,
            },
            null,
            2
          );
        },
      },
      {
        id: "v1210b",
        label: "v1.2.10-b",
        buildText: () =>
          JSON.stringify({
            version: bench.v1210b.version,
            site: bench.v1210b.site,
            cargo: bench.v1210b.cargo,
            passed: `${bench.v1210b.passed}/${bench.v1210b.total}`,
            maxPosJumpM: bench.v1210b.maxPosJumpM,
            minCabinReserveMm: bench.v1210b.minCabinReserveMm,
            minExitDoorClearMm: bench.v1210b.minExitDoorClearMm,
            failures: bench.v1210b.rows.filter(r => !r.passed),
            limitations: bench.v1210b.limitations,
          }),
      },
      {
        id: "v1210a",
        label: "v1.2.10-a",
        buildText: () =>
          JSON.stringify({
            version: bench.v1210a.version,
            site: bench.v1210a.site,
            cargo: bench.v1210a.cargo,
            passed: `${bench.v1210a.passed}/${bench.v1210a.total}`,
            metrics: bench.v1210a.metrics,
            limitations: bench.v1210a.limitations,
          }),
      },
      {
        id: "v1210",
        label: "v1.2.10",
        buildText: () =>
          JSON.stringify({
            version: v1210.version,
            full: v1210.full,
            smoke: v1210.smoke,
            logicChecks: v1210.logicChecks,
            continuousRoutesVerified: v1210.continuousRoutesVerified,
            alignment: v1210.alignment,
            dynamicFailures: v1210.dynamic.failures,
          }),
      },
      {
        id: "bom",
        label: "bom-design",
        buildText: () =>
          JSON.stringify({
            bomDate: detailJson.date,
            itemCount: detailJson.items.length,
            plans: detailJson.plans.map(p => ({ id: p.id, name: p.name, total: p.total })),
            sensorSpec: v1210.sensorSpec,
          }),
      },
    ],
    [result, prevRun, site, config, patchHistory, batchResult, prevBatch]
  );

  const curFrame = result.frames[Math.min(frameIdx, Math.max(0, result.frames.length - 1))];

  return (
    <div className={s.shell} lang={lang}>
      <header className={s.topbar}>
        <div className={s.brandRow}>
          <Link href="/modular-robot" className={s.brand}>
            DEULSO <span>RESEARCH STUDIO</span>
          </Link>
          <span className={s.verPill}>v1.2.10 · a · b</span>
        </div>
        <nav className={s.navRow}>
          <Link href="/modular-robot">{t("연구 홈", "Overview")}</Link>
          <Link href="/modular-robot/detail">{t("부품·견적·센서", "BOM & Sensors")}</Link>
          <button
            type="button"
            className={s.langBtn}
            onClick={() => changeLanguage(en ? "ko" : "en")}
          >
            {en ? "한국어" : "EN"}
          </button>
        </nav>
      </header>

      <div className={s.mobileSwitch}>
        <button type="button" className={mobilePane === "bench" ? s.tabActive : s.tab} onClick={() => setMobilePane("bench")}>
          <Sliders size={14} /> {t("시뮬레이터 · 릴리스", "Simulator & Releases")}
        </button>
        <button type="button" className={mobilePane === "ai" ? s.tabActive : s.tab} onClick={() => setMobilePane("ai")}>
          <Layers size={14} /> DEULSO COPILOT
        </button>
      </div>

      <div className={s.workspace}>
        <main className={`${s.leftPane} ${mobilePane === "ai" ? s.hiddenMobile : ""}`}>
          <section className={s.card}>
            <div className={s.cardHead}>
              <div>
                <h1>{t("들소 연속 이사 시뮬레이션 · 제어기 튜닝 작업실", "Deulso Continuous Move Simulator & Control Workbench")}</h1>
                <p className={s.muted}>
                  {t(
                    "9개 실측 기반 단지 지오메트리와 장애물·결함 시나리오로 직접 실행하고, 파라미터 수정·패치 적용·Before/After 비교 후 우측 AI Co-Pilot에게 로그를 넘겨 개선할 수 있습니다.",
                    "Run live closed-loop trials across 9 real apartment geometries and hazards, tune parameters or apply AI patches, and compare Before/After stability."
                  )}
                </p>
              </div>
              <button type="button" className={s.chipBtn} onClick={downloadSimTrace}>
                <Download size={13} /> {t("시뮬 로그 (.csv)", "Trace CSV")}
              </button>
            </div>

            <div className={s.controlsBar}>
              <label className={s.fieldSelect}>
                <span>{t("단지 (실측 복도 모델)", "Site (real landing)")}</span>
                <select value={siteId} onChange={e => setSiteId(e.target.value)}>
                  {SITES.map(st => (
                    <option key={st.id} value={st.id}>
                      {en ? st.en : st.ko} ({t("문", "Door")} {(st.cabin.doorWidthM * 1000).toFixed(0)}mm · {t("벽", "Wall")} {st.backWallX}m)
                    </option>
                  ))}
                </select>
              </label>

              <label className={s.fieldSelect}>
                <span>{t("시나리오", "Scenario")}</span>
                <select
                  value={scenario.id}
                  onChange={e => {
                    const found = SCENARIO_PRESETS.find(p => p.id === e.target.value);
                    if (found) setScenario(found);
                  }}
                >
                  {SCENARIO_PRESETS.map(p => (
                    <option key={p.id} value={p.id}>
                      {t(p.labelKo, p.labelEn)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <SimCanvas site={site} result={result} config={config} frameIdx={frameIdx} en={en} />

            <div className={s.playbackRow}>
              <button type="button" className={s.playBtn} onClick={() => setPlaying(p => !p)}>
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? t("일시정지", "Pause") : t("재생", "Play")}
              </button>
              <button type="button" className={s.chipBtn} onClick={() => setSpeedMult(m => (m === 1 ? 2 : m === 2 ? 4 : 1))}>
                {speedMult}x
              </button>
              <input
                type="range"
                className={s.scrubber}
                min={0}
                max={Math.max(0, result.frames.length - 1)}
                value={Math.min(frameIdx, Math.max(0, result.frames.length - 1))}
                onChange={e => {
                  setPlaying(false);
                  setFrameIdx(Number(e.target.value));
                }}
              />
              <span className={s.clockBadge}>
                {curFrame ? `${curFrame.t.toFixed(1)} / ${result.totalS.toFixed(1)} s` : "0.0 s"}
              </span>
            </div>

            <div className={s.resultStrip}>
              <div className={result.passed ? s.statusPass : s.statusFail}>
                <strong>{result.passed ? "PASS" : "FAIL"}</strong> · <span>{result.state}</span>
                {result.failedGates.length > 0 && <small>({result.failedGates.join(", ")})</small>}
              </div>
              <div className={s.metricChips}>
                <span>{t("총 시간", "Total")}: <strong>{result.totalS}s</strong></span>
                <span>{t("승강기 여유", "Cabin")}: <strong>{result.cabinReserveMm ?? "—"} mm</strong></span>
                <span>{t("하차 문 여유", "Exit door")}: <strong>{result.exitDoorClearMm} mm</strong></span>
                <span>{t("맞은편 벽", "Back wall")}: <strong>{result.exitWallClearMm} mm</strong></span>
                <span>{t("양보 횟수", "Yields")}: <strong>{result.yieldCount}</strong>{result.reverseYieldTriggered ? " (rev)" : ""}</span>
              </div>
            </div>

            {prevRun && (
              <div className={s.diffBanner}>
                <span>
                  {t("직전 실행 비교", "Before -> After")}:{" "}
                  <strong>{prevRun.passed ? "PASS" : prevRun.state} ({prevRun.totalS}s)</strong> →{" "}
                  <strong>{result.passed ? "PASS" : result.state} ({result.totalS}s)</strong>
                </span>
              </div>
            )}

            <div className={s.vetoRow}>
              <span className={s.vetoLabel}>{t("핵심 이벤트 타임라인", "Event timeline")}:</span>
              {result.vetoHistory.length === 0 ? (
                <small className={s.muted}>{t("베토·충돌 없이 통과", "No vetoes or contacts recorded")}</small>
              ) : (
                result.vetoHistory.map((ev, i) => {
                  const targetIdx = result.frames.findIndex(f => f.t >= ev.t);
                  return (
                    <button
                      key={i}
                      type="button"
                      className={ev.veto === "CONTACT" ? s.badgeFail : s.ctxChip}
                      onClick={() => {
                        setPlaying(false);
                        if (targetIdx >= 0) setFrameIdx(targetIdx);
                      }}
                    >
                      {ev.t}s · {ev.veto}
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className={s.card}>
            <div className={s.cardHead}>
              <div>
                <h2>{t("로봇 설계·제어 파라미터 직접 수정 & 24건 회귀 테스트", "Robot Design & Controller Parameters + 24-Case Regression")}</h2>
                <p className={s.muted}>
                  {t(
                    "아래 값을 직접 바꾸거나 AI 패치를 적용해 24건 안정성 배치를 즉시 재검증합니다.",
                    "Adjust parameters directly or apply an AI patch to re-run the full 24-case stability suite in browser."
                  )}
                </p>
              </div>
              <div className={s.headBtns}>
                <button type="button" className={s.chipBtn} onClick={resetConfig}>
                  <RotateCcw size={13} /> {t("기본값(v1.2.10-b)", "Reset v1.2.10-b")}
                </button>
                <button type="button" className={s.primaryBtn} onClick={runFullBatch}>
                  <Play size={13} /> {t("24건 전체 실행", "Run 24-Case Suite")}
                </button>
              </div>
            </div>

            <div className={s.paramGrid}>
              {EDITABLE_FIELDS.map(f => (
                <label key={f.key} className={s.paramItem}>
                  <span>{t(f.ko, f.en)} {f.unit && <small>({f.unit})</small>}</span>
                  {f.type === "boolean" ? (
                    <input
                      type="checkbox"
                      checked={Boolean(config[f.key])}
                      onChange={e => updateField(f.key, e.target.checked as RobotConfig[typeof f.key])}
                    />
                  ) : f.type === "enum" ? (
                    <select
                      value={String(config[f.key])}
                      onChange={e => updateField(f.key, e.target.value as RobotConfig[typeof f.key])}
                    >
                      {f.options?.map(op => <option key={op} value={op}>{op}</option>)}
                    </select>
                  ) : (
                    <input
                      type="number"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={Number(config[f.key])}
                      onChange={e => {
                        const num = Number(e.target.value);
                        if (Number.isFinite(num)) updateField(f.key, num as RobotConfig[typeof f.key]);
                      }}
                    />
                  )}
                </label>
              ))}
            </div>

            {batchResult && (
              <div className={s.batchBox}>
                <div className={s.batchHead}>
                  <strong>
                    {t("배치 검증 결과", "Batch Result")} ({siteId}):{" "}
                    <span className={batchResult.failed === 0 ? s.passTxt : s.warnTxt}>
                      {batchResult.passed}/{batchResult.total} PASS
                    </span>
                  </strong>
                  {prevBatch && (
                    <small>
                      {t("변경 전", "Before")}: {prevBatch.passed}/{prevBatch.total} → {t("변경 후", "After")}: {batchResult.passed}/{batchResult.total}
                    </small>
                  )}
                </div>
                <div className={s.batchGrid}>
                  {batchResult.rows.map(r => (
                    <div key={r.trial} className={r.passed ? s.batchCellOk : s.batchCellFail} title={`${r.trial}: ${r.state} (${r.failedGates.join(",") || "ok"})`}>
                      <span>{r.trial.replace("_0", "#")}</span>
                      <strong>{r.passed ? "OK" : r.state}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <ReleaseStatus
            en={en}
            onLoadScenario={({ siteId: nextSite, cargoId, scenarioId }) => {
              setSiteId(nextSite);
              setConfig(prev => ({ ...prev, cargoId }));
              const found = SCENARIO_PRESETS.find(p => p.id === scenarioId);
              if (found) setScenario(found);
              setPlaying(true);
              setFrameIdx(0);
            }}
            onAttachSummary={(name, content) => {
              setAttachments(prev => {
                if (prev.length >= 12) return prev;
                return [...prev, { id: `${name}-${Date.now()}`, name, kind: "text", content, bytes: content.length }];
              });
              setMobilePane("ai");
            }}
          />
        </main>

        <div className={`${s.rightPane} ${mobilePane === "bench" ? s.hiddenMobile : ""}`}>
          <AiCopilotPane
            en={en}
            config={config}
            contextOptions={contextOptions}
            attachments={attachments}
            onAddAttachment={item => setAttachments(prev => (prev.length >= 12 ? prev : [...prev, item]))}
            onRemoveAttachment={id => setAttachments(prev => prev.filter(a => a.id !== id))}
            onApplyPatch={applyAiPatch}
            onRevertPatch={revertPatch}
            prePatchSnapshot={prePatchSnapshot}
          />
        </div>
      </div>
    </div>
  );
}
