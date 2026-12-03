"use client";

import { useAbrodyLanguage } from "../../i18n/AbrodyLanguage";

import Head from "next/head";
import React, { useState, useEffect } from "react";
import axios from "axios";
import AOS from "aos";
import "aos/dist/aos.css";
import styles from "../../styles/pages/Faq.module.css";
import WebFooter from "../../components/WebFooter";

interface QnAItem {
  question: string;
  answer: string;
}

export default function Faq() {
  const { lang, copy } = useAbrodyLanguage();
  const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL;

  const [qnaData, setQnaData] = useState<QnAItem[]>([]);
  const [expandedItems, setExpandedItems] = useState<number[]>([]);
  const [inquiryVisible, setInquiryVisible] = useState(false);
  const [inquiryText, setInquiryText] = useState("");
  const [loading, setLoading] = useState<boolean>(true);

  const t = (text: string, fallback?: string) => copy(fallback || text);

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { AOS.init({ duration: 900, once: true }); }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    setQnaData([]);
    setExpandedItems([]);
    axios.get(`${SERVER_URL}/api/qna?lang=${lang}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data) || !data.every(item => typeof item.question === 'string' && typeof item.answer === 'string')) throw new Error('Invalid FAQ response');
        if (!controller.signal.aborted) setQnaData(data);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [SERVER_URL, lang, attempt]);

  // 토글: reflow 후 안전하게 높이/투명도 애니메이션
  const toggleItem = (index: number) => {
    setExpandedItems(prev => {
      const isOpen = prev.includes(index);
      const next = isOpen ? prev.filter(i => i !== index) : [...prev, index];

      // DOM 업데이트 후 패널 높이 계산
      requestAnimationFrame(() => {
        const panel = document.getElementById(`faq-panel-${index}`);
        if (!panel) return;

        // 항상 transition이 적용되도록 한 번 강제 reflow
        const _ = panel.scrollHeight; // eslint-disable-line @typescript-eslint/no-unused-vars

        if (!isOpen) {
          // 열기
          panel.style.maxHeight = panel.scrollHeight + "px";
          panel.style.opacity = "1";
          panel.classList.add(styles.open);
        } else {
          // 닫기
          panel.style.maxHeight = panel.scrollHeight + "px";
          // 다음 프레임에 0으로 전환
          requestAnimationFrame(() => {
            panel.style.maxHeight = "0px";
            panel.style.opacity = "0";
            panel.classList.remove(styles.open);
          });
        }
      });

      return next;
    });
  };

  const onKeyToggle = (e: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleItem(index);
    }
  };

  const submitInquiry = async () => {
    if (!inquiryText.trim()) {
      alert(t("error", "Error") + ": " + t("enter_inquiry_text", "Please enter your inquiry."));
      return;
    }
    try {
      const response = await axios.post(
        `${SERVER_URL}/report/inquiries`,
        { reason: inquiryText, type: "inquiry" },
        { headers: { "Content-Type": "application/json" } }
      );
      if (response.status !== 200) {
        throw new Error(response.data?.message || "Failed to submit inquiry");
      }
      alert(
        t("inquiry_submitted", "Inquiry submitted") +
          "\n" +
          t("inquiry_received", "We have received your inquiry.")
      );
      setInquiryVisible(false);
      setInquiryText("");
    } catch (error: any) {
      console.error(t("error_submitting_inquiry", "Error submitting inquiry"), error);
      alert(
        t("error", "Error") +
          ": " +
          t("error_occurred_during_submission", "An error occurred during submission.")
      );
    }
  };

  return (
    <>
      <Head>
        <title>{t("faq_header", "Frequently Asked Questions")} | Abrody</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>

      {/* ===== Hero ===== */}
      <header className={styles.hero} data-aos="fade-down">
        <div className={styles.starfield} aria-hidden />
        <div className={styles.heroInner}>
          <span className={styles.sectionKicker}>{copy("Support")}</span>
          <h1 className={styles.heroTitle}>{t("faq_header", "Frequently Asked Questions")}</h1>
          <p className={styles.heroSubtitle}>
            {t(
              "faq_subtitle",
              "Find answers to common questions, tips, and how Abrody works."
            )}
          </p>
          <a href="#faq-list" className={styles.scrollHint}>{copy("↓ Browse questions")}</a>
        </div>
      </header>

      {/* ===== Main ===== */}
      <main className={styles.section} id="faq-list">
        {/* 로딩 스켈레톤 */}
        {loading && (
          <div className={styles.skeletonWrap}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div className={styles.skeletonCard} key={i} />
            ))}
          </div>
        )}

        {/* FAQ 리스트 */}
        {!loading && qnaData.length > 0 && (
          <div
            className={styles.faqList}
            data-aos="fade-up"
            data-aos-delay="50"
            aria-label={copy("Frequently Asked Questions")}
          >
            {qnaData.map((item, index) => {
              const isOpen = expandedItems.includes(index);
              return (
                <div
                  key={index}
                  className={`${styles.faqCard} ${isOpen ? styles.cardOpen : ""}`}
                  onClick={() => toggleItem(index)}
                  onKeyDown={(e) => onKeyToggle(e, index)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${index}`}
                >
                  <div className={styles.cardHead}>
                    <h2 className={styles.question}>{t(item.question, item.question)}</h2>
                    <svg
                      className={`${styles.chev} ${isOpen ? styles.chevOpen : ""}`}
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        d="M6 9l6 6 6-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <div
                    id={`faq-panel-${index}`}
                    className={styles.answerWrap}
                    // 첫 렌더 시 높이 0, 열릴 때 JS로 maxHeight 설정
                    style={isOpen ? { maxHeight: "1000px", opacity: 1 } : undefined}
                  >
                    <p className={styles.answer}>{t(item.answer, item.answer)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && failed && <div className={styles.emptyCard} role="status">
          <p>{copy("Failed to load FAQ data.")}</p>
          <button type="button" className={styles.btn} onClick={() => setAttempt(value => value + 1)}>{lang === 'ko' ? '다시 시도' : 'Try again'}</button>
        </div>}
        {/* 빈 상태 */}
        {!loading && !failed && qnaData.length === 0 && (
          <div className={styles.emptyCard} data-aos="zoom-in">
            <h3>{copy("No FAQs yet")}</h3>
            <p>{copy("We’re preparing helpful answers. In the meantime, feel free to reach out with your questions.")}</p>
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => setInquiryVisible(true)}
            >{copy("Ask a question")}</button>
          </div>
        )}

        {/* 문의하기 CTA 스트립 */}
        <div className={styles.inquiryStrip} data-aos="zoom-in" data-aos-delay="120">
          <div className={styles.inquiryText}>
            <strong>{copy("Still need help?")}</strong>{copy("Send us your question — we’ll get back to you.")}</div>
          <button
            className={`${styles.btn} ${styles.btnLight}`}
            onClick={() => setInquiryVisible(true)}
          >{copy("Contact support")}</button>
        </div>
      </main>

      {/* ===== 문의하기 모달 ===== */}
      {inquiryVisible && (
        <div className={styles.modalOverlay} onClick={() => setInquiryVisible(false)}>
          <div
            className={styles.modalBody}
            onClick={(e) => e.stopPropagation()}
            data-aos="zoom-in"
          >
            <button
              className={styles.modalClose}
              onClick={() => setInquiryVisible(false)}
              aria-label={copy("Close modal")}
            >
              ✕
            </button>

            <h2 className={styles.modalHeader}>{t("inquiry_title", "Submit Your Inquiry")}</h2>
            <textarea
              className={styles.modalInput}
              placeholder={t("inquiry_placeholder", "Type your inquiry here...")}
              value={inquiryText}
              onChange={(e) => setInquiryText(e.target.value)}
              rows={6}
            />
            <div className={styles.modalActions}>
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={submitInquiry}>
                {t("submit", "Submit")}
              </button>
              <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setInquiryVisible(false)}>
                {t("cancel", "Cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      <WebFooter />
    </>
  );
}
