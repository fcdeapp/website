"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import s from "../robot.module.css";

type NavItem = {
  href: string;
  labelKo: string;
  labelEn: string;
  descKo: string;
  descEn: string;
  samePageHash?: boolean;
  download?: string;
};

export const irDownload = {
  href: "/modular-robot/Deulso_IR_2026.12.pdf",
  download: "DEULSO_IR_2026.12.pdf",
  labelKo: "IR 자료",
  labelEn: "IR deck",
  descKo: "PDF 다운로드",
  descEn: "Download PDF",
};

type NavGroup = {
  id: string;
  labelKo: string;
  labelEn: string;
  href: string;
  samePageHash?: boolean;
  items: NavItem[];
};

type HeaderNavProps = {
  lang: "ko" | "en";
  currentPage: "home" | "detail";
  menuOpen: boolean;
  onCloseMenu: () => void;
  onHashNavigate?: () => void;
};

export default function HeaderNav({
  lang,
  currentPage,
  menuOpen,
  onCloseMenu,
  onHashNavigate,
}: HeaderNavProps) {
  const home = currentPage === "home";
  const [activeGroup, setActiveGroup] = useState<{id: string; source: "pointer" | "button"} | null>(null);
  const nav = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!menuOpen) setActiveGroup(null);
  }, [menuOpen]);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!nav.current?.contains(event.target as Node)) setActiveGroup(null);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      clearTimeout(closeTimer.current);
    };
  }, []);
  const en = lang === "en";
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const query = en ? "?lang=en" : "";

  const homeHref = (hash: string) =>
    currentPage === "home" ? hash : `/modular-robot${query}${hash}`;
  const detailHref = (hash: string) =>
    currentPage === "detail"
      ? hash
      : `/modular-robot/detail${query}${hash === "#parts" ? "" : hash}`;

  const groups: NavGroup[] = [
    {
      id: "simulation",
      labelKo: "시뮬레이션",
      labelEn: "Simulation",
      href: homeHref("#auto-pickup"),
      samePageHash: currentPage === "home",
      items: [
        {
          href: homeHref("#auto-pickup"),
          labelKo: "자동 인수와 배치",
          labelEn: "Automatic pickup",
          descKo: "가구 고정, 트럭 왕복과 장치 회수",
          descEn: "Grip, truck transfer and retrieval",
          samePageHash: currentPage === "home",
        },
        {
          href: homeHref("#moving-journey"),
          labelKo: "단지 간 이사 예시",
          labelEn: "Site-to-site example",
          descKo: "이전 설계로 살펴보는 이사 경로",
          descEn: "Route replay with earlier hardware",
          samePageHash: currentPage === "home",
        },
        {
          href: homeHref("#live-trial"),
          labelKo: "실시간 시험",
          labelEn: "Live trial",
          descKo: "센서·카메라 뷰와 자율주행 판단 실시간 확인",
          descEn: "Real-time sensor views & autonomous decisions",
          samePageHash: currentPage === "home",
        },
      ],
    },
    {
      id: "trials",
      labelKo: "시험·연구",
      labelEn: "Trials & Lab",
      href: homeHref("#latest"),
      samePageHash: currentPage === "home",
      items: [
        {
          href: homeHref("#latest"),
          labelKo: "최신 시험",
          labelEn: "Latest trials",
          descKo: "v1.2.25 카메라·LiDAR 자율 운반 시험",
          descEn: "v1.2.25 camera and LiDAR transport tests",
          samePageHash: currentPage === "home",
        },
        {
          href: `/modular-robot/research${query}`,
          labelKo: "연구 작업실",
          labelEn: "Research AI",
          descKo: "3D 시뮬레이션 제어 및 AI 개선 작업환경",
          descEn: "3D simulation control & AI engineering studio",
        },
        {
          href: homeHref("#research-archive"),
          labelKo: "개발 기록",
          labelEn: "Development log",
          descKo: "버전별 설계 변경과 실험 아카이브",
          descEn: "Version history and experiment archive",
          samePageHash: currentPage === "home",
        },
        irDownload,
      ],
    },
    {
      id: "field",
      labelKo: "현장 안내",
      labelEn: "Field Guide",
      href: homeHref("#for-movers"),
      samePageHash: currentPage === "home",
      items: [
        {
          href: homeHref("#for-movers"),
          labelKo: "이사업체 안내",
          labelEn: "For movers",
          descKo: "가구 운반 방식과 현장 도입 상담",
          descEn: "Furniture handling and on-site pilot inquiries",
          samePageHash: currentPage === "home",
        },
        {
          href: homeHref("#engineering"),
          labelKo: "현장 질문",
          labelEn: "Field FAQ",
          descKo: "검증 범위·실물 한계 및 현장 자주 묻는 질문",
          descEn: "Verified scope, physical limits, and field FAQ",
          samePageHash: currentPage === "home",
        },
      ],
    },
    {
      id: "hardware",
      labelKo: "하드웨어",
      labelEn: "Hardware",
      href: detailHref("#handling"),
      samePageHash: currentPage === "detail",
      items: [
        {
          href: detailHref("#handling"),
          labelKo: "무설치 인수와 자체 상하차",
          labelEn: "Pickup and self-loading",
          descKo: "가구별 트럭 조합과 정전 시험",
          descEn: "Truck fit and power-loss tests",
          samePageHash: currentPage === "detail",
        },
        {
          href: detailHref("#design"),
          labelKo: "운반체·전장 설계",
          labelEn: "Carrier design",
          descKo: "구동 모듈과 외피 3D · 기판 검토",
          descEn: "Drive modules, enclosure and PCB review",
          samePageHash: currentPage === "detail",
        },
        {
          href: detailHref("#parts"),
          labelKo: "부품·견적",
          labelEn: "Parts & cost",
          descKo: "이전 구성의 조달 단가표 · R3 제외",
          descEn: "Earlier bill of materials, excluding R3",
          samePageHash: currentPage === "detail",
        },
        {
          href: detailHref("#sensors"),
          labelKo: "센서·카메라",
          labelEn: "Sensors & wiring",
          descKo: "LiDAR·카메라·전장 및 독립 전원 배선",
          descEn: "LiDAR, cameras & independent power wiring",
          samePageHash: currentPage === "detail",
        },
        {
          href: detailHref("#assembly"),
          labelKo: "조립·충전",
          labelEn: "Assembly & power",
          descKo: "조립 순서와 배터리 구동 시간 계산기",
          descEn: "Assembly guide & battery runtime calculator",
          samePageHash: currentPage === "detail",
        },
      ],
    },
  ];

  const handleNavigate = (samePageHash?: boolean) => {
    setActiveGroup(null);
    onCloseMenu();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (samePageHash) {
      onHashNavigate?.();
    }
  };

  return (
    <nav ref={nav} id={home ? "modular-robot-home-navigation" : undefined}
      aria-label={t("주요 메뉴", "Main menu")}
      className={home ? `${s.nav} ${s.navOpen} ${s.homeNav}` : menuOpen ? s.navOpen : s.nav}
      data-menu-open={home ? menuOpen : undefined}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setActiveGroup(null);
      }}
      onKeyDown={event => {
        if (event.key !== "Escape" || !activeGroup) return;
        event.preventDefault();
        event.currentTarget.querySelector<HTMLButtonElement>(`[aria-controls="header-menu-${activeGroup.id}"]`)?.focus();
        setActiveGroup(null);
      }}>
      {groups.map((group) => {
        const disclosure = home || (group.id === "trials" && !menuOpen);
        const open = activeGroup?.id === group.id;
        const contents = <><span>{t(group.labelKo, group.labelEn)}</span>
          <ChevronDown size={12} className={s.navChevron} aria-hidden="true" /></>;
        return <div key={group.id} className={s.navGroup} data-group-open={disclosure ? open : undefined}
          onPointerEnter={event => {
            if (!disclosure || event.pointerType !== "mouse" || !matchMedia("(min-width:930px)").matches) return;
            clearTimeout(closeTimer.current);
            setActiveGroup(current => current?.source === "button" ? current : {id: group.id, source: "pointer"});
          }}
          onPointerLeave={event => {
            if (!disclosure || event.pointerType !== "mouse") return;
            clearTimeout(closeTimer.current);
            closeTimer.current = setTimeout(() => {
              setActiveGroup(current => current?.id === group.id && current.source === "pointer" ? null : current);
            }, 120);
          }}>
          {disclosure ? <button type="button" className={s.navTrigger} aria-controls={`header-menu-${group.id}`} aria-expanded={open}
            onClick={() => setActiveGroup(current => current?.id === group.id && current.source === "button"
              ? null : {id: group.id, source: "button"})}>
            {contents}
          </button> : <a href={group.href} className={s.navTrigger} onClick={() => handleNavigate(group.samePageHash)}>{contents}</a>}
          <div className={s.navMenuWrap} id={disclosure ? `header-menu-${group.id}` : undefined}
            aria-hidden={disclosure ? !open : undefined} inert={disclosure ? !open : undefined}>
            <div className={s.navMenu}>
              {group.items.map((item) => (
                <a
                  key={item.href + item.labelEn}
                  href={item.href}
                  download={item.download}
                  className={s.navItem}
                  onClick={() => handleNavigate(item.samePageHash)}
                >
                  <span className={s.navItemTitle}>{t(item.labelKo, item.labelEn)}</span>
                  <span className={s.navItemDesc}>{t(item.descKo, item.descEn)}</span>
                </a>
              ))}
            </div>
          </div>
        </div>;
      })}
      {home && <noscript><a href="#for-movers">{t("이사업체 안내", "For movers")}</a></noscript>}
    </nav>
  );
}
