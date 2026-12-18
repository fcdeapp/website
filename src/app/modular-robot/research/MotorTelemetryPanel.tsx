"use client";

import { RotateCcw, ShieldAlert, Zap } from "lucide-react";
import type { ActuatorSnapshot, DeulsoMotorCommand } from "./simEngine";
import s from "./research.module.css";

interface Props {
  en: boolean;
  actuators?: ActuatorSnapshot | null;
  activeOverride: DeulsoMotorCommand | null;
  onClearOverride: () => void;
}

export default function MotorTelemetryPanel({ en, actuators, activeOverride, onClearOverride }: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  if (!actuators) return null;

  const { pods, auxiliary, limits, estimatedSlipMm, estimatedTiltDeg } = actuators;

  return (
    <section className={s.card} aria-label={t("모터 · 액추에이터 상태 모니터", "Motor & Actuator Telemetry Monitor")}>
      <div className={s.cardHead}>
        <div>
          <span className={s.eyebrow}>02 / ACTUATOR &amp; POD TELEMETRY</span>
          <h2>{t("모터 · 조향 · 리프트 잭 실시간 상태 모니터", "Per-Pod Motor, Steer & Actuator Telemetry")}</h2>
          <p className={s.muted}>
            {t(
              "4대 구동 포드(조향각 · 좌/우 휠 각속도 · 토크 · 리프트 하중)와 보조 구동기(DF-1 · 사다리 대차 · 트럭 리프트 · 승강기)를 실시간 추적합니다.",
              "Tracks all 4 drive pods (steer angle, L/R wheel rad/s, torque, jack force) plus auxiliary mechanisms (DF-1, ladder sled, truck platform, elevator)."
            )}
          </p>
        </div>
        <div className={s.telemetryBadges}>
          <span>{t("추정 밀림", "Est. slip")}: <strong>{estimatedSlipMm.toFixed(2)}</strong> / {limits.maxSlipMm} mm</span>
          <span>{t("추정 기울기", "Est. tilt")}: <strong>{estimatedTiltDeg.toFixed(2)}</strong> / {limits.maxTiltDeg}°</span>
        </div>
      </div>

      {activeOverride && (
        <div className={s.overrideBanner}>
          <div>
            <strong><Zap size={13} /> {t("AI 모터 명령 오버라이드 적용 중", "AI Motor Command Override Active")}: {activeOverride.decision}</strong>
            <p>{activeOverride.summary}</p>
          </div>
          <button type="button" className={s.chipBtn} onClick={onClearOverride}>
            <RotateCcw size={12} /> {t("오버라이드 해제", "Clear override")}
          </button>
        </div>
      )}

      <div className={s.podGrid}>
        {pods.map((pod, idx) => {
          const ov = activeOverride?.pods[idx];
          const displaySteer = ov ? ov.steerDeg : pod.steerDeg;
          const displayLeft = ov ? ov.wheelLeftRadS : pod.wheelLeftRadS;
          const displayRight = ov ? ov.wheelRightRadS : pod.wheelRightRadS;
          const displayTorque = ov ? ov.torqueLimitNm : Math.abs(pod.torqueNm);
          const torquePct = Math.min(100, Math.round((Math.abs(displayTorque) / limits.maxTorqueNm) * 100));
          const jackPct = Math.min(100, Math.round((pod.jackForceN / limits.maxJackForceN) * 100));
          const statusClass =
            pod.status === "VETO_LOCK" ? s.badgeFail : pod.status === "BRAKE_HOLD" ? s.badgeWarn : s.badgePass;

          return (
            <div key={pod.id} className={ov ? s.podCardOverride : s.podCard}>
              <div className={s.podHead}>
                <code>{pod.id}</code>
                <span className={statusClass} data-drive={!ov && pod.status === "DRIVE" ? "true" : undefined}>{ov ? `${activeOverride?.decision}` : pod.status}</span>
              </div>
              <dl className={s.podMetrics}>
                <div><dt>{t("조향각", "Steer")}</dt><dd>{displaySteer.toFixed(1)}°</dd></div>
                <div><dt>{t("좌/우 휠", "L/R rad/s")}</dt><dd>{displayLeft.toFixed(1)} / {displayRight.toFixed(1)}</dd></div>
                <div><dt>{t("잭 높이", "Jack mm")}</dt><dd>{(pod.jackMm + (ov?.jackTrimMm || 0)).toFixed(1)} mm</dd></div>
              </dl>
              <div className={s.barBlock}>
                <div className={s.barLabel}>
                  <span>{t("토크", "Torque")}</span>
                  <span>{ov ? `≤ ${displayTorque.toFixed(2)}` : pod.torqueNm.toFixed(2)} / ±{limits.maxTorqueNm.toFixed(1)} N·m</span>
                </div>
                <div className={s.barTrack}><div className={torquePct > 85 ? s.barWarn : s.barFill} style={{ width: `${torquePct}%` }} /></div>
              </div>
              <div className={s.barBlock}>
                <div className={s.barLabel}>
                  <span>{t("리프트 하중", "Jack Force")}</span>
                  <span>{pod.jackForceN.toFixed(0)} / {limits.maxJackForceN} N</span>
                </div>
                <div className={s.barTrack}><div className={jackPct > 85 ? s.barWarn : s.barFill} style={{ width: `${jackPct}%` }} /></div>
              </div>
            </div>
          );
        })}
      </div>

      <div className={s.auxStrip}>
        <div className={auxiliary.df1Lifter.active ? s.auxActive : s.auxIdle}>
          <small>DF-1 Lifter</small>
          <strong>{auxiliary.df1Lifter.state} · {auxiliary.df1Lifter.forceN} N</strong>
        </div>
        <div className={auxiliary.ladderSled.active ? s.auxActive : s.auxIdle}>
          <small>{t("사다리차 대차", "Ladder Sled")}</small>
          <strong>{auxiliary.ladderSled.progressPct}% · {auxiliary.ladderSled.heightM} m</strong>
        </div>
        <div className={auxiliary.truckPlatform.active ? s.auxActive : s.auxIdle}>
          <small>{t("트럭 리프트·후문", "Truck Lift / Door")}</small>
          <strong>{auxiliary.truckPlatform.heightM} m · {auxiliary.truckPlatform.rearDoorPct}%</strong>
        </div>
        <div className={auxiliary.elevatorCar.active ? s.auxActive : s.auxIdle}>
          <small>{t("승강기 칸·문", "Elevator Car")}</small>
          <strong>{auxiliary.elevatorCar.heightM} m · {t("열림", "Open")} {auxiliary.elevatorCar.doorsOpenPct}%</strong>
        </div>
      </div>

      {actuators.aiTriggerRecommended && (
        <div className={s.triggerHint}>
          <ShieldAlert size={14} />
          <span>
            {t(
              `현 시점(${actuators.aiTriggerReason})은 5카메라·센서·모터 상태를 AI에게 보내 제어 판단을 검증하기에 적합합니다.`,
              `Current state (${actuators.aiTriggerReason}) is recommended for multimodal camera+sensor+motor AI verification.`
            )}
          </span>
        </div>
      )}
    </section>
  );
}
