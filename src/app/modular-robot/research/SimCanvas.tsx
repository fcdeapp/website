"use client";

import { useEffect, useRef } from "react";
import { CARGOS, type RobotConfig, type SimFrame, type SimRunResult, type SiteSpec } from "./simEngine";
import s from "./research.module.css";

interface Props {
  site: SiteSpec;
  result: SimRunResult;
  config: RobotConfig;
  frameIdx: number;
  en: boolean;
}

export default function SimCanvas({ site, result, config, frameIdx, en }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame: SimFrame = result.frames[Math.min(frameIdx, Math.max(0, result.frames.length - 1))] || {
    t: 0,
    phase: "ALIGN",
    mode: "LOAD",
    veto: "",
    x: result.scenario.startX,
    y: result.scenario.startY,
    yaw: (result.scenario.startYawDeg * Math.PI) / 180,
    v: 0,
    ageMs: 0,
    slipMm: 0,
    tiltDeg: 0,
    frontGapMm: null,
    rearGapMm: null,
    doorGapMm: 0,
    wallGapMm: 0,
    actors: [],
  };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 720;
    const h = canvas.clientHeight || 340;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#f9fafb";
    ctx.fillRect(0, 0, w, h);

    // Coordinate map: x in [minX, maxX], y in [-2.35, 2.35]
    const minX = Math.min(-3.45, site.backWallX - 0.35);
    const maxX = Math.max(2.35, site.cabin.backM + 0.40);
    const spanX = maxX - minX;
    const padX = 28;
    const scale = Math.min((w - padX * 2) / spanX, (h - 54) / 4.4);
    const cx = (wx: number) => padX + (wx - minX) * scale;
    const cy = (wy: number) => h * 0.52 - wy * scale;

    // Subtle 0.5 m engineering grid
    ctx.strokeStyle = "#eef0f3";
    ctx.lineWidth = 1;
    for (let gx = Math.ceil(minX * 2) / 2; gx <= maxX; gx += 0.5) {
      ctx.beginPath();
      ctx.moveTo(cx(gx), 26);
      ctx.lineTo(cx(gx), h - 18);
      ctx.stroke();
    }
    for (let gy = -2.0; gy <= 2.0; gy += 0.5) {
      ctx.beginPath();
      ctx.moveTo(cx(minX), cy(gy));
      ctx.lineTo(cx(maxX), cy(gy));
      ctx.stroke();
    }

    // Centerline corridor guide
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(cx(site.backWallX), cy(0));
    ctx.lineTo(cx(site.cabin.backM), cy(0));
    ctx.stroke();
    ctx.setLineDash([]);

    // Elevator cabin interior & 15 mm door plane reserve zone
    const cabX0 = cx(site.cabin.frontM);
    const cabX1 = cx(site.cabin.backM);
    const cabY0 = cy(site.cabin.halfWidthM);
    const cabY1 = cy(-site.cabin.halfWidthM);
    ctx.fillStyle = "rgba(13, 148, 136, 0.06)";
    ctx.fillRect(cabX0, cabY0, cabX1 - cabX0, cabY1 - cabY0);
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cabX0, cabY0, cabX1 - cabX0, cabY1 - cabY0);

    // Door opening jambs at x = 0
    const jambHalf = site.cabin.doorWidthM * 0.5;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(cx(-0.02), cy(1.35), 4, cy(jambHalf) - cy(1.35));
    ctx.fillRect(cx(-0.02), cy(-jambHalf), 4, cy(-1.35) - cy(-jambHalf));

    // Real opposite corridor back wall
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx(site.backWallX - 0.14), cy(2.15), 0.14 * scale, cy(-2.15) - cy(2.15));
    ctx.fillStyle = "#475569";
    ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`WALL ${site.backWallX.toFixed(2)}m`, cx(site.backWallX - 0.12), cy(1.88));
    ctx.fillText(`DOOR ${(site.cabin.doorWidthM * 1000).toFixed(0)}mm`, cx(0.05), cy(site.cabin.halfWidthM + 0.18));

    // Obstacle boxes from site NPZ (landing trim)
    ctx.fillStyle = "rgba(100, 116, 139, 0.25)";
    for (const ob of site.obstacles) {
      if (ob.x1 < minX || ob.x0 > maxX || ob.y1 < -2.1 || ob.y0 > 2.1 || ob.z1 < 0.08) continue;
      if (ob.x1 - ob.x0 > 4.0) continue;
      ctx.fillRect(cx(ob.x0), cy(ob.y1), Math.max(2, (ob.x1 - ob.x0) * scale), Math.max(2, (ob.y0 - ob.y1) * scale));
    }

    // Trajectory breadcrumb trace up to frameIdx
    ctx.strokeStyle = "#0d9488";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const limit = Math.min(frameIdx, result.frames.length - 1);
    for (let i = 0; i <= limit; i++) {
      const f = result.frames[i];
      if (i === 0) ctx.moveTo(cx(f.x), cy(f.y));
      else ctx.lineTo(cx(f.x), cy(f.y));
    }
    ctx.stroke();

    // Front & rear guard envelopes (moving with robot)
    const drawGuard = (reachX: number, halfW: number, dir: 1 | -1, activeColor: string) => {
      ctx.save();
      ctx.translate(cx(frame.x + dir * 0.659), cy(frame.y));
      ctx.rotate(-frame.yaw);
      ctx.fillStyle = activeColor;
      ctx.strokeStyle = frame.veto ? "#dc2626" : "#0284c7";
      ctx.lineWidth = 1;
      const gx = dir === 1 ? 0 : -reachX * scale;
      ctx.fillRect(gx, -halfW * scale, reachX * scale, halfW * 2 * scale);
      ctx.strokeRect(gx, -halfW * scale, reachX * scale, halfW * 2 * scale);
      ctx.restore();
    };
    if (frame.phase === "BOARD") {
      drawGuard(config.frontGuardReachM, config.frontGuardHalfWidthM, 1, frame.veto === "NEAR" ? "rgba(220,38,38,0.16)" : "rgba(2,132,199,0.09)");
      if (frame.x < -1.25) {
        drawGuard(config.flankGuardReachM, config.flankGuardHalfWidthM, 1, "rgba(245,158,11,0.07)");
      }
    } else if (frame.phase === "EXIT") {
      drawGuard(config.rearGuardReachM, config.rearGuardHalfWidthM, -1, frame.veto.startsWith("REAR") ? "rgba(220,38,38,0.16)" : "rgba(13,148,136,0.09)");
    }

    // Carrier & Cargo rectangle
    const cargo = CARGOS.find(c => c.id === config.cargoId) || CARGOS[0];
    ctx.save();
    ctx.translate(cx(frame.x), cy(frame.y));
    ctx.rotate(-frame.yaw);
    const chW = 1.308 * scale;
    const chH = 0.568 * scale;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-chW / 2, -chH / 2, chW, chH);
    const cW = cargo.lengthM * scale;
    const cH = cargo.widthM * scale;
    ctx.fillStyle = frame.mode === "CONTACT" ? "#dc2626" : frame.veto ? "#f59e0b" : "#0f766e";
    ctx.fillRect(-cW / 2, -cH / 2, cW, cH);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-cW / 2, -cH / 2, cW, cH);
    // Direction chevron
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(chW / 2 - 4, 0);
    ctx.lineTo(chW / 2 - 12, -5);
    ctx.lineTo(chW / 2 - 12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Dynamic crossing actors
    for (const act of frame.actors) {
      if (!act.visible) continue;
      const ax = cx(act.x);
      const ay = cy(act.y);
      ctx.fillStyle = act.kind === "H01" ? "#e11d48" : "#d97706";
      ctx.beginPath();
      ctx.arc(ax, ay, Math.max(4, act.radius * scale), 0, Math.PI * 2);
      ctx.fill();
      if (act.armReachX > 0.02) {
        ctx.strokeStyle = "rgba(225, 29, 72, 0.55)";
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.arc(ax - act.armReachX * 0.5 * scale, ay, (act.radius + act.armReachX * 0.5) * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = "#111827";
      ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(act.kind, ax + 6, ay - 6);
    }

    // Top-left live HUD caption
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
    const vetoTxt = frame.veto ? ` | VETO: ${frame.veto}` : "";
    ctx.fillText(
      `t=${frame.t.toFixed(2)}s | ${frame.phase}:${frame.mode}${vetoTxt} | age=${frame.ageMs}ms | door=${frame.doorGapMm}mm wall=${frame.wallGapMm}mm`,
      12,
      16
    );
    ctx.fillStyle = "#64748b";
    ctx.font = "500 10px system-ui, sans-serif";
    ctx.fillText(
      en ? `Real corridor geometry (${site.en}) · Continuous single-scene closed-loop replay` : `실측 모델 단지(${site.ko}) · 리셋 없는 연속 폐루프 재생`,
      12,
      h - 6
    );
  }, [site, result, config, frameIdx, frame, en]);

  return (
    <div className={s.canvasWrap}>
      <canvas ref={ref} className={s.canvas} />
    </div>
  );
}
