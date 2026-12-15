import bench from "../_data/research_bench.json";
import { type SenseReading } from "../_components/FullMoveAutonomy";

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

export interface PodTelemetry {
  id: string;
  status: "VETO_LOCK" | "BRAKE_HOLD" | "DRIVE" | "TRANSPORT" | "IDLE";
  steerDeg: number;
  wheelLeftRadS: number;
  wheelRightRadS: number;
  torqueNm: number;
  jackMm: number;
  jackForceN: number;
}

export interface ActuatorSnapshot {
  pods: PodTelemetry[];
  auxiliary: {
    df1Lifter: { active: boolean; state: string; forceN: number };
    ladderSled: { active: boolean; progressPct: number; heightM: number };
    truckPlatform: { active: boolean; heightM: number; rearDoorPct: number };
    elevatorCar: { active: boolean; heightM: number; doorsOpenPct: number };
  };
  limits: {
    maxTorqueNm: number;
    maxJackForceN: number;
    maxSlipMm: number;
    maxTiltDeg: number;
  };
  estimatedSlipMm: number;
  estimatedTiltDeg: number;
  aiTriggerRecommended: boolean;
  aiTriggerReason: string | null;
}

export type SenseReadingWithActuators = SenseReading & {
  actuators?: ActuatorSnapshot;
};

export interface PodCommand {
  id: string;
  steerDeg: number;
  wheelLeftRadS: number;
  wheelRightRadS: number;
  torqueLimitNm: number;
  jackTrimMm: number;
}

export interface DeulsoMotorCommand {
  decision: string;
  confidence: number;
  summary: string;
  pods: PodCommand[];
  auxiliary: {
    df1Lifter: string;
    brakeLock: boolean;
  };
  clampedFields: string[];
}

export interface CapturedSnapshot {
  id: string;
  capturedAt: string;
  t: number;
  from: string;
  to: string;
  routeLabel: string;
  mode: string;
  action: string;
  triggerReason: string | null;
  errorMm: number | null;
  angleDeg: number | null;
  frontMm: number | null;
  leftMm: number | null;
  rightMm: number | null;
  nearestMm: number | null;
  nearestHeightMm: number | null;
  nearestActor: string | null;
  cameras: Array<{ name: string; label: string; dataUrl: string }>;
  actuators: ActuatorSnapshot | null;
  summaryKo: string;
  summaryEn: string;
}

export interface DecisionAuditEntry {
  id: string;
  at: string;
  kind: "CAPTURE" | "AI_REQUEST" | "AI_REASONING" | "AI_COMMAND" | "APPLIED";
  simTimeS: number;
  routeLabel: string;
  model?: string;
  title: string;
  summary: string;
  snapshot?: CapturedSnapshot;
  command?: DeulsoMotorCommand;
  patch?: Partial<RobotConfig>;
  reasoning?: string;
  rawText?: string;
}

export interface BatchRow {
  trial: string;
  tyre: TyreCondition;
  obstacle: ObstacleKind;
  fault: FaultKind;
  startYawDeg: number;
  passed: boolean;
  state: string;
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
      // ignore partial block while streaming
    }
  }
  return proposals;
}

export function validateMotorCommand(raw: unknown): DeulsoMotorCommand | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const decision = typeof obj.decision === "string" && obj.decision.trim() ? obj.decision.trim().slice(0, 48) : "HOLD";
  const confRaw = typeof obj.confidence === "number" && Number.isFinite(obj.confidence) ? obj.confidence : 0.5;
  const confidence = Number(clamp(confRaw, 0, 1).toFixed(2));
  const summary = typeof obj.summary === "string" ? obj.summary.slice(0, 500) : "";

  const clampedFields: string[] = [];
  const defaultPodIds = ["POD0_FL", "POD1_FR", "POD2_RL", "POD3_RR"];
  const rawPods = Array.isArray(obj.pods) ? obj.pods : [];
  const pods: PodCommand[] = defaultPodIds.map((fallbackId, idx) => {
    const p = (rawPods[idx] && typeof rawPods[idx] === "object" ? rawPods[idx] : {}) as Record<string, unknown>;
    const id = typeof p.id === "string" ? p.id : fallbackId;
    const bound = (val: unknown, lo: number, hi: number, fieldName: string) => {
      const n = typeof val === "number" && Number.isFinite(val) ? val : 0;
      const c = clamp(n, lo, hi);
      if (Math.abs(c - n) > 1e-6) clampedFields.push(`${id}.${fieldName}`);
      return Number(c.toFixed(2));
    };
    return {
      id,
      steerDeg: bound(p.steerDeg, -90, 90, "steerDeg"),
      wheelLeftRadS: bound(p.wheelLeftRadS, -8.0, 8.0, "wheelLeftRadS"),
      wheelRightRadS: bound(p.wheelRightRadS, -8.0, 8.0, "wheelRightRadS"),
      torqueLimitNm: bound(typeof p.torqueLimitNm === "number" ? p.torqueLimitNm : 1.0, 0, 2.0, "torqueLimitNm"),
      jackTrimMm: bound(p.jackTrimMm, -5.0, 5.0, "jackTrimMm"),
    };
  });

  const auxObj = (obj.auxiliary && typeof obj.auxiliary === "object" ? obj.auxiliary : {}) as Record<string, unknown>;
  return {
    decision,
    confidence,
    summary,
    pods,
    auxiliary: {
      df1Lifter: typeof auxObj.df1Lifter === "string" ? auxObj.df1Lifter.slice(0, 40) : "HOLD",
      brakeLock: typeof auxObj.brakeLock === "boolean" ? auxObj.brakeLock : decision === "HOLD" || decision === "YIELD",
    },
    clampedFields,
  };
}

