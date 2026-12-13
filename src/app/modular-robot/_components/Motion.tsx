"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  animate,
  motion,
  type MotionValue,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import s from "../robot.module.css";

const ease = [0.22, 1, 0.36, 1] as const;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Scroll reveal for markup marked with data-reveal / data-reveal-group.
 * Works through attributes so grids, the language catalogue and lazily opened archives keep their structure.
 * Content stays visible when JavaScript is off or reduced motion is requested.
 */
export function useScrollReveal(root: React.RefObject<HTMLElement | null>, key?: unknown) {
  useIsoLayoutEffect(() => {
    const host = root.current;
    if (!host || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const seen = new WeakSet<Element>();
    const timers = new Set<number>();
    const show = (el: Element) => {
      el.setAttribute("data-shown", "true");
      // Hand transitions back to the element's own hover styles once the entrance has finished.
      const n = el.hasAttribute("data-reveal-group") ? Math.min(el.children.length, 80) : 1;
      const id = window.setTimeout(() => { el.setAttribute("data-settled", "true"); timers.delete(id); }, 1300 + n * 80 + 2400 * Number(el.querySelector("[class*=chartPath]") !== null));
      timers.add(id);
    };
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0 },
    );
    const scan = () => {
      host.querySelectorAll("[data-reveal],[data-reveal-group]").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.hasAttribute("data-reveal-group"))
          Array.from(el.children).forEach((c, i) => (c as HTMLElement).style.setProperty("--i", String(Math.min(i, 80))));
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight * 0.92 && r.bottom > 0) requestAnimationFrame(() => show(el));
        else io.observe(el);
      });
    };
    host.setAttribute("data-motion", "on");
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(host, { childList: true, subtree: true });
    const html = document.documentElement, previous = html.style.scrollBehavior;
    html.style.scrollBehavior = "smooth";
    return () => { timers.forEach(clearTimeout); io.disconnect(); mo.disconnect(); host.removeAttribute("data-motion"); html.style.scrollBehavior = previous; };
    // Rescan after a language change because translated text can shift the layout.
  }, [root, key]);
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return <motion.div aria-hidden className={s.progress} style={{ scaleX }} />;
}

export function useScrolled(offset = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > offset);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, [offset]);
  return scrolled;
}

/** Staggered entrance for the hero copy. */
export const heroContainer = { hidden: {}, visible: { transition: { staggerChildren: 0.09, delayChildren: 0.08 } } };
export const heroItem = {
  hidden: { opacity: 0, y: 22, filter: "blur(6px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.9, ease } },
};
export const heroLine = {
  hidden: { y: "105%" },
  visible: { y: "0%", transition: { duration: 1.05, ease } },
};

type Layer = { y: MotionValue<number>; scale: MotionValue<number>; rotateX: MotionValue<number>; rotateY: MotionValue<number> };
const LayerContext = createContext<Layer | null>(null);

/** Hero frame with masked entrance; its HeroLayer gets slow scroll parallax and a light pointer tilt. */
export function HeroVisual({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [0, 90]);
  const scale = useTransform(scrollYProgress, [0, 1], reduce ? [1, 1] : [1, 1.06]);
  const px = useMotionValue(0), py = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-4, 4]), { stiffness: 90, damping: 18 });
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [3, -3]), { stiffness: 90, damping: 18 });
  return (
    <LayerContext.Provider value={{ y, scale, rotateX, rotateY }}>
      <motion.div
        ref={ref}
        className={s.heroVisual}
        initial={{ clipPath: "inset(14% 8% 14% 8% round 32px)", opacity: 0 }}
        animate={{ clipPath: "inset(0% 0% 0% 0% round 32px)", opacity: 1 }}
        transition={reduce ? { duration: 0 } : { duration: 1.3, ease, delay: 0.15 }}
        onPointerMove={(e) => {
          if (reduce || e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - r.left) / r.width - 0.5);
          py.set((e.clientY - r.top) / r.height - 0.5);
        }}
        onPointerLeave={() => { px.set(0); py.set(0); }}
        style={{ perspective: 1200 }}
      >
        {children}
      </motion.div>
    </LayerContext.Provider>
  );
}

export function HeroLayer({ children }: { children: ReactNode }) {
  const layer = useContext(LayerContext);
  return <motion.div className={s.heroImageLayer} style={layer ?? undefined}>{children}</motion.div>;
}

/** Counts up to a recorded value once visible, keeping its printed precision. */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const target = Number(value), digits = value.split(".")[1]?.length ?? 0;
  useEffect(() => {
    const el = ref.current;
    if (!el || !inView || reduce || !Number.isFinite(target)) return;
    const controls = animate(0, target, {
      duration: 1.4,
      ease,
      onUpdate: (v) => { el.textContent = v.toFixed(digits); },
      onComplete: () => { el.textContent = value; },
    });
    return () => controls.stop();
  }, [inView, reduce, target, digits, value]);
  return <span ref={ref}>{value}</span>;
}

/* Island pop-out presets, shared by the tool docks and the archive. */
const spring = { type: "spring", stiffness: 420, damping: 32, mass: 0.8 } as const;
const height = { duration: 0.42, ease } as const;
const none = { duration: 0 } as const;
/** Height wrapper for a panel: grows to fit, then the inner card springs in. */
export const popPanel = (reduce: boolean | null) => ({
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1, transition: reduce ? none : { height, opacity: { duration: 0.2 } } },
  exit: { height: 0, opacity: 0, transition: reduce ? none : { height: { duration: 0.3, ease }, opacity: { duration: 0.15 } } },
});
/** The card itself: rises out of the island with a slight scale, like it is being lifted out. */
export const springIn = (reduce: boolean | null) => ({
  initial: reduce ? false : ({ opacity: 0, y: -14, scale: 0.965 } as const),
  animate: { opacity: 1, y: 0, scale: 1, transition: reduce ? none : spring },
  style: { transformOrigin: "24px 0px" },
});
/** A row of islands that unfolds from its parent island. */
export const popTray = (reduce: boolean | null) => ({
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1, transition: reduce ? none : { height: { duration: 0.36, ease }, opacity: { duration: 0.18 } } },
  exit: { height: 0, opacity: 0, transition: reduce ? none : { height: { duration: 0.28, ease }, opacity: { duration: 0.12 } } },
});
export const popItem = (reduce: boolean | null) => ({
  hidden: reduce ? { opacity: 1 } : { opacity: 0, scale: 0.55, y: -10 },
  show: { opacity: 1, scale: 1, y: 0, transition: reduce ? none : { type: "spring", stiffness: 520, damping: 24, mass: 0.7 } },
});
