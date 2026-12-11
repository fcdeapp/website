"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import styles from "../../../styles/pages/Business.module.css";

/* Same soft ease-out the Abrody cards use. */
const EASE = [0.22, 1, 0.36, 1] as const;

type Pose = { x: number; y: number; rotate: number };
type Track = "silmo" | "daewanggorae";

const SHEETS: Record<Track, { src: string[]; ratio: number; mark: string; duration: number }> = {
  silmo: {
    src: ["social.01-1", "science.01-1", "social.02-1", "science.02-1", "social.03-1", "science.03-1"].map((n) => `/silmo/exam-previews/${n}.png`),
    ratio: 424 / 300,
    mark: "#7965AC",
    duration: 5.6,
  },
  daewanggorae: {
    src: ["medicine-2", "mdeet-2", "medicine-1", "mdeet-1"].map((n) => `/daewanggorae/exam-previews/${n}.png`),
    ratio: 764 / 540,
    mark: "#78BCE5",
    duration: 5.6,
  },
};

/* x/y are in % of the sheet's own size, so the shape holds at any width. */
const stacked = (i: number, n: number): Pose => ({
  x: (i - (n - 1) / 2) * 2.2,
  y: -i * 1.6,
  rotate: [-3, 2, -1.5, 2.5, -2, 1][i % 6],
});

/* Silmo: an arc fanned out from the middle, like a hand of papers. */
const fanned = (i: number, n: number): Pose => {
  const t = i - (n - 1) / 2;
  return { x: t * 58, y: Math.abs(t) * Math.abs(t) * 2.4, rotate: t * 7.5 };
};

/* Daewanggorae: dealt off the bundle to the right, each overlapping the last. */
const dealt = (i: number, n: number): Pose => {
  const t = i - (n - 1) / 2;
  return { x: t * 74, y: -t * 3 + (i % 2 ? 2 : -2), rotate: t * 3 - 1 };
};

const pct = (n: number) => `${n.toFixed(2)}%`;

function sheetMove(track: Track, i: number, n: number) {
  const { duration } = SHEETS[track];
  const rest = stacked(i, n);
  const out = track === "silmo" ? fanned(i, n) : dealt(i, n);
  // Silmo opens from the middle out; Daewanggorae deals from the bottom of the pile to the top.
  const order = track === "silmo" ? Math.abs(i - (n - 1) / 2) : i;
  const start = track === "silmo" ? 0.1 + order * 0.08 : 0.1 + order * 0.2;
  const hold = { ...out, y: out.y - 3, rotate: out.rotate + (i % 2 ? 1 : -1) };
  const home = 3.9 + (track === "silmo" ? (n - order) * 0.05 : (n - i) * 0.1);
  const frames: { pose: Pose; at: number; lift: number }[] = [
    { pose: rest, at: 0, lift: 1 },
    { pose: rest, at: start, lift: 1 },
    { pose: { ...out, y: out.y - 6 }, at: start + 0.55, lift: 1.06 },
    { pose: out, at: start + 0.95, lift: 1 },
    { pose: hold, at: home, lift: 1 },
    { pose: rest, at: home + 1.1, lift: 1 },
    { pose: rest, at: duration, lift: 1 },
  ];
  return {
    x: frames.map((f) => pct(f.pose.x)),
    y: frames.map((f) => pct(f.pose.y)),
    rotate: frames.map((f) => f.pose.rotate),
    scale: frames.map((f) => f.lift),
    transition: {
      duration,
      times: frames.map((f) => f.at / duration),
      ease: ["linear", EASE, "easeOut", "linear", [0.65, 0, 0.35, 1], "linear"],
    },
  };
}

/** A grading circle (Silmo) or a highlighter pass (Daewanggorae), drawn on the front sheet once it has landed. */
function Mark({ track }: { track: Track }) {
  const { mark, duration } = SHEETS[track];
  const t = (s: number) => s / duration;
  const draw = {
    pathLength: [0, 0, 1, 1, 0],
    opacity: [0, 1, 1, 1, 0],
    transition: { duration, times: [0, t(1.75), t(2.55), t(3.75), t(4.1)], ease: "easeInOut" },
  };
  return track === "silmo" ? (
    <svg className={styles.sheetMark} viewBox="0 0 100 141" aria-hidden="true">
      <motion.path d="M30 32 C14 30 10 46 18 55 C27 65 48 63 54 51 C60 39 50 27 33 29 C27 30 23 33 21 36"
        fill="none" stroke={mark} strokeWidth="3.2" strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={draw} />
    </svg>
  ) : (
    <svg className={styles.sheetMark} viewBox="0 0 100 141" aria-hidden="true">
      <motion.path d="M12 47 L86 46" fill="none" stroke={mark} strokeOpacity="0.55" strokeWidth="9" strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }} animate={draw} />
      <motion.path d="M12 60 L66 60" fill="none" stroke={mark} strokeOpacity="0.55" strokeWidth="9" strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ ...draw, transition: { ...draw.transition, times: [0, t(2.25), t(2.85), t(3.75), t(4.1)] } }} />
    </svg>
  );
}

