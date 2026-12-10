"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import styles from "../../styles/pages/AbrodyAbout.module.css";

const EASE = [0.22, 1, 0.36, 1] as const;

/*
 * "Start with one moment": the first card lands on its own, then the rest of the collection
 * slides out from behind it into a fan. Hovering the panel opens the fan a little wider.
 * Positions are in the card's own size (% of its width and height).
 */
const FIRST = "/company/card-coffee.webp";
const FAN = [
  { src: "/company/card-sushi.webp", x: -58, y: 6, rotate: -11, scale: 0.9 },
  { src: "/company/card-plate.webp", x: 58, y: 6, rotate: 11, scale: 0.9 },
  { src: "/company/card-pizza.webp", x: -104, y: 18, rotate: -20, scale: 0.8 },
  { src: "/company/card-rice.webp", x: 104, y: 18, rotate: 20, scale: 0.8 },
];
const OPEN = 1.22; // how much wider the fan opens on hover

type Props = { title: string; lead: string; actions: React.ReactNode };

export default function EndCollection({ title, lead, actions }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const seen = useInView(panel, { once: true, amount: 0.45 });
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const shown = seen || !!reduced;
  // The entrance is staggered once; after that the fan answers the pointer straight away.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!seen) return;
    const t = window.setTimeout(() => setSettled(true), 1900);
    return () => window.clearTimeout(t);
  }, [seen]);

  return (
    <motion.div
      ref={panel}
      className={styles.endInner}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={() => setOpen(false)}
    >
      <div className={styles.endCopy}>
        <motion.h2 className={styles.endTitle}
          initial={{ opacity: 0, y: 16 }} animate={shown ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.9, ease: EASE }}>
          {title}
        </motion.h2>
        <motion.p className={styles.endLead}
          initial={{ opacity: 0, y: 16 }} animate={shown ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}>
          {lead}
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={shown ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.9, ease: EASE, delay: 0.2 }}>
          {actions}
        </motion.div>
      </div>

      <div className={styles.endCards} aria-hidden="true">
        {FAN.map((card, i) => {
          const spread = open ? OPEN : 1;
          return (
            <motion.div key={card.src} className={styles.endCard} style={{ zIndex: 4 - i }}
              initial={{ opacity: 0, x: "0%", y: "6%", rotate: 0, scale: 0.7 }}
              animate={shown ? {
                opacity: 1,
                x: `${card.x * spread}%`,
                y: `${card.y * (open ? 1.1 : 1)}%`,
                rotate: card.rotate * spread,
                scale: card.scale,
              } : undefined}
              transition={settled
                ? { type: "spring", stiffness: 170, damping: 18 }
                : { type: "spring", stiffness: 140, damping: 16, mass: 0.9, delay: 0.85 + i * 0.14 }}>
              <div className={styles.endFloat} style={{ animationDelay: `${i * -1.6}s` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.src} alt="" width={1026} height={1283} loading="lazy" decoding="async" draggable={false} />
              </div>
            </motion.div>
          );
        })}
        {/* The one moment: it lands first, on top. */}
        <motion.div className={styles.endCard} style={{ zIndex: 10 }}
          initial={{ opacity: 0, y: "-28%", rotate: -8, scale: 1.04 }}
          animate={shown ? { opacity: 1, y: open ? "-4%" : "0%", rotate: open ? 0 : -2, scale: 1 } : undefined}
          transition={settled ? { type: "spring", stiffness: 170, damping: 18 } : { type: "spring", stiffness: 120, damping: 13, mass: 1, delay: 0.35 }}>
          <div className={styles.endFloat}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={FIRST} alt="" width={1026} height={1283} loading="lazy" decoding="async" draggable={false} />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
