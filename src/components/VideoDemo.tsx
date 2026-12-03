"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./VideoDemo.module.css";

type Props = { name: string; title: string; description: string; caption?: string; compact?: boolean; edited?: boolean; lang?: "en" | "ko" };

/** Silent recordings and reels; load near the viewport and play once when visible. */
export default function VideoDemo({ name, title, description, caption, compact, edited, lang = "en" }: Props) {
  const labels = lang === "ko"
    ? { unavailable: "영상을 불러올 수 없습니다", retry: "다시 시도", edited: "일부 구간을 줄인 영상", caption: "앱 사용 화면", pause: "일시정지", replay: "다시 재생", play: "재생" }
    : { unavailable: "Video unavailable", retry: "Retry", edited: "Shortened demo", caption: "In the app", pause: "Pause", replay: "Replay", play: "Play" };
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pausedByUser = useRef(false);
  const playedByUser = useRef(false);
  const finished = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  // Version the re-encoded asset so mobile browsers don't reuse the old Level 6.2 file.
  const source = `/videos/abrody/${name}.mp4${name === "photo-to-words" ? "?v=mobile-2" : ""}`;
  const loadSource = useCallback((video: HTMLVideoElement) => {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    if (video.getAttribute("src") !== source) {
      video.src = source;
      video.load();
    }
  }, [source]);

  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;
    pausedByUser.current = false;
    playedByUser.current = false;
    finished.current = false;
    setEnded(false);
    setFailed(false);
    setPlaying(false);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      if (!visible || document.hidden || (motion.matches && !playedByUser.current) || pausedByUser.current || finished.current) {
        video.pause();
      } else if (video.getAttribute("src") === source && !video.error) {
        // Autoplay may be denied in low-power/data-saving modes. Keep manual play available.
        void video.play().catch(() => {});
      }
    };
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        loadSource(video);
        sync();
        near.disconnect();
      }
    }, { rootMargin: "240px" });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      sync();
    }, { threshold: [0, 0.2] });
    near.observe(container);
    observer.observe(video);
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
  }, [loadSource, source]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      pausedByUser.current = true;
      video.pause();
    } else {
      pausedByUser.current = false;
      playedByUser.current = true;
      loadSource(video);
      if (video.error) video.load();
      setFailed(false);
      if (finished.current) video.currentTime = 0;
      finished.current = false;
      setEnded(false);
      // Invoke synchronously inside the tap event for iOS user-gesture playback.
      void video.play().catch(() => {});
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
        {!playing && <button type="button" className={styles.playOverlay} onClick={toggle}
          aria-label={`${failed ? labels.retry : ended ? labels.replay : labels.play} ${title}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          {failed ? labels.retry : ended ? labels.replay : labels.play}
        </button>}
      </div>
      <div className={styles.controls}>
        <span>{failed ? labels.unavailable : caption ?? (edited ? labels.edited : labels.caption)}</span>
        <button type="button" onClick={toggle} aria-label={`${failed ? labels.retry : playing ? labels.pause : ended ? labels.replay : labels.play} ${title}`}>
          {failed ? labels.retry : playing ? labels.pause : ended ? labels.replay : labels.play}
        </button>
      </div>
    </div>
  );
}
