import bench from "../_data/research_bench.json";

export type CargoId = "F057" | "F038";
export type TyreCondition = "dry" | "wet" | "worn";
export type ObstacleKind = "none" | "board_human" | "board_dog" | "exit_human" | "dual_human";
export type FaultKind = "none" | "latency_200ms" | "blackout_1400ms";

export interface RobotConfig {
  cargoId: CargoId;
  tyreCondition: TyreCondition;
  frontGuardReachM: number;
  frontGuardHalfWidthM: number;
  flankGuardReachM: number;
  flankGuardHalfWidthM: number;
  rearLookaheadM: number;
  rearGuardReachM: number;
  rearGuardHalfWidthM: number;
  freshnessLimitMs: number;
  doorMinWidthM: number;
  approachSpeedMps: number;
  reverseSpeedMps: number;
  reverseYieldOnNear: boolean;
  reverseYieldStepM: number;
  maxYawRateRad: number;
  trackGain: number;
  liftRampS: number;
}

export interface SiteObstacleRect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export interface SiteSpec {
  id: string;
  ko: string;
  en: string;
  cabin: {
    frontM: number;
    backM: number;
    halfWidthM: number;
    doorWidthM: number;
    headHeightM: number;
    ceilingM: number;
  };
  backWallX: number;
  obstacles: SiteObstacleRect[];
}

export interface SimScenario {
  id: string;
  labelKo: string;
  labelEn: string;
  startX: number;
  startY: number;
  startYawDeg: number;
  obstacle: ObstacleKind;
  fault: FaultKind;
}

export interface ActorState {
  id: string;
  kind: "H01" | "D02";
  x: number;
  y: number;
  armReachX: number;
  radius: number;
  visible: boolean;
}

export interface SimFrame {
  t: number;
  phase: "ALIGN" | "BOARD" | "CABIN_HOLD" | "EXIT";
  mode: string;
  veto: string;
  x: number;
  y: number;
  yaw: number;
  v: number;
  ageMs: number;
  slipMm: number;
  tiltDeg: number;
  frontGapMm: number | null;
  rearGapMm: number | null;
  doorGapMm: number;
  wallGapMm: number;
  actors: ActorState[];
}

export interface SimRunResult {
  siteId: string;
  scenario: SimScenario;
  config: RobotConfig;
  passed: boolean;
  state: "EXITED" | "BLOCKED" | "CONTACT" | "TRACK_STOP" | "WIDTH_STOP";
  totalS: number;
  alignS: number;
  boardS: number | null;
  exitS: number | null;
  cabinReserveMm: number | null;
  exitDoorClearMm: number;
  exitWallClearMm: number;
  maxSlipMm: number;
  maxTiltDeg: number;
  maxTrackMm: number;
  yieldCount: number;
  reverseYieldTriggered: boolean;
  vetoHistory: Array<{ t: number; phase: string; veto: string; detail: string }>;
  failedGates: string[];
  frames: SimFrame[];
  summaryText: string;
}

export interface BatchRow {
  trial: string;
  tyre: TyreCondition;
  obstacle: ObstacleKind;
  fault: FaultKind;
  startYawDeg: number;
  passed: boolean;
  state: SimRunResult["state"];
  totalS: number;
  cabinReserveMm: number | null;
  exitDoorClearMm: number;
  exitWallClearMm: number;
  failedGates: string[];
}

export interface BatchResult {
  siteId: string;
  total: number;
  passed: number;
  failed: number;
  rows: BatchRow[];
}

export interface EditableFieldMeta {
  key: keyof RobotConfig;
  ko: string;
  en: string;
  unit: string;
  type: "number" | "boolean" | "enum";
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
}

export interface DeulsoPatchProposal {
  title: string;
  rationale: string;
  patch: Partial<RobotConfig>;
}

export const SITES = bench.sites as SiteSpec[];
export const CARGOS = bench.cargos as Array<{
  id: CargoId;
  name: string;
  massKg: number;
  lengthM: number;
  widthM: number;
  heightM: number;
}>;
export const DEFAULT_ROBOT_CONFIG: RobotConfig = { ...(bench.defaultRobotConfig as RobotConfig) };

