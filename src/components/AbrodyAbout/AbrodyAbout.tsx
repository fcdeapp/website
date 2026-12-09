"use client";

import React, { useRef } from "react";
import { motion, MotionConfig, useScroll, useSpring, useTransform, type Variants } from "framer-motion";
import styles from "../../styles/pages/AbrodyAbout.module.css";
import WebFooter from "../WebFooter";
import VideoDemo from "../VideoDemo";
import BrandFilm from "./BrandFilm";

/* The Abrody app's motion: long, soft ease-out with a small lift. */
const EASE = [0.22, 1, 0.36, 1] as const;

const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } },
};
const group: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.1 } } };

type Lang = "ko" | "en";

const IOS_URL = { ko: "https://apps.apple.com/kr/app/id6743047157", en: "https://apps.apple.com/app/id6743047157" };
const ANDROID_URL = "https://play.google.com/store/apps/details?id=com.fcdeapp.facade";

const COPY = {
  ko: {
    title: "Abrody | 나의 순간을 외국어로 모으다",
    description: "좋아하는 디저트, 산책길의 꽃, 여행에서 발견한 것들. 나의 순간을 외국어로 모으는 Abrody.",
    heroTitle: ["나의 순간을,", "다른 언어로."],
    heroLead:
      "좋아하는 디저트, 산책길의 꽃, 여행에서 발견한 것들. 그냥 지나치기 아쉬운 순간을 사진으로 남기고, 다른 언어의 단어로 모아 보세요.",
    shots: ["/company/card-1.webp", "/company/card-2.webp", "/company/card-3.webp"],
    shotAlt: ["자몽 타르트 사진으로 만든 단어 카드", "팬케이크 사진으로 만든 단어 카드", "롤케이크 사진으로 만든 단어 카드"],
    demos: [
      { name: "discovery-waffle", title: "사진 한 장에, 새로운 단어 하나.", description: "사진 속 사물을 오려 내고, 원하는 언어로 이름을 붙여요. 뜻과 예문을 함께 보며 나만의 단어장을 채워 보세요." },
      { name: "tactile-fillet", title: "다시 꺼내 보고 싶은 순간들.", description: "손끝으로 돌려 보는 3D, 사진으로 남긴 단어 카드. 좋아했던 순간을 나만의 방식으로 간직해 보세요.", caption: "3D와 단어 카드" },
    ],
    endTitle: "오늘의 순간 하나부터 모아 보세요",
    appStore: "App Store에서 받기",
    googlePlay: "Google Play에서 받기",
  },
  en: {
    title: "Abrody | Your moments, in another language",
    description: "Collect the things you notice, in another language. Your photos become a collection of words that's yours.",
    heroTitle: ["Your moments,", "in another language."],
    heroLead:
      "A favourite dessert. A flower on your walk. Something new on a trip. Turn the things you notice into a collection of words that’s yours.",
    shots: ["/company/card-1.webp", "/company/card-2.webp", "/company/card-3.webp"],
    shotAlt: ["A word card made from a photo of a grapefruit tart", "A word card made from a photo of pancakes", "A word card made from a photo of a roll cake"],
    demos: [
      { name: "discovery-waffle", title: "A new word in every photo.", description: "Cut out an object from your photo and give it a name in another language. Explore its meaning and examples as you build your own collection." },
      { name: "tactile-fillet", title: "Moments worth keeping.", description: "Turn an object in 3D. Keep a photo as a word card. A little of the moment stays with every word you collect.", caption: "3D & word cards" },
    ],
    endTitle: "Collect your first word.",
    appStore: "Download on the App Store",
    googlePlay: "Get it on Google Play",
  },
} as const;

function AppleMark() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 19" aria-hidden fill="currentColor">
      <path d="M13.2 10.1c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.9-3.5.9-.7 0-1.9-.8-3.1-.8C3.6 4.8 2.1 5.7 1.3 7.2c-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.7 2.4 2.9 2.4 1.2 0 1.6-.8 3-.8 1.4 0 1.8.8 3.1.7 1.3 0 2.1-1.2 2.8-2.3.9-1.3 1.3-2.6 1.3-2.7 0 0-2.5-1-2.4-3.9ZM10.9 3c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3Z" />
    </svg>
  );
}

