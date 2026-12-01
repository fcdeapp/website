"use client";

import React from "react";
import { motion, MotionConfig, type Variants } from "framer-motion";
import styles from "../../styles/pages/AbrodyAbout.module.css";
import WebFooter from "../WebFooter";

/* The Abrody app's motion: long, soft ease-out with a small lift. */
const EASE = [0.22, 1, 0.36, 1] as const;

const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: EASE, delay: i * 0.08 },
  }),
};

const group: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09 } },
};

type Lang = "ko" | "en";

const IOS_URL = { ko: "https://apps.apple.com/kr/app/id6743047157", en: "https://apps.apple.com/app/id6743047157" };
const ANDROID_URL = "https://play.google.com/store/apps/details?id=com.fcdeapp.facade";

const COPY = {
  ko: {
    title: "Abrody | 사진으로 배우는 언어",
    description: "사진 속 사물이 배우는 언어의 단어가 되는 언어 학습 앱, Abrody.",
    heroTitle: ["찍은 사진이", "오늘의 단어가 돼요"],
    heroLead:
      "책상 위 컵, 길에서 본 간판. 사진을 찍으면 Abrody가 사물을 오려 내고 배우는 언어로 이름을 붙여 줘요. 그렇게 모은 단어는 대화와 퀴즈에서 다시 만나요.",
    ctaPrimary: "앱 받기",
    ctaSecondary: "어떻게 배우나요",
    sticker: { word: "la tasse", meaning: "컵, 잔" },
    floatWords: ["the cup", "die Tasse", "コップ", "la taza"],
    whyTitle: "외우는 대신, 알아보게 돼요",
    whyLead: "직접 본 것에서 시작한 단어는 오래 남아요. Abrody는 그 단어를 대화와 복습까지 이어 줘요.",
    features: [
      { icon: "photo", title: "사진 단어장", body: "사진 속 사물을 골라 단어로 저장해요. 오려 낸 모양 그대로 남아서, 다시 보면 그 장면이 함께 떠올라요." },
      { icon: "chat", title: "브로디와 대화", body: "AI 친구 브로디와 배운 단어로 이야기해 보세요. 어색한 문장은 자연스럽게 고쳐 줘요." },
      { icon: "quiz", title: "가벼운 퀴즈", body: "단어, 문법, 표현을 몇 문제씩 풀면서 제대로 기억하고 있는지 확인해요." },
      { icon: "calendar", title: "쌓이는 기록", body: "오늘 배운 단어와 푼 퀴즈가 캘린더에 차곡차곡 남아요." },
    ],
    howTitle: "세 걸음이면 충분해요",
    steps: [
      { title: "찍기", body: "주변에서 눈에 띄는 걸 찍어요. 카메라를 켜는 것부터가 공부의 시작이에요." },
      { title: "고르기", body: "사진 속에서 배우고 싶은 사물을 골라요. 테두리를 따라 오려져 단어장에 담겨요." },
      { title: "다시 만나기", body: "대화와 퀴즈에서 그 단어를 써 보며 내 말로 만들어요." },
    ],
    endTitle: "오늘 본 것 하나로 시작해 보세요",
    endLead: "iPhone과 Android에서 무료로 시작할 수 있어요.",
    appStore: "App Store",
    googlePlay: "Google Play",
  },
  en: {
    title: "Abrody | Learn a language from your photos",
    description: "Abrody turns the things in your photos into words in the language you're learning.",
    heroTitle: ["Your photos become", "today's words"],
    heroLead:
      "A mug on your desk, a sign down the street. Take a photo and Abrody cuts out the object and names it in the language you're learning. Then you'll meet those words again in chats and quick quizzes.",
    ctaPrimary: "Get the app",
    ctaSecondary: "How it works",
    sticker: { word: "la tasse", meaning: "cup, mug" },
    floatWords: ["la taza", "die Tasse", "コップ", "컵"],
    whyTitle: "Less memorizing, more recognizing",
    whyLead: "Words you found yourself tend to stay. Abrody carries them on into conversation and review.",
    features: [
      { icon: "photo", title: "Photo vocabulary", body: "Pick an object in a photo and save it as a word. It keeps its cut-out shape, so the scene comes back with it." },
      { icon: "chat", title: "Chat with Brody", body: "Practice your new words with Brody, your AI friend. Awkward sentences get a gentle fix." },
      { icon: "quiz", title: "Quick quizzes", body: "A few questions at a time on words, grammar and expressions, to check what really stuck." },
      { icon: "calendar", title: "A record that grows", body: "The words you learned and the quizzes you took build up in your calendar." },
    ],
    howTitle: "Three steps, that's all",
    steps: [
      { title: "Snap", body: "Take a photo of something that catches your eye. That's where the lesson starts." },
      { title: "Pick", body: "Choose the object you want to learn. It's cut out along its outline and goes into your word list." },
      { title: "Meet it again", body: "Use the word in chats and quizzes until it feels like your own." },
    ],
    endTitle: "Start with one thing you saw today",
    endLead: "Free to start on iPhone and Android.",
    appStore: "App Store",
    googlePlay: "Google Play",
  },
} as const;

