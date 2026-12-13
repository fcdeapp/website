"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import s from "../robot.module.css";

const ease = [0.22, 1, 0.36, 1] as const;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const revealSelector = "[data-reveal],[data-reveal-group]";

// Numbers share the group's entrance. Returning or focusing restores the exact printed value.
function startCounters(group: Element) {
  const stops: (() => void)[] = [];
  group.querySelectorAll<HTMLElement>("[data-count-up]").forEach((el) => {
    const value = el.dataset.countUp!, target = Number(value);
    const text = el.firstChild;
    if (!text || !Number.isFinite(target)) return;
    const digits = value.split(".")[1]?.length ?? 0;
    const controls = animate(0, target, {
      duration: 1.1, ease,
      onUpdate: (v) => { text.nodeValue = v.toFixed(digits); },
      onComplete: () => { text.nodeValue = value; },
    });
    stops.push(() => { controls.stop(); text.nodeValue = value; });
  });
  return () => stops.forEach((stop) => stop());
}

/**
 * Scroll reveal for markup marked with data-reveal / data-reveal-group.
 * Works through attributes so grids, the language catalogue and lazily opened archives keep their structure.
 * Content stays visible when JavaScript is off or reduced motion is requested.
 */
export function useScrollReveal(root: React.RefObject<HTMLElement | null>, key?: unknown) {
  useIsoLayoutEffect(() => {
    const host = root.current;
    if (!host || !("IntersectionObserver" in window)) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement, previous = html.style.scrollBehavior;
    const seen = new WeakSet<Element>();
    const active = new Map<Element, () => void>();
    const settle = (el: Element) => {
      io.unobserve(el);
      el.setAttribute("data-shown", "true");
      el.setAttribute("data-settled", "true");
      active.get(el)?.();
      active.delete(el);
    };
    const finish = () => active.forEach((_, el) => settle(el));
    let lastY = window.scrollY, returning = false;
    const scroll = () => {
      const y = window.scrollY;
      if (y === lastY) return;
      returning = y < lastY;
      lastY = y;
      if (returning && active.size) finish();
    };
    const io = new IntersectionObserver((entries) => {
      for (const { target: el, isIntersecting, boundingClientRect } of entries) {
        if (!isIntersecting || el.hasAttribute("data-shown")) continue;
        // A jump can skip whole sections. Never animate those back into view from above.
        if (returning || reduce.matches || boundingClientRect.top <= 0) {
          settle(el);
          continue;
        }
        io.unobserve(el);
        el.setAttribute("data-shown", "true");
        const stop = startCounters(el);
        const timer = window.setTimeout(() => settle(el), el.classList.contains(s.chart) ? 2600 : 1300);
        active.set(el, () => { clearTimeout(timer); stop(); });
      }
    });
    const scan = () => {
      host.querySelectorAll(revealSelector).forEach((el) => {
        if (seen.has(el) || el.hasAttribute("data-shown")) return;
        seen.add(el);
        if (el.hasAttribute("data-reveal-group"))
          Array.from(el.children).forEach((c, i) => (c as HTMLElement).style.setProperty("--i", String(i)));
        if (reduce.matches || el.matches(":focus-within") || el.getBoundingClientRect().top < innerHeight) settle(el);
        else io.observe(el);
      });
    };
    const focus = (event: FocusEvent) => {
      let node = event.target instanceof Element ? event.target : null;
      while (node && node !== host) {
        if (node.matches(revealSelector)) settle(node);
        node = node.parentElement;
      }
    };
    const preference = () => {
      if (reduce.matches) {
        host.removeAttribute("data-motion");
        html.style.scrollBehavior = previous;
        host.querySelectorAll(revealSelector).forEach(settle);
      } else {
        scan();
        host.setAttribute("data-motion", "on");
        html.style.scrollBehavior = "smooth";
      }
    };
    preference();
    window.addEventListener("scroll", scroll, { passive: true });
    host.addEventListener("focusin", focus);
    reduce.addEventListener("change", preference);
    const mo = new MutationObserver(scan);
    mo.observe(host, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      host.removeEventListener("focusin", focus);
      reduce.removeEventListener("change", preference);
      finish();
      io.disconnect();
      mo.disconnect();
      host.removeAttribute("data-motion");
      html.style.scrollBehavior = previous;
    };
    // Rescan after a language change because translated text can shift the layout.
  }, [root, key]);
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

/** Render the actual value even if the containing group skips its entrance. */
export function CountUp({ value }: { value: string }) {
  return <span data-count-up={value}>{value}</span>;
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
