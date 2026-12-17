"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Layers, PanelRightClose, PanelRightOpen, Play, RotateCcw, Sliders } from "lucide-react";
import Link from "next/link";
import bench from "../_data/research_bench.json";
import v1210 from "../_data/v1210.json";
import detailJson from "../_data/detail.json";
import { irDownload } from "../_components/HeaderNav";
import Study1214a from "../_components/Study1214a";
import Study1215 from "../_components/Study1215";
import Study1216 from "../_components/Study1216";
import Study1218 from "../_components/Study1218";
import Study1219 from "../_components/Study1219";
import Study1220 from "../_components/Study1220";
import Study1217 from "../_components/Study1217";
import AiCopilotPane, { type AttachedFileItem } from "./AiCopilotPane";
import DecisionLogPanel from "./DecisionLogPanel";
import FullMove3DLab, { type LiveLabState } from "./FullMove3DLab";
import ReleaseStatus from "./ReleaseStatus";
import {
  DEFAULT_ROBOT_CONFIG,
  EDITABLE_FIELDS,
  SITES,
  runBatch24,
  type BatchResult,
  type CapturedSnapshot,
  type DecisionAuditEntry,
  type DeulsoMotorCommand,
  type RobotConfig,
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

  const [config, setConfig] = useState<RobotConfig>(DEFAULT_ROBOT_CONFIG);
  const [prePatchSnapshot, setPrePatchSnapshot] = useState<RobotConfig | null>(null);
  const [patchHistory, setPatchHistory] = useState<Array<{ at: string; title: string; patch: Partial<RobotConfig> }>>([]);
  const [activeOverride, setActiveOverride] = useState<DeulsoMotorCommand | null>(null);
  const [auditEntries, setAuditEntries] = useState<DecisionAuditEntry[]>([]);
  const [attachments, setAttachments] = useState<AttachedFileItem[]>([]);
  const [mobilePane, setMobilePane] = useState<"bench" | "ai">("bench");
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [batchSiteId, setBatchSiteId] = useState("eunma");
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);
  const [prevBatch, setPrevBatch] = useState<BatchResult | null>(null);

  const [pendingAutoPrompt, setPendingAutoPrompt] = useState<{
    id: string;
    snapshot: CapturedSnapshot;
    autoSend: boolean;
  } | null>(null);

  const labStateRef = useRef<LiveLabState | null>(null);

  const handleStateChange = useCallback((st: LiveLabState) => {
    labStateRef.current = st;
  }, []);

  const appendAudit = useCallback((entry: DecisionAuditEntry) => {
    setAuditEntries(prev => [entry, ...prev].slice(0, 120));
  }, []);

  const updateField = <K extends keyof RobotConfig>(key: K, value: RobotConfig[K]) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const applyAiPatch = (patch: Partial<RobotConfig>, title: string) => {
    setPrePatchSnapshot(config);
    if (batchResult) setPrevBatch(batchResult);
    const nextCfg = { ...config, ...patch };
    setConfig(nextCfg);
    const at = new Date().toISOString().slice(11, 19);
    setPatchHistory(prev => [{ at, title, patch }, ...prev]);
    const batchSite = SITES.find(x => x.id === batchSiteId) || SITES[2];
    if (batchResult) setBatchResult(runBatch24(batchSite, nextCfg));

    appendAudit({
      id: `patch-${Date.now()}`,
      at,
      kind: "APPLIED",
      simTimeS: labStateRef.current?.time || 0,
      routeLabel: `${labStateRef.current?.from || "eunma"} -> ${labStateRef.current?.to || "towerpalace"}`,
      title: t(`제어기 패치 적용: ${title}`, `Applied controller patch: ${title}`),
      summary: JSON.stringify(patch),
      patch,
    });
  };

  const revertPatch = (snapshot: RobotConfig) => {
    if (batchResult) setPrevBatch(batchResult);
    setConfig(snapshot);
    const batchSite = SITES.find(x => x.id === batchSiteId) || SITES[2];
    if (batchResult) setBatchResult(runBatch24(batchSite, snapshot));
    setPrePatchSnapshot(null);
  };

  const applyAiCommand = (cmd: DeulsoMotorCommand, modelId: string) => {
    setActiveOverride(cmd);
    appendAudit({
      id: `apply-cmd-${Date.now()}`,
      at: new Date().toISOString().slice(11, 19),
      kind: "APPLIED",
      simTimeS: labStateRef.current?.time || 0,
      routeLabel: `${labStateRef.current?.from || "eunma"} -> ${labStateRef.current?.to || "towerpalace"}`,
      model: modelId,
      title: t(`모터 명령 반영: ${cmd.decision}`, `Motor override applied: ${cmd.decision}`),
      summary: cmd.summary,
      command: cmd,
    });
  };

  const runFullBatch = () => {
    const batchSite = SITES.find(x => x.id === batchSiteId) || SITES[2];
    if (batchResult) setPrevBatch(batchResult);
    setBatchResult(runBatch24(batchSite, config));
  };

  const contextOptions = useMemo(
    () => [
      {
        id: "3d-live",
        label: "3d-route-sensors",
        buildText: () => {
          const st = labStateRef.current;
          if (!st || !st.reading) return "3D move scene still loading.";
          const d = st.reading.decision;
          return JSON.stringify(
            {
              route: `${st.from} -> ${st.to}`,
              timeS: Number(st.time.toFixed(2)),
              durationS: Number(st.duration.toFixed(2)),
              ladder: st.ladder,
              truckIdx: st.truckIdx,
              obstacleMode: st.obstacleMode,
              obstacleSeed: st.obstacleSeed,
              spawnedObstacles: (st.drive?.events || []).map(ev => ({
                id: ev.id,
                category: ev.category,
                zone: ev.zone,
                stationM: ev.station,
                angleDeg: ev.angleDeg,
                holdS: Number(ev.hold.toFixed(2)),
              })),
              decision: d,
              driveSummary: st.drive?.rows || [],
            },
            null,
            2
          );
        },
      },
      {
        id: "motors",
        label: "motors-actuators",
        buildText: () => {
          const st = labStateRef.current;
          return JSON.stringify(
            {
              actuators: st?.reading?.actuators || null,
              activeOverride,
              editableConfig: config,
              patchHistory,
            },
            null,
            2
          );
        },
      },
      {
        id: "v1213a",
        label: "v1.2.13-a",
        buildText: () =>
          JSON.stringify({
            version: bench.v1213a.version,
            passed: `${bench.v1213a.passed}/${bench.v1213a.runs}`,
            direction: bench.v1213a.direction,
            byCategory: bench.v1213a.byCategory,
            verification: bench.v1213a.verification,
            limits: bench.v1213a.limits,
            obstacleDatasets: bench.obstacleDatasets,
            limitations: bench.v1213a.limitations,
          }),
      },
      {
        id: "v1211",
        label: "v1.2.11",
        buildText: () =>
          JSON.stringify({
            version: bench.v1211.version,
            cargo: bench.v1211.cargo,
            auxiliaryRobot: bench.v1211.auxiliaryRobot,
            passed: `${bench.v1211.passed}/${bench.v1211.total}`,
            siteBreakdown: bench.v1211.siteBreakdown,
            minCabinReserveMm: bench.v1211.minCabinReserveMm,
            minH1CabinReserveMm: bench.v1211.minH1CabinReserveMm,
            minInterRobotMm: bench.v1211.minInterRobotMm,
            maxSlipMm: bench.v1211.maxSlipMm,
            failures: bench.v1211.rows.filter(r => !r.passed),
          }),
      },
      {
        id: "v1211-pickup",
        label: "v1.2.11-pickup",
        buildText: () =>
          JSON.stringify({
            version: bench.v1211Pickup.version,
            passed: `${bench.v1211Pickup.passed}/${bench.v1211Pickup.total}`,
            wallContactsTotal: bench.v1211Pickup.wallContactsTotal,
            entryBumpsTotal: bench.v1211Pickup.entryBumpsTotal,
            peakHoistN: bench.v1211Pickup.peakHoistN,
            minPodLoadN: bench.v1211Pickup.minPodLoadN,
            maxTiltDeg: bench.v1211Pickup.maxTiltDeg,
          }),
      },
      {
        id: "v1211-drop",
        label: "v1.2.11-drop",
        buildText: () =>
          JSON.stringify({
            version: bench.v1211Drop.version,
            passed: `${bench.v1211Drop.passed}/${bench.v1211Drop.total}`,
            wallContactsTotal: bench.v1211Drop.wallContactsTotal,
            undockBumpsTotal: bench.v1211Drop.undockBumpsTotal,
            maxTouchdownRatio: bench.v1211Drop.maxTouchdownRatio,
            maxRearGapErrMm: bench.v1211Drop.maxRearGapErrMm,
            failures: bench.v1211Drop.rows.filter(r => !r.passed),
          }),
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
            sensorSpec: v1210.sensorSpec,
          }),
      },
    ],
    [activeOverride, config, patchHistory]
  );

  return (
    <div className={s.shell} lang={lang}>
      <header className={s.topbar}>
        <div className={s.brandRow}>
          <Link href="/modular-robot" className={s.brand}>
            DEULSO <span>RESEARCH STUDIO</span>
          </Link>
          <span className={s.verTag}>v1.2.20 · LAB</span>
        </div>
        <nav className={s.navRow}>
          <Link href="/modular-robot">{t("연구 홈", "Overview")}</Link>
          <Link href="/modular-robot/detail">{t("부품·견적·센서", "BOM & Sensors")}</Link>
          <button
            type="button"
            className={s.collapseToggleBtn}
            onClick={() => setCopilotOpen(v => !v)}
          >
            {copilotOpen ? <PanelRightClose size={13} /> : <PanelRightOpen size={13} />}
            {copilotOpen ? t("AI 패널 접기", "Hide AI") : t("AI 패널 열기", "Open AI")}
          </button>
          <button type="button" className={s.langBtn} onClick={() => changeLanguage(en ? "ko" : "en")}>
            {en ? "한국어" : "EN"}
          </button>
          <details className={s.resources}>
            <summary className={s.langBtn}>{t("자료", "Resources")} <ChevronDown size={12} aria-hidden="true" /></summary>
            <a href={irDownload.href} download={irDownload.download}
              onClick={event => event.currentTarget.parentElement?.removeAttribute("open")}>
              {t(irDownload.labelKo, irDownload.labelEn)} <small>PDF</small>
            </a>
          </details>
        </nav>
      </header>

      <div className={s.mobileSwitch}>
        <button type="button" className={mobilePane === "bench" ? s.tabActive : s.tab} onClick={() => setMobilePane("bench")}>
          <Sliders size={14} /> {t("3D 랩 · 모터 · 로그", "3D Lab · Motors · Logs")}
        </button>
        <button type="button" className={mobilePane === "ai" ? s.tabActive : s.tab} onClick={() => setMobilePane("ai")}>
          <Layers size={14} /> DEULSO COPILOT
        </button>
      </div>

      <div className={copilotOpen ? s.workspace : s.workspaceCollapsed}>
        <main className={`${s.leftPane} ${mobilePane === "ai" ? s.hiddenMobile : ""}`}>
          <section className={s.card}><Study1220 en={en}/></section>
          <section className={s.card}><Study1219 en={en}/></section>
          <section className={s.card}><Study1218 en={en}/></section>
          <section className={s.card}><Study1217 en={en}/></section>
          <section className={s.card}><Study1216 en={en}/></section>
          <section className={s.card}><Study1215 en={en}/></section>
          <section className={s.card}><Study1214a en={en} compact/></section>
          <FullMove3DLab
            en={en}
            activeOverride={activeOverride}
            onClearOverride={() => setActiveOverride(null)}
            onStateChange={handleStateChange}
            onCaptureToAi={(snapshot, autoSend) => {
              setPendingAutoPrompt({ id: snapshot.id, snapshot, autoSend });
              setCopilotOpen(true);
              setMobilePane("ai");
            }}
          />

          <DecisionLogPanel
            en={en}
            entries={auditEntries}
            onClear={() => setAuditEntries([])}
          />

          <section className={s.card}>
            <div className={s.cardHead}>
              <div>
                <span className={s.eyebrow}>05 / CONTROLLER BENCH</span>
                <h2>{t("로봇 설계·제어 파라미터 & 24건 MuJoCo 기준 회귀 검증", "Robot Controller Parameters & 24-Case Bench Verification")}</h2>
                <p className={s.muted}>
                  {t(
                    "AI 패치로 제안되거나 직접 조정한 제어기 파라미터가 실제 단지 문폭·맞은편 벽·동적 장애물 게이트를 통과하는지 24건 배치로 검증합니다.",
                    "Verify controller patches across all 24 corridor, obstacle, wet-floor, and watchdog scenarios."
                  )}
                </p>
              </div>
              <div className={s.headBtns}>
                <select value={batchSiteId} onChange={e => setBatchSiteId(e.target.value)} className={s.speedSel}>
                  {SITES.map(st => <option key={st.id} value={st.id}>{en ? st.en : st.ko}</option>)}
                </select>
                <button type="button" className={s.chipBtn} onClick={() => { setConfig(DEFAULT_ROBOT_CONFIG); setPrePatchSnapshot(null); }}>
                  <RotateCcw size={13} /> {t("기본값(v1.2.10-b)", "Reset v1.2.10-b")}
                </button>
                <button type="button" className={s.primaryBtn} onClick={runFullBatch}>
                  <Play size={13} /> {t("24건 배치 실행", "Run 24-Case Suite")}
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
                    <select value={String(config[f.key])} onChange={e => updateField(f.key, e.target.value as RobotConfig[typeof f.key])}>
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
                    {t("배치 결과", "Batch")} ({batchResult.siteId}):{" "}
                    <span className={batchResult.failed === 0 ? s.passTxt : s.warnTxt}>
                      {batchResult.passed}/{batchResult.total} PASS
                    </span>
                  </strong>
                  {prevBatch && (
                    <small>{t("변경 전", "Before")}: {prevBatch.passed}/{prevBatch.total} → {t("후", "After")}: {batchResult.passed}/{batchResult.total}</small>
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
            onLoadScenario={({ siteId, cargoId }) => {
              setConfig(prev => ({ ...prev, cargoId }));
              const nextTo = siteId === "towerpalace" ? "eunma" : "towerpalace";
              labStateRef.current?.selectRoute(siteId, nextTo, "corridor");
            }}
            onAttachSummary={(name, content) => {
              setAttachments(prev => {
                if (prev.length >= 16) return prev;
                return [...prev, { id: `${name}-${Date.now()}`, name, kind: "text", content, bytes: content.length }];
              });
              setCopilotOpen(true);
              setMobilePane("ai");
            }}
          />
        </main>

        <div className={`${s.rightPane} ${!copilotOpen ? s.copilotHidden : ""} ${mobilePane === "bench" ? s.hiddenMobile : ""}`}>
          <AiCopilotPane
            en={en}
            config={config}
            contextOptions={contextOptions}
            attachments={attachments}
            onAddAttachment={item => setAttachments(prev => (prev.length >= 16 ? prev : [...prev, item]))}
            onRemoveAttachment={id => setAttachments(prev => prev.filter(a => a.id !== id))}
            onApplyPatch={applyAiPatch}
            onRevertPatch={revertPatch}
            onApplyCommand={applyAiCommand}
            onLogEntry={appendAudit}
            onRequest3DCapture={() => labStateRef.current?.captureNow() || null}
            pendingAutoPrompt={pendingAutoPrompt}
            onConsumedPendingPrompt={() => setPendingAutoPrompt(null)}
            prePatchSnapshot={prePatchSnapshot}
            onCollapse={() => setCopilotOpen(false)}
          />
        </div>

        {!copilotOpen && (
          <div className={s.rightRailCollapsed}>
            <button
              type="button"
              className={s.railExpandBtn}
              onClick={() => setCopilotOpen(true)}
              title={t("AI 코파일럿 펼치기", "Expand Co-Pilot")}
            >
              <PanelRightOpen size={16} />
              <span className={s.railLabel}>COPILOT</span>
              {auditEntries.length > 0 && <span className={s.railCount}>{auditEntries.length}</span>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
