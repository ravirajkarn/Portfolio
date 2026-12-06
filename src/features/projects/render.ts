import { Marked } from "marked";

export interface ProjectTocItem {
  depth: 2 | 3;
  id: string;
  text: string;
}

export interface RenderedProjectReadme {
  html: string;
  toc: ProjectTocItem[];
}

export interface RenderReadmeOptions {
  owner: string;
  repo: string;
  defaultBranch: string;
  projectTitle: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function slugifyHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
  return slug || "section";
}

function isDangerousScheme(url: string): boolean {
  return /^(javascript|vbscript|data):/i.test(url.trim());
}

/** Resolves a README image URL (rewriting repo-relative paths to `raw.githubusercontent.com`). */
export function resolveReadmeImageUrl(rawUrl: string, options: RenderReadmeOptions): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || isDangerousScheme(trimmed)) return null;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^http:\/\//i.test(trimmed)) return trimmed;
  const cleanPath = trimmed.replace(/^\.\//, "").replace(/^\/+/, "");
  const encodedPath = cleanPath
    .split("/")
    .map((seg) => encodeURIComponent(decodeSafe(seg)))
    .join("/");
  return `https://raw.githubusercontent.com/${encodeURIComponent(options.owner)}/${encodeURIComponent(options.repo)}/${encodeURIComponent(options.defaultBranch)}/${encodedPath}`;
}

/** Resolves a README link URL (rewriting repo-relative paths to `github.com/<owner>/<repo>/blob/<branch>/...`). */
export function resolveReadmeLinkUrl(rawUrl: string, options: RenderReadmeOptions): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || isDangerousScheme(trimmed)) return null;
  if (trimmed.startsWith("#")) return `#${slugifyHeading(trimmed.slice(1))}`;
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  const cleanPath = trimmed.replace(/^\.\//, "").replace(/^\/+/, "");
  const encodedPath = cleanPath
    .split("/")
    .map((seg) => encodeURIComponent(decodeSafe(seg)))
    .join("/");
  return `https://github.com/${encodeURIComponent(options.owner)}/${encodeURIComponent(options.repo)}/blob/${encodeURIComponent(options.defaultBranch)}/${encodedPath}`;
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

const ALLOWED_HTML_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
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
  "kbd",
  "li",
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
  "ul",
]);

const VOID_HTML_TAGS = new Set(["br", "hr", "img"]);

