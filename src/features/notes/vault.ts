import fs from "node:fs";
import path from "node:path";
import { withBase } from "../../i18n/base.ts";
import { isExcludedAssetPath, isExcludedNotePath } from "./exclusions.ts";
import type { RawVaultAsset, RawVaultInput, RawVaultNote } from "./types.ts";

export { isExcludedAssetPath, isExcludedNotePath, isHiddenVaultPath } from "./exclusions.ts";

const TEXT_EMBED_EXTS = new Set([
  ".cc",
  ".cpp",
  ".c",
  ".h",
  ".hpp",
  ".cmake",
  ".txt",
  ".json",
  ".ui",
  ".css",
  ".js",
  ".ts",
  ".py",
  ".sh",
  ".yaml",
  ".yml",
  ".xml",
  ".canvas",
]);

export function encodeNotesAssetUrl(relativePath: string): string {
  const encoded = relativePath
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return withBase(`/notes-assets/${encoded}`);
}

/** Load raw Markdown notes and non-Markdown vault assets from disk for SSG & indexing. */
export function loadNotesVaultFromDisk(
  vaultRoot = path.resolve(process.cwd(), "src/content/notes"),
): RawVaultInput {
  if (!fs.existsSync(vaultRoot)) {
    return { notes: [], assets: [] };
  }

  const notes: RawVaultNote[] = [];
  const assets: RawVaultAsset[] = [];

  const walk = (dir: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "_drafts" || entry.name === "node_modules") {
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(vaultRoot, fullPath).replace(/\\/g, "/");

      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }

      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();

      if (ext === ".md") {
        if (isExcludedNotePath(relativePath)) continue;
        notes.push({
          relativePath,
          raw: fs.readFileSync(fullPath, "utf8"),
        });
      } else {
        if (isExcludedAssetPath(relativePath)) continue;
        const assetUrl = encodeNotesAssetUrl(relativePath);
        const content = TEXT_EMBED_EXTS.has(ext) ? fs.readFileSync(fullPath, "utf8") : undefined;
        assets.push({
          relativePath,
          assetUrl,
          ext,
          content,
        });
      }
    }
  };

  walk(vaultRoot);
  return { notes, assets };
}
