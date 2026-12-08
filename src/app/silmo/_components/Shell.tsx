"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { BookOpen, FileText, House, NotebookPen, Search, Settings, SquarePen } from "lucide-react";
import { getCatalog, type Catalog } from "../_lib/content";
import { restoreAuth } from "../_lib/auth";
import { useLoad } from "../_lib/hooks";
import { ErrorNotice, Skeleton } from "./UI";
import s from "../silmo.module.css";

type Mode = "system" | "light" | "dark";
const THEME_KEY = "com.fcde.silmo.theme";
const ThemeContext = createContext<{ mode: Mode; setMode: (m: Mode) => void }>({ mode: "system", setMode: () => {} });
export const useThemeMode = () => useContext(ThemeContext);
const CatalogContext = createContext<Catalog | null>(null);
/** The catalog is loaded once by the shell; screens render only after it is ready. */
export const useCatalog = () => useContext(CatalogContext)!;

const places = [
  { href: "/silmo", title: "홈", icon: House, match: (p: string) => p === "/silmo" },
  { href: "/silmo/books", title: "교과서", icon: BookOpen, match: (p: string) => /^\/silmo\/(books|subject|chapter|lesson)/.test(p) },
  { href: "/silmo/questions", title: "문제", icon: SquarePen, match: (p: string) => /^\/silmo\/(questions|quiz|history)/.test(p) },
  { href: "/silmo/exam", title: "모의고사", icon: FileText, match: (p: string) => p.startsWith("/silmo/exam") },
  { href: "/silmo/study", title: "나의 학습", icon: NotebookPen, match: (p: string) => /^\/silmo\/(study|review|saved|notes|plan|account)/.test(p) },
];

export default function Shell({ children }: { children: ReactNode }) {
  const path = (usePathname() || "/silmo").replace(/\/$/, "") || "/silmo";
  const params = useSearchParams();
  const [nativeReader, setNativeReader] = useState(false);
  const [mode, setModeState] = useState<Mode>("system");
  const [system, setSystem] = useState(false);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    setNativeReader(!!(window as unknown as {ReactNativeWebView?: unknown}).ReactNativeWebView);
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") setModeState(saved);
    } catch {}
    const m = matchMedia("(prefers-color-scheme: dark)");
    const change = () => setSystem(m.matches);
    change();
    m.addEventListener("change", change);
    restoreAuth().then(() => setReady(true)).catch((e) => { setStorageError(e instanceof Error ? e.message : String(e)); setReady(true); });
    return () => m.removeEventListener("change", change);
  }, []);
  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    try { localStorage.setItem(THEME_KEY, m); } catch {}
  }, []);
  const dark = mode === "dark" || (mode === "system" && system);
  const catalog = useLoad(getCatalog, "catalog");
  // The app opens 교재 PDF and 시험지 PDF in a web view: the tools alone, without the site's header and footer.
  if ((path === "/silmo/books" || path === "/silmo/exam") && (params.get("embed") === "app" || nativeReader))
    return (
      <ThemeContext.Provider value={{ mode, setMode }}>
        <div className={s.shell} data-theme={dark ? "dark" : "light"} lang="ko">
          <main id="silmo-main" style={{ padding: 16 }}>
            {catalog.error ? <ErrorNotice error={catalog.error} retry={catalog.retry} />
              : !catalog.value || !ready ? <Skeleton lines={8} />
              : <CatalogContext.Provider value={catalog.value}>{children}</CatalogContext.Provider>}
          </main>
        </div>
      </ThemeContext.Provider>
    );
  return (
    <ThemeContext.Provider value={{ mode, setMode }}>
      <div className={s.shell} data-theme={dark ? "dark" : "light"} lang="ko">
        <a className={s.skip} href="#silmo-main">본문 바로가기</a>
        <header className={s.header}>
          <Link href="/silmo" className={s.brand} aria-label="실모 홈">실모<span>.</span></Link>
          <nav className={s.desktopNav} aria-label="주 메뉴">
            {places.map((p) => <Link key={p.href} href={p.href} aria-current={p.match(path) ? "page" : undefined}>{p.title}</Link>)}
          </nav>
          <div className={s.headerTools}>
            <Link href="/silmo/search" aria-label="검색"><Search size={19} strokeWidth={1.8} /></Link>
            <Link href="/silmo/settings" aria-label="설정"><Settings size={19} strokeWidth={1.8} /></Link>
          </div>
        </header>
        <main className={s.main} id="silmo-main">
          {storageError && <ErrorNotice error={new Error(storageError)} />}
          {catalog.error ? <ErrorNotice error={catalog.error} retry={catalog.retry} />
            : !catalog.value || !ready ? <Skeleton lines={8} />
            : <CatalogContext.Provider value={catalog.value}>{children}</CatalogContext.Provider>}
        </main>
        <footer className={s.footer}>
          <span>실모 · 통합사회 · 통합과학</span>
          <div>
            <Link href="/silmo/policy?kind=terms">이용약관</Link>
            <Link href="/silmo/policy?kind=privacy">개인정보 처리방침</Link>
            <Link href="/silmo/policy?kind=sources">자료 출처</Link>
            <Link href="/silmo/support">고객지원</Link>
            <Link href="/silmo/account">계정</Link>
          </div>
        </footer>
        <nav className={s.mobileNav} aria-label="주 메뉴">
          {places.map((p) => (
            <Link key={p.href} href={p.href} aria-current={p.match(path) ? "page" : undefined}>
              <p.icon size={21} strokeWidth={1.7} aria-hidden="true" />
              <span>{p.title}</span>
            </Link>
          ))}
        </nav>
      </div>
    </ThemeContext.Provider>
  );
}