function PlayMark() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden>
      <path d="M1 1.2 9.3 9 1 16.8c-.3-.2-.5-.6-.5-1V2.2c0-.4.2-.8.5-1Z" fill="currentColor" opacity=".9" />
      <path d="m12 6.4-2.7 2.6L12 11.6l3-1.7c.7-.4.7-1.4 0-1.8L12 6.4Z" fill="currentColor" opacity=".7" />
      <path d="M1 1.2c.3-.3.8-.3 1.2-.1L12 6.4 9.3 9 1 1.2Z" fill="currentColor" opacity=".8" />
      <path d="M9.3 9 12 11.6l-9.8 5.3c-.4.2-.9.2-1.2-.1L9.3 9Z" fill="currentColor" opacity=".6" />
    </svg>
  );
}

function StoreButtons({ lang, dark = true }: { lang: Lang; dark?: boolean }) {
  const c = COPY[lang];
  return (
    <div className={styles.stores}>
      <a href={IOS_URL[lang]} target="_blank" rel="noopener noreferrer" className={dark ? styles.storeDark : styles.storeLight}>
        <AppleMark /> {c.appStore}
      </a>
      <a href={ANDROID_URL} target="_blank" rel="noopener noreferrer" className={styles.storeLight}>
        <PlayMark /> {c.googlePlay}
      </a>
    </div>
  );
}

/* Three store screenshots, slightly fanned; they drift apart a little as the page scrolls. */
function ScreenStack({ shots, alts }: { shots: readonly string[]; alts: readonly string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 60, damping: 20, mass: 0.6 });
  const sideY = useTransform(p, [0, 1], [24, -24]);
  const midY = useTransform(p, [0, 1], [-12, 12]);
  const motionY = [sideY, midY, sideY];
  return (
    <div ref={ref} className={styles.stack}>
      {shots.map((src, i) => (
        <motion.div
          key={src}
          className={`${styles.shot} ${styles[`shot${i}`]}`}
          style={{ y: motionY[i] }}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease: EASE, delay: 0.25 + [0.15, 0, 0.3][i] }}
        >
          <img src={src} alt={alts[i]} width={1026} height={1283} loading="eager" decoding="async" />
        </motion.div>
      ))}
    </div>
  );
}

export default function AbrodyAbout({ lang }: { lang: Lang }) {
  const c = COPY[lang];

  return (
    <MotionConfig reducedMotion="user">
      <title>{c.title}</title>
      <meta name="description" content={c.description} />

      <main className={styles.page} lang={lang}>
        <section className={styles.hero}>
          <motion.div className={styles.heroText} initial="hidden" animate="visible" variants={group}>
            <motion.h1 className={styles.heroTitle} variants={rise}>
              {c.heroTitle[0]}
              <br />
              {c.heroTitle[1]}
            </motion.h1>
            <motion.p className={styles.heroLead} variants={rise}>{c.heroLead}</motion.p>
            <motion.div variants={rise}><StoreButtons lang={lang} /></motion.div>
            {lang === "ko" && (
              <motion.div variants={rise}>
                <a className={styles.languageLink} href="/about?lang=en" hrefLang="en">
                  영문 버전으로 보기
                </a>
              </motion.div>
            )}
          </motion.div>
          <ScreenStack shots={c.shots} alts={c.shotAlt} />
        </section>

        {lang === "ko" && <BrandFilm />}

        <div className={styles.demos}>
          {c.demos.map((demo) => (
            <section className={styles.demoSection} key={demo.name} aria-labelledby={`demo-${demo.name}`}>
              <div className={styles.demoText}>
                <h2 id={`demo-${demo.name}`}>{demo.title}</h2>
                <p>{demo.description}</p>
              </div>
              <div className={styles.demoMedia}>
                <VideoDemo {...demo} lang={lang} />
              </div>
            </section>
          ))}
        </div>

        <section className={styles.end}>
          <motion.div className={styles.endInner} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }} variants={group}>
            <motion.h2 className={styles.endTitle} variants={rise}>{c.endTitle}</motion.h2>
            <motion.div variants={rise}><StoreButtons lang={lang} /></motion.div>
          </motion.div>
        </section>
      </main>

      <WebFooter lang={lang} />
    </MotionConfig>
  );
}
