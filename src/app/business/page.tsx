"use client";

import { useAbrodyLanguage } from "../../i18n/AbrodyLanguage";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, MotionConfig, useReducedMotion, Variants } from "framer-motion";
import CardFan from "../../components/CardFan";
import { ExamSheets, LiftModules } from "./_components/ProductMotion";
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
    preview: "/videos/business/abrody.mp4",
    logo: "/brand/abrody-coral-mark.svg",
    motionLabel: "Abrody word cards",
    kind: "Language learning",
    body: "Turns everyday photos and moments into words, short exercises and conversation practice.",
    links: [
      { label: "App Store", href: "https://apps.apple.com/app/id6743047157" },
      { label: "Google Play", href: "https://play.google.com/store/apps/details?id=com.fcdeapp.facade" },
    ],
  },
  {
    name: "Silmo",
    preview: "/videos/business/silmo.mp4",
    logo: "/brand/silmo-mark.svg",
    motionLabel: "Silmo mock exam papers",
    kind: "Learning support",
    body: "Textbooks and mock exams for Integrated Social Studies and Integrated Science.",
    links: [{ label: "Visit Silmo", href: "/silmo" }],
  },
  {
    name: "DEULSO ROBOTICS",
    preview: "/videos/business/deulso.mp4",
    // The card is flatter than the video: keep the robot and the map credit at the bottom in view.
    previewPosition: "50% 80%",
    logo: "/modular-robot/deulso-logo.svg",
    motionLabel: "Four DEULSO modules lifting and carrying a cabinet",
    kind: "Robotics research",
    body: "A robotics project developing modules that work together to lift, support and move heavy furniture during a move.",
    links: [{ label: "Visit DEULSO ROBOTICS", href: "/modular-robot" }],
  },
  {
    name: "Daewanggorae",
    preview: "/videos/business/daewanggorae.mp4",
    logo: "/brand/whale-sweep-white.svg",
    motionLabel: "Daewanggorae mock exam papers",
    kind: "Medical education",
    body: "Textbooks and mock exams for medical school courses, the Korean Medical Licensing Examination, and MDEET.",
    links: [{ label: "Visit Daewanggorae", href: "/daewanggorae" }],
  },
];

const abrodyCards = [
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
  const reducedMotion = useReducedMotion();
  const [preview, setPreview] = useState<{ name: string; height: number } | null>(null);
  // How many times each logo has been pressed; a change replays that card's motion.
  const [motionTrigger, setMotionTrigger] = useState<Record<string, number>>({});
  const playMotion = (name: string) => {
    setPreview(null);
    setMotionTrigger((current) => ({ ...current, [name]: (current[name] ?? 0) + 1 }));
  };
  const [openSection, setOpenSection] = useState<"company" | "history" | "contact" | null>(null);
  const toggleSection = (section: "company" | "history" | "contact") => {
    setOpenSection((current) => (current === section ? null : section));
  };
  return (
    <MotionConfig reducedMotion="user">
      <main className={styles.wrapper}>
        <section id="products" className={`${styles.section} ${styles.portfolioSection}`}>
          <motion.div className={styles.sectionHeader} variants={fadeUp} initial="hidden" whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}>
            <h1 className={styles.sectionTitle}>{copy("Projects")}</h1>
          </motion.div>
          <div className={styles.productGrid}>
            {products.map((p, i) => (
              <motion.article key={p.name} className={styles.productCard} variants={fadeUp} custom={i}
                initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }}
                data-previewing={preview?.name === p.name}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && window.matchMedia("(any-hover: hover)").matches && p.preview && !reducedMotion) {
                    // Cover the card down to its link row so the links stay visible and clickable.
                    const links = event.currentTarget.querySelector<HTMLElement>(`.${styles.productLinks}`);
                    const height = (links?.offsetTop ?? event.currentTarget.clientHeight) + 4;
                    setPreview({ name: p.name, height });
                  }
                }}
                onPointerLeave={() => setPreview((current) => current?.name === p.name ? null : current)}>
                <AnimatePresence>
                  {p.preview && preview?.name === p.name && !reducedMotion && (
                    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.985 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className={styles.productPreview} style={{ height: preview.height - 8 }} aria-hidden="true">
                      <video src={p.preview} style={{ objectPosition: p.previewPosition }} autoPlay loop muted playsInline />
                    </motion.div>
                  )}
                </AnimatePresence>
                <span className={styles.productKind}>{copy(p.kind)}</span>
                <h3 className={styles.robotBrand}>
                  <button type="button" className={styles.productLogo} data-brand={p.name} aria-label={copy(p.motionLabel)}
                    onClick={() => playMotion(p.name)}>
                    <img src={p.logo} width="40" height="40" alt="" />
                  </button>
                  {copy(p.name)}
                </h3>
                <p>{copy(p.body)}</p>
                {(motionTrigger[p.name] ?? 0) > 0 && (
                  <motion.div className={styles.productCardFan} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    {p.name === "Abrody" && (
                      <CardFan cards={abrodyCards.map((card) => ({ ...card, alt: copy(card.alt) }))}
                        label={copy(p.motionLabel)} trigger={motionTrigger[p.name]} size="clamp(54px, 8vw, 108px)" />
                    )}
                    {p.name === "Silmo" && <ExamSheets track="silmo" trigger={motionTrigger[p.name]} label={copy(p.motionLabel)} />}
                    {p.name === "Daewanggorae" && <ExamSheets track="daewanggorae" trigger={motionTrigger[p.name]} label={copy(p.motionLabel)} />}
                    {p.name === "DEULSO ROBOTICS" && <LiftModules trigger={motionTrigger[p.name]} label={copy(p.motionLabel)} />}
                  </motion.div>
                )}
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
