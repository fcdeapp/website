export type SiteLanguage = 'en' | 'ko';
export const LANGUAGE_KEY = 'abrody.site.language';
export function explicitLanguage(value: string | null): SiteLanguage | undefined {
  return value === 'ko' || value === 'en' ? value : undefined;
}
export function browserLanguage(languages: readonly string[], timezone: string): SiteLanguage {
  return languages.some(language => /^ko(?:-|$)/i.test(language)) || timezone === 'Asia/Seoul' ? 'ko' : 'en';
}
export function countryLanguage(country: string, fallback: SiteLanguage): SiteLanguage {
  const code = country.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? (code === 'KR' ? 'ko' : 'en') : fallback;
}
export function isAbrodyPath(path: string) {
  return !/^\/(?:daewanggorae|mdeet|exterra(?:-integrated-defense-planner|-parametric)?|graphic-statics|canopy)(?:\/|$)/.test(path);
}