/* Line icons on the app's 24-unit grid with round 1.8 strokes. */
function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    photo: (<><rect x="3.5" y="5.5" width="17" height="14" rx="4" /><circle cx="12" cy="12.5" r="3.5" /><path d="M8.5 5.5 9.8 3.8h4.4l1.3 1.7" /></>),
    chat: (<><path d="M4 11.5c0-4 3.6-7 8-7s8 3 8 7-3.6 7-8 7c-1 0-2-.15-2.9-.45L5 19.5l1.1-3.3C4.8 14.9 4 13.3 4 11.5Z" /></>),
    quiz: (<><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.3" /><path d="M12 16.8h.01" /></>),
    calendar: (<><rect x="4" y="5.5" width="16" height="14.5" rx="4" /><path d="M8 3.5v4M16 3.5v4M4 10h16" /><path d="M12 14.5h.01" /></>),
  };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths[name]}
    </svg>
  );
}

/* The word card from the app: a cut-out object with a white outline, the word in rounded lettering. */
function HeroSticker({ word, meaning }: { word: string; meaning: string }) {
  return (
    <div className={styles.stickerCard}>
      <div className={styles.stickerPlate}>
        <motion.svg
          className={styles.stickerShape}
          viewBox="0 0 200 170"
          aria-hidden
          animate={{ y: [0, -6, 0], rotate: [-1.2, 1.2, -1.2] }}
          transition={{ duration: 7, ease: "easeInOut", repeat: Infinity }}
        >
          <defs>
            <linearGradient id="abrody-mug" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#E9A27F" />
              <stop offset="1" stopColor="#C8664E" />
            </linearGradient>
            <linearGradient id="abrody-mug-in" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F4E6DE" />
              <stop offset="1" stopColor="#D9C2B6" />
            </linearGradient>
          </defs>
          {/* outline (white sticker border) */}
          <path d="M42 46c0-8 26-14 58-14s58 6 58 14l-8 86c-1 14-22 22-50 22s-49-8-50-22Z" fill="#fff" stroke="#fff"
            strokeWidth="16" strokeLinejoin="round" />
          <path d="M150 64c22-2 30 10 28 24-2 15-16 24-34 22" fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round" />
          {/* mug */}
          <path d="M150 64c22-2 30 10 28 24-2 15-16 24-34 22" fill="none" stroke="#C8664E" strokeWidth="10" strokeLinecap="round" />
          <path d="M42 46c0-8 26-14 58-14s58 6 58 14l-8 86c-1 14-22 22-50 22s-49-8-50-22Z" fill="url(#abrody-mug)" />
          <ellipse cx="100" cy="46" rx="58" ry="12" fill="url(#abrody-mug-in)" />
          <path d="M62 70c2 22 4 44 7 62" stroke="#fff" strokeOpacity=".35" strokeWidth="6" strokeLinecap="round" fill="none" />
        </motion.svg>
      </div>
      <p className={styles.stickerWord}>{word}</p>
      <p className={styles.stickerMeaning}>{meaning}</p>
      <div className={styles.stickerFoot}>
        <span className={styles.wordmark}>Abrody<span className={styles.dot}>.</span></span>
      </div>
    </div>
  );
}

