"use client";

import { useAbrodyLanguage } from "../i18n/AbrodyLanguage";

import Head from "next/head";
import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig, type Variants } from "framer-motion";
import styles from "../styles/Home.module.css";
import VideoDemo from "../components/VideoDemo";
import WebFooter from "../components/WebFooter";
import AbrodyIcon from "../components/AbrodyIcon";
import CardFan from "../components/CardFan";

type DownloadLink = { label: string; href: string };
type Preview = { src: string; title: string };


const IOS_LINKS: DownloadLink[] = [
  { label: "Canada", href: "https://apps.apple.com/ca/app/id6743047157" },
  { label: "Australia", href: "https://apps.apple.com/au/app/id6743047157" },
  { label: "UK", href: "https://apps.apple.com/gb/app/id6743047157" },
  { label: "Korea", href: "https://apps.apple.com/kr/app/id6743047157" },
];

const ANDROID_LINK =
  "https://play.google.com/store/apps/details?id=com.fcdeapp.facade";

const SCREENS = [
  {
    title: "Make those words your own.",
    caption: "Revisit the words you’ve collected with lessons and short quizzes.",
    src: "/journey/iPhoneEN261202S.png",
  },
  {
    title: "A new word in every photo.",
    caption: "Keep the things you notice, with words to remember them by.",
    src: "/journey/iPhoneEN261202S2.png",
  },
  {
    title: "Moments worth keeping.",
    caption: "From objects in 3D to photo word cards, keep a little of the moment.",
    src: "/journey/iPhoneEN261202S3.png",
  },
];

/* The Abrody app's motion: long, soft ease-out with a small lift. */
const EASE = [0.22, 1, 0.36, 1] as const;
const DOWNLOAD_CARDS = ["/company/card-coffee.webp", "/company/card-sushi.webp", "/company/card-plate.webp"];
const CARDS = [
  { src: "/company/card-1.webp", alt: "A word card made from a photo of a grapefruit tart" },
  { src: "/company/card-pancake.webp", alt: "A word card made from a photo of pancakes" },
  { src: "/company/card-3.webp", alt: "A word card made from a photo of a roll cake" },
];
/* What the reader gets; shown as faint icons, each explained on hover, tap or focus. */
const VALUES = [
  { icon: "photo", title: "Today’s moment, today’s word.", text: "No list to memorise. Whatever caught your eye today is today’s word." },
  { icon: "heart", title: "Remembered with the moment.", text: "It’s your own photo, so the word brings the moment back." },
  { icon: "learn", title: "A word album of your own.", text: "Each photo becomes a card. Flip back through them anytime." },
] as const;

const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } },
};
const group: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.1 } } };
const inView = { initial: "hidden", whileInView: "visible", viewport: { once: true, amount: 0.25 } } as const;

function AppleMark() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 19" aria-hidden="true" fill="currentColor">
      <path d="M13.2 10.1c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.9-3.5.9-.7 0-1.9-.8-3.1-.8C3.6 4.8 2.1 5.7 1.3 7.2c-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.7 2.4 2.9 2.4 1.2 0 1.6-.8 3-.8 1.4 0 1.8.8 3.1.7 1.3 0 2.1-1.2 2.8-2.3.9-1.3 1.3-2.6 1.3-2.7 0 0-2.5-1-2.4-3.9ZM10.9 3c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3Z" />
    </svg>
  );
}

function PlayMark() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
      <path d="M1 1.2 9.3 9 1 16.8c-.3-.2-.5-.6-.5-1V2.2c0-.4.2-.8.5-1Z" fill="currentColor" opacity=".9" />
      <path d="m12 6.4-2.7 2.6L12 11.6l3-1.7c.7-.4.7-1.4 0-1.8L12 6.4Z" fill="currentColor" opacity=".7" />
      <path d="M1 1.2c.3-.3.8-.3 1.2-.1L12 6.4 9.3 9 1 1.2Z" fill="currentColor" opacity=".8" />
      <path d="M9.3 9 12 11.6l-9.8 5.3c-.4.2-.9.2-1.2-.1L9.3 9Z" fill="currentColor" opacity=".6" />
    </svg>
  );
}

