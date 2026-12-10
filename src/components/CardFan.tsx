"use client";

import { useCallback, useEffect, useRef } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import styles from "../styles/Home.module.css";

/* The Abrody app's motion: long, soft ease-out with a small lift. */
const EASE = [0.22, 1, 0.36, 1] as const;

type Shown = { src: string; alt: string };

/** More of the collection; they only come out from behind the three cards on hover or tap. */
const MORE = ["coffee", "sushi", "television", "pizza", "rice", "wallet", "pancake", "plate"].map((name) => `/company/card-${name}.webp`);

type Card = { src: string; alt: string; z: number; rest: Pose; gathered?: Pose; from?: number; delay: number; drift: number };
type Pose = { x: number; y: number; rotate: number; scale: number; opacity: number };

/* Poses are in the card's own size (x in % of its width, y in % of its height), so the motion keeps its shape at any width. */
const REST: Pose[] = [
  { x: -86, y: 3, rotate: -7, scale: 1, opacity: 1 },
  { x: 0, y: -3, rotate: 0, scale: 1, opacity: 1 },
  { x: 86, y: 3, rotate: 7, scale: 1, opacity: 1 },
];
/* While the others are out, the three draw in a little to make room in the middle. */
const GATHERED: Pose[] = [
  { x: -42, y: 2, rotate: -5, scale: 0.76, opacity: 1 },
  { x: 0, y: -2, rotate: 0, scale: 0.76, opacity: 1 },
  { x: 42, y: 2, rotate: 5, scale: 0.76, opacity: 1 },
];
const HIDDEN: Pose = { x: 0, y: 2, rotate: 0, scale: 0.4, opacity: 0 };
const ORBIT = { x: 135, y: 95, scale: 0.5, travel: 60 }; // ellipse around the three; degrees each card travels

/** A point on the orbit, `angle` degrees clockwise from the top. */
function orbit(angle: number): Pose {
  const r = (angle * Math.PI) / 180;
  return { x: ORBIT.x * Math.sin(r), y: -ORBIT.y * Math.cos(r), rotate: 8 * Math.sin(r), scale: ORBIT.scale, opacity: 1 };
}

const pct = (n: number) => `${n.toFixed(2)}%`;
const OUT = 0.2; // share of the time spent coming out; the same for going back
const STEPS = 6;
const DURATION = 6.4;

function keyframes(frames: Pose[], times: number[], ease: unknown[]) {
  return {
    x: frames.map((f) => pct(f.x)),
    y: frames.map((f) => pct(f.y)),
    rotate: frames.map((f) => f.rotate),
    scale: frames.map((f) => f.scale),
    opacity: frames.map((f) => f.opacity),
    transition: { duration: DURATION, times, ease },
  };
}

/** The others come out from behind, glide a little way round the three, and slip back. */
function cycle(card: Card) {
  if (card.gathered) return keyframes([card.rest, card.gathered, card.gathered, card.rest], [0, OUT, 1 - OUT, 1], [EASE, "linear", EASE]);
  const path = Array.from({ length: STEPS + 1 }, (_, k) => orbit(card.from! + (ORBIT.travel * k) / STEPS));
  const times = [0, ...path.map((_, k) => OUT + ((1 - 2 * OUT) * k) / STEPS), 1];
  return keyframes([card.rest, ...path, card.rest], times, [EASE, ...Array(STEPS).fill("linear"), EASE]);
}

export default function CardFan({ cards, label }: { cards: readonly Shown[]; label: string }) {
  const controls = useAnimationControls();
  const reduced = useReducedMotion();
  const running = useRef(false);

  useEffect(() => {
    void controls.start("rest");
  }, [controls]);

  const play = useCallback(async () => {
    if (running.current || reduced) return;
    running.current = true;
    await controls.start("cycle");
    running.current = false;
  }, [controls, reduced]);

  // The three always lie on top, the middle one highest.
  const shown: Card[] = cards.map((card, i) => ({ src: card.src, alt: card.alt, z: 20 - Math.abs(i - 1), rest: REST[i], gathered: GATHERED[i], delay: 0.25 + i * 0.14, drift: i * -2.2 }));
  const more: Card[] = MORE.map((src, i) => ({ src, alt: "", z: 10, rest: HIDDEN, from: i * 45 + 22.5, delay: 0, drift: i * -0.9 }));

  return (
    <div
      className={styles.cardStage}
      aria-label={label}
      onPointerEnter={(e) => { if (e.pointerType === "mouse" || e.pointerType === "pen") void play(); }}
      onClick={() => void play()}
    >
      <div className={styles.cardFan}>
        {[...more, ...shown].map((card) => {
          const rest = { x: pct(card.rest.x), y: pct(card.rest.y), rotate: card.rest.rotate, scale: card.rest.scale, opacity: card.rest.opacity };
          return (
            <motion.div
              key={card.src}
              className={styles.fanCard}
              style={{ zIndex: card.z }}
              aria-hidden={card.alt ? undefined : true}
              initial={card.alt ? { ...rest, y: pct(card.rest.y + 16), rotate: 0, scale: 0.96, opacity: 0 } : rest}
              animate={controls}
              variants={{
                rest: { ...rest, transition: { duration: 1.2, ease: EASE, delay: card.delay } },
                cycle: cycle(card),
              }}
            >
              <div className={styles.fanFloat} style={{ animationDelay: `${card.drift}s` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.src} alt={card.alt} width={1026} height={1283} loading={card.alt ? "eager" : "lazy"} decoding="async" draggable={false} />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
