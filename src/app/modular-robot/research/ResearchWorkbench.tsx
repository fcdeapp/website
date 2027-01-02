"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, Database, Layers, Logs, PanelRightClose, PanelRightOpen, Play, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import bench from "../_data/research_bench.json";
import v1210 from "../_data/v1210.json";
import detailJson from "../_data/detail.json";
import IRLink from "../_components/IRPreview";
import VideoLink from "../_components/VideoPreview";
import Study1214a from "../_components/Study1214a";
import Study1215 from "../_components/Study1215";
import Study1216 from "../_components/Study1216";
import Study1218 from "../_components/Study1218";
import Study1219 from "../_components/Study1219";
import HistoricalReview from "../_components/HistoricalReview";
import Study1220 from "../_components/Study1220";
import Study1217 from "../_components/Study1217";
import AiCopilotPane, { type AttachedFileItem } from "./AiCopilotPane";
import DecisionLogPanel from "./DecisionLogPanel";
import FullMove3DLab, { type LiveLabState } from "./FullMove3DLab";
import Study1225 from "../_components/Study1225";
import FollowUp from "../_components/FollowUp";
import Study1232C from "../_components/Study1232C";
import Study1232,{HardwareLink} from "../_components/Study1232";
import {TrialArchive1230} from "../_components/SimulationTrials";
import Study1224 from "../_components/Study1224";
import Study1223 from "../_components/Study1223";
import MaterialFrictionReview from "./MaterialFrictionReview";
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
import site from "../robot.module.css";

const ISLANDS = [
  { id: "research-records", ko: "시험 기록", en: "Test records", icon: BookOpen },
  { id: "research-replay", ko: "3D 재생", en: "3D replay", icon: Play },
  { id: "research-log", ko: "판단 로그", en: "Decision log", icon: Logs },
  { id: "research-controller", ko: "제어기 시험", en: "Controller test", icon: SlidersHorizontal },
  { id: "research-data", ko: "버전별 자료", en: "Release data", icon: Database },
  { id: "research-materials", ko: "재질과 마찰", en: "Materials & friction", icon: Layers },
] as const;
type IslandId = (typeof ISLANDS)[number]["id"];

function closeResources(link: HTMLAnchorElement) {
  const resources = link.closest("details");
  resources?.removeAttribute("open");
  resources?.querySelector("summary")?.focus({ preventScroll: true });
}

const RECORD_ANCHORS = new Set(["v1224", "v1223", "v1225", "v1232", "v1232-c", "v1232-d", "v1233", "v1231", "v1230", "v1220", "v1219", "free-1218", "cabin-1217", "crossing-1216", "fastening-1215", "mission-1214a"]);

