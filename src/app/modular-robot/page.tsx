"use client";
import { useState, useEffect, useRef } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Menu,
  X,
  Plus,
  Minus,
  Check,
  Boxes,
  Rotate3d,
  ChartSpline,
  Building2,
  Route,
  Layers,
  History,
} from "lucide-react";
import ArchiveIslands, { ArchiveItem } from "./_components/ArchiveIslands";
import Apartments from "./_components/Apartments";
import Latest from "./_components/Latest";
import latest from "./_data/evolution.json";
import Evolution from "./_components/Evolution";
import Engineering from "./_components/Engineering";
import Scenarios104 from "./_components/Scenarios104";
import Details from "./_components/Details";
import { localize } from "./_data/localize";
import Model from "./_components/Model";
import evidence from "./_data/evidence.json";
import s from "./robot.module.css";
import { CountUp, HeroLayer, HeroVisual, ScrollProgress, heroContainer, heroItem, heroLine, useScrollReveal, useScrolled } from "./_components/Motion";
const sections = [
  ["latest", "최신 현황", "Latest results"],
  ["engineering", "하드웨어", "Hardware"],
  ["motion", "3D 모델", "3D model"],
  ["research-archive", "이전 연구 기록", "Research archive"],
];
const phases = [
  ["PRECHECK", "준비", "모듈과 인양 조건을 확인합니다."],
  ["PRETENSION", "장력 형성", "초기 장력을 점진적으로 형성합니다."],
  ["LIFT", "협력 인양", "두 인양 모듈의 차이를 보정하며 기울입니다."],
  ["SETTLE", "정착", "목표 자세 부근에서 움직임을 가라앉힙니다."],
  ["LOCK_TRANSFER", "하중 이관", "등가 catch로 지지 하중을 넘깁니다."],
  ["LOCKED", "유지", "각도 오차와 바퀴 이동을 관찰합니다."],
];
const questions = [
  [
    "기록으로 확인한 것",
    "85 kg 침대 모델의 65° 목표 시험에서 잠금 30.700초, 유지 60.002초, 유지 구간 최대 오차 0.245°를 기록했습니다. 동역학 매트릭스 67건 중 기존 screening 기준 42건, 강화 연구 목표 9건이 통과했습니다.",
  ],
  [
    "아직 해결하지 못한 것",
    "초기 하향 처짐으로 최대 실제 속도가 설정값을 넘고, 하부 기울기도 목표에 미달합니다. 15°에서 정전·로프 파단·그립 이탈의 낙하량은 10 mm 목표를 넘었습니다. 저마찰·소파·책상 조건에서도 실패가 남아 있습니다.",
  ],
  [
    "실물과 구분해야 할 것",
    "그립은 이상적인 connect equality, 와이어는 1:1 등가 모델입니다. 실제 도르래 경로·마찰·기구 강도·센서 지연·무전원 브레이크의 성능을 검증한 결과가 아닙니다. 외피 형상은 설계 검토안이며 발주 승인 상태가 아닙니다.",
  ],
];
export default function Page() {
  const [lang, setLang] = useState<"ko" | "en">("ko");
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("lang");
    const saved = localStorage.getItem("modular-robot.language");
    if (p === "en" || (!p && saved === "en")) setLang("en");
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const changeLanguage = (l: "ko" | "en") => {
    setLang(l);
    localStorage.setItem("modular-robot.language", l);
    const u = new URL(location.href);
    u.searchParams.set("lang", l);
    history.replaceState(null, "", u);
  };
  const [menu, setMenu] = useState(false);
  const [phase, setPhase] = useState(2);
  const [open, setOpen] = useState<number | null>(null);
  const [filter, setFilter] = useState("all");
  const curves = evidence.curve;
  const path = curves
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${48 + (p.t / 95) * 650},${210 - (p.angle / 70) * 170}`,
    )
    .join(" ");
  const cases =
    filter === "all"
      ? evidence.cases
      : evidence.cases.filter((c) => c.scene === filter);
  const passed = cases.filter((c) => c.screening).length;
  const root = useRef<HTMLDivElement>(null);
  useScrollReveal(root, lang);
  const scrolled = useScrolled();
  return localize(
    <MotionConfig reducedMotion="user">
    <div className={s.site} ref={root}>
      <ScrollProgress />
      <a href="#content" className={s.skip}>
        본문으로 이동
      </a>
      <header className={s.header} data-scrolled={scrolled}>
        <a href="/modular-robot/" className={s.wordmark} aria-label="들소 · DEULSO ROBOTICS">
          <img src="/modular-robot/deulso-logo.svg" width="48" height="30" alt="" />
          <span className={s.brandName}>DEULSO<span>ROBOTICS</span></span>
        </a>
        <nav aria-label="주요 메뉴" className={menu ? s.navOpen : s.nav}>
          {sections.map(([id, label, english]) => (
            <a key={id} href={"#" + id} onClick={() => { setMenu(false); setTimeout(() => window.dispatchEvent(new Event("robot-reveal")), 0); }}>
              {lang === "ko" ? label : english}
            </a>
          ))}
        </nav>
        <div className={s.language} aria-label="Language">
          <button
            aria-pressed={lang === "ko"}
            onClick={() => changeLanguage("ko")}
          >
            KO
          </button>
          <button
            aria-pressed={lang === "en"}
            onClick={() => changeLanguage("en")}
          >
            EN
          </button>
        </div>
        <span className={s.revision}>
          {lang === "ko" ? "연구 기록" : "Research"} / {latest.version}
        </span>
        <button
          className={s.menuButton}
          aria-label="메뉴"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>
      <main id="content">
        <section className={s.hero}>
          <motion.div className={s.heroText} variants={heroContainer} initial="hidden" animate="visible">
            <motion.p className={s.intro} variants={heroItem}>이사를 돕는 로봇 연구</motion.p>
            <h1>
              <span className={s.lineMask}><motion.span variants={heroLine}>무거운 가구를,</motion.span></span>
              <span className={s.lineMask}><motion.span variants={heroLine}>함께 움직이도록.</motion.span></span>
            </h1>
            <motion.p className={s.heroDescription} variants={heroItem}>
              가구 아래의 작은 모듈들이 함께 움직이며,
              <br className={s.desktopBreak} /> 이사 현장의 운반을 돕는 로봇을 연구합니다.
            </motion.p>
            <motion.a href="#latest" className={s.textLink} variants={heroItem}>
              최신 연구 결과 살펴보기 <ArrowDown size={17} />
            </motion.a>
            <motion.div className={s.heroFoot} variants={heroItem}>
              <span>설계 · 제어 · 시뮬레이션</span>
              <span>2026 — 연구 진행 중</span>
            </motion.div>
          </motion.div>
          <HeroVisual>
            <HeroLayer>
              <img
                src="/modular-robot/lift-1.1.0-1200.webp"
                alt={lang === "ko" ? "들소 1.1.0 저상형 로봇이 침대를 들어 올린 모습" : "DEULSO 1.1.0 low-profile robot lifting a bed"}
                srcSet="/modular-robot/lift-1.1.0-640.webp 640w, /modular-robot/lift-1.1.0-1200.webp 1200w, /modular-robot/lift-1.1.0-1600.webp 1600w"
                sizes="(max-width: 767px) 88vw, 55vw"
                fetchPriority="high"
              />
            </HeroLayer>
            <span className={s.visualIndex}>{lang === "ko" ? "v1.1.0 / 저상형 인양 설계" : "v1.1.0 / Low-profile lifting design"}</span>
            <span className={s.visualCaption}>
              {lang === "ko" ? "150 kg 침대 인양 시험 · 시뮬레이션" : "150 kg bed lift · Simulation"}
            </span>
          </HeroVisual>
        </section>
        <nav className={s.overview} data-reveal-group aria-label="프로젝트 둘러보기" onClick={(event) => { const link = (event.target as HTMLElement).closest("a"); if (link && link.hash !== "#latest") { setTimeout(() => window.dispatchEvent(new Event("robot-reveal")), 0); } }}>
          <a href="#latest" className={s.roundTrigger}><span className={s.roundCircle} aria-hidden="true"><ChartSpline size={21} strokeWidth={1.4} /></span><span className={s.roundLabel}>연구 결과</span></a>
          <a href="#engineering" className={s.roundTrigger}><span className={s.roundCircle} aria-hidden="true"><Boxes size={21} strokeWidth={1.4} /></span><span className={s.roundLabel}>구조</span></a>
          <a href="#motion" className={s.roundTrigger}><span className={s.roundCircle} aria-hidden="true"><Rotate3d size={21} strokeWidth={1.4} /></span><span className={s.roundLabel}>3D 모델</span></a>
        </nav>
        <Evolution lang={lang} />
        <Engineering lang={lang} />
        <ArchiveIslands title={lang === "ko" ? "이전 연구 기록" : "Research archive"} closeLabel={lang === "ko" ? "닫기" : "Close"}>
        <ArchiveItem id="version-history" icon={<History size={21} strokeWidth={1.4} />} label="1.0.5–1.0.15" caption={lang === "ko" ? "설계 변화와 3D 재생" : "Design changes and 3D replays"}><Evolution lang={lang} archived /></ArchiveItem>
        <ArchiveItem id="archive104" icon={<Route size={21} strokeWidth={1.4} />} label={lang === "ko" ? "1.0.4 시험" : "1.0.4 trials"} caption={lang === "ko" ? "창문 반출" : "Window exit"}><Scenarios104 lang={lang} /></ArchiveItem>
        <ArchiveItem id="archive103" icon={<Layers size={21} strokeWidth={1.4} />} label={lang === "ko" ? "1.0.3 운반" : "1.0.3 transport"} caption={lang === "ko" ? "건물 주행" : "Building runs"}><Latest lang={lang} /></ArchiveItem>
        <ArchiveItem id="site-records" targets={["apartments"]} icon={<Building2 size={21} strokeWidth={1.4} />} label={lang === "ko" ? "아홉 단지" : "Nine sites"} caption={lang === "ko" ? "단지별 시험" : "Site trials"}><Apartments lang={lang} /></ArchiveItem>
        <ArchiveItem id="archive102" targets={["system","motion-v102","evidence","development","collaboration"]} icon={<History size={21} strokeWidth={1.4} />} label={lang === "ko" ? "1.0.2 설계" : "1.0.2 design"} caption={lang === "ko" ? "인양 연구" : "Lift research"}>
        <div className={s.introduction} data-reveal-group>
          <p>
            하나의 큰 기계 대신,
            <br />
            함께 일하는 작은 구조들.
          </p>
          <p>
            네 개의 바퀴형 모듈이 물체 주변에 배치됩니다. 마스트와 와이어 구동,
            연결 프레임을 하나의 시스템으로 살피며 인양 과정과 고장 상황의
            거동을 연구합니다. 현재는 실물 성능을 검증하기 전의 시뮬레이션·기구
            설계 단계입니다.
          </p>
        </div>
        <section id="system" className={s.section}>
          <div className={s.sectionHeading} data-reveal>
            <span>01</span>
            <h2>네 모듈은 어떻게 함께 일할까요?</h2>
            <p>각자의 역할, 하나의 시스템</p>
          </div>
          <div className={s.systemGrid} data-reveal-group>
            {[
              [
                "01—02",
                "이동과 지지",
                "바퀴형 베이스",
                "물체의 한쪽을 지지하는 모듈과 인양 측 모듈이 함께 배치됩니다. 지지 상태와 바퀴 이동을 분리해 관찰합니다.",
              ],
              [
                "03—04",
                "동기화된 인양",
                "마스트 · 와이어",
                "두 인양 모듈 사이의 높이 차이를 피드백으로 보정합니다. 유한한 모터 토크와 출력 한계를 모델에 반영했습니다.",
              ],
              [
                "↗",
                "연결과 보호",
                "프레임 · 백업 스트랩",
                "가변 프레임과 유한 장력 스트랩을 함께 검토합니다. 실제 기구 강도와 독립 낙하 방지 성능은 추가 검증이 필요합니다.",
              ],
            ].map(([num, title, sub, desc]) => (
              <article key={title}>
                <span className={s.partNumber}>{num}</span>
                <h3>{title}</h3>
                <p className={s.partSub}>{sub}</p>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="motion-v102" className={s.motionSection}>
          <div className={s.sectionHeading} data-reveal>
            <span>02</span>
            <h2>직접 돌려보는 들소</h2>
            <p>실제 모델을 직접 살펴보세요</p>
          </div>
          <Model lang={lang} />
          <div className={s.motionBelow} data-reveal-group>
            <h3>
              천천히 장력을 만들고,
              <br />
              목표 자세를 유지하기까지.
            </h3>
            <div>
              <p>
                5차 궤적과 두 마스트의 차동 피드백으로 인양을 제어합니다. 아래
                순서는 실제 제어 코드의 상태 전이를 바탕으로 정리했습니다.
              </p>
              <div className={s.phaseButtons}>
                {phases.map((p, i) => (
                  <button
                    key={p[0]}
                    aria-pressed={phase === i}
                    onClick={() => setPhase(i)}
                  >
                    <small>{String(i + 1).padStart(2, "0")}</small> {p[1]}
                  </button>
                ))}
              </div>
              <div className={s.phaseDetail} key={phase}>
                <strong>{phases[phase][1]}</strong>

                <p>{phases[phase][2]}</p>
              </div>
            </div>
          </div>
        </section>
        <section id="evidence" className={s.section}>
          <div className={s.sectionHeading} data-reveal>
            <span>03</span>
            <h2>어디까지 확인했을까요?</h2>
            <p>
              {evidence.engine} · {evidence.validatedAt}
            </p>
          </div>
          <div className={s.resultIntro} data-reveal-group>
            <h3>
              65°를 향한
              <br />한 번의 인양.
            </h3>
            <p>
              침대 85 kg, 목표 65°, 인양 속도 설정 100 mm/s, 프레임 연결
              조건입니다. 아래 수치는 이 시험의 결과이며 다른 하중이나 실물
              장치의 성능을 뜻하지 않습니다.
            </p>
          </div>
          <div className={s.chart} data-reveal>
            <div className={s.chartTitle}>
              <span>침대 모델의 시간별 각도</span>
              <span>실제 기록값</span>
            </div>
            <svg
              viewBox="0 0 740 255"
              role="img"
              aria-label="인양 각도 기록. 약 26.524초에 목표 범위 도달, 30.700초에 잠금, 이후 60초 관찰."
            >
              {[0, 30, 65].map((v) => (
                <g key={v}>
                  <line
                    x1="48"
                    x2="698"
                    y1={210 - (v / 70) * 170}
                    y2={210 - (v / 70) * 170}
                    stroke="#c8ccc6"
                    strokeDasharray={v === 65 ? "4 5" : undefined}
                  />
                  <text x="10" y={215 - (v / 70) * 170}>
                    {v}°
                  </text>
                </g>
              ))}
              {[0, 30, 60, 90].map((t) => (
                <text
                  key={t}
                  x={48 + (t / 95) * 650}
                  y="242"
                  textAnchor="middle"
                >
                  {t} s
                </text>
              ))}
              <path d={path} pathLength={1} className={s.chartPath} fill="none" stroke="#b65a3b" strokeWidth="2.5" />
              <line
                x1={48 + (evidence.bed.lock / 95) * 650}
                x2={48 + (evidence.bed.lock / 95) * 650}
                y1="25"
                y2="210"
                stroke="#252c2b"
                strokeDasharray="2 4"
              />
              <text x={60 + (evidence.bed.lock / 95) * 650} y="22">
                잠금 30.700 s
              </text>
            </svg>
          </div>
          <div className={s.metrics} data-reveal-group>
            {[
              ["30.700", "s", "잠금 시점"],
              ["60.002", "s", "잠금 후 관찰"],
              ["0.245", "°", "유지 구간 최대 오차"],
              ["296.813", "N", "최대 손목 반력"],
            ].map(([v, unit, label]) => (
              <div key={label}>
                <span>{label}</span>
                <p>
                  <CountUp value={v} />
                  <small>{unit}</small>
                </p>
              </div>
            ))}
          </div>
          <div className={s.matrix} data-reveal-group>
            <div>
              <h3>통과와 실패를 함께 봅니다.</h3>
              <p>
                최종 동역학 매트릭스만 집계합니다.
                <br />
                예비 실행과 튜닝 결과는 중복 합산하지 않았습니다.
              </p>
            </div>
            <div className={s.matrixResult}>
              <div className={s.filter} aria-label="시험 대상 필터">
                {[
                  ["all", "전체"],
                  ["bed", "침대"],
                  ["desk", "책상"],
                  ["sofa", "소파"],
                  ["panel", "패널"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    aria-pressed={filter === id}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className={s.resultCount}>
                {passed}
                <span>/ {cases.length}건</span>
              </p>
              <p>기본 시험 기준 통과</p>
              <div className={s.resultLegend}><span>● 통과</span><span>／ 미달</span></div>
              <div
                className={s.testDots}
                data-reveal-group
                role="img"
                aria-label={
                  lang === "ko"
                    ? `${cases.length}건 중 ${passed}건 통과, ${cases.length - passed}건 실패`
                    : `${passed} passes and ${cases.length - passed} failures in ${cases.length} tests`
                }
              >
                {cases.map((c, i) => (
                  <span
                    title={`${i + 1}: ${c.screening ? (lang === "ko" ? "통과" : "Pass") : lang === "ko" ? "실패" : "Fail"}`}
                    key={i}
                    data-pass={c.screening}
                  />
                ))}
              </div>
              <p className={s.matrixNote}>
                {lang === "ko"
                  ? `전체 ${evidence.matrix.total}건 중 강화 연구 목표 통과 ${evidence.matrix.research}건. 기존 기준 통과가 실물 안전성을 의미하지는 않습니다.`
                  : `${evidence.matrix.research} of ${evidence.matrix.total} tests met the stricter research targets. Screening passes do not establish physical safety.`}
              </p>
            </div>
          </div>
          <div className={s.accordion} data-reveal-group>
            {questions.map(([q, a], i) => (
              <article key={q}>
                <button
                  aria-expanded={open === i}
                  aria-controls={`answer-${i}`}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  <span>{q}</span>
                  {open === i ? <Minus size={19} /> : <Plus size={19} />}
                </button>
                <div
                  id={`answer-${i}`}
                  className={open === i ? s.answerOpen : s.answer}
                >
                  <div>
                    <p>{a}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section id="development" className={s.development}>
          <div className={s.sectionHeading} data-reveal>
            <span>04</span>
            <h2>다음 설계로 이어지는 질문</h2>
            <p>진행 중인 개발 과제</p>
          </div>
          <div className={s.roadmap} data-reveal-group>
            {[
              [
                "초기 하중 지지",
                "초기 하향 처짐을 줄이고 속도·기울기 목표를 만족하도록 하중 준비 구조를 개선합니다.",
              ],
              [
                "고장 시 독립 지지",
                "저각도 정전과 로프 파단, 그립 이탈에서 10 mm 낙하 목표를 다시 검토합니다.",
              ],
              [
                "실물과 모델의 간격",
                "모터·브레이크 정격, 프레임 간섭과 강도, 센서 지연을 확인된 하드웨어에 맞춰 검증합니다.",
              ],
              [
                "더 가벼운 모듈",
                "침대용 XML 로봇 질량은 약 34.94 kg. 15 kg 휴대성 목표와의 차이를 줄이는 설계가 필요합니다.",
              ],
            ].map(([title, desc], i) => (
              <article key={title}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>

              </article>
            ))}
          </div>
          <aside className={s.designNote} data-reveal>
            <Check size={18} />
            <p>
              외피 16개 파트의 메시 경계 검사는 완료했습니다. 조립·강도·열·공차
              검증과 발주 승인은 아직 완료되지 않았습니다.
            </p>
          </aside>
        </section>
        <Details lang={lang} />
        </ArchiveItem>
        </ArchiveIslands>
        <section className={s.closing} data-reveal-group>
          <p>
            더 작은 단위로.
            <br />더 정교한 협력으로.
          </p>
          <a href="#content" aria-label="페이지 맨 위로">
            <ArrowUpRight size={32} />
          </a>
        </section>
      </main>
      <footer className={s.footer}>
        <a className={s.wordmark} aria-label="들소 · DEULSO ROBOTICS" href="/modular-robot/">
          <img src="/modular-robot/deulso-logo.svg" width="48" height="30" alt="" />
          <span className={s.brandName}>DEULSO<span>ROBOTICS</span></span>
        </a>
        <p>
          주식회사 파사드커넥트
          <br />
          가구 운반 로봇 연구 · {latest.version}
        </p>
        <small>
          시뮬레이션 및 설계 검토 단계
          <br />© {new Date().getFullYear()} FacadeConnect Co., Ltd.
        </small>
      </footer>
    </div>
    </MotionConfig>,
    lang,
  );
}
