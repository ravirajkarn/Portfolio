/** Returns the normalized Astro `BASE_URL` with no trailing slash (empty string for root `/`). */
export function getBasePath(): string {
  const raw = import.meta.env?.BASE_URL ?? "/";
  if (!raw || raw === "/") return "";
  return `/${raw.replace(/^\/+|\/+$/g, "")}`;
}

/** Strips the configured Astro `BASE_URL` prefix from a pathname so route matching stays base-agnostic. */
export function stripBasePrefix(pathname: string): string {
  const base = getBasePath();
  const clean = pathname || "/";
  if (!base) return clean;
  if (clean === base || clean === `${base}/`) return "/";
  if (clean.startsWith(`${base}/`)) {
    return clean.slice(base.length) || "/";
  }
  return clean;
}

/** Prepends the configured Astro `BASE_URL` to an internal root-relative route or public asset path. */
export function withBase(targetPath: string): string {
  const base = getBasePath();
  if (!targetPath) return base ? `${base}/` : "/";
  if (/^(https?:|mailto:|#)/i.test(targetPath)) return targetPath;
  const clean = targetPath.startsWith("/") ? targetPath : `/${targetPath}`;
  if (!base) return clean;
  if (clean === "/") return `${base}/`;
  if (clean === base || clean.startsWith(`${base}/`)) return clean;
  return `${base}${clean}`;
}
