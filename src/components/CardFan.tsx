"use client";

import React, { useCallback, useEffect, useRef } from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import styles from "../styles/Home.module.css";

/* The Abrody app's motion: long, soft ease-out with a small lift. */
const EASE = [0.22, 1, 0.36, 1] as const;

type Shown = { src: string; alt: string };

/** More of the collection; they only come out from behind the three cards on hover or tap. */
const MORE = ["coffee", "sushi", "television", "pizza", "rice", "wallet", "plate"].map((name) => `/company/card-${name}.webp`);

type Card = { src: string; alt: string; z: number; rest: Pose; index: number; delay: number; drift: number };
type Pose = { x: number; y: number; rotate: number; scale: number; opacity: number };

/* Poses are in the card's own size (x in % of its width, y in % of its height), so the motion keeps its shape at any width. */
const REST: Pose[] = [
  { x: -86, y: 3, rotate: -7, scale: 1, opacity: 1 },
  { x: 0, y: -3, rotate: 0, scale: 1, opacity: 1 },
  { x: 86, y: 3, rotate: 7, scale: 1, opacity: 1 },
];
const HIDDEN: Pose = { x: 0, y: 2, rotate: 0, scale: 0.4, opacity: 0 };

/*
 * The collage: where each card lands, as a share of the open area (0–1 across, 0–1 down), with its size and tilt.
 * The area runs from just right of the shrunken headline to the far side of the stage, so it follows the layout.
 * The three come first, then the others in the order they are dealt.
 */
const COLLAGE = {
  shown: [
    { u: 0.6, v: 0.3, scale: 0.8, rotate: -7 },
    { u: 0.74, v: 0.5, scale: 0.88, rotate: 2 },
    { u: 0.89, v: 0.3, scale: 0.8, rotate: 8 },
  ],
  // `band`: in the strip the shrunken headline leaves above the store buttons, `u` across it.
  more: [
    { u: 0.33, v: 0.14, scale: 0.56, rotate: -10 },
    { u: 0.46, v: 0.52, scale: 0.62, rotate: -4 },
    { u: 0.12, v: 0.5, scale: 0.5, rotate: 7, band: true },
    { u: 0.66, v: 0.86, scale: 0.56, rotate: 6 },
    { u: 0.96, v: 0.06, scale: 0.5, rotate: -10 },
    { u: 0.92, v: 0.76, scale: 0.54, rotate: -8 },
    { u: 0.55, v: 0.5, scale: 0.5, rotate: -6, band: true },
  ],
};
type Spot = { u: number; v: number; scale: number; rotate: number; band?: boolean };
/* With no headline beside the cards (the company page, phones), the three stay in the middle and the others balance either side. */
const CENTRED: { shown: Spot[]; more: Spot[] } = {
  shown: [
    { u: 0.37, v: 0.44, scale: 0.84, rotate: -7 },
    { u: 0.5, v: 0.5, scale: 0.9, rotate: 2 },
    { u: 0.63, v: 0.44, scale: 0.84, rotate: 8 },
  ],
  more: [
    { u: 0.13, v: 0.22, scale: 0.56, rotate: -12 },
    { u: 0.24, v: 0.74, scale: 0.6, rotate: -5 },
    { u: 0.04, v: 0.58, scale: 0.5, rotate: 7 },
    { u: 0.76, v: 0.76, scale: 0.58, rotate: 6 },
    { u: 0.87, v: 0.2, scale: 0.52, rotate: -10 },
    { u: 0.96, v: 0.58, scale: 0.52, rotate: -8 },
    { u: 0.66, v: 0.08, scale: 0.48, rotate: 6 },
  ],
};
export const WORDS_SCALE = 0.62; // the headline's size while the cards are out (Home.module.css .heroWordsAway)

const pct = (n: number) => `${n.toFixed(2)}%`;
const DURATION = 6.6; // seconds, the whole move
const BACK = 4.6; // when the first cards start home
const WORDS_BACK = BACK + 0.75; // the headline grows back once the cards on its side have gone

type Timed = { pose: Pose; at: number };

function keyframes(frames: Timed[], ease: unknown[]) {
  return {
    x: frames.map((f) => pct(f.pose.x)),
    y: frames.map((f) => pct(f.pose.y)),
    rotate: frames.map((f) => f.pose.rotate),
    scale: frames.map((f) => f.pose.scale),
    opacity: frames.map((f) => f.pose.opacity),
    transition: { duration: DURATION, times: frames.map((f) => f.at / DURATION), ease },
  };
}

/** A small drift while the collage holds, a different way for each card. */
const drift = (pose: Pose, i: number, level = false): Pose => ({ ...pose, x: pose.x + (i % 2 ? 6 : -6), y: level ? pose.y : pose.y - 4 - (i % 3) * 2, rotate: pose.rotate + (i % 2 ? 3 : -3) });

/** The three move over into the collage and back. */
function shownMove(rest: Pose, target: Pose, i: number) {
  const start = i * 0.06;
  return keyframes([
    { pose: rest, at: 0 }, { pose: rest, at: start + 0.001 }, { pose: target, at: start + 1 },
    { pose: drift(target, i), at: BACK }, { pose: rest, at: BACK + 1.2 + i * 0.08 }, { pose: rest, at: DURATION },
  ], ["linear", EASE, "linear", [0.65, 0, 0.35, 1], "linear"]);
}

/** The others are dealt out with a little overshoot, nearest the stage first, and drawn back from the far side first. */
function dealt(target: Pose, i: number, order: number, level: boolean) {
  const start = 0.12 + order * 0.09;
  const home = BACK + (6 - order) * 0.07;
  return keyframes([
    { pose: HIDDEN, at: 0 }, { pose: HIDDEN, at: start }, { pose: target, at: start + 0.95 },
    { pose: drift(target, i + 3, level), at: home }, { pose: HIDDEN, at: home + 0.8 }, { pose: HIDDEN, at: DURATION },
  ], ["linear", "backOut", "linear", "backIn", "linear"]);
}

