"use client";
import { useAbrodyLanguage } from "../i18n/AbrodyLanguage";

import Link from "next/link";
import Image from "next/image";
import styles from "../styles/components/WebFooter.module.css";

type TermsType = "service" | "privacy" | "community";

const quickLinks = [
  { href: "/about", label: "About Us", labelKo: "서비스 소개" },
  { href: "/contact", label: "Contact", labelKo: "문의하기" },
  { href: "/faq", label: "FAQ", labelKo: "자주 묻는 질문" },
];

const legalLinks: Array<{
  label: string;
  labelKo: string;
  type: TermsType;
}> = [
  { label: "Terms of Service", labelKo: "이용약관", type: "service" },
  { label: "Privacy Policy", labelKo: "개인정보 처리방침", type: "privacy" },
  { label: "Community Guidelines", labelKo: "커뮤니티 이용규칙", type: "community" },
];

const socialLinks = [
  {
    href: "https://x.com/facadeconnect/status/1934952417680150568",
    label: "X",
    icon: "/icons/twitter.png",
  },
  {
    href: "https://www.facebook.com/share/1HrNxiJxV8/?mibextid=wwXIfr",
    label: "Facebook",
    icon: "/icons/facebook.png",
  },
  {
    href: "https://www.instagram.com/abrody.app?igsh=MWo2ajQyMWZpdXFxNg%3D%3D&utm_source=qr",
    label: "Instagram",
    icon: "/icons/instagram.png",
  },
  {
    href: "https://www.tiktok.com/@abrody.language.m/video/7516879247135509778?is_from_webapp=1&sender_device=pc&web_id=7516889198793377298",
    label: "TikTok",
    icon: "/icons/tiktok.png",
  },
  {
    href: "https://youtu.be/0-ZbuoKICVQ",
    label: "YouTube",
    icon: "/icons/youtube.png",
  },
];

export default function WebFooter({ lang: providedLanguage }: { lang?: "en" | "ko" }) {
  const { lang: siteLanguage } = useAbrodyLanguage();
  const lang = providedLanguage ?? siteLanguage;
  const isKorean = lang === "ko";
  const handleTermsClick = (type: TermsType) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("termsType", type);
    }
  };

  return (
    <footer className={styles.footer} lang={lang}>
      <div className={styles.footerShell}>
        <div className={styles.brandPanel}>
          <Link href="/" className={styles.brandMark} aria-label={isKorean ? "어브로디 홈" : "Abrody home"}>
            <Image src="/brand/abrody-coral-mark.svg" alt="Abrody" width={56} height={52} />
          </Link>
          <p className={styles.brandText}>
            {isKorean ? "마주친 순간을 단어로," : "Turn everyday moments into words."}
            <br />
            {isKorean ? "나만의 외국어 컬렉션." : "Your own language collection."}
          </p>
        </div>
        <div className={styles.footerColumns}>
          <section>
            <h2 className={styles.footerTitle}>{isKorean ? "둘러보기" : "Explore"}</h2>
            <ul className={styles.footerLinks}>
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{isKorean ? item.labelKo : item.label}</Link>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className={styles.footerTitle}>{isKorean ? "약관 및 정책" : "Legal"}</h2>
            <ul className={styles.footerLinks}>
              {legalLinks.map((item) => (
                <li key={item.type}>
                  <Link
                    href="/terms"
                    onClick={() => handleTermsClick(item.type)}
                  >
                    {isKorean ? item.labelKo : item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className={styles.footerTitle}>{isKorean ? "소셜 미디어" : "Follow"}</h2>
            <ul className={styles.footerLinks}>
              {socialLinks.map((item) => (
                <li key={item.label}>
                  <a href={item.href} target="_blank" rel="noopener noreferrer">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <div className={styles.footerBottom}>
        <p>© {new Date().getFullYear()} FacadeConnect Co., Ltd.</p>
      </div>
    </footer>
  );
}
