"use client";

import React from "react";
import Link from "next/link";
import { motion, MotionConfig, Variants } from "framer-motion";
import styles from "../../styles/pages/Business.module.css";

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  }),
};

const products = [
  {
    name: "Abrody",
    kind: "Language learning",
    body: "Turns the photos, places and moments of a learner’s day into vocabulary, short quizzes and conversation practice.",
    links: [
      { label: "App Store", href: "https://apps.apple.com/app/id6743047157" },
      { label: "Google Play", href: "https://play.google.com/store/apps/details?id=com.fcdeapp.facade" },
    ],
  },
  {
    name: "Daewanggorae",
    kind: "Medical education",
    body: "A study service for medical students: textbooks across the basic and clinical sciences, interactive 3D anatomy, and an exam-style question bank.",
    links: [{ label: "Visit Daewanggorae", href: "/daewanggorae" }],
  },
];

const facts = [
  { label: "Company", value: "FacadeConnect Co., Ltd." },
  { label: "Founded", value: "April 2025" },
  { label: "Founder & CEO", value: "JungMin Doh", href: "/ceo-profile" },
  { label: "General enquiries", value: "support@fcde.app", href: "mailto:support@fcde.app" },
  { label: "Privacy", value: "dpo@fcde.app", href: "mailto:dpo@fcde.app" },
];

const history = [
  { date: "Mar 2025", text: "Abrody beta test on iOS and Android" },
  { date: "Apr 2025", text: "FacadeConnect Co., Ltd. incorporated; business registration" },
  { date: "May 2025", text: "Abrody launched on the App Store" },
];

export default function Company() {
  return (
    <MotionConfig reducedMotion="user">
      <main className={styles.wrapper}>
        {/* Only the three word cards, fanned out with room to breathe; they settle in and drift gently. */}
        <section className={styles.cardsHero} aria-label="Abrody word cards">
          <div className={styles.cardFan}>
            {["/company/card-1.webp", "/company/card-2.webp", "/company/card-3.webp"].map((src, i) => (
              <motion.div key={src} className={`${styles.fanCard} ${styles[`fanCard${i}`]}`}
                initial={{ opacity: 0, y: 40, rotate: 0, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, rotate: [-7, 0, 7][i], scale: 1 }}
                transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.15 + i * 0.14 }}>
                <div className={styles.fanFloat} style={{ animationDelay: `${i * -2.2}s` }}>
                  <img src={src} alt="" loading="eager" decoding="async" />
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="products" className={styles.section}>
          <motion.div className={styles.sectionHeader} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}>
            <span className={styles.sectionKicker}>Products</span>
            <h2 className={styles.sectionTitle}>Two services, one team.</h2>
          </motion.div>
          <div className={styles.productGrid}>
            {products.map((p, i) => (
              <motion.article key={p.name} className={styles.productCard} variants={fadeUp} custom={i}
                initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }}>
                <span className={styles.productKind}>{p.kind}</span>
                <h3>{p.name}</h3>
                <p>{p.body}</p>
                <div className={styles.productLinks}>
                  {p.links.map((l) => (
                    <a key={l.href} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined}
                      rel={l.href.startsWith("http") ? "noopener noreferrer" : undefined}>
                      {l.label} →
                    </a>
                  ))}
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className={styles.sectionAlt}>
          <motion.div className={styles.sectionHeader} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}>
            <span className={styles.sectionKicker}>Company</span>
            <h2 className={styles.sectionTitle}>At a glance</h2>
          </motion.div>
          <motion.dl className={styles.factList} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}>
            {facts.map((f) => (
              <div key={f.label} className={styles.factRow}>
                <dt>{f.label}</dt>
                <dd>{f.href ? <a href={f.href}>{f.value}</a> : f.value}</dd>
              </div>
            ))}
          </motion.dl>
        </section>

        <section className={styles.section}>
          <motion.div className={styles.sectionHeader} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}>
            <span className={styles.sectionKicker}>History</span>
            <h2 className={styles.sectionTitle}>Where we started</h2>
          </motion.div>
          <ol className={styles.historyList}>
            {history.map((h, i) => (
              <motion.li key={h.date + h.text} variants={fadeUp} custom={i} initial="hidden" whileInView="visible"
                viewport={{ once: true, amount: 0.6 }}>
                <span className={styles.historyDate}>{h.date}</span>
                <span>{h.text}</span>
              </motion.li>
            ))}
          </ol>
        </section>

        <section className={styles.sectionAlt}>
          <motion.div className={styles.sectionHeader} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}>
            <h2 className={styles.sectionTitle}>Get in touch</h2>
            <p className={styles.sectionLead}>
              For partnerships, press or anything else, write to support@fcde.app or use the contact form.
            </p>
            <div className={styles.heroCtas}>
              <Link href="/contact" className={styles.primaryCta}>Contact us</Link>
            </div>
          </motion.div>
        </section>
      </main>
    </MotionConfig>
  );
}
