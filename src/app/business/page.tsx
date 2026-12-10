"use client";

import { useAbrodyLanguage } from "../../i18n/AbrodyLanguage";

import React, { useState } from "react";
import Link from "next/link";
import { motion, MotionConfig, Variants } from "framer-motion";
import styles from "../../styles/pages/Business.module.css";
import CardFan from "../../components/CardFan";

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
    logo: "/brand/abrody-coral-mark.svg",
    kind: "Language learning",
    body: "Turns everyday photos and moments into words, short exercises and conversation practice.",
    featured: true,
    links: [
      { label: "App Store", href: "https://apps.apple.com/app/id6743047157" },
      { label: "Google Play", href: "https://play.google.com/store/apps/details?id=com.fcdeapp.facade" },
    ],
  },
  {
    name: "Silmo",
    logo: "/brand/silmo-mark.svg",
    kind: "Learning support",
    body: "A study service that brings textbooks, exercises and clear explanations into one learning space.",
    featured: false,
    links: [{ label: "Visit Silmo", href: "/silmo" }],
  },
  {
    name: "DEULSO ROBOTICS",
    logo: "/modular-robot/deulso-logo.svg",
    kind: "Robotics research",
    body: "A robotics project developing modules that work together to lift, support and move heavy furniture during a move.",
    featured: false,
    links: [{ label: "Visit DEULSO ROBOTICS", href: "/modular-robot" }],
  },
  {
    name: "Daewanggorae",
    logo: "/brand/whale-sweep.svg",
    kind: "Medical education",
    body: "A study service for medical students: textbooks across the basic and clinical sciences, interactive 3D anatomy, and an exam-style question bank.",
    featured: false,
    links: [{ label: "Visit Daewanggorae", href: "/daewanggorae" }],
  },
];

const CARDS = [
  { src: "/company/card-1.webp", alt: "A word card made from a photo of a grapefruit tart" },
  { src: "/company/card-pancake.webp", alt: "A word card made from a photo of pancakes" },
  { src: "/company/card-3.webp", alt: "A word card made from a photo of a roll cake" },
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
  const { copy } = useAbrodyLanguage();
  const [openSection, setOpenSection] = useState<"company" | "history" | "contact" | null>(null);
  const toggleSection = (section: "company" | "history" | "contact") => {
    setOpenSection((current) => (current === section ? null : section));
  };
  return (
    <MotionConfig reducedMotion="user">
      <main className={styles.wrapper}>
        {/* The three word cards; on hover (or tap) the rest of the collection is dealt out around them and gathered back. */}
        <section className={styles.cardsHero}>
          <CardFan cards={CARDS.map((card) => ({ src: card.src, alt: copy(card.alt) }))} label={copy("Abrody word cards")} size="clamp(100px, 24vw, 230px)" />
        </section>

        <section id="products" className={styles.section}>
          <motion.div className={styles.sectionHeader} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}>
            <span className={styles.sectionKicker}>{copy("Products")}</span>
            <h2 className={styles.sectionTitle}>{copy("한 팀이 걷는 여러 방향.")}</h2>
          </motion.div>
          <div className={styles.productGrid}>
            {products.map((p, i) => (
              <motion.article key={copy(p.name)} className={`${styles.productCard} ${p.featured ? styles.featuredProduct : styles.secondaryProduct}`} variants={fadeUp} custom={i}
                initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }}>
                <span className={styles.productKind}>{copy(p.kind)}</span>
                <h3 className={styles.robotBrand}><span className={styles.productLogo} data-brand={p.name}><img src={p.logo} width="40" height="40" alt="" /></span>{copy(p.name)}</h3>
                <p>{copy(p.body)}</p>
                <div className={styles.productLinks}>
                  {p.links.map((l) => (
                    <a key={l.href} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined}
                      rel={l.href.startsWith("http") ? "noopener noreferrer" : undefined}>
                      {copy(l.label)} →
                    </a>
                  ))}
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className={styles.disclosureSection} aria-label={copy("Company information")}>
          <div className={styles.disclosureNav}>
            <button type="button" className={styles.disclosureToggle} aria-expanded={openSection === "company"}
              aria-controls="company-details" onClick={() => toggleSection("company")}>
              <span>{copy("Company information")}</span><span aria-hidden="true">{openSection === "company" ? "−" : "+"}</span>
            </button>
            <button type="button" className={styles.disclosureToggle} aria-expanded={openSection === "history"}
              aria-controls="history-details" onClick={() => toggleSection("history")}>
              <span>{copy("From the beginning")}</span><span aria-hidden="true">{openSection === "history" ? "−" : "+"}</span>
            </button>
            <button type="button" className={styles.disclosureToggle} aria-expanded={openSection === "contact"}
              aria-controls="contact-details" onClick={() => toggleSection("contact")}>
              <span>{copy("Let’s talk")}</span><span aria-hidden="true">{openSection === "contact" ? "−" : "+"}</span>
            </button>
          </div>

          <div id="company-details" className={`${styles.disclosurePanel} ${openSection === "company" ? styles.disclosureOpen : ""}`}>
            <div className={styles.disclosureInner}>
              <motion.dl className={styles.factList} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
                {facts.map((f) => (
                  <div key={copy(f.label)} className={styles.factRow}>
                    <dt>{copy(f.label)}</dt>
                    <dd>{f.href ? <a href={f.href}>{copy(f.value)}</a> : copy(f.value)}</dd>
                  </div>
                ))}
              </motion.dl>
            </div>
          </div>

          <div id="history-details" className={`${styles.disclosurePanel} ${openSection === "history" ? styles.disclosureOpen : ""}`}>
            <div className={styles.disclosureInner}>
              <motion.ol className={styles.historyList}>
                {history.map((h, i) => (
                  <motion.li key={h.date + h.text} variants={fadeUp} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.6 }}>
                    <span className={styles.historyDate}>{copy(h.date)}</span>
                    <span>{copy(h.text)}</span>
                  </motion.li>
                ))}
              </motion.ol>
            </div>
          </div>

          <div id="contact-details" className={`${styles.disclosurePanel} ${openSection === "contact" ? styles.disclosureOpen : ""}`}>
            <div className={styles.disclosureInner}>
              <div className={styles.contactReveal}>
                <h2 className={styles.sectionTitle}>{copy("Get in touch")}</h2>
                <p className={styles.sectionLead}>{copy("For partnerships, press or anything else, write to support@fcde.app or use the contact form.")}</p>
                <div className={styles.heroCtas}>
                  <Link href="/contact" className={styles.primaryCta}>{copy("Contact us")}</Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </MotionConfig>
  );
}