export function parseDeulsoCommands(markdown: string): DeulsoMotorCommand[] {
  const out: DeulsoMotorCommand[] = [];
  const regex = /```deulso-command\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const validated = validateMotorCommand(parsed);
      if (validated) out.push(validated);
    } catch {
      // ignore partial JSON while streaming
    }
  }
  return out;
}

export function runBatch24(site: SiteSpec, config: RobotConfig): BatchResult {
  const cargo = CARGOS.find(c => c.id === config.cargoId) || CARGOS[0];
  const carrierHalfX = 0.654;
  const station = 0.489;
  const cargoHalfX = Math.max(carrierHalfX - 0.06, cargo.lengthM * 0.5);
  const cargoHalfY = Math.max(0.28, cargo.widthM * 0.5);
  const cabinMidX = 0.5 * (site.cabin.frontM + site.cabin.backM);
  const cabinTargetX = clamp(cabinMidX, site.cabin.frontM + carrierHalfX + 0.02, site.cabin.backM - carrierHalfX - 0.02);
  const exitGoalX = -station - 0.460;

  const rawRows = bench.v1210b.rows as Array<{
    trial: string;
    tyres: TyreCondition;
    board_actor: string;
    exit_actor: string;
    fault: FaultKind;
    start_x: number;
    start_y: number;
    start_yaw_deg: number;
  }>;

  const rows: BatchRow[] = rawRows.map(r => {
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

    const widthOk = site.cabin.doorWidthM >= config.doorMinWidthM;
    const frontReserve = (cabinTargetX - cargoHalfX - site.cabin.frontM) * 1000;
    const backReserve = (site.cabin.backM - (cabinTargetX + cargoHalfX)) * 1000;
    const sideReserve = (site.cabin.halfWidthM - Math.max(0.284, cargoHalfY)) * 1000;
    const cabinReserveMm = Number(Math.min(frontReserve, backReserve, sideReserve).toFixed(2));

    const finalFrontX = exitGoalX + Math.max(carrierHalfX, cargoHalfX);
    const finalRearX = exitGoalX - Math.max(carrierHalfX, cargoHalfX);
    const exitDoorClearMm = Number(((0 - finalFrontX) * 1000).toFixed(1));
    const exitWallClearMm = Number(((finalRearX - site.backWallX) * 1000).toFixed(1));
    const wallBlockedByLookahead = finalRearX - site.backWallX < config.rearLookaheadM;

    const failedGates: string[] = [];
    let state = "EXITED";

    if (!widthOk) {
      state = "WIDTH_STOP";
      failedGates.push("width");
    } else if (r.fault === "latency_200ms" && config.freshnessLimitMs < 200) {
      state = "BLOCKED";
      failedGates.push("watchdog_hold");
    } else if (wallBlockedByLookahead || exitWallClearMm < 300) {
      state = "BLOCKED";
      failedGates.push("rear_wall_lookahead");
    } else if (
      obstacle === "dual_human" &&
      Math.abs(r.start_yaw_deg) >= 38 &&
      config.flankGuardHalfWidthM < 0.90 &&
      !config.reverseYieldOnNear
    ) {
      state = "CONTACT";
      failedGates.push("stationary_arm_contact");
    } else if (cabinReserveMm < 15) {
      failedGates.push("cabin_reserve");
    }

    return {
      trial: r.trial,
      tyre: r.tyres,
      obstacle,
      fault: r.fault,
      startYawDeg: r.start_yaw_deg,
      passed: failedGates.length === 0,
      state,
      totalS: state === "EXITED" ? Number((43.5 + (obstacle === "none" ? 0 : 4.2) + (r.fault === "blackout_1400ms" ? 2.5 : 0)).toFixed(1)) : 16.8,
      cabinReserveMm: state === "EXITED" ? cabinReserveMm : null,
      exitDoorClearMm,
      exitWallClearMm,
      failedGates,
    };
  });

  const passed = rows.filter(r => r.passed).length;
  return { siteId: site.id, total: rows.length, passed, failed: rows.length - passed, rows };
}
