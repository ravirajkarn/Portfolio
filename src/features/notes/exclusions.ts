const EXCLUDED_NOTE_DIRS = new Set([
  ".git",
  ".obsidian",
  ".trash",
  "Assets",
  "_drafts",
  "node_modules",
]);
const EXCLUDED_ASSET_DIRS = new Set([".git", ".obsidian", ".trash", "_drafts", "node_modules"]);

function splitNormalizedSegments(relativePath: string): { normalized: string; segments: string[] } {
  const normalized = relativePath.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  return { normalized, segments };
}

/** Return true when any path segment is hidden (starts with `.`, e.g. `.obsidian`, `.git`, `.gitignore`). */
export function isHiddenVaultPath(relativePath: string): boolean {
  const { segments } = splitNormalizedSegments(relativePath);
  return segments.some((seg) => seg.startsWith("."));
}

/** Return true for vault files that must never be published as `/notes-assets/*` endpoints. */
export function isExcludedAssetPath(relativePath: string): boolean {
  const { segments } = splitNormalizedSegments(relativePath);
  if (segments.length === 0) return true;
  return segments.some((seg) => seg.startsWith(".") || EXCLUDED_ASSET_DIRS.has(seg));
}

/** Return true for Markdown files that must never be published as `/notes/*` pages. */
export function isExcludedNotePath(relativePath: string): boolean {
  const { normalized, segments } = splitNormalizedSegments(relativePath);
  if (segments.length === 0) return true;
  if (segments.some((seg) => seg.startsWith(".") || EXCLUDED_NOTE_DIRS.has(seg))) return true;
  if (/(?:^|\/)README\.md$/i.test(normalized)) return true;
  return false;
}
