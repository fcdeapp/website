export type SupportedLang =
  | 'en' | 'es' | 'fr' | 'zh' | 'ja' | 'ko'
  | 'ar' | 'de' | 'hi' | 'it' | 'pt' | 'ru';

export const freqMaps: Record<SupportedLang, Record<string, number>>;
