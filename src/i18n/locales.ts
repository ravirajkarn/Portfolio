export type Locale = "en" | "hi";

export interface LocaleConfig {
  code: Locale;
  bcp47: string;
  ogLocale: string;
  nativeLabel: string;
  dir: "ltr" | "rtl";
  tier: "native" | "ai-assisted";
}

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALES: readonly LocaleConfig[] = [
  {
    code: "en",
    bcp47: "en-US",
    ogLocale: "en_US",
    nativeLabel: "English",
    dir: "ltr",
    tier: "native",
  },
  {
    code: "hi",
    bcp47: "hi-IN",
    ogLocale: "hi_IN",
    nativeLabel: "हिन्दी",
    dir: "ltr",
    tier: "native",
  },
] as const;

export function isLocale(value: string | undefined): value is Locale {
  return value !== undefined && LOCALES.some((l) => l.code === value);
}

export function getLocaleConfig(locale: Locale): LocaleConfig {
  return LOCALES.find((l) => l.code === locale) ?? LOCALES[0];
}
