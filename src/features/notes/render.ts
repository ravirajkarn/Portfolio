import { Marked } from "marked";
import { withBase } from "../../i18n/base.ts";
import { renderObsidianCanvasToSvg } from "./excalidraw.ts";
import { slugifySegment } from "./frontmatter.ts";
import type { NoteTocItem, RawVaultAsset } from "./types.ts";

export interface NoteLookupEntry {
  slug: string;
  href: string;
  title: string;
  sourcePath: string;
  excerpt: string;
  diagramHtml?: string;
}

export interface VaultIndex {
  byPath: Map<string, NoteLookupEntry>;
  byBasename: Map<string, NoteLookupEntry[]>;
  assetsByPath: Map<string, RawVaultAsset>;
  assetsByBasename: Map<string, RawVaultAsset[]>;
}

export interface RenderedNoteResult {
  html: string;
  toc: NoteTocItem[];
  outgoingSlugs: string[];
}

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"]);

const CODE_LANG_BY_EXT: Record<string, string> = {
  ".cc": "cpp",
  ".cpp": "cpp",
  ".c": "c",
  ".h": "cpp",
  ".hpp": "cpp",
  ".cmake": "cmake",
  ".txt": "plaintext",
  ".json": "json",
  ".ui": "xml",
  ".xml": "xml",
  ".css": "css",
  ".js": "javascript",
  ".ts": "typescript",
  ".py": "python",
  ".sh": "bash",
  ".yaml": "yaml",
  ".yml": "yaml",
};

const ALLOWED_RAW_HTML_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "caption",
  "center",
  "code",
  "del",
  "details",
  "div",
  "em",
  "figcaption",
  "figure",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "img",
  "ins",
  "kbd",
  "li",
  "mark",
  "ol",
  "p",
  "pre",
  "s",
  "span",
  "strong",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const VOID_HTML_TAGS = new Set(["br", "hr", "img"]);
const ALLOWED_HTML_ATTRS = new Set([
  "align",
  "alt",
  "class",
  "colspan",
  "decoding",
  "href",
  "id",
  "loading",
  "open",
  "rowspan",
  "src",
  "title",
  "translate",
]);

