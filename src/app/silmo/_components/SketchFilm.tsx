"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { styles as s } from "./UI";

const SRC = "/silmo/media/silmo-sketch.mp4";
const POSTER = "/silmo/media/silmo-sketch-poster.jpg";

/** The short film of the site: plays without sound while it is on screen, unless the reader stopped it. */
export default function SketchFilm() {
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
    <figure className={s.film}>
      <video
        ref={video}
        src={SRC}
        poster={POSTER}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        aria-label="실모 둘러보기 영상"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={toggle}
      />
      <div className={s.filmControls}>
        <button type="button" onClick={toggle} aria-label={playing ? "일시 정지" : "재생"}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "소리 켜기" : "소리 끄기"} aria-pressed={!muted}>
          {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
        </button>
      </div>
    </figure>
  );
}
