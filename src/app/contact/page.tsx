"use client";

import { useAbrodyLanguage } from "../../i18n/AbrodyLanguage";

import Head from "next/head";
import React, { useState } from "react";
import styles from "../../styles/pages/Contact.module.css";
import WebFooter from "../../components/WebFooter";

type Status = { kind: "sent" | "error"; text: string } | null;

const icons = {
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="3" /><path d="m4.5 7.5 7.5 5.5 7.5-5.5" /></>,
  phone: <path d="M7.5 3.5h-2a2 2 0 0 0-2 2.2c.9 7.8 7 13.9 14.8 14.8a2 2 0 0 0 2.2-2v-2a1.5 1.5 0 0 0-1.1-1.4l-3-.9a1.5 1.5 0 0 0-1.5.4l-1.2 1.2a12 12 0 0 1-5-5l1.2-1.2a1.5 1.5 0 0 0 .4-1.5l-.9-3A1.5 1.5 0 0 0 7.5 3.5Z" />,
  place: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {icons[name]}
    </svg>
  );
}

export default function Contact() {
  const { copy } = useAbrodyLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus({ kind: "error", text: "Please fill in your name, email and message." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus({ kind: "error", text: "Please check your email address." });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL || ""}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus({ kind: "sent", text: "Thank you. Your message has been sent." });
      setName("");
      setEmail("");
      setMessage("");
    } catch {
      setStatus({ kind: "error", text: "Your message couldn’t be sent. Please try again, or write to support@fcde.app." });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Head>
        <title>{copy("Contact | Abrody")}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>

      <div className={styles.page}>
        <main className={styles.shell}>
          <header className={styles.hero}>
            <h1 className={styles.title}>{copy("Contact us")}</h1>
            <p className={styles.lead}>{copy("Questions, ideas or feedback are always welcome.")}</p>
          </header>

          {/* Ways to reach us: one soft card of quiet rows with round icon islands. */}
          <section className={styles.infoCard} aria-label={copy("Contact details")}>
            <a className={styles.infoRow} href="mailto:support@fcde.app">
              <span className={styles.iconIsland}><Icon name="mail" /></span>
              <span className={styles.infoText}><span className={styles.infoLabel}>{copy("Email")}</span>support@fcde.app</span>
            </a>
            <a className={styles.infoRow} href="tel:+821068549906">
              <span className={styles.iconIsland}><Icon name="phone" /></span>
              <span className={styles.infoText}><span className={styles.infoLabel}>{copy("Phone")}</span>+82 10-6854-9906</span>
            </a>
            <div className={styles.infoRow}>
              <span className={styles.iconIsland}><Icon name="place" /></span>
              <span className={styles.infoText}>
                <span className={styles.infoLabel}>{copy("Office")}</span>{copy("4F A108, Sinchon Building, 34 Suji-ro 342beon-gil, Suji-gu, Yongin-si, Gyeonggi-do")}</span>
            </div>
          </section>

          <section id="contact-form" className={styles.formCard}>
            <h2 className={styles.formTitle}>{copy("Send a message")}</h2>
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <div className={styles.row}>
                <label className={styles.field}>
                  <span>{copy("Name")}</span>
                  <input type="text" name="name" autoComplete="name" placeholder={copy("Your name")}
                    value={name} onChange={(e) => setName(e.target.value)} required />
                </label>
                <label className={styles.field}>
                  <span>{copy("Email")}</span>
                  <input type="email" name="email" autoComplete="email" placeholder="you@example.com"
                    value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
              </div>
              <label className={styles.field}>
                <span>{copy("Message")}</span>
                <textarea name="message" rows={6} placeholder={copy("How can we help?")}
                  value={message} onChange={(e) => setMessage(e.target.value)} required />
              </label>

              {/* The outcome unfolds softly under the form instead of a browser alert. */}
              <div className={`${styles.reveal} ${status ? styles.revealOpen : ""}`} aria-live="polite">
                <div className={styles.revealInner}>
                  {status && (
                    <p className={`${styles.status} ${status.kind === "error" ? styles.statusError : ""}`}>{copy(status.text)}</p>
                  )}
                </div>
              </div>

              <button type="submit" className={styles.submit} disabled={sending}>
                {copy(sending ? "Sending…" : "Send message")}
              </button>
            </form>
          </section>
        </main>

        <WebFooter />
      </div>
    </>
  );
}