export default function Home() {
  const { lang, copy } = useAbrodyLanguage();
  const heroWords = useRef<HTMLDivElement>(null);
  // The App Store button opens the reader's own region; the others are offered underneath.
  const mainRegion = lang === "ko" ? 3 : 0;
  const [wordsAway, setWordsAway] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!preview) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [preview]);
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <title>{copy("Abrody | Your Moments, in Another Language")}</title>

        <meta
          name="description"
          content={copy("Collect words from your own photos with Abrody. Keep everyday discoveries in another language, explore selected objects in 3D, and revisit your collection.")}
        />

        <meta
          property="og:title"
          content={copy("Abrody — Your moments, in another language")}
        />
        <meta
          name="twitter:title"
          content={copy("Abrody — Your moments, in another language")}
        />

        <meta
          property="og:description"
          content={copy("A favourite dessert. A flower on your walk. Turn the things you notice into a collection of words that’s yours.")}
        />
        <meta
          name="twitter:description"
          content={copy("Save moments as photo vocabulary, explore selected objects in 3D, and make the words you collect your own.")}
        />

        <meta property="og:type" content="website" />
        <meta
          property="og:image"
          content="https://website.fcde.app/AppIcon_A_Dot.png"
        />
        <meta property="og:url" content="https://website.fcde.app/" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="twitter:image"
          content="https://website.fcde.app/AppIcon_A_Dot.png"
        />
        <meta
          name="twitter:image:alt"
          content={copy("Abrody visual language learning app")}
        />
      </Head>
      <MotionConfig reducedMotion="user">
      <div className={styles.page}>
        <section className={styles.hero} aria-labelledby="home-title">
          <motion.div className={styles.heroCopy} initial="hidden" animate="visible" variants={group}>
            {/* Shrinks toward its corner while the word cards spread into the room it leaves. */}
            <div ref={heroWords} className={`${styles.heroWords} ${wordsAway ? styles.heroWordsAway : ""}`}>
              <motion.h1 id="home-title" variants={rise}>{copy("Your moments,")}<br />{copy("in another language.")}</motion.h1>
              <motion.p className={styles.heroText} variants={rise}>{copy("A favourite dessert. A flower on your walk. Something new on a trip. Turn the things you notice into a collection of words that’s yours.")}</motion.p>
            </div>
            <motion.div className={styles.heroActions} variants={rise}>
              <a className={styles.storeDark} href={IOS_LINKS[mainRegion].href} target="_blank" rel="noopener noreferrer">
                <AppleMark /> App Store
              </a>
              <a className={styles.storeLight} href={ANDROID_LINK} target="_blank" rel="noopener noreferrer">
                <PlayMark /> Google Play
              </a>
            </motion.div>
            <motion.a className={styles.textLink} href="#how" variants={rise}>{copy("How it works")}</motion.a>
          </motion.div>

          {/* Three Abrody word cards; on hover (or tap) the rest of the collection fans out and gathers back. */}
          <CardFan cards={CARDS.map((card) => ({ src: card.src, alt: copy(card.alt) }))} label={copy("Abrody word cards")} words={heroWords} onWordsAway={setWordsAway} />
        </section>

        <section className={styles.how} id="how" aria-labelledby="how-title">
          <div className={styles.howCopy}>
            <motion.div className={styles.sectionIntro} {...inView} variants={group}>
              <motion.h2 id="how-title" variants={rise}>{copy("Snap it, and it’s your word.")}</motion.h2>
              <motion.p className={styles.howLead} variants={rise}>{copy("A coffee, a flower on your street. What’s in your photo becomes a word card in another language.")}</motion.p>
              <motion.div variants={rise}><ValueHints copy={copy} /></motion.div>
            </motion.div>
          </div>
          <div className={styles.howVideo}>
            <VideoDemo name="start-worth-keeping" ratio={720 / 1496} title={copy("Collect a word from a photo")}
              description={copy("A waffle is picked out of a photo, becomes a word card, and joins a growing collection.")} />
          </div>
        </section>

        <section className={styles.appSection} aria-labelledby="app-title">
          <motion.div className={styles.sectionHeading} {...inView} variants={group}>
            <motion.h2 id="app-title" variants={rise}>{copy("A collection only you could make.")}</motion.h2>
            <motion.p variants={rise}>{copy("Your photos, your discoveries. Words that bring you back to a moment.")}</motion.p>
          </motion.div>
          {/* The 3D recording leads; two app screens follow as smaller extras. */}
          <motion.div className={styles.collection} {...inView} variants={group}>
            <motion.div className={styles.collectionVideo} variants={rise}>
              <VideoDemo name="moments-worth-keeping" ratio={720 / 1496} title={copy("Moments worth keeping")}
                caption={copy("3D & word cards")}
                description={copy("A word card for a cake opens, then the cake turns in 3D.")} />
            </motion.div>
            <div className={styles.collectionText}>
              <motion.h3 variants={rise}>{copy(SCREENS[2].title)}</motion.h3>
              <motion.p variants={rise}>{copy(SCREENS[2].caption)}</motion.p>
              <motion.div className={styles.extras} variants={group}>
                {SCREENS.slice(0, 2).map((screen) => {
                  const src = lang === "ko" ? screen.src.replace("iPhoneEN", "iPhoneKR") : screen.src;
                  return (
                    <motion.figure key={screen.src} variants={rise}>
                      <button type="button" className={styles.extraShot}
                        onClick={() => setPreview({ src, title: copy(screen.title) })}
                        aria-label={`${lang === "ko" ? "앱 화면 확대" : "Enlarge app screenshot"}: ${copy(screen.title)}`}>
                        <Image src={src} alt={copy(screen.title)} width={1290} height={2796} unoptimized loading="lazy" />
                      </button>
                      <figcaption>
                        <h4>{copy(screen.title)}</h4>
                        <p>{copy(screen.caption)}</p>
                      </figcaption>
                    </motion.figure>
                  );
                })}
              </motion.div>
            </div>
          </motion.div>
        </section>

        <section
          className={styles.download}
          id="download"
          aria-labelledby="download-title"
        >
          <motion.div className={styles.downloadInner} {...inView} variants={group}>
            <div className={styles.downloadCopy}>
              <motion.h2 id="download-title" variants={rise}>{copy("Collect your first word.")}</motion.h2>
              <motion.p variants={rise}>{copy("Available on iPhone, iPad, and Android.")}</motion.p>
              <motion.div className={styles.storeButtons} variants={rise}>
                <a className={styles.storeDark} href={IOS_LINKS[mainRegion].href} target="_blank" rel="noopener noreferrer">
                  <AppleMark /> App Store
                </a>
                <a className={styles.storeLight} href={ANDROID_LINK} target="_blank" rel="noopener noreferrer">
                  <PlayMark /> Google Play
                </a>
              </motion.div>
              <motion.p className={styles.countryLinks} variants={rise}>
                <span>{copy("Other App Store regions")}</span>
                {IOS_LINKS.filter((_, i) => i !== mainRegion).map((link) => (
                  <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{copy(link.label)}</a>
                ))}
              </motion.p>
            </div>
            {/* A few cards from the collection rise in and lean over the panel's edge. */}
            <div className={styles.downloadCards} aria-hidden="true">
              {DOWNLOAD_CARDS.map((src, i) => (
                <motion.img key={src} className={`${styles.downloadCard} ${styles[`downloadCard${i}`]}`} src={src} alt="" width={1026} height={1283} loading="lazy" decoding="async" draggable={false}
                  variants={{
                    hidden: { opacity: 0, y: 80, rotate: 0 },
                    visible: { opacity: 1, y: 0, rotate: [-10, 3, 12][i], transition: { duration: 1.2, ease: EASE, delay: 0.2 + i * 0.12 } },
                  }} />
              ))}
            </div>
          </motion.div>
        </section>
      </div>
      </MotionConfig>
      <WebFooter />
      {preview && (
        <dialog
          ref={dialogRef}
          className={`${styles.dialog} ${styles.screenDialog}`}
          aria-labelledby="preview-title"
          onClose={(event) => {
            if (!event.currentTarget.open) setPreview(null);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) setPreview(null);
          }}
        >
          <div className={styles.dialogBody}>
            <div className={styles.dialogHeading}>
              <h2 id="preview-title">{preview.title}</h2>
              <button type="button" autoFocus className={styles.closeButton} onClick={() => setPreview(null)}
                aria-label={copy("Close preview")}>
                <AbrodyIcon name="close" size={23} />
              </button>
            </div>
            <Image className={styles.fullScreen} src={preview.src} alt={preview.title} width={1290} height={2796} unoptimized />
          </div>
        </dialog>
      )}
    </>
  );
}

/** Three faint icons; hovering, tapping or focusing one shows what it means underneath. */
function ValueHints({ copy }: { copy: (english: string) => string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const shown = hovered ?? pinned;
  const value = shown === null ? null : VALUES[shown];
  return (
    <div className={styles.hints}>
      <div className={styles.hintIcons} role="group" aria-label={copy("What you get")}>
        {VALUES.map((item, i) => (
          <button
            key={item.icon}
            type="button"
            className={shown === i ? styles.hintActive : undefined}
            aria-label={copy(item.title)}
            aria-expanded={shown === i}
            aria-controls="value-hint"
            onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(i); }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") setHovered(null); }}
            onFocus={() => setHovered(i)}
            onBlur={() => setHovered(null)}
            onClick={() => setPinned(pinned === i ? null : i)}
          >
            <AbrodyIcon name={item.icon} size={22} />
          </button>
        ))}
      </div>
      <div id="value-hint" className={styles.hintPanel} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {value && (
            <motion.div key={value.icon}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.35, ease: EASE }}>
              <h3>{copy(value.title)}</h3>
              <p>{copy(value.text)}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
