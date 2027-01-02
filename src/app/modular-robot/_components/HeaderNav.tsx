"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import IRLink from "./IRPreview";
import VideoLink from "./VideoPreview";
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
  currentPage: "home" | "detail" | "lab" | "app" | "testing";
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
  useLayoutEffect(() => {
    // A native link can be followed while Next is loading. Its initial history
    // update restores the old URL, but :target still marks the selected section.
    // Restore only our static anchors before the page reads its initial hash.
    const id = document.querySelector(":target")?.id;
    const anchors = home
      ? ["moving-journey", "for-movers", "latest"]
      : ["design", "assembly", "parts", "sensors", "power"];
    if (id && anchors.includes(id) && location.hash !== "#" + id) {
      history.replaceState(history.state, "", "#" + id);
    }
  }, [home]);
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
    currentPage === "home" ? hash : `/modular-robot/${query}${hash}`;
  const detailHref = (hash: string) =>
    currentPage === "detail"
      ? hash
      : `/modular-robot/detail/${query}${hash}`;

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
          href: `/modular-robot/app/${query}`,
          labelKo: "이사 운반 시험",
          labelEn: "Moving simulator",
          descKo: "가구 선택, 장애물 배치와 휴대폰 앱 연동",
          descEn: "Choose cargo, add obstacles and pair your phone",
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
          descKo: "v1.2.33 A–D 운반·결속·조향·제동",
          descEn: "v1.2.33 A–D transport and safety",
          samePageHash: currentPage === "home",
        },
        {
          href: `/modular-robot/lab${query}`,
          labelKo: "들소 연구실",
          labelEn: "Deulso Lab",
          descKo: "주문별 결과와 하중 예측·진입 안전 연구",
          descEn: "Order data, load prediction and entry safety",
        },
        {
          href: `/modular-robot/testing${query}`,
          labelKo: "실측 벤치",
          labelEn: "Test bench",
          descKo: "지지반력 논문과 부품·조립·측정 안내",
          descEn: "Paper, parts, assembly and measurements",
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
      href: detailHref("#design"),
      samePageHash: currentPage === "detail",
      items: [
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
          descKo: "v1.2.31 원가 추정과 추가 비용",
          descEn: "v1.2.31 cost estimate and exclusions",
          samePageHash: currentPage === "detail",
        },
        {
          href: detailHref("#sensors"),
          labelKo: "센서·카메라",
          labelEn: "Sensors & wiring",
          descKo: "센서 14개와 모듈·허브 배선",
          descEn: "14 floor sensors, drive boards and hub",
          samePageHash: currentPage === "detail",
        },
        {
          href: detailHref("#assembly"),
          labelKo: "조립·충전",
          labelEn: "Assembly & power",
          descKo: "v1.2.31 외피·전원·가상 보드 시험",
          descEn: "v1.2.31 enclosure, power and board tests",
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

  const openPreview = () => {
    // Return keyboard focus to a visible control when the preview closes.
    const header = nav.current?.closest("header");
    const menu = header?.querySelector<HTMLButtonElement>(`.${s.menuButton}`);
    const trigger = menu?.getClientRects().length ? menu
      : nav.current?.querySelector<HTMLButtonElement>('[aria-controls="header-menu-trials"]');
    handleNavigate();
    trigger?.focus({ preventScroll: true });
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
                  className={s.navItem}
                  onClick={() => handleNavigate(item.samePageHash)}
                >
                  <span className={s.navItemTitle}>{t(item.labelKo, item.labelEn)}</span>
                  <span className={s.navItemDesc}>{t(item.descKo, item.descEn)}</span>
                </a>
              ))}
              {group.id === "trials" && <>
                <IRLink className={s.navItem} lang={lang} onOpen={openPreview}>
                  <span className={s.navItemTitle}>{t("IR 자료", "IR deck")}</span>
                  <span className={s.navItemDesc}>{t("미리보기 및 PDF 다운로드", "Preview and download PDF")}</span>
                </IRLink>
                <VideoLink className={s.navItem} lang={lang} onOpen={openPreview}>
                  <span className={s.navItemTitle}>{t("소개 영상", "Intro video")}</span>
                  <span className={s.navItemDesc}>{t("미리보기 및 MP4 다운로드", "Preview and download MP4")}</span>
                </VideoLink>
              </>}
            </div>
          </div>
        </div>;
      })}
      {home && <noscript><a href="#for-movers">{t("이사업체 안내", "For movers")}</a></noscript>}
    </nav>
  );
}
