import { getRelativeLocaleUrl } from "astro:i18n";
import { DEFAULT_LOCALE, getLocaleConfig, isLocale, LOCALES, type Locale } from "./locales";

export function resolveLocale(astroLocale: string | undefined): Locale {
  return isLocale(astroLocale) ? astroLocale : DEFAULT_LOCALE;
}

function normalizeTrailingSlash(path: string): string {
  if (path === "/" || path === "") return "/";
  return path.replace(/\/+$/, "") || "/";
}

/**
 * Removes any leading non-default locale prefix (e.g. "/hi/about" -> "about", "/hi" -> "").
 */
export function stripLocalePrefix(pathname: string): string {
  const normalized = normalizeTrailingSlash(pathname);
  for (const locale of LOCALES) {
    if (locale.code === DEFAULT_LOCALE) continue;
    const prefix = `/${locale.code}`;
    if (normalized === prefix) return "";
    if (normalized.startsWith(`${prefix}/`)) {
      return normalized.slice(prefix.length + 1);
    }
  }
  return normalized === "/" ? "" : normalized.replace(/^\/+/, "");
}

/**
 * Generates a locale-prefixed relative URL via astro:i18n with trailingSlash: 'never'.
 */
export function getLocalizedPath(locale: Locale, path = ""): string {
  const cleanPath = path.replace(/^\/+|\/+$/g, "");
  return normalizeTrailingSlash(getRelativeLocaleUrl(locale, cleanPath));
}

/**
 * Maps the current route pathname to its equivalent translated page in targetLocale.
 */
export function getEquivalentLocaleUrl(currentPathname: string, targetLocale: Locale): string {
  const basePath = stripLocalePrefix(currentPathname);
  return getLocalizedPath(targetLocale, basePath);
}

export function getNonDefaultLocaleStaticPaths() {
  return LOCALES.filter((l) => l.code !== DEFAULT_LOCALE).map((l) => ({
    params: { locale: l.code },
  }));
}

export function formatDate(date: Date, locale: Locale): string {
  const { bcp47 } = getLocaleConfig(locale);
  return new Intl.DateTimeFormat(bcp47, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatNumber(value: number, locale: Locale): string {
  const { bcp47 } = getLocaleConfig(locale);
  return new Intl.NumberFormat(bcp47).format(value);
}
