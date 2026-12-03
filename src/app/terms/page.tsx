"use client";

import React, { useEffect, useState } from "react";
import styles from "../../styles/pages/Terms.module.css";
import WebFooter from "../../components/WebFooter";
import Licenses from "../../components/Licenses";

import { useAbrodyLanguage } from "../../i18n/AbrodyLanguage";

type TermsType = "service" | "privacy" | "community";

const languageOptions = [
  { code: "en", label: "English" },
  { code: "ko", label: "한국어" },
  { code: "ja", label: "日本語" },
  { code: "zh", label: "中文" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "pt", label: "Português" },
  { code: "ru", label: "Русский" },
  { code: "hi", label: "हिन्दी" },
  { code: "ar", label: "العربية" },
];

const types: { id: TermsType; en: string; ko: string; shortEn: string; shortKo: string }[] = [
  { id: "service", en: "Terms of Service", ko: "서비스 이용약관", shortEn: "Service", shortKo: "이용약관" },
  { id: "privacy", en: "Privacy Policy", ko: "개인정보처리방침", shortEn: "Privacy", shortKo: "개인정보" },
  { id: "community", en: "Community Guidelines", ko: "커뮤니티 이용약관", shortEn: "Community", shortKo: "커뮤니티" },
];

const EMAIL = /([\w.-]+@[\w.-]+\.[A-Za-z]{2,6})/g;

/** Plain text with e-mail addresses turned into links. */
function Linked({ text }: { text: string }) {
  const parts = text.split(EMAIL);
  return <>{parts.map((part, i) => (i % 2 ? <a key={i} href={`mailto:${part}`}>{part}</a> : part))}</>;
}

/**
 * Lays the plain-text document out as a readable page: the first line is its title, "1. …" lines are
 * section headings, "- …" / "• …" lines are list items, and everything else is a paragraph.
 */
function Document({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    out.push(<ul key={`l${out.length}`}>{list.map((item, i) => <li key={i}><Linked text={item} /></li>)}</ul>);
    list = [];
  };
  lines.forEach((raw, index) => {
    const line = raw.trim();
    const bullet = line.match(/^[-•]\s+(.*)$/);
    if (bullet) { list.push(bullet[1]); return; }
    flush();
    if (!line) return;
    if (index === 0) out.push(<p key={index} className={styles.docLead}><Linked text={line} /></p>);
    else if (/^\d+\.\s+/.test(line) && line.length < 80) out.push(<h3 key={index}><Linked text={line} /></h3>);
    else out.push(<p key={index}><Linked text={line} /></p>);
  });
  flush();
  return <>{out}</>;
}

export default function TermsPage() {
  const { lang, setLanguage: chooseLanguage } = useAbrodyLanguage();
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [language, setLanguage] = useState<string>(lang);
  const [type, setType] = useState<TermsType>("privacy");
  const [languagesOpen, setLanguagesOpen] = useState(false);
  const [licensesVisible, setLicensesVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setLanguage(lang), [lang]);
  const ko = language === "ko";
  const active = types.find((t) => t.id === type)!;

  // The footer links here with the document it wants opened.
  useEffect(() => {
    const stored = localStorage.getItem("termsType");
    if (stored === "service" || stored === "privacy" || stored === "community") setType(stored);
    localStorage.removeItem("termsType");
  }, []);

  useEffect(() => {
    let cancelled = false;
    setContent("");
    setLoading(true);
    setFailed(false);
    fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/terms/${type}/${language}`)
      .then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
      .then((data) => { if (!cancelled) setContent(typeof data?.content === "string" ? data.content : ""); })
      .catch(() => { if (!cancelled) { setContent(""); setFailed(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [type, language, attempt]);

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        <header className={styles.hero}>
          <h1 className={styles.title}>{ko ? active.ko : active.en}</h1>
        </header>

        <div className={styles.controls}>
          {/* Three documents on one soft segmented track; the white thumb glides to the chosen one. */}
          <div className={styles.segment} role="tablist" aria-label={ko ? "문서" : "Documents"}
            style={{ ["--index" as string]: types.findIndex((t) => t.id === type) }}>
            <span className={styles.segmentThumb} aria-hidden />
            {types.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={t.id === type}
                className={`${styles.segmentItem} ${t.id === type ? styles.segmentActive : ""}`}
                onClick={() => setType(t.id)}>
                {ko ? t.shortKo : t.shortEn}
              </button>
            ))}
          </div>

          {/* The language rests behind a round island; it unfolds the choices softly. */}
          <div className={styles.languageIsland}>
            <button type="button" className={`${styles.island} ${languagesOpen ? styles.islandOpen : ""}`}
              aria-expanded={languagesOpen} aria-label={ko ? "언어" : "Language"}
              onClick={() => setLanguagesOpen((v) => !v)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="12" rx="3.7" ry="8.5" /><path d="M3.5 12h17" />
              </svg>
              <span>{languageOptions.find((l) => l.code === language)?.label}</span>
            </button>
          </div>
        </div>

        <div className={`${styles.reveal} ${languagesOpen ? styles.revealOpen : ""}`} aria-hidden={!languagesOpen}>
          <div className={styles.revealInner}>
            <div className={styles.chips}>
              {languageOptions.map((l) => (
                <button key={l.code} type="button" tabIndex={languagesOpen ? 0 : -1}
                  className={`${styles.chip} ${l.code === language ? styles.chipActive : ""}`}
                  onClick={() => { setLanguage(l.code); if (l.code === "en" || l.code === "ko") chooseLanguage(l.code); setLanguagesOpen(false); }}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <article className={styles.document} aria-busy={loading}>
          {loading ? (
            <div className={styles.skeleton} aria-label={ko ? "불러오는 중" : "Loading"}>
              <span /><span /><span /><span />
            </div>
          ) : failed ? (
            <div className={styles.failed}>
              <p>{ko ? "문서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." : "We couldn’t load this document. Please try again in a moment."}</p>
              <button type="button" className={styles.quietButton} onClick={() => setAttempt((n) => n + 1)}>
                {ko ? "다시 시도" : "Try again"}
              </button>
            </div>
          ) : (
            <div key={`${type}-${language}`} className={styles.docBody}><Document content={content} /></div>
          )}
        </article>

        <div className={styles.footerRow}>
          <button type="button" className={styles.quietButton} onClick={() => setLicensesVisible((v) => !v)}>
            {ko ? "오픈소스 라이선스" : "Open-source licences"}
          </button>
        </div>
      </main>

      <WebFooter />
      {licensesVisible && <Licenses onClose={() => setLicensesVisible(false)} />}
    </div>
  );
}