export default function AbrodyAbout({ lang }: { lang: Lang }) {
  const c = COPY[lang];

  return (
    <MotionConfig reducedMotion="user">
      {/* Rounded lettering used for words and numbers in the app. */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* React 19 hoists stylesheets that carry a precedence into <head>. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sour+Gummy:wght@700&display=swap"
        {...({ precedence: "default" } as Record<string, string>)} />
      <title>{c.title}</title>
      <meta name="description" content={c.description} />

      <main className={styles.page} lang={lang}>
        {/* Hero */}
        <section className={styles.hero}>
          <motion.div className={styles.heroText} initial="hidden" animate="visible" variants={group}>
            <motion.span className={styles.brandPill} variants={rise}>
              Abrody<span className={styles.dot}>.</span>
            </motion.span>
            <motion.h1 className={styles.heroTitle} variants={rise}>
              {c.heroTitle[0]}
              <br />
              <span className={styles.heroTitleSoft}>{c.heroTitle[1]}</span>
            </motion.h1>
            <motion.p className={styles.heroLead} variants={rise}>{c.heroLead}</motion.p>
            <motion.div className={styles.ctas} variants={rise}>
              <a href="#download" className={styles.primary}>{c.ctaPrimary}</a>
              <a href="#how" className={styles.secondary}>{c.ctaSecondary}</a>
            </motion.div>
          </motion.div>

          <motion.div
            className={styles.heroVisual}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1, ease: EASE, delay: 0.2 }}
          >
            <HeroSticker word={c.sticker.word} meaning={c.sticker.meaning} />
            {c.floatWords.map((w, i) => (
              <motion.span
                key={w}
                className={`${styles.floatWord} ${styles[`float${i}`]}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1, y: [0, i % 2 ? 6 : -6, 0] }}
                transition={{
                  opacity: { duration: 0.8, ease: EASE, delay: 0.5 + i * 0.12 },
                  scale: { duration: 0.8, ease: EASE, delay: 0.5 + i * 0.12 },
                  y: { duration: 6 + i, ease: "easeInOut", repeat: Infinity, delay: 1 + i * 0.3 },
                }}
                aria-hidden
              >
                {w}
              </motion.span>
            ))}
          </motion.div>
        </section>

        {/* Why */}
        <section className={styles.section} id="why">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }} variants={group}>
            <motion.h2 className={styles.sectionTitle} variants={rise}>{c.whyTitle}</motion.h2>
            <motion.p className={styles.sectionLead} variants={rise}>{c.whyLead}</motion.p>
          </motion.div>
          <motion.div className={styles.features} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.2 }} variants={group}>
            {c.features.map((f) => (
              <motion.article key={f.title} className={styles.feature} variants={rise}>
                <span className={styles.island}><Icon name={f.icon} /></span>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </motion.article>
            ))}
          </motion.div>
        </section>

        {/* How */}
        <section className={styles.section} id="how">
          <motion.h2 className={styles.sectionTitle} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.6 }} variants={rise}>
            {c.howTitle}
          </motion.h2>
          <motion.ol className={styles.steps} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.25 }} variants={group}>
            {c.steps.map((s, i) => (
              <motion.li key={s.title} className={styles.step} variants={rise}>
                <span className={styles.stepNum}>{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
              </motion.li>
            ))}
          </motion.ol>
        </section>

        {/* Download */}
        <section className={styles.section} id="download">
          <motion.div className={styles.endCard} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.4 }} variants={group}>
            <motion.h2 className={styles.endTitle} variants={rise}>{c.endTitle}</motion.h2>
            <motion.p className={styles.endLead} variants={rise}>{c.endLead}</motion.p>
            <motion.div className={styles.ctas} variants={rise}>
              <a href={IOS_URL[lang]} target="_blank" rel="noopener noreferrer" className={styles.primary}>{c.appStore}</a>
              <a href={ANDROID_URL} target="_blank" rel="noopener noreferrer" className={styles.secondaryOnSoft}>{c.googlePlay}</a>
            </motion.div>
          </motion.div>
        </section>
      </main>

      <WebFooter />
    </MotionConfig>
  );
}
