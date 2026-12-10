"use client";
import { useAbrodyLanguage } from "../i18n/AbrodyLanguage";

import React, { useState } from "react";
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

/*
 * Business details the footer must show under Korea's E-Commerce Act (art. 10; enforcement rule art. 7):
 * company, representative, address, phone and e-mail, business registration number, mail-order business
 * report number, hosting provider, and a link to the FTC's business information page.
 * An empty value is left out rather than shown blank; fill both numbers in when they are known.
 */
const BUSINESS = {
  company: { ko: "주식회사 파사드커넥트", en: "FacadeConnect Co., Ltd." },
  representative: { ko: "도정민", en: "JungMin Doh" },
  registrationNumber: "490-88-03095", // 사업자등록번호
  mailOrderNumber: "", // 통신판매업 신고번호, e.g. "제2025-용인수지-0000호"
  address: {
    ko: "경기도 용인시 수지구 수지로342번길 34, 신촌빌딩 4층 A108호",
    en: "4F A108, Sinchon Building, 34 Suji-ro 342beon-gil, Suji-gu, Yongin-si, Gyeonggi-do, Korea",
  },
  phone: { display: "010-6854-9906", tel: "+821068549906" },
  email: "support@fcde.app",
  privacy: "dpo@fcde.app",
  hosting: "GitHub, Inc.",
};

export default function WebFooter({ lang: providedLanguage }: { lang?: "en" | "ko" }) {
  const { lang: siteLanguage } = useAbrodyLanguage();
  const lang = providedLanguage ?? siteLanguage;
  const isKorean = lang === "ko";
  const handleTermsClick = (type: TermsType) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("termsType", type);
    }
  };
  const digits = BUSINESS.registrationNumber.replace(/\D/g, "");
  const details: Array<{ label: string; value: React.ReactNode }> = [
    { label: isKorean ? "상호" : "Company", value: BUSINESS.company[lang] },
    { label: isKorean ? "대표" : "CEO", value: BUSINESS.representative[lang] },
    ...(BUSINESS.registrationNumber ? [{
      label: isKorean ? "사업자등록번호" : "Business registration no.",
      value: <>{BUSINESS.registrationNumber}
        <a className={styles.verify} href={`https://www.ftc.go.kr/bizCommPop.do?wrkr_no=${digits}`} target="_blank" rel="noopener noreferrer">
          {isKorean ? "사업자정보 확인" : "Verify"}
        </a></>,
    }] : []),
    ...(BUSINESS.mailOrderNumber ? [{ label: isKorean ? "통신판매업 신고" : "Mail-order business no.", value: BUSINESS.mailOrderNumber }] : []),
    { label: isKorean ? "주소" : "Address", value: BUSINESS.address[lang] },
    { label: isKorean ? "전화" : "Phone", value: <a href={`tel:${BUSINESS.phone.tel}`}>{isKorean ? BUSINESS.phone.display : "+82 10-6854-9906"}</a> },
    { label: isKorean ? "이메일" : "E-mail", value: <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> },
    { label: isKorean ? "개인정보 문의" : "Privacy", value: <a href={`mailto:${BUSINESS.privacy}`}>{BUSINESS.privacy}</a> },
    { label: isKorean ? "호스팅 서비스 제공자" : "Hosting", value: BUSINESS.hosting },
  ];

  const groups: Array<{ id: string; title: string; items: React.ReactNode[] }> = [
    {
      id: "explore",
      title: isKorean ? "둘러보기" : "Explore",
      items: quickLinks.map((item) => <Link key={item.href} href={item.href}>{isKorean ? item.labelKo : item.label}</Link>),
    },
    {
      id: "legal",
      title: isKorean ? "약관 및 정책" : "Legal",
      items: legalLinks.map((item) => (
        <Link key={item.type} href="/terms" onClick={() => handleTermsClick(item.type)}>{isKorean ? item.labelKo : item.label}</Link>
      )),
    },
    {
      id: "follow",
      title: isKorean ? "소셜 미디어" : "Follow",
      items: socialLinks.map((item) => <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer">{item.label}</a>),
    },
  ];

  return (
    <footer className={styles.footer} lang={lang}>
      <div className={styles.footerShell}>
        <div className={styles.footerStart}>
          <Link href="/" className={styles.brandMark} aria-label={isKorean ? "어브로디 홈" : "Abrody home"}>
            <Image src="/brand/abrody-coral-mark.svg" alt="" width={40} height={37} />
            <span className={styles.wordmark}>Abrody<span>.</span></span>
          </Link>
          <p className={styles.brandText}>
            {isKorean ? "마주친 순간을 단어로," : "Turn everyday moments into words."}
            <br />
            {isKorean ? "나만의 외국어 컬렉션." : "Your own language collection."}
          </p>
          <nav className={styles.groups} aria-label={isKorean ? "사이트 링크" : "Site links"}>
            {groups.map((group) => <FooterGroup key={group.id} id={group.id} title={group.title} items={group.items} />)}
          </nav>
        </div>
        <dl className={styles.business} aria-label={isKorean ? "사업자 정보" : "Business information"}>
          {details.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className={styles.footerBottom}>© {new Date().getFullYear()} {BUSINESS.company[lang]}{isKorean ? "" : " All rights reserved."}</p>
    </footer>
  );
}

/** A link group that stays folded until it is hovered (with a mouse) or tapped. */
function FooterGroup({ id, title, items }: { id: string; title: string; items: React.ReactNode[] }) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const open = pinned || hovered;
  return (
    <div
      className={`${styles.group} ${open ? styles.groupOpen : ""}`}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setHovered(false); }}
    >
      <button type="button" className={styles.groupTitle} aria-expanded={open} aria-controls={`footer-${id}`} onClick={() => setPinned(!pinned)}>
        {title}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4.5 6 7.5l3-3" /></svg>
      </button>
      <div id={`footer-${id}`} className={styles.groupBody} inert={!open}>
        <ul>
          {items.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </div>
    </div>
  );
}
