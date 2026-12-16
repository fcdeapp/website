"use client";

import { ChevronDown } from "lucide-react";
import s from "../robot.module.css";

type NavItem = {
  href: string;
  labelKo: string;
  labelEn: string;
  descKo: string;
  descEn: string;
  samePageHash?: boolean;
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
      href: homeHref("#moving-journey"),
      samePageHash: currentPage === "home",
      items: [
        {
          href: homeHref("#moving-journey"),
          labelKo: "가구 운반",
          labelEn: "Furniture transport",
          descKo: "출발지 상차부터 도착지 하차까지 전 과정 3D",
          descEn: "End-to-end 3D moving with pickup & set-down",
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
          descKo: "v1.2.13-a H1 자율 체결·기립·운반 64/64 검증 결과",
          descEn: "Latest v1.2.13-a H1 autonomous rigging & carry (64/64)",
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
          descKo: "현장 투입 방식과 운용 시나리오 안내",
          descEn: "Field deployment workflow and scenarios",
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
      href: detailHref("#parts"),
      samePageHash: currentPage === "detail",
      items: [
        {
          href: detailHref("#parts"),
          labelKo: "부품·견적",
          labelEn: "Parts & cost",
          descKo: "들소 1세트 BOM 구성 및 조달 단가표",
          descEn: "Per-set BOM parts breakdown & cost table",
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
    onCloseMenu();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (samePageHash) {
      onHashNavigate?.();
    }
  };

  return (
    <nav aria-label={t("주요 메뉴", "Main menu")} className={menuOpen ? s.navOpen : s.nav}>
      {groups.map((group) => (
        <div key={group.id} className={s.navGroup}>
          <a
            href={group.href}
            className={s.navTrigger}
            onClick={() => handleNavigate(group.samePageHash)}
          >
            <span>{t(group.labelKo, group.labelEn)}</span>
            <ChevronDown size={12} className={s.navChevron} aria-hidden="true" />
          </a>
          <div className={s.navMenuWrap}>
            <div className={s.navMenu}>
              {group.items.map((item) => (
                <a
                  key={item.href + item.labelEn}
                  href={item.href}
                  className={s.navItem}
                  onClick={() => handleNavigate(item.samePageHash)}
                >
                  <span className={s.navItemTitle}>{t(item.labelKo, item.labelEn)}</span>
                  <span className={s.navItemDesc}>{t(item.descKo, item.descEn)}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      ))}
    </nav>
  );
}
