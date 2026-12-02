"use client";

import React, { useRef } from "react";
import { motion, MotionConfig, useScroll, useSpring, useTransform, type Variants } from "framer-motion";
import styles from "../../styles/pages/AbrodyAbout.module.css";
import WebFooter from "../WebFooter";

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
    title: "Abrody | 사진으로 배우는 언어",
    description: "사진 속 사물이 배우는 언어의 단어가 되는 언어 학습 앱, Abrody.",
    heroTitle: ["찍은 사진이", "오늘의 단어가 돼요"],
    heroLead:
      "책상 위 컵, 길에서 본 간판. 사진을 찍으면 Abrody가 사물을 오려 내고 배우는 언어로 이름을 붙여 줘요.",
    shots: ["/company/card-1.webp", "/company/card-2.webp", "/company/card-3.webp"],
    shotAlt: ["자몽 타르트 사진으로 만든 단어 카드", "팬케이크 사진으로 만든 단어 카드", "롤케이크 사진으로 만든 단어 카드"],
    listTitle: "Abrody에서 하는 일",
    list: [
      { title: "사진 단어장", body: "사진 속 사물을 골라 단어로 저장해요. 오려 낸 모양 그대로 남아서, 다시 보면 그 장면이 함께 떠올라요." },
      { title: "브로디와 대화", body: "AI 친구 브로디와 배운 단어로 이야기해 보세요. 어색한 문장은 자연스럽게 고쳐 줘요." },
      { title: "퀴즈", body: "단어, 문법, 표현을 몇 문제씩 풀면서 제대로 기억하고 있는지 확인해요." },
      { title: "캘린더", body: "오늘 배운 단어와 푼 퀴즈가 날짜별로 남아요. 꾸준히 했는지 한눈에 보여요." },
    ],
    note: "교재 속 예문 대신, 오늘 내가 본 것으로 시작해요.",
    endTitle: "오늘 본 것 하나로 시작해 보세요",
    appStore: "App Store에서 받기",
    googlePlay: "Google Play에서 받기",
  },
  en: {
    title: "Abrody | Learn a language from your photos",
    description: "Abrody turns the things in your photos into words in the language you're learning.",
    heroTitle: ["Your photos become", "today's words"],
    heroLead:
      "A mug on your desk, a sign down the street. Take a photo and Abrody cuts out the object and names it in the language you're learning.",
    shots: ["/company/card-1.webp", "/company/card-2.webp", "/company/card-3.webp"],
    shotAlt: ["A word card made from a photo of a grapefruit tart", "A word card made from a photo of pancakes", "A word card made from a photo of a roll cake"],
    listTitle: "What you do in Abrody",
    list: [
      { title: "Photo vocabulary", body: "Pick an object in a photo and save it as a word. It keeps its cut-out shape, so the scene comes back with it." },
      { title: "Chat with Brody", body: "Practice your new words with Brody, your AI friend. Awkward sentences get a gentle fix." },
      { title: "Quizzes", body: "A few questions at a time on words, grammar and expressions, to check what really stuck." },
      { title: "Calendar", body: "The words you learned and the quizzes you took stay on their day, so you can see how steady you've been." },
    ],
    note: "Start from what you saw today, not from a textbook sentence.",
    endTitle: "Start with one thing you saw today",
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
          </motion.div>
          <ScreenStack shots={c.shots} alts={c.shotAlt} />
        </section>

        <section className={styles.listSection}>
          <motion.h2 className={styles.listTitle} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.8 }} variants={rise}>
            {c.listTitle}
          </motion.h2>
          <motion.ul className={styles.list} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.2 }} variants={group}>
            {c.list.map((item) => (
              <motion.li key={item.title} className={styles.row} variants={rise}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </motion.li>
            ))}
          </motion.ul>
        </section>

        <motion.p className={styles.note} initial="hidden" whileInView="visible"
          viewport={{ once: true, amount: 0.8 }} variants={rise}>
          {c.note}
        </motion.p>

        <section className={styles.end}>
          <motion.div className={styles.endInner} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }} variants={group}>
            <motion.h2 className={styles.endTitle} variants={rise}>{c.endTitle}</motion.h2>
            <motion.div variants={rise}><StoreButtons lang={lang} /></motion.div>
          </motion.div>
        </section>
      </main>

      <WebFooter />
    </MotionConfig>
  );
}