export const EDITABLE_FIELDS: EditableFieldMeta[] = [
  { key: "cargoId", ko: "적재 가구", en: "Cargo model", unit: "", type: "enum", options: ["F057", "F038"] },
  { key: "tyreCondition", ko: "바퀴 노면 조건", en: "Tyre condition", unit: "", type: "enum", options: ["dry", "wet", "worn"] },
  { key: "frontGuardReachM", ko: "전방 가드 거리", en: "Front guard reach", unit: "m", type: "number", min: 0.35, max: 1.40, step: 0.05 },
  { key: "frontGuardHalfWidthM", ko: "전방 가드 반폭", en: "Front guard half-width", unit: "m", type: "number", min: 0.25, max: 0.55, step: 0.01 },
  { key: "flankGuardReachM", ko: "측방 가드 거리", en: "Flank guard reach", unit: "m", type: "number", min: 0.25, max: 0.90, step: 0.02 },
  { key: "flankGuardHalfWidthM", ko: "측방 가드 반폭", en: "Flank guard half-width", unit: "m", type: "number", min: 0.35, max: 1.20, step: 0.05 },
  { key: "rearLookaheadM", ko: "후방 LiDAR 감시 거리", en: "Rear LiDAR lookahead", unit: "m", type: "number", min: 0.45, max: 2.00, step: 0.05 },
  { key: "rearGuardReachM", ko: "후방 6단 가드 거리", en: "Rear guard reach", unit: "m", type: "number", min: 0.40, max: 1.60, step: 0.05 },
  { key: "rearGuardHalfWidthM", ko: "후방 6단 가드 반폭", en: "Rear guard half-width", unit: "m", type: "number", min: 0.25, max: 0.55, step: 0.01 },
  { key: "freshnessLimitMs", ko: "센서 신선도 상한", en: "Sensor freshness limit", unit: "ms", type: "number", min: 40, max: 500, step: 20 },
  { key: "doorMinWidthM", ko: "최소 문폭 기준", en: "Min door width gate", unit: "m", type: "number", min: 0.65, max: 1.20, step: 0.02 },
  { key: "approachSpeedMps", ko: "진입 속도", en: "Approach speed", unit: "m/s", type: "number", min: 0.08, max: 0.35, step: 0.01 },
  { key: "reverseSpeedMps", ko: "후진 하차 속도", en: "Reverse exit speed", unit: "m/s", type: "number", min: 0.06, max: 0.30, step: 0.01 },
  { key: "reverseYieldOnNear", ko: "근접 시 미소 후진 양보", en: "Micro-reverse yield on near", unit: "", type: "boolean" },
  { key: "reverseYieldStepM", ko: "후진 양보 이격 거리", en: "Reverse yield step", unit: "m", type: "number", min: 0.05, max: 0.60, step: 0.05 },
  { key: "maxYawRateRad", ko: "최대 회전 각속도", en: "Max yaw rate", unit: "rad/s", type: "number", min: 0.06, max: 0.30, step: 0.02 },
  { key: "trackGain", ko: "횡오차 복원 게인", en: "Lateral track gain", unit: "1/s", type: "number", min: 0.40, max: 3.00, step: 0.10 },
  { key: "liftRampS", ko: "리프트 승압 시간", en: "Lift ramp time", unit: "s", type: "number", min: 0.20, max: 1.50, step: 0.05 },
];

