"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getCatalog, type Catalog } from "../_lib/content";
import { restoreAuth } from "../_lib/auth";
import { useLoad } from "../_lib/hooks";
import { ErrorNotice, Icon, Page, Skeleton } from "./UI";
import s from "../silmo.module.css";

type Mode = "system" | "light" | "dark";
const THEME_KEY = "com.fcde.silmo.theme";
const ThemeContext = createContext<{ mode: Mode; setMode: (m: Mode) => void }>({ mode: "system", setMode: () => {} });
export const useThemeMode = () => useContext(ThemeContext);
const CatalogContext = createContext<Catalog | null>(null);
/** The catalog is loaded once by the shell; screens render only after it is ready. */
export const useCatalog = () => useContext(CatalogContext)!;

const tabs = [
  { href: "/silmo", title: "홈", icon: "home_mono", match: (p: string) => p === "/silmo" },
  { href: "/silmo/books", title: "교과서", icon: "textbook", match: (p: string) => /^\/silmo\/(books|subject|chapter|lesson)/.test(p) },
  { href: "/silmo/questions", title: "문제풀이", icon: "question-bank", match: (p: string) => /^\/silmo\/(questions|quiz|history)/.test(p) },
  { href: "/silmo/study", title: "나의 학습", icon: "profile", match: (p: string) => /^\/silmo\/(study|review|saved|notes|plan|account|settings|policy)/.test(p) },
];
const roots = ["/silmo", "/silmo/books", "/silmo/questions", "/silmo/study"];

export default function Shell({ children }: { children: ReactNode }) {
  const path = (usePathname() || "/silmo").replace(/\/$/, "") || "/silmo";
  const [mode, setModeState] = useState<Mode>("system");
  const [system, setSystem] = useState(false);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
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
  const root = roots.includes(path);
  const searching = path === "/silmo/search";
  return (
    <ThemeContext.Provider value={{ mode, setMode }}>
      <div className={s.shell} data-theme={dark ? "dark" : "light"} lang="ko">
        <div className={s.frame}>
          <header className={s.header}>
            {!root && (
              <button type="button" className={s.round} aria-label="이전 화면" onClick={() => (history.length > 1 ? history.back() : (location.href = "/silmo"))}>
                <Icon name="chevron-left" />
              </button>
            )}
            <Link href="/silmo" className={`${s.brand} ${root ? s.root : ""}`} aria-label="실모 홈">실모<i>.</i></Link>
            <Link className={s.round} href={searching ? "/silmo/settings" : "/silmo/search"} aria-label={searching ? "설정" : "검색"}>
              <Icon name={searching ? "settings" : "search"} />
            </Link>
          </header>
          <main className={s.main}>
            {storageError && <Page><ErrorNotice error={new Error(storageError)} /></Page>}
            {catalog.error ? (
              <Page><ErrorNotice error={catalog.error} retry={catalog.retry} /></Page>
            ) : !catalog.value || !ready ? (
              <Page><Skeleton lines={8} /></Page>
            ) : (
              <CatalogContext.Provider value={catalog.value}>{children}</CatalogContext.Provider>
            )}
          </main>
          <nav className={s.tabbar} aria-label="주 메뉴">
            <span className={s.railBrand}>실모<i>.</i></span>
            {tabs.map((t) => {
              const on = t.match(path);
              return (
                <Link key={t.href} className={s.tab} href={t.href} aria-current={on ? "page" : undefined}>
                  <span className={s.tabIcon}><Icon name={t.icon} size={23} color={on ? "var(--accent)" : "var(--secondary)"} /></span>
                  <span>{t.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </ThemeContext.Provider>
  );
}