function isSafeHtmlUrl(rawUrl: string, allowAnchorAndMail: boolean): boolean {
  const value = rawUrl.trim();
  if (!value) return false;
  if (/^(javascript|vbscript|data):/i.test(value)) return false;
  if (allowAnchorAndMail && (value.startsWith("#") || /^mailto:/i.test(value))) return true;
  if (/^https?:\/\//i.test(value)) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  return false;
}

/**
 * Sanitize raw inline/block HTML embedded in Obsidian Markdown notes:
 * removes dangerous tags/attributes/protocols while preserving benign formatting tags.
 */
export function sanitizeNoteHtmlBlock(rawHtml: string): string {
  const withoutDangerousContainers = rawHtml
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|iframe|object|embed|svg|math|noscript|template|form|button|textarea|select|input)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    )
    .replace(
      /<(script|style|iframe|object|embed|svg|math|meta|link|base|form|button|input)\b[^>]*\/?>/gi,
      "",
    );

  return withoutDangerousContainers.replace(
    /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g,
    (_, slash: string, rawTag: string, rawAttrs: string) => {
      const lowerTag = rawTag.toLowerCase();
      // Demote raw <h1> inside note body so the page maintains a single primary <h1>.
      const normalizedTag = lowerTag === "h1" ? "h2" : lowerTag;
      if (!ALLOWED_RAW_HTML_TAGS.has(normalizedTag)) {
        return "";
      }

      if (slash === "/") {
        return VOID_HTML_TAGS.has(normalizedTag) ? "" : `</${normalizedTag}>`;
      }

      const attrs: string[] = [];
      let isExternalAnchor = false;
      const attrRegex =
        /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
      let match: RegExpExecArray | null;
      while ((match = attrRegex.exec(rawAttrs)) !== null) {
        const attrName = match[1].toLowerCase();
        if (attrName.startsWith("on") || !ALLOWED_HTML_ATTRS.has(attrName)) {
          continue;
        }
        const rawVal = match[2] ?? match[3] ?? match[4] ?? "";
        if (attrName === "href") {
          if (normalizedTag !== "a" || !isSafeHtmlUrl(rawVal, true)) continue;
          isExternalAnchor = /^https?:\/\//i.test(rawVal.trim());
          attrs.push(`href="${escapeHtml(rawVal.trim())}"`);
        } else if (attrName === "src") {
          if (normalizedTag !== "img" || !isSafeHtmlUrl(rawVal, false)) continue;
          attrs.push(`src="${escapeHtml(rawVal.trim())}"`);
        } else if (attrName === "open") {
          if (normalizedTag === "details") attrs.push("open");
        } else if (rawVal) {
          attrs.push(`${attrName}="${escapeHtml(rawVal)}"`);
        }
      }

      if (normalizedTag === "a" && isExternalAnchor) {
        attrs.push('target="_blank"', 'rel="noopener noreferrer"');
      }
      if (normalizedTag === "img") {
        if (!attrs.some((a) => a.startsWith("loading="))) attrs.push('loading="lazy"');
        if (!attrs.some((a) => a.startsWith("decoding="))) attrs.push('decoding="async"');
      }
      if (
        (normalizedTag === "pre" || normalizedTag === "code") &&
        !attrs.some((a) => a.startsWith("translate="))
      ) {
        attrs.push('translate="no"');
      }

      const attrString = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
      const selfClose =
        VOID_HTML_TAGS.has(normalizedTag) && rawAttrs.trim().endsWith("/") ? " /" : "";
      return `<${normalizedTag}${attrString}${selfClose}>`;
    },
  );
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    return NAMED_HTML_ENTITIES[entity.toLowerCase()] ?? full;
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePosix(value: string): string {
  const parts: string[] = [];
  for (const seg of value.replace(/\\/g, "/").split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return parts.join("/");
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveNoteTarget(
  rawTarget: string,
  currentSourcePath: string,
  index: VaultIndex,
): NoteLookupEntry | undefined {
  const clean = safeDecode(rawTarget).trim().replace(/\\/g, "/");
  if (!clean) return undefined;

  const currentDir = currentSourcePath.includes("/")
    ? currentSourcePath.slice(0, currentSourcePath.lastIndexOf("/"))
    : "";

  const candidates = new Set<string>();
  const addWithMd = (p: string) => {
    const norm = normalizePosix(p).toLowerCase();
    candidates.add(norm);
    if (!norm.endsWith(".md")) candidates.add(`${norm}.md`);
  };

  if (currentDir && !clean.startsWith("/")) {
    addWithMd(`${currentDir}/${clean}`);
  }
  addWithMd(clean);

  for (const cand of candidates) {
    const hit = index.byPath.get(cand);
    if (hit) return hit;
  }

  const base = clean.split("/").pop()?.toLowerCase() ?? "";
  const baseNoExt = base.replace(/\.md$/i, "");
  const matches = index.byBasename.get(baseNoExt) ?? index.byBasename.get(base);
  if (!matches || matches.length === 0) return undefined;
  if (matches.length === 1) return matches[0];

  if (currentDir) {
    const sameFolder = matches.find((m) => m.sourcePath.startsWith(`${currentDir}/`));
    if (sameFolder) return sameFolder;
  }
  return matches[0];
}

function resolveAssetTarget(
  rawTarget: string,
  currentSourcePath: string,
  index: VaultIndex,
): RawVaultAsset | undefined {
  const clean = safeDecode(rawTarget).trim().replace(/\\/g, "/");
  if (!clean) return undefined;

  const currentDir = currentSourcePath.includes("/")
    ? currentSourcePath.slice(0, currentSourcePath.lastIndexOf("/"))
    : "";

  if (currentDir && !clean.startsWith("/")) {
    const rel = normalizePosix(`${currentDir}/${clean}`).toLowerCase();
    const hit = index.assetsByPath.get(rel);
    if (hit) return hit;
  }

  const direct = index.assetsByPath.get(normalizePosix(clean).toLowerCase());
  if (direct) return direct;

  const base = clean.split("/").pop()?.toLowerCase() ?? "";
  return index.assetsByBasename.get(base)?.[0];
}

function formatImageAlt(rawAlt: string | undefined, target: string): string {
  const trimmed = rawAlt?.trim();
  if (trimmed && !/^\d+$/.test(trimmed)) return trimmed;
  const filename = safeDecode(target).split("/").pop() ?? target;
  return filename
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
}

function maskCodeSpans(markdown: string): { masked: string; restore: (text: string) => string } {
  const tokens: string[] = [];
  const stash = (match: string) => {
    const token = `@@NOTES_CODE_SPAN_${tokens.length}@@`;
    tokens.push(match);
    return token;
  };

  let masked = markdown.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, stash);
  masked = masked.replace(/`[^`\n]+`/g, stash);

  return {
    masked,
    restore: (text: string) =>
      text.replace(/@@NOTES_CODE_SPAN_(\d+)@@/g, (_, idx) => tokens[Number(idx)] ?? ""),
  };
}

function splitWikiInner(inner: string): { target: string; heading?: string; alias?: string } {
  let targetPart = inner;
  let alias: string | undefined;

  const pipeIdx = inner.lastIndexOf("|");
  if (pipeIdx !== -1) {
    targetPart = inner.slice(0, pipeIdx);
    alias = inner.slice(pipeIdx + 1).trim();
  }

  const hashIdx = targetPart.indexOf("#");
  if (hashIdx !== -1) {
    return {
      target: targetPart.slice(0, hashIdx).trim(),
      heading: targetPart.slice(hashIdx + 1).trim(),
      alias,
    };
  }
  return { target: targetPart.trim(), alias };
}

function transformObsidianSyntax(
  body: string,
  currentSourcePath: string,
  index: VaultIndex,
  outgoingSlugs: Set<string>,
  stashHtmlBlock: (html: string) => string,
): string {
  const { masked, restore } = maskCodeSpans(body);

  // Convert Obsidian embeds ![[...]] and wikilinks [[...]] outside code blocks.
  const withWiki = masked.replace(
    /(!?)\[\[([^\n\]]+(?:\][^\n\]]*\[[^\n\]]*)?)\]\]/g,
    (full, bang, inner) => {
      const isEmbed = bang === "!";
      const { target, heading, alias } = splitWikiInner(inner);

      if (isEmbed) {
        const asset = resolveAssetTarget(target, currentSourcePath, index);
        if (asset) {
          if (IMAGE_EXTS.has(asset.ext)) {
            const alt = formatImageAlt(alias, asset.relativePath);
            return `![${alt}](${asset.assetUrl})`;
          }
          if (asset.ext === ".canvas" && asset.content !== undefined) {
            const label =
              alias ||
              asset.relativePath
                .split("/")
                .pop()
                ?.replace(/\.canvas$/i, "") ||
              target;
            const svgFigure = renderObsidianCanvasToSvg(
              asset.content,
              label,
              slugifySegment(asset.relativePath),
            );
            if (svgFigure) {
              return `\n\n${stashHtmlBlock(svgFigure)}\n\n`;
            }
          }
          if (asset.content !== undefined) {
            const lang = CODE_LANG_BY_EXT[asset.ext] ?? "plaintext";
            const fileName = asset.relativePath.split("/").pop() ?? asset.relativePath;
            return `\n\n\`\`\`${lang}\n// ${fileName}\n${asset.content.trimEnd()}\n\`\`\`\n\n`;
          }
          const label = alias || asset.relativePath.split("/").pop() || target;
          return `[${label}](${asset.assetUrl})`;
        }

        const embeddedNote = resolveNoteTarget(target, currentSourcePath, index);
        if (embeddedNote) {
          outgoingSlugs.add(embeddedNote.slug);
          const label = alias || embeddedNote.title;
          if (embeddedNote.diagramHtml) {
            return `\n\n${stashHtmlBlock(embeddedNote.diagramHtml)}\n\n> **Diagram Note:** [${label}](${embeddedNote.href})\n`;
          }
          return `\n> **Linked Note:** [${label}](${embeddedNote.href})\n>\n> ${embeddedNote.excerpt}\n`;
        }
        return alias || target;
      }

      // Same-note anchor link [[#Heading|Alias]]
      if (!target && heading) {
        const cleanHeading = heading.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
        const label = alias || cleanHeading;
        return `[${label}](#${slugifySegment(cleanHeading)})`;
      }

      const targetNote = resolveNoteTarget(target, currentSourcePath, index);
      if (targetNote) {
        outgoingSlugs.add(targetNote.slug);
        const label = alias || (heading ? `${targetNote.title} › ${heading}` : targetNote.title);
        const hash = heading ? `#${slugifySegment(heading)}` : "";
        return `[${label}](${targetNote.href}${hash})`;
      }

      const targetAsset = resolveAssetTarget(target, currentSourcePath, index);
      if (targetAsset) {
        const label = alias || targetAsset.relativePath.split("/").pop() || target;
        return `[${label}](${targetAsset.assetUrl})`;
      }

      return alias || target;
    },
  );

  // Normalize non-breaking spaces and stray whitespace inside `**bold**` markers so CommonMark parses them.
  const normalizedBold = withWiki
    .replace(/\u00a0/g, " ")
    .replace(/\*\*([^\n*]+?)[ \t]+\*\*/g, "**$1**")
    .replace(/\*\*[ \t]+([^\n*]+?)\*\*/g, "**$1**");

  // Strip stray leading `>` on standalone Obsidian embedded note callouts that look like `> [!note]`
  return restore(normalizedBold);
}