export default function ResearchWorkbench() {
  const [lang, setLang] = useState<"ko" | "en">("ko");
  const en = lang === "en";
  const t = (ko: string, eng: string) => (en ? eng : ko);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("lang");
    const saved = localStorage.getItem("modular-robot.language");
    if (q === "en" || (!q && saved === "en")) setLang("en");
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLanguage = (next: "ko" | "en") => {
    setLang(next);
    localStorage.setItem("modular-robot.language", next);
    const url = new URL(location.href);
    url.searchParams.set("lang", next);
    history.replaceState(history.state, "", url);
  };

  const [config, setConfig] = useState<RobotConfig>(DEFAULT_ROBOT_CONFIG);
  const [prePatchSnapshot, setPrePatchSnapshot] = useState<RobotConfig | null>(null);
  const [patchHistory, setPatchHistory] = useState<Array<{ at: string; title: string; patch: Partial<RobotConfig> }>>([]);
  const [activeOverride, setActiveOverride] = useState<DeulsoMotorCommand | null>(null);
  const [auditEntries, setAuditEntries] = useState<DecisionAuditEntry[]>([]);
  const [attachments, setAttachments] = useState<AttachedFileItem[]>([]);
  const [activeIsland, setActiveIsland] = useState<IslandId | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerVisited, setDrawerVisited] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const openDrawer = useCallback(() => {
    setDrawerVisited(true);
    setDrawerOpen(true);
  }, []);
  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    drawerTriggerRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!drawerOpen) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) closeDrawer();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [drawerOpen, closeDrawer]);

  const [visitedIslands, setVisitedIslands] = useState<ReadonlySet<IslandId>>(() => new Set());
  const openIsland = useCallback((id: IslandId) => {
    setVisitedIslands(previous => {
      if (previous.has(id)) return previous;
      return new Set([...previous, id]);
    });
    setActiveIsland(id);
  }, []);
  const closeIsland = (id: IslandId) => {
    setActiveIsland(null);
    document.getElementById(`${id}-trigger`)?.focus({ preventScroll: true });
  };
  useEffect(() => {
    let timer: number | undefined;
    const reveal = () => {
      if (timer !== undefined) clearTimeout(timer);
      const anchor = location.hash.slice(1);
      if (anchor === "research-copilot") { openDrawer(); return; }
      const id = RECORD_ANCHORS.has(anchor) ? "research-records" : anchor === "research-sensors" ? "research-replay" : ISLANDS.find(x => x.id === anchor)?.id;
      if (!id) return;
      openIsland(id);
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      timer = window.setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }, reduce ? 30 : 350);
    };
    window.addEventListener("hashchange", reveal);
    reveal();
    return () => {
      window.removeEventListener("hashchange", reveal);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [openIsland, openDrawer]);
  const [batchSiteId, setBatchSiteId] = useState("eunma");
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);
  const [prevBatch, setPrevBatch] = useState<BatchResult | null>(null);

  const [pendingAutoPrompt, setPendingAutoPrompt] = useState<{
    id: string;
    snapshot: CapturedSnapshot;
    autoSend: boolean;
  } | null>(null);

  const labStateRef = useRef<LiveLabState | null>(null);
  const pendingScenario = useRef<{ from: string; to: string; action: string } | null>(null);

  const handleStateChange = useCallback((st: LiveLabState) => {
    labStateRef.current = st;
    const request = pendingScenario.current;
    if (request) {
      pendingScenario.current = null;
      st.selectRoute(request.from, request.to, request.action);
    }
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
        label: en ? "Route & sensors" : "경로·센서",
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
        label: en ? "Motors" : "모터 상태",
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
    [activeOverride, config, patchHistory, en]
  );

  const renderIsland = (id: IslandId, content: ReactNode, mountForCapture = false) => {
    const item = ISLANDS.find(x => x.id === id)!;
    const label = t(item.ko, item.en);
    const active = activeIsland === id;
    return (
      <div
        id={id}
        role="region"
        aria-labelledby={`${id}-trigger`}
        aria-hidden={!active}
        inert={!active}
        data-open={active}
        className={s.islandDisclosure}
        onKeyDown={event => {
          if (event.key === "Escape") { event.stopPropagation(); closeIsland(id); }
        }}
      >
        <div className={s.islandClip}>
          <div className={s.islandContent}>
            <button type="button" className={s.islandClose} aria-label={t(`${label} 닫기`, `Close ${label}`)} onClick={() => closeIsland(id)}>
              <X size={17} strokeWidth={1.6} aria-hidden="true" />
            </button>
            {(visitedIslands.has(id) || mountForCapture) && content}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={s.shell} data-drawer-open={drawerOpen} lang={lang}>
      <header className={s.topbar}>
        <div className={s.brandRow}>
          <Link href="/modular-robot" className={`${s.brand} ${site.wordmark}`} aria-label="들소 · DEULSO ROBOTICS">
            <Image src="/modular-robot/deulso-logo.svg" width={48} height={30} alt="" unoptimized />
            <span className={site.brandName}>DEULSO<span>ROBOTICS</span></span>
          </Link>
          <a className={s.verTag} href="#v1233">v1.2.33</a>
        </div>
        <nav className={s.navRow} aria-label={t("연구 페이지 메뉴", "Research navigation")}>
          <Link href="/modular-robot">{t("들소 홈", "Deulso home")}</Link>
          <a href={"/modular-robot/lab"+(en?"?lang=en":"")}>{t("들소 연구실", "Deulso Lab")}</a>
          <Link href="/modular-robot/detail">{t("부품과 센서", "Parts and sensors")}</Link>
          <button
            ref={drawerTriggerRef}
            type="button"
            className={s.drawerToggle}
            aria-expanded={drawerOpen}
            aria-controls="research-copilot"
            aria-label={drawerOpen ? t("AI 작업창 닫기", "Close AI workbench") : t("AI 작업창 열기", "Open AI workbench")}
            onClick={() => {
              if (drawerOpen) closeDrawer();
              else {
                openDrawer();
                requestAnimationFrame(() => drawerRef.current?.focus({ preventScroll: true }));
              }
            }}
          >
            {drawerOpen ? <PanelRightClose size={15} aria-hidden="true" /> : <PanelRightOpen size={15} aria-hidden="true" />}
            <span>{t("AI 작업창", "AI workbench")}</span>
          </button>
          <button type="button" className={s.langBtn} onClick={() => changeLanguage(en ? "ko" : "en")}>
            {en ? "한국어" : "EN"}
          </button>
          <details className={s.resources}>
            <summary className={s.langBtn}>{t("자료", "Resources")} <ChevronDown size={12} aria-hidden="true" /></summary>
            <div className={s.resourceMenu}>
              <IRLink lang={lang} onOpen={closeResources}>
                {t("IR 자료", "IR deck")} <small>PDF</small>
              </IRLink>
              <VideoLink lang={lang} onOpen={closeResources}>
                {t("소개 영상", "Intro video")} <small>MP4</small>
              </VideoLink>
            </div>
          </details>
        </nav>
      </header>

      <main className={s.overview}>
        <section className={s.fieldnote} aria-labelledby="research-title">
          <div className={s.fieldnoteText}>
            <h1 id="research-title">{t("들소 연구 기록", "Deulso research notes")}</h1>
            <p>{t(
              "v1.2.32-a에서는 72방향 중 50방향에서 짐을 내려놓고 22방향에서 계단 앞에 멈췄습니다. B·C·D는 결속과 조향 고장, 전원을 각각 검토했습니다. v1.2.33-a에서는 사전 조건을 충족한 62건을 검산해 61건을 인계했습니다.",
              "In v1.2.32-a the carrier delivered on 50 of 72 routes and stopped before steps on 22. B, C and D examined restraints, steering faults and power. In v1.2.33-a, 61 of 62 screened runs reached handover."
            )}</p>
            <p className={s.scopeNote}>{t(
              "이 페이지의 수치는 모형 시험에서 얻었습니다. 실제 현장에서의 통과 여부나 안전성을 확인한 결과는 아닙니다.",
              "The figures on this page come from model tests. They do not establish clearance or safety on site."
            )}</p>
          </div>
        </section>
        <div className={`${site.site} ${s.islandDock}`}>
          <div className={site.roundTriggers} role="group" aria-label={t("연구 항목", "Research sections")}>
            {ISLANDS.map(({ id, ko, en: english, icon: Icon }) =>
              <button
                key={id}
                id={`${id}-trigger`}
                type="button"
                className={site.roundTrigger}
                aria-expanded={activeIsland === id}
                aria-controls={id}
                onClick={() => activeIsland === id ? closeIsland(id) : openIsland(id)}
              >
                <span className={site.roundCircle} aria-hidden="true"><Icon size={20} strokeWidth={1.6} /></span>
                <span className={site.roundLabel}>{t(ko, english)}</span>
              </button>
            )}
          </div>
        </div>
        <div className={s.islandPanels}>
          {renderIsland("research-records",
          <div className={s.journalGroup} aria-labelledby="research-records-heading" role="region">
            <div className={s.archiveHead}>
              <h2 id="research-records-heading">{t("시험 기록", "Test records")}</h2>
              <p>{t("최근 버전부터 정리했습니다. 각 기록에서 사용한 모형과 시험 조건을 확인할 수 있습니다.", "Most recent first, with the model and conditions used in each test.")}</p>
            </div>
            <ul className={s.versionIndex} aria-label={t("버전으로 이동", "Jump to a release")}>
              <li><a href="#v1232">1.2.32-a / b</a></li>
              <li><a href="#v1232-c">1.2.32-c</a></li>
              <li><a href="#v1232-d">1.2.32-d</a></li>
              <li><a href="#v1233">1.2.33 · {t("A–D 결과","A–D results")}</a></li>
              <li><a href="#v1231">1.2.31</a></li>
              <li><a href="#v1230">1.2.30</a></li>
              <li><a href="#v1225">1.2.25</a></li>
              <li><a href="#v1224">1.2.24</a></li>
              <li><a href="#v1223">1.2.23</a></li>
              <li><a href="#v1220">1.2.20</a></li>
              <li><a href="#v1219">1.2.19</a></li>
              <li><a href="#free-1218">1.2.18</a></li>
              <li><a href="#cabin-1217">1.2.17</a></li>
              <li><a href="#crossing-1216">1.2.16</a></li>
              <li><a href="#fastening-1215">1.2.15</a></li>
              <li><a href="#mission-1214a">1.2.14-a</a></li>
            </ul>
            <Study1232 en={en}/>
            <Study1232C en={en}/>
            <FollowUp en={en} version="v1232-d"/>
            <FollowUp en={en} version="v1233"/>
            <HardwareLink en={en} anchor/>
            <TrialArchive1230 en={en}/>
            <Study1225 en={en}/>
          <Study1224 en={en}/>
            <Study1223 en={en}/>
            <HistoricalReview en={en}/>
            <div className={s.changeNote}>
              <span>v1.2.20</span>
              <p>{t("도착 층 복도는 공통 예시입니다. 단지별 모형 치수를 쓰는 부분은 승강기 카와 승강장 문입니다.", "The corridors on arrival floors are shared illustrations. The lift car and landing doors use dimensions from each complex model.")}</p>
            </div>
            <div className={s.journalEntry}><Study1220 en={en} editorial/></div>
            <div className={s.journalEntry}><Study1219 en={en}/></div>
            <div className={s.journalEntry}><Study1218 en={en}/></div>
            <div className={s.journalEntry}><Study1217 en={en}/></div>
            <div className={s.journalEntry}><Study1216 en={en}/></div>
            <div className={s.journalEntry}><Study1215 en={en}/></div>
            <div className={s.journalEntry}><Study1214a en={en} compact/></div>
          </div>
          )}
          {renderIsland("research-replay",
          <FullMove3DLab
            active={activeIsland === "research-replay"}
            en={en}
            activeOverride={activeOverride}
            onClearOverride={() => setActiveOverride(null)}
            onStateChange={handleStateChange}
            onCaptureToAi={(snapshot, autoSend) => {
              setPendingAutoPrompt({ id: snapshot.id, snapshot, autoSend });
              openDrawer();
            }}
          />, drawerVisited)}

          {renderIsland("research-log",
          <DecisionLogPanel
            en={en}
            entries={auditEntries}
            onClear={() => setAuditEntries([])}
          />)}

          {renderIsland("research-controller",
          <section className={s.card}>
            <div className={s.cardHead}>
              <div>
                <h2>{t("제어기 설정과 24개 시험", "Controller settings and 24 tests")}</h2>
                <p className={s.muted}>
                  {t(
                    "단지를 고르고 제어기 값을 바꿔 보세요. 같은 모형 조건에서 문폭, 맞은편 벽, 장애물 때문에 멈춘 경우를 비교할 수 있습니다.",
                    "Select a site and adjust the controller settings. Compare stops caused by doors, facing walls, or obstacles under the same model conditions."
                  )}
                </p>
              </div>
              <div className={s.headBtns}>
                <select aria-label={t("제어기 시험 단지", "Controller test site")} value={batchSiteId} onChange={e => setBatchSiteId(e.target.value)} className={s.speedSel}>
                  {SITES.map(st => <option key={st.id} value={st.id}>{en ? st.en : st.ko}</option>)}
                </select>
                <button type="button" className={s.controllerIcon} aria-label={t("기본값 복원", "Restore defaults")}
                  title={t("기본값 복원 (v1.2.10-b)", "Restore defaults (v1.2.10-b)")}
                  onClick={() => { setConfig(DEFAULT_ROBOT_CONFIG); setPrePatchSnapshot(null); }}>
                  <RotateCcw size={17} strokeWidth={1.7} aria-hidden="true" />
                </button>
                <button type="button" className={`${s.controllerIcon} ${s.controllerRun}`} aria-label={t("24건 배치 실행", "Run 24-Case Suite")}
                  title={t("24건 배치 실행", "Run 24-Case Suite")} onClick={runFullBatch}>
                  <Play size={17} strokeWidth={1.7} aria-hidden="true" />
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
          </section>)}

          {renderIsland("research-data",
          <ReleaseStatus
            en={en}
            onLoadScenario={({ siteId, cargoId }) => {
              setConfig(prev => ({ ...prev, cargoId }));
              const nextTo = siteId === "towerpalace" ? "eunma" : "towerpalace";
              if (labStateRef.current) labStateRef.current.selectRoute(siteId, nextTo, "corridor");
              else pendingScenario.current = { from: siteId, to: nextTo, action: "corridor" };
              openIsland("research-replay");
            }}
            onAttachSummary={(name, content) => {
              setAttachments(prev => {
                if (prev.length >= 16) return prev;
                return [...prev, { id: `${name}-${Date.now()}`, name, kind: "text", content, bytes: content.length }];
              });
              openDrawer();
            }}
          />)}

          {renderIsland("research-materials", <MaterialFrictionReview en={en} />)}
        </div>
      </main>
      <div className={s.drawerShade} data-open={drawerOpen} aria-hidden="true" onClick={closeDrawer} />
      <div ref={drawerRef} id="research-copilot" tabIndex={-1}
        aria-hidden={!drawerOpen} inert={!drawerOpen} data-open={drawerOpen} className={s.aiDrawer}>
          {drawerVisited && <AiCopilotPane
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
            onCollapse={closeDrawer}
          />}
      </div>
    </div>
  );
}