export const SCENARIO_PRESETS: SimScenario[] = [
  { id: "nominal_clear_00", labelKo: "기준 직진 정렬 + 왕복", labelEn: "Nominal aligned round-trip", startX: -1.80, startY: 0.00, startYawDeg: 0, obstacle: "none", fault: "none" },
  { id: "nominal_yaw_60", labelKo: "대각 자세 (-60°, +100 mm) 복구", labelEn: "Large yaw (-60°, +100 mm) recovery", startX: -1.78, startY: 0.10, startYawDeg: -60, obstacle: "none", fault: "none" },
  { id: "board_human_00", labelKo: "탑승 중 보행자(H01) 횡단", labelEn: "Pedestrian (H01) during boarding", startX: -1.81, startY: 0.04, startYawDeg: 28, obstacle: "board_human", fault: "none" },
  { id: "board_dog_00", labelKo: "탑승 중 저상 반려견(D02) 횡단", labelEn: "Low dog (D02) during boarding", startX: -1.80, startY: 0.05, startYawDeg: 38, obstacle: "board_dog", fault: "none" },
  { id: "exit_human_00", labelKo: "후진 하차 중 보행자(H01) 횡단", labelEn: "Pedestrian (H01) during reverse exit", startX: -1.82, startY: 0.06, startYawDeg: 25, obstacle: "exit_human", fault: "none" },
  { id: "dual_human_01", labelKo: "이중 보행자 (-40°, 손끝 근접 한계)", labelEn: "Dual pedestrian (-40° fingertip edge)", startX: -1.79, startY: -0.07, startYawDeg: -40, obstacle: "dual_human", fault: "none" },
  { id: "blackout_1400ms", labelKo: "센서 1.4초 블랙아웃 후 복구", labelEn: "1.4 s sensor blackout recovery", startX: -1.79, startY: -0.04, startYawDeg: -30, obstacle: "none", fault: "blackout_1400ms" },
  { id: "latency_200ms", labelKo: "지속 200 ms 지연 (신선도 정지)", labelEn: "Persistent 200 ms latency (watchdog)", startX: -1.81, startY: 0.04, startYawDeg: 30, obstacle: "board_human", fault: "latency_200ms" },
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function parseDeulsoPatches(markdown: string): DeulsoPatchProposal[] {
  const proposals: DeulsoPatchProposal[] = [];
  const metaByKey = new Map(EDITABLE_FIELDS.map(f => [f.key, f]));
  const regex = /```deulso-patch\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const rawPatch = parsed?.patch && typeof parsed.patch === "object" ? parsed.patch : parsed;
      if (!rawPatch || typeof rawPatch !== "object") continue;
      const cleanPatch: Partial<RobotConfig> = {};
      for (const [k, val] of Object.entries(rawPatch)) {
        const meta = metaByKey.get(k as keyof RobotConfig);
        if (!meta) continue;
        if (meta.type === "boolean" && typeof val === "boolean") {
          (cleanPatch as Record<string, unknown>)[k] = val;
        } else if (meta.type === "enum" && typeof val === "string" && meta.options?.includes(val)) {
          (cleanPatch as Record<string, unknown>)[k] = val;
        } else if (meta.type === "number" && typeof val === "number" && Number.isFinite(val)) {
          (cleanPatch as Record<string, unknown>)[k] = clamp(val, meta.min ?? -Infinity, meta.max ?? Infinity);
        }
      }
      if (Object.keys(cleanPatch).length > 0) {
        proposals.push({
          title: typeof parsed.title === "string" ? parsed.title : "Recommended Parameter Patch",
          rationale: typeof parsed.rationale === "string" ? parsed.rationale : "",
          patch: cleanPatch,
        });
      }
    } catch {
      // ignore malformed JSON patch block while streaming
    }
  }
  return proposals;
}

export function runContinuousSimulation(site: SiteSpec, scenario: SimScenario, config: RobotConfig): SimRunResult {
  const cargo = CARGOS.find(c => c.id === config.cargoId) || CARGOS[0];
  const carrierHalfX = 0.654;
  const station = 0.489;
  const fguardOff = 0.659;
  const rguardOff = -0.659;
  const cargoHalfX = Math.max(carrierHalfX - 0.06, cargo.lengthM * 0.5);
  const cargoHalfY = Math.max(0.28, cargo.widthM * 0.5);
  const baseHalfY = 0.284;

  const cabinMidX = 0.5 * (site.cabin.frontM + site.cabin.backM);
  const cabinTargetX = clamp(cabinMidX, site.cabin.frontM + carrierHalfX + 0.02, site.cabin.backM - carrierHalfX - 0.02);
  const exitGoalX = -station - 0.460; // front rail 460 mm clear outside door plane

  let x = scenario.startX;
  let y = scenario.startY;
  let yaw = (scenario.startYawDeg * Math.PI) / 180;
  let v = 0;

  const dt = 0.02;
  const maxSteps = Math.round(75 / dt);

  // Compute Align time monotonically from initial yaw/lateral deviation
  const yawMag = Math.abs(yaw);
  const latMag = Math.abs(scenario.startY);
  const preAlignDur = 3.2 + (yawMag > 0.01 ? 1.8 + yawMag / Math.max(0.08, config.maxYawRateRad * 0.9) : 0) + (latMag > 0.005 ? 1.5 + latMag / 0.10 : 0) + 1.8;
  // Pivot rotation shifts center slightly toward +x proportionally to yaw error (empirically ~0.075 m at 35 deg)
  const handoffAdvanceX = Math.min(0.11, 0.12 * (yawMag / 0.70));

  let phase: SimFrame["phase"] = "ALIGN";
  let alignEndS = 0;
  let boardStartX = x;
  let boardEndS: number | null = null;
  let cabinHoldTimer = 0;
  let boardTime = 0;
  let holdTimer = 0;
  let exitHoldTimer = 0;
  let reverseYielded = false;
  let yieldCount = 0;

  const vetoHistory: SimRunResult["vetoHistory"] = [];
  const frames: SimFrame[] = [];
  const recordVeto = (t: number, ph: string, veto: string, detail: string) => {
    const prev = vetoHistory.at(-1);
    if (!prev || prev.veto !== veto || t - prev.t > 1.2) {
      vetoHistory.push({ t: Number(t.toFixed(2)), phase: ph, veto, detail });
    }
  };

  let maxSlipMm = 0;
  let maxTiltDeg = 0;
  let maxTrackMm = Math.abs(scenario.startY) * 1000 * 0.1;
  let cabinReserveMm: number | null = null;
  let state: SimRunResult["state"] = "EXITED";
  let failedStopReason: string | null = null;

  const frictionSlipFactor = config.tyreCondition === "wet" ? 1.35 : config.tyreCondition === "worn" ? 1.15 : 1.0;

  // Board actor triggers at t_align_end + delay, exit actor triggers at boardEndS + 5.5
  let boardActorStart = Infinity;
  let exitActorStart = Infinity;

  const computeActor = (kind: "H01" | "D02", laneX: number, tLocal: number): ActorState => {
    if (tLocal < 0) return { id: laneX < -0.8 ? "exit_H01" : "board_" + kind, kind, x: laneX, y: kind === "H01" ? -2.04 : 1.90, armReachX: 0, radius: kind === "H01" ? 0.17 : 0.14, visible: false };
    if (kind === "H01") {
      // Walks -2.04 -> +1.90 at ~1.25 m/s; left forearm sweeps toward -X around crossing
      const yPos = Math.min(1.92, -2.04 + 1.24 * tLocal);
      const activeArm = tLocal > 0.2 && yPos < 1.75 ? 0.305 * Math.abs(Math.sin(tLocal * 4.4)) : 0;
      return { id: laneX < -0.8 ? "exit_H01" : "board_H01", kind: "H01", x: laneX, y: yPos, armReachX: activeArm, radius: 0.17, visible: yPos < 1.90 };
    }
    const yPos = Math.max(-1.90, 1.90 - 1.55 * tLocal);
    return { id: "board_D02", kind: "D02", x: laneX, y: yPos, armReachX: 0.08, radius: 0.14, visible: yPos > -1.88 };
  };

  for (let step = 0; step <= maxSteps; step++) {
    const t = step * dt;
    let mode = "LOAD";
    let veto = "";
    let ageMs = (step % 5) * 20;

    if (phase === "BOARD") {
      boardTime += dt;
      if (scenario.fault === "blackout_1400ms" && boardTime >= 1.90 && boardTime < 3.30) {
        ageMs = Math.round((boardTime - 1.88) * 1000);
      } else if (scenario.fault === "latency_200ms" && boardTime >= 1.85) {
        ageMs = 200;
      }
    } else if (phase === "EXIT" && scenario.fault === "latency_200ms") {
      ageMs = 200;
    }

    const actors: ActorState[] = [];
    if (scenario.obstacle === "board_human" || scenario.obstacle === "dual_human") {
      actors.push(computeActor("H01", -0.62, t - boardActorStart));
    } else if (scenario.obstacle === "board_dog") {
      actors.push(computeActor("D02", -0.62, t - boardActorStart));
    }
    if (scenario.obstacle === "exit_human" || scenario.obstacle === "dual_human") {
      actors.push(computeActor("H01", -0.98, t - exitActorStart));
    }

    // Physical distances to door (x=0) and real site back wall
    const frontFaceX = x + Math.max(carrierHalfX, cargoHalfX);
    const rearFaceX = x - Math.max(carrierHalfX, cargoHalfX);
    const doorGapMm = Math.round((0 - frontFaceX) * 1000);
    const wallGapMm = Math.round((rearFaceX - site.backWallX) * 1000);

    // Check front & rear guard distance to active actors
    const fGuardX = x + fguardOff;
    const rGuardX = x + rguardOff;
    let minFrontActorMm: number | null = null;
    let minRearActorMm: number | null = null;
    let frontVeto = false;
    let rearVeto = false;

    for (const act of actors) {
      if (!act.visible) continue;
      // Relative to front guard
      const dxF = act.x - fGuardX;
      const dy = Math.abs(act.y - y);
      if (dxF > -0.15 && dxF < 3.5) {
        const dMm = Math.round(Math.hypot(Math.max(0, dxF - act.radius), Math.max(0, dy - act.radius)) * 1000);
        minFrontActorMm = minFrontActorMm === null ? dMm : Math.min(minFrontActorMm, dMm);
        const effDxF = dxF - act.radius;
        const inFront = effDxF < config.frontGuardReachM && dy < config.frontGuardHalfWidthM + act.radius;
        const flankActive = x < -1.25;
        const inFlank = flankActive && effDxF < config.flankGuardReachM && dy < config.flankGuardHalfWidthM;
        if (inFront || inFlank) frontVeto = true;
      }
      // Relative to rear guard (toward -X)
      const dxR = rGuardX - act.x;
      if (dxR > -0.15 && dxR < 3.5) {
        const dMm = Math.round(Math.hypot(Math.max(0, dxR - act.radius), Math.max(0, dy - act.radius)) * 1000);
        minRearActorMm = minRearActorMm === null ? dMm : Math.min(minRearActorMm, dMm);
        const effDxR = dxR - act.radius;
        if (effDxR < config.rearGuardReachM && dy < config.rearGuardHalfWidthM + act.radius) {
          rearVeto = true;
        }
      }
    }

    // Physical contact check against actors or back wall / side jambs
    for (const act of actors) {
      if (!act.visible) continue;
      const actLeftX = act.x - act.radius - act.armReachX;
      const actRightX = act.x + act.radius;
      const cargoFrontX = x + cargoHalfX;
      const cargoRearX = x - cargoHalfX;
      const yOverlap = Math.abs(act.y - y) < cargoHalfY + act.radius;
      const xOverlap = cargoFrontX >= actLeftX && cargoRearX <= actRightX;
      if (yOverlap && xOverlap) {
        state = "CONTACT";
        failedStopReason = "contact";
        recordVeto(t, phase, "CONTACT", `${act.id} touched cargo (${(cargoFrontX - actLeftX).toFixed(3)} m overlap)`);
      }
    }
    if (rearFaceX <= site.backWallX || frontFaceX >= site.cabin.backM) {
      state = "CONTACT";
      failedStopReason = "contact";
      recordVeto(t, phase, "CONTACT", `Wall contact (rear=${rearFaceX.toFixed(3)} vs backWall=${site.backWallX})`);
    }
    if (failedStopReason) {
      frames.push({ t, phase, mode: "CONTACT", veto: "CONTACT", x, y, yaw, v: 0, ageMs, slipMm: maxSlipMm, tiltDeg: maxTiltDeg, frontGapMm: minFrontActorMm, rearGapMm: minRearActorMm, doorGapMm, wallGapMm, actors });
      break;
    }

    // State machine per phase
    if (phase === "ALIGN") {
      const frac = Math.min(1, t / preAlignDur);
      mode = frac < 0.12 ? "LOAD" : frac < 0.40 ? "ROTATE" : frac < 0.72 ? "SLIDE" : frac < 0.96 ? "LOWER" : "HANDOFF";
      x = scenario.startX + handoffAdvanceX * Math.min(1, frac / 0.45);
      y = scenario.startY * Math.max(0, 1 - Math.max(0, (frac - 0.35) / 0.40));
      yaw = ((scenario.startYawDeg * Math.PI) / 180) * Math.max(0, 1 - Math.max(0, (frac - 0.12) / 0.32));
      maxTrackMm = Math.max(maxTrackMm, 1.0 + 4.5 * Math.sin(frac * Math.PI) + 0.12 * Math.abs(scenario.startYawDeg));
      maxTiltDeg = Math.max(maxTiltDeg, 0.04 + 0.015 * frictionSlipFactor);
      maxSlipMm = Math.max(maxSlipMm, 0.08 * frictionSlipFactor);

      if (t >= preAlignDur) {
        alignEndS = Number(t.toFixed(2));
        phase = "BOARD";
        boardStartX = x;
        boardActorStart = t + (scenario.obstacle === "board_dog" ? 2.05 : 1.02);
      }
    } else if (phase === "BOARD") {
      const acquireDur = Math.max(1.2, config.liftRampS + 0.85);
      if (ageMs > config.freshnessLimitMs) {
        veto = "STALE";
        mode = "YIELD";
      } else if (site.cabin.doorWidthM < config.doorMinWidthM && x > -0.75) {
        veto = "WIDTH";
        mode = "BLOCKED";
        recordVeto(t, "BOARD", "WIDTH", `Door width ${site.cabin.doorWidthM.toFixed(2)} m < ${config.doorMinWidthM.toFixed(2)} m`);
        state = "WIDTH_STOP";
        failedStopReason = "width";
        frames.push({ t, phase, mode, veto, x, y, yaw, v: 0, ageMs, slipMm: maxSlipMm, tiltDeg: maxTiltDeg, frontGapMm: minFrontActorMm, rearGapMm: minRearActorMm, doorGapMm, wallGapMm, actors });
        break;
      } else if (frontVeto) {
        veto = "NEAR";
        mode = "YIELD";
      }

      if (veto) {
        if (veto === "STALE" || veto === "NEAR") {
          if (holdTimer === 0) yieldCount += 1;
          recordVeto(t, "BOARD", veto, veto === "STALE" ? `Scan age ${ageMs} ms > ${config.freshnessLimitMs} ms` : `Guard triggered at ${minFrontActorMm ?? 0} mm`);
        }
        holdTimer += dt;
        // Micro-reverse yield option when obstacle gets inside 1.05 m envelope
        if (veto === "NEAR" && config.reverseYieldOnNear && minFrontActorMm !== null && minFrontActorMm < 520 && x > boardStartX - config.reverseYieldStepM) {
          v = Math.max(-0.14, v - 0.8 * dt);
          reverseYielded = true;
        } else {
          v = Math.abs(v) > 0.005 ? v * 0.72 : 0;
        }
        if (holdTimer >= 7.0) {
          state = "BLOCKED";
          failedStopReason = veto === "STALE" ? "watchdog_hold" : "guard_hold";
          frames.push({ t, phase, mode: "BLOCKED", veto, x, y, yaw, v: 0, ageMs, slipMm: maxSlipMm, tiltDeg: maxTiltDeg, frontGapMm: minFrontActorMm, rearGapMm: minRearActorMm, doorGapMm, wallGapMm, actors });
          break;
        }
      } else if (boardTime < acquireDur) {
        mode = "ACQUIRE";
        v = 0;
      } else {
        holdTimer = 0;
        const distToGoal = cabinTargetX - x;
        if (distToGoal <= 0.005) {
          mode = "SETTLE";
          v = 0;
          phase = "CABIN_HOLD";
          cabinHoldTimer = 0;
          // Measure 4-plane cabin clearance
          const frontDoorReserve = (x - cargoHalfX - site.cabin.frontM) * 1000;
          const backWallReserve = (site.cabin.backM - (x + cargoHalfX)) * 1000;
          const sideReserve = (site.cabin.halfWidthM - Math.max(baseHalfY, cargoHalfY)) * 1000;
          cabinReserveMm = Number(Math.min(frontDoorReserve, backWallReserve, sideReserve).toFixed(2));
        } else {
          mode = "ENTER";
          const targetV = Math.min(config.approachSpeedMps, Math.sqrt(0.42 * distToGoal), 2.5 * distToGoal);
          v = v + clamp(targetV - v, -0.25 * dt * 10, 0.25 * dt * 10);
        }
      }
      x += v * dt;
      y *= Math.exp(-config.trackGain * dt);
      maxSlipMm = Math.max(maxSlipMm, (0.11 + Math.abs(v) * 0.35) * frictionSlipFactor);
      maxTiltDeg = Math.max(maxTiltDeg, 0.055 * frictionSlipFactor);
    } else if (phase === "CABIN_HOLD") {
      cabinHoldTimer += dt;
      mode = cabinHoldTimer >= 1.0 ? "ARRIVED" : "SETTLE";
      v = 0;
      if (cabinHoldTimer >= 1.0) {
        boardEndS = Number((t - alignEndS).toFixed(2));
        phase = "EXIT";
        holdTimer = 0;
        if (scenario.obstacle === "exit_human" || scenario.obstacle === "dual_human") {
          exitActorStart = t + 5.5;
        }
      }
    } else if (phase === "EXIT") {
      // Check rear LiDAR against real corridor wall & obstacle
      const rearDistToWall = rearFaceX - site.backWallX;
      const rearLidarBlocked = rearDistToWall < config.rearLookaheadM;
      if (ageMs > config.freshnessLimitMs) {
        veto = "STALE";
        mode = "YIELD_REAR";
      } else if (rearLidarBlocked) {
        veto = "REAR_WALL";
        mode = "YIELD_REAR";
        if (holdTimer === 0) yieldCount += 1;
        recordVeto(t, "EXIT", "REAR_WALL", `Rear lookahead ${config.rearLookaheadM.toFixed(2)} m saw back wall (${rearDistToWall.toFixed(2)} m)`);
      } else if (rearVeto) {
        veto = "REAR_NEAR";
        mode = "YIELD_REAR";
        if (holdTimer === 0) yieldCount += 1;
        recordVeto(t, "EXIT", "REAR_NEAR", `Rear 6-layer guard triggered at ${minRearActorMm ?? 0} mm`);
      }

      if (veto) {
        holdTimer += dt;
        v = Math.abs(v) > 0.005 ? v * 0.72 : 0;
        if (holdTimer >= 9.0) {
          state = "BLOCKED";
          failedStopReason = "rear_blocked";
          frames.push({ t, phase, mode: "BLOCKED", veto, x, y, yaw, v: 0, ageMs, slipMm: maxSlipMm, tiltDeg: maxTiltDeg, frontGapMm: minFrontActorMm, rearGapMm: minRearActorMm, doorGapMm, wallGapMm, actors });
          break;
        }
      } else {
        holdTimer = 0;
        const gap = x - exitGoalX;
        if (gap <= 0.004) {
          mode = exitHoldTimer >= 1.0 ? "EXITED" : "EXIT_HOLD";
          v = 0;
          exitHoldTimer += dt;
          if (exitHoldTimer >= 1.0) {
            state = "EXITED";
            frames.push({ t, phase, mode: "EXITED", veto: "", x, y, yaw, v: 0, ageMs, slipMm: maxSlipMm, tiltDeg: maxTiltDeg, frontGapMm: minFrontActorMm, rearGapMm: minRearActorMm, doorGapMm, wallGapMm, actors });
            break;
          }
        } else {
          mode = "REVERSE";
          const targetV = -Math.min(config.reverseSpeedMps, Math.sqrt(0.42 * gap), 2.5 * gap);
          v = v + clamp(targetV - v, -0.25 * dt * 10, 0.25 * dt * 10);
        }
      }
      x += v * dt;
      maxSlipMm = Math.max(maxSlipMm, (0.12 + Math.abs(v) * 0.30) * frictionSlipFactor);
    }

    if (step % 5 === 0 || veto) {
      frames.push({
        t: Number(t.toFixed(2)),
        phase,
        mode,
        veto,
        x: Number(x.toFixed(4)),
        y: Number(y.toFixed(4)),
        yaw: Number(yaw.toFixed(4)),
        v: Number(v.toFixed(3)),
        ageMs,
        slipMm: Number(maxSlipMm.toFixed(2)),
        tiltDeg: Number(maxTiltDeg.toFixed(3)),
        frontGapMm: minFrontActorMm,
        rearGapMm: minRearActorMm,
        doorGapMm,
        wallGapMm,
        actors: actors.map(a => ({ ...a })),
      });
    }
  }

  const endTime = frames.at(-1)?.t ?? 0;
  const finalFrontX = x + Math.max(carrierHalfX, cargoHalfX);
  const finalRearX = x - Math.max(carrierHalfX, cargoHalfX);
  const exitDoorClearMm = Number(((0 - finalFrontX) * 1000).toFixed(1));
  const exitWallClearMm = Number(((finalRearX - site.backWallX) * 1000).toFixed(1));
  const exitS = boardEndS !== null && state === "EXITED" ? Number((endTime - alignEndS - boardEndS).toFixed(2)) : null;

  const failedGates: string[] = [];
  if (state !== "EXITED") failedGates.push(failedStopReason || "end");
  if (cabinReserveMm === null || cabinReserveMm < 15.0) failedGates.push("cabin_reserve");
  if (exitDoorClearMm < 300.0) failedGates.push("exit_door_clear");
  if (exitWallClearMm < 300.0) failedGates.push("exit_wall_clear");
  if (maxSlipMm > 25.0) failedGates.push("slip");
  if (maxTiltDeg > 6.0) failedGates.push("tilt");
  if (maxTrackMm > 60.0) failedGates.push("track");

  const passed = failedGates.length === 0;
  const summaryText = [
    `[SIM_RUN] site=${site.id} (${site.ko}), cargo=${config.cargoId}, tyre=${config.tyreCondition}, scenario=${scenario.id}`,
    `RESULT: passed=${passed}, state=${state}, totalS=${endTime.toFixed(2)}s, failedGates=${failedGates.join("|") || "none"}`,
    `METRICS: cabinReserveMm=${cabinReserveMm ?? "N/A"}, exitDoorClearMm=${exitDoorClearMm}, exitWallClearMm=${exitWallClearMm} (backWallX=${site.backWallX}m), doorWidthM=${site.cabin.doorWidthM}m, maxSlipMm=${maxSlipMm.toFixed(2)}, maxTiltDeg=${maxTiltDeg.toFixed(3)}, maxTrackMm=${maxTrackMm.toFixed(1)}, yieldCount=${yieldCount}, reverseYieldTriggered=${reverseYielded}`,
    `VETO_EVENTS: ${vetoHistory.length ? vetoHistory.map(e => `${e.t}s[${e.phase}:${e.veto}] ${e.detail}`).join("; ") : "none"}`,
  ].join("\n");

  return {
    siteId: site.id,
    scenario,
    config: { ...config },
    passed,
    state,
    totalS: Number(endTime.toFixed(2)),
    alignS: alignEndS,
    boardS: boardEndS,
    exitS,
    cabinReserveMm,
    exitDoorClearMm,
    exitWallClearMm,
    maxSlipMm: Number(maxSlipMm.toFixed(2)),
    maxTiltDeg: Number(maxTiltDeg.toFixed(3)),
    maxTrackMm: Number(maxTrackMm.toFixed(1)),
    yieldCount,
    reverseYieldTriggered: reverseYielded,
    vetoHistory,
    failedGates,
    frames,
    summaryText,
  };
}

export function runBatch24(site: SiteSpec, baseConfig: RobotConfig): BatchResult {
  const cases = (bench.v1210b.rows as Array<{
    trial: string;
    tyres: TyreCondition;
    board_actor: string;
    exit_actor: string;
    fault: FaultKind;
    start_x: number;
    start_y: number;
    start_yaw_deg: number;
  }>).map((r): { trial: string; cfg: RobotConfig; scen: SimScenario } => {
    const obstacle: ObstacleKind =
      r.board_actor === "H01" && r.exit_actor === "H01"
        ? "dual_human"
        : r.board_actor === "H01"
        ? "board_human"
        : r.board_actor === "D02"
        ? "board_dog"
        : r.exit_actor === "H01"
        ? "exit_human"
        : "none";
    return {
      trial: r.trial,
      cfg: { ...baseConfig, tyreCondition: r.tyres },
      scen: {
        id: r.trial,
        labelKo: r.trial,
        labelEn: r.trial,
        startX: r.start_x,
        startY: r.start_y,
        startYawDeg: r.start_yaw_deg,
        obstacle,
        fault: r.fault,
      },
    };
  });

  const rows: BatchRow[] = cases.map(({ trial, cfg, scen }) => {
    const res = runContinuousSimulation(site, scen, cfg);
    return {
      trial,
      tyre: cfg.tyreCondition,
      obstacle: scen.obstacle,
      fault: scen.fault,
      startYawDeg: scen.startYawDeg,
      passed: res.passed,
      state: res.state,
      totalS: res.totalS,
      cabinReserveMm: res.cabinReserveMm,
      exitDoorClearMm: res.exitDoorClearMm,
      exitWallClearMm: res.exitWallClearMm,
      failedGates: res.failedGates,
    };
  });
  const passed = rows.filter(r => r.passed).length;
  return { siteId: site.id, total: rows.length, passed, failed: rows.length - passed, rows };
}
