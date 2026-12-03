"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./VideoDemo.module.css";

type Props = { name: string; title: string; description: string; compact?: boolean; edited?: boolean };

/** Silent app recordings; load near the viewport and play once when visible. */
export default function VideoDemo({ name, title, description, compact, edited }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pausedByUser = useRef(false);
  const playedByUser = useRef(false);
  const finished = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      if (!visible || document.hidden || (motion.matches && !playedByUser.current) || pausedByUser.current || finished.current) {
        video.pause();
      } else {
        void video.play().catch(() => setPlaying(false));
      }
    };
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        video.src = `/videos/abrody/${name}.mp4`;
        sync();
        near.disconnect();
      }
    }, { rootMargin: "240px" });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
      sync();
    }, { threshold: [0, 0.5] });
    near.observe(container);
    observer.observe(container);
    video.addEventListener("canplay", sync);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      near.disconnect();
      observer.disconnect();
      video.pause();
      video.removeEventListener("canplay", sync);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [name]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      pausedByUser.current = true;
      video.pause();
    } else {
      pausedByUser.current = false;
      playedByUser.current = true;
      if (finished.current) video.currentTime = 0;
      finished.current = false;
      setEnded(false);
      if (!video.getAttribute("src")) video.src = `/videos/abrody/${name}.mp4`;
      void video.play().catch(() => setPlaying(false));
    }
  };

  return (
    <div ref={containerRef} className={`${styles.demo} ${compact ? styles.compact : ""}`}>
      <div className={styles.frame}>
        <video ref={videoRef} muted playsInline preload="none"
          poster={`/videos/abrody/${name}.webp`} aria-label={`${title}. ${description}`}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onEnded={() => { finished.current = true; setEnded(true); setPlaying(false); }}
          onError={() => { setFailed(true); setPlaying(false); }} />
      </div>
      <div className={styles.controls}>
        <span>{failed ? "Video unavailable" : edited ? "Shortened demo" : "In the app"}</span>
        {!failed && <button type="button" onClick={toggle} aria-label={`${playing ? "Pause" : ended ? "Replay" : "Play"} ${title}`}>
          {playing ? "Pause" : ended ? "Replay" : "Play"}
        </button>}
      </div>
    </div>
  );
}