function transformCallouts(html: string): string {
  return html.replace(
    /<blockquote>\s*<p>\[!([a-zA-Z-]+)\]([^\n<]*)([\s\S]*?)<\/p>([\s\S]*?)<\/blockquote>/g,
    (_, rawType: string, rawTitle: string, firstBody: string, rest: string) => {
      const type = rawType.toLowerCase();
      const title = rawTitle.trim() || `${type.charAt(0).toUpperCase()}${type.slice(1)}`;
      const trimmedFirst = firstBody.replace(/^\s*<br\s*\/?>\s*/i, "").trim();
      const bodyHtml = trimmedFirst ? `<p>${trimmedFirst}</p>${rest}` : rest;
      return `<aside class="note-callout" data-callout="${escapeHtml(type)}"><p class="note-callout-title">${escapeHtml(title)}</p>${bodyHtml}</aside>`;
    },
  );
}

/**
 * Transform Obsidian markdown (wikilinks, embeds, callouts) and render safe,
 * mobile-first semantic HTML with TOC extraction and outgoing note tracking.
 */
export function renderNoteMarkdown(
  rawBody: string,
  currentSourcePath: string,
  index: VaultIndex,
  noteTitle: string,
  leadingHtml = "",
): RenderedNoteResult {
  const outgoingSlugs = new Set<string>();
  const htmlBlocks: string[] = [];
  const stashHtmlBlock = (block: string) => {
    const token = `@@NOTES_HTML_BLOCK_${htmlBlocks.length}@@`;
    htmlBlocks.push(block);
    return token;
  };
  const prepared = transformObsidianSyntax(
    rawBody,
    currentSourcePath,
    index,
    outgoingSlugs,
    stashHtmlBlock,
  );

  const toc: NoteTocItem[] = [];
  const usedHeadingIds = new Map<string, number>();

  const nextHeadingId = (text: string): string => {
    const base = slugifySegment(text);
    const count = usedHeadingIds.get(base) ?? 0;
    usedHeadingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let droppedDuplicateH1 = false;
  const marked = new Marked({
    gfm: true,
    breaks: false,
  });

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const innerHtml = this.parser.parseInline(tokens);
        const plainText = decodeHtmlEntities(innerHtml.replace(/<[^>]+>/g, "")).trim();

        if (depth === 1 && !droppedDuplicateH1) {
          droppedDuplicateH1 = true;
          if (plainText.toLowerCase() === noteTitle.toLowerCase() && !innerHtml.includes("<a ")) {
            return "";
          }
        }

        // Shift body headings down by 1 so the note page strictly maintains a single <h1>.
        const level = Math.min(6, depth + 1) as 2 | 3 | 4 | 5 | 6;
        const id = nextHeadingId(plainText);
        if (level === 2 || level === 3) {
          toc.push({ depth: level, id, text: plainText });
        }
        return `<h${level} id="${id}">${innerHtml}</h${level}>\n`;
      },

      html({ text }) {
        return sanitizeNoteHtmlBlock(text);
      },

      code({ text, lang }) {
        const language = (lang ?? "plaintext").trim().split(/\s+/)[0] || "plaintext";
        return `<pre translate="no" class="notranslate" data-language="${escapeHtml(language)}"><code translate="no" class="notranslate language-${escapeHtml(language)}">${escapeHtml(text)}</code></pre>\n`;
      },

      codespan({ text }) {
        return `<code translate="no" class="notranslate">${escapeHtml(text)}</code>`;
      },

      table(token) {
        const headerCells = token.header
          .map(
            (cell) =>
              `<th${cell.align ? ` style="text-align:${cell.align}"` : ""}>${this.parser.parseInline(cell.tokens)}</th>`,
          )
          .join("");
        const bodyRows = token.rows
          .map(
            (row) =>
              `<tr>${row
                .map(
                  (cell) =>
                    `<td${cell.align ? ` style="text-align:${cell.align}"` : ""}>${this.parser.parseInline(cell.tokens)}</td>`,
                )
                .join("")}</tr>`,
          )
          .join("");
        return `<div class="note-table-wrap" tabindex="0"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>\n`;
      },

      link({ href, title, tokens }) {
        const labelHtml = this.parser.parseInline(tokens);
        const rawHref = (href ?? "").trim();

        if (!rawHref || /^(javascript|vbscript|data):/i.test(rawHref)) {
          return `<span>${labelHtml}</span>`;
        }

        if (/^(https?:|mailto:)/i.test(rawHref)) {
          const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
          return `<a href="${escapeHtml(rawHref)}"${titleAttr} target="_blank" rel="noopener noreferrer">${labelHtml}</a>`;
        }

        if (rawHref.startsWith("#")) {
          return `<a href="#${slugifySegment(rawHref.slice(1))}">${labelHtml}</a>`;
        }

        const notesPrefix = withBase("/notes/");
        const notesAssetsPrefix = withBase("/notes-assets/");
        if (
          rawHref.startsWith(notesPrefix) ||
          rawHref.startsWith(notesAssetsPrefix) ||
          rawHref.startsWith("/notes/") ||
          rawHref.startsWith("/notes-assets/")
        ) {
          return `<a href="${escapeHtml(rawHref)}">${labelHtml}</a>`;
        }

        const [pathPart, hashPart] = rawHref.split("#");
        const targetNote = resolveNoteTarget(pathPart, currentSourcePath, index);
        if (targetNote) {
          outgoingSlugs.add(targetNote.slug);
          const hash = hashPart ? `#${slugifySegment(hashPart)}` : "";
          return `<a href="${targetNote.href}${hash}">${labelHtml}</a>`;
        }

        const targetAsset = resolveAssetTarget(pathPart, currentSourcePath, index);
        if (targetAsset) {
          return `<a href="${targetAsset.assetUrl}">${labelHtml}</a>`;
        }

        return `<span>${labelHtml}</span>`;
      },

      image({ href, title, text }) {
        const rawHref = (href ?? "").trim();
        if (!rawHref || /^(javascript|vbscript|data):/i.test(rawHref)) {
          return "";
        }

        const notesAssetsPrefix = withBase("/notes-assets/");
        if (
          /^https?:/i.test(rawHref) ||
          rawHref.startsWith(notesAssetsPrefix) ||
          rawHref.startsWith("/notes-assets/")
        ) {
          const alt = formatImageAlt(text, rawHref);
          const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
          return `<img src="${escapeHtml(rawHref)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy" decoding="async" />`;
        }

        const asset = resolveAssetTarget(rawHref, currentSourcePath, index);
        if (asset) {
          if (IMAGE_EXTS.has(asset.ext)) {
            const alt = formatImageAlt(text, asset.relativePath);
            return `<img src="${asset.assetUrl}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />`;
          }
          const fileName = asset.relativePath.split("/").pop() ?? rawHref;
          return `<a href="${asset.assetUrl}">${escapeHtml(text || fileName)}</a>`;
        }

        return "";
      },
    },
  });

  const rawHtml = marked.parse(prepared) as string;
  const restoredHtml = rawHtml
    .replace(/<p>\s*@@NOTES_HTML_BLOCK_(\d+)@@\s*<\/p>/g, (_, idx) => htmlBlocks[Number(idx)] ?? "")
    .replace(/@@NOTES_HTML_BLOCK_(\d+)@@/g, (_, idx) => htmlBlocks[Number(idx)] ?? "");
  const html = `${leadingHtml}${transformCallouts(restoredHtml)}`;

  return {
    html,
    toc,
    outgoingSlugs: Array.from(outgoingSlugs),
  };
}
