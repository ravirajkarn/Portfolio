import { getRelativeLocaleUrl } from "astro:i18n";
import { getBasePath, stripBasePrefix, withBase } from "./base.ts";
import { DEFAULT_LOCALE, getLocaleConfig, isLocale, LOCALES, type Locale } from "./locales";

export { getBasePath, stripBasePrefix, withBase };

export function resolveLocale(astroLocale: string | undefined): Locale {
  return isLocale(astroLocale) ? astroLocale : DEFAULT_LOCALE;
}

function normalizeTrailingSlash(path: string): string {
  const base = getBasePath();
  if (path === "/" || path === "") return base ? `${base}/` : "/";
  if (base && (path === base || path === `${base}/`)) return `${base}/`;
  return path.replace(/\/+$/, "") || (base ? `${base}/` : "/");
}

/**
 * Removes any leading base path and non-default locale prefix (e.g. "/Portfolio/hi/about" -> "about").
 */
export function stripLocalePrefix(pathname: string): string {
  const withoutBase = stripBasePrefix(pathname);
  const normalized = withoutBase === "/" ? "/" : withoutBase.replace(/\/+$/, "") || "/";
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
 * Generates a base-aware, locale-prefixed relative URL via astro:i18n.
 */
export function getLocalizedPath(locale: Locale, path = ""): string {
  const cleanPath = path.replace(/^\/+|\/+$/g, "");
  return normalizeTrailingSlash(withBase(getRelativeLocaleUrl(locale, cleanPath)));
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
