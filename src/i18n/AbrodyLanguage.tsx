'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import i18n from '../config/i18n';
import korean from './abrody-ko.json';
import { LANGUAGE_KEY, browserLanguage, countryLanguage, explicitLanguage, isAbrodyPath, type SiteLanguage } from './abrody-language';

const dictionary: Record<string, string> = korean;
let choiceRevision = 0;
let manualChoice: string | undefined;
let countryRequest: Promise<string> | undefined;
function savedLanguage(value: string | null): string | undefined {
  return value && ['en','ko','es','zh','hi','fr','ja','de','ar','pt','ru','it'].includes(value) ? value : undefined;
}
function read(key: string, session = false): string | null {
  try { return (session ? sessionStorage : localStorage).getItem(key); } catch { return null; }
}
function apply(language: string) {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
  try { localStorage.setItem('language', language); } catch {}
}
export function chooseAbrodyLanguage(language: string) {
  manualChoice = language;
  choiceRevision++;
  try { localStorage.setItem(LANGUAGE_KEY, language); localStorage.setItem('language', language); } catch {}
  apply(language);
  // Remove the previous query override so it cannot undo this choice on navigation.
  const url = new URL(window.location.href);
  url.searchParams.set('lang', language);
  if (url.pathname.replace(/\/$/, '') === '/about-kr' && language === 'en') {
    window.location.assign(`/about?${url.searchParams}`);
  } else {
    window.history.replaceState(window.history.state, '', url);
  }
}
function getCountry() {
  const cached = read('abrody.visitor.country', true);
  if (cached && /^[A-Z]{2}$/.test(cached)) return Promise.resolve(cached);
  if (!countryRequest) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2000);
    countryRequest = fetch('https://ipapi.co/country/', { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(async response => response.ok ? (await response.text()).trim().toUpperCase() : '')
      .then(country => {
        if (!/^[A-Z]{2}$/.test(country)) return '';
        try { sessionStorage.setItem('abrody.visitor.country', country); } catch {}
        return country;
      })
      .catch(() => '')
      .finally(() => window.clearTimeout(timer));
  }
  return countryRequest;
}
/** Shared by marketing pages and the existing translated account/learning screens. */
export function AbrodyLanguageCoordinator() {
  const pathname = usePathname();
  useEffect(() => {
    if (!isAbrodyPath(pathname)) return;
    const query = explicitLanguage(new URLSearchParams(window.location.search).get('lang'));
    const routeLanguage = pathname.replace(/\/$/, '') === '/about-kr' ? 'ko' : undefined;
    const selected = query ?? routeLanguage ?? manualChoice ?? savedLanguage(read(LANGUAGE_KEY));
    if (selected) {
      manualChoice = selected;
      try { localStorage.setItem(LANGUAGE_KEY, selected); localStorage.setItem('language', selected); } catch {}
      apply(selected);
      return;
    }
    const fallback = browserLanguage(navigator.languages ?? [navigator.language], Intl.DateTimeFormat().resolvedOptions().timeZone);
    apply(fallback);
    const revision = choiceRevision;
    let active = true;
    void getCountry().then(country => {
      if (active && revision === choiceRevision && !manualChoice) apply(countryLanguage(country, fallback));
    });
    return () => { active = false; };
  }, [pathname]);
  return null;
}
export function useAbrodyLanguage() {
  const { i18n: instance } = useTranslation();
  const lang: SiteLanguage = instance.language?.startsWith('ko') ? 'ko' : 'en';
  const copy = (english: string) => lang === 'ko' ? (dictionary[english.replace(/\s+/g, ' ').trim()] ?? english) : english;
  return { lang, copy, setLanguage: chooseAbrodyLanguage };
}