/** Sanitizes inline HTML snippets inside GitHub READMEs (strips scripts, event handlers, and unsafe URLs). */
export function sanitizeReadmeHtmlBlock(rawHtml: string, options: RenderReadmeOptions): string {
  // Drop dangerous blocks completely with their contents
  let cleaned = rawHtml.replace(
    /<\s*(script|style|iframe|object|embed|form|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    "",
  );
  cleaned = cleaned.replace(
    /<\s*(script|style|iframe|object|embed|form|input|button|textarea|select)\b[^>]*\/?>/gi,
    "",
  );

  return cleaned.replace(
    /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g,
    (_full, closingSlash: string, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_HTML_TAGS.has(tag)) {
        return "";
      }
      if (closingSlash === "/") {
        return VOID_HTML_TAGS.has(tag) ? "" : `</${tag}>`;
      }

      const safeAttrs: string[] = [];
      const attrRe =
        /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
      let match: RegExpExecArray | null;
      while ((match = attrRe.exec(rawAttrs)) !== null) {
        const attrName = match[1].toLowerCase();
        const attrVal = match[2] ?? match[3] ?? match[4] ?? "";

        if (attrName.startsWith("on") || attrName === "style" || attrName === "srcdoc") {
          continue;
        }

        if (tag === "img") {
          if (attrName === "src") {
            const resolved = resolveReadmeImageUrl(attrVal, options);
            if (resolved) safeAttrs.push(`src="${escapeHtml(resolved)}"`);
          } else if (attrName === "alt" || attrName === "title") {
            safeAttrs.push(`${attrName}="${escapeHtml(attrVal)}"`);
          } else if ((attrName === "width" || attrName === "height") && /^\d+$/.test(attrVal)) {
            safeAttrs.push(`${attrName}="${attrVal}"`);
          }
        } else if (tag === "a") {
          if (attrName === "href") {
            const resolved = resolveReadmeLinkUrl(attrVal, options);
            if (resolved) {
              safeAttrs.push(`href="${escapeHtml(resolved)}"`);
              if (/^https?:/i.test(resolved)) {
                safeAttrs.push('target="_blank"', 'rel="noopener noreferrer"');
              }
            }
          } else if (attrName === "title") {
            safeAttrs.push(`title="${escapeHtml(attrVal)}"`);
          }
        } else if (tag === "details" && attrName === "open") {
          safeAttrs.push("open");
        }
      }

      if (tag === "img") {
        if (!safeAttrs.some((a) => a.startsWith("src="))) {
          return "";
        }
        if (!safeAttrs.some((a) => a.startsWith("alt="))) {
          safeAttrs.push('alt=""');
        }
        safeAttrs.push('loading="lazy"', 'decoding="async"');
      }

      const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(" ")}` : "";
      return `<${tag}${attrStr}>`;
    },
  );
}

function normalizeTitleCompare(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

/**
 * Renders a synced GitHub README into safe, mobile-first HTML with sequential headings
 * (`h2`+), TOC extraction, scrollable table wrappers, and XSS sanitization.
 */
export function renderProjectReadme(
  rawMarkdown: string,
  options: RenderReadmeOptions,
): RenderedProjectReadme {
  const trimmed = rawMarkdown.trim();
  if (!trimmed) {
    return { html: "", toc: [] };
  }

  const toc: ProjectTocItem[] = [];
  const usedHeadingIds = new Map<string, number>();

  const nextHeadingId = (text: string): string => {
    const base = slugifyHeading(text);
    const count = usedHeadingIds.get(base) ?? 0;
    usedHeadingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  // Determine whether any non-duplicate `#` heading remains so headings shift cleanly without skipping h2.
  const lines = trimmed.split(/\r?\n/);
  let droppedFirstH1 = false;
  let hasRemainingH1 = false;
  let inFence = false;
  for (const line of lines) {
    if (/^(```|~~~)/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h1Match = /^#\s+(.+?)\s*#*$/.exec(line);
    if (h1Match) {
      const h1Norm = normalizeTitleCompare(h1Match[1]);
      if (
        !droppedFirstH1 &&
        (h1Norm === normalizeTitleCompare(options.projectTitle) ||
          h1Norm === normalizeTitleCompare(options.repo))
      ) {
        droppedFirstH1 = true;
      } else {
        hasRemainingH1 = true;
      }
    }
  }

  let droppedDuplicateH1 = false;
  let lastHeadingLevel = 1;
  const headingShift = hasRemainingH1 ? 1 : 0;

  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const innerHtml = this.parser.parseInline(tokens);
        const plainText = innerHtml.replace(/<[^>]+>/g, "").trim();
        const plainNorm = normalizeTitleCompare(plainText);

        if (depth === 1 && !droppedDuplicateH1) {
          if (
            plainNorm === normalizeTitleCompare(options.projectTitle) ||
            plainNorm === normalizeTitleCompare(options.repo)
          ) {
            droppedDuplicateH1 = true;
            return "";
          }
        }

        const rawTarget = Math.min(6, Math.max(2, depth + headingShift));
        const level = Math.min(6, Math.min(lastHeadingLevel + 1, rawTarget)) as 2 | 3 | 4 | 5 | 6;
        lastHeadingLevel = level;

        const id = nextHeadingId(plainText);
        if (level === 2 || level === 3) {
          toc.push({ depth: level, id, text: plainText });
        }
        return `<h${level} id="${id}">${innerHtml}</h${level}>\n`;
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
              `<th${cell.align ? ` style="text-align:${escapeHtml(cell.align)}"` : ""}>${this.parser.parseInline(cell.tokens)}</th>`,
          )
          .join("");
        const bodyRows = token.rows
          .map(
            (row) =>
              `<tr>${row
                .map(
                  (cell) =>
                    `<td${cell.align ? ` style="text-align:${escapeHtml(cell.align)}"` : ""}>${this.parser.parseInline(cell.tokens)}</td>`,
                )
                .join("")}</tr>`,
          )
          .join("");
        return `<div class="note-table-wrap" tabindex="0"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>\n`;
      },

      link({ href, title, tokens }) {
        const labelHtml = this.parser.parseInline(tokens);
        const resolved = resolveReadmeLinkUrl(href ?? "", options);
        if (!resolved) {
          return `<span>${labelHtml}</span>`;
        }
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        if (/^https?:/i.test(resolved)) {
          return `<a href="${escapeHtml(resolved)}"${titleAttr} target="_blank" rel="noopener noreferrer">${labelHtml}</a>`;
        }
        return `<a href="${escapeHtml(resolved)}"${titleAttr}>${labelHtml}</a>`;
      },

      image({ href, title, text }) {
        const resolved = resolveReadmeImageUrl(href ?? "", options);
        if (!resolved) return "";
        const alt = text?.trim() || `${options.projectTitle} screenshot`;
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        return `<img src="${escapeHtml(resolved)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy" decoding="async" />`;
      },

      html({ text }) {
        return sanitizeReadmeHtmlBlock(text, options);
      },
    },
  });

  const html = marked.parse(trimmed) as string;
  return { html, toc };
}
