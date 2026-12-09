"use client";
import { useEffect, useRef, useState } from "react";
import s from "./MotionFilm.module.css";

const SRC = "/daewanggorae/media/daewanggorae-motion-v2.mp4";
const POSTER = "/daewanggorae/media/daewanggorae-motion-v2-poster.jpg";

/** Thin-line icons drawn alike, so the two buttons read as one set. */
const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const PLAY = "M7.2 5.3v9.4a.7.7 0 0 0 1.05.6l7.3-4.7a.7.7 0 0 0 0-1.2l-7.3-4.7a.7.7 0 0 0-1.05.6z";
const PAUSE = "M7.5 5.5v9M12.5 5.5v9";
const SPEAKER = "M3.8 7.9h2.5L9.8 5v10l-3.5-2.9H3.8a.6.6 0 0 1-.6-.6V8.5a.6.6 0 0 1 .6-.6z";
const MUTED = SPEAKER + "M13.2 8.2l3.6 3.6M16.8 8.2l-3.6 3.6";
const SOUND = SPEAKER + "M13 7.6a3.4 3.4 0 0 1 0 4.8M15.2 5.6a6.2 6.2 0 0 1 0 8.8";

/** The short film of the site: plays without sound while it is on screen, unless the reader stopped it. */
export default function MotionFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  // Set once the reader pauses it, so scrolling back does not start it again.
  const held = useRef(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) held.current = true;
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !held.current) void el.play().catch(() => {});
      else if (!entry.isIntersecting) el.pause();
    }, { threshold: 0.5 });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) { held.current = false; void el.play().catch(() => {}); }
    else { held.current = true; el.pause(); }
  };

  return (
    <section className={s.wrap} aria-labelledby="home-film">
      <h2 id="home-film">둘러보기</h2>
      <figure className={s.film}>
        <video
          ref={video}
          src={SRC}
          poster={POSTER}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          aria-label="대왕고래 둘러보기 영상"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onClick={toggle}
        />
        <div className={s.controls}>
          <button type="button" onClick={toggle} aria-label={playing ? "일시 정지" : "재생"}><Icon d={playing ? PAUSE : PLAY} /></button>
          <span aria-hidden="true" />
          <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "소리 켜기" : "소리 끄기"} aria-pressed={!muted}><Icon d={muted ? MUTED : SOUND} /></button>
        </div>
      </figure>
    </section>
  );
}
