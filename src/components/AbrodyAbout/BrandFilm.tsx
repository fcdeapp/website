"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "../../styles/pages/AbrodyAbout.module.css";

const BASE = "/videos/abrody/brand-film-ko";

/** Thin-line icons drawn alike, so the two buttons read as one set. */
const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const PLAY = "M7.2 5.3v9.4a.7.7 0 0 0 1.05.6l7.3-4.7a.7.7 0 0 0 0-1.2l-7.3-4.7a.7.7 0 0 0-1.05.6z";
const PAUSE = "M7.5 5.5v9M12.5 5.5v9";
const SPEAKER = "M3.8 7.9h2.5L9.8 5v10l-3.5-2.9H3.8a.6.6 0 0 1-.6-.6V8.5a.6.6 0 0 1 .6-.6z";
const MUTED = SPEAKER + "M13.2 8.2l3.6 3.6M16.8 8.2l-3.6 3.6";
const SOUND = SPEAKER + "M13 7.6a3.4 3.4 0 0 1 0 4.8M15.2 5.6a6.2 6.2 0 0 1 0 8.8";

/**
 * The Korean brand film. It loads as it nears the screen, plays without sound while mostly in view,
 * and stays stopped once the reader stops it. Phones get the 720p cut.
 */
export default function BrandFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const held = useRef(false);
  const inView = useRef(false);
  // Plays when it is mostly in view and the reader has not stopped it; called again once it can play.
  const sync = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (inView.current && !held.current && !document.hidden) void el.play().catch(() => {});
    else el.pause();
  }, []);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) held.current = true;
    const approach = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); approach.disconnect(); }
    }, { rootMargin: "320px" });
    const seen = new IntersectionObserver(([entry]) => {
      inView.current = entry.intersectionRatio >= 0.5;
      sync();
    }, { threshold: [0, 0.5] });
    approach.observe(el);
    seen.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => { approach.disconnect(); seen.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, [sync]);

  // The sources are only written once the film is near, so the page does not fetch it up front.
  useEffect(() => { if (near) video.current?.load(); }, [near]);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) { held.current = false; if (!near) setNear(true); void el.play().catch(() => {}); }
    else { held.current = true; el.pause(); }
  };

  return (
    <section className={styles.film} aria-label="Abrody 브랜드 영상">
      <div className={styles.filmFrame}>
        <video
          ref={video}
          muted={muted}
          loop
          playsInline
          preload="none"
          poster={`${BASE}.webp`}
          aria-label="당신의 일상이, 나만의 컬렉션이 됩니다. Abrody 브랜드 영상"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onCanPlay={sync}
          onClick={toggle}
        >
          {near && <source src={`${BASE}-720.mp4`} type="video/mp4" media="(max-width: 760px)" />}
          {near && <source src={`${BASE}.mp4`} type="video/mp4" />}
        </video>
        <div className={styles.filmControls}>
          <button type="button" onClick={toggle} aria-label={playing ? "일시 정지" : "재생"}><Icon d={playing ? PAUSE : PLAY} /></button>
          <span aria-hidden="true" />
          <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "소리 켜기" : "소리 끄기"} aria-pressed={!muted}><Icon d={muted ? MUTED : SOUND} /></button>
        </div>
      </div>
    </section>
  );
}