type Props = {
  cards: readonly Shown[];
  label: string;
  /** The headline and its line; the collage spreads into the room they leave when they shrink. */
  words?: React.RefObject<HTMLElement | null>;
  onWordsAway?: (away: boolean) => void;
  /** Card width (any CSS length); the default suits the home hero. */
  size?: string;
  trigger?: number;
};

export default function CardFan({ cards, label, words, onWordsAway, size, trigger }: Props) {
  const controls = useAnimationControls();
  const reduced = useReducedMotion();
  const running = useRef(false);
  const fan = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void controls.start("rest");
  }, [controls]);

  const shown: Card[] = cards.map((card, i) => ({ src: card.src, alt: card.alt, z: 20 - Math.abs(i - 1), rest: REST[i], index: i, delay: 0.25 + i * 0.14, drift: i * -2.2 }));
  const more: Card[] = MORE.map((src, i) => ({ src, alt: "", z: 10 + (i % 3), rest: HIDDEN, index: i, delay: 0, drift: i * -0.9 }));

  /** Where each collage spot is, as an offset from the stage centre in the card's own size. */
  const measure = useCallback(() => {
    const box = fan.current;
    const card = box?.firstElementChild as HTMLElement | null;
    if (!box || !card) return null;
    const stage = box.parentElement!.getBoundingClientRect();
    const centre = { x: stage.left + stage.width / 2, y: box.getBoundingClientRect().top + box.offsetHeight / 2 };
    const w = card.offsetWidth, h = card.offsetHeight;
    const text = words?.current?.getBoundingClientRect();
    const below = (words?.current?.nextElementSibling as HTMLElement | null)?.getBoundingClientRect();
    const wide = !!text && text.right < stage.left + 40; // headline beside the cards, not above them
    const area = wide && text
      ? { left: text.left, right: stage.right - 10, top: Math.min(text.top, stage.top + 40), bottom: stage.bottom - 40 }
      : { left: stage.left + 4, right: stage.right - 4, top: stage.top + 24, bottom: stage.bottom - 16 };
    // The strip between the shrunken headline and what follows it.
    const band = wide && text && below
      ? { left: text.left, right: text.left + text.width, top: text.top + text.height * WORDS_SCALE + 18, bottom: below.top - 12 }
      : null;
    const at = (spot: Spot): Pose & { order: number } => {
      const room = spot.band ? band : null;
      if (spot.band && !room) return { ...at({ ...spot, band: false, u: spot.u * 0.4, v: 0.86 }) };
      const r = room ?? area;
      const x = r.left + spot.u * (r.right - r.left);
      const y = room ? (room.top + room.bottom) / 2 : r.top + spot.v * (r.bottom - r.top);
      // A card in the strip is sized to fit its height.
      const scale = room ? Math.min(spot.scale, Math.max(0.3, (room.bottom - room.top) / h)) : spot.scale;
      return { x: ((x - centre.x) / w) * 100, y: ((y - centre.y) / h) * 100, rotate: spot.rotate, scale, opacity: 1, order: x };
    };
    const layout = wide ? COLLAGE : CENTRED;
    const more = layout.more.map(at);
    // Dealing order: beside the headline, nearest the stage first, sweeping out toward it; otherwise from the middle out.
    const centreX = centre.x;
    const byX = [...more].sort((a, b) => (wide ? b.order - a.order : Math.abs(a.order - centreX) - Math.abs(b.order - centreX)));
    return { shown: layout.shown.map(at), more: more.map((m) => ({ ...m, order: byX.indexOf(m) })), level: (i: number) => wide && !!COLLAGE.more[i].band };
  }, [words]);

  const play = useCallback(async () => {
    if (running.current || reduced) return;
    const spots = measure();
    if (!spots) return;
    running.current = true;
    onWordsAway?.(true);
    const back = window.setTimeout(() => onWordsAway?.(false), WORDS_BACK * 1000);
    await controls.start((card: Card) => card.alt
      ? shownMove(card.rest, spots.shown[card.index], card.index)
      : dealt(spots.more[card.index], card.index, spots.more[card.index].order, spots.level(card.index)));
    window.clearTimeout(back);
    onWordsAway?.(false);
    running.current = false;
  }, [controls, reduced, measure, onWordsAway]);

  useEffect(() => {
    if (trigger) void play();
  }, [trigger, play]);

  return (
    <div
      className={styles.cardStage}
      aria-label={label}
      onPointerEnter={(e) => { if (trigger === undefined && (e.pointerType === "mouse" || e.pointerType === "pen")) void play(); }}
      onClick={trigger === undefined ? () => void play() : undefined}
    >
      <div ref={fan} className={styles.cardFan} style={size ? ({ "--card": size } as React.CSSProperties) : undefined}>
        {[...shown, ...more].map((card) => {
          const rest = { x: pct(card.rest.x), y: pct(card.rest.y), rotate: card.rest.rotate, scale: card.rest.scale, opacity: card.rest.opacity };
          return (
            <motion.div
              key={card.src}
              className={styles.fanCard}
              style={{ zIndex: card.z }}
              aria-hidden={card.alt ? undefined : true}
              custom={card}
              initial={card.alt ? { ...rest, y: pct(card.rest.y + 16), rotate: 0, scale: 0.96, opacity: 0 } : rest}
              animate={controls}
              variants={{ rest: { ...rest, transition: { duration: 1.2, ease: EASE, delay: card.delay } } }}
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
