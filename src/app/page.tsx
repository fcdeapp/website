"use client";

import Head from "next/head";
import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import { motion, MotionConfig, type Variants } from "framer-motion";
import styles from "../styles/Home.module.css";
import WebFooter from "../components/WebFooter";
import AbrodyIcon from "../components/AbrodyIcon";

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
    title: "A little learning, every day.",
    caption: "Lessons and short quizzes, together in one place.",
    src: "/journey/iPhoneEN261202S.png",
  },
  {
    title: "Keep the words you find.",
    caption: "Build a vocabulary collection from your own photos.",
    src: "/journey/iPhoneEN261202S2.png",
  },
  {
    title: "Look a little closer.",
    caption: "Explore selected objects in 3D, from every angle.",
    src: "/journey/iPhoneEN261202S3.png",
  },
];

/* The Abrody app's motion: long, soft ease-out with a small lift. */
const EASE = [0.22, 1, 0.36, 1] as const;
const CARDS = [
  { src: "/company/card-1.webp", alt: "A word card made from a photo of a grapefruit tart" },
  { src: "/company/card-2.webp", alt: "A word card made from a photo of pancakes" },
  { src: "/company/card-3.webp", alt: "A word card made from a photo of a roll cake" },
];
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

        <title>Abrody | Learn Languages from What You See</title>

        <meta
          name="description"
          content="Abrody is a visual language learning app. Take a photo, turn real objects into vocabulary, practice with short quizzes, and remember words through your own moments."
        />

        <meta
          property="og:title"
          content="Abrody — Learn languages from what you see"
        />
        <meta
          name="twitter:title"
          content="Abrody — Learn languages from what you see"
        />

        <meta
          property="og:description"
          content="Start with a photo, explore words visually, and practice with short quizzes that fit your day."
        />
        <meta
          name="twitter:description"
          content="Visual vocabulary, 3D-style exploration, and quick quizzes for everyday language learning."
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
          content="Abrody visual language learning app"
        />
      </Head>
      <MotionConfig reducedMotion="user">
      <div className={styles.page}>
        <section className={styles.hero} aria-labelledby="home-title">
          <motion.div className={styles.heroCopy} initial="hidden" animate="visible" variants={group}>
            <motion.h1 id="home-title" variants={rise}>
              Learn the words
              <br />
              around you.
            </motion.h1>
            <motion.p className={styles.heroText} variants={rise}>
              A bowl on the table. A pair of shoes by the door. Turn the things
              around you into words you’ll remember.
            </motion.p>
            <motion.div className={styles.heroActions} variants={rise}>
              <a className={styles.storeDark} href={IOS_LINKS[0].href} target="_blank" rel="noopener noreferrer">
                <AppleMark /> App Store
              </a>
              <a className={styles.storeLight} href={ANDROID_LINK} target="_blank" rel="noopener noreferrer">
                <PlayMark /> Google Play
              </a>
            </motion.div>
            <motion.a className={styles.textLink} href="#how" variants={rise}>
              How it works
            </motion.a>
          </motion.div>

          {/* Three Abrody word cards, fanned out with plenty of room around them. */}
          <div className={styles.cardStage} aria-label="Abrody word cards">
            <div className={styles.cardFan}>
              {CARDS.map((card, i) => (
                <motion.div key={card.src} className={`${styles.fanCard} ${styles[`fanCard${i}`]}`}
                  initial={{ opacity: 0, y: 40, rotate: 0, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, rotate: [-7, 0, 7][i], scale: 1 }}
                  transition={{ duration: 1.2, ease: EASE, delay: 0.25 + i * 0.14 }}>
                  <div className={styles.fanFloat} style={{ animationDelay: `${i * -2.2}s` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={card.src} alt={card.alt} width={1026} height={1283} loading="eager" decoding="async" />
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.how} id="how" aria-labelledby="how-title">
          <motion.div className={styles.sectionIntro} {...inView} variants={rise}>
            <h2 id="how-title">
              Start with something
              <br />
              you already know.
            </h2>
          </motion.div>
          <motion.div className={styles.steps} {...inView} variants={group}>
            <motion.article variants={rise}>
              <h3>Take a photo.</h3>
              <p>
                Your morning coffee, your desk, the view outside. Start with a
                moment from your day.
              </p>
            </motion.article>
            <motion.article variants={rise}>
              <h3>Find the words.</h3>
              <p>
                Explore objects in your photo, learn their meanings, and see how
                to use them in a sentence.
              </p>
            </motion.article>
            <motion.article variants={rise}>
              <h3>Come back to them.</h3>
              <p>
                Save your vocabulary and revisit it in short quizzes. A few
                words at a time.
              </p>
            </motion.article>
          </motion.div>
        </section>

        <section className={styles.appSection} aria-labelledby="app-title">
          <motion.div className={styles.sectionHeading} {...inView} variants={group}>
            <motion.h2 id="app-title" variants={rise}>See it. Keep it. Use it.</motion.h2>
            <motion.p variants={rise}>
              Your photos become a collection of things you can say.
            </motion.p>
          </motion.div>
          <motion.div className={styles.screens} {...inView} variants={group}>
            {SCREENS.map((screen) => (
              <motion.figure key={screen.src} variants={rise}>
                <button
                  type="button"
                  className={styles.screenButton}
                  onClick={() =>
                    setPreview({ src: screen.src, title: screen.title })
                  }
                  aria-label={`Enlarge app screenshot: ${screen.title}`}
                >
                  <Image
                    src={screen.src}
                    alt={screen.title}
                    width={1290}
                    height={2796}
                    unoptimized
                    loading="lazy"
                  />
                  <span aria-hidden="true">View</span>
                </button>
                <figcaption>
                  <h3>{screen.title}</h3>
                  <p>{screen.caption}</p>
                </figcaption>
              </motion.figure>
            ))}
          </motion.div>
        </section>

        <section
          className={styles.download}
          id="download"
          aria-labelledby="download-title"
        >
          <motion.div className={styles.downloadInner} {...inView} variants={group}>
            <motion.div variants={rise}>
              <h2 id="download-title">Learn wherever you are.</h2>
              <p>Available on iPhone, iPad, and Android.</p>
            </motion.div>
            <motion.div className={styles.stores} variants={rise}>
              <div className={styles.storeButtons}>
                <a className={styles.storeDark} href={IOS_LINKS[0].href} target="_blank" rel="noopener noreferrer">
                  <AppleMark /> App Store
                </a>
                <a className={styles.storeLight} href={ANDROID_LINK} target="_blank" rel="noopener noreferrer">
                  <PlayMark /> Google Play
                </a>
              </div>
              <div className={styles.countryLinks} aria-label="Other App Store regions">
                {IOS_LINKS.map((link) => (
                  <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                ))}
              </div>
            </motion.div>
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
                aria-label="Close preview">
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