/** Mock-exam pages that spread out of a pile and gather back, replayed each time `trigger` changes. */
export function ExamSheets({ track, trigger, label }: { track: Track; trigger: number; label: string }) {
  const reduced = useReducedMotion();
  const { src, ratio } = SHEETS[track];
  const n = src.length;
  return (
    <div className={styles.motionStage} role="img" aria-label={label}>
      <div key={trigger} className={styles.sheetPile} style={{ "--sheet-ratio": ratio } as React.CSSProperties} data-track={track}>
        {src.map((s, i) => {
          const rest = reduced ? (track === "silmo" ? fanned(i, n) : dealt(i, n)) : stacked(i, n);
          return (
            <motion.div key={s} className={styles.sheet} style={{ zIndex: i + 1 }}
              initial={{ x: pct(rest.x), y: pct(rest.y + 10), rotate: rest.rotate, scale: 0.96, opacity: 0 }}
              animate={reduced
                ? { x: pct(rest.x), y: pct(rest.y), scale: 1, opacity: 1 }
                : { ...sheetMove(track, i, n), opacity: [0, 1, 1, 1, 1, 1, 1] }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s} alt="" draggable={false} decoding="async" />
              {i === n - 1 && !reduced && <Mark track={track} />}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ── DEULSO: four modules slide under a cabinet, lift it together, carry it and set it down. ── */

const LIFT = { duration: 6.4, carry: 92, rise: 18 };
const at = (s: number) => s / LIFT.duration;

/* Cabinet and module positions in scene units (floor at y = 168; the visible window is x 40–480, y 60–192). */
const CAB = { x: 150, w: 128, h: 82 };
const MODULES = [
  { x: CAB.x - 6, from: -230, depth: 0 },
  { x: CAB.x + 16, from: -190, depth: 1 },
  { x: CAB.x + CAB.w - 34, from: 340, depth: 1 },
  { x: CAB.x + CAB.w - 12, from: 380, depth: 0 },
];

/* Timeline (s): drive in 0.2–1.5 · lift 1.6–2.3 · carry 2.4–4.0 · lower 4.1–4.7 · drive off 4.8–5.8 · reset 5.9–6.4 */
const carryX = [0, 0, LIFT.carry, LIFT.carry, LIFT.carry, 0];
const carryT = [0, at(2.4), at(4.0), at(5.85), at(5.9), 1];

export function LiftModules({ trigger, label }: { trigger: number; label: string }) {
  const reduced = useReducedMotion();
  const play = !reduced;
  const ink = "#20241F";
  const accent = "#a84427";
  return (
    <div className={styles.motionStage} role="img" aria-label={label}>
      <svg key={trigger} className={styles.liftScene} viewBox="40 60 440 132" aria-hidden="true">
        {/* floor, with ticks that show the distance carried */}
        <line x1="20" y1="168" x2="500" y2="168" stroke={ink} strokeOpacity="0.25" strokeWidth="1.5" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1={40 + i * 40} y1="172" x2={40 + i * 40} y2="176" stroke={ink} strokeOpacity="0.18" strokeWidth="1.5" />
        ))}

        <motion.g initial={{ opacity: 1 }}
          animate={play ? { opacity: [1, 1, 0, 0, 1], transition: { duration: LIFT.duration, times: [0, at(5.75), at(5.95), at(6.0), 1] } } : undefined}>
          {/* everything that travels: cabinet plus the modules underneath it */}
          <motion.g initial={{ x: 0 }} animate={play ? { x: carryX, transition: { duration: LIFT.duration, times: carryT, ease: [0.65, 0, 0.35, 1] } } : undefined}>
            {/* the cabinet rises and comes back down */}
            <motion.g initial={{ y: 0 }}
              animate={play ? { y: [0, 0, -LIFT.rise, -LIFT.rise, 0, 0], transition: { duration: LIFT.duration, times: [0, at(1.6), at(2.3), at(4.1), at(4.7), 1], ease: EASE } } : undefined}>
              <rect x={CAB.x} y={168 - CAB.h - 6} width={CAB.w} height={CAB.h} rx="4" fill="#fff" stroke={ink} strokeWidth="2" />
              <line x1={CAB.x + CAB.w / 2} y1={168 - CAB.h} x2={CAB.x + CAB.w / 2} y2={162} stroke={ink} strokeWidth="1.5" strokeOpacity="0.5" />
              <line x1={CAB.x + CAB.w / 2 - 8} y1={120} x2={CAB.x + CAB.w / 2 - 8} y2={132} stroke={ink} strokeWidth="2" strokeLinecap="round" />
              <line x1={CAB.x + CAB.w / 2 + 8} y1={120} x2={CAB.x + CAB.w / 2 + 8} y2={132} stroke={ink} strokeWidth="2" strokeLinecap="round" />
              <line x1={CAB.x + 8} y1={162} x2={CAB.x + 8} y2={168} stroke={ink} strokeWidth="2" />
              <line x1={CAB.x + CAB.w - 8} y1={162} x2={CAB.x + CAB.w - 8} y2={168} stroke={ink} strokeWidth="2" />
            </motion.g>

            {/* the four modules: drive in, raise their columns, drive back out */}
            {/* far pair first so the near pair draws over them */}
            {MODULES.map((m, i) => ({ m, i })).sort((a, b) => b.m.depth - a.m.depth).map(({ m, i }) => {
              const far = m.depth === 1;
              const driveIn = 0.2 + i * 0.12;
              const driveOut = 4.8 + i * 0.1;
              return (
                <motion.g key={i} initial={{ x: play ? m.from : 0 }}
                  animate={play ? {
                    x: [m.from, m.from, 0, 0, m.from, m.from],
                    transition: { duration: LIFT.duration, times: [0, at(driveIn), at(driveIn + 1.1), at(driveOut), at(driveOut + 0.9), 1], ease: [EASE, EASE, EASE, [0.55, 0, 0.75, 0.2], "linear"] },
                  } : undefined}>
                  {/* the lifting column */}
                  <motion.rect x={m.x + 9} width="10" rx="2" fill={far ? "#c9ccc6" : ink}
                    initial={{ y: 157, height: 3 }}
                    animate={play ? {
                      y: [157, 157, 162 - LIFT.rise, 162 - LIFT.rise, 157, 157],
                      height: [3, 3, LIFT.rise - 3, LIFT.rise - 3, 3, 3],
                      transition: { duration: LIFT.duration, times: [0, at(1.6), at(2.3), at(4.1), at(4.7), 1], ease: EASE },
                    } : undefined} />
                  {/* the base */}
                  <rect x={m.x} y="158" width="28" height="9" rx="3" fill={far ? "#d8dbd5" : "#fff"} stroke={far ? "#b5b9b2" : ink} strokeWidth="1.6" />
                  <circle cx={m.x + 6} cy="167" r="2.4" fill={far ? "#b5b9b2" : ink} />
                  <circle cx={m.x + 22} cy="167" r="2.4" fill={far ? "#b5b9b2" : ink} />
                  {/* status light: blinks while the modules agree on the lift */}
                  <motion.circle cx={m.x + 14} cy="162.5" r="1.8" fill={accent} initial={{ opacity: 0 }}
                    animate={play ? { opacity: [0, 0, 1, 0.25, 1, 0.25, 1, 1, 0], transition: { duration: LIFT.duration, times: [0, at(1.3), at(1.4), at(1.5), at(1.6), at(1.7), at(1.8), at(4.7), at(4.8)] } } : { opacity: 1 }} />
                </motion.g>
              );
            })}

            {/* a thin line linking the modules while they work as one */}
            <motion.line x1={MODULES[0].x + 14} x2={MODULES[3].x + 14} y1="183" y2="183" stroke={accent} strokeWidth="1.4" strokeDasharray="3 4"
              initial={{ opacity: 0 }}
              animate={play ? { opacity: [0, 0, 0.9, 0.9, 0], transition: { duration: LIFT.duration, times: [0, at(1.35), at(1.6), at(4.6), at(4.8)] } } : { opacity: 0 }} />
          </motion.g>
        </motion.g>
      </svg>
    </div>
  );
}
