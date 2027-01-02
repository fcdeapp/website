"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import PreviewDialog, { PreviewLink, type Language, type PreviewLinkProps } from "./PreviewDialog";
import s from "./irPreview.module.css";

const edition = "2027.01";
const folder = `/modular-robot/video/${edition}/`;
// The dialog plays a 1920 px copy. Downloads keep the full 3840 px frame.
const stream = (lang: Language) => `${folder}${lang}.mp4`;
const fileName = (lang: Language) => `DEULSO_VIDEO_${edition}_${lang.toUpperCase()}.mp4`;
const megabytes = { ko: 68, en: 71 };

export default function VideoLink({ lang, ...link }: PreviewLinkProps) {
  return <PreviewLink {...link} href={stream(lang)}
    preview={close => <Player lang={lang} onClose={close} />} />;
}

function Player({lang, onClose}: {lang: Language; onClose: () => void}) {
  const t = (ko: string, en: string) => lang === "ko" ? ko : en;
  const [language, setLanguage] = useState(lang);
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const resume = useRef<{time: number; playing: boolean} | null>(null);
  const file = fileName(language);

  useEffect(() => {
    // Opening the dialog is the play gesture. The controls remain if a browser declines.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {});
  }, []);

  const changeLanguage = (code: Language) => {
    if (code === language) return;
    const current = video.current;
    // Both films share one timeline, so keep the place. A pending switch already holds it.
    if (current && !resume.current) {
      resume.current = current.ended ? {time: 0, playing: false}
        : {time: current.currentTime, playing: !current.paused};
    }
    setFailed(false);
    setLanguage(code);
  };

  return <PreviewDialog lang={lang} className={s.film} onClose={onClose}
    label={t("소개 영상 미리보기", "Intro video preview")}
    title={t("소개 영상", "Intro video")}
    detail={<time dateTime="PT30S">{t("30초", "30 seconds")}</time>}
    language={language} languageLabel={t("영상 언어", "Video language")} onLanguage={changeLanguage}
    href={folder + file} file={file} format="MP4">
    <div className={s.pane}>
      {failed
        ? <div className={s.error} role="alert">{t("영상을 재생하지 못했습니다.", "Video unavailable.")}
            <a href={stream(language)} target="_blank" rel="noopener">{t("새 탭에서 보기", "Open in a new tab")}</a>
          </div>
        : <video ref={video} src={stream(language)} poster={`${folder}${language}.webp`}
            controls controlsList="nodownload" playsInline preload="metadata" lang={language}
            aria-label={language === "ko" ? "들소 소개 영상" : "Deulso intro video"}
            onLoadedMetadata={event => {
              const at = resume.current;
              resume.current = null;
              if (!at) return;
              if (at.time) event.currentTarget.currentTime = at.time;
              if (at.playing) event.currentTarget.play().catch(() => {});
            }}
            onError={() => setFailed(true)} />}
    </div>
    <div className={s.controls}>
      <a href={stream(language)} target="_blank" rel="noopener">
        {t("새 탭에서 보기", "Open in a new tab")} <ArrowUpRight size={15} aria-hidden="true" />
      </a>
      <span>{t("다운로드", "Download")} 3840 × 1646 · {megabytes[language]} MB</span>
    </div>
  </PreviewDialog>;
}
