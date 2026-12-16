"use client";

import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Compass, Minus, Pause, Play, Plus, RotateCcw, ShieldAlert, Shuffle, Terminal } from "lucide-react";
import DriveReport, { driveStatus, type Drive } from "../_components/DriveReport";
import { Fan, range, type Capture, type Return, type Scan } from "../_components/SensorViews";
import { englishNames, koreanNames } from "../_components/Truck122";
import StudyView from "../_components/StudyView";
import data from "../_data/current";
import ladderStudy from "../_data/v125.json";
import { entrances, names } from "../_data/siteNames";
import compact from "../../../../public/modular-robot/journey/v125/compact/replay.json";
import MotorTelemetryPanel from "./MotorTelemetryPanel";
import type {
  ActuatorSnapshot,
  CapturedSnapshot,
  DeulsoMotorCommand,
  SenseReadingWithActuators,
} from "./simEngine";
import s from "./research.module.css";

type Point = [number, number];
type Route = { points: Point[]; m: number; gaps: [number, number]; heightLimit: number | null; heightCoverage: number; heights: number[] };
type SeoulMap = { points: Record<string, Point>; routes: Record<string, Route> };
type Chapter = { action: string; time: number };
type Plan = {
  capture: Capture;
  sense?: (clock: number) => SenseReadingWithActuators;
  duration: number;
  source: Chapter[];
  drive: Drive;
  chapters: Chapter[];
  entryBlocked: boolean;
  contours: number[];
};

export interface LiveLabState {
  from: string;
  to: string;
  truckIdx: number;
  ladder: string;
  obstacleMode: "random" | "fixed";
  obstacleSeed: number;
  time: number;
  duration: number;
  reading: SenseReadingWithActuators | null;
  drive: Drive | null;
  route: Route | null;
  captureNow: () => CapturedSnapshot | null;
  jumpToTime: (t: number, autoPlay?: boolean) => void;
  selectRoute: (from: string, to: string, chapterAction?: string) => void;
}

interface Props {
  en: boolean;
  activeOverride: DeulsoMotorCommand | null;
  onClearOverride: () => void;
  onStateChange: (state: LiveLabState) => void;
  onCaptureToAi: (snapshot: CapturedSnapshot, autoSend: boolean) => void;
}

const SITE_IDS = Object.keys(names);
const CAM_LABELS_KO = ["전방 RGB", "좌측 RGB", "우측 RGB", "후방 RGB"];
const CAM_LABELS_EN = ["Front RGB", "Left RGB", "Right RGB", "Rear RGB"];
const ACTIONS: Record<string, [string, string]> = {
  pickupApproach: ["로봇 진입·장착", "Robot approach & dock"],
  helperRigging: ["H1 골조·끈 결속", "H1 frame & straps"],
  floorLift: ["가구 들어올리기", "Initial floor lift"],
  bedroom: ["침실 반출", "Bedroom exit"],
  handoff: ["창문 앞 인계", "Window handoff"],
  align: ["위치 정렬", "Aligning"],
  level: ["수평 복원", "Levelling"],
  sill: ["창턱 높이 맞춤", "Sill alignment"],
  window: ["창호 통과", "Window transfer"],
  ladder: ["사다리차 하강", "Ladder descent"],
  load: ["트럭 적재", "Truck load"],
  secure: ["후문 닫기", "Close rear door"],
  departure: ["출발 단지 출차", "Origin gate departure"],
  originTerrain: ["출발 단지 지형", "Origin terrain"],
  road: ["서울 도로 이동", "Seoul road transit"],
  destinationTerrain: ["도착 단지 지형", "Dest. terrain"],
  approach: ["도착 단지 진입", "Dest. gate approach"],
  open: ["후문 개방", "Open rear door"],
  platform: ["적재함 하역", "Platform unload"],
  lobby: ["승강기 홀", "Lift lobby"],
  waitLift: ["승강기 호출 대기", "Wait elevator call"],
  doors: ["승강기 문 열림", "Lift doors"],
  board: ["승강기 탑승", "Lift boarding"],
  elevator: ["승강기 이동", "Lift travel"],
  corridor: ["상층 복도 자율주행", "Corridor autonomous drive"],
  receive: ["세대 현관 인계", "Doorway handoff"],
  arrival: ["도착 침실 배치", "Room placement"],
  roomAlign: ["실내 위치 정렬", "Room alignment"],
  roomTurn: ["침대 방향 맞춤", "Room turn"],
  roomLevel: ["침대 수평 복원", "Room levelling"],
  roomSettle: ["침대 내려놓기", "Floor set-down"],
  helperUnrig: ["H1 끈·골조 해체", "H1 unstrap & unrig"],
  roomRelease: ["하차·장비 분리", "Set-down & undock"],
  separate: ["별도 인계", "Separate handoff"],
  entryGap: ["현관 통과 불가", "Facade blocked"],
  levelGap: ["단차 정지", "Level gap stop"],
};

