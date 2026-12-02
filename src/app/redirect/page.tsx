// pages/redirect.tsx
"use client";

import Head from "next/head";
import styles from "../../styles/pages/Redirect.module.css";
import React, { useEffect, useMemo, useState } from "react";

const IOS_APP_URL = "https://apps.apple.com/kr/app/id6743047157";
const ANDROID_APP_URL =
  "https://play.google.com/store/apps/details?id=com.fcdeapp.facade";
const FALLBACK_URL = "https://website.fcde.app/about-kr";

/** 브라우저 UA 기반 간단 감지 (JS 미실행 환경에서도 페이지는 200으로 그대로 노출됨) */
function detectOS(): "ios" | "android" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = (navigator.userAgent || "").toLowerCase();

  // iPadOS가 Macintosh로 나오는 케이스 보완: Mac + touch
  const isiPadOnMac =
    (navigator.platform === "MacIntel" &&
      (navigator.maxTouchPoints || 0) > 1) ||
    /ipad/.test(ua);

  if (/iphone|ipod/.test(ua) || isiPadOnMac || /ipad/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  return "other";
}

export default function RedirectLanding() {
  const [os, setOs] = useState<"ios" | "android" | "other">("other");

  // 추천 목적지 (자동 이동은 기본 비활성)
  const recommendedUrl = useMemo(() => {
    if (os === "ios") return IOS_APP_URL;
    if (os === "android") return ANDROID_APP_URL;
    return FALLBACK_URL;
  }, [os]);

  useEffect(() => {
    setOs(detectOS());

    // ⭐ 기본은 자동 이동하지 않음 → 광고/크롤러 모두 동일한 200 랜딩 페이지를 보게 함
    // 필요할 때만 ?auto=1 로 명시적으로 자동 이동을 허용
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const shouldAuto = params.get("auto") === "1";
      if (shouldAuto) {
        const t = setTimeout(() => {
          try {
            window.location.assign(recommendedUrl);
          } catch {
            window.location.href = recommendedUrl;
          }
        }, 150);
        return () => clearTimeout(t);
      }
    }
  }, [recommendedUrl]);

  return (
    <>
      <Head>
        {/* Final URL과 동일 페이지를 항상 200으로 제공 */}
        <title>앱으로 이동 | Abrody</title>
        <meta name="robots" content="all" />
        <link rel="canonical" href="https://website.fcde.app/redirect" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* JS 미실행 환경을 위한 안내 */}
        <noscript>
          {`자동 이동이 실행되지 않습니다. 아래 버튼을 눌러 이동해 주세요.`}
        </noscript>
      </Head>

      <main className={styles.container}>
        <section className={styles.card} aria-labelledby="redirect-title">
          <div className={styles.iconIsland} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/AppIcon.png" alt="" width={56} height={56} />
          </div>
          <h1 id="redirect-title" className={styles.title}>Abrody로 이동</h1>
          <p className={styles.lead}>
            사용 중인 기기의 스토어를 고르거나, 웹에서 Abrody를 먼저 살펴보세요.
          </p>

          <div className={styles.rows}>
            {DESTINATIONS.map((d) => {
              const recommended = d.os === os;
              return (
                <a key={d.os} className={`${styles.row} ${recommended ? styles.rowRecommended : ""}`}
                  href={d.url} rel="noopener">
                  <span className={styles.rowIcon} aria-hidden="true">{d.icon}</span>
                  <span className={styles.rowText}>
                    <span className={styles.rowLabel}>{d.label}</span>
                    <span className={`${styles.rowHint} ${recommended ? styles.rowHintShown : ""}`}>
                      지금 기기에 맞는 곳이에요
                    </span>
                  </span>
                  <span className={styles.chevron} aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 6l6 6-6 6" /></svg>
                  </span>
                </a>
              );
            })}
          </div>

          <details className={styles.details}>
            <summary className={styles.summary}>
              <span>자동으로 이동하고 싶다면</span>
              <svg className={styles.summaryChevron} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </summary>
            <div className={styles.detailsBody}>
              <p className={styles.note}>
                주소 끝에 <code className={styles.code}>?auto=1</code> 을 붙이면 기기에 맞는 곳으로 바로 이동해요.
              </p>
              <p className={styles.note}>
                <code className={styles.code}>website.fcde.app/redirect?auto=1</code>
              </p>
            </div>
          </details>
        </section>
      </main>
    </>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const DESTINATIONS: { os: "ios" | "android" | "other"; label: string; url: string; icon: React.ReactNode }[] = [
  {
    os: "ios", label: "App Store에서 받기", url: IOS_APP_URL,
    icon: <svg viewBox="0 0 24 24" width="20" height="20" {...stroke}><rect x="6.5" y="2.8" width="11" height="18.4" rx="3" /><path d="M10.5 18h3" /></svg>,
  },
  {
    os: "android", label: "Google Play에서 받기", url: ANDROID_APP_URL,
    icon: <svg viewBox="0 0 24 24" width="20" height="20" {...stroke}><path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.4-6.8c.6-.4.6-1.3 0-1.7L9.6 4.3C8.9 3.9 8 4.4 8 5.2z" /></svg>,
  },
  {
    os: "other", label: "웹에서 살펴보기", url: FALLBACK_URL,
    icon: <svg viewBox="0 0 24 24" width="20" height="20" {...stroke}><circle cx="12" cy="12" r="8.6" /><path d="M3.6 12h16.8M12 3.4c2.4 2.4 3.4 5.3 3.4 8.6s-1 6.2-3.4 8.6c-2.4-2.4-3.4-5.3-3.4-8.6s1-6.2 3.4-8.6z" /></svg>,
  },
];