const timeLabel = (v: number) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, "0")}`;

export default function FullMove3DLab({ en, activeOverride, onClearOverride, onStateChange, onCaptureToAi }: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);

  const [from, setFrom] = useState("eunma");
  const [to, setTo] = useState("towerpalace");
  const [truckIdx, setTruckIdx] = useState(2); // 03_mighty_24_high (supports truck load/unload)
  const [ladder, setLadder] = useState("07");
  const [viewMode, setViewMode] = useState<"orbit" | "module">("orbit");
  const [zoom, setZoom] = useState(1);
  const [autoPauseAi, setAutoPauseAi] = useState(false);
  const [obstacleMode, setObstacleMode] = useState<"random" | "fixed">("random");
  const [obstacleSeed, setObstacleSeed] = useState(12107);

  const [map, setMap] = useState<SeoulMap | null>(null);
  const [mapErr, setMapErr] = useState(false);
  const [plan, setPlan] = useState<Plan | undefined>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [activeCam, setActiveCam] = useState(0);
  const [camDepthCentre, setCamDepthCentre] = useState<number | null>(null);
  const [camFailed, setCamFailed] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const camHostRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef(0);
  const lastChapterRef = useRef<string | null>(null);
  const lastTriggerRef = useRef<string | null>(null);
  const pendingJumpRef = useRef<string | null>(null);

  const seek = useCallback((next: number) => {
    clockRef.current = next;
    setTime(next);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/modular-robot/journey/v127/seoul.json", { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(v => {
        if (!ctrl.signal.aborted) setMap(v);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setMapErr(true);
      });
    return () => ctrl.abort();
  }, []);

  const route = map?.routes[`${from}__${to}`] || null;
  const duration = plan?.duration ?? 0;

  const alignment = useMemo(() => {
    const records = ladderStudy.placements.filter(v => v.site === from && v.vehicle === ladder);
    const gaps = records.flatMap(v => (v.reached && v.gap !== null ? [v.gap * 1000] : []));
    return gaps.length ? Math.min(...gaps) : records.length ? -1 : null;
  }, [from, ladder]);

  // Mount & reload real 3D journey-viewer whenever route or vehicles change
  useEffect(() => {
    const node = hostRef.current;
    if (!node || !route) return;
    setPlan(undefined);
    setFailed(false);
    setCamFailed(false);
    setCamDepthCentre(null);
    seek(0);

    const ctrl = new AbortController();
    const onReady = (e: Event) => {
      const detail = (e as CustomEvent<Plan>).detail;
      setPlan(detail);
      if (pendingJumpRef.current) {
        const targetAct = pendingJumpRef.current;
        pendingJumpRef.current = null;
        const ch = detail.chapters.find(c => c.action === targetAct);
        if (ch) {
          seek(ch.time + (targetAct === "corridor" ? 2.5 : 0.3));
          setPlaying(false);
        }
      }
    };
    const onErr = () => {
      setFailed(true);
      setPlaying(false);
    };
    node.addEventListener("journey-ready", onReady, { signal: ctrl.signal });
    node.addEventListener("journey-error", onErr, { signal: ctrl.signal });

    let script = document.querySelector<HTMLScriptElement>("script[data-journey-viewer]");
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.dataset.journeyViewer = "true";
      script.src = "/modular-robot/journey-viewer.js?v=1214a";
      script.onerror = () => script?.remove();
      document.body.append(script);
    }
    script.addEventListener("error", onErr, { signal: ctrl.signal });

    return () => ctrl.abort();
  }, [from, to, truckIdx, ladder, obstacleMode, obstacleSeed, attempt, route, seek]);

  const reading: SenseReadingWithActuators | null = useMemo(() => {
    if (!plan?.sense) return null;
    try {
      return plan.sense(time);
    } catch {
      return null;
    }
  }, [plan, time]);

  // Playback tick loop + optional Auto-Pause when an AI-decision boundary occurs
  useEffect(() => {
    if (!duration || !playing) return;
    let raf = 0;
    let prev = performance.now();
    const step = (now: number) => {
      const next = Math.min(duration, clockRef.current + speed * Math.max(0, Math.min(0.1, (now - prev) / 1000)));
      prev = now;
      seek(next);

      if (autoPauseAi && plan?.sense) {
        try {
          const r = plan.sense(next);
          const trig = r.actuators?.aiTriggerReason || null;
          if (trig && trig !== lastTriggerRef.current) {
            lastTriggerRef.current = trig;
            setPlaying(false);
            return;
          }
          if (!trig) lastTriggerRef.current = null;
        } catch {
          // ignore
        }
      }

      if (next < duration) raf = requestAnimationFrame(step);
      else setPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [duration, playing, speed, autoPauseAi, plan, seek]);

  // Keep live 5 cameras rendered in sync with 3D time & selected depth cam
  useEffect(() => {
    if (!plan?.capture || camFailed || !camHostRef.current) return;
    const road = reading?.decision.mode === "ROAD_CRUISE" || reading?.decision.mode === "TERRAIN_TRANSIT";
    if (road) {
      setCamDepthCentre(null);
      return;
    }
    const timer = window.setTimeout(() => {
      if (!camHostRef.current || !plan.capture) return;
      try {
        const canvases = Array.from(camHostRef.current.querySelectorAll("canvas"));
        if (canvases.length >= 5) {
          const v = plan.capture(canvases, activeCam);
          setCamDepthCentre(v?.centre ?? null);
        }
      } catch {
        setCamFailed(true);
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [plan, time, activeCam, camFailed, reading?.decision.mode]);

  const captureSnapshot = useCallback((): CapturedSnapshot | null => {
    if (!plan) return null;
    const cur = plan.sense ? plan.sense(clockRef.current) : null;
    const canvases = camHostRef.current ? Array.from(camHostRef.current.querySelectorAll("canvas")) : [];
    const cameras: Array<{ name: string; label: string; dataUrl: string }> = [];
    const labels = en ? CAM_LABELS_EN : CAM_LABELS_KO;
    if (plan.capture && canvases.length >= 5) {
      try {
        plan.capture(canvases, activeCam);
        const camKeys = ["cam-front", "cam-left", "cam-right", "cam-rear", "cam-depth"];
        const camFullLabels = [...labels, `${labels[activeCam]} ${en ? "Depth" : "깊이"}`];
        for (let i = 0; i < 5; i++) {
          const url = canvases[i].toDataURL("image/jpeg", 0.85);
          if (url.startsWith("data:image/")) {
            cameras.push({ name: `${camKeys[i]}.jpg`, label: camFullLabels[i], dataUrl: url });
          }
        }
      } catch {
        // road / macro terrain has no carrier WebGL rig
      }
    }

    const fromName = names[from]?.[en ? 1 : 0] || from;
    const toName = names[to]?.[en ? 1 : 0] || to;
    return {
      id: `cap-${Date.now()}`,
      capturedAt: new Date().toISOString().slice(11, 19),
      t: Number(clockRef.current.toFixed(2)),
      from,
      to,
      routeLabel: `${fromName} -> ${toName}`,
      mode: cur?.decision.mode || "UNKNOWN",
      action: cur?.decision.action || "unknown",
      triggerReason: cur?.actuators?.aiTriggerReason || null,
      errorMm: cur?.decision.errorMm ?? null,
      angleDeg: cur?.decision.angleDeg ?? null,
      frontMm: cur?.decision.frontMm ?? null,
      leftMm: cur?.decision.leftMm ?? null,
      rightMm: cur?.decision.rightMm ?? null,
      nearestMm: cur?.decision.nearestMm ?? null,
      nearestHeightMm: cur?.decision.nearestHeightMm ?? null,
      nearestActor: cur?.decision.nearestActor ?? null,
      cameras,
      actuators: cur?.actuators || null,
      summaryKo: cur?.decision.summaryKo || "",
      summaryEn: cur?.decision.summaryEn || "",
    };
  }, [plan, activeCam, en, from, to]);

  const jumpToTime = useCallback(
    (targetTime: number, autoPlay = false) => {
      seek(Math.max(0, Math.min(duration || 999, targetTime)));
      setPlaying(autoPlay);
    },
    [duration, seek]
  );

  const selectRoute = useCallback(
    (nextFrom: string, nextTo: string, chapterAction?: string) => {
      const safeTo = nextTo === nextFrom ? (SITE_IDS.find(id => id !== nextFrom) || "apgujeong") : nextTo;
      pendingJumpRef.current = chapterAction || null;
      setFrom(nextFrom);
      setTo(safeTo);
      setAttempt(n => n + 1);
    },
    []
  );

  useEffect(() => {
    onStateChange({
      from,
      to,
      truckIdx,
      ladder,
      obstacleMode,
      obstacleSeed,
      time,
      duration,
      reading,
      drive: plan?.drive || null,
      route,
      captureNow: captureSnapshot,
      jumpToTime,
      selectRoute,
    });
  }, [from, to, truckIdx, ladder, obstacleMode, obstacleSeed, time, duration, reading, plan?.drive, route, captureSnapshot, jumpToTime, selectRoute, onStateChange]);

  const triggerCaptureAndSend = (autoSend: boolean) => {
    setPlaying(false);
    const snap = captureSnapshot();
    if (snap) onCaptureToAi(snap, autoSend);
  };

  const chapters = plan?.chapters || [];
  const currentChapter = chapters.reduce((v, c) => (c.time <= time ? c.action : v), "pickupApproach");
  const recordedRigging = currentChapter === "helperRigging";
  useEffect(() => {
    if (recordedRigging && lastChapterRef.current !== currentChapter) setPlaying(false);
    lastChapterRef.current = currentChapter;
  }, [currentChapter, recordedRigging]);
  const isMacroRoad = currentChapter === "road" || currentChapter.endsWith("Terrain");
  const end = !!plan && time >= duration;
  const spawnedEvents = plan?.drive.events || [];

  const randomizeSeed = () => {
    const next = Math.floor(10000 + Math.random() * 89999);
    setObstacleMode("random");
    setObstacleSeed(next);
    setAttempt(n => n + 1);
  };

  const jumpChapter = (actName: string, offset = 0.2) => {
    const c = chapters.find(ch => ch.action === actName);
    if (c) jumpToTime(c.time + offset, false);
  };

  const handleFromChange = (val: string) => {
    if (val === to) setTo(from);
    setFrom(val);
    setAttempt(n => n + 1);
  };
  const handleToChange = (val: string) => {
    if (val === from) setFrom(to);
    setTo(val);
    setAttempt(n => n + 1);
  };

  const stageSourceTag = useMemo(() => {
    if (currentChapter === "helperRigging") return en ? "v1.2.13-a MuJoCo replay · standalone" : "v1.2.13-a MuJoCo 기록 · 독립 시험";
    if (["pickupApproach", "floorLift", "bedroom"].includes(currentChapter)) return en ? "Origin floor & H1 rig" : "출발 바닥 상차·H1 결속";
    if (["roomSettle", "helperUnrig", "roomRelease"].includes(currentChapter)) return en ? "Dest. drop & H1 unrig" : "도착 바닥 하차·H1 해체";
    if (["handoff", "align", "level", "sill", "window", "ladder", "sideLift", "lower", "stand", "turn", "load", "secure", "open", "unload", "separate"].includes(currentChapter)) {
      return en ? "Handoff stage" : "창호·인계 가정 무대";
    }
    if (["departure", "approach", "dispatch", "arrive", "originTerrain", "destinationTerrain", "road"].includes(currentChapter)) {
      return en ? "Site access / road" : "단지 출입 · 도로";
    }
    return en ? "Closed-loop drive" : "폐루프 자율주행";
  }, [currentChapter, en]);

  const actuators: ActuatorSnapshot | null = reading?.actuators || null;
  const scan: Scan | null = reading?.scan || null;
  const near: (Return & { heightMm?: number; actor?: string | null }) | null = reading?.near || null;

  return (
    <>
      <section className={s.card} aria-label={t("3D 두 단지 이동 경로 및 검증 시험 재생", "3D Two-Complex Route & Verified Trial Replay")}>
        <div className={s.cardHead}>
          <div>
            <span className={s.eyebrow}>01 / FULL-MOVE 3D STAGE</span>
            <h1>{t("3D 이사 경로 예시 · 검증 기록 · 센서·모터 랩", "3D Move Route Illustration, Verified Trials & Sensor/Motor Lab")}</h1>
            <p className={s.muted}>
              {t(
                "이동 경로 예시와 개별 검증 시험 기록을 구분해 재생합니다. H1 체결 구간은 v1.2.13-a MuJoCo 기록이며 전체 이사 경로와의 연속 연결은 검증되지 않았습니다. 카메라·LiDAR·모터 상태도 시각화/모델 기반으로, 실물 운용 인증이 아닙니다.",
                "Route illustrations are shown separately from verified trial replays. H1 rigging uses the v1.2.13-a MuJoCo record; continuity into the full-move route is unverified. Camera, LiDAR and motor states are visualized/model-based, not real-hardware qualification."
              )}
            </p>
          </div>
          <div className={s.headBtns}>
            <button
              type="button"
              className={actuators?.aiTriggerRecommended ? s.aiPulseBtn : s.primaryBtn}
              disabled={!plan}
              onClick={() => triggerCaptureAndSend(true)}
            >
              <Camera size={14} /> {t("5카메라·센서·모터 캡쳐 → AI 판단", "Capture 5 Cams + Sensors -> Ask AI")}
            </button>
          </div>
        </div>

        {/* Route & Vehicle Controls */}
        <div className={s.labSelectors}>
          <label className={s.fieldSelect}>
            <span>{t("출발 단지", "Origin complex")}</span>
            <select value={from} onChange={e => handleFromChange(e.target.value)}>
              {SITE_IDS.map(id => (
                <option key={id} value={id}>{names[id][en ? 1 : 0]}</option>
              ))}
            </select>
          </label>
          <label className={s.fieldSelect}>
            <span>{t("도착 단지", "Destination complex")}</span>
            <select value={to} onChange={e => handleToChange(e.target.value)}>
              {SITE_IDS.map(id => (
                <option key={id} value={id}>{names[id][en ? 1 : 0]}</option>
              ))}
            </select>
          </label>
          <label className={s.fieldSelect}>
            <span>{t("이삿짐 트럭", "Moving truck")}</span>
            <select value={truckIdx} onChange={e => { setTruckIdx(Number(e.target.value)); setAttempt(n => n + 1); }}>
              {data.fleet.map((fl, i) => (
                <option key={fl.id} value={i}>{(en ? englishNames : koreanNames)[i]}</option>
              ))}
            </select>
          </label>
          <label className={s.fieldSelect}>
            <span>{t("사다리차 · 궤도", "Ladder / Track")}</span>
            <select value={ladder} onChange={e => { setLadder(e.target.value); setAttempt(n => n + 1); }}>
              <option value="06">HR250N-P25P0</option>
              <option value="07">PE-450</option>
            </select>
          </label>
        </div>

        {/* Realistic Seeded Obstacle Control Bar */}
        <div className={s.seedBar}>
          <div className={s.seedControls}>
            <span className={s.seedLabel}>{t("동적 장애물 스폰", "Dynamic obstacles")}</span>
            <select
              aria-label={t("장애물 스폰 방식", "Obstacle mode")}
              className={s.speedSel}
              value={obstacleMode}
              onChange={e => {
                setObstacleMode(e.target.value === "fixed" ? "fixed" : "random");
                setAttempt(n => n + 1);
              }}
            >
              <option value="random">{t("현실 랜덤 스폰 (시드)", "Realistic random (seeded)")}</option>
              <option value="fixed">{t("고정 기준 (H01 · D02)", "Fixed baseline (H01 · D02)")}</option>
            </select>
            {obstacleMode === "random" && (
              <>
                <label className={s.seedInputWrap}>
                  <span>seed</span>
                  <input
                    type="number"
                    min={1}
                    max={999999}
                    value={obstacleSeed}
                    onChange={e => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) setObstacleSeed(Math.floor(val));
                    }}
                  />
                </label>
                <button type="button" className={s.chipBtn} onClick={randomizeSeed}>
                  <Shuffle size={12} /> {t("새 랜덤 시드", "New seed")}
                </button>
              </>
            )}
          </div>
          <span className={s.seedRuleNote}>
            {t(
              "상층 복도: 보행자(성인·아동·노인)·반려견·평판대차만 출현 / 자전거는 야외 단지 보행로(7.5 m+)에만 출현",
              "Corridors allow humans, dogs & hand-carts only; bicycles spawn solely on outdoor paths (7.5 m+)."
            )}
          </span>
        </div>

        {/* Flush Instrument Bar directly above 3D Viewport */}
        <div className={s.stageToolbar}>
          <div className={s.stageReadout}>
            {plan && reading ? (
              <>
                <span className={actuators?.aiTriggerRecommended ? s.stageStateAlert : s.stageStateNormal}>
                  {reading.decision.mode} · {ACTIONS[currentChapter]?.[en ? 1 : 0] || currentChapter}
                </span>
                <span className={s.stageSourceTag}>{stageSourceTag}</span>
                {reading.decision.errorMm != null && (
                  <span className={s.stageMetric}>{t("추종오차", "Err")} {reading.decision.errorMm.toFixed(1)} mm</span>
                )}
                {reading.decision.nearestMm != null && (
                  <span className={s.stageMetric}>{t("최단", "Near")} {range(reading.decision.nearestMm)} ({reading.decision.nearestHeightMm ?? 155} mm)</span>
                )}
              </>
            ) : (
              <span className={s.stageMetric}>{t("3D 뷰포트 준비 중", "Initializing 3D viewport")}</span>
            )}
          </div>
          <div className={s.camToolbar}>
            <button type="button" onClick={() => setViewMode(v => (v === "orbit" ? "module" : "orbit"))}>
              <Compass size={12} /> {viewMode === "orbit" ? t("모듈 근접뷰", "Module close-up") : t("전체 3D뷰", "Wide 3D view")}
            </button>
            <button type="button" onClick={() => setZoom(z => Math.max(0.6, Number((z - 0.2).toFixed(1))))}><Minus size={12} /></button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom(z => Math.min(2.0, Number((z + 0.2).toFixed(1))))}><Plus size={12} /></button>
          </div>
        </div>

        {/* 3D WebGL Viewer Stage */}
        <div className={recordedRigging ? `${s.stageWrap} ${s.recordedRiggingWrap}` : s.stageWrap} ref={hostRef}>
          {route && !failed &&
            createElement("journey-viewer", {
              key: `${from}-${to}-${truckIdx}-${ladder}-${obstacleMode}-${obstacleSeed}-${attempt}`,
              "data-metres": route.m,
              "data-alignment": alignment ?? "",
              "data-height-conflict": route.heightLimit !== null && route.heights[truckIdx] > route.heightLimit ? "true" : "false",
              "data-truck": data.fleet[truckIdx].id,
              "data-ladder": ladder,
              "data-mode": "move",
              "data-site": from,
              "data-destination": to,
              "data-time": time,
              "data-zoom": zoom,
              "data-obstacle-seed": obstacleMode === "random" ? String(obstacleSeed) : "fixed",
              "data-view": viewMode === "module" ? "module" : undefined,
            })}

          {recordedRigging && (
            <div className={s.recordedRigging}>
              <p>{t(
                "검증된 v1.2.13-a MuJoCo H1 체결 기록 (35.3초). 전체 이사 경로와의 연속 연결은 검증되지 않았습니다.",
                "Verified v1.2.13-a MuJoCo H1 rigging record (35.3 s). Its handoff to the full-move route is not validated."
              )}</p>
              <p><a href="#mission-1214a">{t("v1.2.14-a 통합 물리 시험 열기","Open the v1.2.14-a integrated physics trial")}</a></p>
              <StudyView
                asset="study1213a/erect/0"
                category="침대"
                duration={35.3}
                en={en}
                label={t("v1.2.13-a H1 침대 체결 물리 기록","v1.2.13-a H1 bed-rigging physics record")}
                compact
              />
            </div>
          )}

          {(!map || !plan) && !failed && (
            <div className={s.stageOverlay}>
              <span>{mapErr ? t("지도 로드 실패", "Map load error") : t("실측 아파트 3D 씬 · 트럭 · 장애물 로드 중...", "Loading real 3D apartment, truck & obstacles...")}</span>
            </div>
          )}

          {failed && (
            <div className={s.stageOverlay}>
              <p>{t("3D 장면을 불러오지 못했습니다.", "Unable to load 3D scene.")}</p>
              <button type="button" className={s.chipBtn} onClick={() => setAttempt(n => n + 1)}>{t("다시 시도", "Retry")}</button>
            </div>
          )}
        </div>

        {/* Playback & Quick AI Scenario Jumps */}
        <div className={s.playbackRow}>
          <button type="button" className={s.playBtn} disabled={!plan} onClick={() => { if (end) seek(0); setPlaying(p => !p); }}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? t("일시정지", "Pause") : t("재생", "Play")}
          </button>
          <button type="button" className={s.chipBtn} disabled={!plan} onClick={() => { seek(0); setPlaying(true); }}>
            <RotateCcw size={13} />
          </button>
          <input
            type="range"
            className={s.scrubber}
            min={0}
            max={duration || 1}
            step="any"
            value={time}
            disabled={!plan}
            onChange={e => { setPlaying(false); seek(Number(e.target.value)); }}
          />
          <span className={s.clockBadge}>{timeLabel(time)} / {timeLabel(duration)}</span>
          <select aria-label="Speed" value={speed} onChange={e => setSpeed(Number(e.target.value))} className={s.speedSel}>
            {[0.5, 1, 2, 4].map(v => <option key={v} value={v}>{v}x</option>)}
          </select>
        </div>

        <div className={s.jumpRow}>
          <label className={s.autoPauseToggle}>
            <input type="checkbox" checked={autoPauseAi} onChange={e => setAutoPauseAi(e.target.checked)} />
            <span>{t("판단 지점 자동 일시정지", "Auto-pause at AI triggers")}</span>
          </label>
          <div className={s.jumpChips}>
            {spawnedEvents.map((ev, idx) => {
              const zoneTag = ev.zone === "walkway" ? t("보행로", "Path") : t("복도", "Hall");
              const shortLabel = ev.nameKo || ev.nameEn
                ? (en ? ev.nameEn : ev.nameKo)?.split("·")[0]?.trim()
                : ev.id;
              return (
                <button
                  key={`${ev.id}-${idx}`}
                  type="button"
                  className={s.jumpAlertChip}
                  onClick={() => jumpToTime(ev.hold + 0.25, false)}
                >
                  <ShieldAlert size={12} /> {zoneTag} · {ev.id} {shortLabel}
                  {ev.station != null ? ` (${ev.station.toFixed(1)} m)` : ""}
                </button>
              );
            })}
            <button type="button" className={s.ctxChip} onClick={() => jumpChapter("bedroom", 0.5)}>{t("출발 침실", "Bedroom")}</button>
            <button type="button" className={s.ctxChip} onClick={() => jumpChapter("board", 0.4)}>{t("승강기 탑승", "Lift board")}</button>
            <button type="button" className={s.ctxChip} onClick={() => jumpChapter("departure", 1.2)}>{t("출발지 출차", "Origin gate")}</button>
            <button type="button" className={s.ctxChip} onClick={() => jumpChapter("approach", 1.2)}>{t("도착지 진입", "Dest. gate")}</button>
            <button type="button" className={s.ctxChip} onClick={() => jumpChapter("arrival", 0.3)}>{t("도착 반입", "Dest. room")}</button>
          </div>
        </div>

        {/* Live 5-Camera Strip + Live 6-Layer Guard LiDAR + Decision Breakdown */}
        {plan && reading && (
          <div className={s.sensorSplit}>
            <div className={s.camPanel} ref={camHostRef}>
              <div className={s.subHead}>
                <strong>{t("실시간 탑재 카메라 5뷰 (전 · 좌 · 우 · 후 + 깊이)", "Live Onboard Cameras (F / L / R / B + Depth)")}</strong>
                <button type="button" className={s.miniBtn} onClick={() => triggerCaptureAndSend(false)}>
                  <Camera size={11} /> {t("AI에 스냅샷 첨부", "Attach snapshot")}
                </button>
              </div>
              {isMacroRoad && (
                <p className={s.muted}>{t("광역 도로·지형 이동 구간에서는 운반대 근접 시점이 비활성입니다. 복도·문주 구간으로 이동하세요.", "Onboard carrier cameras are inactive during macro road/terrain transit.")}</p>
              )}
              <div className={s.camGrid} hidden={isMacroRoad}>
                {(en ? CAM_LABELS_EN : CAM_LABELS_KO).map((lbl, idx) => (
                  <button
                    key={lbl}
                    type="button"
                    aria-pressed={activeCam === idx}
                    className={activeCam === idx ? s.camFeedActive : s.camFeed}
                    onClick={() => setActiveCam(idx)}
                  >
                    <canvas width={320} height={180} />
                    <span>{lbl}</span>
                  </button>
                ))}
                <figure className={s.camDepth}>
                  <canvas width={320} height={180} />
                  <figcaption>
                    {(en ? CAM_LABELS_EN : CAM_LABELS_KO)[activeCam]} {t("깊이", "Depth")} · {range(camDepthCentre)}
                  </figcaption>
                </figure>
              </div>

              <div className={s.decisionCard}>
                <div className={s.decisionTop}>
                  <strong>{reading.decision.mode}</strong>
                  <span>{reading.decision.speedMps.toFixed(2)} m/s · {reading.decision.activeSource}</span>
                </div>
                <p>{en ? reading.decision.summaryEn : reading.decision.summaryKo}</p>
                <div className={s.interlockMini}>
                  <span>{t("6단 가드", "Guard")}: <b>{reading.decision.interlocks.guard}</b></span>
                  <span>{t("신선도", "Fresh")}: <b>{reading.decision.interlocks.freshness}</b></span>
                  <span>{t("호출·허가", "Permit")}: <b>{reading.decision.interlocks.permit}</b></span>
                  <span>{t("문폭·여유", "Width")}: <b>{reading.decision.interlocks.width}</b></span>
                  <span>{t("전/좌/우", "F/L/R")}: <b>{range(reading.decision.frontMm)} / {range(reading.decision.leftMm)} / {range(reading.decision.rightMm)}</b></span>
                </div>
                {actuators?.aiTriggerRecommended && (
                  <button type="button" className={s.aiInlineCta} onClick={() => triggerCaptureAndSend(true)}>
                    <Terminal size={13} /> {t(`상황 '${actuators.aiTriggerReason}' 포착됨 — 5뷰 캡쳐 후 GPT-6 판단 받기`, `Trigger '${actuators.aiTriggerReason}' active — Capture 5 views & ask GPT-6`)}
                  </button>
                )}
              </div>
            </div>

            <div className={s.lidarCol}>
              <Fan scan={scan} near={near} en={en} />
            </div>
          </div>
        )}
      </section>

      {/* Per-Motor & Actuator Telemetry Monitor */}
      {actuators && (
        <MotorTelemetryPanel
          en={en}
          actuators={actuators}
          activeOverride={activeOverride}
          onClearOverride={onClearOverride}
        />
      )}

      {/* Real Stage-by-Stage Closed-Loop Tracking Error Report */}
      {plan && (
        <section className={s.card} aria-label={t("구간별 주행·추종 오차 보고서", "Stage-by-stage tracking error report")}>
          <div className={s.cardHead}>
            <div>
              <span className={s.eyebrow}>03 / STAGE TRACKING &amp; CLEARANCE</span>
              <h2>{t("구간별 주행 오차 · 정지 여유 · 폐루프 상태", "Stage Tracking Errors, Clearances & Status")}</h2>
              <p className={s.muted}>
                {driveStatus(plan.drive, en)} · {t("행 또는 오차를 클릭하면 해당 3D 시점으로 즉시 이동합니다.", "Click any row or peak error to jump directly to that 3D instant.")}
              </p>
            </div>
            <small className={s.muted}>
              {from} ({entrances[from]?.[en ? 1 : 0]}) → {to} ({entrances[to]?.[en ? 1 : 0]}) ·{" "}
              {compact.cases[from as keyof typeof compact.cases]?.passed ? t("좁은 차체 반출 통과", "Compact rig cleared") : ""}
            </small>
          </div>
          <DriveReport
            drive={plan.drive}
            clock={time}
            en={en}
            gaps={route?.gaps || [0, 0]}
            alignment={alignment}
            ladder={ladder}
            pause={() => setPlaying(false)}
            jump={(targetT, playFlag) => jumpToTime(targetT, Boolean(playFlag))}
          />
        </section>
      )}
    </>
  );
}
